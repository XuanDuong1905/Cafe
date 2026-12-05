import type {
  OrderDetailReport,
  OrderSearchItem,
  OrderSearchResponse,
  OrderStatus,
  RevenueReportResponse,
  SessionStatus,
} from '@cafe/contracts';
import type { Prisma, PrismaClient } from '@prisma/client';

import { HttpError } from '../../lib/http-error.js';
import { getOrderBillingSummary } from '../billing/service.js';

const VALID_ORDER_STATUSES = new Set<OrderStatus>(['OPEN', 'PENDING_PAYMENT', 'PAID', 'CANCELLED']);
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function assertValidIsoDate(raw: string, fieldName: string): string {
  const match = DATE_PATTERN.exec(raw);
  if (!match) {
    throw new HttpError(400, 'INVALID_DATE', `Tham số ${fieldName} phải có định dạng YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new HttpError(400, 'INVALID_DATE', `Ngày ${fieldName} không tồn tại.`);
  }
  return raw;
}

function vietnamDayStartUtc(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000+07:00`);
}

function vietnamNextDayStartUtc(isoDate: string): Date {
  return new Date(vietnamDayStartUtc(isoDate).getTime() + MS_PER_DAY);
}

export interface SearchOrdersFilters {
  orderCode?: string;
  tableId?: bigint;
  status?: OrderStatus;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}

export async function searchOrders(
  prisma: PrismaClient,
  filters: SearchOrdersFilters,
): Promise<OrderSearchResponse> {
  if (filters.status && !VALID_ORDER_STATUSES.has(filters.status)) {
    throw new HttpError(
      400,
      'INVALID_STATUS',
      'Trạng thái đơn phải là OPEN, PENDING_PAYMENT, PAID hoặc CANCELLED.',
    );
  }

  let startUtc: Date | undefined;
  let endExclusiveUtc: Date | undefined;

  if (filters.fromDate) {
    const from = assertValidIsoDate(filters.fromDate, 'fromDate');
    startUtc = vietnamDayStartUtc(from);
  }
  if (filters.toDate) {
    const to = assertValidIsoDate(filters.toDate, 'toDate');
    endExclusiveUtc = vietnamNextDayStartUtc(to);
  }
  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    throw new HttpError(
      400,
      'INVALID_DATE_RANGE',
      'Ngày bắt đầu không được sau ngày kết thúc.',
    );
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  const where: Prisma.OrderWhereInput = {};
  if (filters.orderCode && filters.orderCode.trim().length > 0) {
    where.orderCode = { contains: filters.orderCode.trim(), mode: 'insensitive' };
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.tableId !== undefined) {
    where.session = { tableId: filters.tableId };
  }
  if (startUtc || endExclusiveUtc) {
    where.createdAt = {
      ...(startUtc ? { gte: startUtc } : {}),
      ...(endExclusiveUtc ? { lt: endExclusiveUtc } : {}),
    };
  }

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { orderId: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        session: {
          include: { table: true },
        },
        items: {
          select: { quantity: true, unitPrice: true, status: true },
        },
        invoices: {
          where: { status: 'COLLECTED' },
          include: { payment: { select: { amount: true } } },
        },
      },
    }),
  ]);

  const items: OrderSearchItem[] = orders.map((order) => {
    let totalAmountVnd = 0;
    let activeItemCount = 0;
    for (const item of order.items) {
      if (item.status !== 'CANCELLED') {
        totalAmountVnd += item.quantity * item.unitPrice;
        activeItemCount += item.quantity;
      }
    }

    let paidAmountVnd = 0;
    for (const inv of order.invoices) {
      if (inv.payment) {
        paidAmountVnd += inv.payment.amount;
      }
    }

    return {
      orderId: order.orderId.toString(),
      orderCode: order.orderCode,
      status: order.status as OrderStatus,
      tableId: order.session.table.tableId.toString(),
      tableName: order.session.table.tableName,
      area: order.session.table.area,
      sessionId: order.session.sessionId.toString(),
      sessionStatus: order.session.status as SessionStatus,
      totalAmountVnd,
      paidAmountVnd,
      remainingAmountVnd: Math.max(0, totalAmountVnd - paidAmountVnd),
      activeItemCount,
      createdAt: order.createdAt.toISOString(),
      closedAt: order.closedAt ? order.closedAt.toISOString() : null,
    };
  });

  return { items, total, page, pageSize };
}

export async function getOrderDetailReport(
  prisma: PrismaClient,
  orderId: bigint,
): Promise<OrderDetailReport> {
  const [summary, orderTimestamps] = await Promise.all([
    getOrderBillingSummary(prisma, orderId),
    prisma.order.findUnique({
      where: { orderId },
      select: { createdAt: true, updatedAt: true, closedAt: true },
    }),
  ]);

  if (!orderTimestamps) {
    throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.');
  }

  return {
    ...summary,
    createdAt: orderTimestamps.createdAt.toISOString(),
    updatedAt: orderTimestamps.updatedAt.toISOString(),
    closedAt: orderTimestamps.closedAt ? orderTimestamps.closedAt.toISOString() : null,
  };
}

export async function getRevenueReport(
  prisma: PrismaClient,
  fromDateRaw: string,
  toDateRaw: string,
): Promise<RevenueReportResponse> {
  const fromDate = assertValidIsoDate(fromDateRaw, 'fromDate');
  const toDate = assertValidIsoDate(toDateRaw, 'toDate');

  if (fromDate > toDate) {
    throw new HttpError(
      400,
      'INVALID_DATE_RANGE',
      'Ngày bắt đầu không được sau ngày kết thúc.',
    );
  }

  const startUtc = vietnamDayStartUtc(fromDate);
  const endExclusiveUtc = vietnamNextDayStartUtc(toDate);

  const [paymentGroups, completedOrderCount] = await Promise.all([
    prisma.payment.groupBy({
      by: ['method'],
      where: {
        paidAt: {
          gte: startUtc,
          lt: endExclusiveUtc,
        },
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: {
        status: 'PAID',
        closedAt: {
          gte: startUtc,
          lt: endExclusiveUtc,
        },
      },
    }),
  ]);

  const byMethod = { CASH: 0, BANK_TRANSFER: 0 };
  let revenueVnd = 0;
  let collectedInvoiceCount = 0;

  for (const group of paymentGroups) {
    const sum = group._sum.amount ?? 0;
    revenueVnd += sum;
    collectedInvoiceCount += group._count._all;
    if (group.method === 'CASH') {
      byMethod.CASH = sum;
    } else if (group.method === 'BANK_TRANSFER') {
      byMethod.BANK_TRANSFER = sum;
    }
  }

  return {
    fromDate,
    toDate,
    timezone: 'Asia/Ho_Chi_Minh',
    revenueVnd,
    completedOrderCount,
    collectedInvoiceCount,
    byMethod,
  };
}
