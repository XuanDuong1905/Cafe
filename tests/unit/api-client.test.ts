import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { apiRequest, getStaff, syncStaff } from '../../apps/web/src/lib/api.ts';

const entries = new Map<string, string>();
const storage = {
  get length() {
    return entries.size;
  },
  key: (index: number) => [...entries.keys()][index] ?? null,
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => {
    entries.set(key, value);
  },
  removeItem: (key: string) => {
    entries.delete(key);
  },
};
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
beforeEach(() => {
  entries.clear();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
});
afterEach(() => {
  mock.restoreAll();
  Object.defineProperty(globalThis, 'crypto', originalCrypto);
});

test('credential writes never persist passwords or create idempotency keys on transport/500 errors', async () => {
  const password = 'OnlyAFictitiousTestPassword';
  for (const path of [
    '/api/auth/login',
    '/api/admin/accounts',
    '/api/admin/accounts/test',
  ]) {
    for (const outage of ['network', 'server']) {
      mock.method(globalThis, 'fetch', async (_url, init) => {
        assert.equal(new Headers(init?.headers).has('Idempotency-Key'), false);
        if (outage === 'network') throw new TypeError('Network error');
        return Response.json(
          { code: 'INTERNAL_ERROR', message: 'Unavailable' },
          { status: 500 },
        );
      });
      await assert.rejects(() =>
        apiRequest(path, {
          method: path.endsWith('/test') ? 'PATCH' : 'POST',
          body: JSON.stringify({ username: 'test', password }),
        }),
      );
      assert.equal(entries.size, 0);
      mock.restoreAll();
    }
  }
});

test('old credential intent entries are removed before any request', async () => {
  storage.setItem(
    'cafe:intent:/api/auth/login:guest:{"password":"old"}',
    'old-key',
  );
  storage.setItem(
    'cafe:intent:/api/admin/accounts/test:staff:{"password":"old"}',
    'old-key',
  );
  mock.method(globalThis, 'fetch', async () => Response.json({ items: [] }));
  await apiRequest('/api/menu', { customer: true });
  assert.equal(entries.size, 0);
});

test('order and invoice retries keep their keys on network/500 errors and clear them after success', async () => {
  for (const path of [
    '/api/orders',
    '/api/orders/order-1/items',
    '/api/orders/request-1/approve',
    '/api/invoices',
  ]) {
    const keys: string[] = [];
    let attempt = 0;
    mock.method(globalThis, 'fetch', async (_url, init) => {
      keys.push(new Headers(init?.headers).get('Idempotency-Key')!);
      if (++attempt === 1) throw new TypeError('Network error');
      if (attempt === 2)
        return Response.json(
          { code: 'INTERNAL_ERROR', message: 'Unavailable' },
          { status: 500 },
        );
      return Response.json({ ok: true });
    });
    const send = () =>
      apiRequest(path, { method: 'POST', body: '{"test":true}' });
    await assert.rejects(send);
    await assert.rejects(send);
    await send();
    assert.ok(keys[0]);
    assert.equal(keys[0], keys[1]);
    assert.equal(keys[1], keys[2]);
    assert.equal(entries.size, 0);
    await send();
    assert.notEqual(keys[2], keys[3]);
    mock.restoreAll();
  }
});

test('HTTP LAN origins can create request keys using getRandomValues without randomUUID', async () => {
  const getRandomValues = crypto.getRandomValues.bind(crypto);
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues },
  });
  mock.method(globalThis, 'fetch', async (_url, init) => {
    assert.match(
      new Headers(init?.headers).get('Idempotency-Key')!,
      /^[a-f0-9]{32}$/,
    );
    return Response.json({ ok: true });
  });
  await apiRequest('/api/orders', { method: 'POST', body: '{}' });
});

test('a payment retry keeps its intent across reauthentication of the same staff account', async () => {
  storage.setItem('cafe:staff', '{"id":"staff-1"}');
  storage.setItem('cafe:staff-token', 'old-token');
  const keys: string[] = [];
  mock.method(globalThis, 'fetch', async (_url, init) => {
    keys.push(new Headers(init?.headers).get('Idempotency-Key')!);
    throw new TypeError('Network error');
  });
  const send = () =>
    apiRequest('/api/invoices', {
      method: 'POST',
      body: '{"orderId":"test-order","paymentMethod":"CASH"}',
    });
  await assert.rejects(send);
  storage.setItem('cafe:staff-token', 'new-token');
  await assert.rejects(send);
  assert.equal(keys[0], keys[1]);
  storage.setItem('cafe:staff', '{"id":"staff-2"}');
  await assert.rejects(send);
  assert.notEqual(keys[1], keys[2]);
});

test('staff sessions survive transport and server failures, but are cleared by 401', async () => {
  storage.setItem('cafe:staff-token', 'test-token');
  storage.setItem('cafe:staff', '{"id":"staff-1"}');
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Network error');
  });
  await assert.rejects(() => apiRequest('/api/auth/me'));
  assert.equal(storage.getItem('cafe:staff-token'), 'test-token');
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { code: 'INTERNAL_ERROR', message: 'Unavailable' },
      { status: 500 },
    ),
  );
  await assert.rejects(() => apiRequest('/api/auth/me'));
  assert.equal(storage.getItem('cafe:staff-token'), 'test-token');
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { code: 'UNAUTHORIZED', message: 'Expired' },
      { status: 401 },
    ),
  );
  await assert.rejects(() => apiRequest('/api/auth/me'));
  assert.equal(storage.getItem('cafe:staff-token'), null);
  assert.equal(storage.getItem('cafe:staff'), null);
  assert.equal(storage.getItem('cafe:staff-expired'), 'true');
});

test('F06: a delayed 401 and profile response cannot change a newer login', async () => {
  storage.setItem('cafe:staff-token', 'old-token');
  storage.setItem('cafe:staff', '{"id":"old-staff"}');
  let respond!: (response: Response) => void;
  mock.method(globalThis, 'fetch', async () => new Promise<Response>((resolve) => { respond = resolve; }));
  const request = apiRequest('/api/auth/me');
  storage.setItem('cafe:staff-token', 'new-token');
  storage.setItem('cafe:staff', '{"id":"new-staff"}');
  respond(Response.json({ code: 'UNAUTHORIZED', message: 'Expired' }, { status: 401 }));
  await assert.rejects(request);
  assert.equal(storage.getItem('cafe:staff-token'), 'new-token');
  syncStaff({ id: 'old-staff', username: 'old', role: 'MANAGER', fullName: 'Old Staff' }, 'old-token');
  assert.equal(getStaff()?.id, 'new-staff');
  assert.equal(storage.getItem('cafe:staff-expired'), null);
});

test('F06: login errors and unrelated URLs cannot receive or clear an existing staff token', async () => {
  storage.setItem('cafe:staff-token', 'current-token');
  storage.setItem('cafe:staff', '{"id":"current-staff"}');
  let calls = 0;
  mock.method(globalThis, 'fetch', async (_url, init) => {
    calls++;
    assert.equal(new Headers(init?.headers).get('Authorization'), null);
    return Response.json({ code: 'UNAUTHORIZED', message: 'Wrong password' }, { status: 401 });
  });
  await assert.rejects(apiRequest('/api/auth/login', { method: 'POST', body: '{}' }));
  assert.equal(storage.getItem('cafe:staff-token'), 'current-token');
  assert.equal(storage.getItem('cafe:staff-expired'), null);
  await assert.rejects(apiRequest('https://example.invalid/api/auth/me'));
  await assert.rejects(apiRequest('/api/../unrelated'));
  assert.equal(calls, 1);
  storage.removeItem('cafe:staff-token');
  assert.equal(getStaff(), null);
});

test('F06: payment retry keys survive an expired session for the same cashier', async () => {
  storage.setItem('cafe:staff-token', 'old-token');
  storage.setItem('cafe:staff', '{"id":"staff-1"}');
  const keys: string[] = [];
  let attempt = 0;
  mock.method(globalThis, 'fetch', async (_url, init) => {
    keys.push(new Headers(init?.headers).get('Idempotency-Key')!);
    if (++attempt === 1) throw new TypeError('Network error');
    if (attempt === 2) return Response.json({ code: 'UNAUTHORIZED', message: 'Expired' }, { status: 401 });
    return Response.json({ ok: true });
  });
  const send = () => apiRequest('/api/invoices', {
    method: 'POST', body: '{"orderId":"test-order","paymentMethod":"CASH"}',
  });
  await assert.rejects(send);
  await assert.rejects(send);
  storage.setItem('cafe:staff-token', 'new-token');
  storage.setItem('cafe:staff', '{"id":"staff-1"}');
  await send();
  assert.ok(keys[0]);
  assert.equal(keys[1], keys[0]);
  assert.equal(keys[2], keys[0]);
});
