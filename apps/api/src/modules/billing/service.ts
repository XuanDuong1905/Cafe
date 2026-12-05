import { randomBytes } from 'node:crypto';

import type {
  BillingOrderItemSummary,
  CollectPaymentRequest,
  CollectPaymentResponse,
  CreateInvoiceRequest,
  InvoiceDetail,
  InvoiceStatus,
  InvoiceType,
  OrderBillingSummary,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  SessionCloseReason,
  SessionStatus,
} from '@cafe/contracts';
import type { Prisma, PrismaClient } from '@prisma/client';

import { HttpError, parsePositiveBigInt } from '../../lib/http-error.js';

export type PendingTableChecker = (tableId: bigint) => Promise<boolean>;

interface LockedOrderRow {
  order_id: bigint;
  session_id: bigint;
  status: string;
}

interface LockedOrderItemRow {
  order_item_id: bigint;
  dish_name: string;
  unit_price: number;
  quantity: number;
  status: string;
}

interface LockedInvoiceRow {
  invoice_id: bigint;
  order_id: bigint;
  total_amount: number;
  status: string;
}

interface LockedSessionRow {
  session_id: bigint;
  table_id: bigint;
  status: string;
}

interface AllocatedQtyRow {
  order_item_id: bigint;
  allocated_qty: bigint | number | string;
}

type DbClient = PrismaClient | Prisma.TransactionClient;

function generateInvoiceCode(orderId: bigint): string {
  const rand = randomBytes(3).toString('hex').toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase();
  return `INV-${orderId.toString()}-${stamp}-${rand}`.slice(0, 30);
}

function mapPayment(payment: {
  paymentId: bigint;
  invoiceId: bigint;
  idempotencyKey: string;
  amount: number;
  method: string;
  collectedBy: bigint;
  paidAt: Date;
}): PaymentRecord {
  return {
    paymentId: payment.paymentId.toString(),
    invoiceId: payment.invoiceId.toString(),
    idempotencyKey: payment.idempotencyKey,
    amountVnd: payment.amount,
    method: payment.method as PaymentMethod,
    collectedBy: payment.collectedBy.toString(),
    paidAt: payment.paidAt.toISOString(),
  };
}

function mapInvoice(invoice: {
  invoiceId: bigint;
  invoiceCode: string;
  orderId: bigint;
  invoiceType: string;
  totalAmount: number;
  status: string;
  createdBy: bigint;
  createdAt: Date;
  voidedBy: bigint | null;
  voidedAt: Date | null;
  voidReason: string | null;
  items: Array<{
    invoiceItemId: bigint;
    orderItemId: bigint;
    quantity: number;
    unitPrice: number;
    lineAmount: number;
    orderItem: { dishName: string };
  }>;
  payment: {
    paymentId: bigint;
    invoiceId: bigint;
    idempotencyKey: string;
    amount: number;
    method: string;
    collectedBy: bigint;
    paidAt: Date;
  } | null;
}): InvoiceDetail {
  return {
    invoiceId: invoice.invoiceId.toString(),
    invoiceCode: invoice.invoiceCode,
    orderId: invoice.orderId.toString(),
    invoiceType: invoice.invoiceType as InvoiceType,
    totalAmountVnd: invoice.totalAmount,
    status: invoice.status as InvoiceStatus,
    createdBy: invoice.createdBy.toString(),
    createdAt: invoice.createdAt.toISOString(),
    voidedBy: invoice.voidedBy ? invoice.voidedBy.toString() : null,
    voidedAt: invoice.voidedAt ? invoice.voidedAt.toISOString() : null,
    voidReason: invoice.voidReason,
    items: invoice.items.map((item) => ({
      invoiceItemId: item.invoiceItemId.toString(),
      orderItemId: item.orderItemId.toString(),
      dishName: item.orderItem.dishName,
      quantity: item.quantity,
      unitPriceVnd: item.unitPrice,
      lineAmountVnd: item.lineAmount,
    })),
    payment: invoice.payment ? mapPayment(invoice.payment) : null,
  };
}

async function loadInvoiceDetail(db: DbClient, invoiceId: bigint): Promise<InvoiceDetail> {
  const invoice = await db.invoice.findUnique({
    where: { invoiceId },
    include: {
      items: {
        orderBy: { invoiceItemId: 'asc' },
        include: {
          orderItem: { select: { dishName: true } },
        },
      },
      payment: true,
    },
  });

  if (!invoice) {
    throw new HttpError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn.');
  }

  return mapInvoice(invoice);
}

async function getAllocatedMap(tx: Prisma.TransactionClient, orderId: bigint): Promise<Map<bigint, number>> {
  const rows = await tx.$queryRaw<AllocatedQtyRow[]>`
    SELECT ii.order_item_id, COALESCE(SUM(ii.quantity), 0)::bigint AS allocated_qty
    FROM invoice_items ii
    INNER JOIN invoices inv ON inv.invoice_id = ii.invoice_id
    WHERE inv.order_id = ${orderId}
      AND inv.status IN ('WAITING', 'COLLECTED')
    GROUP BY ii.order_item_id
  `;

  const map = new Map<bigint, number>();
  for (const row of rows) {
    map.set(BigInt(row.order_item_id), Number(row.allocated_qty));
  }
  return map;
}

export async function getOrderBillingSummary(
  db: DbClient,
  orderId: bigint,
): Promise<OrderBillingSummary> {
  const order = await db.order.findUnique({
    where: { orderId },
    include: {
      session: {
        include: { table: true },
      },
      items: {
        orderBy: { orderItemId: 'asc' },
      },
      invoices: {
        orderBy: { invoiceId: 'asc' },
        include: {
          items: {
            orderBy: { invoiceItemId: 'asc' },
            include: {
              orderItem: { select: { dishName: true } },
            },
          },
          payment: true,
        },
      },
    },
  });

  if (!order) {
    throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
  }

  const allocatedByItem = new Map<bigint, number>();
  for (const inv of order.invoices) {
    if (inv.status === 'WAITING' || inv.status === 'COLLECTED') {
      for (const invItem of inv.items) {
        const current = allocatedByItem.get(invItem.orderItemId) ?? 0;
        allocatedByItem.set(invItem.orderItemId, current + invItem.quantity);
      }
    }
  }

  let totalAmountVnd = 0;
  let hasPendingActionItems = false;

  const items: BillingOrderItemSummary[] = order.items.map((item) => {
    const isCancelled = item.status === 'CANCELLED';
    if (item.status === 'PENDING_ACTION') {
      hasPendingActionItems = true;
    }
    const allocatedQuantity = isCancelled ? 0 : (allocatedByItem.get(item.orderItemId) ?? 0);
    const remainingQuantity = isCancelled ? 0 : Math.max(0, item.quantity - allocatedQuantity);
    const lineTotalVnd = isCancelled ? 0 : item.quantity * item.unitPrice;
    totalAmountVnd += lineTotalVnd;

    return {
      orderItemId: item.orderItemId.toString(),
      dishId: item.dishId.toString(),
      dishName: item.dishName,
      unitPriceVnd: item.unitPrice,
      quantity: item.quantity,
      allocatedQuantity,
      remainingQuantity,
      lineTotalVnd,
      status: item.status as OrderItemStatus,
      note: item.note,
    };
  });

  const invoices = order.invoices.map(mapInvoice);
  const waitingInvoice = invoices.find((inv) => inv.status === 'WAITING') ?? null;
  const payments = invoices
    .map((inv) => inv.payment)
    .filter((payment): payment is PaymentRecord => payment !== null);
  const paidAmountVnd = payments.reduce((sum, p) => sum + p.amountVnd, 0);

  return {
    orderId: order.orderId.toString(),
    orderCode: order.orderCode,
    orderStatus: order.status as OrderStatus,
    sessionId: order.session.sessionId.toString(),
    sessionStatus: order.session.status as SessionStatus,
    tableId: order.session.table.tableId.toString(),
    tableName: order.session.table.tableName,
    area: order.session.table.area,
    totalAmountVnd,
    paidAmountVnd,
    remainingAmountVnd: Math.max(0, totalAmountVnd - paidAmountVnd),
    hasPendingActionItems,
    items,
    waitingInvoice,
    invoices,
    payments,
  };
}

export async function createInvoice(
  prisma: PrismaClient,
  orderId: bigint,
  staffUserId: bigint,
  input: CreateInvoiceRequest,
): Promise<InvoiceDetail> {
  if (input.invoiceType !== 'FULL' && input.invoiceType !== 'SPLIT') {
    throw new HttpError(400, 'INVALID_INVOICE_TYPE', 'Loại hóa đơn phải là FULL hoặc SPLIT.');
  }

  let parsedSplitItems: Array<{ orderItemId: bigint; quantity: number }> = [];
  if (input.invoiceType === 'SPLIT') {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new HttpError(400, 'EMPTY_SPLIT_ITEMS', 'Hóa đơn tách phải chọn ít nhất một dòng món.');
    }

    const seen = new Set<string>();
    parsedSplitItems = input.items.map((item) => {
      const id = parsePositiveBigInt(String(item.orderItemId), 'orderItemId');
      const key = id.toString();
      if (seen.has(key)) {
        throw new HttpError(400, 'DUPLICATE_ORDER_ITEM', 'Mỗi dòng món chỉ được chọn một lần trong hóa đơn.');
      }
      seen.add(key);

      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng tách hóa đơn phải là số nguyên dương.');
      }
      return { orderItemId: id, quantity: item.quantity };
    });
  }

  return prisma.$transaction(async (tx) => {
    const lockedOrders = await tx.$queryRaw<LockedOrderRow[]>`
      SELECT order_id, session_id, status
      FROM orders
      WHERE order_id = ${orderId}
      FOR UPDATE
    `;

    const order = lockedOrders[0];
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
    }
    if (order.status !== 'OPEN') {
      throw new HttpError(
        409,
        'ORDER_NOT_OPEN',
        'Chỉ có thể chốt hóa đơn khi đơn hàng đang ở trạng thái OPEN.',
      );
    }

    const existingWaiting = await tx.invoice.findFirst({
      where: { orderId, status: 'WAITING' },
      select: { invoiceId: true },
    });
    if (existingWaiting) {
      throw new HttpError(409, 'WAITING_INVOICE_EXISTS', 'Đơn hàng đang có hóa đơn chờ thanh toán.');
    }

    const lockedItems = await tx.$queryRaw<LockedOrderItemRow[]>`
      SELECT order_item_id, dish_name, unit_price, quantity, status
      FROM order_items
      WHERE order_id = ${orderId}
      ORDER BY order_item_id ASC
      FOR UPDATE
    `;

    if (lockedItems.some((item) => item.status === 'PENDING_ACTION')) {
      throw new HttpError(
        409,
        'PENDING_ACTION_EXISTS',
        'Đơn hàng còn món đang chờ khách xử lý (PENDING_ACTION), chưa thể chốt hóa đơn.',
      );
    }

    const allocatedMap = await getAllocatedMap(tx, orderId);
    const itemsById = new Map<bigint, LockedOrderItemRow>(
      lockedItems.map((item) => [BigInt(item.order_item_id), item]),
    );

    const invoiceLineInputs: Array<{
      orderItemId: bigint;
      quantity: number;
      unitPrice: number;
      lineAmount: number;
    }> = [];

    if (input.invoiceType === 'FULL') {
      const hasUnservedActive = lockedItems.some(
        (item) => item.status !== 'CANCELLED' && item.status !== 'SERVED',
      );
      if (hasUnservedActive) {
        throw new HttpError(
          409,
          'ITEMS_NOT_SERVED',
          'Chỉ được chốt hóa đơn toàn bộ khi mọi món chưa hủy đều đã giao (SERVED).',
        );
      }

      for (const item of lockedItems) {
        if (item.status !== 'SERVED') continue;
        const itemId = BigInt(item.order_item_id);
        const remainingQty = item.quantity - (allocatedMap.get(itemId) ?? 0);
        if (remainingQty > 0) {
          invoiceLineInputs.push({
            orderItemId: itemId,
            quantity: remainingQty,
            unitPrice: item.unit_price,
            lineAmount: remainingQty * item.unit_price,
          });
        }
      }
    } else {
      for (const reqItem of parsedSplitItems) {
        const item = itemsById.get(reqItem.orderItemId);
        if (!item) {
          throw new HttpError(404, 'ORDER_ITEM_NOT_FOUND', 'Dòng món không thuộc đơn hàng này.');
        }
        if (item.status !== 'SERVED') {
          throw new HttpError(
            409,
            'ITEM_NOT_SERVED',
            `Món "${item.dish_name}" chưa ở trạng thái đã giao (SERVED).`,
          );
        }
        const remainingQty = item.quantity - (allocatedMap.get(reqItem.orderItemId) ?? 0);
        if (reqItem.quantity > remainingQty) {
          throw new HttpError(
            409,
            'EXCEEDS_REMAINING_QUANTITY',
            `Số lượng chọn cho "${item.dish_name}" vượt quá phần chưa thanh toán (còn ${remainingQty}).`,
          );
        }
        invoiceLineInputs.push({
          orderItemId: reqItem.orderItemId,
          quantity: reqItem.quantity,
          unitPrice: item.unit_price,
          lineAmount: reqItem.quantity * item.unit_price,
        });
      }
    }

    if (invoiceLineInputs.length === 0) {
      throw new HttpError(409, 'NOTHING_TO_BILL', 'Không có món hợp lệ nào còn lại để chốt hóa đơn.');
    }

    const totalAmount = invoiceLineInputs.reduce((sum, line) => sum + line.lineAmount, 0);
    if (totalAmount <= 0) {
      throw new HttpError(409, 'INVALID_TOTAL_AMOUNT', 'Tổng tiền hóa đơn phải lớn hơn 0.');
    }

    const createdInvoice = await tx.invoice.create({
      data: {
        invoiceCode: generateInvoiceCode(orderId),
        orderId,
        invoiceType: input.invoiceType,
        totalAmount,
        status: 'WAITING',
        createdBy: staffUserId,
        items: {
          create: invoiceLineInputs,
        },
      },
    });

    await tx.order.update({
      where: { orderId },
      data: {
        status: 'PENDING_PAYMENT',
        version: { increment: 1 },
      },
    });

    return loadInvoiceDetail(tx, createdInvoice.invoiceId);
  });
}

export async function voidInvoice(
  prisma: PrismaClient,
  invoiceId: bigint,
  staffUserId: bigint,
  reason?: string,
): Promise<InvoiceDetail> {
  return prisma.$transaction(async (tx) => {
    const lockedInvoices = await tx.$queryRaw<LockedInvoiceRow[]>`
      SELECT invoice_id, order_id, total_amount, status
      FROM invoices
      WHERE invoice_id = ${invoiceId}
      FOR UPDATE
    `;

    const invoice = lockedInvoices[0];
    if (!invoice) {
      throw new HttpError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn.');
    }
    if (invoice.status !== 'WAITING') {
      throw new HttpError(
        409,
        'INVOICE_NOT_WAITING',
        'Chỉ có thể hủy hóa đơn đang ở trạng thái chờ thanh toán (WAITING).',
      );
    }

    const orderId = BigInt(invoice.order_id);
    await tx.$queryRaw<LockedOrderRow[]>`
      SELECT order_id, session_id, status
      FROM orders
      WHERE order_id = ${orderId}
      FOR UPDATE
    `;

    const trimmedReason = reason?.trim();
    await tx.invoice.update({
      where: { invoiceId },
      data: {
        status: 'VOID',
        voidedBy: staffUserId,
        voidedAt: new Date(),
        voidReason: trimmedReason && trimmedReason.length > 0 ? trimmedReason.slice(0, 255) : null,
      },
    });

    await tx.order.update({
      where: { orderId },
      data: {
        status: 'OPEN',
        version: { increment: 1 },
      },
    });

    return loadInvoiceDetail(tx, invoiceId);
  });
}

export async function collectPayment(
  prisma: PrismaClient,
  invoiceId: bigint,
  staffUserId: bigint,
  input: CollectPaymentRequest,
  hasPendingRequestsForTable?: PendingTableChecker,
): Promise<CollectPaymentResponse> {
  const idempotencyKey = input.idempotencyKey?.trim();
  if (!idempotencyKey || idempotencyKey.length > 100) {
    throw new HttpError(400, 'INVALID_IDEMPOTENCY_KEY', 'idempotencyKey là bắt buộc (tối đa 100 ký tự).');
  }
  if (input.method !== 'CASH' && input.method !== 'BANK_TRANSFER') {
    throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'Phương thức thanh toán phải là CASH hoặc BANK_TRANSFER.');
  }

  return prisma.$transaction(async (tx) => {
    // 1. Idempotency check first (QD-12, TC-10)
    const existingByKey = await tx.payment.findUnique({
      where: { idempotencyKey },
      include: {
        invoice: {
          include: {
            order: { include: { session: true } },
          },
        },
      },
    });

    if (existingByKey) {
      if (existingByKey.invoiceId !== invoiceId) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'Mã idempotencyKey đã được sử dụng cho hóa đơn khác.',
        );
      }

      const invoiceDetail = await loadInvoiceDetail(tx, invoiceId);
      const summary = await getOrderBillingSummary(tx, existingByKey.invoice.orderId);
      return {
        idempotentReplay: true,
        payment: mapPayment(existingByKey),
        invoice: invoiceDetail,
        orderStatus: existingByKey.invoice.order.status as OrderStatus,
        sessionStatus: existingByKey.invoice.order.session.status as SessionStatus,
        sessionCloseReason:
          (existingByKey.invoice.order.session.closeReason as SessionCloseReason | null) ?? null,
        remainingAmountVnd: summary.remainingAmountVnd,
      };
    }

    // 2. Lock invoice -> order -> session
    const lockedInvoices = await tx.$queryRaw<LockedInvoiceRow[]>`
      SELECT invoice_id, order_id, total_amount, status
      FROM invoices
      WHERE invoice_id = ${invoiceId}
      FOR UPDATE
    `;

    const invoice = lockedInvoices[0];
    if (!invoice) {
      throw new HttpError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn.');
    }
    if (invoice.status !== 'WAITING') {
      throw new HttpError(
        409,
        'INVOICE_NOT_WAITING',
        'Hóa đơn không còn ở trạng thái chờ thu (WAITING).',
      );
    }

    const orderId = BigInt(invoice.order_id);
    const lockedOrders = await tx.$queryRaw<LockedOrderRow[]>`
      SELECT order_id, session_id, status
      FROM orders
      WHERE order_id = ${orderId}
      FOR UPDATE
    `;
    const order = lockedOrders[0];
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
    }

    const sessionId = BigInt(order.session_id);
    const lockedSessions = await tx.$queryRaw<LockedSessionRow[]>`
      SELECT session_id, table_id, status
      FROM table_sessions
      WHERE session_id = ${sessionId}
      FOR UPDATE
    `;
    const session = lockedSessions[0];
    if (!session) {
      throw new HttpError(404, 'SESSION_NOT_FOUND', 'Không tìm thấy lượt phục vụ.');
    }

    const now = new Date();

    // 3. Record payment and mark invoice COLLECTED
    const payment = await tx.payment.create({
      data: {
        invoiceId,
        idempotencyKey,
        amount: invoice.total_amount,
        method: input.method,
        collectedBy: staffUserId,
        paidAt: now,
      },
    });

    await tx.invoice.update({
      where: { invoiceId },
      data: { status: 'COLLECTED' },
    });

    // 4. Evaluate closing conditions (QD-10)
    const lockedItems = await tx.$queryRaw<LockedOrderItemRow[]>`
      SELECT order_item_id, dish_name, unit_price, quantity, status
      FROM order_items
      WHERE order_id = ${orderId}
      FOR UPDATE
    `;

    const allocatedMap = await getAllocatedMap(tx, orderId);

    const activeItems = lockedItems.filter((item) => item.status !== 'CANCELLED');
    const allActiveServed =
      activeItems.length > 0 && activeItems.every((item) => item.status === 'SERVED');

    let remainingAmountVnd = 0;
    let allServedAllocated = true;
    for (const item of activeItems) {
      const itemId = BigInt(item.order_item_id);
      const allocated = allocatedMap.get(itemId) ?? 0;
      const remainingQty = Math.max(0, item.quantity - allocated);
      if (remainingQty > 0) {
        allServedAllocated = false;
        remainingAmountVnd += remainingQty * item.unit_price;
      }
    }

    let hasPendingRequests = false;
    if (allActiveServed && allServedAllocated && hasPendingRequestsForTable) {
      hasPendingRequests = await hasPendingRequestsForTable(BigInt(session.table_id));
    }

    const shouldCloseSession = allActiveServed && allServedAllocated && !hasPendingRequests;

    let finalOrderStatus: OrderStatus;
    let finalSessionStatus: SessionStatus;
    let finalCloseReason: SessionCloseReason | null = null;

    if (shouldCloseSession) {
      await tx.order.update({
        where: { orderId },
        data: {
          status: 'PAID',
          closedAt: now,
          version: { increment: 1 },
        },
      });

      await tx.tableSession.update({
        where: { sessionId },
        data: {
          status: 'CLOSED',
          closedBy: staffUserId,
          closedAt: now,
          closeReason: 'PAID',
        },
      });

      await tx.sessionToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: now },
      });

      finalOrderStatus = 'PAID';
      finalSessionStatus = 'CLOSED';
      finalCloseReason = 'PAID';
    } else {
      await tx.order.update({
        where: { orderId },
        data: {
          status: 'OPEN',
          version: { increment: 1 },
        },
      });

      finalOrderStatus = 'OPEN';
      finalSessionStatus = session.status as SessionStatus;
    }

    const invoiceDetail = await loadInvoiceDetail(tx, invoiceId);

    return {
      idempotentReplay: false,
      payment: mapPayment(payment),
      invoice: invoiceDetail,
      orderStatus: finalOrderStatus,
      sessionStatus: finalSessionStatus,
      sessionCloseReason: finalCloseReason,
      remainingAmountVnd,
    };
  });
}
