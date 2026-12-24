import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import type {
  ApproveOrderResponse,
  CreateInvoiceResponse,
  InvoiceCheckoutResponse,
  CreateOrderResponse,
  KdsQueueResponse,
  LoginResponse,
  MenuResponse,
  OrderDetailResponse,
  OrderInvoicesResponse,
  TableDto,
  AccountDto,
  OrderDto,
  PosOverviewResponse,
  RevenueReportResponse,
  SocketRoomJoinPayload,
  TableAccessResponse,
} from '@cafe/contracts';
import { createApplication } from '../app.js';
import { Redis } from 'ioredis';
import {
  RedisPendingStore,
  REDIS_KEYS,
  type StoredPendingRequest,
} from '../modules/service/pending-store.js';
import { PrismaServiceRepository } from '../modules/service/prisma-repository.js';
import { ServiceFlow } from '../modules/service/service.js';
import { NOOP_SERVICE_EVENT_PUBLISHER } from '../modules/service/events.js';

const runtime = createApplication();
let base = '';
const sockets: Socket[] = [];
let server: LoginResponse, barista: LoginResponse, manager: LoginResponse;
async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    session?: string;
    pending?: string;
    key?: string;
    status?: number;
  } = {},
): Promise<T> {
  const response = await fetch(`${base}/api${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.session ? { 'x-session-token': options.session } : {}),
      ...(options.pending ? { 'x-pending-token': options.pending } : {}),
      ...(options.key ? { 'Idempotency-Key': options.key } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  assert.equal(
    response.status,
    options.status ?? 200,
    `${options.method || 'GET'} ${path}: ${text}`,
  );
  return text ? (JSON.parse(text) as T) : (undefined as T);
}
function startCheckout(orderId: string, token: string) {
  return request<InvoiceCheckoutResponse>(`/orders/${orderId}/invoices`, {
    method: 'POST', token, body: {}, key: randomUUID(), status: 201,
  });
}

async function socket(token?: string) {
  const client = io(base, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    reconnection: false,
  });
  sockets.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('connect', resolve);
    client.once('connect_error', reject);
  });
  return client;
}
async function join(client: Socket, payload: SocketRoomJoinPayload) {
  return client.timeout(3000).emitWithAck('room:join', payload) as Promise<{
    ok: boolean;
  }>;
}
before(async () => {
  await new Promise<void>((resolve) =>
    runtime.server.listen(0, '127.0.0.1', resolve),
  );
  base = `http://127.0.0.1:${(runtime.server.address() as { port: number }).port}`;
  server = await request('/auth/login', {
    method: 'POST',
    body: { username: 'server', password: 'Server@123' },
  });
  barista = await request('/auth/login', {
    method: 'POST',
    body: { username: 'barista', password: 'Barista@123' },
  });
  manager = await request('/auth/login', {
    method: 'POST',
    body: { username: 'manager', password: 'Manager@123' },
  });
});
after(async () => {
  for (const client of sockets) client.disconnect();
  await runtime.close();
});

test('backend handoff: remember login, catalog flags, separate notes, confirmed cancellation, receipt snapshot and reconciliation', async () => {
  const suffix = randomUUID();
  const dish = await request<MenuResponse['items'][number]>(
    '/admin/menu-items',
    {
      method: 'POST',
      token: manager.token,
      status: 201,
      body: {
        name: 'Handoff drink',
        categoryId: (await request<MenuResponse>('/menu')).items[0].categoryId,
        priceVnd: 23000,
      },
    },
  );
  const table = await request<TableDto>('/admin/tables', {
    method: 'POST',
    token: manager.token,
    status: 201,
    body: {
      code: `H-${suffix}`,
      name: 'Snapshot table',
      area: 'Test',
      qrCode: `QR-${suffix}`,
      operationalStatus: 'ACTIVE',
    },
  });
  const account = await request<AccountDto>('/admin/accounts', {
    method: 'POST',
    token: manager.token,
    status: 201,
    body: {
      username: `handoff-${suffix}`,
      fullName: 'Snapshot cashier',
      password: 'Handoff@123',
      role: 'SERVER',
    },
  });
  let orderId: string | undefined;
  let requestId: string | undefined;
  try {
    const credentials = {
      username: account.username,
      password: 'Handoff@123',
      keepSignedIn: true,
    };
    await request('/auth/login', {
      method: 'POST',
      body: { ...credentials, password: 'wrong' },
      status: 401,
    });
    const login = await request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: credentials,
    });
    assert.equal(login.user.isActive, true);
    assert.equal(login.accessToken, login.token);
    const sevenDays = Date.parse(login.expiresAt) - Date.now();
    assert.ok(sevenDays > 7 * 86400_000 - 20_000 && sevenDays <= 7 * 86400_000);
    const twelveHours = Date.parse(server.expiresAt) - Date.now();
    assert.ok(
      twelveHours > 12 * 3600_000 - 60_000 && twelveHours <= 12 * 3600_000,
    );
    await request('/reports/orders/not-found', {
      token: login.accessToken,
      status: 403,
    });
    await request('/reports/orders/not-found', {
      token: manager.token,
      status: 404,
    });
    const publicTables = await request<{ items: TableDto[] }>('/tables');
    assert.ok(publicTables.items.some((item) => item.id === table.id));
    assert.equal(
      'hasOpenSession' in
        publicTables.items.find((item) => item.id === table.id)!,
      false,
    );
    let adminDishes = await request<MenuResponse>('/admin/menu-items', {
      token: manager.token,
    });
    assert.equal(
      adminDishes.items.find((item) => item.id === dish.id)?.hasTransactions,
      false,
    );
    const pending = await request<CreateOrderResponse>('/orders', {
      method: 'POST',
      status: 202,
      body: {
        qrCode: table.qrCode,
        items: [
          { menuItemId: dish.id, quantity: 1, note: 'Ít đá' },
          { menuItemId: dish.id, quantity: 1, note: 'Không đường' },
        ],
      },
    });
    assert.equal(pending.mode, 'PENDING');
    if (pending.mode !== 'PENDING') return;
    requestId = pending.request.id;
    const approved = await request<ApproveOrderResponse>(
      `/orders/${pending.request.id}/approve`,
      { method: 'POST', token: login.accessToken, body: {}, key: randomUUID() },
    );
    orderId = approved.order.id;
    assert.equal(approved.order.items.length, 2);
    assert.deepEqual(
      approved.order.items.map((item) => item.note).sort(),
      ['Ít đá', 'Không đường'].sort(),
    );
    assert.equal(
      await runtime.prisma.orderItem.count({ where: { orderId } }),
      2,
    );
    const queue = await request<KdsQueueResponse>('/service/kds/queue', {
      token: barista.token,
    });
    assert.equal(
      queue.queue.filter((entry) => entry.orderId === orderId).length,
      2,
    );
    adminDishes = await request<MenuResponse>('/admin/menu-items', {
      token: manager.token,
    });
    assert.equal(
      adminDishes.items.find((item) => item.id === dish.id)?.hasTransactions,
      true,
    );
    const adminTables = await request<{ items: TableDto[] }>('/admin/tables', {
      token: manager.token,
    });
    assert.equal(
      adminTables.items.find((item) => item.id === table.id)?.hasOpenSession,
      true,
    );
    const deletion = await request<{ code: string }>(
      `/admin/menu-items/${dish.id}`,
      { method: 'DELETE', token: manager.token, status: 409 },
    );
    assert.equal(deletion.code, 'MENU_ITEM_HAS_TRANSACTIONS');
    const disable = await request<{ code: string }>(
      `/admin/tables/${table.id}`,
      {
        method: 'PATCH',
        token: manager.token,
        body: { operationalStatus: 'INACTIVE' },
        status: 409,
      },
    );
    assert.equal(disable.code, 'TABLE_HAS_OPEN_SESSION');
    const [served, unavailable] = approved.order.items;
    await request(`/order-items/${unavailable.id}/unavailable`, {
      method: 'POST',
      token: barista.token,
      body: { reason: 'Hết nguyên liệu' },
    });
    const current = await request<OrderDto>(`/orders/${orderId}`, {
      session: approved.sessionToken,
    });
    assert.equal(current.totalVnd, 46000);
    await request(`/orders/${orderId}/invoices`, {
      method: 'POST',
      token: login.accessToken,
      body: {},
      key: randomUUID(),
      status: 409,
    });
    for (const status of ['PREPARING', 'READY'])
      await request(`/order-items/${served.id}/status`, {
        method: 'PATCH',
        token: barista.token,
        body: { status },
      });
    await request(`/order-items/${served.id}/served`, {
      method: 'POST',
      token: login.accessToken,
      body: {},
    });
    await request(`/orders/${orderId}/items/${unavailable.id}`, {
      method: 'PATCH',
      session: approved.sessionToken,
      body: { cancel: true },
    });
    const checkout = await startCheckout(orderId, login.accessToken);
    const confirmPath = `/invoices/${checkout.invoice.id}/confirm`;
    const body = { paymentMethod: 'CASH' };
    const key = randomUUID();
    const paid = await request<CreateInvoiceResponse>(confirmPath, {
      method: 'POST',
      token: login.accessToken,
      body,
      key,
      status: 200,
    });
    assert.equal(paid.closedSession, true);
    assert.equal(paid.receipt.cashierName, 'Snapshot cashier');
    assert.equal(paid.receipt.tableName, 'Snapshot table');
    assert.equal(paid.receipt.totalVnd, 23000);
    assert.equal(paid.receipt.lines.length, 1);
    assert.equal(paid.table.status, 'EMPTY');
    assert.equal(
      (
        await request<PosOverviewResponse>('/service/pos/overview', {
          token: login.accessToken,
        })
      ).shiftPaidVnd,
      23000,
    );
    const details = await request<OrderDetailResponse>(
      `/reports/orders/${orderId}`,
      { token: manager.token },
    );
    assert.equal(details.invoiceCount, 1);
    assert.equal(details.lines.length, 2);
    assert.equal(details.cashierName, 'Snapshot cashier');
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date());
    const revenue = await request<RevenueReportResponse>(
      `/reports/revenue?from=${date}&to=${date}`,
      { token: manager.token },
    );
    assert.equal(
      revenue.orders.find((order) => order.id === orderId)
        ?.collectedVndInPeriod,
      23000,
    );
    await runtime.prisma.staffAccount.update({
      where: { id: account.id },
      data: { fullName: 'Renamed cashier' },
    });
    await runtime.prisma.table.update({
      where: { id: table.id },
      data: { name: 'Renamed table' },
    });
    const replay = await request<CreateInvoiceResponse>(confirmPath, {
      method: 'POST',
      token: login.accessToken,
      body,
      key,
      status: 200,
    });
    assert.deepEqual(replay.receipt, paid.receipt);
    const history = await request<OrderInvoicesResponse>(
      `/orders/${orderId}/invoices`,
      { token: login.accessToken },
    );
    assert.deepEqual(history.invoices[0].receipt, paid.receipt);
    await request(`/admin/accounts/${account.id}`, {
      method: 'PATCH',
      token: manager.token,
      body: { resetPassword: 'Updated@123' },
    });
    await request('/auth/me', { token: login.accessToken, status: 401 });
    const newLogin = await request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username: account.username, password: 'Updated@123' },
    });
    await request(`/admin/accounts/${account.id}`, {
      method: 'PATCH',
      token: manager.token,
      body: { isActive: false },
    });
    await request('/auth/me', { token: newLogin.accessToken, status: 401 });
    await request('/auth/login', {
      method: 'POST',
      body: { username: account.username, password: 'Updated@123' },
      status: 403,
    });
    await request(`/admin/tables/${table.id}`, {
      method: 'PATCH',
      token: manager.token,
      body: { operationalStatus: 'INACTIVE' },
    });
    assert.equal(
      (await request<{ items: TableDto[] }>('/tables')).items.some(
        (item) => item.id === table.id,
      ),
      false,
    );
  } finally {
    // Only remove records owned by this test, keeping other acceptance fixtures intact.
    const sessions = await runtime.prisma.serviceSession.findMany({
      where: { tableId: table.id },
      select: { id: true },
    });
    await runtime.prisma.$transaction(async (db) => {
      await db.serviceReceipt.deleteMany({
        where: {
          OR: [
            { key: requestId ? `approved:${requestId}` : 'none' },
            {
              result: {
                path: ['invoiceId'],
                equals:
                  (
                    await db.invoice.findFirst({
                      where: { orderId: orderId ?? 'none' },
                    })
                  )?.id ?? 'none',
              },
            },
          ],
        },
      });
      await db.invoiceAllocation.deleteMany({
        where: { invoice: { orderId: orderId ?? 'none' } },
      });
      await db.invoice.deleteMany({ where: { orderId: orderId ?? 'none' } });
      await db.orderItemAuditLog.deleteMany({
        where: { orderItem: { orderId: orderId ?? 'none' } },
      });
      await db.orderItem.deleteMany({ where: { orderId: orderId ?? 'none' } });
      await db.order.deleteMany({ where: { id: orderId ?? 'none' } });
      await db.sessionAccess.deleteMany({
        where: { sessionId: { in: sessions.map((session) => session.id) } },
      });
      await db.serviceSession.deleteMany({ where: { tableId: table.id } });
      await db.table.delete({ where: { id: table.id } });
      await db.menuItem.delete({ where: { id: dish.id } });
      await db.staffAccount.delete({ where: { id: account.id } });
    });
  }
});

test('QR → pending → approved → KDS → served → full payment → close → reports, using PostgreSQL', async () => {
  const menu = await request<MenuResponse>('/menu');
  const dish = menu.items.find((item) => item.status === 'CON_MON')!;
  assert.ok(dish.category && dish.description);
  const guest = await socket();
  assert.equal((await join(guest, { room: 'kds' })).ok, false);
  const kds = await socket(barista.token);
  assert.equal((await join(kds, { room: 'kds' })).ok, true);
  assert.equal((await join(kds, { room: 'pos' })).ok, false);
  const managerSocket = await socket(manager.token);
  assert.equal((await join(managerSocket, { room: 'pos' })).ok, false);
  assert.equal((await join(managerSocket, { room: 'kds' })).ok, false);
  await request('/service/pos/overview', { token: manager.token, status: 403 });
  await request('/service/kds/queue', { token: manager.token, status: 403 });
  let confirmations = 0;
  kds.on('order:confirmed', () => confirmations++);
  const key = randomUUID();
  const input = {
    qrCode: 'QR-B01',
    items: [
      {
        menuItemId: dish.id,
        quantity: 2,
        expectedPriceVnd: dish.priceVnd,
        note: 'Ít đá',
      },
    ],
  };
  const pending = await request<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: input,
    key,
    status: 202,
  });
  assert.equal(pending.mode, 'PENDING');
  if (pending.mode !== 'PENDING') return;
  const replay = await request<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: input,
    key,
    status: 202,
  });
  assert.deepEqual(replay, pending);
  await request('/orders', {
    method: 'POST',
    body: { ...input, items: [{ ...input.items[0], quantity: 3 }] },
    key,
    status: 409,
  });
  assert.equal(
    (
      await request<KdsQueueResponse>('/service/kds/queue', {
        token: barista.token,
      })
    ).queue.length,
    0,
  );
  assert.equal(confirmations, 0);
  assert.equal(
    (
      await join(guest, {
        room: 'pending',
        pendingRequestId: pending.request.id,
        pendingToken: pending.pendingToken,
      })
    ).ok,
    true,
  );
  await request(`/orders/${pending.request.id}/approve`, {
    method: 'POST',
    body: {},
    token: barista.token,
    status: 403,
  });
  await request(`/orders/${pending.request.id}/approve`, {
    method: 'POST', body: {}, token: manager.token, status: 403,
  });
  await request(`/orders/${pending.request.id}/cancel`, {
    method: 'POST', body: { reason: 'Sai vai trò' }, token: manager.token, status: 403,
  });
  const approved = await request<ApproveOrderResponse>(
    `/orders/${pending.request.id}/approve`,
    { method: 'POST', body: {}, token: server.token, key: randomUUID() },
  );
  const recovered = await request<ApproveOrderResponse & { mode: string }>(
    `/order-requests/${pending.request.id}`,
    { pending: pending.pendingToken },
  );
  assert.equal(recovered.sessionToken, approved.sessionToken);
  await request(`/order-requests/${pending.request.id}`, {
    pending: 'wrong-token',
    status: 403,
  });
  // A second worker can recover the committed approval without the original pending store.
  const second = createApplication({ databaseEnabled: true });
  const durable = await second.flow.getRequestStatus(
    pending.request.id,
    pending.pendingToken,
  );
  assert.equal(durable.mode, 'APPROVED');
  await second.close();
  const again = await request<ApproveOrderResponse>(
    `/orders/${pending.request.id}/approve`,
    { method: 'POST', body: {}, token: server.token, key: randomUUID() },
  );
  assert.equal(again.order.id, approved.order.id);
  assert.equal(
    (
      await request<KdsQueueResponse>('/service/kds/queue', {
        token: barista.token,
      })
    ).queue.length,
    1,
  );
  assert.equal(
    (await request<TableAccessResponse>('/tables/QR-B01/access')).order,
    null,
  );
  assert.equal(
    (
      await request<TableAccessResponse>('/tables/QR-B01/access', {
        session: approved.sessionToken,
      })
    ).order?.id,
    approved.order.id,
  );
  assert.equal(
    (
      await join(guest, {
        room: 'session',
        sessionId: approved.session.id,
        sessionToken: approved.sessionToken,
      })
    ).ok,
    true,
  );
  const item = approved.order.items[0];
  const checkoutPath = `/orders/${approved.order.id}/invoices`;
  await request(`/orders/${approved.order.id}/items/${item.id}`, {
    method: 'PATCH', body: { cancel: true }, token: manager.token, status: 403,
  });
  await request(`/order-items/${item.id}/unavailable`, {
    method: 'POST', body: { reason: 'Sai vai trò' }, token: manager.token, status: 403,
  });
  await request(`/order-items/${item.id}/status`, {
    method: 'PATCH', body: { status: 'PREPARING' }, token: manager.token, status: 403,
  });
  await request(checkoutPath, {
    method: 'POST',
    token: server.token,
    body: {},
    key: randomUUID(),
    status: 409,
  });
  await request(`/order-items/${item.id}/status`, {
    method: 'PATCH',
    token: barista.token,
    body: { status: 'PREPARING' },
  });
  await request(`/order-items/${item.id}/status`, {
    method: 'PATCH',
    token: barista.token,
    body: { status: 'READY' },
  });
  const auditsBefore = await runtime.prisma.orderItemAuditLog.count({
    where: { orderItemId: item.id },
  });
  for (const token of [manager.token, barista.token]) {
    await request(`/order-items/${item.id}/served`, {
      method: 'POST', token, body: {}, status: 403,
    });
  }
  assert.equal((await runtime.prisma.orderItem.findUniqueOrThrow({ where: { id: item.id } })).status, 'READY');
  assert.equal(await runtime.prisma.orderItemAuditLog.count({ where: { orderItemId: item.id } }), auditsBefore);
  await request(`/order-items/${item.id}/served`, {
    method: 'POST',
    token: server.token,
    body: {},
  });
  assert.equal(await runtime.prisma.orderItemAuditLog.count({ where: { orderItemId: item.id, action: 'MARK_SERVED', actorId: server.user.id } }), 1);
  await request(checkoutPath, {
    method: 'POST', token: manager.token, body: {}, key: randomUUID(), status: 403,
  });
  const invoiceKey = randomUUID();
  const invoiceBody = { paymentMethod: 'CASH' };
  await request(checkoutPath, {
    method: 'POST',
    token: server.token,
    body: {
      allocations: [{ orderItemId: item.id, quantity: 0 }],
    },
    key: randomUUID(),
    status: 400,
  });
  const checkout = await startCheckout(approved.order.id, server.token);
  const confirmPath = `/invoices/${checkout.invoice.id}/confirm`;
  await request(confirmPath, {
    method: 'POST', token: manager.token, body: invoiceBody, key: randomUUID(), status: 403,
  });
  await request(`/invoices/${checkout.invoice.id}/cancel`, {
    method: 'POST', token: manager.token, body: { reason: 'Sai vai trò' }, key: randomUUID(), status: 403,
  });
  const managerHistory = await request<OrderInvoicesResponse>(checkoutPath, { token: manager.token });
  assert.equal(managerHistory.pendingInvoice?.id, checkout.invoice.id);
  assert.equal(managerHistory.paidVnd, 0);
  const paid = await request<CreateInvoiceResponse>(confirmPath, {
    method: 'POST',
    token: server.token,
    body: invoiceBody,
    key: invoiceKey,
    status: 200,
  });
  assert.equal(paid.closedSession, true);
  assert.equal(paid.order.remainingVnd, 0);
  assert.equal(paid.receipt.totalVnd, dish.priceVnd * 2);
  assert.equal(paid.receipt.cashierName, server.user.fullName);
  const duplicate = await request<CreateInvoiceResponse>(confirmPath, {
    method: 'POST',
    token: server.token,
    body: invoiceBody,
    key: invoiceKey,
    status: 200,
  });
  assert.equal(duplicate.invoice.id, paid.invoice.id);
  const final = paid;
  assert.equal(final.closedSession, true);
  assert.equal(final.table.status, 'EMPTY');
  assert.equal(final.order.status, 'PAID');
  await request(confirmPath, {
    method: 'POST',
    token: server.token,
    body: { paymentMethod: 'BANK_TRANSFER' },
    key: invoiceKey,
    status: 409,
  });
  const originalReplay = await request<CreateInvoiceResponse>(confirmPath, {
    method: 'POST',
    token: server.token,
    body: invoiceBody,
    key: invoiceKey,
    status: 200,
  });
  assert.equal(originalReplay.invoice.id, paid.invoice.id);
  assert.equal('requestFingerprint' in originalReplay.invoice, false);
  await request(`/orders/${approved.order.id}`, {
    session: approved.sessionToken,
    status: 403,
  });
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
  const report = await request<RevenueReportResponse>(
    `/reports/revenue?from=${date}&to=${date}`,
    { token: manager.token },
  );
  assert.equal(report.totalRevenueVnd, dish.priceVnd * 2);
  assert.equal(report.paymentCount, 1);
  assert.equal(report.completedOrderCount, 1);
  assert.equal(
    (
      await request<PosOverviewResponse>('/service/pos/overview', {
        token: server.token,
      })
    ).openOrders.length,
    0,
  );
});

test(
  'Redis atomically preserves request ownership and surfaces command errors',
  { skip: !process.env.REDIS_URL },
  async () => {
    const redis = new Redis(process.env.REDIS_URL!);
    const store = new RedisPendingStore(redis);
    const id = `redis-regression-${randomUUID()}`;
    const tableId = `table-${randomUUID()}`;
    const otherTable = `table-${randomUUID()}`;
    const record: StoredPendingRequest = {
      pendingToken: 'original-owner',
      request: {
        id,
        tableId,
        tableCode: 'TEST',
        status: 'PENDING',
        items: [],
        totalVnd: 0,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      },
    };
    try {
      await redis.set(
        REDIS_KEYS.pendingTableIndex(tableId),
        'wrong-index-type',
      );
      await assert.rejects(() => store.savePendingRequest(record), /WRONGTYPE/);
      assert.equal(await redis.exists(REDIS_KEYS.pendingRequest(id)), 0);
      assert.equal(await redis.sismember(REDIS_KEYS.pendingAllIndex(), id), 0);
      await redis.del(REDIS_KEYS.pendingTableIndex(tableId));
      await store.savePendingRequest(record);
      await assert.rejects(() =>
        store.savePendingRequest({
          ...record,
          pendingToken: 'other-owner',
          request: { ...record.request, tableId: otherTable },
        }),
      );
      assert.equal(
        (await store.getPendingRequest(id))?.pendingToken,
        'original-owner',
      );
      assert.equal(
        await redis.exists(REDIS_KEYS.pendingTableIndex(otherTable)),
        0,
      );
      assert.equal(
        await redis.sismember(REDIS_KEYS.pendingTableIndex(tableId), id),
        1,
      );
      assert.ok((await redis.ttl(REDIS_KEYS.pendingRequest(id))) > 0);
      await redis.del(REDIS_KEYS.pendingTableIndex(tableId));
      await redis.set(
        REDIS_KEYS.pendingTableIndex(tableId),
        'wrong-index-type',
      );
      await assert.rejects(
        () => store.deletePendingRequest(id, tableId),
        /WRONGTYPE/,
      );
    } finally {
      await redis.del(
        REDIS_KEYS.pendingRequest(id),
        REDIS_KEYS.pendingTableIndex(tableId),
        REDIS_KEYS.pendingTableIndex(otherTable),
      );
      await redis.srem(REDIS_KEYS.pendingAllIndex(), id);
      await redis.quit();
    }
  },
);

test(
  'a committed PostgreSQL approval survives a Redis cleanup failure and retries without duplicate items',
  { skip: !process.env.REDIS_URL },
  async () => {
    const redis = new Redis(process.env.REDIS_URL!);
    let failCleanup = true;
    class RecoveringStore extends RedisPendingStore {
      override async deletePendingRequest(id: string, tableId: string) {
        if (failCleanup) {
          failCleanup = false;
          throw new Error('Redis transport lost after commit');
        }
        return super.deletePendingRequest(id, tableId);
      }
    }
    const store = new RecoveringStore(redis);
    const repository = new PrismaServiceRepository(runtime.prisma);
    let notified = 0;
    const flow = new ServiceFlow({
      repository,
      pendingStore: store,
      publisher: {
        ...NOOP_SERVICE_EVENT_PUBLISHER,
        emitOrderConfirmed: () => {
          notified++;
        },
      },
    });
    const staff = { id: server.staff.id, role: 'SERVER' as const };
    try {
      const dish = (await request<MenuResponse>('/menu')).items.find(
        (item) => item.status === 'CON_MON',
      )!;
      const created = await flow.createOrder({
        qrCode: 'QR-B05',
        items: [{ menuItemId: dish.id, quantity: 1 }],
      });
      if (created.payload.mode !== 'PENDING')
        throw new Error('Expected pending request');
      const requestId = created.payload.request.id;
      await assert.rejects(() => flow.approvePendingRequest(requestId, staff));
      assert.ok(await repository.getReceipt(`approved:${requestId}`));
      assert.equal(
        (await store.listPendingRequests(created.payload.request.tableId))
          .length,
        1,
      );
      const approved = await flow.approvePendingRequest(requestId, staff);
      assert.equal(
        (await store.listPendingRequests(approved.order.tableId)).length,
        0,
      );
      assert.equal(approved.order.items.length, 1);
      assert.equal(notified, 1);
      assert.equal(
        await runtime.prisma.order.count({
          where: { sessionId: approved.session.id },
        }),
        1,
      );
      await flow.updateOrderItem(
        approved.order.id,
        approved.order.items[0].id,
        { cancel: true },
        { sessionToken: approved.sessionToken },
      );
      await flow.closeEmptySession(approved.session.id, staff);
      const closed = await flow.approvePendingRequest(requestId, staff);
      assert.equal(closed.session.status, 'CLOSED');
      assert.equal(notified, 1);
    } finally {
      await redis.quit();
    }
  },
);

test('admin CRUD validates role, locks live tables, hides discontinued dishes, and revokes sessions immediately', async () => {
  await request('/admin/accounts', { token: server.token, status: 403 });
  const forged = await fetch(`${base}/api/admin/accounts`, {
    headers: { 'x-staff-role': 'MANAGER' },
  });
  assert.equal(forged.status, 401);
  await request('/auth/login', {
    method: 'POST',
    body: { username: 'manager', password: 'wrong' },
    status: 401,
  });
  const account = await request<{ id: string }>('/admin/accounts', {
    method: 'POST',
    token: manager.token,
    body: {
      username: 'test-server',
      fullName: 'Test server',
      role: 'SERVER',
      isActive: true,
      password: 'Testing@123',
    },
    status: 201,
  });
  const login = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { username: 'test-server', password: 'Testing@123' },
  });
  const connection = await socket(login.token);
  assert.equal((await join(connection, { room: 'pos' })).ok, true);
  const disconnected = new Promise<void>((resolve) =>
    connection.once('disconnect', () => resolve()),
  );
  await request(`/admin/accounts/${account.id}`, {
    method: 'PATCH',
    token: manager.token,
    body: { isActive: false },
  });
  await disconnected;
  await request('/auth/me', { token: login.token, status: 401 });
  await request('/auth/login', {
    method: 'POST',
    body: { username: 'test-server', password: 'Testing@123' },
    status: 403,
  });
  const category = (await runtime.prisma.category.findFirstOrThrow()).id;
  const item = await request<{ id: string }>('/admin/menu-items', {
    method: 'POST',
    token: manager.token,
    body: {
      code: 'TEST-ITEM',
      name: 'Món thử',
      description: 'Mô tả phải được giữ lại',
      priceVnd: 15000,
      categoryId: category,
      status: 'CON_MON',
    },
    status: 201,
  });
  await request(`/admin/menu-items/${item.id}`, {
    method: 'PATCH',
    token: manager.token,
    body: { priceVnd: 16000 },
  });
  assert.equal(
    (
      await runtime.prisma.menuItem.findUniqueOrThrow({
        where: { id: item.id },
      })
    ).description,
    'Mô tả phải được giữ lại',
  );
  await request(`/admin/menu-items/${item.id}`, {
    method: 'PATCH',
    token: manager.token,
    body: { status: 'NGUNG_BAN' },
  });
  assert.equal(
    (
      await runtime.prisma.menuItem.findUniqueOrThrow({
        where: { id: item.id },
      })
    ).description,
    'Mô tả phải được giữ lại',
  );
  assert.equal(
    (await request<MenuResponse>('/menu')).items.some(
      (row) => row.id === item.id,
    ),
    false,
  );
  await request(`/admin/menu-items/${item.id}`, {
    method: 'DELETE',
    token: manager.token,
    status: 204,
  });
  const table = await request<{ id: string }>('/admin/tables', {
    method: 'POST',
    token: manager.token,
    body: {
      code: 'TEST',
      name: 'Bàn thử',
      area: 'Test',
      qrCode: 'QR-TEST',
      operationalStatus: 'ACTIVE',
    },
    status: 201,
  });
  await request(`/admin/tables/${table.id}`, {
    method: 'PATCH',
    token: manager.token,
    body: { operationalStatus: 'INACTIVE' },
  });
  await request('/tables/QR-TEST/access', { status: 403 });
  const activeItem = (await request<MenuResponse>('/menu')).items.find(
    (item) => item.status === 'CON_MON',
  )!;
  const pending = await request<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: {
      qrCode: 'QR-B02',
      items: [{ menuItemId: activeItem.id, quantity: 1 }],
    },
    status: 202,
  });
  assert.equal(pending.mode, 'PENDING');
  if (pending.mode !== 'PENDING') return;
  const approved = await request<ApproveOrderResponse>(
    `/orders/${pending.request.id}/approve`,
    { method: 'POST', token: server.token, body: {} },
  );
  await request(`/admin/tables/${approved.order.tableId}`, {
    method: 'PATCH',
    token: manager.token,
    body: { operationalStatus: 'INACTIVE' },
    status: 409,
  });
  await request(`/admin/menu-items/${activeItem.id}`, {
    method: 'DELETE',
    token: manager.token,
    status: 409,
  });
  await request(
    `/orders/${approved.order.id}/items/${approved.order.items[0].id}`,
    { method: 'PATCH', session: approved.sessionToken, body: { cancel: true } },
  );
  await request(`/sessions/${approved.session.id}/close-empty`, {
    method: 'POST',
    token: server.token,
    body: {},
  });
  const me = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { username: 'barista', password: 'Barista@123' },
  });
  await request('/auth/logout', {
    method: 'POST',
    token: me.token,
    body: {},
    status: 204,
  });
  await request('/auth/me', { token: me.token, status: 401 });
});

test('durable add-on replay, unavailable resolution, pending requests and concurrent collection preserve balances', async () => {
  const peerCredentials = {
    username: `collection-test-${randomUUID()}`,
    password: 'Testing@123',
  };
  await request<AccountDto>('/admin/accounts', {
    method: 'POST',
    token: manager.token,
    body: {
      ...peerCredentials,
      fullName: 'Collection test server',
      role: 'SERVER',
    },
    status: 201,
  });
  const peer = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: peerCredentials,
  });
  assert.equal(peer.user.role, 'SERVER');
  assert.notEqual(peer.user.id, server.user.id);

  const dish = (await request<MenuResponse>('/menu')).items.find(
    (item) => item.status === 'CON_MON',
  )!;
  const pending = await request<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: { qrCode: 'QR-B06', items: [{ menuItemId: dish.id, quantity: 2 }] },
    status: 202,
  });
  assert.equal(pending.mode, 'PENDING');
  if (pending.mode !== 'PENDING') return;
  const approved = await request<ApproveOrderResponse>(
    `/orders/${pending.request.id}/approve`,
    { method: 'POST', token: server.token, body: {} },
  );
  const addKey = randomUUID();
  const addBody = { items: [{ menuItemId: dish.id, quantity: 1 }] };
  const updated = await request<OrderDto>(
    `/orders/${approved.order.id}/items`,
    {
      method: 'POST',
      session: approved.sessionToken,
      body: addBody,
      key: addKey,
      status: 201,
    },
  );
  const second = createApplication({ databaseEnabled: true });
  const replay = await second.flow.addItemsToOrder(approved.order.id, addBody, {
    sessionToken: approved.sessionToken,
    idempotencyKey: addKey,
  });
  assert.equal(replay.items.length, 2);
  await second.close();
  const first = updated.items[0],
    unavailable = updated.items[1];
  await request(`/order-items/${unavailable.id}/unavailable`, {
    method: 'POST',
    token: barista.token,
    body: { reason: 'Hết nguyên liệu' },
  });
  await request(`/orders/${updated.id}/invoices`, {
    method: 'POST',
    token: server.token,
    body: {},
    key: randomUUID(),
    status: 409,
  });
  await request(`/order-items/${first.id}/status`, {
    method: 'PATCH',
    token: barista.token,
    body: { status: 'PREPARING' },
  });
  await request(`/order-items/${first.id}/status`, {
    method: 'PATCH',
    token: barista.token,
    body: { status: 'READY' },
  });
  await request(`/order-items/${first.id}/served`, {
    method: 'POST',
    token: server.token,
    body: {},
  });
  await request(`/orders/${updated.id}/items/${unavailable.id}`, {
    method: 'PATCH',
    session: approved.sessionToken,
    body: { cancel: true },
  });
  const extra = await request<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: { qrCode: 'QR-B06', items: [{ menuItemId: dish.id, quantity: 1 }] },
    status: 202,
  });
  assert.equal(extra.mode, 'PENDING');
  if (extra.mode !== 'PENDING') return;
  assert.notEqual(extra.request.id, pending.request.id);
  assert.notEqual(extra.pendingToken, pending.pendingToken);
  const checkout = await startCheckout(updated.id, server.token);
  const confirmPath = `/invoices/${checkout.invoice.id}/confirm`;
  await request(confirmPath, {
    method: 'POST',
    token: server.token,
    body: { paymentMethod: 'CASH' },
    key: randomUUID(),
    status: 409,
  });
  assert.equal(
    await runtime.prisma.invoice.count({ where: { orderId: updated.id } }),
    0,
  );
  assert.equal(
    (
      await runtime.prisma.orderItem.findUniqueOrThrow({
        where: { id: first.id },
      })
    ).paidQuantity,
    0,
  );
  await request(`/orders/${extra.request.id}/cancel`, {
    method: 'POST',
    pending: extra.pendingToken,
    body: {},
  });
  const collect = (staff: LoginResponse) =>
    fetch(`${base}/api${confirmPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staff.token}`,
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({ paymentMethod: 'CASH' }),
    });
  const collectors = [server, peer];
  const responses = await Promise.all(collectors.map(collect));
  assert.equal(
    responses.filter((response) => response.status === 200).length,
    1,
  );
  assert.equal(
    responses.filter((response) => response.status === 409).length,
    1,
  );
  assert.equal(
    await runtime.prisma.invoice.count({ where: { orderId: updated.id } }),
    1,
  );
  const invoice = await runtime.prisma.invoice.findFirstOrThrow({
    where: { orderId: updated.id },
  });
  const winner = collectors[responses.findIndex((response) => response.status === 200)];
  assert.equal(invoice.collectedByStaffId, winner.user.id);
  assert.equal(
    (
      await runtime.prisma.orderItem.findUniqueOrThrow({
        where: { id: first.id },
      })
    ).paidQuantity,
    2,
  );
  // Keep the fixture totals used by the browser acceptance scenario independent of this concurrency test.
  await runtime.prisma.$transaction(async (db) => {
    await db.invoiceAllocation.deleteMany({
      where: { invoice: { orderId: updated.id } },
    });
    await db.invoice.deleteMany({ where: { orderId: updated.id } });
    await db.orderItemAuditLog.deleteMany({
      where: { orderItem: { orderId: updated.id } },
    });
    await db.orderItem.deleteMany({ where: { orderId: updated.id } });
    await db.order.delete({ where: { id: updated.id } });
    await db.sessionAccess.deleteMany({
      where: { sessionId: updated.sessionId },
    });
    await db.serviceSession.delete({ where: { id: updated.sessionId } });
  });
});
