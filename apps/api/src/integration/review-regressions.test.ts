import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { Redis } from 'ioredis';
import { createApplication } from '../app.js';
import { ServiceFlow } from '../modules/service/service.js';
import { PrismaServiceRepository } from '../modules/service/prisma-repository.js';
import {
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
  KdsQueueResponse,
  OrderInvoicesResponse,
  OrderItemActionResponse,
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
): Promise<T> {
  const response = await fetch(base + '/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(session ? { 'x-session-token': session } : {}),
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
  await request(`/orders/${extra.request.id}/cancel`, {}, staff.token);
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

async function unavailableFixture(
  options: {
    withServedCoffee?: boolean;
    fromPreparing?: boolean;
  } = {},
) {
  const row = await table();
  const tea = await runtime.prisma.menuItem.findUniqueOrThrow({
    where: { code: 'TRA-DAO' },
  });
  const items = [{ menuItemId: tea.id, quantity: 1 }];
  const withServedCoffee = options.withServedCoffee ?? true;
  if (withServedCoffee) {
    const coffee = await runtime.prisma.menuItem.findUniqueOrThrow({
      where: { code: 'CA-PHE-SUA' },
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
    const coffeePath = `/order-items/${coffeeLine.id}`;
    for (const status of ['PREPARING', 'READY']) {
      await request(
        `${coffeePath}/status`,
        { status },
        barista.token,
        200,
        'PATCH',
      );
    }
    await request(`${coffeePath}/served`, {}, staff.token);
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
    assert.equal(before.totalVnd, 95000);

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
      95000,
      'reporting must not remove the tea from the total',
    );
    assert.equal(pendingOrder.totalVnd, 95000);
    assert.equal(pendingOrder.paidVnd, 0);
    assert.equal(pendingOrder.remainingVnd, 95000);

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
    assert.equal(cancelled.order.totalVnd, 60000);
    assert.equal(cancelled.order.remainingVnd, 60000);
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
  const body = { orderId, paymentMethod: 'CASH' };
  const rejected = await request<ApiError>('/invoices', body, staff.token, 409);
  assert.equal(rejected.code, 'UNRESOLVED_UNAVAILABLE_ITEMS');
  const before = await request<OrderInvoicesResponse>(
    `/orders/${orderId}/invoices`,
    undefined,
    staff.token,
  );
  assert.equal(before.invoices.length, 0);
  assert.equal(before.paidVnd, 0);
  assert.equal(before.remainingVnd, 95000);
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
  const paid = await request<CreateInvoiceResponse>(
    '/invoices',
    body,
    staff.token,
    201,
  );
  assert.equal(paid.invoice.totalVnd, 60000);
  assert.equal(paid.receipt.totalVnd, 60000);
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
  assert.equal(before.remainingVnd, 35000);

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
  const paid = await request<CreateInvoiceResponse>(
    '/invoices',
    { orderId, paymentMethod: 'CASH' },
    staff.token,
    201,
  );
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
  assert.equal(legacy.totalVnd, 60000);
  assert.equal(legacy.paidVnd, 60000);
  assert.equal(legacy.remainingVnd, 0);
  const history = await request<OrderInvoicesResponse>(
    `/orders/${orderId}/invoices`,
    undefined,
    staff.token,
  );
  assert.deepEqual(history.invoices[0].receipt, paid.receipt);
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
