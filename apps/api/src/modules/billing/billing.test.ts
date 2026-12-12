import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';

import type {
  ApiError,
  CreateInvoiceResponse,
  OrderDto,
  OrderInvoicesResponse,
  OrderItemDto,
  ServiceSessionDto,
  TableDto,
} from '@cafe/contracts';
import express, { type ErrorRequestHandler } from 'express';

import type { StaffUserContext } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';
import type { ServiceEventPublisher } from '../service/events.js';

import { computeOrderTotals, InMemoryBillingRepository } from './repository.js';
import { createBillingRouter } from './router.js';
import { BillingService } from './service.js';

interface RecordedEvent {
  type: 'order:updated' | 'session:closed';
  payload: unknown;
}

function makeOrderItem(
  overrides: Partial<OrderItemDto> & { id: string },
): OrderItemDto {
  const now = '2026-12-10T05:00:00.000Z';
  return {
    orderId: 'ord-1',
    menuItemId: 'menu-coffee',
    name: 'Cà phê sữa',
    quantity: 2,
    paidQuantity: 0,
    unitPriceVnd: 30000,
    note: '',
    status: 'SERVED',
    unavailableReason: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createBillingFixture(items: OrderItemDto[]) {
  const now = '2026-12-10T05:00:00.000Z';
  const table: TableDto = {
    id: 'tbl-1',
    code: 'B01',
    name: 'Bàn 01',
    qrCode: 'QR-B01',
    operationalStatus: 'ACTIVE',
    status: 'OCCUPIED',
  };
  const session: ServiceSessionDto = {
    id: 'sess-1',
    tableId: table.id,
    tableCode: table.code,
    status: 'OPEN',
    openedByStaffId: 'staff-server-1',
    openedAt: now,
    closedByStaffId: null,
    closedAt: null,
    closeReason: null,
  };
  const totals = computeOrderTotals(items);
  const order: OrderDto = {
    id: 'ord-1',
    sessionId: session.id,
    tableId: table.id,
    tableCode: table.code,
    status: 'OPEN',
    items,
    totalVnd: totals.totalVnd,
    paidVnd: totals.paidVnd,
    remainingVnd: totals.remainingVnd,
    createdAt: now,
    updatedAt: now,
  };

  const events: RecordedEvent[] = [];
  const publisher: ServiceEventPublisher = {
    emitOrderPending: () => undefined,
    emitOrderConfirmed: () => undefined,
    emitOrderUpdated: (payload) =>
      events.push({ type: 'order:updated', payload }),
    emitItemUpdated: () => undefined,
    emitSessionClosed: (payload) =>
      events.push({ type: 'session:closed', payload }),
  };

  const repository = new InMemoryBillingRepository({
    tables: [table],
    sessions: [session],
    orders: [order],
  });

  let currentTime = Date.parse('2026-12-10T05:30:00.000Z');
  const service = new BillingService({
    repository,
    publisher,
    now: () => currentTime,
  });

  const serverStaff: StaffUserContext = {
    id: 'staff-server-1',
    role: 'SERVER',
  };

  return {
    repository,
    service,
    events,
    serverStaff,
    advanceTimeMs: (ms: number) => {
      currentTime += ms;
    },
  };
}

describe('BillingService & Router (TV2)', () => {
  process.env.ALLOW_DEV_STAFF_HEADERS = 'true';
  it('rejects a partial invoice key reused without allocations after the order is fully paid', async () => {
    const { service, serverStaff, repository } = createBillingFixture([
      makeOrderItem({ id: 'item-coffee' }),
    ]);
    const body = {
      orderId: 'ord-1',
      paymentMethod: 'CASH' as const,
      allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
    };
    const first = await service.createInvoice(body, serverStaff, 'first');
    await service.createInvoice(body, serverStaff, 'final');
    await assert.rejects(
      () =>
        service.createInvoice(
          { orderId: 'ord-1', paymentMethod: 'CASH' },
          serverStaff,
          'first',
        ),
      (error) =>
        error instanceof ServiceError && error.code === 'IDEMPOTENCY_CONFLICT',
    );
    const replay = await service.createInvoice(body, serverStaff, 'first');
    assert.equal(replay.invoice.id, first.invoice.id);
    assert.equal('requestFingerprint' in replay.invoice, false);
    assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 2);
  });

  it('matches normalized explicit allocations regardless of list order and replays implicit full payment', async () => {
    const { service, serverStaff } = createBillingFixture([
      makeOrderItem({ id: 'item-a', quantity: 1 }),
      makeOrderItem({ id: 'item-b', quantity: 1 }),
    ]);
    const allocations = [
      { orderItemId: 'item-a', quantity: 1 },
      { orderItemId: 'item-b', quantity: 1 },
    ];
    const body = {
      orderId: 'ord-1',
      paymentMethod: 'CASH' as const,
      allocations,
    };
    const first = await service.createInvoice(body, serverStaff, 'explicit');
    const replay = await service.createInvoice(
      { ...body, allocations: [...allocations].reverse() },
      serverStaff,
      'explicit',
    );
    assert.equal(replay.invoice.id, first.invoice.id);
    const fixture = createBillingFixture([makeOrderItem({ id: 'item-c' })]);
    const implicit = await fixture.service.createInvoice(
      { orderId: 'ord-1', paymentMethod: 'CASH' },
      fixture.serverStaff,
      'implicit',
    );
    const repeated = await fixture.service.createInvoice(
      { orderId: 'ord-1', paymentMethod: 'CASH' },
      fixture.serverStaff,
      'implicit',
    );
    assert.equal(implicit.invoice.id, repeated.invoice.id);
  });

  it('rejects ambiguous retries of legacy invoices without creating another charge', async () => {
    const { service, serverStaff } = createBillingFixture([
      makeOrderItem({ id: 'item-coffee' }),
    ]);
    const paid = await service.createInvoice(
      { orderId: 'ord-1', paymentMethod: 'CASH' },
      serverStaff,
      'old-key',
    );
    const repository = new InMemoryBillingRepository({
      orders: [paid.order],
      sessions: [paid.session],
      tables: [paid.table],
      invoices: [{ ...paid.invoice, idempotencyKey: 'old-key' }],
    });
    const upgraded = new BillingService({ repository });
    await assert.rejects(
      () =>
        upgraded.createInvoice(
          { orderId: 'ord-1', paymentMethod: 'CASH' },
          serverStaff,
          'old-key',
        ),
      (error) =>
        error instanceof ServiceError && error.code === 'IDEMPOTENCY_CONFLICT',
    );
    assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 1);
  });

  it('TC-18: splits 1 cup out of a 2-cup SERVED line while keeping session OPEN, then closes on final payment', async () => {
    const { repository, service, events, serverStaff } = createBillingFixture([
      makeOrderItem({
        id: 'item-coffee',
        name: 'Cà phê sữa',
        quantity: 2,
        unitPriceVnd: 30000,
        status: 'SERVED',
      }),
      makeOrderItem({
        id: 'item-tea',
        menuItemId: 'menu-tea',
        name: 'Trà đào',
        quantity: 1,
        unitPriceVnd: 35000,
        status: 'SERVED',
      }),
    ]);

    const first = await service.createInvoice(
      {
        orderId: 'ord-1',
        paymentMethod: 'CASH',
        allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
      },
      serverStaff,
      'pay-split-1',
    );

    assert.equal(first.invoice.totalVnd, 30000);
    assert.equal(first.closedSession, false);
    assert.equal(first.session.status, 'OPEN');
    assert.equal(first.order.status, 'OPEN');
    assert.equal(first.order.paidVnd, 30000);
    assert.equal(first.order.remainingVnd, 65000);
    assert.equal(first.table.status, 'OCCUPIED');
    assert.equal(repository.isSessionAccessRevoked('sess-1'), false);
    assert.equal(events.filter((e) => e.type === 'session:closed').length, 0);

    await assert.rejects(
      () =>
        service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'CASH',
            allocations: [{ orderItemId: 'item-coffee', quantity: 2 }],
          },
          serverStaff,
          'pay-over-alloc',
        ),
      (err: unknown) =>
        err instanceof ServiceError && err.code === 'VALIDATION_ERROR',
    );

    const final = await service.createInvoice(
      {
        orderId: 'ord-1',
        paymentMethod: 'BANK_TRANSFER',
      },
      serverStaff,
      'pay-final-2',
    );

    assert.equal(final.invoice.totalVnd, 65000);
    assert.equal(final.closedSession, true);
    assert.equal(final.order.status, 'PAID');
    assert.equal(final.order.paidVnd, 95000);
    assert.equal(final.order.remainingVnd, 0);
    assert.equal(final.session.status, 'CLOSED');
    assert.equal(final.session.closeReason, 'PAID_IN_FULL');
    assert.equal(final.table.status, 'EMPTY');
    assert.equal(repository.isSessionAccessRevoked('sess-1'), true);
    assert.equal(events.filter((e) => e.type === 'session:closed').length, 1);

    const list = await service.listOrderInvoices('ord-1');
    assert.equal(list.invoices.length, 2);
    assert.equal(list.paidVnd, 95000);
    assert.equal(list.remainingVnd, 0);
  });

  it('TC-10 / TC-17: replays identical Idempotency-Key without double-charging and rejects mismatched payload', async () => {
    const { service, events, serverStaff } = createBillingFixture([
      makeOrderItem({
        id: 'item-coffee',
        quantity: 2,
        unitPriceVnd: 30000,
        status: 'SERVED',
      }),
    ]);

    const first = await service.createInvoice(
      {
        orderId: 'ord-1',
        paymentMethod: 'CASH',
        allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
      },
      serverStaff,
      'idem-same-key',
    );

    const replay = await service.createInvoice(
      {
        orderId: 'ord-1',
        paymentMethod: 'CASH',
        allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
      },
      serverStaff,
      'idem-same-key',
    );

    assert.equal(replay.invoice.id, first.invoice.id);
    assert.equal(replay.order.paidVnd, 30000);
    assert.equal(replay.order.remainingVnd, 30000);
    assert.equal(events.length, 1);

    await assert.rejects(
      () =>
        service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'BANK_TRANSFER',
            allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
          },
          serverStaff,
          'idem-same-key',
        ),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 409 &&
        err.code === 'IDEMPOTENCY_CONFLICT',
    );

    await assert.rejects(
      () =>
        service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'CASH',
          },
          serverStaff,
          'idem-same-key',
        ),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 409 &&
        err.code === 'IDEMPOTENCY_CONFLICT',
    );

    const [concurrentA, concurrentB] = await Promise.all([
      service.createInvoice(
        { orderId: 'ord-1', paymentMethod: 'CASH' },
        serverStaff,
        'idem-full-concurrent',
      ),
      service.createInvoice(
        { orderId: 'ord-1', paymentMethod: 'CASH' },
        serverStaff,
        'idem-full-concurrent',
      ),
    ]);
    assert.equal(concurrentA.invoice.id, concurrentB.invoice.id);
    assert.equal(concurrentA.closedSession, true);
    assert.equal(concurrentB.closedSession, true);
  });

  it('blocks billing for unserved items (CONFIRMED/PREPARING/READY) and unresolved UNAVAILABLE items', async () => {
    const { service, serverStaff } = createBillingFixture([
      makeOrderItem({
        id: 'item-served',
        quantity: 1,
        unitPriceVnd: 30000,
        status: 'SERVED',
      }),
      makeOrderItem({
        id: 'item-preparing',
        quantity: 1,
        unitPriceVnd: 35000,
        status: 'PREPARING',
      }),
    ]);

    await assert.rejects(
      () =>
        service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'CASH',
            allocations: [{ orderItemId: 'item-preparing', quantity: 1 }],
          },
          serverStaff,
        ),
      (err: unknown) =>
        err instanceof ServiceError && err.code === 'INVALID_STATE_TRANSITION',
    );

    const partial = await service.createInvoice(
      {
        orderId: 'ord-1',
        paymentMethod: 'CASH',
        allocations: [{ orderItemId: 'item-served', quantity: 1 }],
      },
      serverStaff,
    );
    assert.equal(partial.closedSession, false);
    assert.equal(partial.session.status, 'OPEN');

    const unavailableFixture = createBillingFixture([
      makeOrderItem({
        id: 'item-served',
        quantity: 1,
        unitPriceVnd: 30000,
        status: 'SERVED',
      }),
      makeOrderItem({
        id: 'item-unavail',
        quantity: 1,
        unitPriceVnd: 35000,
        status: 'UNAVAILABLE',
        unavailableReason: 'Hết nguyên liệu',
      }),
    ]);

    await assert.rejects(
      () =>
        unavailableFixture.service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'CASH',
            allocations: [{ orderItemId: 'item-served', quantity: 1 }],
          },
          serverStaff,
        ),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.code === 'UNRESOLVED_UNAVAILABLE_ITEMS',
    );
  });

  it('HTTP router enforces SERVER role on POST /api/invoices and serves GET /api/orders/:orderId/invoices', async () => {
    const { service } = createBillingFixture([
      makeOrderItem({
        id: 'item-coffee',
        quantity: 1,
        unitPriceVnd: 30000,
        status: 'SERVED',
      }),
      makeOrderItem({
        id: 'item-cancelled',
        quantity: 1,
        unitPriceVnd: 25000,
        status: 'CANCELLED',
      }),
    ]);

    const app = express();
    app.use(express.json());
    app.use('/api', createBillingRouter(service));
    const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
      if (err instanceof ServiceError) {
        res.status(err.statusCode).json(err.toApiError());
        return;
      }
      res
        .status(500)
        .json({ code: 'INTERNAL_ERROR', message: 'error' } satisfies ApiError);
    };
    app.use(handleError);

    const server = createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const unauth = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orderId: 'ord-1', paymentMethod: 'CASH' }),
      });
      assert.equal(unauth.status, 401);

      const forbidden = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-staff-role': 'BARISTA',
          'x-staff-id': 'barista-1',
        },
        body: JSON.stringify({ orderId: 'ord-1', paymentMethod: 'CASH' }),
      });
      assert.equal(forbidden.status, 403);

      const ok = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-staff-role': 'SERVER',
          'x-staff-id': 'server-1',
          'idempotency-key': 'http-idem-1',
        },
        body: JSON.stringify({ orderId: 'ord-1', paymentMethod: 'CASH' }),
      });
      assert.equal(ok.status, 201);
      const body = (await ok.json()) as CreateInvoiceResponse;
      assert.equal(body.invoice.totalVnd, 30000);
      assert.equal(body.closedSession, true);

      const listRes = await fetch(`${baseUrl}/api/orders/ord-1/invoices`, {
        headers: { 'x-staff-role': 'MANAGER', 'x-staff-id': 'manager-1' },
      });
      assert.equal(listRes.status, 200);
      const listData = (await listRes.json()) as OrderInvoicesResponse;
      assert.equal(listData.invoices.length, 1);
      assert.equal(listData.paidVnd, 30000);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
