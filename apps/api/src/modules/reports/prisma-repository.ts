import type {
  OrderReportRowDto,
  OrderDetailResponse,
  RevenueOrderDto,
} from '@cafe/contracts';
import { mapOrder, mapInvoice } from '../billing/prisma-repository.js';
import { computeOrderTotals } from '../../shared/order-totals.js';
import type { Prisma, PrismaClient } from '@prisma/client';

import type {
  CompletedOrderRecord,
  OrdersReportFilter,
  ReportsRepository,
  RevenueInvoiceRecord,
} from './repository.js';

export class PrismaReportsRepository implements ReportsRepository {
  constructor(private readonly prisma: PrismaClient) {}
  async getOrderDetails(id: string): Promise<OrderDetailResponse | null> {
    const row = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { orderBy: { createdAt: 'asc' } },
        table: true,
        invoices: {
          orderBy: { paidAt: 'asc' },
          include: {
            allocations: { include: { orderItem: { select: { name: true } } } },
          },
        },
      },
    });
    if (!row) return null;
    const order = mapOrder(row);
    const invoices = row.invoices.map(mapInvoice);
    const latest = invoices[invoices.length - 1];
    const cashier =
      latest && !latest.receipt
        ? await this.prisma.staffAccount.findUnique({
            where: { id: latest.collectedByStaffId },
            select: { fullName: true },
          })
        : null;
    return {
      ...order,
      code: row.id,
      table: row.table,
      lines: order.items,
      invoices,
      invoiceCount: invoices.length,
      cashierName: latest?.receipt?.cashierName ?? cashier?.fullName ?? null,
      paymentMethod: latest?.paymentMethod ?? null,
    };
  }
  async listRevenueOrders(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueOrderDto[]> {
    const paidAt = { gte: fromUtc, lt: toExclusiveUtc };
    const rows = await this.prisma.order.findMany({
      where: { invoices: { some: { paidAt } } },
      select: {
        id: true,
        tableCode: true,
        status: true,
        createdAt: true,
        items: {
          select: {
            quantity: true,
            paidQuantity: true,
            unitPriceVnd: true,
            status: true,
          },
        },
        invoices: { where: { paidAt }, select: { totalVnd: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => {
      const totals = computeOrderTotals(row.items);
      return {
        id: row.id,
        tableCode: row.tableCode,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        totalVnd: totals.totalVnd,
        paidVnd: totals.paidVnd,
        collectedVndInPeriod: row.invoices.reduce(
          (sum, invoice) => sum + invoice.totalVnd,
          0,
        ),
        invoiceCount: row.invoices.length,
      };
    });
  }

  private buildOrdersWhere(filter: OrdersReportFilter): Prisma.OrderWhereInput {
    return {
      ...(filter.tableId ? { tableId: filter.tableId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.fromUtc || filter.toExclusiveUtc
        ? {
            createdAt: {
              ...(filter.fromUtc ? { gte: filter.fromUtc } : {}),
              ...(filter.toExclusiveUtc ? { lt: filter.toExclusiveUtc } : {}),
            },
          }
        : {}),
    };
  }

  public async countOrders(filter: OrdersReportFilter): Promise<number> {
    return this.prisma.order.count({ where: this.buildOrdersWhere(filter) });
  }

  public async listOrders(
    filter: OrdersReportFilter,
  ): Promise<OrderReportRowDto[]> {
    const rows = await this.prisma.order.findMany({
      where: this.buildOrdersWhere(filter),
      orderBy: { createdAt: 'desc' },
      ...(filter.limit !== undefined ? { take: filter.limit } : {}),
      ...(filter.offset !== undefined ? { skip: filter.offset } : {}),
      include: {
        items: {
          select: {
            quantity: true,
            paidQuantity: true,
            unitPriceVnd: true,
            status: true,
          },
        },
        _count: {
          select: { invoices: true },
        },
      },
    });

    return rows.map((row) => {
      const totals = computeOrderTotals(row.items);
      let itemCount = 0;
      for (const item of row.items) {
        if (item.status === 'CANCELLED' || item.status === 'UNAVAILABLE') {
          continue;
        }
        itemCount += item.quantity;
      }

      return {
        id: row.id,
        sessionId: row.sessionId,
        tableId: row.tableId,
        tableCode: row.tableCode,
        status: row.status,
        totalVnd: totals.totalVnd,
        paidVnd: totals.paidVnd,
        remainingVnd: totals.remainingVnd,
        invoiceCount: row._count.invoices,
        itemCount,
        createdAt: row.createdAt.toISOString(),
        paidAt: row.paidAt ? row.paidAt.toISOString() : null,
      };
    });
  }

  public async listInvoicesPaidInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<RevenueInvoiceRecord[]> {
    const rows = await this.prisma.invoice.findMany({
      where: {
        paidAt: {
          gte: fromUtc,
          lt: toExclusiveUtc,
        },
      },
      select: {
        id: true,
        orderId: true,
        totalVnd: true,
        paidAt: true,
      },
      orderBy: { paidAt: 'asc' },
    });

    return rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      totalVnd: row.totalVnd,
      paidAt: row.paidAt.toISOString(),
    }));
  }

  public async listCompletedOrdersInRange(
    fromUtc: Date,
    toExclusiveUtc: Date,
  ): Promise<CompletedOrderRecord[]> {
    const rows = await this.prisma.order.findMany({
      where: {
        status: 'PAID',
        paidAt: {
          gte: fromUtc,
          lt: toExclusiveUtc,
        },
      },
      select: {
        id: true,
        paidAt: true,
      },
      orderBy: { paidAt: 'asc' },
    });

    return rows
      .filter((row): row is { id: string; paidAt: Date } => row.paidAt !== null)
      .map((row) => ({
        id: row.id,
        paidAt: row.paidAt.toISOString(),
      }));
  }
}
