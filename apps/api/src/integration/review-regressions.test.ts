import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { Redis } from 'ioredis';
import { createApplication } from '../app.js';
import { BillingService } from '../modules/billing/service.js';
import { PrismaBillingRepository } from '../modules/billing/prisma-repository.js';
import { ServiceFlow } from '../modules/service/service.js';
import { PrismaServiceRepository } from '../modules/service/prisma-repository.js';
import {
  InMemoryPendingStore,
  RedisPendingStore,
  REDIS_KEYS,
  type StoredPendingRequest,
} from '../modules/service/pending-store.js';
import {
  MAX_ORDER_TOTAL_VND,
  assertOrderTotalVnd,
} from '../shared/order-totals.js';
import type {
  LoginResponse,
  CreateOrderResponse,
  ApproveOrderResponse,
  OrderDto,
  CloseEmptySessionResponse,
  CreateInvoiceResponse,
  InvoiceCheckoutResponse,
  KdsQueueResponse,
  OrderDetailResponse,
  OrderInvoicesResponse,
  OrderItemActionResponse,
  OrdersReportResponse,
  PendingOrderRequestDto,
  PosOverviewResponse,
  RevenueReportResponse,
  TableDto,
  UpdateOrderItemResponse,
  ApiError,
} from '@cafe/contracts';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Run with the isolated integration runner');
const runtime = createApplication();
let base = '';
let staff: LoginResponse;
let barista: LoginResponse;
const tables: string[] = [];
const dishes: string[] = [];
const redis = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL) : null;
async function request<T>(
  path: string,
  body?: unknown,
  token?: string,
  status = 200,
  method = body === undefined ? 'GET' : 'POST',
  session?: string,
  idempotencyKey?: string,
  pendingToken?: string,
): Promise<T> {
  const response = await fetch(base + '/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(session ? { 'x-session-token': session } : {}),
      ...(pendingToken ? { 'x-pending-token': pendingToken } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, status, text);
  return (text ? JSON.parse(text) : undefined) as T;
}
async function login() {
  return request<LoginResponse>('/auth/login', {
    username: 'server',
    password: 'Server@123',
  });
}
async function table() {
  const code = 'REG-' + randomUUID();
  const row = await runtime.prisma.table.create({
    data: { code, name: code, area: 'Test', qrCode: code },
  });
  tables.push(row.id);
  return row;
}
async function pending(
  qrCode: string,
  items: { menuItemId: string; quantity: number }[],
) {
  const created = await request<CreateOrderResponse>(
    '/orders',
    { qrCode, items },
    undefined,
    202,
  );
  if (created.mode !== 'PENDING') throw new Error('Expected pending');
  return created;
}
before(async () => {
  await new Promise<void>((resolve) =>
    runtime.server.listen(0, '127.0.0.1', resolve),
  );
  base = `http://127.0.0.1:${(runtime.server.address() as { port: number }).port}`;
  staff = await login();
  barista = await request<LoginResponse>('/auth/login', {
    username: 'barista',
    password: 'Barista@123',
  });
});
after(async () => {
  if (redis) {
    const store = new RedisPendingStore(redis);
    for (const pending of await store.listPendingRequests()) {
      if (tables.includes(pending.request.tableId))
        await store.deletePendingRequest(pending.request.id, pending.request.tableId);
    }
  }
  await runtime.prisma.$transaction(async (db) => {
    const ownedOrders = { tableId: { in: tables } };
    await db.invoiceAllocation.deleteMany({
      where: { invoice: { order: ownedOrders } },
    });
    await db.invoice.deleteMany({ where: { order: ownedOrders } });
    await db.orderItemAuditLog.deleteMany({
      where: { orderItem: { order: ownedOrders } },
    });
    await db.orderItem.deleteMany({ where: { order: ownedOrders } });
    await db.order.deleteMany({ where: ownedOrders });
    await db.sessionAccess.deleteMany({
      where: { session: { tableId: { in: tables } } },
    });
    await db.serviceSession.deleteMany({ where: { tableId: { in: tables } } });
    await db.table.deleteMany({ where: { id: { in: tables } } });
    await db.menuItem.deleteMany({ where: { id: { in: dishes } } });
  });
  redis?.disconnect();
  await runtime.close();
});

test(
  'Redis atomically saves pending and replay data, including loss of the save reply',
  { skip: !redis },
  async () => {
    const row = await table();
    const store = new RedisPendingStore(redis!);
    const dish = await runtime.prisma.menuItem.findFirstOrThrow({
      where: { status: 'CON_MON' },
    });
    const key = randomUUID();
    const record: StoredPendingRequest = {
      pendingToken: randomUUID(),
      request: {
        id: 'REQ-' + randomUUID(),
        tableId: row.id,
        tableCode: row.code,
        status: 'PENDING',
        items: [],
        totalVnd: 0,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      },
    };
    await redis!.set(REDIS_KEYS.pendingTableIndex(row.id), 'wrong-type');
    await assert.rejects(
      () =>
        store.savePendingRequest(record, 60, {
          key,
          response: {
            statusCode: 202,
            body: {},
            createdAt: new Date().toISOString(),
          },
        }),
      /WRONGTYPE/,
    );
    assert.equal(
      await redis!.exists(REDIS_KEYS.pendingRequest(record.request.id)),
      0,
    );
    assert.equal(
      await redis!.exists(REDIS_KEYS.idempotency('create-order', key)),
      0,
    );
    await redis!.del(REDIS_KEYS.pendingTableIndex(row.id));
    const save = store.savePendingRequest.bind(store);
    let fail = true;
    store.savePendingRequest = async (...args) => {
      await save(...args);
      if (fail) {
        fail = false;
        throw new Error('Lost Redis reply');
      }
    };
    const flow = new ServiceFlow({
      repository: new PrismaServiceRepository(runtime.prisma),
      pendingStore: store,
    });
    const body = {
      qrCode: row.qrCode,
      items: [{ menuItemId: dish.id, quantity: 1 }],
    };
    await assert.rejects(() => flow.createOrder(body, { idempotencyKey: key }));
    const original = (await store.listPendingRequests(row.id))[0];
    const replay = await flow.createOrder(body, { idempotencyKey: key });
    assert.equal(replay.payload.mode, 'PENDING');
    if (replay.payload.mode !== 'PENDING') throw new Error('Expected pending');
    assert.equal(replay.payload.request.id, original.request.id);
    assert.equal(replay.payload.pendingToken, original.pendingToken);
    assert.equal((await store.listPendingRequests(row.id)).length, 1);
    await flow.cancelPendingRequest(original.request.id, {
      pendingToken: original.pendingToken,
    });
  },
);

test('money bounds reject pending, merged approvals, add-ons and edits with transaction rollback', async () => {
  assert.doesNotThrow(() => assertOrderTotalVnd(MAX_ORDER_TOTAL_VND));
  assert.throws(() => assertOrderTotalVnd(MAX_ORDER_TOTAL_VND + 1));
  const row = await table();
  const category = await runtime.prisma.category.findFirstOrThrow();
  const dish = await runtime.prisma.menuItem.create({
    data: {
      code: randomUUID(),
      name: 'Bound test',
      categoryId: category.id,
      priceVnd: 10000000,
    },
  });
  dishes.push(dish.id);
  const item = { menuItemId: dish.id, quantity: 100 };
  const error = await request<ApiError>(
    '/orders',
    { qrCode: row.qrCode, items: [item, item, item] },
    undefined,
    400,
  );
  assert.equal(error.code, 'VALIDATION_ERROR');
  const initial = await pending(row.qrCode, [
    item,
    item,
    { ...item, quantity: 1 },
  ]);
  const approved = await request<ApproveOrderResponse>(
    `/orders/${initial.request.id}/approve`,
    {},
    staff.token,
  );
  const extra = await pending(row.qrCode, [item]);
  await request(`/orders/${extra.request.id}/approve`, {}, staff.token, 400);
  await request(
    `/orders/${extra.request.id}/cancel`,
    { reason: 'Tổng tiền vượt giới hạn' },
    staff.token,
  );
  await request(
    `/orders/${approved.order.id}/items`,
    { items: [item] },
    undefined,
    400,
    'POST',
    approved.sessionToken,
  );
  const last = approved.order.items.find((line) => line.quantity === 1)!;
  await request(
    `/orders/${approved.order.id}/items/${last.id}`,
    { quantity: 100 },
    undefined,
    400,
    'PATCH',
    approved.sessionToken,
  );
  const current = await request<OrderDto>(
    `/orders/${approved.order.id}`,
    undefined,
    staff.token,
  );
  assert.equal(current.totalVnd, 2010000000);
  assert.equal(current.items.length, 3);
  assert.equal(current.items.find((line) => line.id === last.id)?.quantity, 1);
});

async function serveItem(itemId: string) {
  const path = `/order-items/${itemId}`;
  for (const status of ['PREPARING', 'READY']) {
    await request(`${path}/status`, { status }, barista.token, 200, 'PATCH');
  }
  await request(`${path}/served`, {}, staff.token);
}

async function unavailableFixture(
  options: {
    withServedCoffee?: boolean;
    fromPreparing?: boolean;
  } = {},
) {
  const row = await table();
  const tea = await runtime.prisma.menuItem.findUniqueOrThrow({
    where: { code: 'ICED-MATCHA-LATTE' },
  });
  const items = [{ menuItemId: tea.id, quantity: 1 }];
  const withServedCoffee = options.withServedCoffee ?? true;
  if (withServedCoffee) {
    const coffee = await runtime.prisma.menuItem.findUniqueOrThrow({
      where: { code: 'CAFFE-AMERICANO' },
    });
    items.push({ menuItemId: coffee.id, quantity: 2 });
  }
  const created = await pending(row.qrCode, items);
  const approved = await request<ApproveOrderResponse>(
    `/orders/${created.request.id}/approve`,
    {},
    staff.token,
  );
  const teaLine = approved.order.items.find(
    (item) => item.menuItemId === tea.id,
  );
  assert.ok(teaLine);
  if (withServedCoffee) {
    const coffeeLine = approved.order.items.find(
      (item) => item.menuItemId !== tea.id,
    );
    assert.ok(coffeeLine);
    await serveItem(coffeeLine.id);
  }
  const teaPath = `/order-items/${teaLine.id}`;
  if (options.fromPreparing) {
    await request(
      `${teaPath}/status`,
      { status: 'PREPARING' },
      barista.token,
      200,
      'PATCH',
    );
  }
  return {
    approved,
    teaLine,
    unavailablePath: `${teaPath}/unavailable`,
    editPath: `/orders/${approved.order.id}/items/${teaLine.id}`,
  };
}

const unavailableReason = 'Hết nguyên liệu';

for (const initialStatus of ['CONFIRMED', 'PREPARING'] as const) {
  test(`PA04 TC-PC-02: reporting a ${initialStatus} item keeps its amount until the customer cancels it`, async () => {
    const { approved, teaLine, unavailablePath, editPath } =
      await unavailableFixture({
        fromPreparing: initialStatus === 'PREPARING',
      });
    const orderPath = `/orders/${approved.order.id}`;

    const invalid = await request<ApiError>(
      unavailablePath,
      { reason: '   ' },
      barista.token,
      400,
    );
    assert.equal(invalid.code, 'VALIDATION_ERROR');
    const before = await request<OrderDto>(
      orderPath,
      undefined,
      undefined,
      200,
      'GET',
      approved.sessionToken,
    );
    assert.equal(
      before.items.find((item) => item.id === teaLine.id)?.status,
      initialStatus,
    );
    assert.equal(before.totalVnd, 215000);

    const reported = await request<OrderItemActionResponse>(
      unavailablePath,
      { reason: `  ${unavailableReason}  ` },
      barista.token,
    );
    assert.equal(reported.item.status, 'UNAVAILABLE');
    assert.equal(reported.item.unavailableReason, unavailableReason);
    const queue = await request<KdsQueueResponse>(
      '/service/kds/queue',
      undefined,
      barista.token,
    );
    assert.equal(
      queue.queue.some((entry) => entry.item.id === teaLine.id),
      false,
    );
    const pendingOrder = await request<OrderDto>(
      orderPath,
      undefined,
      undefined,
      200,
      'GET',
      approved.sessionToken,
    );
    assert.equal(
      pendingOrder.items.find((item) => item.id === teaLine.id)
        ?.unavailableReason,
      unavailableReason,
    );
    assert.equal(
      reported.order.totalVnd,
      215000,
      'reporting must not remove the tea from the total',
    );
    assert.equal(pendingOrder.totalVnd, 215000);
    assert.equal(pendingOrder.paidVnd, 0);
    assert.equal(pendingOrder.remainingVnd, 215000);

    const cancelled = await request<UpdateOrderItemResponse>(
      editPath,
      { cancel: true },
      undefined,
      200,
      'PATCH',
      approved.sessionToken,
    );
    assert.equal(cancelled.item.status, 'CANCELLED');
    assert.equal(cancelled.item.unavailableReason, unavailableReason);
    assert.equal(cancelled.order.totalVnd, 130000);
    assert.equal(cancelled.order.remainingVnd, 130000);
    assert.equal(cancelled.auditLog.actorType, 'CUSTOMER');
    const history = await runtime.prisma.orderItemAuditLog.findMany({
      where: { orderItemId: teaLine.id },
    });
    assert.equal(history.length, initialStatus === 'PREPARING' ? 3 : 2);
    assert.equal(
      history.find((event) => event.action === 'MARK_UNAVAILABLE')?.reason,
      unavailableReason,
    );
    assert.equal(
      history.find((event) => event.action === 'CANCEL')?.actorType,
      'CUSTOMER',
    );
  });
}

test('PA04 TC-TT-07: payment waits for cancellation of the reported item', async () => {
  const { approved, unavailablePath, editPath } = await unavailableFixture();
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const { id: orderId } = approved.order;
  const path = `/orders/${orderId}/invoices`;
  const rejected = await postInvoice<ApiError>(path, {}, { status: 409 });
  assert.equal(rejected.code, 'UNRESOLVED_UNAVAILABLE_ITEMS');
  const before = await request<OrderInvoicesResponse>(
    `/orders/${orderId}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(before.invoices.length, 0);
  assert.equal(before.paidVnd, 0);
  assert.equal(before.remainingVnd, 215000);
  const openOrder = await request<OrderDto>(
    `/orders/${orderId}`,
    undefined,
    staff.token,
  );
  assert.equal(openOrder.status, 'OPEN');

  await request(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  const checkout = await postInvoice<InvoiceCheckoutResponse>(path, {}, {
    status: 201,
  });
  const paid = await postInvoice<CreateInvoiceResponse>(
    `/invoices/${checkout.invoice.id}/confirm`,
    { paymentMethod: 'CASH' },
  );
  assert.equal(paid.invoice.totalVnd, 130000);
  assert.equal(paid.receipt.totalVnd, 130000);
  assert.equal(paid.order.remainingVnd, 0);
  assert.equal(paid.closedSession, true);
});

test('PA04 TC-TT-02: closing without payment waits for cancellation of the reported item', async () => {
  const { approved, unavailablePath, editPath } = await unavailableFixture({
    withServedCoffee: false,
  });
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const closePath = `/sessions/${approved.session.id}/close-empty`;
  const rejected = await request<ApiError>(closePath, {}, staff.token, 409);
  assert.equal(rejected.code, 'UNRESOLVED_UNAVAILABLE_ITEMS');
  const before = await request<OrderDto>(
    `/orders/${approved.order.id}`,
    undefined,
    undefined,
    200,
    'GET',
    approved.sessionToken,
  );
  assert.equal(before.status, 'OPEN');
  assert.equal(before.remainingVnd, 85000);

  await request(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  const closed = await request<CloseEmptySessionResponse>(
    closePath,
    {},
    staff.token,
  );
  assert.equal(closed.session.status, 'CLOSED');
  assert.equal(closed.order?.status, 'CANCELLED');
  assert.equal(closed.order?.totalVnd, 0);
  assert.equal(closed.table.status, 'EMPTY');
  const invoices = await request<OrderInvoicesResponse>(
    `/orders/${approved.order.id}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(invoices.invoices.length, 0);
  assert.equal(invoices.paidVnd, 0);
});

test('PA04 TC-KH-06: the customer confirms cancellation of the reported item', async () => {
  const { approved, unavailablePath, editPath, teaLine } =
    await unavailableFixture({ withServedCoffee: false });
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const denied = await request<ApiError>(
    editPath,
    { cancel: true },
    staff.token,
    403,
    'PATCH',
  );
  assert.equal(denied.code, 'FORBIDDEN');
  assert.equal(
    await runtime.prisma.orderItemAuditLog.count({
      where: { orderItemId: teaLine.id, action: 'CANCEL' },
    }),
    0,
  );
  const cancelled = await request<UpdateOrderItemResponse>(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  assert.equal(cancelled.item.status, 'CANCELLED');
  assert.equal(cancelled.auditLog.actorType, 'CUSTOMER');
});

test('PA04 TC-QT-06: searches open and cancelled orders by exact ID and legacy display code', async () => {
  const manager = await request<LoginResponse>('/auth/login', {
    username: 'manager', password: 'Manager@123',
  });
  const { approved, editPath, teaLine } = await unavailableFixture({ withServedCoffee: false });
  const orderId = approved.order.id;
  const search = (query: Record<string, string>) => request<OrdersReportResponse>(
    `/reports/orders?${new URLSearchParams(query)}`, undefined, manager.token,
  );
  const open = await search({ orderId, status: 'OPEN', tableId: approved.order.tableId });
  assert.equal(open.totalCount, 1);
  assert.equal(open.items[0]?.id, orderId);
  assert.equal(open.items[0]?.totalVnd, 85000);
  assert.deepEqual(await search({ orderId: orderId.slice(0, -1) }), { items: [], totalCount: 0 });
  await request(`/reports/orders?orderId=${orderId}`, undefined, staff.token, 403);
  await request(editPath, { cancel: true }, undefined, 200, 'PATCH', approved.sessionToken);
  await request(`/sessions/${approved.session.id}/close-empty`, {}, staff.token);
  const cancelled = await search({ orderId, status: 'CANCELLED' });
  assert.equal(cancelled.totalCount, 1);
  assert.equal(cancelled.items[0]?.totalVnd, 0);
  assert.deepEqual(await search({ orderId, status: 'OPEN' }), { items: [], totalCount: 0 });
  const details = await request<OrderDetailResponse>(`/reports/orders/${orderId}`, undefined, manager.token);
  assert.equal(details.id, orderId);
  assert.equal(details.lines[0]?.id, teaLine.id);
  assert.equal(details.lines[0]?.unitPriceVnd, 85000);
  assert.equal(details.lines[0]?.status, 'CANCELLED');
  assert.equal(details.invoices.length, 0);

  const legacyTable = await table();
  const legacySession = await runtime.prisma.serviceSession.create({ data: {
    tableId: legacyTable.id, openedByStaffId: staff.user.id, status: 'CLOSED',
    closedByStaffId: staff.user.id, closedAt: new Date(), closeReason: 'EMPTY_OR_ALL_CANCELLED',
  } });
  const legacy = await runtime.prisma.order.create({ data: {
    id: `legacy-${randomUUID()}`, sessionId: legacySession.id,
    tableId: legacyTable.id, tableCode: legacyTable.code, status: 'CANCELLED',
  } });
  const legacyCode = `#${legacy.id.slice(-6).toUpperCase()}`;
  const byCode = await search({ orderId: legacyCode, tableId: legacyTable.id });
  assert.equal(byCode.totalCount, 1);
  assert.equal(byCode.items[0]?.id, legacy.id);
  assert.equal((await search({ orderId: legacy.id })).items[0]?.id, legacy.id);
});

test('PA04 TC-KH-06: cancellation rejects an accompanying edit', async () => {
  const { approved, unavailablePath, editPath, teaLine } =
    await unavailableFixture({ withServedCoffee: false });
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const denied = await request<ApiError>(
    editPath,
    { cancel: true, quantity: 2 },
    undefined,
    400,
    'PATCH',
    approved.sessionToken,
  );
  assert.equal(denied.code, 'VALIDATION_ERROR');
  const persisted = await runtime.prisma.orderItem.findUniqueOrThrow({
    where: { id: teaLine.id },
  });
  assert.equal(persisted.status, 'UNAVAILABLE');
  assert.equal(persisted.quantity, 1);
});

test('PA04 QD-08: a previously closed order preserves its invoice and totals', async () => {
  const { approved, unavailablePath, editPath, teaLine } =
    await unavailableFixture();
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  await request(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  const { id: orderId } = approved.order;
  const billing = new BillingService({
    repository: new PrismaBillingRepository(runtime.prisma),
  });
  const body = { orderId, paymentMethod: 'CASH' } as const;
  const key = randomUUID();
  const paid = await billing.createInvoice(body, staff.user, key);
  // Under the old rule, payment could close an order with an unresolved line.
  await runtime.prisma.orderItem.update({
    where: { id: teaLine.id },
    data: { status: 'UNAVAILABLE' },
  });

  const legacy = await request<OrderDto>(
    `/orders/${orderId}`,
    undefined,
    staff.token,
  );
  assert.equal(legacy.status, 'PAID');
  assert.equal(legacy.totalVnd, 130000);
  assert.equal(legacy.paidVnd, 130000);
  assert.equal(legacy.remainingVnd, 0);
  const history = await request<OrderInvoicesResponse>(
    `/orders/${orderId}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(history.pendingInvoice, null);
  assert.equal(history.invoices.length, 1);
  assert.equal(history.invoices[0].status, 'PAID');
  assert.deepEqual(history.invoices[0].receipt, paid.receipt);
  const replay = await postInvoice<CreateInvoiceResponse>('/invoices', body, {
    key,
    status: 201,
  });
  assert.equal(replay.invoice.id, paid.invoice.id);
  assert.deepEqual(replay.receipt, paid.receipt);

  await runtime.prisma.table.update({
    where: { id: approved.order.tableId },
    data: { name: 'Bàn đổi tên sau khi thu' },
  });
  const manager = await request<LoginResponse>('/auth/login', {
    username: 'manager',
    password: 'Manager@123',
  });
  const details = await request<OrderDetailResponse>(
    `/reports/orders/${orderId}`,
    undefined,
    manager.token,
  );
  assert.equal(details.table.name, 'Bàn đổi tên sau khi thu');
  assert.equal(details.paidVnd, 130000);
  assert.equal(details.invoiceCount, 1);
  assert.equal(details.invoices[0].id, paid.invoice.id);
  assert.deepEqual(details.invoices[0].receipt, paid.receipt);
  const paidDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(paid.invoice.paidAt));
  const report = await request<RevenueReportResponse>(
    `/reports/revenue?from=${paidDay}&to=${paidDay}`,
    undefined,
    manager.token,
  );
  const legacyRevenue = report.orders.find((order) => order.id === orderId);
  assert.equal(legacyRevenue?.collectedVndInPeriod, 130000);
  assert.equal(legacyRevenue.invoiceCount, 1);
});

type PendingInvoice = {
  id: string;
  status: 'PENDING';
  totalVnd: number;
};
type CheckoutResponse = {
  invoice: PendingInvoice;
  order: OrderDto;
  table: TableDto;
};
type CancelCheckoutResponse = Omit<CheckoutResponse, 'invoice'> & {
  invoice: Omit<PendingInvoice, 'status'> & {
    status: 'CANCELLED';
    reason: string;
    cancelledByStaffId: string;
  };
};
type CheckoutHistory = OrderInvoicesResponse & {
  pendingInvoice: PendingInvoice | null;
  cancelledInvoices: CancelCheckoutResponse['invoice'][];
};
type SettlementResponse = CreateInvoiceResponse & {
  invoice: CreateInvoiceResponse['invoice'] & { status: 'PAID' };
};

async function readyToCheckout() {
  const { approved, teaLine } = await unavailableFixture();
  await serveItem(teaLine.id);
  return approved;
}

function postInvoice<T>(
  path: string,
  body: object = {},
  options: { status?: number; key?: string | null; token?: string } = {},
) {
  const { status = 200, key = randomUUID(), token = staff.token } = options;
  return request<T>(
    path,
    body,
    token,
    status,
    'POST',
    undefined,
    key ?? undefined,
  );
}

test('PA04 TC-TT-07: checkout declines an order with an undelivered item', async () => {
  const { approved } = await unavailableFixture();
  const { id } = approved.order;
  const rejected = await postInvoice<ApiError>(
    `/orders/${id}/invoices`,
    {},
    { status: 409 },
  );
  assert.equal(rejected.code, 'INVALID_STATE_TRANSITION');
  const order = await request<OrderDto>(
    `/orders/${id}`,
    undefined,
    staff.token,
  );
  assert.equal(order.status, 'OPEN');
  const history = await request<CheckoutHistory>(
    `/orders/${id}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(history.pendingInvoice, null);
  assert.equal(history.paidVnd, 0);
  assert.equal(history.remainingVnd, 215000);
});

test('PA04 TC-PC-02: checkout waits for resolution of a reported item', async () => {
  const { approved, unavailablePath, editPath } = await unavailableFixture();
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const path = `/orders/${approved.order.id}/invoices`;
  const rejected = await postInvoice<ApiError>(path, {}, { status: 409 });
  assert.equal(rejected.code, 'UNRESOLVED_UNAVAILABLE_ITEMS');
  await request(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  const checkout = await postInvoice<CheckoutResponse>(
    path,
    {},
    { status: 201 },
  );
  assert.equal(checkout.invoice.status, 'PENDING');
  assert.equal(checkout.invoice.totalVnd, 130000);
});

test('PA04 TC-TT-02: checkout locks customer changes until staff cancels it', async () => {
  const { order, sessionToken } = await readyToCheckout();
  const orderPath = `/orders/${order.id}`;
  const historyPath = `${orderPath}/invoices`;
  const key = randomUUID();
  const awaiting = await postInvoice<CheckoutResponse>(
    historyPath,
    {},
    { status: 201, key },
  );
  assert.equal(awaiting.invoice.status, 'PENDING');
  assert.equal(awaiting.invoice.totalVnd, 215000);
  assert.equal(awaiting.order.status, 'PAYMENT_PENDING');
  assert.equal(awaiting.table.status, 'PAYMENT_PENDING');
  assert.equal(awaiting.order.paidVnd, 0);
  assert.ok(awaiting.order.items.every((item) => item.paidQuantity === 0));

  const invalidKey = await postInvoice<ApiError>(
    historyPath,
    {},
    { key: null, status: 400 },
  );
  assert.equal(invalidKey.code, 'VALIDATION_ERROR');
  const denied = await postInvoice<ApiError>(
    historyPath,
    {},
    { token: barista.token, status: 403 },
  );
  assert.equal(denied.code, 'FORBIDDEN');
  const existing = await request<CheckoutHistory>(
    historyPath,
    undefined,
    staff.token,
  );
  assert.equal(existing.pendingInvoice?.id, awaiting.invoice.id);
  assert.equal(existing.invoices.length, 0);
  assert.equal(existing.remainingVnd, 215000);

  const { id: itemId, menuItemId } = order.items[0];
  const addBody = { items: [{ menuItemId, quantity: 1 }] };
  const locked = await request<ApiError>(
    `${orderPath}/items`,
    addBody,
    undefined,
    409,
    'POST',
    sessionToken,
  );
  assert.equal(locked.code, 'ORDER_LOCKED_FOR_PAYMENT');
  for (const body of [{ note: 'Ít đá' }, { cancel: true }]) {
    const rejected = await request<ApiError>(
      `${orderPath}/items/${itemId}`,
      body,
      undefined,
      409,
      'PATCH',
      sessionToken,
    );
    assert.equal(rejected.code, 'ORDER_LOCKED_FOR_PAYMENT');
  }

  const reason = 'Khách muốn gọi thêm';
  const cancelled = await postInvoice<CancelCheckoutResponse>(
    `/invoices/${awaiting.invoice.id}/cancel`,
    { reason },
  );
  assert.equal(cancelled.invoice.status, 'CANCELLED');
  assert.equal(cancelled.invoice.reason, reason);
  assert.equal(cancelled.invoice.cancelledByStaffId, staff.user.id);
  assert.equal(cancelled.order.status, 'OPEN');
  assert.equal(cancelled.table.status, 'OCCUPIED');
  const history = await request<CheckoutHistory>(
    historyPath,
    undefined,
    staff.token,
  );
  assert.equal(history.pendingInvoice, null);
  assert.equal(history.paidVnd, 0);
  assert.equal(history.cancelledInvoices[0]?.id, awaiting.invoice.id);

  const updated = await request<OrderDto>(
    `${orderPath}/items`,
    addBody,
    undefined,
    201,
    'POST',
    sessionToken,
  );
  assert.equal(updated.id, order.id);
  assert.equal(updated.items.length, order.items.length + 1);
  assert.equal(updated.totalVnd, 215000 + order.items[0].unitPriceVnd);
  const replay = await postInvoice<CheckoutResponse>(
    historyPath,
    {},
    { status: 201, key },
  );
  assert.deepEqual(replay, awaiting);
});

test('PA04 TC-TT-02: concurrent checkouts create one pending invoice', async () => {
  const { order } = await readyToCheckout();
  const path = `/api/orders/${order.id}/invoices`;
  const attempts = await Promise.all(
    [randomUUID(), randomUUID()].map((key) =>
      fetch(base + path, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${staff.token}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: '{}',
      }),
    ),
  );
  assert.deepEqual(
    attempts.map((response) => response.status).sort(),
    [201, 409],
  );
  const winner = attempts.find((response) => response.status === 201)!;
  const { invoice } = (await winner.json()) as CheckoutResponse;
  const history = await request<CheckoutHistory>(
    `/orders/${order.id}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(history.pendingInvoice?.id, invoice.id);
  assert.equal(history.invoices.length, 0);
  assert.equal(history.paidVnd, 0);
});

test('PA04 TC-TT-08: confirmation with the same key collects only once', async () => {
  const { order, sessionToken } = await readyToCheckout();
  const historyPath = `/orders/${order.id}/invoices`;
  const checkout = await postInvoice<CheckoutResponse>(
    historyPath,
    {},
    { status: 201 },
  );
  const { id: invoiceId } = checkout.invoice;
  const confirmPath = `/invoices/${invoiceId}/confirm`;
  const key = randomUUID();
  const body = { paymentMethod: 'CASH' };
  const paid = await postInvoice<SettlementResponse>(confirmPath, body, {
    key,
  });
  assert.equal(paid.invoice.id, invoiceId);
  assert.equal(paid.invoice.status, 'PAID');
  assert.equal(paid.receipt.totalVnd, 215000);
  assert.equal(paid.order.status, 'PAID');
  assert.equal(paid.order.remainingVnd, 0);
  assert.ok(
    paid.order.items.every((item) => item.paidQuantity === item.quantity),
  );
  assert.equal(paid.session.status, 'CLOSED');
  assert.equal(paid.table.status, 'EMPTY');
  assert.equal(paid.closedSession, true);
  await request(
    `/orders/${order.id}`,
    undefined,
    undefined,
    403,
    'GET',
    sessionToken,
  );
  assert.deepEqual(
    await postInvoice<SettlementResponse>(confirmPath, body, { key }),
    paid,
  );
  const changed = await postInvoice<ApiError>(
    confirmPath,
    { paymentMethod: 'BANK_TRANSFER' },
    { key, status: 409 },
  );
  assert.equal(changed.code, 'IDEMPOTENCY_CONFLICT');
  const cancelled = await postInvoice<ApiError>(
    `/invoices/${invoiceId}/cancel`,
    { reason: 'Thử hủy sau thu' },
    { status: 409 },
  );
  assert.equal(cancelled.code, 'INVALID_STATE_TRANSITION');
  const history = await request<CheckoutHistory>(
    historyPath,
    undefined,
    staff.token,
  );
  assert.equal(history.pendingInvoice, null);
  assert.equal(history.invoices.length, 1);
  assert.equal(history.invoices[0].id, invoiceId);
  assert.equal(history.paidVnd, 215000);
});

test('PA04 TC-TT-02: legacy payment endpoint rejects a new collection', async () => {
  const { order } = await readyToCheckout();
  const rejected = await postInvoice<ApiError>(
    '/invoices',
    { orderId: order.id, paymentMethod: 'CASH' },
    { status: 409 },
  );
  assert.equal(rejected.code, 'PAYMENT_CONFIRMATION_REQUIRED');
  const history = await request<CheckoutHistory>(
    `/orders/${order.id}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(history.invoices.length, 0);
  assert.equal(history.paidVnd, 0);
  assert.equal(history.pendingInvoice, null);
});

test('PA04 TC-TT-03/07: a 65,000 VND partial payment keeps the session open until the remaining 150,000 VND is paid', async () => {
  const { approved, teaLine, editPath } = await unavailableFixture({
    fromPreparing: true,
  });
  const { order, sessionToken } = approved;
  const coffee = order.items.find((item) => item.id !== teaLine.id)!;
  const orderPath = `/orders/${order.id}`;
  const historyPath = `${orderPath}/invoices`;
  const partial = await postInvoice<InvoiceCheckoutResponse>(
    historyPath,
    { allocations: [{ orderItemId: coffee.id, quantity: 1 }] },
    { status: 201 },
  );
  assert.equal(partial.invoice.status, 'PENDING');
  assert.equal(partial.invoice.totalVnd, 65000);
  assert.deepEqual(
    partial.invoice.allocations.map(
      ({ orderItemId, quantity, unitPriceVnd }) => ({
        orderItemId,
        quantity,
        unitPriceVnd,
      }),
    ),
    [{ orderItemId: coffee.id, quantity: 1, unitPriceVnd: 65000 }],
  );
  assert.equal(partial.order.status, 'PAYMENT_PENDING');
  assert.equal(partial.table.status, 'PAYMENT_PENDING');
  assert.equal(partial.order.totalVnd, 215000);
  assert.equal(partial.order.paidVnd, 0);
  assert.ok(partial.order.items.every((item) => item.paidQuantity === 0));
  for (const body of [{ note: 'Ít đá' }, { cancel: true }]) {
    const locked = await request<ApiError>(
      editPath,
      body,
      undefined,
      409,
      'PATCH',
      sessionToken,
    );
    assert.equal(locked.code, 'ORDER_LOCKED_FOR_PAYMENT');
  }

  const firstPath = `/invoices/${partial.invoice.id}`;
  const cash = { paymentMethod: 'CASH' };
  const key = randomUUID();
  const first = await postInvoice<SettlementResponse>(
    `${firstPath}/confirm`,
    cash,
    { key },
  );
  assert.equal(first.invoice.id, partial.invoice.id);
  assert.equal(first.invoice.status, 'PAID');
  assert.equal(first.receipt.totalVnd, 65000);
  assert.equal(first.receipt.statusLabel, 'Đã thu hóa đơn');
  assert.equal(first.order.status, 'OPEN');
  assert.equal(first.order.paidVnd, 65000);
  assert.equal(first.order.remainingVnd, 150000);
  assert.equal(
    first.order.items.find((item) => item.id === coffee.id)?.paidQuantity,
    1,
  );
  assert.equal(first.table.status, 'OCCUPIED');
  assert.equal(first.session.status, 'OPEN');
  assert.equal(first.closedSession, false);
  assert.deepEqual(
    await postInvoice<SettlementResponse>(`${firstPath}/confirm`, cash, {
      key,
    }),
    first,
  );
  assert.equal(
    (
      await request<OrderDto>(
        orderPath,
        undefined,
        undefined,
        200,
        'GET',
        sessionToken,
      )
    ).status,
    'OPEN',
  );

  const cancelPaid = await postInvoice<ApiError>(
    `${firstPath}/cancel`,
    { reason: 'Khách đổi ý' },
    { status: 409 },
  );
  assert.equal(cancelPaid.code, 'INVALID_STATE_TRANSITION');
  const tooMany = await postInvoice<ApiError>(
    historyPath,
    { allocations: [{ orderItemId: coffee.id, quantity: 2 }] },
    { status: 409 },
  );
  assert.equal(tooMany.code, 'INVALID_STATE_TRANSITION');
  const tooSoon = await postInvoice<ApiError>(historyPath, {}, { status: 409 });
  assert.equal(tooSoon.code, 'INVALID_STATE_TRANSITION');
  const afterRejections = await request<CheckoutHistory>(
    historyPath,
    undefined,
    staff.token,
  );
  assert.equal(afterRejections.paidVnd, 65000);
  assert.equal(afterRejections.remainingVnd, 150000);
  assert.equal(afterRejections.pendingInvoice, null);
  assert.deepEqual(afterRejections.cancelledInvoices, []);
  assert.deepEqual(
    afterRejections.invoices.map((invoice) => invoice.id),
    [first.invoice.id],
  );

  const teaPath = `/order-items/${teaLine.id}`;
  await request(
    `${teaPath}/status`,
    { status: 'READY' },
    barista.token,
    200,
    'PATCH',
  );
  await request(`${teaPath}/served`, {}, staff.token);
  const remainder = await postInvoice<InvoiceCheckoutResponse>(
    historyPath,
    {},
    { status: 201 },
  );
  assert.equal(remainder.invoice.totalVnd, 150000);
  assert.deepEqual(
    new Map(
      remainder.invoice.allocations.map((line) => [
        line.orderItemId,
        line.quantity,
      ]),
    ),
    new Map([
      [coffee.id, 1],
      [teaLine.id, 1],
    ]),
  );
  const final = await postInvoice<SettlementResponse>(
    `/invoices/${remainder.invoice.id}/confirm`,
    {
      paymentMethod: 'BANK_TRANSFER',
    },
  );
  assert.equal(final.receipt.totalVnd, 150000);
  assert.equal(final.receipt.statusLabel, 'Đã thanh toán đủ');
  assert.equal(final.order.status, 'PAID');
  assert.equal(final.order.paidVnd, 215000);
  assert.equal(final.order.remainingVnd, 0);
  assert.ok(
    final.order.items.every((item) => item.paidQuantity === item.quantity),
  );
  assert.equal(final.table.status, 'EMPTY');
  assert.equal(final.session.status, 'CLOSED');
  assert.equal(final.closedSession, true);
  await request(orderPath, undefined, undefined, 403, 'GET', sessionToken);

  const history = await request<CheckoutHistory>(
    historyPath,
    undefined,
    staff.token,
  );
  assert.equal(history.paidVnd, 215000);
  assert.equal(history.pendingInvoice, null);
  assert.equal(history.invoices.length, 2);
  assert.deepEqual(
    new Map(history.invoices.map((invoice) => [invoice.id, invoice.totalVnd])),
    new Map([
      [first.invoice.id, 65000],
      [final.invoice.id, 150000],
    ]),
  );
});

test('PA04 TC-TT-07: partial checkout validates allocations and waits for an unresolved item', async () => {
  const { approved, teaLine, unavailablePath, editPath } =
    await unavailableFixture();
  const coffee = approved.order.items.find((item) => item.id !== teaLine.id)!;
  const path = `/orders/${approved.order.id}/invoices`;
  const coffeeLine = { orderItemId: coffee.id, quantity: 1 };
  for (const body of [
    { allocations: [] },
    { allocations: [coffeeLine, coffeeLine] },
    { allocations: [{ ...coffeeLine, quantity: 0 }] },
    { allocations: [{ ...coffeeLine, quantity: 1.5 }] },
    { allocations: [{ ...coffeeLine, quantity: 101 }] },
    { allocations: [coffeeLine], totalVnd: 1 },
  ]) {
    const invalid = await postInvoice<ApiError>(path, body, { status: 400 });
    assert.equal(invalid.code, 'VALIDATION_ERROR');
  }
  for (const orderItemId of [teaLine.id, randomUUID()]) {
    const invalid = await postInvoice<ApiError>(
      path,
      { allocations: [{ orderItemId, quantity: 1 }] },
      { status: 409 },
    );
    assert.equal(invalid.code, 'INVALID_STATE_TRANSITION');
  }

  const body = { allocations: [coffeeLine] };
  await request(unavailablePath, { reason: unavailableReason }, barista.token);
  const blocked = await postInvoice<ApiError>(path, body, { status: 409 });
  assert.equal(blocked.code, 'UNRESOLVED_UNAVAILABLE_ITEMS');
  const history = await request<CheckoutHistory>(path, undefined, staff.token);
  assert.equal(history.totalVnd, 215000);
  assert.equal(history.paidVnd, 0);
  assert.equal(history.pendingInvoice, null);
  assert.deepEqual(history.invoices, []);

  await request(
    editPath,
    { cancel: true },
    undefined,
    200,
    'PATCH',
    approved.sessionToken,
  );
  const allowed = await postInvoice<InvoiceCheckoutResponse>(path, body, {
    status: 201,
  });
  assert.equal(allowed.invoice.totalVnd, 65000);
  assert.equal(allowed.order.totalVnd, 130000);
});

test('PA04 TC-TT-08: two servers attempting the same partial allocation reserve it only once', async () => {
  const manager = await request<LoginResponse>('/auth/login', {
    username: 'manager',
    password: 'Manager@123',
  });
  const credentials = {
    username: `split-${randomUUID().slice(0, 8)}`,
    password: 'Testing@123',
  };
  const account = await request<{ id: string }>(
    '/admin/accounts',
    {
      ...credentials,
      fullName: 'Second cashier',
      role: 'SERVER',
      isActive: true,
    },
    manager.token,
    201,
  );
  try {
    const second = await request<LoginResponse>('/auth/login', credentials);
    const { approved, teaLine } = await unavailableFixture();
    const coffee = approved.order.items.find((item) => item.id !== teaLine.id)!;
    const path = `/orders/${approved.order.id}/invoices`;
    const body = { allocations: [{ orderItemId: coffee.id, quantity: 1 }] };
    const attempts = await Promise.all(
      [staff, second].map(({ token }) =>
        fetch(base + '/api' + path, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': randomUUID(),
          },
          body: JSON.stringify(body),
        }),
      ),
    );
    const results = await Promise.all(
      attempts.map(async (response) => ({
        status: response.status,
        body: await response.json(),
      })),
    );
    assert.deepEqual(
      results.map((result) => result.status).sort(),
      [201, 409],
      JSON.stringify(results),
    );
    const winner = results.find((result) => result.status === 201)!
      .body as InvoiceCheckoutResponse;
    const history = await request<CheckoutHistory>(
      path,
      undefined,
      staff.token,
    );
    assert.equal(history.pendingInvoice?.id, winner.invoice.id);
    assert.equal(winner.invoice.totalVnd, 65000);
    assert.equal(history.paidVnd, 0);
    assert.deepEqual(history.invoices, []);
  } finally {
    await runtime.prisma.staffAccount.delete({ where: { id: account.id } });
  }
});

test('PA04 TC-TT-08: the same partial checkout key accepts reordered allocations and rejects changed quantity', async () => {
  const { order } = await readyToCheckout();
  const path = `/orders/${order.id}/invoices`;
  const allocations = order.items.map((item) => ({
    orderItemId: item.id,
    quantity: 1,
  }));
  const key = randomUUID();
  const pending = await postInvoice<InvoiceCheckoutResponse>(
    path,
    { allocations },
    { status: 201, key },
  );
  assert.equal(pending.invoice.totalVnd, 150000);
  assert.deepEqual(
    await postInvoice<InvoiceCheckoutResponse>(
      path,
      { allocations: [...allocations].reverse() },
      { status: 201, key },
    ),
    pending,
  );
  const changed = allocations.map((entry) => ({
    ...entry,
    quantity: order.items.find((item) => item.id === entry.orderItemId)!
      .quantity,
  }));
  const conflict = await postInvoice<ApiError>(
    path,
    { allocations: changed },
    { status: 409, key },
  );
  assert.equal(conflict.code, 'IDEMPOTENCY_CONFLICT');
  const history = await request<OrderInvoicesResponse>(
    path,
    undefined,
    staff.token,
  );
  assert.deepEqual(history.pendingInvoice, pending.invoice);
  assert.equal(history.paidVnd, 0);
  assert.deepEqual(history.invoices, []);
});

test('PA04 TC-QT-02/07: posts split receipts on their Vietnam payment dates and completes the order once', async (context) => {
  const manager = await request<LoginResponse>('/auth/login', {
    username: 'manager',
    password: 'Manager@123',
  });
  const firstDay = '2026-12-20';
  const finalDay = '2026-12-21';
  const orderDay = '2026-12-19';
  const report = (from: string, to = from) =>
    request<RevenueReportResponse>(
      `/reports/revenue?from=${from}&to=${to}`,
      undefined,
      manager.token,
    );
  const baseline = await report(firstDay, finalDay);
  const { order } = await readyToCheckout();
  await runtime.prisma.order.update({
    where: { id: order.id },
    data: { createdAt: new Date(`${orderDay}T12:00:00+07:00`) },
  });
  const coffee = order.items.find((item) => item.unitPriceVnd === 65000);
  assert.ok(coffee);
  const allocations = [{ orderItemId: coffee.id, quantity: 1 }];
  let paidAt = Date.parse(`${firstDay}T23:59:59.999+07:00`);
  const billing = new BillingService({
    repository: new PrismaBillingRepository(runtime.prisma),
    now: () => paidAt,
  });

  const cancelled = await billing.checkoutOrder(
    order.id,
    staff.user,
    randomUUID(),
    allocations,
  );
  assert.deepEqual(await report(firstDay, finalDay), baseline);
  await billing.cancelCheckout(
    cancelled.invoice.id,
    'Khách muốn chốt lại',
    staff.user,
    randomUUID(),
  );
  assert.deepEqual(await report(firstDay, finalDay), baseline);

  const partial = await billing.checkoutOrder(
    order.id,
    staff.user,
    randomUUID(),
    allocations,
  );
  const firstKey = randomUUID();
  const first = await billing.confirmCheckout(
    partial.invoice.id,
    'CASH',
    staff.user,
    firstKey,
  );
  assert.equal(first.invoice.paidAt, '2026-12-20T16:59:59.999Z');
  assert.equal(first.invoice.totalVnd, 65000);
  assert.equal(first.closedSession, false);
  const whileOpen = await report(firstDay);
  const openEntry = whileOpen.orders.find((item) => item.id === order.id);
  assert.equal(openEntry?.status, 'OPEN');
  assert.equal(openEntry.paidVnd, 65000);
  assert.equal(openEntry.collectedVndInPeriod, 65000);
  assert.equal(openEntry.invoiceCount, 1);
  assert.equal(whileOpen.totalRevenueVnd, baseline.daily[0].revenueVnd + 65000);
  assert.equal(whileOpen.paymentCount, baseline.daily[0].paymentCount + 1);
  assert.equal(
    whileOpen.completedOrderCount,
    baseline.daily[0].completedOrderCount,
  );

  const remainder = await billing.checkoutOrder(
    order.id,
    staff.user,
    randomUUID(),
  );
  paidAt = Date.parse(`${finalDay}T00:00:00.000+07:00`);
  const final = await billing.confirmCheckout(
    remainder.invoice.id,
    'BANK_TRANSFER',
    staff.user,
    randomUUID(),
  );
  assert.equal(final.invoice.paidAt, '2026-12-20T17:00:00.000Z');
  assert.equal(final.invoice.totalVnd, 150000);
  assert.equal(final.closedSession, true);
  assert.deepEqual(
    await billing.confirmCheckout(
      partial.invoice.id,
      'CASH',
      staff.user,
      firstKey,
    ),
    first,
  );

  const bothDays = await report(firstDay, finalDay);
  assert.equal(bothDays.timezone, '+07:00');
  assert.equal(bothDays.totalRevenueVnd, baseline.totalRevenueVnd + 215000);
  assert.equal(bothDays.paymentCount, baseline.paymentCount + 2);
  assert.equal(bothDays.completedOrderCount, baseline.completedOrderCount + 1);
  assert.deepEqual(bothDays.daily, [
    {
      date: firstDay,
      revenueVnd: baseline.daily[0].revenueVnd + 65000,
      paymentCount: baseline.daily[0].paymentCount + 1,
      completedOrderCount: baseline.daily[0].completedOrderCount,
    },
    {
      date: finalDay,
      revenueVnd: baseline.daily[1].revenueVnd + 150000,
      paymentCount: baseline.daily[1].paymentCount + 1,
      completedOrderCount: baseline.daily[1].completedOrderCount + 1,
    },
  ]);
  const closedEntry = bothDays.orders.find((item) => item.id === order.id);
  assert.equal(closedEntry?.status, 'PAID');
  assert.equal(closedEntry.paidVnd, 215000);
  assert.equal(closedEntry.collectedVndInPeriod, 215000);
  assert.equal(closedEntry.invoiceCount, 2);
  for (const [day, amount] of [
    [firstDay, 65000],
    [finalDay, 150000],
  ] as const) {
    const oneDay = await report(day);
    const entry = oneDay.orders.find((item) => item.id === order.id);
    assert.equal(entry?.collectedVndInPeriod, amount);
    assert.equal(entry.paidVnd, 215000);
    assert.equal(entry.invoiceCount, 1);
  }

  const details = await request<OrderDetailResponse>(
    `/reports/orders/${order.id}`,
    undefined,
    manager.token,
  );
  assert.deepEqual(
    details.invoices.map(({ id, totalVnd }) => ({ id, totalVnd })),
    [
      { id: first.invoice.id, totalVnd: 65000 },
      { id: final.invoice.id, totalVnd: 150000 },
    ],
  );
  const listOn = (day: string) =>
    request<OrdersReportResponse>(
      `/reports/orders?from=${day}&to=${day}&tableId=${order.tableId}`,
      undefined,
      manager.token,
    );
  assert.deepEqual(
    (await listOn(orderDay)).items.map((item) => item.id),
    [order.id],
  );
  assert.deepEqual((await listOn(finalDay)).items, []);
  const exact = await request<OrdersReportResponse>(
    `/reports/orders?${new URLSearchParams({ orderId: order.id, from: orderDay, to: orderDay, status: 'PAID', tableId: order.tableId })}`,
    undefined,
    manager.token,
  );
  assert.equal(exact.totalCount, 1);
  assert.equal(exact.items[0]?.id, order.id);
  assert.equal(exact.items[0]?.paidVnd, 215000);
  assert.equal(exact.items[0]?.invoiceCount, 2);
  const empty = await report('2000-01-01');
  assert.equal(empty.totalRevenueVnd, 0);
  assert.equal(empty.paymentCount, 0);
  assert.equal(empty.completedOrderCount, 0);
  assert.deepEqual(empty.orders, []);
  const backwards = await request<ApiError>(
    `/reports/revenue?from=${finalDay}&to=${firstDay}`,
    undefined,
    manager.token,
    400,
  );
  assert.equal(backwards.code, 'VALIDATION_ERROR');
  context.diagnostic(
    `Order ${order.id}: ${first.invoice.id} collected 65000 on ${firstDay}; ${final.invoice.id} collected 150000 on ${finalDay}`,
  );
});

type FinalPendingRequest = Omit<PendingOrderRequestDto, 'status'> &
  (
    | { status: 'REJECTED'; rejectionReason: string }
    | { status: 'CANCELLED'; rejectionReason?: never }
  );

async function pendingDecisionFixture() {
  const row = await table();
  const dish = await runtime.prisma.menuItem.findUniqueOrThrow({
    where: { code: 'CAFFE-AMERICANO' },
  });
  const created = await pending(row.qrCode, [
    { menuItemId: dish.id, quantity: 1 },
  ]);
  return { row, dish, created };
}

function readPendingOrder<T>(id: string, token: string, status = 200) {
  return request<T>(
    `/order-requests/${id}`,
    undefined,
    undefined,
    status,
    'GET',
    undefined,
    undefined,
    token,
  );
}

test('PA04 TC-TT-05: rejecting a pending request requires a valid reason from the server role', async () => {
  const { created } = await pendingDecisionFixture();
  const { id } = created.request;
  const path = `/orders/${id}/cancel`;
  await request(path, { reason: 'Khách đổi ý' }, barista.token, 403);
  for (const body of [
    {},
    { reason: '   ' },
    { reason: 'a'.repeat(1001) },
    { reason: 123 },
    { reason: 'Khách đổi ý', extra: true },
  ]) {
    const invalid = await request<ApiError>(path, body, staff.token, 400);
    assert.equal(invalid.code, 'VALIDATION_ERROR');
    const unchanged = await readPendingOrder<{
      mode: string;
      request: PendingOrderRequestDto;
    }>(id, created.pendingToken);
    assert.equal(unchanged.mode, 'PENDING');
    assert.deepEqual(unchanged.request, created.request);
  }
  const result = await request<{ request: FinalPendingRequest }>(
    path,
    {
      reason: 'Khách đổi ý',
    },
    staff.token,
  );
  assert.equal(result.request.status, 'REJECTED');
});

test('PA04 TC-TT-05: rejection is recoverable by its guest and does not create an order or KDS entry', async () => {
  const { row, dish, created } = await pendingDecisionFixture();
  const otherGuest = await pending(row.qrCode, [
    { menuItemId: dish.id, quantity: 1 },
  ]);
  const { id } = created.request;
  const path = `/orders/${id}/cancel`;
  const reason = 'Khách đổi ý';
  const result = await request<{ request: FinalPendingRequest }>(
    path,
    { reason: `  ${reason}  ` },
    staff.token,
  );
  assert.equal(result.request.id, id);
  assert.equal(result.request.status, 'REJECTED');
  assert.equal(result.request.rejectionReason, reason);
  assert.deepEqual(await readPendingOrder(id, created.pendingToken), {
    mode: 'REJECTED',
    request: result.request,
  });
  const denied = await readPendingOrder<ApiError>(
    id,
    otherGuest.pendingToken,
    403,
  );
  assert.equal(denied.code, 'SESSION_ACCESS_DENIED');
  assert.equal(JSON.stringify(denied).includes(reason), false);
  assert.deepEqual(await request(path, { reason }, staff.token), result);
  await request(path, { reason: 'Khách đã rời quán' }, staff.token, 409);
  const approval = await request<ApiError>(
    `/orders/${id}/approve`,
    {},
    staff.token,
    409,
  );
  assert.equal(approval.code, 'REQUEST_ALREADY_PROCESSED');
  assert.deepEqual(await readPendingOrder(id, created.pendingToken), {
    mode: 'REJECTED',
    request: result.request,
  });

  const pos = await request<PosOverviewResponse>(
    '/service/pos/overview',
    undefined,
    staff.token,
  );
  assert.deepEqual(
    pos.pendingRequests
      .filter((item) => item.tableId === row.id)
      .map((item) => item.id),
    [otherGuest.request.id],
  );
  assert.equal(
    pos.tables.find((table) => table.id === row.id)?.status,
    'EMPTY',
  );
  const queue = await request<KdsQueueResponse>(
    '/service/kds/queue',
    undefined,
    barista.token,
  );
  assert.equal(
    [...queue.queue, ...queue.ready].some((item) => item.tableId === row.id),
    false,
  );
  assert.equal(
    await runtime.prisma.order.count({ where: { tableId: row.id } }),
    0,
  );
  assert.equal(
    await runtime.prisma.serviceSession.count({ where: { tableId: row.id } }),
    0,
  );
});

test('PA04 TC-KH-05: a guest can reload or repeat their own cancellation', async () => {
  const { row, created } = await pendingDecisionFixture();
  const { id } = created.request;
  const path = `/orders/${id}/cancel`;
  await request(
    path,
    {},
    undefined,
    403,
    'POST',
    undefined,
    undefined,
    randomUUID(),
  );
  await request(
    path,
    { reason: 'Khách đổi ý' },
    undefined,
    400,
    'POST',
    undefined,
    undefined,
    created.pendingToken,
  );
  const cancelled = await request<{ request: FinalPendingRequest }>(
    path,
    {},
    undefined,
    200,
    'POST',
    undefined,
    undefined,
    created.pendingToken,
  );
  assert.equal(cancelled.request.status, 'CANCELLED');
  assert.equal(cancelled.request.rejectionReason, undefined);
  assert.deepEqual(await readPendingOrder(id, created.pendingToken), {
    mode: 'CANCELLED',
    request: cancelled.request,
  });
  assert.deepEqual(
    await request(
      path,
      {},
      undefined,
      200,
      'POST',
      undefined,
      undefined,
      created.pendingToken,
    ),
    cancelled,
  );
  const denied = await request<ApiError>(
    `/orders/${id}/approve`,
    {},
    staff.token,
    409,
  );
  assert.equal(denied.code, 'REQUEST_ALREADY_PROCESSED');
  assert.equal(
    await runtime.prisma.order.count({ where: { tableId: row.id } }),
    0,
  );
});

for (const actor of ['SERVER', 'CUSTOMER'] as const) {
  test(`PA04 TC-TT-05/TC-KH-05: approval and ${actor} cancellation have one final outcome`, async () => {
    const { row, created } = await pendingDecisionFixture();
    const { id } = created.request;
    const approvePath = `/orders/${id}/approve`;
    const cancelPath = `/orders/${id}/cancel`;
    const body = actor === 'SERVER' ? { reason: 'Khách đổi ý' } : {};
    const cancelHeaders: Record<string, string> =
      actor === 'SERVER'
        ? { Authorization: `Bearer ${staff.token}` }
        : { 'x-pending-token': created.pendingToken };
    const [approval, cancellation] = await Promise.all([
      fetch(base + '/api' + approvePath, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staff.token}`,
        },
        body: '{}',
      }),
      fetch(base + '/api' + cancelPath, {
        method: 'POST',
        headers: new Headers({
          'Content-Type': 'application/json',
          ...cancelHeaders,
        }),
        body: JSON.stringify(body),
      }),
    ]);
    await Promise.all([approval.json(), cancellation.json()]);
    assert.deepEqual([approval.status, cancellation.status].sort(), [200, 409]);
    if (approval.ok) {
      const conflict = await request<ApiError>(
        cancelPath,
        body,
        actor === 'SERVER' ? staff.token : undefined,
        409,
        'POST',
        undefined,
        undefined,
        actor === 'CUSTOMER' ? created.pendingToken : undefined,
      );
      assert.equal(conflict.code, 'REQUEST_ALREADY_PROCESSED');
      const approved = await readPendingOrder<
        ApproveOrderResponse & { mode: string }
      >(id, created.pendingToken);
      assert.equal(approved.mode, 'APPROVED');
      assert.equal(approved.order.items.length, 1);
      assert.equal(
        await runtime.prisma.order.count({ where: { tableId: row.id } }),
        1,
      );
    } else {
      const conflict = await request<ApiError>(
        approvePath,
        {},
        staff.token,
        409,
      );
      assert.equal(conflict.code, 'REQUEST_ALREADY_PROCESSED');
      const final = await readPendingOrder<{
        mode: string;
        request: FinalPendingRequest;
      }>(id, created.pendingToken);
      const expected = actor === 'SERVER' ? 'REJECTED' : 'CANCELLED';
      assert.equal(final.mode, expected);
      assert.equal(final.request.status, expected);
      assert.equal(
        await runtime.prisma.order.count({ where: { tableId: row.id } }),
        0,
      );
    }
  });
}

test('PA04 TC-KH-05: cancellation starts a new lookup TTL and an untouched request expires', async () => {
  const row = await table();
  const dish = await runtime.prisma.menuItem.findUniqueOrThrow({
    where: { code: 'CAFFE-AMERICANO' },
  });
  let now = Date.now();
  const flow = new ServiceFlow({
    repository: new PrismaServiceRepository(runtime.prisma),
    pendingStore: new InMemoryPendingStore(2, () => now),
    pendingTtlSeconds: 2,
    now: () => now,
  });
  const order = {
    qrCode: row.qrCode,
    items: [{ menuItemId: dish.id, quantity: 1 }],
  };
  const cancelled = (await flow.createOrder(order)).payload;
  const untouched = (await flow.createOrder(order)).payload;
  assert.equal(cancelled.mode, 'PENDING');
  assert.equal(untouched.mode, 'PENDING');
  now += 1500;
  const decision = await flow.cancelPendingRequest(cancelled.request.id, {
    pendingToken: cancelled.pendingToken,
  });
  now += 500;
  await assert.rejects(
    flow.getRequestStatus(untouched.request.id, untouched.pendingToken),
    {
      statusCode: 410,
      code: 'REQUEST_EXPIRED',
    },
  );
  assert.deepEqual(
    await flow.getRequestStatus(cancelled.request.id, cancelled.pendingToken),
    {
      mode: 'CANCELLED',
      request: decision.request,
    },
  );
  now += 1499;
  await flow.getRequestStatus(cancelled.request.id, cancelled.pendingToken);
  now += 1;
  await assert.rejects(
    flow.getRequestStatus(cancelled.request.id, cancelled.pendingToken),
    {
      statusCode: 410,
      code: 'REQUEST_EXPIRED',
    },
  );
});

test('logout disconnects only its own session and preserves other staff realtime', async () => {
  const first = await login(),
    second = await login();
  const connect = async (token: string) => {
    const socket = io(base, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    const ack = await socket
      .timeout(2000)
      .emitWithAck('room:join', { room: 'pos' });
    assert.equal(ack.ok, true);
    return socket;
  };
  const [a, b] = await Promise.all([
    connect(first.token),
    connect(second.token),
  ]);
  try {
    const disconnected = new Promise((resolve) =>
      a.once('disconnect', resolve),
    );
    await request('/auth/logout', {}, first.token, 204);
    await disconnected;
    await request('/auth/me', undefined, first.token, 401);
    await request('/auth/me', undefined, second.token);
    assert.equal(b.connected, true);
    const received = b.timeout(2000).emitWithAck('room:join', { room: 'pos' });
    assert.equal((await received).ok, true);
    const event = new Promise<{ request: { id: string } }>((resolve) =>
      b.once('order:pending', resolve),
    );
    const id = randomUUID();
    runtime.gateway.publisher.emitOrderPending({
      id,
      tableId: 'test',
      tableCode: 'test',
      status: 'PENDING',
      items: [],
      totalVnd: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });
    assert.equal((await event).request.id, id);
  } finally {
    a.disconnect();
    b.disconnect();
  }
});

test('one failed account cannot lock out another account behind the same proxy', async () => {
  const username = 'unknown-' + randomUUID();
  for (let index = 0; index < 11; index++)
    await request(
      '/auth/login',
      { username, password: 'wrong' },
      undefined,
      index < 10 ? 401 : 429,
    );
  const manager = await request<LoginResponse>('/auth/login', {
    username: 'manager',
    password: 'Manager@123',
  });
  assert.equal(manager.user.role, 'MANAGER');
  // A caller cannot bypass this account's bucket by inventing a forwarding header.
  const spoofed = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': '203.0.113.8',
    },
    body: JSON.stringify({ username, password: 'wrong' }),
  });
  assert.equal(spoofed.status, 429);
});
