import {
  assertOrderTotalVnd,
  assertUnavailableItemsResolved,
} from '../../shared/order-totals.js';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import type {
  AddOrderItemsBody,
  ApiErrorCode,
  ApproveOrderResponse,
  CancelPendingRequestResponse,
  CloseEmptySessionResponse,
  CreateOrderRequestBody,
  CreateOrderResponse,
  KdsNextItemStatus,
  KdsQueueItemDto,
  KdsQueueResponse,
  OrderDto,
  OrderItemActionResponse,
  OrderItemInput,
  PendingOrderItemDto,
  PendingOrderRequestDto,
  PendingRequestStatusResponse,
  PosOverviewResponse,
  TableAccessResponse,
  TableDto,
  UpdateOrderItemBody,
  UpdateOrderItemResponse,
} from '@cafe/contracts';

import type { StaffUserContext } from './auth.js';
import { ServiceError } from './errors.js';
import {
  NOOP_SERVICE_EVENT_PUBLISHER,
  type ServiceEventPublisher,
} from './events.js';
import {
  DEFAULT_PENDING_TTL_SECONDS,
  REDIS_KEYS,
  type PendingRequestStore,
} from './pending-store.js';
import type {
  CreateOrderItemRecordInput,
  ServiceRepository,
  ServiceTransaction,
} from './repository.js';

const MAX_PENDING_PER_TABLE = 5;

export interface ServiceFlowOptions {
  repository: ServiceRepository;
  pendingStore: PendingRequestStore;
  publisher?: ServiceEventPublisher;
  pendingTtlSeconds?: number;
  now?: () => number;
}

export class ServiceFlow {
  private readonly repository: ServiceRepository;
  private readonly pendingStore: PendingRequestStore;
  private readonly publisher: ServiceEventPublisher;
  private readonly pendingTtlSeconds: number;
  private readonly now: () => number;

  constructor(options: ServiceFlowOptions) {
    this.repository = options.repository;
    this.pendingStore = options.pendingStore;
    this.publisher = options.publisher ?? NOOP_SERVICE_EVENT_PUBLISHER;
    this.pendingTtlSeconds =
      options.pendingTtlSeconds ?? DEFAULT_PENDING_TTL_SECONDS;
    this.now = options.now ?? (() => Date.now());
  }

  /**
   * CN-01 / TC-01 / TC-11: Resolve table from static QR code.
   * Never exposes an active session's order unless caller presents a valid token for that session.
   */
  public async accessTableByQr(
    qrCode: string,
    sessionToken?: string,
  ): Promise<TableAccessResponse> {
    const normalizedQr = qrCode.trim();
    if (!normalizedQr) {
      throw new ServiceError(400, 'INVALID_QR', 'Mã QR bàn không hợp lệ.');
    }

    const table = await this.repository.findTableByQrCode(normalizedQr);
    if (!table) {
      throw new ServiceError(
        404,
        'INVALID_QR',
        'Không tìm thấy bàn tương ứng với mã QR.',
      );
    }

    if (table.operationalStatus !== 'ACTIVE') {
      throw new ServiceError(
        403,
        'TABLE_INACTIVE',
        'Bàn hiện đang ngừng phục vụ, không thể đặt món.',
      );
    }

    const openSession = await this.repository.findOpenSessionByTableId(
      table.id,
    );
    if (!openSession) {
      return {
        table,
        hasOpenSession: false,
        hasSessionAccess: false,
        session: null,
        order: null,
      };
    }

    if (sessionToken) {
      const access =
        await this.repository.findSessionAccessByToken(sessionToken);
      if (access && access.sessionId === openSession.id) {
        const order = await this.repository.findOrderBySessionId(
          openSession.id,
        );
        return {
          table,
          hasOpenSession: true,
          hasSessionAccess: true,
          session: openSession,
          order,
        };
      }
    }

    return {
      table,
      hasOpenSession: true,
      hasSessionAccess: false,
      session: null,
      order: null,
    };
  }

  /**
   * CN-02 / CN-03 / QD-03..QD-05 / QD-12 / TC-02..TC-05:
   * - Validates items, quantities, menu availability, and displayed prices.
   * - Supports Idempotency-Key so retries never create duplicates.
   * - If table has no open session (or caller is a new unverified guest at table): stores PENDING in Redis with TTL
   *   and emits `order:pending` ONLY to POS (never to KDS).
   * - If table has an open session and caller holds a valid sessionToken: appends directly to the PostgreSQL order.
   */
  public createOrder(
    body: CreateOrderRequestBody,
    options: { sessionToken?: string; idempotencyKey?: string } = {},
  ) {
    return this.withIdempotency(
      'create',
      options.idempotencyKey,
      options.sessionToken || '',
      body,
      async (key) => {
        const normalizedQr = body?.qrCode?.trim();
        const normalizedTableId = body?.tableId?.trim();
        const table = normalizedQr
          ? await this.repository.findTableByQrCode(normalizedQr)
          : normalizedTableId
            ? await this.repository.findTableById(normalizedTableId)
            : null;
        return this.withLock(
          table ? REDIS_KEYS.tableLock(table.id) : 'cafe:lock:invalid-table',
          () =>
            this.createOrderImpl(
              {
                ...body,
                ...(normalizedQr !== undefined ? { qrCode: normalizedQr } : {}),
                ...(normalizedTableId !== undefined
                  ? { tableId: normalizedTableId }
                  : {}),
              },
              { ...options, idempotencyKey: key, resolvedTable: table },
            ),
        );
      },
    );
  }

  private async createOrderImpl(
    body: CreateOrderRequestBody,
    options: {
      sessionToken?: string;
      idempotencyKey?: string;
      resolvedTable?: TableDto | null;
    } = {},
  ): Promise<{ statusCode: number; payload: CreateOrderResponse }> {
    const idempotencyKey = options.idempotencyKey?.trim();
    if (idempotencyKey) {
      const cached = await this.pendingStore.getIdempotencyRecord(
        'create-order',
        idempotencyKey,
      );
      if (cached) {
        const payload = cached.body as CreateOrderResponse;
        if (payload.mode === 'PENDING') {
          const pending = await this.pendingStore.getPendingRequest(
            payload.request.id,
          );
          if (pending?.request.status === 'PENDING')
            this.publisher.emitOrderPending(pending.request);
        }
        return {
          statusCode: cached.statusCode,
          payload: cached.body as CreateOrderResponse,
        };
      }
    }

    const validatedInputs = this.validateOrderItemInputs(body.items);

    const table =
      options.resolvedTable !== undefined
        ? options.resolvedTable
        : body.qrCode
          ? await this.repository.findTableByQrCode(body.qrCode.trim())
          : body.tableId
            ? await this.repository.findTableById(body.tableId.trim())
            : null;

    if (!table) {
      throw new ServiceError(
        404,
        'INVALID_QR',
        'Không tìm thấy bàn hợp lệ để đặt món.',
      );
    }

    if (table.operationalStatus !== 'ACTIVE') {
      throw new ServiceError(
        403,
        'TABLE_INACTIVE',
        'Bàn hiện đang ngừng phục vụ, không thể đặt món.',
      );
    }

    const resolvedItems = await this.resolveAndValidateMenuItems(
      validatedInputs,
      true,
    );
    const openSession = await this.repository.findOpenSessionByTableId(
      table.id,
    );

    if (openSession && options.sessionToken) {
      const access = await this.repository.findSessionAccessByToken(
        options.sessionToken,
      );
      if (!access || access.sessionId !== openSession.id) {
        throw new ServiceError(
          403,
          'SESSION_ACCESS_DENIED',
          'Phiên truy cập cũ không có quyền đặt món vào lượt phục vụ hiện tại của bàn.',
        );
      }

      const updatedOrder = await this.commitReceipt(
        idempotencyKey ? `create:${idempotencyKey}` : undefined,
        JSON.stringify(body),
        async (tx) => {
          const existingOrder = await tx.findOrderBySessionId(openSession.id);
          if (!existingOrder) {
            return tx.createOrder({
              sessionId: openSession.id,
              tableId: table.id,
              tableCode: table.code,
              items: resolvedItems,
            });
          }

          if (existingOrder.status !== 'OPEN') {
            throw new ServiceError(
              409,
              'ORDER_LOCKED_FOR_PAYMENT',
              'Đơn đang chờ thanh toán hoặc đã kết thúc, không thể gọi thêm món.',
            );
          }

          return tx.addOrderItems(existingOrder.id, resolvedItems);
        },
      );

      this.publisher.emitOrderUpdated({
        order: updatedOrder,
        reason: 'ITEMS_ADDED',
        notifyKds: true,
      });

      const payload: CreateOrderResponse = {
        mode: 'DIRECT_ORDER',
        order: updatedOrder,
      };
      if (idempotencyKey) {
        await this.pendingStore.saveIdempotencyRecord(
          'create-order',
          idempotencyKey,
          {
            statusCode: 201,
            body: payload,
            createdAt: new Date(this.now()).toISOString(),
          },
        );
      }

      return { statusCode: 201, payload };
    }

    // If caller supplied a stale sessionToken while table has no open session, reject per TC-11.
    if (!openSession && options.sessionToken) {
      const access = await this.repository.findSessionAccessByToken(
        options.sessionToken,
      );
      if (!access) {
        throw new ServiceError(
          403,
          'SESSION_ACCESS_DENIED',
          'Phiên truy cập trước đó đã kết thúc. Vui lòng quét lại mã QR tại bàn.',
        );
      }
    }

    const existingPendingForTable =
      await this.pendingStore.listPendingRequests(table.id);
    if (existingPendingForTable.length >= MAX_PENDING_PER_TABLE) {
      throw new ServiceError(
        429,
        'RATE_LIMITED',
        'Bàn đang có quá nhiều yêu cầu chờ duyệt. Vui lòng đợi nhân viên xác nhận.',
      );
    }

    const nowMs = this.now();
    const requestId = `REQ-${randomUUID().toUpperCase()}`;
    const pendingToken = `pt_${randomBytes(16).toString('hex')}`;
    const pendingItems: PendingOrderItemDto[] = resolvedItems.map(
      (item, idx) => ({
        id: `PIT-${idx + 1}-${randomUUID().slice(0, 6).toUpperCase()}`,
        menuItemId: item.menuItemId,
        name: item.name,
        quantity: item.quantity,
        unitPriceVnd: item.unitPriceVnd,
        note: item.note,
      }),
    );

    const totalVnd = pendingItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPriceVnd,
      0,
    );

    assertOrderTotalVnd(totalVnd);
    const pendingRequest: PendingOrderRequestDto = {
      id: requestId,
      tableId: table.id,
      tableCode: table.code,
      status: 'PENDING',
      items: pendingItems,
      totalVnd,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + this.pendingTtlSeconds * 1000).toISOString(),
    };

    const payload: CreateOrderResponse = {
      mode: 'PENDING',
      request: pendingRequest,
      pendingToken,
    };
    await this.pendingStore.savePendingRequest(
      { request: pendingRequest, pendingToken },
      this.pendingTtlSeconds,
      idempotencyKey
        ? {
            key: idempotencyKey,
            response: {
              statusCode: 202,
              body: payload,
              createdAt: new Date(nowMs).toISOString(),
            },
          }
        : undefined,
    );
    this.publisher.emitOrderPending(pendingRequest);

    return { statusCode: 202, payload };
  }

  /**
   * CN-04 / TC-11: Retrieve order details for authorized customer session or staff.
   */
  public async getOrder(
    orderId: string,
    actor: { sessionToken?: string; staff?: StaffUserContext },
  ): Promise<OrderDto> {
    const order = await this.repository.findOrderById(orderId);
    if (!order) {
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng.',
      );
    }

    if (actor.staff) {
      return order;
    }

    if (actor.sessionToken) {
      const access = await this.repository.findSessionAccessByToken(
        actor.sessionToken,
      );
      if (access && access.sessionId === order.sessionId) {
        return order;
      }
    }

    throw new ServiceError(
      403,
      'SESSION_ACCESS_DENIED',
      'Bạn không có quyền xem đơn hàng của lượt phục vụ này.',
    );
  }

  /**
   * QD-07: Cancel a PENDING request stored in Redis before SERVER approves it.
   */
  public cancelPendingRequest(
    requestId: string,
    actor: { pendingToken?: string; staff?: StaffUserContext; reason?: string },
  ) {
    return this.withLock(
      REDIS_KEYS.approveLock(requestId),
      () => this.cancelPendingRequestImpl(requestId, actor),
      'REQUEST_ALREADY_PROCESSED',
    );
  }

  private async cancelPendingRequestImpl(
    requestId: string,
    actor: { pendingToken?: string; staff?: StaffUserContext; reason?: string },
  ): Promise<CancelPendingRequestResponse> {
    const isServer = actor.staff?.role === 'SERVER';
    if (actor.staff && !isServer)
      throw new ServiceError(
        403, 'FORBIDDEN', 'Bạn không có quyền từ chối yêu cầu.',
      );

    const approval = await this.repository.getReceipt(`approved:${requestId}`);
    if (approval) {
      if (!isServer && (
        !actor.pendingToken || approval.fingerprint !== this.digest(actor.pendingToken)
      ))
        throw new ServiceError(403, 'SESSION_ACCESS_DENIED', 'Không có quyền hủy yêu cầu này.');
      throw new ServiceError(409, 'REQUEST_ALREADY_PROCESSED', 'Yêu cầu đã được duyệt.');
    }
    const stored = await this.pendingStore.getPendingRequest(requestId);
    if (!stored) {
      throw new ServiceError(
        410,
        'REQUEST_EXPIRED',
        'Yêu cầu chờ duyệt không tồn tại, đã hết hạn hoặc đã được xử lý.',
      );
    }

    const isOwner = Boolean(
      actor.pendingToken && actor.pendingToken === stored.pendingToken,
    );
    if (!isServer && !isOwner) {
      throw new ServiceError(
        403,
        'SESSION_ACCESS_DENIED',
        'Không có quyền hủy yêu cầu chờ duyệt này.',
      );
    }

    const reason = actor.reason?.trim();
    if (isServer ? !reason || reason.length > 1000 : actor.reason !== undefined)
      throw new ServiceError(
        400, 'VALIDATION_ERROR', isServer
          ? 'Lý do từ chối phải từ 1 đến 1.000 ký tự.'
          : 'Khách tự hủy yêu cầu không cần lý do.',
      );

    const status = isServer ? 'REJECTED' : 'CANCELLED';
    if (stored.request.status !== 'PENDING') {
      if (stored.request.status === status && stored.request.rejectionReason === reason) {
        this.publisher.emitPendingCancelled?.(stored.request);
        return { request: stored.request };
      }
      throw new ServiceError(409, 'REQUEST_ALREADY_PROCESSED', 'Yêu cầu đã được xử lý.');
    }

    const now = this.now();
    const cancelled: PendingOrderRequestDto = {
      ...stored.request,
      status,
      ...(isServer ? { rejectionReason: reason } : {}),
      decidedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + this.pendingTtlSeconds * 1000).toISOString(),
    };
    const saved = await this.pendingStore.finalizePendingRequest(
      {
        request: cancelled,
        pendingToken: stored.pendingToken,
        decidedBy: isServer
          ? { type: 'STAFF', id: actor.staff!.id }
          : { type: 'CUSTOMER', id: this.digest(stored.pendingToken) },
      },
      this.pendingTtlSeconds,
    );
    if (!saved)
      throw new ServiceError(409, 'REQUEST_ALREADY_PROCESSED', 'Yêu cầu đã được xử lý hoặc hết hạn.');
    this.publisher.emitPendingCancelled?.(cancelled);
    return {
      request: cancelled,
    };
  }

  /**
   * CN-02 / CN-12 / QD-01 / QD-05 / QD-12 / TC-02 / TC-03 / TC-19:
   * - Acquires Redis distributed locks on requestId and tableId to prevent duplicate approvals.
   * - Re-validates menu availability while preserving locked unitPriceVnd from the pending request.
   * - Commits ServiceSession + SessionAccess + Order + OrderItems in ONE PostgreSQL transaction.
   * - Deletes Redis pending record and emits `order:confirmed` to KDS ONLY AFTER commit succeeds.
   */
  public async approvePendingRequest(
    requestId: string,
    staff: StaffUserContext,
    _idempotencyKey?: string,
  ): Promise<ApproveOrderResponse> {
    if (staff.role !== 'SERVER') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên phục vụ mới được duyệt yêu cầu.',
      );
    }

    const approveLockKey = REDIS_KEYS.approveLock(requestId);
    const approveLockToken = await this.pendingStore.acquireLock(
      approveLockKey,
      60_000,
    );
    if (!approveLockToken) {
      throw new ServiceError(
        409,
        'REQUEST_ALREADY_PROCESSED',
        'Yêu cầu này đang được nhân viên khác xử lý.',
      );
    }

    let tableLockKey: string | null = null;
    let tableLockToken: string | null = null;

    try {
      const [stored, previousApproval] = await Promise.all([
        this.pendingStore.getPendingRequest(requestId),
        this.repository.getReceipt(`approved:${requestId}`),
      ]);
      if (!stored && !previousApproval) {
        throw new ServiceError(
          410,
          'REQUEST_EXPIRED',
          'Yêu cầu chờ duyệt đã hết hạn hoặc đã được xử lý trước đó.',
        );
      }
      if (stored && stored.request.status !== 'PENDING')
        throw new ServiceError(409, 'REQUEST_ALREADY_PROCESSED', 'Yêu cầu đã được xử lý.');

      const previous = previousApproval?.result as
        ApproveOrderResponse | undefined;
      tableLockKey = REDIS_KEYS.tableLock(
        stored?.request.tableId ?? previous!.order.tableId,
      );
      tableLockToken = await this.pendingStore.acquireLock(
        tableLockKey,
        60_000,
      );
      if (!tableLockToken) {
        throw new ServiceError(
          409,
          'CONCURRENT_MODIFICATION',
          'Bàn đang có thao tác mở lượt khác, vui lòng thử lại.',
        );
      }

      if (previousApproval && previous) {
        if (
          stored &&
          previousApproval.fingerprint !== this.digest(stored.pendingToken)
        ) {
          throw new ServiceError(
            409,
            'IDEMPOTENCY_CONFLICT',
            'Mã yêu cầu thuộc một lượt đã xử lý trước đó.',
          );
        }
        return await this.completeApproval(requestId, previous);
      }
      if (!stored)
        throw new ServiceError(
          410,
          'REQUEST_EXPIRED',
          'Yêu cầu chờ duyệt đã hết hạn.',
        );

      // TC-03: Re-check menu availability before committing (keep locked unitPriceVnd per QD-05).
      const menuIds = stored.request.items.map((item) => item.menuItemId);
      const menuMap = await this.repository.getMenuItemsByIds(menuIds);
      const unavailableItems: Array<{ menuItemId: string; name: string }> = [];

      for (const pendingItem of stored.request.items) {
        const currentMenu = menuMap.get(pendingItem.menuItemId);
        if (!currentMenu || !currentMenu.available) {
          unavailableItems.push({
            menuItemId: pendingItem.menuItemId,
            name: pendingItem.name,
          });
        }
      }

      if (unavailableItems.length > 0) {
        throw new ServiceError(
          409,
          'MENU_ITEM_UNAVAILABLE',
          'Một số món trong yêu cầu đã hết hoặc ngừng bán, không thể duyệt.',
          { unavailableItems },
        );
      }

      const itemsToCommit: CreateOrderItemRecordInput[] =
        stored.request.items.map((item) => ({
          menuItemId: item.menuItemId,
          name: item.name,
          quantity: item.quantity,
          unitPriceVnd: item.unitPriceVnd, // Locked price from submission (QD-05)
          note: item.note,
        }));

      // PostgreSQL transaction: if this throws, Redis pending data is NOT deleted and NO event is emitted (TC-19).
      const committed = await this.commitReceipt(
        `approved:${requestId}`,
        this.digest(stored.pendingToken),
        async (tx) => {
          const table = await tx.findTableById(stored.request.tableId);
          if (!table) {
            throw new ServiceError(404, 'INVALID_QR', 'Không tìm thấy bàn.');
          }
          if (table.operationalStatus !== 'ACTIVE') {
            throw new ServiceError(
              403,
              'TABLE_INACTIVE',
              'Bàn đã ngừng phục vụ.',
            );
          }

          let session = await tx.findOpenSessionByTableId(table.id);
          let order: OrderDto;

          if (!session) {
            session = await tx.createSession({
              tableId: table.id,
              openedByStaffId: staff.id,
            });
            order = await tx.createOrder({
              sessionId: session.id,
              tableId: table.id,
              tableCode: table.code,
              items: itemsToCommit,
            });
          } else {
            // TC-05: Second guest at same table merges into the existing open order.
            const existingOrder = await tx.findOrderBySessionId(session.id);
            if (!existingOrder) {
              order = await tx.createOrder({
                sessionId: session.id,
                tableId: table.id,
                tableCode: table.code,
                items: itemsToCommit,
              });
            } else {
              if (existingOrder.status !== 'OPEN') {
                throw new ServiceError(
                  409,
                  'ORDER_LOCKED_FOR_PAYMENT',
                  'Đơn hiện tại của bàn đang chờ thanh toán, không thể gộp thêm món.',
                );
              }
              order = await tx.addOrderItems(existingOrder.id, itemsToCommit);
            }
          }

          const access = await tx.createSessionAccess(session.id);
          return { session, order, sessionToken: access.token };
        },
      );

      return await this.completeApproval(requestId, committed);
    } finally {
      if (tableLockKey && tableLockToken) {
        await this.pendingStore.releaseLock(tableLockKey, tableLockToken);
      }
      await this.pendingStore.releaseLock(approveLockKey, approveLockToken);
    }
  }

  private async completeApproval(
    requestId: string,
    committed: ApproveOrderResponse,
  ): Promise<ApproveOrderResponse> {
    // Retry this work even when the database receipt already exists. Notifications may repeat;
    // order creation must not. Read current state so a replay cannot resurrect a closed session.
    await this.pendingStore.deletePendingRequest(
      requestId,
      committed.order.tableId,
    );
    const [session, order] = await Promise.all([
      this.repository.findSessionById(committed.session.id),
      this.repository.findOrderById(committed.order.id),
    ]);
    if (!session || !order)
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng đã duyệt.',
      );
    if (session.status === 'OPEN') {
      this.publisher.emitOrderConfirmed({
        session,
        order,
        pendingRequestId: requestId,
      });
      this.publisher.emitOrderUpdated({
        order,
        reason: 'ORDER_APPROVED',
        notifyKds: false,
      });
    }
    return { session, order, sessionToken: committed.sessionToken };
  }

  /**
   * CN-03 / QD-05 / QD-06 / QD-10 / TC-02 / TC-04 / TC-09 / TC-11:
   * Add new items directly into an OPEN order using current menu prices (separate lines).
   */
  public addItemsToOrder(
    orderId: string,
    body: AddOrderItemsBody,
    options: { sessionToken?: string; idempotencyKey?: string } = {},
  ) {
    const normalizedOrderId = orderId.trim();
    return this.withIdempotency(
      `add:${normalizedOrderId}`,
      options.idempotencyKey,
      options.sessionToken || '',
      body,
      async (key) => {
        const order = await this.repository.findOrderById(normalizedOrderId);
        return this.withLock(
          order
            ? REDIS_KEYS.tableLock(order.tableId)
            : 'cafe:lock:invalid-order',
          () =>
            this.addItemsToOrderImpl(normalizedOrderId, body, {
              ...options,
              idempotencyKey: key,
            }),
        );
      },
    );
  }

  private async addItemsToOrderImpl(
    orderId: string,
    body: AddOrderItemsBody,
    options: { sessionToken?: string; idempotencyKey?: string } = {},
  ): Promise<OrderDto> {
    const idemKey = options.idempotencyKey?.trim();
    if (idemKey) {
      const cached = await this.pendingStore.getIdempotencyRecord(
        'add-order-items',
        idemKey,
      );
      if (cached) {
        return cached.body as OrderDto;
      }
    }

    const validatedInputs = this.validateOrderItemInputs(body.items);

    const existingOrder = await this.repository.findOrderById(orderId);
    if (!existingOrder) {
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng.',
      );
    }

    if (!options.sessionToken) {
      throw new ServiceError(
        403,
        'SESSION_ACCESS_DENIED',
        'Thiếu mã phiên lượt phục vụ hợp lệ để gọi thêm món.',
      );
    }

    const access = await this.repository.findSessionAccessByToken(
      options.sessionToken,
    );
    if (!access || access.sessionId !== existingOrder.sessionId) {
      throw new ServiceError(
        403,
        'SESSION_ACCESS_DENIED',
        'Phiên truy cập không thuộc lượt phục vụ của đơn hàng này.',
      );
    }

    const session = await this.repository.findSessionById(
      existingOrder.sessionId,
    );
    if (!session || session.status !== 'OPEN') {
      throw new ServiceError(
        409,
        'SESSION_CLOSED',
        'Lượt phục vụ đã kết thúc.',
      );
    }

    if (existingOrder.status !== 'OPEN') {
      throw new ServiceError(
        409,
        'ORDER_LOCKED_FOR_PAYMENT',
        'Đơn đang chờ thanh toán hoặc đã kết thúc, không thể gọi thêm món.',
      );
    }

    const resolvedItems = await this.resolveAndValidateMenuItems(
      validatedInputs,
      true,
    );

    const updatedOrder = await this.commitReceipt(
      idemKey ? `add:${idemKey}` : undefined,
      JSON.stringify(body),
      async (tx) => {
        const latestOrder = await tx.findOrderById(orderId);
        if (!latestOrder) {
          throw new ServiceError(
            404,
            'ORDER_NOT_FOUND',
            'Không tìm thấy đơn hàng.',
          );
        }
        if (latestOrder.status !== 'OPEN') {
          throw new ServiceError(
            409,
            'ORDER_LOCKED_FOR_PAYMENT',
            'Đơn đang chờ thanh toán hoặc đã kết thúc, không thể gọi thêm món.',
          );
        }

        return tx.addOrderItems(orderId, resolvedItems);
      },
    );

    if (idemKey) {
      await this.pendingStore.saveIdempotencyRecord(
        'add-order-items',
        idemKey,
        {
          statusCode: 201,
          body: updatedOrder,
          createdAt: new Date(this.now()).toISOString(),
        },
      );
    }

    this.publisher.emitOrderUpdated({
      order: updatedOrder,
      reason: 'ITEMS_ADDED',
      notifyKds: true,
    });

    return updatedOrder;
  }

  /**
   * CN-05 / QD-05 / QD-07 / QD-08 / TC-07 / TC-08 / TC-09:
   * Edit or cancel a CONFIRMED item. Only its customer can cancel an UNAVAILABLE item.
   */
  public async updateOrderItem(
    orderId: string,
    itemId: string,
    body: UpdateOrderItemBody,
    actor: { sessionToken?: string; staff?: StaffUserContext },
  ): Promise<UpdateOrderItemResponse> {
    const normalizedOrderId = orderId.trim();
    const normalizedItemId = itemId.trim();
    const found = await this.repository.findOrderItemById(normalizedItemId);
    if (!found || found.order.id !== normalizedOrderId) {
      throw new ServiceError(
        404,
        'ORDER_ITEM_NOT_FOUND',
        'Không tìm thấy dòng món trong đơn hàng.',
      );
    }

    let actorType: 'CUSTOMER' | 'STAFF';
    let actorId: string;

    if (actor.staff) {
      if (actor.staff.role !== 'SERVER') {
        throw new ServiceError(
          403,
          'FORBIDDEN',
          'Chỉ khách thuộc lượt hoặc nhân viên phục vụ mới được điều chỉnh/hủy dòng món.',
        );
      }
      actorType = 'STAFF';
      actorId = actor.staff.id;
    } else if (actor.sessionToken) {
      const access = await this.repository.findSessionAccessByToken(
        actor.sessionToken,
      );
      if (!access || access.sessionId !== found.order.sessionId) {
        throw new ServiceError(
          403,
          'SESSION_ACCESS_DENIED',
          'Không có quyền điều chỉnh món của lượt phục vụ này.',
        );
      }
      actorType = 'CUSTOMER';
      actorId = access.id;
    } else {
      throw new ServiceError(
        401,
        'UNAUTHORIZED',
        'Thiếu thông tin xác thực để chỉnh sửa món.',
      );
    }

    if (found.order.status !== 'OPEN') {
      throw new ServiceError(
        409,
        'ORDER_LOCKED_FOR_PAYMENT',
        'Đơn đang chờ thanh toán hoặc đã kết thúc, không thể sửa hoặc hủy món.',
      );
    }

    if (body.cancel === true) {
      const committed = await this.repository.runInTransaction(async (tx) => {
        const latest = await tx.findOrderItemById(normalizedItemId);
        if (!latest || latest.order.id !== normalizedOrderId) {
          throw new ServiceError(
            404,
            'ORDER_ITEM_NOT_FOUND',
            'Không tìm thấy dòng món trong đơn hàng.',
          );
        }
        if (latest.order.status !== 'OPEN') {
          throw new ServiceError(
            409,
            'ORDER_LOCKED_FOR_PAYMENT',
            'Đơn đang chờ thanh toán hoặc đã kết thúc.',
          );
        }

        if (latest.item.status === 'UNAVAILABLE' && actorType !== 'CUSTOMER') {
          throw new ServiceError(
            403,
            'FORBIDDEN',
            'Chỉ khách của lượt phục vụ được xác nhận hủy món không thể phục vụ.',
          );
        }
        if (latest.item.paidQuantity > 0) {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Không thể hủy món đã được thanh toán.',
          );
        }
        const updated = await tx.updateOrderItem(
          normalizedItemId,
          { status: 'CANCELLED' },
          actorType === 'CUSTOMER'
            ? ['CONFIRMED', 'UNAVAILABLE']
            : ['CONFIRMED'],
        );

        const auditLog = await tx.createAuditLog({
          orderItemId: normalizedItemId,
          actorType,
          actorId,
          action: 'CANCEL',
          reason: body.reason?.trim() || 'Khách xác nhận hủy món',
          previousQuantity: latest.item.quantity,
          newQuantity: latest.item.quantity,
        });

        return { ...updated, auditLog };
      });

      this.publisher.emitItemUpdated({
        orderId: committed.order.id,
        sessionId: committed.order.sessionId,
        tableId: committed.order.tableId,
        item: committed.item,
        notifyKds: true,
      });
      this.publisher.emitOrderUpdated({
        order: committed.order,
        reason: 'ITEM_CANCELLED',
        notifyKds: false,
      });

      return committed;
    }

    if (body.quantity === undefined && body.note === undefined) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Cần cung cấp số lượng mới, ghi chú mới hoặc yêu cầu hủy món.',
      );
    }

    if (
      body.quantity !== undefined &&
      (!Number.isInteger(body.quantity) || body.quantity <= 0)
    ) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Số lượng món phải là số nguyên dương.',
      );
    }

    const committed = await this.repository.runInTransaction(async (tx) => {
      const latest = await tx.findOrderItemById(normalizedItemId);
      if (!latest || latest.order.id !== normalizedOrderId) {
        throw new ServiceError(
          404,
          'ORDER_ITEM_NOT_FOUND',
          'Không tìm thấy dòng món trong đơn hàng.',
        );
      }
      if (latest.order.status !== 'OPEN') {
        throw new ServiceError(
          409,
          'ORDER_LOCKED_FOR_PAYMENT',
          'Đơn đang chờ thanh toán hoặc đã kết thúc.',
        );
      }

      // QD-05: Increasing quantity must re-check menu availability inside transaction while keeping locked unitPriceVnd.
      if (
        body.quantity !== undefined &&
        body.quantity > latest.item.quantity
      ) {
        const menuMap = await tx.getMenuItemsByIds([latest.item.menuItemId]);
        const menuItem = menuMap.get(latest.item.menuItemId);
        if (!menuItem || !menuItem.available) {
          throw new ServiceError(
            409,
            'MENU_ITEM_UNAVAILABLE',
            `Món "${latest.item.name}" hiện đã hết hoặc ngừng bán, không thể tăng số lượng.`,
          );
        }
      }

      const patch: { quantity?: number; note?: string } = {};
      if (body.quantity !== undefined) patch.quantity = body.quantity;
      if (body.note !== undefined) patch.note = body.note.trim();

      const updated = await tx.updateOrderItem(normalizedItemId, patch, [
        'CONFIRMED',
      ]);
      const auditLog = await tx.createAuditLog({
        orderItemId: normalizedItemId,
        actorType,
        actorId,
        action: body.quantity !== undefined ? 'UPDATE_QUANTITY' : 'UPDATE_NOTE',
        reason: body.reason?.trim() || null,
        previousQuantity: latest.item.quantity,
        newQuantity: updated.item.quantity,
        previousNote: latest.item.note,
        newNote: updated.item.note,
      });

      return { ...updated, auditLog };
    });

    this.publisher.emitItemUpdated({
      orderId: committed.order.id,
      sessionId: committed.order.sessionId,
      tableId: committed.order.tableId,
      item: committed.item,
      notifyKds: true,
    });
    this.publisher.emitOrderUpdated({
      order: committed.order,
      reason: 'ITEM_UPDATED',
      notifyKds: false,
    });

    return committed;
  }

  /**
   * CN-06 / QD-02 / QD-06 / TC-06:
   * BARISTA advances item one-way: CONFIRMED -> PREPARING -> READY.
   */
  public async updateItemKdsStatus(
    itemId: string,
    nextStatus: KdsNextItemStatus,
    staff: StaffUserContext,
  ): Promise<OrderItemActionResponse> {
    if (staff.role !== 'BARISTA') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên pha chế mới được cập nhật tiến độ pha chế.',
      );
    }

    if (nextStatus !== 'PREPARING' && nextStatus !== 'READY') {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Trạng thái KDS hợp lệ chỉ gồm PREPARING hoặc READY.',
      );
    }

    const expectedFrom =
      nextStatus === 'PREPARING'
        ? (['CONFIRMED'] as const)
        : (['PREPARING'] as const);

    const committed = await this.repository.runInTransaction(async (tx) => {
      const updated = await tx.updateOrderItem(itemId, { status: nextStatus }, [
        ...expectedFrom,
      ]);

      await tx.createAuditLog({
        orderItemId: itemId,
        actorType: 'STAFF',
        actorId: staff.id,
        action: nextStatus === 'PREPARING' ? 'MARK_PREPARING' : 'MARK_READY',
      });

      return updated;
    });

    this.publisher.emitItemUpdated({
      orderId: committed.order.id,
      sessionId: committed.order.sessionId,
      tableId: committed.order.tableId,
      item: committed.item,
      notifyKds: true,
    });
    this.publisher.emitOrderUpdated({
      order: committed.order,
      reason: `ITEM_${nextStatus}`,
      notifyKds: false,
    });

    return committed;
  }

  /**
   * CN-07 / QD-02 / QD-08 / TC-08:
   * BARISTA marks CONFIRMED or PREPARING item as UNAVAILABLE with mandatory non-empty reason.
   */
  public async markItemUnavailable(
    itemId: string,
    reason: string,
    staff: StaffUserContext,
  ): Promise<OrderItemActionResponse> {
    if (staff.role !== 'BARISTA') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên pha chế mới được báo món không thể phục vụ.',
      );
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Bắt buộc nhập lý do khi báo món không thể phục vụ.',
      );
    }

    const committed = await this.repository.runInTransaction(async (tx) => {
      const updated = await tx.updateOrderItem(
        itemId,
        { status: 'UNAVAILABLE', unavailableReason: trimmedReason },
        ['CONFIRMED', 'PREPARING'],
      );

      await tx.createAuditLog({
        orderItemId: itemId,
        actorType: 'STAFF',
        actorId: staff.id,
        action: 'MARK_UNAVAILABLE',
        reason: trimmedReason,
      });

      return updated;
    });

    this.publisher.emitItemUpdated({
      orderId: committed.order.id,
      sessionId: committed.order.sessionId,
      tableId: committed.order.tableId,
      item: committed.item,
      notifyKds: true,
    });
    this.publisher.emitOrderUpdated({
      order: committed.order,
      reason: 'ITEM_UNAVAILABLE',
      notifyKds: false,
    });

    return committed;
  }

  /**
   * CN-08 / QD-02 / QD-06 / TC-06 / TC-17:
   * SERVER confirms delivery (READY -> SERVED). Atomic transition prevents duplicate serve.
   */
  public async markItemServed(
    itemId: string,
    staff: StaffUserContext,
  ): Promise<OrderItemActionResponse> {
    if (staff.role !== 'SERVER') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên phục vụ mới được xác nhận đã giao món.',
      );
    }

    const committed = await this.repository.runInTransaction(async (tx) => {
      const updated = await tx.updateOrderItem(itemId, { status: 'SERVED' }, [
        'READY',
      ]);
      await tx.createAuditLog({
        orderItemId: itemId,
        actorType: 'STAFF',
        actorId: staff.id,
        action: 'MARK_SERVED',
      });
      return updated;
    });

    this.publisher.emitItemUpdated({
      orderId: committed.order.id,
      sessionId: committed.order.sessionId,
      tableId: committed.order.tableId,
      item: committed.item,
      notifyKds: true,
    });
    this.publisher.emitOrderUpdated({
      order: committed.order,
      reason: 'ITEM_SERVED',
      notifyKds: false,
    });

    return committed;
  }

  /**
   * CN-12 / QD-10 / TC-12:
   * Close an OPEN session without payment ONLY when there are no billable items
   * (empty order or all items CANCELLED) and no recorded payment.
   */
  public async closeEmptySession(sessionId: string, staff: StaffUserContext) {
    const session = await this.repository.findSessionById(sessionId);
    return this.withLock(
      session
        ? REDIS_KEYS.tableLock(session.tableId)
        : 'cafe:lock:invalid-session',
      () => this.closeEmptySessionImpl(sessionId, staff),
    );
  }

  private async closeEmptySessionImpl(
    sessionId: string,
    staff: StaffUserContext,
  ): Promise<CloseEmptySessionResponse> {
    if (staff.role !== 'SERVER') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên phục vụ mới được đóng lượt phục vụ.',
      );
    }

    const committed = await this.repository.runInTransaction(async (tx) => {
      const session = await tx.findSessionById(sessionId);
      if (!session) {
        throw new ServiceError(
          404,
          'SESSION_NOT_FOUND',
          'Không tìm thấy lượt phục vụ.',
        );
      }
      if (session.status !== 'OPEN') {
        throw new ServiceError(
          409,
          'SESSION_CLOSED',
          'Lượt phục vụ đã được đóng trước đó.',
        );
      }

      let order = await tx.findOrderBySessionId(session.id);
      if (order) {
        assertUnavailableItemsResolved(order.items);
        const hasActiveOrBillableItems = order.items.some(
          (item) => item.status !== 'CANCELLED',
        );
        if (hasActiveOrBillableItems || order.paidVnd > 0) {
          throw new ServiceError(
            409,
            'SESSION_HAS_BILLABLE_ITEMS',
            'Lượt phục vụ vẫn còn món hợp lệ hoặc đã phát sinh thanh toán, không thể đóng không thu tiền.',
          );
        }
      }

      if ((await this.pendingStore.listPendingRequests(session.tableId)).length)
        throw new ServiceError(
          409,
          'CONCURRENT_MODIFICATION',
          'Bàn còn yêu cầu chờ duyệt. Hãy xử lý trước khi đóng lượt.',
        );
      if (order) order = await tx.updateOrderStatus(order.id, 'CANCELLED');

      const closedSession = await tx.closeSession({
        sessionId: session.id,
        closedByStaffId: staff.id,
        closeReason: 'EMPTY_OR_ALL_CANCELLED',
      });

      const table = await tx.findTableById(session.tableId);
      if (!table) {
        throw new ServiceError(404, 'INVALID_QR', 'Không tìm thấy bàn.');
      }

      return { session: closedSession, order, table };
    });

    this.publisher.emitSessionClosed({
      session: committed.session,
      table: committed.table,
    });

    return committed;
  }

  public async getPosOverview(
    staff: StaffUserContext,
  ): Promise<PosOverviewResponse> {
    if (staff.role !== 'SERVER') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên phục vụ mới được xem màn hình POS.',
      );
    }

    const [tables, pendingRecords, openOrders] = await Promise.all([
      this.repository.listTables(),
      this.pendingStore.listPendingRequests(),
      this.repository.listOpenOrders(),
    ]);

    return {
      tables,
      shiftPaidVnd: 0,
      pendingRequests: pendingRecords.map((r) => r.request),
      openOrders,
    };
  }

  public async getRequestStatus(
    requestId: string,
    pendingToken?: string,
  ): Promise<PendingRequestStatusResponse> {
    if (!pendingToken)
      throw new ServiceError(
        403,
        'SESSION_ACCESS_DENIED',
        'Cần mã sở hữu yêu cầu.',
      );
    const durable = await this.repository.getReceipt(`approved:${requestId}`);
    if (durable) {
      if (durable.fingerprint !== this.digest(pendingToken))
        throw new ServiceError(
          403,
          'SESSION_ACCESS_DENIED',
          'Mã sở hữu không hợp lệ.',
        );
      const response = durable.result as ApproveOrderResponse;
      if (
        !(await this.repository.findSessionAccessByToken(response.sessionToken))
      )
        throw new ServiceError(
          410,
          'SESSION_CLOSED',
          'Lượt phục vụ đã kết thúc.',
        );
      return { mode: 'APPROVED' as const, ...response };
    }
    const stored = await this.pendingStore.getPendingRequest(requestId);
    if (!stored)
      throw new ServiceError(
        410,
        'REQUEST_EXPIRED',
        'Yêu cầu đã hết hạn hoặc đã hủy.',
      );
    if (stored.pendingToken !== pendingToken)
      throw new ServiceError(
        403,
        'SESSION_ACCESS_DENIED',
        'Mã sở hữu không hợp lệ.',
      );
    const status = stored.request.status;
    if (status === 'REJECTED' || status === 'CANCELLED')
      return { mode: status, request: stored.request };
    return { mode: 'PENDING', request: stored.request };
  }

  /**
   * KDS queue strictly reads committed PostgreSQL orders (CONFIRMED / PREPARING / READY).
   * Pending requests in Redis NEVER appear here (TC-02, TC-19).
   */
  public async getKdsQueue(staff: StaffUserContext): Promise<KdsQueueResponse> {
    if (staff.role !== 'BARISTA') {
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ nhân viên pha chế mới được xem hàng đợi KDS.',
      );
    }

    const openOrders = await this.repository.listOpenOrders();
    const queue: KdsQueueItemDto[] = [];
    const ready: KdsQueueItemDto[] = [];

    for (const order of openOrders) {
      for (const item of order.items) {
        const dto: KdsQueueItemDto = {
          item,
          orderId: order.id,
          sessionId: order.sessionId,
          tableId: order.tableId,
          tableCode: order.tableCode,
          orderCreatedAt: order.createdAt,
        };
        if (item.status === 'CONFIRMED' || item.status === 'PREPARING') {
          queue.push(dto);
        } else if (item.status === 'READY') {
          ready.push(dto);
        }
      }
    }

    const byItemCreatedAt = (a: KdsQueueItemDto, b: KdsQueueItemDto) =>
      Date.parse(a.item.createdAt) - Date.parse(b.item.createdAt);
    queue.sort(byItemCreatedAt);
    ready.sort(byItemCreatedAt);

    return { queue, ready };
  }

  private validateOrderItemInputs(
    items: OrderItemInput[] | undefined,
  ): OrderItemInput[] {
    if (!Array.isArray(items) || items.length === 0) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Danh sách món đặt phải có ít nhất một món.',
      );
    }

    for (const item of items) {
      if (
        !item ||
        typeof item.menuItemId !== 'string' ||
        !item.menuItemId.trim()
      ) {
        throw new ServiceError(400, 'VALIDATION_ERROR', 'Mã món không hợp lệ.');
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new ServiceError(
          400,
          'VALIDATION_ERROR',
          'Số lượng món phải là số nguyên dương.',
        );
      }
      if (
        item.expectedPriceVnd !== undefined &&
        (!Number.isInteger(item.expectedPriceVnd) || item.expectedPriceVnd <= 0)
      ) {
        throw new ServiceError(
          400,
          'VALIDATION_ERROR',
          'Đơn giá hiển thị không hợp lệ.',
        );
      }
    }

    return items;
  }

  private digest(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }

  private async withLock<T>(
    key: string,
    fn: () => Promise<T>,
    conflictCode: ApiErrorCode = 'CONCURRENT_MODIFICATION',
  ): Promise<T> {
    const token = await this.pendingStore.acquireLock(key, 60_000);
    if (!token)
      throw new ServiceError(
        409,
        conflictCode,
        'Bàn đang được xử lý, vui lòng thử lại.',
      );
    try {
      return await fn();
    } finally {
      await this.pendingStore.releaseLock(key, token);
    }
  }

  private async commitReceipt<T>(
    key: string | undefined,
    fingerprint: string,
    fn: (tx: ServiceTransaction) => Promise<T>,
  ): Promise<T> {
    return this.repository.runInTransaction(async (tx) => {
      if (key) {
        const existing = await tx.getReceipt(key);
        if (existing) {
          if (existing.fingerprint !== fingerprint)
            throw new ServiceError(
              409,
              'IDEMPOTENCY_CONFLICT',
              'Mã yêu cầu đã được dùng với nội dung khác.',
            );
          return existing.result as T;
        }
      }
      const result = await fn(tx);
      if (key) await tx.saveReceipt(key, fingerprint, result);
      return result;
    });
  }

  private async withIdempotency<T>(
    scope: string,
    key: string | undefined,
    actor: string,
    body: unknown,
    fn: (key?: string) => Promise<T>,
  ): Promise<T> {
    if (!key) return fn();
    const scoped = this.digest(`${scope}:${actor}:${key}`);
    const fingerprint = this.digest(JSON.stringify(body));
    const lock = `cafe:lock:intent:${scoped}`;
    const token = await this.pendingStore.acquireLock(lock, 60_000);
    if (!token)
      throw new ServiceError(
        409,
        'CONCURRENT_MODIFICATION',
        'Yêu cầu đang được xử lý, vui lòng thử lại.',
      );
    try {
      const existing = await this.pendingStore.getIdempotencyRecord(
        'intent',
        scoped,
      );
      if (existing && existing.body !== fingerprint)
        throw new ServiceError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Mã yêu cầu đã được dùng với nội dung khác.',
        );
      await this.pendingStore.saveIdempotencyRecord('intent', scoped, {
        body: fingerprint,
        statusCode: 200,
        createdAt: new Date(this.now()).toISOString(),
      });
      return await fn(scoped);
    } finally {
      await this.pendingStore.releaseLock(lock, token);
    }
  }

  private async resolveAndValidateMenuItems(
    inputs: OrderItemInput[],
    checkPriceMismatch: boolean,
  ): Promise<CreateOrderItemRecordInput[]> {
    const menuMap = await this.repository.getMenuItemsByIds(
      inputs.map((i) => i.menuItemId),
    );
    const unavailableItems: Array<{ menuItemId: string; name?: string }> = [];
    const priceChanges: Array<{
      menuItemId: string;
      name: string;
      expectedPriceVnd: number;
      currentPriceVnd: number;
    }> = [];

    const resolved: CreateOrderItemRecordInput[] = [];

    for (const input of inputs) {
      const menuItem = menuMap.get(input.menuItemId);
      if (!menuItem || !menuItem.available) {
        unavailableItems.push({
          menuItemId: input.menuItemId,
          name: menuItem?.name,
        });
        continue;
      }

      if (
        checkPriceMismatch &&
        input.expectedPriceVnd !== undefined &&
        input.expectedPriceVnd !== menuItem.priceVnd
      ) {
        priceChanges.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          expectedPriceVnd: input.expectedPriceVnd,
          currentPriceVnd: menuItem.priceVnd,
        });
        continue;
      }

      resolved.push({
        menuItemId: menuItem.id,
        name: menuItem.name,
        quantity: input.quantity,
        unitPriceVnd: menuItem.priceVnd,
        note: typeof input.note === 'string' ? input.note.trim() : '',
      });
    }

    if (unavailableItems.length > 0) {
      throw new ServiceError(
        409,
        'MENU_ITEM_UNAVAILABLE',
        'Một số món đã hết hoặc ngừng phục vụ. Vui lòng điều chỉnh lại danh sách món.',
        { unavailableItems },
      );
    }

    if (priceChanges.length > 0) {
      throw new ServiceError(
        409,
        'PRICE_CHANGED',
        'Đơn giá một số món đã thay đổi. Vui lòng kiểm tra và xác nhận lại trước khi gửi.',
        { priceChanges },
      );
    }

    return resolved;
  }
}
