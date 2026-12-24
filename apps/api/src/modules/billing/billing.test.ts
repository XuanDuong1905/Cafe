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
import { ZodError } from 'zod';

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
  it('blocks new collection on a legacy partially paid order without rewriting its payments', async () => {
    const { service, serverStaff, repository } = createBillingFixture([
      makeOrderItem({ id: 'legacy', quantity: 2, paidQuantity: 1 }),
    ]);
    await assert.rejects(
      () =>
        service.createInvoice(
          { orderId: 'ord-1', paymentMethod: 'CASH' },
          serverStaff,
        ),
      (error) => error instanceof ServiceError && error.statusCode === 409,
    );
    assert.equal((await repository.findOrderById('ord-1'))?.paidVnd, 30000);
    assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 0);
  });
  process.env.ALLOW_DEV_STAFF_HEADERS = 'true';
  it('rejects partial allocations without collecting money, and replays full payment', async () => {
    const { service, repository, serverStaff } = createBillingFixture([
      makeOrderItem({ id: 'item-coffee', quantity: 2 }),
    ]);
    await assert.rejects(
      () =>
        service.createInvoice(
          {
            orderId: 'ord-1',
            paymentMethod: 'CASH',
            allocations: [{ orderItemId: 'item-coffee', quantity: 1 }],
          },
          serverStaff,
          'partial',
        ),
      (error) => error instanceof ServiceError && error.statusCode === 400,
    );
    assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 0);
    const body = { orderId: 'ord-1', paymentMethod: 'CASH' as const };
    const paid = await service.createInvoice(body, serverStaff, 'full');
    const retry = await service.createInvoice(
      body,
      { ...serverStaff, fullName: 'Changed name' },
      'full',
    );
    assert.equal(retry.invoice.id, paid.invoice.id);
    assert.deepEqual(retry.receipt, paid.receipt);
    assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 1);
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

  it('collects the entire served order once, snapshots its receipt, and closes access', async () => {
    const { service, repository, serverStaff, events } = createBillingFixture([
      makeOrderItem({ id: 'coffee', quantity: 2, unitPriceVnd: 30000 }),
      makeOrderItem({ id: 'tea', quantity: 1, unitPriceVnd: 35000 }),
      makeOrderItem({
        id: 'cancelled',
        quantity: 1,
        unitPriceVnd: 10000,
        status: 'CANCELLED',
      }),
    ]);
    const paid = await service.createInvoice(
      { orderId: 'ord-1', paymentMethod: 'BANK_TRANSFER' },
      { ...serverStaff, fullName: 'Cashier' },
      'full',
    );
    assert.equal(paid.invoice.totalVnd, 95000);
    assert.equal(paid.order.totalVnd, 95000);
    assert.equal(paid.order.remainingVnd, 0);
    assert.equal(paid.order.status, 'PAID');
    assert.equal(paid.session.status, 'CLOSED');
    assert.equal(paid.table.status, 'EMPTY');
    assert.equal(paid.closedSession, true);
    assert.equal(paid.receipt.cashierName, 'Cashier');
    assert.equal(paid.receipt.lines.length, 2);
    assert.equal(paid.receipt.taxVnd, 0);
    assert.equal(paid.receipt.totalVnd, paid.invoice.totalVnd);
    assert.equal(repository.isSessionAccessRevoked('sess-1'), true);
    assert.equal(
      events.filter((event) => event.type === 'session:closed').length,
      1,
    );
    await assert.rejects(
      () =>
        service.createInvoice(
          { orderId: 'ord-1', paymentMethod: 'CASH' },
          serverStaff,
          'another',
        ),
      (error) => error instanceof ServiceError && error.statusCode === 409,
    );
    assert.equal((await service.listOrderInvoices('ord-1')).invoices.length, 1);
  });

  it('rejects an idempotency key reused with a different payment or allocation payload', async () => {
    const { service, serverStaff } = createBillingFixture([
      makeOrderItem({ id: 'coffee', quantity: 2 }),
    ]);
    const body = { orderId: 'ord-1', paymentMethod: 'CASH' as const };
    await service.createInvoice(body, serverStaff, 'key');
    for (const changed of [
      { ...body, paymentMethod: 'BANK_TRANSFER' as const },
      { ...body, allocations: [{ orderItemId: 'coffee', quantity: 1 }] },
    ]) {
      await assert.rejects(
        () => service.createInvoice(changed, serverStaff, 'key'),
        (error) =>
          error instanceof ServiceError &&
          error.code === 'IDEMPOTENCY_CONFLICT',
      );
    }
  });

  it('blocks payment while a valid item is unserved or an unavailable item awaits cancellation', async () => {
    for (const status of ['CONFIRMED', 'PREPARING', 'READY'] as const) {
      const { service, repository, serverStaff } = createBillingFixture([
        makeOrderItem({ id: 'ready', status: 'SERVED' }),
        makeOrderItem({ id: 'wait', status }),
      ]);
      await assert.rejects(
        () =>
          service.createInvoice(
            {
              orderId: 'ord-1',
              paymentMethod: 'CASH',
              allocations: [{ orderItemId: 'ready', quantity: 1 }],
            },
            serverStaff,
          ),
        (error) => error instanceof ServiceError && error.statusCode === 409,
      );
      assert.equal((await repository.listInvoicesByOrderId('ord-1')).length, 0);
    }
    const { service, serverStaff } = createBillingFixture([
      makeOrderItem({ id: 'out', status: 'UNAVAILABLE' }),
      makeOrderItem({ id: 'cancel', status: 'CANCELLED' }),
    ]);
    await assert.rejects(
      () =>
        service.createInvoice(
          { orderId: 'ord-1', paymentMethod: 'CASH' },
          serverStaff,
        ),
      (error) =>
        error instanceof ServiceError &&
        error.statusCode === 409 &&
        error.code === 'UNRESOLVED_UNAVAILABLE_ITEMS',
    );
  });

  it('HTTP router enforces SERVER role on POST /api/invoices and serves GET /api/orders/:orderId/invoices', async () => {
    const { service, serverStaff } = createBillingFixture([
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
      if (err instanceof ZodError) {
        res.status(400).json({
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu không hợp lệ.',
        } satisfies ApiError);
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

      const managerForbidden = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-staff-role': 'MANAGER',
          'x-staff-id': 'manager-1',
        },
        body: JSON.stringify({ orderId: 'ord-1', paymentMethod: 'CASH' }),
      });
      assert.equal(managerForbidden.status, 403);

      const badPayload = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-staff-role': 'SERVER',
          'x-staff-id': serverStaff.id,
        },
        body: JSON.stringify({ orderId: 123, paymentMethod: 'CASH' }),
      });
      assert.equal(badPayload.status, 400);

      const legacy = await service.createInvoice(
        { orderId: 'ord-1', paymentMethod: 'CASH' },
        serverStaff,
        'http-idem-1',
      );
      const ok = await fetch(`${baseUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-staff-role': 'SERVER',
          'x-staff-id': serverStaff.id,
          'idempotency-key': 'http-idem-1',
        },
        body: JSON.stringify({ orderId: 'ord-1', paymentMethod: 'CASH' }),
      });
      assert.equal(ok.status, 201);
      const body = (await ok.json()) as CreateInvoiceResponse;
      assert.equal(body.invoice.id, legacy.invoice.id);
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
