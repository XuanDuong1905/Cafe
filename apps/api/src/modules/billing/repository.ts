import { computeOrderTotals } from '../../shared/order-totals.js';
export { computeOrderTotals } from '../../shared/order-totals.js';
import { buildReceipt } from './receipt.js';
import { randomUUID } from 'node:crypto';

import type {
  CancelledInvoiceDto,
  InvoiceAllocationDto,
  InvoiceDto,
  OrderDto,
  OrderItemDto,
  OrderStatus,
  PendingInvoiceDto,
  PaymentMethod,
  ServiceSessionDto,
  SessionCloseReason,
  TableDto,
  TableStatus,
} from '@cafe/contracts';

export interface BillingOrderContext {
  order: OrderDto;
  session: ServiceSessionDto;
  table: TableDto;
}

export interface CreateInvoiceRecordInput {
  id?: string;
  createdAt?: string;
  tableName: string;
  cashierName: string;
  requestFingerprint?: string;
  orderId: string;
  idempotencyKey?: string;
  paymentMethod: PaymentMethod;
  totalVnd: number;
  collectedByStaffId: string;
  paidAt: string;
  closedSession: boolean;
  allocations: Array<{
    id?: string;
    orderItemId: string;
    itemName: string;
    quantity: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
  }>;
}

export type CheckoutRecord =
  | PendingInvoiceDto
  | CancelledInvoiceDto
  | (Omit<PendingInvoiceDto, 'status'> & { status: 'PAID' });

export interface CheckoutReceipt {
  fingerprint: string;
  result: unknown;
}

export interface BillingTransaction {
  findCheckout(id: string): Promise<CheckoutRecord | null>;
  listCheckouts(orderId: string): Promise<CheckoutRecord[]>;
  listPaidInvoices(orderId: string): Promise<InvoiceDto[]>;
  createCheckout(invoice: PendingInvoiceDto): Promise<void>;
  updateCheckout(invoice: CheckoutRecord): Promise<void>;
  getCheckoutReceipt(key: string): Promise<CheckoutReceipt | null>;
  saveCheckoutReceipt(key: string, receipt: CheckoutReceipt): Promise<void>;
  findInvoiceByIdempotencyKey(
    key: string,
  ): Promise<(InvoiceDto & { requestFingerprint: string | null }) | null>;
  getOrderContextForUpdate(
    orderId: string,
  ): Promise<BillingOrderContext | null>;
  createInvoiceWithAllocations(
    input: CreateInvoiceRecordInput,
  ): Promise<InvoiceDto>;
  incrementItemPaidQuantities(
    updates: Array<{ orderItemId: string; addQuantity: number }>,
  ): Promise<void>;
  markOrderStatus(
    orderId: string,
    status: OrderStatus,
    paidAt?: string | null,
  ): Promise<OrderDto>;
  closeSessionAndRevokeAccess(input: {
    sessionId: string;
    closedByStaffId: string;
    closeReason: SessionCloseReason;
    closedAt: string;
  }): Promise<ServiceSessionDto>;
  updateTableStatus(tableId: string, status: TableStatus): Promise<TableDto>;
  reloadOrderContext(orderId: string): Promise<BillingOrderContext>;
}

export interface BillingRepository {
  runInTransaction<T>(fn: (tx: BillingTransaction) => Promise<T>): Promise<T>;
  findOrderById(orderId: string): Promise<OrderDto | null>;
  listInvoicesByOrderId(orderId: string): Promise<InvoiceDto[]>;
}

interface InMemoryBillingState {
  tables: Map<string, TableDto>;
  sessions: Map<string, ServiceSessionDto>;
  revokedSessionIds: Set<string>;
  orders: Map<string, OrderDto>;
  invoices: Map<string, InvoiceDto>;
  invoiceIdByIdempotencyKey: Map<string, string>;
  requestFingerprintByIdempotencyKey: Map<string, string>;
  checkouts: Map<string, CheckoutRecord>;
  checkoutReceipts: Map<string, CheckoutReceipt>;
}

export interface InMemoryBillingSeed {
  tables?: TableDto[];
  sessions?: ServiceSessionDto[];
  orders?: OrderDto[];
  invoices?: Array<
    InvoiceDto & { idempotencyKey?: string; requestFingerprint?: string }
  >;
}

function cloneState(state: InMemoryBillingState): InMemoryBillingState {
  return {
    tables: new Map(
      Array.from(state.tables.entries()).map(([k, v]) => [
        k,
        structuredClone(v),
      ]),
    ),
    sessions: new Map(
      Array.from(state.sessions.entries()).map(([k, v]) => [
        k,
        structuredClone(v),
      ]),
    ),
    revokedSessionIds: new Set(state.revokedSessionIds),
    orders: new Map(
      Array.from(state.orders.entries()).map(([k, v]) => [
        k,
        structuredClone(v),
      ]),
    ),
    invoices: new Map(
      Array.from(state.invoices.entries()).map(([k, v]) => [
        k,
        structuredClone(v),
      ]),
    ),
    invoiceIdByIdempotencyKey: new Map(state.invoiceIdByIdempotencyKey),
    requestFingerprintByIdempotencyKey: new Map(
      state.requestFingerprintByIdempotencyKey,
    ),
    checkouts: structuredClone(state.checkouts),
    checkoutReceipts: structuredClone(state.checkoutReceipts),
  };
}

export class InMemoryBillingRepository implements BillingRepository {
  private state: InMemoryBillingState;
  private txChain: Promise<void> = Promise.resolve();

  constructor(seed: InMemoryBillingSeed = {}) {
    this.state = {
      tables: new Map(
        (seed.tables ?? []).map((t) => [t.id, structuredClone(t)]),
      ),
      sessions: new Map(
        (seed.sessions ?? []).map((s) => [s.id, structuredClone(s)]),
      ),
      revokedSessionIds: new Set<string>(),
      orders: new Map(
        (seed.orders ?? []).map((o) => [o.id, structuredClone(o)]),
      ),
      invoices: new Map(),
      invoiceIdByIdempotencyKey: new Map(),
      requestFingerprintByIdempotencyKey: new Map(),
      checkouts: new Map(),
      checkoutReceipts: new Map(),
    };

    for (const inv of seed.invoices ?? []) {
      const { idempotencyKey, requestFingerprint, ...dto } = inv;
      this.state.invoices.set(dto.id, structuredClone(dto));
      if (idempotencyKey) {
        this.state.invoiceIdByIdempotencyKey.set(idempotencyKey, dto.id);
        if (requestFingerprint)
          this.state.requestFingerprintByIdempotencyKey.set(
            idempotencyKey,
            requestFingerprint,
          );
      }
    }
  }

  public isSessionAccessRevoked(sessionId: string): boolean {
    return this.state.revokedSessionIds.has(sessionId);
  }

  public async runInTransaction<T>(
    fn: (tx: BillingTransaction) => Promise<T>,
  ): Promise<T> {
    let release!: () => void;
    const prev = this.txChain;
    this.txChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;

    const draft = cloneState(this.state);
    const tx: BillingTransaction = {
      findCheckout: async (id) =>
        structuredClone(draft.checkouts.get(id) ?? null),
      listCheckouts: async (orderId) =>
        structuredClone(
          [...draft.checkouts.values()].filter(
            (invoice) => invoice.orderId === orderId,
          ),
        ),
      listPaidInvoices: async (orderId) =>
        structuredClone(
          [...draft.invoices.values()].filter(
            (invoice) => invoice.orderId === orderId,
          ),
        ),
      createCheckout: async (invoice) => {
        draft.checkouts.set(invoice.id, structuredClone(invoice));
      },
      updateCheckout: async (invoice) => {
        draft.checkouts.set(invoice.id, structuredClone(invoice));
      },
      getCheckoutReceipt: async (key) =>
        structuredClone(draft.checkoutReceipts.get(key) ?? null),
      saveCheckoutReceipt: async (key, receipt) => {
        draft.checkoutReceipts.set(key, structuredClone(receipt));
      },
      findInvoiceByIdempotencyKey: async (key) => {
        const id = draft.invoiceIdByIdempotencyKey.get(key);
        if (!id) return null;
        const found = draft.invoices.get(id);
        return found
          ? {
              ...structuredClone(found),
              requestFingerprint:
                draft.requestFingerprintByIdempotencyKey.get(key) ?? null,
            }
          : null;
      },

      getOrderContextForUpdate: async (orderId) => {
        const order = draft.orders.get(orderId);
        if (!order) return null;
        const session = draft.sessions.get(order.sessionId);
        const table = draft.tables.get(order.tableId);
        if (!session || !table) return null;
        return {
          order: structuredClone(order),
          session: structuredClone(session),
          table: structuredClone(table),
        };
      },

      createInvoiceWithAllocations: async (input) => {
        const invoiceId = input.id ?? `inv-${randomUUID()}`;
        const allocations: InvoiceAllocationDto[] = input.allocations.map(
          (alloc) => ({
            id: alloc.id ?? `alloc-${randomUUID()}`,
            invoiceId,
            orderItemId: alloc.orderItemId,
            itemName: alloc.itemName,
            quantity: alloc.quantity,
            unitPriceVnd: alloc.unitPriceVnd,
            lineTotalVnd: alloc.lineTotalVnd,
          }),
        );

        const invoice: InvoiceDto = {
          status: 'PAID',
          id: invoiceId,
          orderId: input.orderId,
          paymentMethod: input.paymentMethod,
          totalVnd: input.totalVnd,
          collectedByStaffId: input.collectedByStaffId,
          paidAt: input.paidAt,
          createdAt: input.createdAt ?? input.paidAt,
          allocations,
        };

        invoice.receipt = buildReceipt(
          invoice,
          input.tableName,
          input.cashierName,
          input.closedSession,
        );
        draft.invoices.set(invoiceId, invoice);
        if (input.idempotencyKey) {
          draft.invoiceIdByIdempotencyKey.set(input.idempotencyKey, invoiceId);
          if (input.requestFingerprint)
            draft.requestFingerprintByIdempotencyKey.set(
              input.idempotencyKey,
              input.requestFingerprint,
            );
        }

        return structuredClone(invoice);
      },

      incrementItemPaidQuantities: async (updates) => {
        const byItemId = new Map(
          updates.map((u) => [u.orderItemId, u.addQuantity]),
        );
        for (const order of draft.orders.values()) {
          let changed = false;
          for (const item of order.items) {
            const delta = byItemId.get(item.id);
            if (delta !== undefined) {
              item.paidQuantity += delta;
              item.updatedAt = new Date().toISOString();
              changed = true;
            }
          }
          if (changed) {
            const totals = computeOrderTotals(order.items, order.status);
            order.totalVnd = totals.totalVnd;
            order.paidVnd = totals.paidVnd;
            order.remainingVnd = totals.remainingVnd;
            order.updatedAt = new Date().toISOString();
          }
        }
      },

      markOrderStatus: async (orderId, status) => {
        const order = draft.orders.get(orderId);
        if (!order) {
          throw new Error(`Order ${orderId} not found in draft transaction`);
        }
        order.status = status;
        order.updatedAt = new Date().toISOString();
        return structuredClone(order);
      },

      closeSessionAndRevokeAccess: async (input) => {
        const session = draft.sessions.get(input.sessionId);
        if (!session) {
          throw new Error(
            `Session ${input.sessionId} not found in draft transaction`,
          );
        }
        session.status = 'CLOSED';
        session.closedByStaffId = input.closedByStaffId;
        session.closedAt = input.closedAt;
        session.closeReason = input.closeReason;
        draft.revokedSessionIds.add(session.id);
        return structuredClone(session);
      },

      updateTableStatus: async (tableId, status) => {
        const table = draft.tables.get(tableId);
        if (!table) {
          throw new Error(`Table ${tableId} not found in draft transaction`);
        }
        table.status = status;
        return structuredClone(table);
      },

      reloadOrderContext: async (orderId) => {
        const order = draft.orders.get(orderId);
        if (!order) {
          throw new Error(`Order ${orderId} not found`);
        }
        const session = draft.sessions.get(order.sessionId);
        const table = draft.tables.get(order.tableId);
        if (!session || !table) {
          throw new Error(`Incomplete context for order ${orderId}`);
        }
        return {
          order: structuredClone(order),
          session: structuredClone(session),
          table: structuredClone(table),
        };
      },
    };

    try {
      const result = await fn(tx);
      this.state = draft;
      return result;
    } finally {
      release();
    }
  }

  public async findOrderById(orderId: string): Promise<OrderDto | null> {
    const order = this.state.orders.get(orderId);
    return order ? structuredClone(order) : null;
  }

  public async listInvoicesByOrderId(orderId: string): Promise<InvoiceDto[]> {
    return Array.from(this.state.invoices.values())
      .filter((inv) => inv.orderId === orderId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((inv) => structuredClone(inv));
  }
}
