import assert from 'node:assert/strict';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { AuthService } from './service.js';
import { ServiceError } from '../service/errors.js';
import { createServer } from 'node:http';
import { io } from 'socket.io-client';
import { createSocketGateway } from '../../realtime/socket.js';
import { InMemoryServiceRepository } from '../service/repository.js';
import { InMemoryPendingStore } from '../service/pending-store.js';

const secret = 'test-secret-at-least-thirty-two-characters';
const token = (expiresIn: number = 3600) =>
  jwt.sign({ sessionId: 'session-1', role: 'SERVER' }, secret, {
    subject: 'staff-1',
    issuer: 'g18-coffee',
    audience: 'g18-staff',
    expiresIn,
  });

test('valid JWT database errors propagate without being converted to 401', async () => {
  const outage = new Error('Temporary database outage');
  const auth = new AuthService(
    {
      staffSession: {
        findUnique: async () => {
          throw outage;
        },
      },
    } as unknown as PrismaClient,
    secret,
  );
  await assert.rejects(
    () => auth.authenticate(token()),
    (error) => error === outage,
  );
});

test('invalid, expired and revoked sessions remain unauthorized', async () => {
  let lookups = 0;
  const auth = new AuthService(
    {
      staffSession: {
        findUnique: async () => {
          lookups++;
          return null;
        },
      },
    } as unknown as PrismaClient,
    secret,
  );
  for (const value of ['malformed', token(-1), token()]) {
    await assert.rejects(
      () => auth.authenticate(value),
      (error) => error instanceof ServiceError && error.statusCode === 401,
    );
  }
  assert.equal(lookups, 1);
});

test('Socket.IO distinguishes database outages from invalid credentials', async () => {
  const httpServer = createServer();
  const auth = new AuthService(
    {
      staffSession: {
        findUnique: async () => {
          throw new Error('Database unavailable');
        },
      },
    } as unknown as PrismaClient,
    secret,
  );
  const gateway = createSocketGateway({
    httpServer,
    repository: new InMemoryServiceRepository(),
    pendingStore: new InMemoryPendingStore(),
    auth,
  });
  await new Promise<void>((resolve) =>
    httpServer.listen(0, '127.0.0.1', resolve),
  );
  const url = `http://127.0.0.1:${(httpServer.address() as { port: number }).port}`;
  try {
    for (const [value, expected] of [
      [token(), 'AUTH_UNAVAILABLE'],
      ['invalid', 'UNAUTHORIZED'],
    ]) {
      const socket = io(url, {
        auth: { token: value },
        autoConnect: false,
        transports: ['websocket'],
        reconnection: false,
        timeout: 2000,
      });
      try {
        const failed = new Promise<Error>((resolve) =>
          socket.once('connect_error', resolve),
        );
        socket.connect();
        assert.equal((await failed).message, expected);
      } finally {
        socket.disconnect();
      }
    }
  } finally {
    await new Promise<void>((resolve) => gateway.io.close(() => resolve()));
  }
});
