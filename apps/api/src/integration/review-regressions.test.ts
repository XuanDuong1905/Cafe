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
  ApiError,
} from '@cafe/contracts';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Run with the isolated integration runner');
const runtime = createApplication();
let base = '';
let staff: LoginResponse;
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
