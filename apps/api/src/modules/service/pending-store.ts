import { randomUUID } from 'node:crypto';

import type { PendingOrderRequestDto } from '@cafe/contracts';
import type { Redis } from 'ioredis';
import { ServiceError } from './errors.js';

export const DEFAULT_PENDING_TTL_SECONDS = 900; // 15 minutes (proposal assumption to align with TV2)
export const DEFAULT_IDEMPOTENCY_TTL_SECONDS = 3600; // 1 hour

export const REDIS_KEYS = {
  pendingRequest: (requestId: string) => `cafe:pending:req:${requestId}`,
  pendingTableIndex: (tableId: string) => `cafe:pending:table:${tableId}`,
  pendingAllIndex: () => 'cafe:pending:all',
  idempotency: (scope: string, key: string) => `cafe:idem:${scope}:${key}`,
  approveLock: (requestId: string) => `cafe:lock:approve:${requestId}`,
  tableLock: (tableId: string) => `cafe:lock:table:${tableId}`,
} as const;

export interface StoredPendingRequest {
  request: PendingOrderRequestDto;
  pendingToken: string;
  decidedBy?: { type: 'STAFF' | 'CUSTOMER'; id: string };
}

export interface StoredIdempotencyRecord {
  statusCode: number;
  body: unknown;
  createdAt: string;
}

export interface PendingRequestStore {
  savePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds?: number,
    idempotency?: { key: string; response: StoredIdempotencyRecord },
  ): Promise<void>;
  getPendingRequest(requestId: string): Promise<StoredPendingRequest | null>;
  listPendingRequests(tableId?: string): Promise<StoredPendingRequest[]>;
  deletePendingRequest(requestId: string, tableId: string): Promise<void>;
  finalizePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds: number,
  ): Promise<boolean>;

  acquireLock(key: string, ttlMs: number): Promise<string | null>;
  releaseLock(key: string, token: string): Promise<void>;

  getIdempotencyRecord(
    scope: string,
    key: string,
  ): Promise<StoredIdempotencyRecord | null>;
  saveIdempotencyRecord(
    scope: string,
    key: string,
    record: StoredIdempotencyRecord,
    ttlSeconds?: number,
  ): Promise<void>;
}

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

const FINALIZE_PENDING_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw or cjson.decode(raw).request.status ~= 'PENDING' then return 0 end
for i = 2, 3 do
  local kind = redis.call('TYPE', KEYS[i]).ok
  if kind ~= 'none' and kind ~= 'set' then
    return redis.error_reply('WRONGTYPE pending index must be a set')
  end
end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
redis.call('SREM', KEYS[2], ARGV[3])
redis.call('SREM', KEYS[3], ARGV[3])
return 1
`;

// Check types before writing: a Redis script is atomic, but does not roll back commands
// that ran before a runtime error. Never overwrite another guest's request.
const SAVE_PENDING_LUA = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
if #KEYS == 4 and redis.call('EXISTS', KEYS[4]) == 1 then return 0 end
for i = 2, 3 do
  local kind = redis.call('TYPE', KEYS[i]).ok
  if kind ~= 'none' and kind ~= 'set' then
    return redis.error_reply('WRONGTYPE pending index must be a set')
  end
end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
redis.call('SADD', KEYS[2], ARGV[3])
redis.call('EXPIRE', KEYS[2], tonumber(ARGV[2]) + 60)
redis.call('SADD', KEYS[3], ARGV[3])
redis.call('EXPIRE', KEYS[3], tonumber(ARGV[2]) + 60)
if #KEYS == 4 then redis.call('SET', KEYS[4], ARGV[4], 'EX', ARGV[5]) end
return 1
`;

function requestAlreadyExists() {
  return new ServiceError(
    409,
    'CONCURRENT_MODIFICATION',
    'Mã yêu cầu đã tồn tại. Vui lòng gửi lại.',
  );
}

export class RedisPendingStore implements PendingRequestStore {
  private readonly redis: Redis;
  private readonly defaultPendingTtlSeconds: number;

  constructor(
    redis: Redis,
    defaultPendingTtlSeconds = DEFAULT_PENDING_TTL_SECONDS,
  ) {
    this.redis = redis;
    this.defaultPendingTtlSeconds = defaultPendingTtlSeconds;
  }

  public async savePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds = this.defaultPendingTtlSeconds,
    idempotency?: { key: string; response: StoredIdempotencyRecord },
  ): Promise<void> {
    const reqKey = REDIS_KEYS.pendingRequest(record.request.id);
    const tableIndexKey = REDIS_KEYS.pendingTableIndex(record.request.tableId);
    const allIndexKey = REDIS_KEYS.pendingAllIndex();

    const saved = await this.redis.eval(
      SAVE_PENDING_LUA,
      idempotency ? 4 : 3,
      ...[
        reqKey,
        tableIndexKey,
        allIndexKey,
        ...(idempotency
          ? [REDIS_KEYS.idempotency('create-order', idempotency.key)]
          : []),
      ],
      JSON.stringify(record),
      ttlSeconds,
      record.request.id,
      ...(idempotency
        ? [
            JSON.stringify(idempotency.response),
            DEFAULT_IDEMPOTENCY_TTL_SECONDS,
          ]
        : []),
    );
    if (saved !== 1) throw requestAlreadyExists();
  }

  public async getPendingRequest(
    requestId: string,
  ): Promise<StoredPendingRequest | null> {
    const raw = await this.redis.get(REDIS_KEYS.pendingRequest(requestId));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as StoredPendingRequest;
    if (Date.parse(parsed.request.expiresAt) <= Date.now()) {
      return null;
    }

    return parsed;
  }

  public async listPendingRequests(
    tableId?: string,
  ): Promise<StoredPendingRequest[]> {
    const indexKey = tableId
      ? REDIS_KEYS.pendingTableIndex(tableId)
      : REDIS_KEYS.pendingAllIndex();

    const ids = await this.redis.smembers(indexKey);
    if (ids.length === 0) {
      return [];
    }

    const rawValues = await this.redis.mget(
      ...ids.map((id) => REDIS_KEYS.pendingRequest(id)),
    );
    const nowMs = Date.now();
    const results: StoredPendingRequest[] = [];
    const staleIds: string[] = [];
    const expiredRecords: StoredPendingRequest[] = [];

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!;
      const raw = rawValues[i];
      if (!raw) {
        staleIds.push(id);
        continue;
      }
      const parsed = JSON.parse(raw) as StoredPendingRequest;
      if (Date.parse(parsed.request.expiresAt) <= nowMs) {
        staleIds.push(id);
        expiredRecords.push(parsed);
        continue;
      }
      if (parsed.request.status === 'PENDING') results.push(parsed);
    }

    if (expiredRecords.length > 0 || staleIds.length > 0) {
      const tx = this.redis.multi();
      if (staleIds.length > 0) {
        tx.srem(indexKey, ...staleIds);
      }
      for (const expired of expiredRecords) {
        tx.srem(
          REDIS_KEYS.pendingTableIndex(expired.request.tableId),
          expired.request.id,
        );
        tx.srem(REDIS_KEYS.pendingAllIndex(), expired.request.id);
      }
      await tx.exec();
    }

    return results.sort(
      (a, b) =>
        Date.parse(a.request.createdAt) - Date.parse(b.request.createdAt),
    );
  }

  public async deletePendingRequest(
    requestId: string,
    tableId: string,
  ): Promise<void> {
    const transaction = this.redis.multi();
    transaction.del(REDIS_KEYS.pendingRequest(requestId));
    transaction.srem(REDIS_KEYS.pendingTableIndex(tableId), requestId);
    transaction.srem(REDIS_KEYS.pendingAllIndex(), requestId);
    const results = await transaction.exec();
    if (!results)
      throw new Error('Pending request deletion transaction was aborted');
    for (const [error] of results) if (error) throw error;
  }

  public async finalizePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds: number,
  ): Promise<boolean> {
    const { id, tableId } = record.request;
    const result = await this.redis.eval(
      FINALIZE_PENDING_LUA,
      3,
      REDIS_KEYS.pendingRequest(id),
      REDIS_KEYS.pendingTableIndex(tableId),
      REDIS_KEYS.pendingAllIndex(),
      JSON.stringify(record),
      ttlSeconds,
      id,
    );
    return result === 1;
  }

  public async acquireLock(key: string, ttlMs: number): Promise<string | null> {
    const token = randomUUID();
    const result = await this.redis.set(key, token, 'PX', ttlMs, 'NX');
    return result === 'OK' ? token : null;
  }

  public async releaseLock(key: string, token: string): Promise<void> {
    await this.redis.eval(RELEASE_LOCK_LUA, 1, key, token);
  }

  public async getIdempotencyRecord(
    scope: string,
    key: string,
  ): Promise<StoredIdempotencyRecord | null> {
    const raw = await this.redis.get(REDIS_KEYS.idempotency(scope, key));
    return raw ? (JSON.parse(raw) as StoredIdempotencyRecord) : null;
  }

  public async saveIdempotencyRecord(
    scope: string,
    key: string,
    record: StoredIdempotencyRecord,
    ttlSeconds = DEFAULT_IDEMPOTENCY_TTL_SECONDS,
  ): Promise<void> {
    await this.redis.set(
      REDIS_KEYS.idempotency(scope, key),
      JSON.stringify(record),
      'EX',
      ttlSeconds,
    );
  }
}

interface ExpiringEntry<T> {
  value: T;
  expiresAtMs: number;
}

export class InMemoryPendingStore implements PendingRequestStore {
  private readonly pending = new Map<
    string,
    ExpiringEntry<StoredPendingRequest>
  >();
  private readonly locks = new Map<string, ExpiringEntry<string>>();
  private readonly idempotency = new Map<
    string,
    ExpiringEntry<StoredIdempotencyRecord>
  >();
  private readonly defaultPendingTtlSeconds: number;
  private readonly now: () => number;

  constructor(
    defaultPendingTtlSeconds = DEFAULT_PENDING_TTL_SECONDS,
    now: () => number = () => Date.now(),
  ) {
    this.defaultPendingTtlSeconds = defaultPendingTtlSeconds;
    this.now = now;
  }

  private pruneExpired(): void {
    const now = this.now();
    for (const [key, entry] of this.pending) {
      if (
        entry.expiresAtMs <= now ||
        Date.parse(entry.value.request.expiresAt) <= now
      ) {
        this.pending.delete(key);
      }
    }
    for (const [key, entry] of this.locks) {
      if (entry.expiresAtMs <= now) this.locks.delete(key);
    }
    for (const [key, entry] of this.idempotency) {
      if (entry.expiresAtMs <= now) this.idempotency.delete(key);
    }
  }

  public async savePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds = this.defaultPendingTtlSeconds,
    idempotency?: { key: string; response: StoredIdempotencyRecord },
  ): Promise<void> {
    this.pruneExpired();
    const existing = this.pending.get(record.request.id);
    const cached =
      idempotency &&
      this.idempotency.get(
        REDIS_KEYS.idempotency('create-order', idempotency.key),
      );
    if (cached && cached.expiresAtMs > this.now()) throw requestAlreadyExists();
    if (
      existing &&
      existing.expiresAtMs > this.now() &&
      Date.parse(existing.value.request.expiresAt) > this.now()
    )
      throw requestAlreadyExists();
    this.pending.set(record.request.id, {
      value: structuredClone(record),
      expiresAtMs: this.now() + ttlSeconds * 1000,
    });
    if (idempotency)
      this.idempotency.set(
        REDIS_KEYS.idempotency('create-order', idempotency.key),
        {
          value: structuredClone(idempotency.response),
          expiresAtMs: this.now() + DEFAULT_IDEMPOTENCY_TTL_SECONDS * 1000,
        },
      );
  }

  public async getPendingRequest(
    requestId: string,
  ): Promise<StoredPendingRequest | null> {
    const entry = this.pending.get(requestId);
    if (!entry) {
      return null;
    }

    if (
      entry.expiresAtMs <= this.now() ||
      Date.parse(entry.value.request.expiresAt) <= this.now()
    ) {
      this.pending.delete(requestId);
      return null;
    }

    return structuredClone(entry.value);
  }

  public async listPendingRequests(
    tableId?: string,
  ): Promise<StoredPendingRequest[]> {
    const results: StoredPendingRequest[] = [];
    for (const [id] of this.pending) {
      const record = await this.getPendingRequest(id);
      if (
        record?.request.status === 'PENDING' &&
        (!tableId || record.request.tableId === tableId)
      ) {
        results.push(record);
      }
    }

    return results.sort(
      (a, b) =>
        Date.parse(a.request.createdAt) - Date.parse(b.request.createdAt),
    );
  }

  public async deletePendingRequest(
    requestId: string,
    _tableId: string,
  ): Promise<void> {
    this.pending.delete(requestId);
  }

  public async finalizePendingRequest(
    record: StoredPendingRequest,
    ttlSeconds: number,
  ): Promise<boolean> {
    const existing = this.pending.get(record.request.id);
    if (
      !existing || existing.value.request.status !== 'PENDING' ||
      existing.expiresAtMs <= this.now() ||
      Date.parse(existing.value.request.expiresAt) <= this.now()
    )
      return false;
    this.pending.set(record.request.id, {
      value: structuredClone(record),
      expiresAtMs: this.now() + ttlSeconds * 1000,
    });
    return true;
  }

  public async acquireLock(key: string, ttlMs: number): Promise<string | null> {
    const existing = this.locks.get(key);
    if (existing && existing.expiresAtMs > this.now()) {
      return null;
    }

    const token = randomUUID();
    this.locks.set(key, { value: token, expiresAtMs: this.now() + ttlMs });
    return token;
  }

  public async releaseLock(key: string, token: string): Promise<void> {
    const existing = this.locks.get(key);
    if (existing && existing.value === token) {
      this.locks.delete(key);
    }
  }

  public async getIdempotencyRecord(
    scope: string,
    key: string,
  ): Promise<StoredIdempotencyRecord | null> {
    const entry = this.idempotency.get(REDIS_KEYS.idempotency(scope, key));
    if (!entry) {
      return null;
    }

    if (entry.expiresAtMs <= this.now()) {
      this.idempotency.delete(REDIS_KEYS.idempotency(scope, key));
      return null;
    }

    return structuredClone(entry.value);
  }

  public async saveIdempotencyRecord(
    scope: string,
    key: string,
    record: StoredIdempotencyRecord,
    ttlSeconds = DEFAULT_IDEMPOTENCY_TTL_SECONDS,
  ): Promise<void> {
    this.pruneExpired();
    this.idempotency.set(REDIS_KEYS.idempotency(scope, key), {
      value: structuredClone(record),
      expiresAtMs: this.now() + ttlSeconds * 1000,
    });
  }
}
