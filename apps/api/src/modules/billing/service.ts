import { buildReceipt } from './receipt.js';
import { assertOrderTotalVnd } from '../../shared/order-totals.js';
import { createHash } from 'node:crypto';
import type {
  CreateInvoiceBody,
  CreateInvoiceResponse,
  InvoiceAllocationInput,
  OrderInvoicesResponse,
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
    if (staff.role !== 'SERVER' && staff.role !== 'MANAGER')
      throw new ServiceError(
        403,
        'FORBIDDEN',
        'Chỉ phục vụ hoặc quản lý được thu tiền.',
      );
    if (!this.pendingStore)
      return this.createInvoiceImpl(body, staff, idempotencyKey);
    const normalizedOrderId =
      typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    const order = normalizedOrderId
      ? await this.repository.findOrderById(normalizedOrderId)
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
      return await this.createInvoiceImpl(
        { ...body, orderId: normalizedOrderId },
        staff,
        idempotencyKey,
      );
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

      const billableItems = order.items.filter(
        (item) => item.status !== 'CANCELLED' && item.status !== 'UNAVAILABLE',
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
      const nowIso = new Date(this.now()).toISOString();
      assertOrderTotalVnd(totalVnd);

      if (
        this.pendingStore &&
        (await this.pendingStore.listPendingRequests(order.tableId)).length
      ) {
        throw new ServiceError(
          409,
          'CONCURRENT_MODIFICATION',
          'Bàn còn yêu cầu chờ duyệt. Hãy xử lý trước khi thanh toán và đóng lượt.',
        );
      }

      const invoice = await tx.createInvoiceWithAllocations({
        requestFingerprint,
        tableName: context.table.name,
        cashierName: staff.fullName || staff.id,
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

      await tx.markOrderStatus(order.id, 'PAID', nowIso);
      await tx.closeSessionAndRevokeAccess({
        sessionId: session.id,
        closedByStaffId: staff.id,
        closeReason: 'PAID_IN_FULL',
        closedAt: nowIso,
      });
      await tx.updateTableStatus(order.tableId, 'EMPTY');
      const closedSession = true;

      const reloaded = await tx.reloadOrderContext(order.id);
      return {
        isReplay: false,
        response: {
          invoice,
          receipt:
            invoice.receipt ??
            buildReceipt(
              invoice,
              reloaded.table.name,
              staff.fullName || staff.id,
            ),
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
