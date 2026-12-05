import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';

import type {
  ApiError,
  CollectPaymentResponse,
  InvoiceDetail,
  MenuResponse,
  OrderBillingSummary,
  OrderSearchResponse,
  RevenueReportResponse,
} from '@cafe/contracts';
import { PrismaClient } from '@prisma/client';

import { createApp } from '../src/app.js';

const prisma = new PrismaClient();

let server: Server;
let baseUrl: string;
let managerId: string;
let serverId: string;
let baristaId: string;
let coffeeDishId: bigint;
let teaDishId: bigint;
let testTableId: bigint;

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    staffId?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (options.staffId) {
    headers['x-staff-id'] = options.staffId;
  }
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json()) as T;
  return { status: response.status, data };
}

test.before(async () => {
  const app = createApp(prisma);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const [manager, serverUser, barista, coffee, tea, table] = await Promise.all([
    prisma.user.findFirstOrThrow({ where: { username: 'manager1' } }),
    prisma.user.findFirstOrThrow({ where: { username: 'server1' } }),
    prisma.user.findFirstOrThrow({ where: { username: 'barista1' } }),
    prisma.dish.findFirstOrThrow({ where: { name: 'Cà phê muối' } }),
    prisma.dish.findFirstOrThrow({ where: { name: 'Trà đào' } }),
    prisma.cafeTable.upsert({
      where: { qrToken: 'qr-test-table-99' },
      create: { area: 'Test', tableName: 'Bàn Test 99', qrToken: 'qr-test-table-99' },
      update: {},
    }),
  ]);

  managerId = manager.userId.toString();
  serverId = serverUser.userId.toString();
  baristaId = barista.userId.toString();
  coffeeDishId = coffee.dishId;
  teaDishId = tea.dishId;
  testTableId = table.tableId;
});

test.after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await prisma.$disconnect();
});

test('GET /api/menu returns seeded available dishes', async () => {
  const res = await apiFetch<MenuResponse>('/api/menu');
  assert.equal(res.status, 200);
  assert.ok(res.data.items.length >= 3);
  assert.ok(res.data.items.some((item) => item.name === 'Cà phê sữa' && item.priceVnd === 30000));
});

test('Role-based authorization blocks unauthorized roles (QD-02, TC-13)', async () => {
  const noAuth = await apiFetch<ApiError>('/api/reports/revenue?fromDate=2026-10-01&toDate=2026-10-01');
  assert.equal(noAuth.status, 401);

  const serverOnReport = await apiFetch<ApiError>(
    '/api/reports/revenue?fromDate=2026-10-01&toDate=2026-10-01',
    { staffId: serverId },
  );
  assert.equal(serverOnReport.status, 403);

  const baristaOnBilling = await apiFetch<ApiError>('/api/billing/orders/1', {
    staffId: baristaId,
  });
  assert.equal(baristaOnBilling.status, 403);
});

test('TC-04, TC-09, TC-10, TC-18: locked prices, voiding, split payment, idempotency, and session close', async () => {
  const uniqueSuffix = Date.now().toString(36);
  const table = await prisma.cafeTable.create({
    data: {
      area: 'Test',
      tableName: `Bàn Split ${uniqueSuffix}`,
      qrToken: `qr-split-${uniqueSuffix}`,
    },
  });

  const now = new Date();
  const session = await prisma.tableSession.create({
    data: {
      tableId: table.tableId,
      status: 'OPEN',
      openedBy: BigInt(serverId),
      openedAt: now,
    },
  });

  const guestToken = await prisma.sessionToken.create({
    data: {
      sessionId: session.sessionId,
      tokenHash: sha256Hex(`guest-token-${uniqueSuffix}`),
    },
  });

  const order = await prisma.order.create({
    data: {
      sessionId: session.sessionId,
      orderCode: `ORD-T-${uniqueSuffix}`,
      status: 'OPEN',
    },
  });

  const batch = await prisma.orderBatch.create({
    data: {
      orderId: order.orderId,
      sourceType: 'APPROVED_REQUEST',
      idempotencyKey: `batch-${uniqueSuffix}`,
      approvedBy: BigInt(serverId),
    },
  });

  const coffeeItem = await prisma.orderItem.create({
    data: {
      orderId: order.orderId,
      batchId: batch.batchId,
      dishId: coffeeDishId,
      dishName: 'Cà phê muối',
      unitPrice: 30000,
      quantity: 2,
      status: 'SERVED',
      startedBy: BigInt(baristaId),
      startedAt: now,
      readyAt: now,
      servedBy: BigInt(serverId),
      servedAt: now,
    },
  });

  const teaItem = await prisma.orderItem.create({
    data: {
      orderId: order.orderId,
      batchId: batch.batchId,
      dishId: teaDishId,
      dishName: 'Trà đào',
      unitPrice: 35000,
      quantity: 1,
      status: 'SERVED',
      startedBy: BigInt(baristaId),
      startedAt: now,
      readyAt: now,
      servedBy: BigInt(serverId),
      servedAt: now,
    },
  });

  // Cancelled item should not be billed (TC-09)
  await prisma.orderItem.create({
    data: {
      orderId: order.orderId,
      batchId: batch.batchId,
      dishId: teaDishId,
      dishName: 'Trà đào (hủy)',
      unitPrice: 35000,
      quantity: 1,
      status: 'CANCELLED',
    },
  });

  // TC-04: price change on catalog dish must not change locked unit_price on existing order_items
  await prisma.dish.update({
    where: { dishId: coffeeDishId },
    data: { price: 35000 },
  });

  try {
    // 1. Check billing summary: 2*30000 + 1*35000 = 95000 (cancelled excluded, price locked at 30000)
    const summary1 = await apiFetch<OrderBillingSummary>(`/api/billing/orders/${order.orderId}`, {
      staffId: serverId,
    });
    assert.equal(summary1.status, 200);
    assert.equal(summary1.data.totalAmountVnd, 95000);
    assert.equal(summary1.data.remainingAmountVnd, 95000);

    // 2. Create a SPLIT invoice for 1 coffee (30000), then VOID it (TC-09)
    const invToVoid = await apiFetch<InvoiceDetail>(
      `/api/billing/orders/${order.orderId}/invoices`,
      {
        method: 'POST',
        staffId: serverId,
        body: {
          invoiceType: 'SPLIT',
          items: [{ orderItemId: coffeeItem.orderItemId.toString(), quantity: 1 }],
        },
      },
    );
    assert.equal(invToVoid.status, 201);
    assert.equal(invToVoid.data.totalAmountVnd, 30000);
    assert.equal(invToVoid.data.status, 'WAITING');

    const voidRes = await apiFetch<InvoiceDetail>(
      `/api/billing/invoices/${invToVoid.data.invoiceId}/void`,
      {
        method: 'POST',
        staffId: serverId,
        body: { reason: 'Khách đổi ý muốn tách lại' },
      },
    );
    assert.equal(voidRes.status, 200);
    assert.equal(voidRes.data.status, 'VOID');

    // After VOID, order is back to OPEN and coffee remainingQuantity is still 2
    const afterVoid = await apiFetch<OrderBillingSummary>(`/api/billing/orders/${order.orderId}`, {
      staffId: serverId,
    });
    assert.equal(afterVoid.data.orderStatus, 'OPEN');
    const coffeeAfterVoid = afterVoid.data.items.find(
      (i) => i.orderItemId === coffeeItem.orderItemId.toString(),
    );
    assert.equal(coffeeAfterVoid?.remainingQuantity, 2);

    // 3. Create SPLIT invoice for 1 cup of coffee (30000) and collect via CASH (TC-18)
    const splitInv = await apiFetch<InvoiceDetail>(
      `/api/billing/orders/${order.orderId}/invoices`,
      {
        method: 'POST',
        staffId: serverId,
        body: {
          invoiceType: 'SPLIT',
          items: [{ orderItemId: coffeeItem.orderItemId.toString(), quantity: 1 }],
        },
      },
    );
    assert.equal(splitInv.status, 201);

    const payKey1 = `pay-split-1-${uniqueSuffix}`;
    const pay1 = await apiFetch<CollectPaymentResponse>(
      `/api/billing/invoices/${splitInv.data.invoiceId}/payments`,
      {
        method: 'POST',
        staffId: serverId,
        body: { idempotencyKey: payKey1, method: 'CASH' },
      },
    );
    assert.equal(pay1.status, 201);
    assert.equal(pay1.data.idempotentReplay, false);
    assert.equal(pay1.data.payment.amountVnd, 30000);
    assert.equal(pay1.data.orderStatus, 'OPEN');
    assert.equal(pay1.data.sessionStatus, 'OPEN');
    assert.equal(pay1.data.remainingAmountVnd, 65000);

    // 4. Replay same idempotencyKey -> returns existing payment, no duplicate (TC-10)
    const pay1Replay = await apiFetch<CollectPaymentResponse>(
      `/api/billing/invoices/${splitInv.data.invoiceId}/payments`,
      {
        method: 'POST',
        staffId: serverId,
        body: { idempotencyKey: payKey1, method: 'CASH' },
      },
    );
    assert.equal(pay1Replay.status, 200);
    assert.equal(pay1Replay.data.idempotentReplay, true);
    assert.equal(pay1Replay.data.payment.paymentId, pay1.data.payment.paymentId);

    // 5. Try to over-allocate coffee (request 2 when only 1 remains) -> 409 (TC-18)
    const overSplit = await apiFetch<ApiError>(
      `/api/billing/orders/${order.orderId}/invoices`,
      {
        method: 'POST',
        staffId: serverId,
        body: {
          invoiceType: 'SPLIT',
          items: [{ orderItemId: coffeeItem.orderItemId.toString(), quantity: 2 }],
        },
      },
    );
    assert.equal(overSplit.status, 409);
    assert.equal(overSplit.data.code, 'EXCEEDS_REMAINING_QUANTITY');

    // 6. Create FULL invoice for remaining items (1 coffee 30000 + 1 tea 35000 = 65000) and collect
    const fullInv = await apiFetch<InvoiceDetail>(
      `/api/billing/orders/${order.orderId}/invoices`,
      {
        method: 'POST',
        staffId: serverId,
        body: { invoiceType: 'FULL' },
      },
    );
    assert.equal(fullInv.status, 201);
    assert.equal(fullInv.data.totalAmountVnd, 65000);

    const pay2 = await apiFetch<CollectPaymentResponse>(
      `/api/billing/invoices/${fullInv.data.invoiceId}/payments`,
      {
        method: 'POST',
        staffId: serverId,
        body: { idempotencyKey: `pay-final-${uniqueSuffix}`, method: 'BANK_TRANSFER' },
      },
    );
    assert.equal(pay2.status, 201);
    assert.equal(pay2.data.orderStatus, 'PAID');
    assert.equal(pay2.data.sessionStatus, 'CLOSED');
    assert.equal(pay2.data.sessionCloseReason, 'PAID');
    assert.equal(pay2.data.remainingAmountVnd, 0);

    // Verify guest session token was revoked when session closed (TC-11)
    const updatedToken = await prisma.sessionToken.findUniqueOrThrow({
      where: { tokenId: guestToken.tokenId },
    });
    assert.ok(updatedToken.revokedAt !== null);
  } finally {
    // Restore original catalog dish price
    await prisma.dish.update({
      where: { dishId: coffeeDishId },
      data: { price: 30000 },
    });
  }
});

test('TC-15 & TC-16: order search and Vietnam timezone revenue report', async () => {
  const uniqueSuffix = `tz-${Date.now().toString(36)}`;
  const createdOct01 = new Date('2026-10-01T15:00:00+07:00');
  const paidOct02LateVn = new Date('2026-10-02T23:30:00+07:00'); // 16:30 UTC on Oct 2
  const paidOct03EarlyVn = new Date('2026-10-03T00:30:00+07:00'); // 17:30 UTC on Oct 2, but Oct 3 in VN!

  const session = await prisma.tableSession.create({
    data: {
      tableId: testTableId,
      status: 'CLOSED',
      openedBy: BigInt(serverId),
      openedAt: createdOct01,
      closedBy: BigInt(serverId),
      closedAt: paidOct03EarlyVn,
      closeReason: 'PAID',
    },
  });

  const order = await prisma.order.create({
    data: {
      sessionId: session.sessionId,
      orderCode: `ORD-TC16-${uniqueSuffix}`,
      status: 'PAID',
      createdAt: createdOct01,
      closedAt: paidOct03EarlyVn,
    },
  });

  const batch = await prisma.orderBatch.create({
    data: {
      orderId: order.orderId,
      sourceType: 'APPROVED_REQUEST',
      idempotencyKey: `batch-${uniqueSuffix}`,
      approvedBy: BigInt(serverId),
      createdAt: createdOct01,
    },
  });

  const item1 = await prisma.orderItem.create({
    data: {
      orderId: order.orderId,
      batchId: batch.batchId,
      dishId: coffeeDishId,
      dishName: 'Cà phê muối',
      unitPrice: 30000,
      quantity: 1,
      status: 'SERVED',
      servedBy: BigInt(serverId),
      servedAt: createdOct01,
      createdAt: createdOct01,
    },
  });

  const item2 = await prisma.orderItem.create({
    data: {
      orderId: order.orderId,
      batchId: batch.batchId,
      dishId: teaDishId,
      dishName: 'Trà đào',
      unitPrice: 35000,
      quantity: 1,
      status: 'SERVED',
      servedBy: BigInt(serverId),
      servedAt: createdOct01,
      createdAt: createdOct01,
    },
  });

  const inv1 = await prisma.invoice.create({
    data: {
      invoiceCode: `INV1-${uniqueSuffix}`,
      orderId: order.orderId,
      invoiceType: 'SPLIT',
      totalAmount: 30000,
      status: 'COLLECTED',
      createdBy: BigInt(serverId),
      createdAt: paidOct02LateVn,
      items: {
        create: {
          orderItemId: item1.orderItemId,
          quantity: 1,
          unitPrice: 30000,
          lineAmount: 30000,
        },
      },
    },
  });

  await prisma.payment.create({
    data: {
      invoiceId: inv1.invoiceId,
      idempotencyKey: `pay1-${uniqueSuffix}`,
      amount: 30000,
      method: 'CASH',
      collectedBy: BigInt(serverId),
      paidAt: paidOct02LateVn,
    },
  });

  const inv2 = await prisma.invoice.create({
    data: {
      invoiceCode: `INV2-${uniqueSuffix}`,
      orderId: order.orderId,
      invoiceType: 'FULL',
      totalAmount: 35000,
      status: 'COLLECTED',
      createdBy: BigInt(serverId),
      createdAt: paidOct03EarlyVn,
      items: {
        create: {
          orderItemId: item2.orderItemId,
          quantity: 1,
          unitPrice: 35000,
          lineAmount: 35000,
        },
      },
    },
  });

  await prisma.payment.create({
    data: {
      invoiceId: inv2.invoiceId,
      idempotencyKey: `pay2-${uniqueSuffix}`,
      amount: 35000,
      method: 'BANK_TRANSFER',
      collectedBy: BigInt(serverId),
      paidAt: paidOct03EarlyVn,
    },
  });

  // Oct 02 (VN): revenue = 30000, completedOrderCount = 0
  const revOct02 = await apiFetch<RevenueReportResponse>(
    '/api/reports/revenue?fromDate=2026-10-02&toDate=2026-10-02',
    { staffId: managerId },
  );
  assert.equal(revOct02.status, 200);
  assert.equal(revOct02.data.revenueVnd, 30000);
  assert.equal(revOct02.data.completedOrderCount, 0);
  assert.equal(revOct02.data.collectedInvoiceCount, 1);
  assert.equal(revOct02.data.byMethod.CASH, 30000);

  // Oct 03 (VN): revenue = 35000, completedOrderCount = 1
  const revOct03 = await apiFetch<RevenueReportResponse>(
    '/api/reports/revenue?fromDate=2026-10-03&toDate=2026-10-03',
    { staffId: managerId },
  );
  assert.equal(revOct03.status, 200);
  assert.equal(revOct03.data.revenueVnd, 35000);
  assert.equal(revOct03.data.completedOrderCount, 1);
  assert.equal(revOct03.data.collectedInvoiceCount, 1);
  assert.equal(revOct03.data.byMethod.BANK_TRANSFER, 35000);

  // Empty range returns 0
  const revEmpty = await apiFetch<RevenueReportResponse>(
    '/api/reports/revenue?fromDate=2025-01-01&toDate=2025-01-02',
    { staffId: managerId },
  );
  assert.equal(revEmpty.status, 200);
  assert.equal(revEmpty.data.revenueVnd, 0);
  assert.equal(revEmpty.data.completedOrderCount, 0);

  // Reversed range returns 400
  const revReversed = await apiFetch<ApiError>(
    '/api/reports/revenue?fromDate=2026-10-05&toDate=2026-10-01',
    { staffId: managerId },
  );
  assert.equal(revReversed.status, 400);
  assert.equal(revReversed.data.code, 'INVALID_DATE_RANGE');

  // Search orders by created date (Oct 01) and status PAID
  const searchRes = await apiFetch<OrderSearchResponse>(
    `/api/reports/orders?fromDate=2026-10-01&toDate=2026-10-01&status=PAID&orderCode=${encodeURIComponent(order.orderCode)}`,
    { staffId: managerId },
  );
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.total, 1);
  assert.equal(searchRes.data.items[0]?.orderCode, order.orderCode);
  assert.equal(searchRes.data.items[0]?.paidAmountVnd, 65000);
});
