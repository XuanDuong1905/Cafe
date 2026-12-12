import type { OrderReportRowDto, OrderStatus } from '@cafe/contracts';

export interface OrdersReportFilter {
  fromUtc?: Date;
  toExclusiveUtc?: Date;
  tableId?: string;
  status?: OrderStatus;
}

export interface RevenueInvoiceRecord {
  id: string;
  orderId: string;
  totalVnd: number;
  paidAt: string;
}

export interface CompletedOrderRecord {
  id: string;
  paidAt: string;
}

export interface ReportsRepository {
  listOrders(filter: OrdersReportFilter): Promise<OrderReportRowDto[]>;
  listInvoicesPaidInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueInvoiceRecord[]>;
  listCompletedOrdersInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<CompletedOrderRecord[]>;
}

export interface InMemoryReportsSeed {
  orders?: OrderReportRowDto[];
  invoices?: RevenueInvoiceRecord[];
}

export class InMemoryReportsRepository implements ReportsRepository {
  private readonly orders: OrderReportRowDto[];
  private readonly invoices: RevenueInvoiceRecord[];

  constructor(seed: InMemoryReportsSeed = {}) {
    this.orders = (seed.orders ?? []).map((o) => structuredClone(o));
    this.invoices = (seed.invoices ?? []).map((i) => structuredClone(i));
  }

  public async listOrders(
    filter: OrdersReportFilter,
  ): Promise<OrderReportRowDto[]> {
    return this.orders
      .filter((order) => {
        if (filter.tableId && order.tableId !== filter.tableId) {
          return false;
        }
        if (filter.status && order.status !== filter.status) {
          return false;
        }
        const createdMs = Date.parse(order.createdAt);
        if (filter.fromUtc && createdMs < filter.fromUtc.getTime()) {
          return false;
        }
        if (
          filter.toExclusiveUtc &&
          createdMs >= filter.toExclusiveUtc.getTime()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((order) => structuredClone(order));
  }

  public async listInvoicesPaidInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueInvoiceRecord[]> {
    const startMs = fromUtc.getTime();
    const endMs = toExclusiveUtc.getTime();
    return this.invoices
      .filter((inv) => {
        const paidMs = Date.parse(inv.paidAt);
        return paidMs >= startMs && paidMs < endMs;
      })
      .map((inv) => structuredClone(inv));
  }

  public async listCompletedOrdersInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<CompletedOrderRecord[]> {
    const startMs = fromUtc.getTime();
    const endMs = toExclusiveUtc.getTime();
    return this.orders
      .filter((order) => {
        if (order.status !== 'PAID' || !order.paidAt) {
          return false;
        }
        const paidMs = Date.parse(order.paidAt);
        return paidMs >= startMs && paidMs < endMs;
      })
      .map((order) => ({ id: order.id, paidAt: order.paidAt! }));
  }
}
