import type {
  OrderReportRowDto,
  OrderStatus,
  OrderDetailResponse,
  RevenueOrderDto,
} from '@cafe/contracts';
import { formatOrderCode } from '@cafe/contracts';

export interface OrdersReportFilter {
  orderId?: string;
  fromUtc?: Date;
  toExclusiveUtc?: Date;
  tableId?: string;
  status?: OrderStatus;
  limit?: number;
  offset?: number;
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
  getOrderDetails(id: string): Promise<OrderDetailResponse | null>;
  listRevenueOrders(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueOrderDto[]>;
  listOrders(filter: OrdersReportFilter): Promise<OrderReportRowDto[]>;
  countOrders(filter: OrdersReportFilter): Promise<number>;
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
  details?: OrderDetailResponse[];
  orders?: OrderReportRowDto[];
  invoices?: RevenueInvoiceRecord[];
}

export class InMemoryReportsRepository implements ReportsRepository {
  private readonly details: OrderDetailResponse[];
  async getOrderDetails(id: string) {
    return structuredClone(
      this.details.find((order) => order.id === id) ?? null,
    );
  }
  async listRevenueOrders(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueOrderDto[]> {
    const invoices = await this.listInvoicesPaidInRange(
      fromUtc,
      toExclusiveUtc,
    );
    return this.orders
      .filter((order) =>
        invoices.some((invoice) => invoice.orderId === order.id),
      )
      .map((order) => ({
        ...structuredClone(order),
        collectedVndInPeriod: invoices
          .filter((invoice) => invoice.orderId === order.id)
          .reduce((sum, invoice) => sum + invoice.totalVnd, 0),
        invoiceCount: invoices.filter((invoice) => invoice.orderId === order.id)
          .length,
      }));
  }
  private readonly orders: OrderReportRowDto[];
  private readonly invoices: RevenueInvoiceRecord[];

  constructor(seed: InMemoryReportsSeed = {}) {
    this.details = structuredClone(seed.details ?? []);
    this.orders = (seed.orders ?? []).map((o) => structuredClone(o));
    this.invoices = (seed.invoices ?? []).map((i) => structuredClone(i));
  }

  private filterOrders(filter: OrdersReportFilter): OrderReportRowDto[] {
    return this.orders.filter((order) => {
      if (filter.orderId && order.id !== filter.orderId && formatOrderCode(order.id) !== filter.orderId)
        return false;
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
    });
  }

  public async countOrders(filter: OrdersReportFilter): Promise<number> {
    return this.filterOrders(filter).length;
  }

  public async listOrders(
    filter: OrdersReportFilter,
  ): Promise<OrderReportRowDto[]> {
    const sorted = this.filterOrders(filter).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const offset = filter.offset ?? 0;
    const sliced =
      filter.limit !== undefined
        ? sorted.slice(offset, offset + filter.limit)
        : sorted.slice(offset);
    return sliced.map((order) => structuredClone(order));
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
