import { buildReceipt } from './receipt.js';
import {
  assertOrderTotalVnd,
  assertUnavailableItemsResolved,
} from '../../shared/order-totals.js';
import { createHash, randomUUID } from 'node:crypto';
import type {
  CancelledInvoiceDto,
  CreateInvoiceBody,
  CreateInvoiceResponse,
  InvoiceCancellationResponse,
  InvoiceCheckoutResponse,
  InvoiceAllocationInput,
  OrderDto,
  OrderInvoicesResponse,
  PaymentMethod,
  PendingInvoiceDto,
} from '@cafe/contracts';

import type { StaffUserContext } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';
import {
  NOOP_SERVICE_EVENT_PUBLISHER,
  type ServiceEventPublisher,
} from '../service/events.js';

import type {
  BillingOrderContext,
  BillingRepository,
  BillingTransaction,
  CreateInvoiceRecordInput,
} from './repository.js';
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

function allBillableItemsServed(order: OrderDto) {
  return order.items.every(
    (item) => item.status === 'CANCELLED' || item.status === 'SERVED',
  );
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

  public replayInvoice(
    body: CreateInvoiceBody,
    staff: StaffUserContext,
    key?: string,
  ) {
    this.requireServer(staff);
    return this.createInvoiceImpl(body, staff, key, true);
  }

  public checkoutOrder(
    orderId: string,
    staff: StaffUserContext,
    key?: string,
    allocations?: InvoiceAllocationInput[],
  ) {
    const requested = normalizeAllocations(allocations)?.sort((a, b) =>
      a.orderItemId.localeCompare(b.orderItemId),
    );
    return this.runCheckout(
      orderId,
      staff,
      key,
      requested ? ['checkout', orderId, requested] : ['checkout', orderId],
      async (tx, { order, table }) => {
        if (order.status === 'PAYMENT_PENDING') {
          throw new ServiceError(
            409,
            'ORDER_LOCKED_FOR_PAYMENT',
            'Đơn đã có hóa đơn chờ thu.',
          );
        }
        if (order.status !== 'OPEN') {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Đơn đã kết thúc.',
          );
        }
        const lines = await this.allocationsToCollect(tx, order, requested);
        const totalVnd = lines.reduce(
          (total, line) => total + line.lineTotalVnd,
          0,
        );
        assertOrderTotalVnd(totalVnd);
        if (totalVnd <= 0) {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Không còn khoản hợp lệ để chốt hóa đơn.',
          );
        }
        const id = randomUUID();
        const invoice: PendingInvoiceDto = {
          id,
          orderId,
          status: 'PENDING',
          totalVnd,
          createdAt: new Date(this.now()).toISOString(),
          createdByStaffId: staff.id,
          allocations: lines.map((line) => ({
            ...line,
            id: randomUUID(),
            invoiceId: id,
          })),
        };
        await tx.createCheckout(invoice);
        return {
          invoice,
          order: await tx.markOrderStatus(orderId, 'PAYMENT_PENDING'),
          table: await tx.updateTableStatus(table.id, 'PAYMENT_PENDING'),
        } satisfies InvoiceCheckoutResponse;
      },
    );
  }

  public async confirmCheckout(
    invoiceId: string,
    paymentMethod: PaymentMethod,
    staff: StaffUserContext,
    key?: string,
  ) {
    this.requireServer(staff);
    const orderId = await this.checkoutOrderId(invoiceId);
    return this.runCheckout(
      orderId,
      staff,
      key,
      ['confirm', invoiceId, paymentMethod],
      async (tx, context) => {
        const invoice = await this.pendingCheckout(
          tx,
          invoiceId,
          context.order,
        );
        const current = await this.allocationsToCollect(
          tx,
          context.order,
          invoice.allocations,
        );
        if (
          invoice.totalVnd !==
            current.reduce((total, line) => total + line.lineTotalVnd, 0) ||
          current.some(
            (line, index) =>
              line.unitPriceVnd !== invoice.allocations[index].unitPriceVnd ||
              line.lineTotalVnd !== invoice.allocations[index].lineTotalVnd,
          )
        ) {
          throw new ServiceError(
            409,
            'CONCURRENT_MODIFICATION',
            'Phần cần thu đã thay đổi. Hãy hủy hóa đơn chờ và chốt lại.',
          );
        }
        const paid = await this.recordPayment(tx, context, staff, {
          id: invoice.id,
          createdAt: invoice.createdAt,
          paymentMethod,
          totalVnd: invoice.totalVnd,
          allocations: invoice.allocations,
        });
        await tx.updateCheckout({ ...invoice, status: 'PAID' });
        return paid;
      },
    );
  }

  public async cancelCheckout(
    invoiceId: string,
    reason: string,
    staff: StaffUserContext,
    key?: string,
  ) {
    this.requireServer(staff);
    const orderId = await this.checkoutOrderId(invoiceId);
    return this.runCheckout(
      orderId,
      staff,
      key,
      ['cancel', invoiceId, reason],
      async (tx, context) => {
        const pending = await this.pendingCheckout(
          tx,
          invoiceId,
          context.order,
        );
        const invoice: CancelledInvoiceDto = {
          ...pending,
          status: 'CANCELLED',
          reason,
          cancelledAt: new Date(this.now()).toISOString(),
          cancelledByStaffId: staff.id,
        };
        await tx.updateCheckout(invoice);
        return {
          invoice,
          order: await tx.markOrderStatus(orderId, 'OPEN'),
          table: await tx.updateTableStatus(context.table.id, 'OCCUPIED'),
        } satisfies InvoiceCancellationResponse;
      },
    );
  }

  private requireServer(staff: StaffUserContext) {
    if (staff.role !== 'SERVER' && staff.role !== 'MANAGER')
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ phục vụ hoặc quản lý được xử lý hóa đơn.',
      );
  }

  private async checkoutOrderId(invoiceId: string) {
    const checkout = await this.repository.runInTransaction((tx) =>
      tx.findCheckout(invoiceId),
    );
    if (!checkout)
      throw new ServiceError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn.');
    return checkout.orderId;
  }

  private async pendingCheckout(
    tx: BillingTransaction,
    invoiceId: string,
    order: OrderDto,
  ) {
    const checkout = await tx.findCheckout(invoiceId);
    if (checkout?.status !== 'PENDING' || order.status !== 'PAYMENT_PENDING') {
      throw new ServiceError(
        409,
        'INVALID_STATE_TRANSITION',
        'Hóa đơn không còn chờ thu.',
      );
    }
    return checkout;
  }

  private async allocationsToCollect(
    tx: BillingTransaction,
    order: OrderDto,
    requested?: InvoiceAllocationInput[],
  ) {
    assertUnavailableItemsResolved(order.items);
    if (
      order.remainingVnd <= 0 ||
      (!requested && !allBillableItemsServed(order))
    ) {
      throw new ServiceError(
        409,
        'INVALID_STATE_TRANSITION',
        'Cần giao đủ món và còn tiền chưa thu mới được chốt.',
      );
    }
    const paidInvoices = await tx.listPaidInvoices(order.id);
    const paidByItem = new Map<string, number>();
    let paidVnd = 0;
    for (const invoice of paidInvoices) {
      paidVnd += invoice.totalVnd;
      for (const line of invoice.allocations) {
        paidByItem.set(
          line.orderItemId,
          (paidByItem.get(line.orderItemId) ?? 0) + line.quantity,
        );
      }
    }
    if (
      paidVnd !== order.paidVnd ||
      order.items.some(
        (item) =>
          item.paidQuantity < 0 ||
          item.paidQuantity > item.quantity ||
          item.paidQuantity !== (paidByItem.get(item.id) ?? 0),
      )
    ) {
      throw new ServiceError(
        409,
        'CONCURRENT_MODIFICATION',
        'Cần đối soát khoản đã thu trước khi chốt hóa đơn mới.',
      );
    }
    const itemsById = new Map(order.items.map((item) => [item.id, item]));
    const allocations =
      requested ??
      order.items
        .filter(
          (item) =>
            item.status === 'SERVED' && item.paidQuantity < item.quantity,
        )
        .map((item) => ({
          orderItemId: item.id,
          quantity: item.quantity - item.paidQuantity,
        }));
    return allocations.map(({ orderItemId, quantity }) => {
      const item = itemsById.get(orderItemId);
      if (
        item?.status !== 'SERVED' ||
        quantity > item.quantity - item.paidQuantity
      ) {
        throw new ServiceError(
          409,
          'INVALID_STATE_TRANSITION',
          'Chỉ được chốt số lượng đã giao và chưa thu của món trong đơn.',
          { orderItemId, quantity },
        );
      }
      return {
        orderItemId,
        itemName: item.name,
        quantity,
        unitPriceVnd: item.unitPriceVnd,
        lineTotalVnd: quantity * item.unitPriceVnd,
      };
    });
  }

  private async runCheckout<
    T extends
      | InvoiceCheckoutResponse
      | InvoiceCancellationResponse
      | CreateInvoiceResponse,
  >(
    orderId: string,
    staff: StaffUserContext,
    key: string | undefined,
    intent: Array<string | InvoiceAllocationInput[]>,
    apply: (tx: BillingTransaction, context: BillingOrderContext) => Promise<T>,
  ): Promise<T> {
    this.requireServer(staff);
    const normalizedKey = key?.trim();
    if (!normalizedKey || normalizedKey.length > 200) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Idempotency-Key phải có từ 1 đến 200 ký tự.',
      );
    }
    const order = await this.repository.findOrderById(orderId);
    if (!order)
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng.',
      );

    const fingerprint = JSON.stringify(intent);
    const result = await this.withTableLock(order.tableId, () =>
      this.repository.runInTransaction(async (tx) => {
        const saved = await tx.getCheckoutReceipt(normalizedKey);
        if (saved) {
          if (saved.fingerprint !== fingerprint) {
            throw new ServiceError(
              409,
              'IDEMPOTENCY_CONFLICT',
              'Mã yêu cầu đã được dùng cho một thao tác hóa đơn khác.',
            );
          }
          return { response: saved.result as T, replay: true };
        }
        const context = await tx.getOrderContextForUpdate(orderId);
        if (!context)
          throw new ServiceError(
            404,
            'ORDER_NOT_FOUND',
            'Không tìm thấy đơn hàng.',
          );
        if (context.session.status !== 'OPEN') {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Lượt phục vụ đã kết thúc.',
          );
        }
        const response = await apply(tx, context);
        await tx.saveCheckoutReceipt(normalizedKey, {
          fingerprint,
          result: response,
        });
        return { response, replay: false };
      }),
    );
    const { response } = result;
    if (!result.replay) {
      this.publisher.emitOrderUpdated({
        order: response.order,
        reason: 'INVOICE_UPDATED',
      });
      if ('closedSession' in response && response.closedSession)
        this.publisher.emitSessionClosed({
          session: response.session,
          table: response.table,
        });
    }
    return response;
  }

  private async withTableLock<T>(tableId: string, operation: () => Promise<T>) {
    const store = this.pendingStore;
    if (!store) return operation();
    const key = REDIS_KEYS.tableLock(tableId);
    const token = await store.acquireLock(key, 60_000);
    if (!token)
      throw new ServiceError(
        409,
        'CONCURRENT_MODIFICATION',
        'Bàn đang có thao tác khác, vui lòng thử lại.',
      );
    try {
      return await operation();
    } finally {
      await store.releaseLock(key, token);
    }
  }

  private async recordPayment(
    tx: BillingTransaction,
    context: BillingOrderContext,
    staff: StaffUserContext,
    input: Omit<
      CreateInvoiceRecordInput,
      | 'orderId'
      | 'tableName'
      | 'cashierName'
      | 'collectedByStaffId'
      | 'paidAt'
      | 'closedSession'
    >,
  ): Promise<CreateInvoiceResponse> {
    const { order, session, table } = context;
    const closedSession =
      input.totalVnd === order.remainingVnd && allBillableItemsServed(order);
    if (
      closedSession &&
      this.pendingStore &&
      (await this.pendingStore.listPendingRequests(order.tableId)).length
    ) {
      throw new ServiceError(
        409,
        'CONCURRENT_MODIFICATION',
        'Bàn còn yêu cầu chờ duyệt. Hãy xử lý trước khi thanh toán và đóng lượt.',
      );
    }
    const paidAt = new Date(this.now()).toISOString();
    const cashierName = staff.fullName || staff.id;
    const invoice = await tx.createInvoiceWithAllocations({
      ...input,
      orderId: order.id,
      tableName: table.name,
      cashierName,
      collectedByStaffId: staff.id,
      paidAt,
      closedSession,
    });
    await tx.incrementItemPaidQuantities(
      input.allocations.map((line) => ({
        orderItemId: line.orderItemId,
        addQuantity: line.quantity,
      })),
    );
    await tx.markOrderStatus(
      order.id,
      closedSession ? 'PAID' : 'OPEN',
      closedSession ? paidAt : null,
    );
    if (closedSession) {
      await tx.closeSessionAndRevokeAccess({
        sessionId: session.id,
        closedByStaffId: staff.id,
        closeReason: 'PAID_IN_FULL',
        closedAt: paidAt,
      });
    }
    await tx.updateTableStatus(
      order.tableId,
      closedSession ? 'EMPTY' : 'OCCUPIED',
    );
    return {
      ...(await tx.reloadOrderContext(order.id)),
      invoice,
      receipt:
        invoice.receipt ??
        buildReceipt(invoice, table.name, cashierName, closedSession),
      closedSession,
    };
  }

  public async createInvoice(
    body: CreateInvoiceBody,
    staff: StaffUserContext,
    idempotencyKey?: string,
  ): Promise<CreateInvoiceResponse> {
    this.requireServer(staff);
    if (!this.pendingStore)
      return this.createInvoiceImpl(body, staff, idempotencyKey);
    const normalizedOrderId =
      typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    const order = normalizedOrderId
      ? await this.repository.findOrderById(normalizedOrderId)
      : null;
    if (!order) return this.createInvoiceImpl(body, staff, idempotencyKey);
    return this.withTableLock(order.tableId, () =>
      this.createInvoiceImpl(
        { ...body, orderId: normalizedOrderId },
        staff,
        idempotencyKey,
      ),
    );
  }

  private async createInvoiceImpl(
    body: CreateInvoiceBody,
    staff: StaffUserContext,
    idempotencyKey?: string,
    replayOnly = false,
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
    const requestFingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          orderId,
          paymentMethod,
          allocations: requestedAllocations
            ? [...requestedAllocations].sort((a, b) =>
                a.orderItemId.localeCompare(b.orderItemId),
              )
            : null,
        }),
      )
      .digest('hex');

    const txOutcome = await this.repository.runInTransaction(async (tx) => {
      const context = await tx.getOrderContextForUpdate(orderId);

      if (normalizedIdemKey) {
        const existingRecord =
          await tx.findInvoiceByIdempotencyKey(normalizedIdemKey);
        if (existingRecord) {
          const {
            requestFingerprint: originalFingerprint,
            ...existingInvoice
          } = existingRecord;
          // Older invoices have no receipt. Reject an ambiguous retry instead of guessing
          // the original request from the allocations or the order's current status.
          if (originalFingerprint !== requestFingerprint) {
            throw new ServiceError(
              409,
              'IDEMPOTENCY_CONFLICT',
              'Idempotency-Key đã được sử dụng cho một giao dịch thu tiền khác.',
              { idempotencyKey: normalizedIdemKey },
            );
          }

          const reloaded = context ?? (await tx.reloadOrderContext(orderId));

          return {
            isReplay: true,
            response: {
              invoice: existingInvoice,
              receipt:
                existingInvoice.receipt ??
                buildReceipt(
                  existingInvoice,
                  reloaded.table.name,
                  staff.fullName || existingInvoice.collectedByStaffId,
                ),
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

      if (replayOnly) {
        throw new ServiceError(
          409,
          'PAYMENT_CONFIRMATION_REQUIRED',
          'Hãy chốt hóa đơn trước khi xác nhận thu.',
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

      assertUnavailableItemsResolved(order.items);
      const billableItems = order.items.filter(
        (item) => item.status !== 'CANCELLED',
      );
      if (billableItems.some((item) => item.status !== 'SERVED')) {
        throw new ServiceError(
          409,
          'INVALID_STATE_TRANSITION',
          'Cần giao toàn bộ món hợp lệ trước khi thanh toán.',
        );
      }
      if (order.paidVnd > 0) {
        throw new ServiceError(
          409,
          'INVALID_STATE_TRANSITION',
          'Đơn cũ đã thu một phần; cần đối soát trước khi áp dụng thanh toán một hóa đơn.',
        );
      }
      if (
        requestedAllocations &&
        (requestedAllocations.length !== billableItems.length ||
          requestedAllocations.some(
            (allocation) =>
              !billableItems.some(
                (item) =>
                  item.id === allocation.orderItemId &&
                  allocation.quantity === item.quantity,
              ),
          ))
      ) {
        throw new ServiceError(
          400,
          'VALIDATION_ERROR',
          'Chỉ chấp nhận thanh toán toàn bộ đơn trong một hóa đơn.',
        );
      }
      const allocationsToBill = billableItems.map((item) => ({
        orderItemId: item.id,
        itemName: item.name,
        quantity: item.quantity,
        unitPriceVnd: item.unitPriceVnd,
        lineTotalVnd: item.quantity * item.unitPriceVnd,
      }));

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
      assertOrderTotalVnd(totalVnd);

      return {
        isReplay: false,
        response: await this.recordPayment(tx, context, staff, {
          requestFingerprint,
          idempotencyKey: normalizedIdemKey,
          paymentMethod,
          totalVnd,
          allocations: allocationsToBill,
        }),
      };
    });

    if (!txOutcome.isReplay) {
      this.publisher.emitOrderUpdated({
        order: txOutcome.response.order,
        reason: 'INVOICE_PAID_IN_FULL',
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

    return this.repository.runInTransaction(async (tx) => {
      const context = await tx.getOrderContextForUpdate(normalizedOrderId);
      if (!context)
        throw new ServiceError(
          404,
          'ORDER_NOT_FOUND',
          'Không tìm thấy đơn hàng.',
        );
      const { order } = context;
      const invoices = await tx.listPaidInvoices(order.id);
      const checkouts = await tx.listCheckouts(order.id);
      return {
        orderId: order.id,
        totalVnd: order.totalVnd,
        paidVnd: order.paidVnd,
        remainingVnd: order.remainingVnd,
        invoices,
        pendingInvoice:
          checkouts.find((invoice) => invoice.status === 'PENDING') ?? null,
        cancelledInvoices: checkouts.filter(
          (invoice) => invoice.status === 'CANCELLED',
        ),
      };
    });
  }
}
