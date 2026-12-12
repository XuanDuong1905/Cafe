import type {
  CreateInvoiceBody,
  CreateInvoiceResponse,
  InvoiceAllocationInput,
  InvoiceDto,
  OrderInvoicesResponse,
  OrderStatus,
  PaymentMethod,
} from '@cafe/contracts';

import type { StaffUserContext } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';
import {
  NOOP_SERVICE_EVENT_PUBLISHER,
  type ServiceEventPublisher,
} from '../service/events.js';

import type { BillingRepository } from './repository.js';
import {
  REDIS_KEYS,
  type PendingRequestStore,
} from '../service/pending-store.js';

const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['CASH', 'BANK_TRANSFER']);

export interface BillingServiceOptions {
  pendingStore?: PendingRequestStore;
  repository: BillingRepository;
  publisher?: ServiceEventPublisher;
  now?: () => number;
}

function normalizeAllocations(
  allocations: InvoiceAllocationInput[] | undefined,
): InvoiceAllocationInput[] | undefined {
  if (allocations === undefined) {
    return undefined;
  }

  if (!Array.isArray(allocations) || allocations.length === 0) {
    throw new ServiceError(
      400,
      'VALIDATION_ERROR',
      'Danh sách phân bổ món thanh toán phải có ít nhất một dòng hợp lệ.',
    );
  }

  const seen = new Set<string>();
  const normalized: InvoiceAllocationInput[] = [];

  for (const entry of allocations) {
    const orderItemId =
      typeof entry?.orderItemId === 'string' ? entry.orderItemId.trim() : '';
    const quantity = entry?.quantity;

    if (!orderItemId) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Thiếu mã dòng món cần thanh toán.',
      );
    }
    if (seen.has(orderItemId)) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Không được lặp lại cùng một dòng món trong danh sách phân bổ hóa đơn.',
        { orderItemId },
      );
    }
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Số lượng phân bổ thanh toán phải là số nguyên dương.',
        { orderItemId, quantity },
      );
    }

    seen.add(orderItemId);
    normalized.push({ orderItemId, quantity });
  }

  return normalized;
}

function allocationsMatch(
  existing: InvoiceDto,
  orderId: string,
  paymentMethod: PaymentMethod,
  requested: InvoiceAllocationInput[] | undefined,
  existingOrderStatus: OrderStatus,
): boolean {
  if (
    existing.orderId !== orderId ||
    existing.paymentMethod !== paymentMethod
  ) {
    return false;
  }
  if (!requested) {
    return existingOrderStatus === 'PAID';
  }
  if (existing.allocations.length !== requested.length) {
    return false;
  }

  const map = new Map(
    existing.allocations.map((a) => [a.orderItemId, a.quantity]),
  );
  return requested.every((req) => map.get(req.orderItemId) === req.quantity);
}

export class BillingService {
  private readonly pendingStore?: PendingRequestStore;
  private readonly repository: BillingRepository;
  private readonly publisher: ServiceEventPublisher;
  private readonly now: () => number;

  constructor(options: BillingServiceOptions) {
    this.pendingStore = options.pendingStore;
    this.repository = options.repository;
    this.publisher = options.publisher ?? NOOP_SERVICE_EVENT_PUBLISHER;
    this.now = options.now ?? (() => Date.now());
  }

  public async createInvoice(
    body: CreateInvoiceBody,
    staff: StaffUserContext,
    idempotencyKey?: string,
  ): Promise<CreateInvoiceResponse> {
    if (staff.role !== 'SERVER')
      throw new ServiceError(403, 'FORBIDDEN', 'Chỉ phục vụ được thu tiền.');
    if (!this.pendingStore)
      return this.createInvoiceImpl(body, staff, idempotencyKey);
    const order = body?.orderId
      ? await this.repository.findOrderById(body.orderId)
      : null;
    if (!order) return this.createInvoiceImpl(body, staff, idempotencyKey);
    const key = REDIS_KEYS.tableLock(order.tableId);
    const token = await this.pendingStore.acquireLock(key, 60_000);
    if (!token)
      throw new ServiceError(
        409,
        'CONCURRENT_MODIFICATION',
        'Bàn đang có thao tác khác, vui lòng thử lại.',
      );
    try {
      return await this.createInvoiceImpl(body, staff, idempotencyKey);
    } finally {
      await this.pendingStore.releaseLock(key, token);
    }
  }

  private async createInvoiceImpl(
    body: CreateInvoiceBody,
    staff: StaffUserContext,
    idempotencyKey?: string,
  ): Promise<CreateInvoiceResponse> {
    const orderId =
      typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    if (!orderId) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Thiếu mã đơn hàng cần thanh toán.',
      );
    }

    const paymentMethod = body?.paymentMethod;
    if (!paymentMethod || !VALID_PAYMENT_METHODS.has(paymentMethod)) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Phương thức thanh toán không hợp lệ (chỉ chấp nhận CASH hoặc BANK_TRANSFER).',
      );
    }

    const requestedAllocations = normalizeAllocations(body.allocations);
    const normalizedIdemKey = idempotencyKey?.trim() || undefined;

    const txOutcome = await this.repository.runInTransaction(async (tx) => {
      const context = await tx.getOrderContextForUpdate(orderId);

      if (normalizedIdemKey) {
        const existingInvoice =
          await tx.findInvoiceByIdempotencyKey(normalizedIdemKey);
        if (existingInvoice) {
          const reloaded =
            existingInvoice.orderId === orderId && context
              ? context
              : await tx.reloadOrderContext(existingInvoice.orderId);

          if (
            !allocationsMatch(
              existingInvoice,
              orderId,
              paymentMethod,
              requestedAllocations,
              reloaded.order.status,
            )
          ) {
            throw new ServiceError(
              409,
              'IDEMPOTENCY_CONFLICT',
              'Idempotency-Key đã được sử dụng cho một giao dịch thu tiền khác.',
              { idempotencyKey: normalizedIdemKey },
            );
          }

          return {
            isReplay: true,
            response: {
              invoice: existingInvoice,
              order: reloaded.order,
              session: reloaded.session,
              table: reloaded.table,
              closedSession: reloaded.session.status === 'CLOSED',
            } satisfies CreateInvoiceResponse,
          };
        }
      }

      if (!context) {
        throw new ServiceError(
          404,
          'ORDER_NOT_FOUND',
          'Không tìm thấy đơn hàng cần thanh toán.',
        );
      }

      const { order, session } = context;

      if (order.status === 'PAID' || order.status === 'CANCELLED') {
        throw new ServiceError(
          409,
          'INVALID_STATE_TRANSITION',
          'Đơn hàng đã kết thúc nên không thể ghi nhận thêm thanh toán.',
          { orderStatus: order.status },
        );
      }

      if (session.status === 'CLOSED') {
        throw new ServiceError(
          409,
          'SESSION_CLOSED',
          'Lượt phục vụ đã đóng nên không thể lập hóa đơn mới.',
        );
      }

      const unresolvedItems = order.items.filter(
        (item) => item.status === 'UNAVAILABLE',
      );
      if (unresolvedItems.length > 0) {
        throw new ServiceError(
          409,
          'UNRESOLVED_UNAVAILABLE_ITEMS',
          'Đơn còn món không thể phục vụ chưa được khách xác nhận xử lý, chưa thể chốt thanh toán.',
          { itemIds: unresolvedItems.map((i) => i.id) },
        );
      }

      const itemById = new Map(order.items.map((item) => [item.id, item]));
      const allocationsToBill: Array<{
        orderItemId: string;
        itemName: string;
        quantity: number;
        unitPriceVnd: number;
        lineTotalVnd: number;
      }> = [];

      if (requestedAllocations) {
        for (const reqAlloc of requestedAllocations) {
          const item = itemById.get(reqAlloc.orderItemId);
          if (!item) {
            throw new ServiceError(
              404,
              'ORDER_ITEM_NOT_FOUND',
              'Không tìm thấy dòng món trong đơn hàng.',
              { orderItemId: reqAlloc.orderItemId },
            );
          }

          if (item.status !== 'SERVED') {
            throw new ServiceError(
              409,
              'INVALID_STATE_TRANSITION',
              'Chỉ được thanh toán các dòng món đã giao (SERVED).',
              { orderItemId: item.id, currentStatus: item.status },
            );
          }

          const remainingQty = item.quantity - item.paidQuantity;
          if (reqAlloc.quantity > remainingQty) {
            throw new ServiceError(
              400,
              'VALIDATION_ERROR',
              'Số lượng thanh toán vượt quá phần chưa thanh toán của dòng món.',
              {
                orderItemId: item.id,
                requested: reqAlloc.quantity,
                remainingQty,
              },
            );
          }

          allocationsToBill.push({
            orderItemId: item.id,
            itemName: item.name,
            quantity: reqAlloc.quantity,
            unitPriceVnd: item.unitPriceVnd,
            lineTotalVnd: reqAlloc.quantity * item.unitPriceVnd,
          });
        }
      } else {
        const unservedActiveItems = order.items.filter(
          (item) => item.status !== 'CANCELLED' && item.status !== 'SERVED',
        );
        if (unservedActiveItems.length > 0) {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Không thể chốt toàn bộ đơn khi vẫn còn món chưa giao (SERVED). Hãy chọn tách hóa đơn cho phần món đã giao.',
            { itemIds: unservedActiveItems.map((i) => i.id) },
          );
        }

        for (const item of order.items) {
          if (item.status !== 'SERVED') {
            continue;
          }
          const remainingQty = item.quantity - item.paidQuantity;
          if (remainingQty > 0) {
            allocationsToBill.push({
              orderItemId: item.id,
              itemName: item.name,
              quantity: remainingQty,
              unitPriceVnd: item.unitPriceVnd,
              lineTotalVnd: remainingQty * item.unitPriceVnd,
            });
          }
        }
      }

      if (allocationsToBill.length === 0) {
        throw new ServiceError(
          400,
          'VALIDATION_ERROR',
          'Không có món hợp lệ nào cần thu tiền trên đơn hàng này.',
        );
      }

      const totalVnd = allocationsToBill.reduce(
        (sum, a) => sum + a.lineTotalVnd,
        0,
      );
      const nowIso = new Date(this.now()).toISOString();

      const invoice = await tx.createInvoiceWithAllocations({
        orderId: order.id,
        idempotencyKey: normalizedIdemKey,
        paymentMethod,
        totalVnd,
        collectedByStaffId: staff.id,
        paidAt: nowIso,
        allocations: allocationsToBill,
      });

      await tx.incrementItemPaidQuantities(
        allocationsToBill.map((alloc) => ({
          orderItemId: alloc.orderItemId,
          addQuantity: alloc.quantity,
        })),
      );

      const addedByItemId = new Map(
        allocationsToBill.map((a) => [a.orderItemId, a.quantity]),
      );
      const activeItems = order.items.filter(
        (item) => item.status !== 'CANCELLED',
      );
      const allActiveItemsServedAndPaid =
        activeItems.length > 0 &&
        activeItems.every((item) => {
          const newPaidQty =
            item.paidQuantity + (addedByItemId.get(item.id) ?? 0);
          return item.status === 'SERVED' && newPaidQty === item.quantity;
        });

      let closedSession = false;
      if (allActiveItemsServedAndPaid) {
        if (
          this.pendingStore &&
          (await this.pendingStore.listPendingRequests(order.tableId)).length
        )
          throw new ServiceError(
            409,
            'CONCURRENT_MODIFICATION',
            'Bàn còn yêu cầu chờ duyệt. Hãy xử lý trước khi thu đủ và đóng lượt.',
          );
        await tx.markOrderStatus(order.id, 'PAID', nowIso);
        await tx.closeSessionAndRevokeAccess({
          sessionId: session.id,
          closedByStaffId: staff.id,
          closeReason: 'PAID_IN_FULL',
          closedAt: nowIso,
        });
        await tx.updateTableStatus(order.tableId, 'EMPTY');
        closedSession = true;
      } else if (order.status === 'PAYMENT_PENDING') {
        await tx.markOrderStatus(order.id, 'OPEN');
        await tx.updateTableStatus(order.tableId, 'OCCUPIED');
      }

      const reloaded = await tx.reloadOrderContext(order.id);
      return {
        isReplay: false,
        response: {
          invoice,
          order: reloaded.order,
          session: reloaded.session,
          table: reloaded.table,
          closedSession,
        } satisfies CreateInvoiceResponse,
      };
    });

    if (!txOutcome.isReplay) {
      this.publisher.emitOrderUpdated({
        order: txOutcome.response.order,
        reason: txOutcome.response.closedSession
          ? 'INVOICE_PAID_IN_FULL'
          : 'INVOICE_PARTIAL_PAID',
      });

      if (txOutcome.response.closedSession) {
        this.publisher.emitSessionClosed({
          session: txOutcome.response.session,
          table: txOutcome.response.table,
        });
      }
    }

    return txOutcome.response;
  }

  public async listOrderInvoices(
    orderId: string,
  ): Promise<OrderInvoicesResponse> {
    const normalizedOrderId = orderId.trim();
    if (!normalizedOrderId) {
      throw new ServiceError(400, 'VALIDATION_ERROR', 'Thiếu mã đơn hàng.');
    }

    const order = await this.repository.findOrderById(normalizedOrderId);
    if (!order) {
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng.',
      );
    }

    const invoices =
      await this.repository.listInvoicesByOrderId(normalizedOrderId);
    return {
      orderId: order.id,
      totalVnd: order.totalVnd,
      paidVnd: order.paidVnd,
      remainingVnd: order.remainingVnd,
      invoices,
    };
  }
}
