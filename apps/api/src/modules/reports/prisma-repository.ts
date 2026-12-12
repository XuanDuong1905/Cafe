import type { OrderReportRowDto } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';

import type {
  CompletedOrderRecord,
  OrdersReportFilter,
  ReportsRepository,
  RevenueInvoiceRecord,
} from './repository.js';

export class PrismaReportsRepository implements ReportsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async listOrders(
    filter: OrdersReportFilter,
  ): Promise<OrderReportRowDto[]> {
    const rows = await this.prisma.order.findMany({
      where: {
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
      },
      orderBy: { createdAt: 'desc' },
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
      let totalVnd = 0;
      let paidVnd = 0;
      let itemCount = 0;

      for (const item of row.items) {
        if (item.status === 'CANCELLED') {
          continue;
        }
        totalVnd += item.quantity * item.unitPriceVnd;
        paidVnd += item.paidQuantity * item.unitPriceVnd;
        itemCount += item.quantity;
      }

      return {
        id: row.id,
        sessionId: row.sessionId,
        tableId: row.tableId,
        tableCode: row.tableCode,
        status: row.status,
        totalVnd,
        paidVnd,
        remainingVnd: Math.max(0, totalVnd - paidVnd),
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
