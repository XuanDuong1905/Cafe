import { randomBytes, randomUUID } from 'node:crypto';

import type {
  ActorType,
  ItemStatus,
  OrderDto,
  OrderItemAuditAction,
  OrderItemAuditLogDto,
  OrderItemDto,
  OrderStatus,
  ServiceSessionDto,
  SessionCloseReason,
  TableDto,
  TableStatus,
} from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';

import { ServiceError } from './errors.js';

export interface MenuItemRecord {
  id: string;
  code: string;
  name: string;
  priceVnd: number;
  available: boolean;
}

export interface CreateOrderItemRecordInput {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceVnd: number;
  note: string;
}

export interface CreateAuditLogInput {
  orderItemId: string;
  actorType: ActorType;
  actorId: string;
  action: OrderItemAuditAction;
  reason?: string | null;
  previousQuantity?: number | null;
  newQuantity?: number | null;
  previousNote?: string | null;
  newNote?: string | null;
}

export interface SessionAccessRecord {
  id: string;
  sessionId: string;
  token: string;
}

export interface ServiceTransaction {
  getReceipt(
    key: string,
  ): Promise<{ fingerprint: string; result: unknown } | null>;
  saveReceipt(key: string, fingerprint: string, result: unknown): Promise<void>;
  findTableById(tableId: string): Promise<TableDto | null>;
  findOpenSessionByTableId(tableId: string): Promise<ServiceSessionDto | null>;
  findSessionById(sessionId: string): Promise<ServiceSessionDto | null>;
  updateTableStatus(tableId: string, status: TableStatus): Promise<TableDto>;

  createSession(input: {
    tableId: string;
    openedByStaffId: string;
  }): Promise<ServiceSessionDto>;
  createSessionAccess(sessionId: string): Promise<SessionAccessRecord>;
  closeSession(input: {
    sessionId: string;
    closedByStaffId: string;
    closeReason: SessionCloseReason;
  }): Promise<ServiceSessionDto>;

  findOrderById(orderId: string): Promise<OrderDto | null>;
  findOrderBySessionId(sessionId: string): Promise<OrderDto | null>;
  createOrder(input: {
    sessionId: string;
    tableId: string;
    tableCode: string;
    items: CreateOrderItemRecordInput[];
  }): Promise<OrderDto>;
  addOrderItems(
    orderId: string,
    items: CreateOrderItemRecordInput[],
  ): Promise<OrderDto>;
  updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderDto>;

  findOrderItemById(
    itemId: string,
  ): Promise<{ item: OrderItemDto; order: OrderDto } | null>;
  updateOrderItem(
    itemId: string,
    patch: Partial<
      Pick<
        OrderItemDto,
        'quantity' | 'note' | 'status' | 'unavailableReason' | 'paidQuantity'
      >
    >,
    allowedCurrentStatuses?: ItemStatus[],
  ): Promise<{ item: OrderItemDto; order: OrderDto }>;
  createAuditLog(input: CreateAuditLogInput): Promise<OrderItemAuditLogDto>;
}

/**
 * Persistence contract for the `service` module.
 * Aligns with TV3's conceptual EER (`docs/pa03/02-mo-hinh-quan-niem/`) and
 * provides a drop-in seam for TV2's official Prisma migration (`apps/api/prisma/`).
 */
export interface ServiceRepository {
  getReceipt(
    key: string,
  ): Promise<{ fingerprint: string; result: unknown } | null>;
  runInTransaction<T>(fn: (tx: ServiceTransaction) => Promise<T>): Promise<T>;

  getMenuItemsByIds(ids: string[]): Promise<Map<string, MenuItemRecord>>;
  findTableByQrCode(qrCode: string): Promise<TableDto | null>;
  findTableById(tableId: string): Promise<TableDto | null>;
  listTables(): Promise<TableDto[]>;

  findOpenSessionByTableId(tableId: string): Promise<ServiceSessionDto | null>;
  findSessionById(sessionId: string): Promise<ServiceSessionDto | null>;
  findSessionAccessByToken(token: string): Promise<SessionAccessRecord | null>;

  findOrderById(orderId: string): Promise<OrderDto | null>;
  findOrderBySessionId(sessionId: string): Promise<OrderDto | null>;
  listOpenOrders(): Promise<OrderDto[]>;
  findOrderItemById(
    itemId: string,
  ): Promise<{ item: OrderItemDto; order: OrderDto } | null>;
  listAuditLogsByOrderItemId(itemId: string): Promise<OrderItemAuditLogDto[]>;
}

interface InternalOrderRecord {
  id: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

interface InternalState {
  receipts: Map<string, { fingerprint: string; result: unknown }>;
  tables: Map<string, TableDto>;
  sessions: Map<string, ServiceSessionDto>;
  sessionTokens: Map<
    string,
    { id: string; sessionId: string; revokedAt: string | null }
  >;
  orders: Map<string, InternalOrderRecord>;
  orderItems: Map<string, OrderItemDto>;
  auditLogs: Map<string, OrderItemAuditLogDto[]>;
}

const DEFAULT_TABLES: TableDto[] = [
  {
    id: 'tbl-01',
    code: 'B01',
    name: 'Bàn 01',
    qrCode: 'QR-B01',
    operationalStatus: 'ACTIVE',
    status: 'EMPTY',
  },
  {
    id: 'tbl-02',
    code: 'B02',
    name: 'Bàn 02',
    qrCode: 'QR-B02',
    operationalStatus: 'ACTIVE',
    status: 'EMPTY',
  },
  {
    id: 'tbl-03',
    code: 'B03',
    name: 'Bàn 03',
    qrCode: 'QR-B03',
    operationalStatus: 'ACTIVE',
    status: 'EMPTY',
  },
  {
    id: 'tbl-04',
    code: 'B04',
    name: 'Bàn 04',
    qrCode: 'QR-B04',
    operationalStatus: 'ACTIVE',
    status: 'EMPTY',
  },
  {
    id: 'tbl-05',
    code: 'B05',
    name: 'Bàn 05',
    qrCode: 'QR-B05',
    operationalStatus: 'ACTIVE',
    status: 'EMPTY',
  },
];

const FALLBACK_MENU_ITEMS: MenuItemRecord[] = [
  {
    id: 'menu-cf-sua',
    code: 'CF01',
    name: 'Cà phê sữa đá',
    priceVnd: 32000,
    available: true,
  },
  {
    id: 'menu-tra-dao',
    code: 'TR01',
    name: 'Trà đào cam sả',
    priceVnd: 39000,
    available: true,
  },
  {
    id: 'menu-bac-xiu',
    code: 'CF02',
    name: 'Bạc xỉu',
    priceVnd: 35000,
    available: true,
  },
  {
    id: 'menu-matcha',
    code: 'MC01',
    name: 'Matcha latte',
    priceVnd: 45000,
    available: true,
  },
];

export function computeOrderTotals(items: OrderItemDto[]): {
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
} {
  let totalVnd = 0;
  let paidVnd = 0;
  for (const item of items) {
    if (item.status !== 'CANCELLED') {
      totalVnd += item.quantity * item.unitPriceVnd;
    }
    paidVnd += item.paidQuantity * item.unitPriceVnd;
  }
  return {
    totalVnd,
    paidVnd,
    remainingVnd: Math.max(0, totalVnd - paidVnd),
  };
}

function buildOrderDto(
  state: InternalState,
  order: InternalOrderRecord,
): OrderDto {
  const items = Array.from(state.orderItems.values())
    .filter((item) => item.orderId === order.id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .map((item) => structuredClone(item));

  const totals = computeOrderTotals(items);
  return {
    id: order.id,
    sessionId: order.sessionId,
    tableId: order.tableId,
    tableCode: order.tableCode,
    status: order.status,
    items,
    ...totals,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export interface InMemoryServiceRepositoryOptions {
  prisma?: PrismaClient;
  initialTables?: TableDto[];
  initialMenuItems?: MenuItemRecord[];
  /** Test hook to simulate PostgreSQL commit failure (TC-19). */
  shouldFailNextTransaction?: () => boolean;
}

export class InMemoryServiceRepository implements ServiceRepository {
  private state: InternalState;
  private readonly prisma?: PrismaClient;
  private readonly fallbackMenu: Map<string, MenuItemRecord>;
  private readonly shouldFailNextTransaction?: () => boolean;

  constructor(options: InMemoryServiceRepositoryOptions = {}) {
    this.prisma = options.prisma;
    this.shouldFailNextTransaction = options.shouldFailNextTransaction;
    this.fallbackMenu = new Map(
      (options.initialMenuItems ?? FALLBACK_MENU_ITEMS).map((m) => [
        m.id,
        structuredClone(m),
      ]),
    );

    const tables = options.initialTables ?? DEFAULT_TABLES;
    this.state = {
      receipts: new Map(),
      tables: new Map(tables.map((t) => [t.id, structuredClone(t)])),
      sessions: new Map(),
      sessionTokens: new Map(),
      orders: new Map(),
      orderItems: new Map(),
      auditLogs: new Map(),
    };
  }

  /** Helper for tests to mutate fallback menu availability or price (TC-03, TC-04). */
  public upsertFallbackMenuItem(item: MenuItemRecord): void {
    this.fallbackMenu.set(item.id, structuredClone(item));
  }

  /** Helper for tests to simulate billing locking an order (`PAYMENT_PENDING`, TC-09). */
  public setOrderStatusForTest(orderId: string, status: OrderStatus): void {
    const order = this.state.orders.get(orderId);
    if (order) {
      order.status = status;
      order.updatedAt = new Date().toISOString();
    }
  }

  public async runInTransaction<T>(
    fn: (tx: ServiceTransaction) => Promise<T>,
  ): Promise<T> {
    const draft: InternalState = structuredClone(this.state);
    const tx = this.createTransactionHandle(draft);
    const result = await fn(tx);

    if (this.shouldFailNextTransaction?.()) {
      throw new Error('Simulated PostgreSQL transaction commit failure');
    }

    this.state = draft;
    return result;
  }

  private createTransactionHandle(target: InternalState): ServiceTransaction {
    return {
      getReceipt: async (key) =>
        structuredClone(target.receipts.get(key) ?? null),
      saveReceipt: async (key, fingerprint, result) => {
        target.receipts.set(key, {
          fingerprint,
          result: structuredClone(result),
        });
      },
      findTableById: async (tableId) => {
        const table = target.tables.get(tableId);
        return table ? structuredClone(table) : null;
      },

      findOpenSessionByTableId: async (tableId) => {
        for (const session of target.sessions.values()) {
          if (session.tableId === tableId && session.status === 'OPEN') {
            return structuredClone(session);
          }
        }
        return null;
      },

      findSessionById: async (sessionId) => {
        const session = target.sessions.get(sessionId);
        return session ? structuredClone(session) : null;
      },

      updateTableStatus: async (tableId, status) => {
        const table = target.tables.get(tableId);
        if (!table) {
          throw new ServiceError(404, 'INVALID_QR', 'Không tìm thấy bàn.');
        }
        table.status = status;
        return structuredClone(table);
      },

      createSession: async (input) => {
        const table = target.tables.get(input.tableId);
        if (!table) {
          throw new ServiceError(404, 'INVALID_QR', 'Không tìm thấy bàn.');
        }

        for (const existing of target.sessions.values()) {
          if (
            existing.tableId === input.tableId &&
            existing.status === 'OPEN'
          ) {
            throw new ServiceError(
              409,
              'CONCURRENT_MODIFICATION',
              'Bàn đã có lượt phục vụ đang mở.',
            );
          }
        }

        const now = new Date().toISOString();
        const session: ServiceSessionDto = {
          id: `SES-${randomUUID().slice(0, 8).toUpperCase()}`,
          tableId: input.tableId,
          tableCode: table.code,
          status: 'OPEN',
          openedByStaffId: input.openedByStaffId,
          openedAt: now,
          closedByStaffId: null,
          closedAt: null,
          closeReason: null,
        };
        target.sessions.set(session.id, session);
        table.status = 'OCCUPIED';
        return structuredClone(session);
      },

      createSessionAccess: async (sessionId) => {
        const id = `ACC-${randomUUID().slice(0, 8).toUpperCase()}`;
        const token = `st_${randomBytes(24).toString('hex')}`;
        target.sessionTokens.set(token, { id, sessionId, revokedAt: null });
        return { id, sessionId, token };
      },

      closeSession: async (input) => {
        const session = target.sessions.get(input.sessionId);
        if (!session) {
          throw new ServiceError(
            404,
            'SESSION_NOT_FOUND',
            'Không tìm thấy lượt phục vụ.',
          );
        }
        const now = new Date().toISOString();
        session.status = 'CLOSED';
        session.closedByStaffId = input.closedByStaffId;
        session.closedAt = now;
        session.closeReason = input.closeReason;

        const table = target.tables.get(session.tableId);
        if (table) {
          table.status = 'EMPTY';
        }

        for (const entry of target.sessionTokens.values()) {
          if (entry.sessionId === session.id && !entry.revokedAt) {
            entry.revokedAt = now;
          }
        }

        return structuredClone(session);
      },

      findOrderById: async (orderId) => {
        const order = target.orders.get(orderId);
        return order ? buildOrderDto(target, order) : null;
      },

      findOrderBySessionId: async (sessionId) => {
        for (const order of target.orders.values()) {
          if (order.sessionId === sessionId) {
            return buildOrderDto(target, order);
          }
        }
        return null;
      },

      createOrder: async (input) => {
        const now = new Date().toISOString();
        const order: InternalOrderRecord = {
          id: `ORD-${randomUUID().slice(0, 8).toUpperCase()}`,
          sessionId: input.sessionId,
          tableId: input.tableId,
          tableCode: input.tableCode,
          status: 'OPEN',
          createdAt: now,
          updatedAt: now,
        };
        target.orders.set(order.id, order);

        for (const itemInput of input.items) {
          const item: OrderItemDto = {
            id: `ITM-${randomUUID().slice(0, 8).toUpperCase()}`,
            orderId: order.id,
            menuItemId: itemInput.menuItemId,
            name: itemInput.name,
            quantity: itemInput.quantity,
            paidQuantity: 0,
            unitPriceVnd: itemInput.unitPriceVnd,
            note: itemInput.note,
            status: 'CONFIRMED',
            unavailableReason: null,
            createdAt: now,
            updatedAt: now,
          };
          target.orderItems.set(item.id, item);
        }

        return buildOrderDto(target, order);
      },

      addOrderItems: async (orderId, items) => {
        const order = target.orders.get(orderId);
        if (!order) {
          throw new ServiceError(
            404,
            'ORDER_NOT_FOUND',
            'Không tìm thấy đơn hàng.',
          );
        }
        const now = new Date().toISOString();
        order.updatedAt = now;

        for (const itemInput of items) {
          const item: OrderItemDto = {
            id: `ITM-${randomUUID().slice(0, 8).toUpperCase()}`,
            orderId: order.id,
            menuItemId: itemInput.menuItemId,
            name: itemInput.name,
            quantity: itemInput.quantity,
            paidQuantity: 0,
            unitPriceVnd: itemInput.unitPriceVnd,
            note: itemInput.note,
            status: 'CONFIRMED',
            unavailableReason: null,
            createdAt: now,
            updatedAt: now,
          };
          target.orderItems.set(item.id, item);
        }

        return buildOrderDto(target, order);
      },

      updateOrderStatus: async (orderId, status) => {
        const order = target.orders.get(orderId);
        if (!order) {
          throw new ServiceError(
            404,
            'ORDER_NOT_FOUND',
            'Không tìm thấy đơn hàng.',
          );
        }
        order.status = status;
        order.updatedAt = new Date().toISOString();
        return buildOrderDto(target, order);
      },

      findOrderItemById: async (itemId) => {
        const item = target.orderItems.get(itemId);
        if (!item) {
          return null;
        }
        const order = target.orders.get(item.orderId);
        if (!order) {
          return null;
        }
        return {
          item: structuredClone(item),
          order: buildOrderDto(target, order),
        };
      },

      updateOrderItem: async (itemId, patch, allowedCurrentStatuses) => {
        const item = target.orderItems.get(itemId);
        if (!item) {
          throw new ServiceError(
            404,
            'ORDER_ITEM_NOT_FOUND',
            'Không tìm thấy dòng món.',
          );
        }
        if (
          allowedCurrentStatuses &&
          allowedCurrentStatuses.length > 0 &&
          !allowedCurrentStatuses.includes(item.status)
        ) {
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            `Không thể chuyển trạng thái dòng món từ ${item.status}.`,
            { currentStatus: item.status, allowedCurrentStatuses },
          );
        }
        const now = new Date().toISOString();
        Object.assign(item, patch, { updatedAt: now });
        const order = target.orders.get(item.orderId);
        if (!order) {
          throw new ServiceError(
            404,
            'ORDER_NOT_FOUND',
            'Không tìm thấy đơn hàng.',
          );
        }
        order.updatedAt = now;
        return {
          item: structuredClone(item),
          order: buildOrderDto(target, order),
        };
      },

      createAuditLog: async (input) => {
        const log: OrderItemAuditLogDto = {
          id: `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
          orderItemId: input.orderItemId,
          actorType: input.actorType,
          actorId: input.actorId,
          action: input.action,
          reason: input.reason ?? null,
          previousQuantity: input.previousQuantity ?? null,
          newQuantity: input.newQuantity ?? null,
          previousNote: input.previousNote ?? null,
          newNote: input.newNote ?? null,
          createdAt: new Date().toISOString(),
        };
        const existing = target.auditLogs.get(input.orderItemId) ?? [];
        existing.push(log);
        target.auditLogs.set(input.orderItemId, existing);
        return structuredClone(log);
      },
    };
  }

  public async getMenuItemsByIds(
    ids: string[],
  ): Promise<Map<string, MenuItemRecord>> {
    const uniqueIds = Array.from(new Set(ids));
    const found = new Map<string, MenuItemRecord>();
    if (uniqueIds.length === 0) {
      return found;
    }

    if (this.prisma) {
      try {
        const rows = await this.prisma.menuItem.findMany({
          where: { id: { in: uniqueIds } },
          select: {
            id: true,
            code: true,
            name: true,
            priceVnd: true,
            available: true,
          },
        });
        for (const row of rows) {
          found.set(row.id, row);
        }
      } catch {
        // Fall back to local menu items when PostgreSQL is unavailable.
      }
    }

    for (const id of uniqueIds) {
      if (!found.has(id)) {
        const fallback = this.fallbackMenu.get(id);
        if (fallback) {
          found.set(id, structuredClone(fallback));
        }
      }
    }

    return found;
  }

  public async getReceipt(key: string) {
    return structuredClone(this.state.receipts.get(key) ?? null);
  }

  public async findTableByQrCode(qrCode: string): Promise<TableDto | null> {
    for (const table of this.state.tables.values()) {
      if (table.qrCode === qrCode || table.code === qrCode) {
        return structuredClone(table);
      }
    }
    return null;
  }

  public async findTableById(tableId: string): Promise<TableDto | null> {
    const table = this.state.tables.get(tableId);
    return table ? structuredClone(table) : null;
  }

  public async listTables(): Promise<TableDto[]> {
    return Array.from(this.state.tables.values()).map((t) =>
      structuredClone(t),
    );
  }

  public async findOpenSessionByTableId(
    tableId: string,
  ): Promise<ServiceSessionDto | null> {
    for (const session of this.state.sessions.values()) {
      if (session.tableId === tableId && session.status === 'OPEN') {
        return structuredClone(session);
      }
    }
    return null;
  }

  public async findSessionById(
    sessionId: string,
  ): Promise<ServiceSessionDto | null> {
    const session = this.state.sessions.get(sessionId);
    return session ? structuredClone(session) : null;
  }

  public async findSessionAccessByToken(
    token: string,
  ): Promise<SessionAccessRecord | null> {
    const entry = this.state.sessionTokens.get(token);
    if (!entry || entry.revokedAt) {
      return null;
    }
    const session = this.state.sessions.get(entry.sessionId);
    if (!session || session.status !== 'OPEN') {
      return null;
    }
    return { id: entry.id, sessionId: entry.sessionId, token };
  }

  public async findOrderById(orderId: string): Promise<OrderDto | null> {
    const order = this.state.orders.get(orderId);
    return order ? buildOrderDto(this.state, order) : null;
  }

  public async findOrderBySessionId(
    sessionId: string,
  ): Promise<OrderDto | null> {
    for (const order of this.state.orders.values()) {
      if (order.sessionId === sessionId) {
        return buildOrderDto(this.state, order);
      }
    }
    return null;
  }

  public async listOpenOrders(): Promise<OrderDto[]> {
    return Array.from(this.state.orders.values())
      .filter(
        (order) =>
          order.status === 'OPEN' || order.status === 'PAYMENT_PENDING',
      )
      .map((order) => buildOrderDto(this.state, order))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }

  public async findOrderItemById(
    itemId: string,
  ): Promise<{ item: OrderItemDto; order: OrderDto } | null> {
    const item = this.state.orderItems.get(itemId);
    if (!item) {
      return null;
    }
    const order = this.state.orders.get(item.orderId);
    if (!order) {
      return null;
    }
    return {
      item: structuredClone(item),
      order: buildOrderDto(this.state, order),
    };
  }

  public async listAuditLogsByOrderItemId(
    itemId: string,
  ): Promise<OrderItemAuditLogDto[]> {
    return structuredClone(this.state.auditLogs.get(itemId) ?? []);
  }
}
