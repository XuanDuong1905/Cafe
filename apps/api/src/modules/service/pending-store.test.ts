import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Redis } from 'ioredis';
import {
  InMemoryPendingStore,
  RedisPendingStore,
  type StoredPendingRequest,
} from './pending-store.js';
import { ServiceError } from './errors.js';

function request(): StoredPendingRequest {
  return {
    pendingToken: 'first-owner',
    request: {
      id: 'test-request',
      tableId: 'table-1',
      tableCode: 'B01',
      status: 'PENDING',
      items: [],
      totalVnd: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    },
  };
}

test('Redis save errors are propagated instead of reporting success', async () => {
  const outage = new Error('MISCONF Redis writes disabled');
  const store = new RedisPendingStore({
    eval: async () => {
      throw outage;
    },
  } as unknown as Redis);
  await assert.rejects(
    () => store.savePendingRequest(request()),
    (error) => error === outage,
  );
});

test('Redis rejects existing request ids without replacing the owner', async () => {
  const store = new RedisPendingStore({
    eval: async () => 0,
  } as unknown as Redis);
  await assert.rejects(
    () => store.savePendingRequest(request()),
    (error) => error instanceof ServiceError && error.statusCode === 409,
  );
});

test('Redis deletion checks command-level errors and aborted transactions', async () => {
  for (const results of [
    [
      [null, 1],
      [new Error('WRONGTYPE index'), null],
    ],
    null,
  ]) {
    const transaction = {
      del() {
        return this;
      },
      srem() {
        return this;
      },
      exec: async () => results,
    };
    const store = new RedisPendingStore({
      multi: () => transaction,
    } as unknown as Redis);
    await assert.rejects(() =>
      store.deletePendingRequest('test-request', 'table-1'),
    );
  }
});

test('concurrent in-memory saves cannot overwrite the first request', async () => {
  const store = new InMemoryPendingStore();
  const first = request();
  const results = await Promise.allSettled([
    store.savePendingRequest(first),
    store.savePendingRequest({ ...first, pendingToken: 'other-owner' }),
  ]);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled').length,
    1,
  );
  assert.equal(
    results.filter((result) => result.status === 'rejected').length,
    1,
  );
  assert.equal(
    (await store.getPendingRequest(first.request.id))?.pendingToken,
    'first-owner',
  );
});
