import { assertOrderTotalVnd } from '../../shared/order-totals.js';
import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { OrderItemAuditLogDto } from '@cafe/contracts';
import {
  mapOrder,
  mapSession,
  mapTable,
} from '../billing/prisma-repository.js';
import type { ServiceRepository, ServiceTransaction } from './repository.js';
import { ServiceError } from './errors.js';

export class PrismaServiceRepository implements ServiceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private handle(db: Prisma.TransactionClient): ServiceTransaction {
    const checkedOrder = (row: Parameters<typeof mapOrder>[0]) => {
      const order = mapOrder(row);
      assertOrderTotalVnd(order.totalVnd);
      return order;
    };
    const orderInclude = { items: { orderBy: { createdAt: 'asc' as const } } };
    const findOrderById: ServiceTransaction['findOrderById'] = async (id) => {
      const row = await db.order.findUnique({
        where: { id },
        include: orderInclude,
      });
      return row ? mapOrder(row) : null;
    };
    const findOrderItemById: ServiceTransaction['findOrderItemById'] = async (
      id,
    ) => {
      const row = await db.orderItem.findUnique({
        where: { id },
        include: { order: { include: orderInclude } },
      });
      if (!row) return null;
      const order = mapOrder(row.order);
      return { item: order.items.find((item) => item.id === id)!, order };
    };
    return {
      getReceipt: (key) => db.serviceReceipt.findUnique({ where: { key } }),
      saveReceipt: async (key, fingerprint, result) => {
        await db.serviceReceipt.create({
          data: {
            key,
            fingerprint,
            result: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue,
          },
        });
      },
      findTableById: async (id) => {
        const row = await db.table.findUnique({ where: { id } });
        return row ? mapTable(row) : null;
      },
      findOpenSessionByTableId: async (tableId) => {
        const row = await db.serviceSession.findFirst({
          where: { tableId, status: 'OPEN' },
          include: { table: true },
        });
        return row ? mapSession(row, row.table.code) : null;
      },
      findSessionById: async (id) => {
        const row = await db.serviceSession.findUnique({
          where: { id },
          include: { table: true },
        });
        return row ? mapSession(row, row.table.code) : null;
      },
      updateTableStatus: async (id, status) =>
        mapTable(await db.table.update({ where: { id }, data: { status } })),
      createSession: async (input) => {
        const row = await db.serviceSession.create({
          data: input,
          include: { table: true },
        });
        await db.table.update({
          where: { id: input.tableId },
          data: { status: 'OCCUPIED' },
        });
        return mapSession(row, row.table.code);
      },
      createSessionAccess: async (sessionId) => {
        const row = await db.sessionAccess.create({
          data: { sessionId, token: `st_${randomBytes(24).toString('hex')}` },
        });
        return { id: row.id, sessionId, token: row.token };
      },
      closeSession: async ({ sessionId, closedByStaffId, closeReason }) => {
        const now = new Date();
        const row = await db.serviceSession.update({
          where: { id: sessionId },
          data: {
            status: 'CLOSED',
            closedByStaffId,
            closeReason,
            closedAt: now,
          },
          include: { table: true },
        });
        await db.sessionAccess.updateMany({
          where: { sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        await db.table.update({
          where: { id: row.tableId },
          data: { status: 'EMPTY' },
        });
        return mapSession(row, row.table.code);
      },
      findOrderById,
      findOrderBySessionId: async (sessionId) => {
        const row = await db.order.findUnique({
          where: { sessionId },
          include: orderInclude,
        });
        return row ? mapOrder(row) : null;
      },
      createOrder: async ({ items, ...input }) =>
        checkedOrder(
          await db.order.create({
            data: { ...input, items: { create: items } },
            include: orderInclude,
          }),
        ),
      addOrderItems: async (id, items) =>
        checkedOrder(
          await db.order.update({
            where: { id },
            data: { items: { create: items }, updatedAt: new Date() },
            include: orderInclude,
          }),
        ),
      updateOrderStatus: async (id, status) =>
        mapOrder(
          await db.order.update({
            where: { id },
            data: { status },
            include: orderInclude,
          }),
        ),
      findOrderItemById,
      updateOrderItem: async (id, patch, allowedCurrentStatuses) => {
        const changed = await db.orderItem.updateMany({
          where: {
            id,
            ...(allowedCurrentStatuses?.length
              ? { status: { in: allowedCurrentStatuses } }
              : {}),
          },
          data: patch,
        });
        if (!changed.count)
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Trạng thái món đã thay đổi, vui lòng tải lại.',
          );
        const result = await findOrderItemById(id);
        if (!result)
          throw new ServiceError(
            404,
            'ORDER_ITEM_NOT_FOUND',
            'Không tìm thấy món.',
          );
        if (patch.status !== 'CANCELLED')
          assertOrderTotalVnd(result.order.totalVnd);
        await db.order.update({
          where: { id: result.order.id },
          data: { updatedAt: new Date() },
        });
        return {
          item: result.item,
          order: (await findOrderById(result.order.id))!,
        };
      },
      createAuditLog: async (input) => {
        const row = await db.orderItemAuditLog.create({ data: input });
        return {
          ...row,
          createdAt: row.createdAt.toISOString(),
        } satisfies OrderItemAuditLogDto;
      },
    };
  }

  async runInTransaction<T>(
    fn: (tx: ServiceTransaction) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction((db) => fn(this.handle(db)), {
          isolationLevel: 'Serializable',
        });
      } catch (error) {
        if (
          attempt < 3 &&
          typeof error === 'object' &&
          error &&
          'code' in error &&
          error.code === 'P2034'
        )
          continue;
        throw error;
      }
    }
  }
  async getMenuItemsByIds(ids: string[]) {
    const rows = await this.prisma.menuItem.findMany({
      where: { id: { in: ids } },
    });
    return new Map(
      rows.map((row) => [
        row.id,
        { ...row, available: row.available && row.status === 'CON_MON' },
      ]),
    );
  }
  getReceipt(key: string) {
    return this.prisma.serviceReceipt.findUnique({ where: { key } });
  }
  async findTableByQrCode(qrCode: string) {
    const row = await this.prisma.table.findFirst({
      where: { OR: [{ qrCode }, { code: qrCode }] },
    });
    return row ? mapTable(row) : null;
  }
  findTableById(id: string) {
    return this.handle(this.prisma).findTableById(id);
  }
  async listTables() {
    return (await this.prisma.table.findMany({ orderBy: { code: 'asc' } })).map(
      mapTable,
    );
  }
  findOpenSessionByTableId(id: string) {
    return this.handle(this.prisma).findOpenSessionByTableId(id);
  }
  findSessionById(id: string) {
    return this.handle(this.prisma).findSessionById(id);
  }
  async findSessionAccessByToken(token: string) {
    const row = await this.prisma.sessionAccess.findUnique({
      where: { token },
      include: { session: true },
    });
    return row && !row.revokedAt && row.session.status === 'OPEN'
      ? { id: row.id, sessionId: row.sessionId, token }
      : null;
  }
  findOrderById(id: string) {
    return this.handle(this.prisma).findOrderById(id);
  }
  findOrderBySessionId(id: string) {
    return this.handle(this.prisma).findOrderBySessionId(id);
  }
  async listOpenOrders() {
    return (
      await this.prisma.order.findMany({
        where: { status: { in: ['OPEN', 'PAYMENT_PENDING'] } },
        include: { items: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      })
    ).map(mapOrder);
  }
  findOrderItemById(id: string) {
    return this.handle(this.prisma).findOrderItemById(id);
  }
  async listAuditLogsByOrderItemId(orderItemId: string) {
    return (
      await this.prisma.orderItemAuditLog.findMany({
        where: { orderItemId },
        orderBy: { createdAt: 'asc' },
      })
    ).map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }
}
