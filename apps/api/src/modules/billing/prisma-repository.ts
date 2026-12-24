import { randomBytes } from 'node:crypto';
import type {
  InvoiceAllocationDto,
  InvoiceDto,
  OrderDto,
  OrderItemDto,
  ServiceSessionDto,
  TableDto,
} from '@cafe/contracts';
import type { InvoiceCheckout, Prisma, PrismaClient } from '@prisma/client';
import { buildReceipt } from './receipt.js';

import { ServiceError } from '../service/errors.js';

import {
  computeOrderTotals,
  type BillingOrderContext,
  type BillingRepository,
  type BillingTransaction,
  type CheckoutRecord,
} from './repository.js';

export function mapOrderItem(row: {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  paidQuantity: number;
  unitPriceVnd: number;
  note: string;
  status: OrderItemDto['status'];
  unavailableReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}): OrderItemDto {
  return {
    id: row.id,
    orderId: row.orderId,
    menuItemId: row.menuItemId,
    name: row.name,
    quantity: row.quantity,
    paidQuantity: row.paidQuantity,
    unitPriceVnd: row.unitPriceVnd,
    note: row.note,
    status: row.status,
    unavailableReason: row.unavailableReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapOrder(row: {
  id: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  status: OrderDto['status'];
  createdAt: Date;
  updatedAt: Date;
  items: Parameters<typeof mapOrderItem>[0][];
}): OrderDto {
  const items = row.items.map(mapOrderItem);
  const totals = computeOrderTotals(items, row.status);
  return {
    id: row.id,
    sessionId: row.sessionId,
    tableId: row.tableId,
    tableCode: row.tableCode,
    status: row.status,
    items,
    totalVnd: totals.totalVnd,
    paidVnd: totals.paidVnd,
    remainingVnd: totals.remainingVnd,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSession(
  row: {
    id: string;
    tableId: string;
    status: ServiceSessionDto['status'];
    openedByStaffId: string;
    openedAt: Date;
    closedByStaffId: string | null;
    closedAt: Date | null;
    closeReason: ServiceSessionDto['closeReason'];
  },
  tableCode: string,
): ServiceSessionDto {
  return {
    id: row.id,
    tableId: row.tableId,
    tableCode,
    status: row.status,
    openedByStaffId: row.openedByStaffId,
    openedAt: row.openedAt.toISOString(),
    closedByStaffId: row.closedByStaffId,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    closeReason: row.closeReason,
  };
}

export function mapTable(row: {
  id: string;
  code: string;
  name: string;
  qrCode: string;
  operationalStatus: TableDto['operationalStatus'];
  status: TableDto['status'];
}): TableDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    qrCode: row.qrCode,
    operationalStatus: row.operationalStatus,
    status: row.status,
  };
}

export function mapInvoice(row: {
  receipt?: Prisma.JsonValue;
  id: string;
  orderId: string;
  paymentMethod: InvoiceDto['paymentMethod'];
  totalVnd: number;
  collectedByStaffId: string;
  paidAt: Date;
  createdAt: Date;
  allocations: Array<{
    id: string;
    invoiceId: string;
    orderItemId: string;
    quantity: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
    orderItem: { name: string };
  }>;
}): InvoiceDto {
  return {
    status: 'PAID',
    ...(row.receipt
      ? {
          receipt: row.receipt as unknown as NonNullable<InvoiceDto['receipt']>,
        }
      : {}),
    id: row.id,
    orderId: row.orderId,
    paymentMethod: row.paymentMethod,
    totalVnd: row.totalVnd,
    collectedByStaffId: row.collectedByStaffId,
    paidAt: row.paidAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    allocations: row.allocations.map((alloc) => ({
      id: alloc.id,
      invoiceId: alloc.invoiceId,
      orderItemId: alloc.orderItemId,
      itemName: alloc.orderItem.name,
      quantity: alloc.quantity,
      unitPriceVnd: alloc.unitPriceVnd,
      lineTotalVnd: alloc.lineTotalVnd,
    })),
  };
}

function mapCheckout(row: InvoiceCheckout): CheckoutRecord {
  const invoice = {
    id: row.id,
    orderId: row.orderId,
    totalVnd: row.totalVnd,
    allocations: row.allocations as unknown as InvoiceAllocationDto[],
    createdAt: row.createdAt.toISOString(),
    createdByStaffId: row.createdByStaffId,
  };
  if (row.status === 'CANCELLED') {
    if (!row.reason || !row.cancelledAt || !row.cancelledByStaffId)
      throw new Error('Incomplete cancelled invoice');
    return {
      ...invoice,
      status: row.status,
      reason: row.reason,
      cancelledAt: row.cancelledAt.toISOString(),
      cancelledByStaffId: row.cancelledByStaffId,
    };
  }
  return { ...invoice, status: row.status } as CheckoutRecord;
}

async function listPaidInvoices(db: Prisma.TransactionClient, orderId: string) {
  const rows = await db.invoice.findMany({
    where: { orderId },
    orderBy: { createdAt: 'asc' },
    include: {
      allocations: { include: { orderItem: { select: { name: true } } } },
    },
  });
  return rows.map(mapInvoice);
}

async function loadOrderContext(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<BillingOrderContext | null> {
  const orderRow = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      items: { orderBy: { createdAt: 'asc' } },
      session: true,
      table: true,
    },
  });

  if (!orderRow) {
    return null;
  }

  return {
    order: mapOrder(orderRow),
    session: mapSession(orderRow.session, orderRow.table.code),
    table: mapTable(orderRow.table),
  };
}

export class PrismaBillingRepository implements BillingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async runInTransaction<T>(
    fn: (tx: BillingTransaction) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (prismaTx) => {
      const tx: BillingTransaction = {
        findCheckout: async (id) => {
          const row = await prismaTx.invoiceCheckout.findUnique({
            where: { id },
          });
          return row ? mapCheckout(row) : null;
        },
        listCheckouts: async (orderId) =>
          (
            await prismaTx.invoiceCheckout.findMany({
              where: { orderId },
              orderBy: { createdAt: 'asc' },
            })
          ).map(mapCheckout),
        listPaidInvoices: (orderId) => listPaidInvoices(prismaTx, orderId),
        createCheckout: async (invoice) => {
          await prismaTx.invoiceCheckout.create({
            data: {
              ...invoice,
              allocations:
                invoice.allocations as unknown as Prisma.InputJsonValue,
            },
          });
        },
        updateCheckout: async (invoice) => {
          await prismaTx.invoiceCheckout.update({
            where: { id: invoice.id },
            data: {
              status: invoice.status,
              ...(invoice.status === 'CANCELLED'
                ? {
                    reason: invoice.reason,
                    cancelledAt: invoice.cancelledAt,
                    cancelledByStaffId: invoice.cancelledByStaffId,
                  }
                : {}),
            },
          });
        },
        getCheckoutReceipt: (key) =>
          prismaTx.serviceReceipt.findUnique({
            where: { key: `checkout:${key}` },
          }),
        saveCheckoutReceipt: async (key, receipt) => {
          try {
            await prismaTx.serviceReceipt.create({
              data: {
                key: `checkout:${key}`,
                fingerprint: receipt.fingerprint,
                result: receipt.result as Prisma.InputJsonValue,
              },
            });
          } catch (error) {
            if (
              typeof error === 'object' &&
              error &&
              'code' in error &&
              error.code === 'P2002'
            )
              throw new ServiceError(
                409,
                'IDEMPOTENCY_CONFLICT',
                'Mã yêu cầu đã được dùng cho một thao tác hóa đơn.',
              );
            throw error;
          }
        },
        findInvoiceByIdempotencyKey: async (key) => {
          const found = await prismaTx.invoice.findUnique({
            where: { idempotencyKey: key },
            include: {
              allocations: {
                include: { orderItem: { select: { name: true } } },
              },
            },
          });
          if (!found) return null;
          const receipt = await prismaTx.serviceReceipt.findUnique({
            where: { key: `invoice:${key}` },
          });
          return {
            ...mapInvoice(found),
            requestFingerprint: receipt?.fingerprint ?? null,
          };
        },

        getOrderContextForUpdate: async (orderId) => {
          await prismaTx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
          return loadOrderContext(prismaTx, orderId);
        },

        createInvoiceWithAllocations: async (input) => {
          const paidDate = new Date(input.paidAt);
          try {
            const created = await prismaTx.invoice.create({
              data: {
                id:
                  input.id ?? `INV-${randomBytes(3).toString('hex').toUpperCase()}`,
                ...(input.createdAt ? { createdAt: input.createdAt } : {}),
                orderId: input.orderId,
                idempotencyKey: input.idempotencyKey ?? null,
                paymentMethod: input.paymentMethod,
                totalVnd: input.totalVnd,
                collectedByStaffId: input.collectedByStaffId,
                paidAt: paidDate,
                allocations: {
                  create: input.allocations.map((alloc) => ({
                    id: alloc.id,
                    orderItemId: alloc.orderItemId,
                    quantity: alloc.quantity,
                    unitPriceVnd: alloc.unitPriceVnd,
                    lineTotalVnd: alloc.lineTotalVnd,
                  })),
                },
              },
              include: {
                allocations: {
                  include: { orderItem: { select: { name: true } } },
                },
              },
            });

            if (input.idempotencyKey && input.requestFingerprint) {
              await prismaTx.serviceReceipt.create({
                data: {
                  key: `invoice:${input.idempotencyKey}`,
                  fingerprint: input.requestFingerprint,
                  result: { invoiceId: created.id },
                },
              });
            }
            const receipt = buildReceipt(
              mapInvoice(created),
              input.tableName,
              input.cashierName,
              input.closedSession,
            );
            await prismaTx.invoice.update({
              where: { id: created.id },
              data: { receipt: JSON.parse(JSON.stringify(receipt)) },
            });
            return { ...mapInvoice(created), receipt };
          } catch (error) {
            const code =
              typeof error === 'object' && error !== null && 'code' in error
                ? (error as { code?: unknown }).code
                : undefined;
            if (code === 'P2002' && input.idempotencyKey) {
              throw new ServiceError(
                409,
                'IDEMPOTENCY_CONFLICT',
                'Idempotency-Key đã được sử dụng cho một giao dịch thu tiền khác.',
                { idempotencyKey: input.idempotencyKey },
              );
            }
            throw error;
          }
        },

        incrementItemPaidQuantities: async (updates) => {
          await Promise.all(
            updates.map((update) =>
              prismaTx.orderItem.update({
                where: { id: update.orderItemId },
                data: {
                  paidQuantity: { increment: update.addQuantity },
                },
              }),
            ),
          );
        },

        markOrderStatus: async (orderId, status, paidAt) => {
          const updated = await prismaTx.order.update({
            where: { id: orderId },
            data: {
              status,
              ...(paidAt !== undefined
                ? { paidAt: paidAt ? new Date(paidAt) : null }
                : {}),
            },
            include: {
              items: { orderBy: { createdAt: 'asc' } },
            },
          });
          return mapOrder(updated);
        },

        closeSessionAndRevokeAccess: async (input) => {
          const closedDate = new Date(input.closedAt);
          const updated = await prismaTx.serviceSession.update({
            where: { id: input.sessionId },
            data: {
              status: 'CLOSED',
              closedByStaffId: input.closedByStaffId,
              closedAt: closedDate,
              closeReason: input.closeReason,
            },
            include: { table: { select: { code: true } } },
          });

          await prismaTx.sessionAccess.updateMany({
            where: {
              sessionId: input.sessionId,
              revokedAt: null,
            },
            data: { revokedAt: closedDate },
          });

          return mapSession(updated, updated.table.code);
        },

        updateTableStatus: async (tableId, status) => {
          const updated = await prismaTx.table.update({
            where: { id: tableId },
            data: { status },
          });
          return mapTable(updated);
        },

        reloadOrderContext: async (orderId) => {
          const ctx = await loadOrderContext(prismaTx, orderId);
          if (!ctx) {
            throw new Error(
              `Order ${orderId} disappeared during billing transaction`,
            );
          }
          return ctx;
        },
      };

      return fn(tx);
    });
  }

  public async findOrderById(orderId: string): Promise<OrderDto | null> {
    const row = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? mapOrder(row) : null;
  }

  public async listInvoicesByOrderId(orderId: string): Promise<InvoiceDto[]> {
    return listPaidInvoices(this.prisma, orderId);
  }
}
