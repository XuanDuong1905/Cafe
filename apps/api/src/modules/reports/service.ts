import type {
  OrdersReportQuery,
  OrdersReportResponse,
  OrderStatus,
  RevenueDailyPointDto,
  RevenueReportQuery,
  RevenueReportResponse,
} from '@cafe/contracts';

import { ServiceError } from '../service/errors.js';

import type { ReportsRepository } from './repository.js';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REVENUE_RANGE_DAYS = 366;
const DEFAULT_ORDERS_LIMIT = 100;
const MAX_ORDERS_LIMIT = 200;
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'OPEN',
  'PAYMENT_PENDING',
  'PAID',
  'CANCELLED',
]);

function parseVietnamDateStartUtc(dateStr: string, fieldName: string): Date {
  const match = DATE_PATTERN.exec(dateStr.trim());
  if (!match) {
    throw new ServiceError(
      400,
      'VALIDATION_ERROR',
      `Tham số ${fieldName} phải đúng định dạng YYYY-MM-DD.`,
      { [fieldName]: dateStr },
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new ServiceError(
      400,
      'VALIDATION_ERROR',
      `Ngày ${fieldName} không tồn tại trên lịch.`,
      { [fieldName]: dateStr },
    );
  }

  return new Date(Date.UTC(year, month - 1, day) - VIETNAM_OFFSET_MS);
}

function toVietnamDateKey(isoTimestamp: string): string {
  const vnTime = new Date(Date.parse(isoTimestamp) + VIETNAM_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function enumerateDateKeys(fromUtc: Date, toExclusiveUtc: Date): string[] {
  const keys: string[] = [];
  for (let t = fromUtc.getTime(); t < toExclusiveUtc.getTime(); t += DAY_MS) {
    keys.push(toVietnamDateKey(new Date(t).toISOString()));
  }
  return keys;
}

export class ReportsService {
  constructor(private readonly repository: ReportsRepository) {}
  async getOrderDetails(id: string) {
    const order = await this.repository.getOrderDetails(id);
    if (!order)
      throw new ServiceError(
        404,
        'ORDER_NOT_FOUND',
        'Không tìm thấy đơn hàng.',
      );
    return order;
  }

  public async getOrdersReport(
    query: OrdersReportQuery,
  ): Promise<OrdersReportResponse> {
    const orderId = query.orderId?.trim();
    if (query.orderId !== undefined && (!orderId || orderId.length > 200))
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Mã đơn hàng phải từ 1 đến 200 ký tự.',
        { orderId: 'Mã đơn hàng không hợp lệ.' },
      );
    const fromRaw = query.from?.trim() || undefined;
    const toRaw = query.to?.trim() || undefined;
    const tableId = query.tableId?.trim() || undefined;
    const status = query.status?.trim() as OrderStatus | undefined;

    if (status && !VALID_ORDER_STATUSES.has(status)) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Trạng thái đơn hàng lọc không hợp lệ.',
        { status },
      );
    }

    const fromUtc = fromRaw
      ? parseVietnamDateStartUtc(fromRaw, 'from')
      : undefined;
    const toStartUtc = toRaw
      ? parseVietnamDateStartUtc(toRaw, 'to')
      : undefined;

    if (fromUtc && toStartUtc && fromUtc.getTime() > toStartUtc.getTime()) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).',
        { from: fromRaw, to: toRaw },
      );
    }

    const limit = query.limit ?? DEFAULT_ORDERS_LIMIT;
    const offset = query.offset ?? 0;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ORDERS_LIMIT) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        `Tham số limit phải là số nguyên từ 1 đến ${MAX_ORDERS_LIMIT}.`,
      );
    }
    if (!Number.isInteger(offset) || offset < 0) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Tham số offset phải là số nguyên không âm.',
      );
    }

    const toExclusiveUtc = toStartUtc
      ? new Date(toStartUtc.getTime() + DAY_MS)
      : undefined;

    const filter = {
      orderId,
      fromUtc,
      toExclusiveUtc,
      tableId,
      status,
      limit,
      offset,
    };

    const [items, totalCount] = await Promise.all([
      this.repository.listOrders(filter),
      this.repository.countOrders(filter),
    ]);

    return {
      items,
      totalCount,
    };
  }

  public async getRevenueReport(
    query: Partial<RevenueReportQuery>,
  ): Promise<RevenueReportResponse> {
    const from = typeof query.from === 'string' ? query.from.trim() : '';
    const to = typeof query.to === 'string' ? query.to.trim() : '';

    if (!from || !to) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Yêu cầu cung cấp đầy đủ ngày bắt đầu (from) và ngày kết thúc (to).',
      );
    }

    const fromUtc = parseVietnamDateStartUtc(from, 'from');
    const toStartUtc = parseVietnamDateStartUtc(to, 'to');

    if (fromUtc.getTime() > toStartUtc.getTime()) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).',
        { from, to },
      );
    }

    const toExclusiveUtc = new Date(toStartUtc.getTime() + DAY_MS);
    const totalDays = Math.round(
      (toExclusiveUtc.getTime() - fromUtc.getTime()) / DAY_MS,
    );
    if (totalDays > MAX_REVENUE_RANGE_DAYS) {
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        `Khoảng thời gian báo cáo doanh thu tối đa là ${MAX_REVENUE_RANGE_DAYS} ngày.`,
        { from, to, maxDays: MAX_REVENUE_RANGE_DAYS },
      );
    }

    const [invoices, completedOrders, orders] = await Promise.all([
      this.repository.listInvoicesPaidInRange(fromUtc, toExclusiveUtc),
      this.repository.listCompletedOrdersInRange(fromUtc, toExclusiveUtc),
      this.repository.listRevenueOrders(fromUtc, toExclusiveUtc),
    ]);

    const dailyMap = new Map<string, RevenueDailyPointDto>();
    for (const dateKey of enumerateDateKeys(fromUtc, toExclusiveUtc)) {
      dailyMap.set(dateKey, {
        date: dateKey,
        revenueVnd: 0,
        paymentCount: 0,
        completedOrderCount: 0,
      });
    }

    let totalRevenueVnd = 0;
    for (const invoice of invoices) {
      totalRevenueVnd += invoice.totalVnd;
      const key = toVietnamDateKey(invoice.paidAt);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenueVnd += invoice.totalVnd;
        bucket.paymentCount += 1;
      }
    }

    for (const order of completedOrders) {
      const key = toVietnamDateKey(order.paidAt);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.completedOrderCount += 1;
      }
    }

    return {
      from,
      to,
      timezone: '+07:00',
      orders,
      totalRevenueVnd,
      paymentCount: invoices.length,
      completedOrderCount: completedOrders.length,
      daily: Array.from(dailyMap.values()),
    };
  }
}
