import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';

import type {
  ApiError,
  OrdersReportResponse,
  RevenueReportResponse,
} from '@cafe/contracts';
import express, { type ErrorRequestHandler } from 'express';

import { ServiceError } from '../service/errors.js';

import { InMemoryReportsRepository } from './repository.js';
import { createReportsRouter } from './router.js';
import { ReportsService } from './service.js';

function createReportsFixture() {
  const repository = new InMemoryReportsRepository({
    orders: [
      {
        id: 'ord-tc16',
        sessionId: 'sess-tc16',
        tableId: 'tbl-1',
        tableCode: 'B01',
        status: 'PAID',
        totalVnd: 65000,
        paidVnd: 65000,
        remainingVnd: 0,
        invoiceCount: 2,
        itemCount: 2,
        createdAt: '2026-10-01T08:00:00.000Z',
        paidAt: '2026-10-02T17:30:00.000Z',
      },
      {
        id: 'ord-open',
        sessionId: 'sess-open',
        tableId: 'tbl-2',
        tableCode: 'B02',
        status: 'OPEN',
        totalVnd: 40000,
        paidVnd: 0,
        remainingVnd: 40000,
        invoiceCount: 0,
        itemCount: 1,
        createdAt: '2026-10-02T03:00:00.000Z',
        paidAt: null,
      },
      {
        id: 'ord-cancelled',
        sessionId: 'sess-cancelled',
        tableId: 'tbl-1',
        tableCode: 'B01',
        status: 'CANCELLED',
        totalVnd: 0,
        paidVnd: 0,
        remainingVnd: 0,
        invoiceCount: 0,
        itemCount: 0,
        createdAt: '2026-10-02T04:00:00.000Z',
        paidAt: null,
      },
    ],
    invoices: [
      {
        id: 'inv-1',
        orderId: 'ord-tc16',
        totalVnd: 30000,
        paidAt: '2026-10-01T18:00:00.000Z',
      },
      {
        id: 'inv-2',
        orderId: 'ord-tc16',
        totalVnd: 35000,
        paidAt: '2026-10-02T17:30:00.000Z',
      },
    ],
  });

  return new ReportsService(repository);
}

describe('ReportsService & Router (TV2)', () => {
  process.env.ALLOW_DEV_STAFF_HEADERS = 'true';
  it('TC-15: filters orders by from, to, tableId, and status in Vietnam timezone (+07:00)', async () => {
    const service = createReportsFixture();

    const all = await service.getOrdersReport({});
    assert.equal(all.totalCount, 3);

    const byDayAndTable = await service.getOrdersReport({
      from: '2026-10-02',
      to: '2026-10-02',
      tableId: 'tbl-2',
      status: 'OPEN',
    });
    assert.equal(byDayAndTable.totalCount, 1);
    assert.equal(byDayAndTable.items[0]?.id, 'ord-open');

    const cancelledOnly = await service.getOrdersReport({
      from: '2026-10-02',
      to: '2026-10-02',
      status: 'CANCELLED',
    });
    assert.equal(cancelledOnly.totalCount, 1);
    assert.equal(cancelledOnly.items[0]?.id, 'ord-cancelled');
  });

  it('TC-QT-06: matches exact order IDs and displayed legacy codes before pagination', async () => {
    const base = createReportsFixture();
    const { items } = await base.getOrdersReport({});
    const template = items.find((item) => item.id === 'ord-cancelled')!;
    const legacy = { ...template, id: 'legacy-order-abc123' };
    const short = { ...template, id: 'ORD-ABC123' };
    const service = new ReportsService(new InMemoryReportsRepository({
      orders: [...items, legacy, short],
    }));

    for (const [code, id] of [
      [' ord-open ', 'ord-open'],
      ['ord-cancelled', 'ord-cancelled'],
      ['#ABC123', legacy.id],
      [legacy.id, legacy.id],
      [short.id, short.id],
    ]) {
      const found = await service.getOrdersReport({ orderId: code, limit: 1 });
      assert.equal(found.totalCount, 1);
      assert.equal(found.items[0]?.id, id);
    }
    const combined = await service.getOrdersReport({
      orderId: 'ord-open', tableId: 'tbl-2', status: 'OPEN',
      from: '2026-10-02', to: '2026-10-02',
    });
    assert.equal(combined.totalCount, 1);
    for (const filter of [
      { orderId: 'ord' },
      { orderId: 'ord-open', tableId: 'tbl-1' },
      { orderId: 'ord-open', status: 'PAID' as const },
      { orderId: 'ord-open', to: '2026-10-01' },
    ]) {
      assert.deepEqual(await service.getOrdersReport(filter), { items: [], totalCount: 0 });
    }
    assert.deepEqual(await service.getOrdersReport({ orderId: 'ord-open', offset: 1 }), {
      items: [], totalCount: 1,
    });
  });

  it('TC-16: computes revenue by invoice paidAt (+07:00) and completed orders by final PAID date', async () => {
    const service = createReportsFixture();

    const day2 = await service.getRevenueReport({
      from: '2026-10-02',
      to: '2026-10-02',
    });
    assert.equal(day2.timezone, '+07:00');
    assert.equal(day2.totalRevenueVnd, 30000);
    assert.equal(day2.paymentCount, 1);
    assert.equal(day2.completedOrderCount, 0);

    const day3 = await service.getRevenueReport({
      from: '2026-10-03',
      to: '2026-10-03',
    });
    assert.equal(day3.totalRevenueVnd, 35000);
    assert.equal(day3.paymentCount, 1);
    assert.equal(day3.completedOrderCount, 1);

    const range = await service.getRevenueReport({
      from: '2026-10-01',
      to: '2026-10-03',
    });
    assert.equal(range.totalRevenueVnd, 65000);
    assert.equal(range.paymentCount, 2);
    assert.equal(range.completedOrderCount, 1);
    assert.deepEqual(range.daily, [
      {
        date: '2026-10-01',
        revenueVnd: 0,
        paymentCount: 0,
        completedOrderCount: 0,
      },
      {
        date: '2026-10-02',
        revenueVnd: 30000,
        paymentCount: 1,
        completedOrderCount: 0,
      },
      {
        date: '2026-10-03',
        revenueVnd: 35000,
        paymentCount: 1,
        completedOrderCount: 1,
      },
    ]);

    const empty = await service.getRevenueReport({
      from: '2026-11-01',
      to: '2026-11-02',
    });
    assert.equal(empty.totalRevenueVnd, 0);
    assert.equal(empty.paymentCount, 0);
    assert.equal(empty.completedOrderCount, 0);
  });

  it('rejects reversed range (from > to) and invalid calendar dates with 400 VALIDATION_ERROR', async () => {
    const service = createReportsFixture();

    await assert.rejects(
      () => service.getRevenueReport({ from: '2026-10-05', to: '2026-10-01' }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );

    await assert.rejects(
      () => service.getRevenueReport({ from: '2026-02-30', to: '2026-03-01' }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );

    await assert.rejects(
      () => service.getOrdersReport({ from: '2026-10-05', to: '2026-10-01' }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );
  });

  it('HTTP router enforces MANAGER role on GET /api/reports/orders and GET /api/reports/revenue', async () => {
    const service = createReportsFixture();

    const app = express();
    app.use('/api', createReportsRouter(service));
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
      const forbidden = await fetch(
        `${baseUrl}/api/reports/revenue?from=2026-10-01&to=2026-10-03`,
        {
          headers: { 'x-staff-role': 'SERVER', 'x-staff-id': 'server-1' },
        },
      );
      assert.equal(forbidden.status, 403);

      const revRes = await fetch(
        `${baseUrl}/api/reports/revenue?from=2026-10-01&to=2026-10-03`,
        {
          headers: { 'x-staff-role': 'MANAGER', 'x-staff-id': 'manager-1' },
        },
      );
      assert.equal(revRes.status, 200);
      const revBody = (await revRes.json()) as RevenueReportResponse;
      assert.equal(revBody.totalRevenueVnd, 65000);
      assert.equal(revBody.completedOrderCount, 1);

      const ordRes = await fetch(
        `${baseUrl}/api/reports/orders?from=2026-10-01&to=2026-10-03&status=PAID`,
        {
          headers: { 'x-staff-role': 'MANAGER', 'x-staff-id': 'manager-1' },
        },
      );
      assert.equal(ordRes.status, 200);
      const ordBody = (await ordRes.json()) as OrdersReportResponse;
      assert.equal(ordBody.totalCount, 1);
      assert.equal(ordBody.items[0]?.id, 'ord-tc16');

      const headers = { 'x-staff-role': 'MANAGER', 'x-staff-id': 'manager-1' };
      const byCode = await fetch(`${baseUrl}/api/reports/orders?orderId=%20ord-open%20`, { headers });
      assert.equal(byCode.status, 200);
      const search = (await byCode.json()) as OrdersReportResponse;
      assert.equal(search.totalCount, 1);
      assert.equal(search.items[0]?.id, 'ord-open');
      for (const query of ['orderId=', 'orderId=%20', `orderId=${'a'.repeat(201)}`, 'orderId=ord-open&orderId=ord-tc16']) {
        const invalid = await fetch(`${baseUrl}/api/reports/orders?${query}`, { headers });
        assert.equal(invalid.status, 400);
        assert.equal((await invalid.json()).code, 'VALIDATION_ERROR');
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('rejects revenue report ranges over 366 days and paginates orders report with true totalCount', async () => {
    const service = createReportsFixture();

    await assert.rejects(
      () => service.getRevenueReport({ from: '0001-01-01', to: '9999-12-31' }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );

    await assert.rejects(
      () => service.getRevenueReport({ from: '2025-01-01', to: '2026-01-02' }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );

    const page1 = await service.getOrdersReport({ limit: 2, offset: 0 });
    assert.equal(page1.totalCount, 3);
    assert.equal(page1.items.length, 2);

    const page2 = await service.getOrdersReport({ limit: 2, offset: 2 });
    assert.equal(page2.totalCount, 3);
    assert.equal(page2.items.length, 1);

    await assert.rejects(
      () => service.getOrdersReport({ limit: 201 }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 400 &&
        err.code === 'VALIDATION_ERROR',
    );
  });
});
