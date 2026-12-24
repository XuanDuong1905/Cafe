import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { createCatalogRouter } from './router.js';
import { CatalogService } from './service.js';
import { attachServiceContext } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';

test('catalog refuses to disable a table with an open session before mutating it', async () => {
  let updated = false;
  const db = {
    serviceSession: { count: async () => 1 },
    table: {
      update: async () => {
        updated = true;
      },
    },
  };
  const prisma = {
    $transaction: async (fn: (transaction: typeof db) => unknown) => fn(db),
  } as unknown as PrismaClient;
  await assert.rejects(
    () =>
      new CatalogService(prisma).updateTable('table', {
        operationalStatus: 'INACTIVE',
      }),
    (error) =>
      error instanceof ServiceError && error.code === 'TABLE_HAS_OPEN_SESSION',
  );
  assert.equal(updated, false);
});

test('catalog rejects self-locking and self-demotion before starting a transaction', async () => {
  let called = false;
  const prisma = {
    $transaction: async () => {
      called = true;
    },
  } as unknown as PrismaClient;
  const service = new CatalogService(prisma);
  for (const body of [{ isActive: false }, { role: 'SERVER' as const }]) {
    await assert.rejects(
      () => service.updateAccount('manager', body, 'manager'),
      (error) => error instanceof ServiceError && error.statusCode === 409,
    );
  }
  assert.equal(called, false);
});

test('catalog refuses to delete a dish with historical transactions', async () => {
  let deleted = false;
  const db = {
    orderItem: { count: async () => 1 },
    menuItem: {
      delete: async () => {
        deleted = true;
      },
    },
  };
  const prisma = {
    $transaction: async (fn: (transaction: typeof db) => unknown) => fn(db),
  } as unknown as PrismaClient;
  await assert.rejects(
    () => new CatalogService(prisma).deleteMenuItem('dish'),
    (error) =>
      error instanceof ServiceError &&
      error.code === 'MENU_ITEM_HAS_TRANSACTIONS',
  );
  assert.equal(deleted, false);
});

test('updateAccount keeps sessions when only fullName changes even if role is echoed, and revokes on real privilege/password change', async () => {
  let dbRevokedCount = 0;
  let socketRevokedCount = 0;
  const db = {
    staffAccount: {
      findUnique: async () => ({ role: 'MANAGER', isActive: true }),
      update: async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'mgr-1',
        username: 'manager',
        fullName: String(data.fullName ?? 'Manager'),
        role: String(data.role ?? 'MANAGER'),
        isActive: Boolean(data.isActive ?? true),
      }),
    },
    staffSession: {
      updateMany: async () => {
        dbRevokedCount += 1;
        return { count: 1 };
      },
    },
  };
  const prisma = {
    $transaction: async (fn: (transaction: typeof db) => unknown) => fn(db),
  } as unknown as PrismaClient;
  const service = new CatalogService(prisma);

  await service.updateAccount(
    'mgr-1',
    { fullName: 'Quản lý mới', role: 'MANAGER', isActive: true },
    'mgr-1',
    () => {
      socketRevokedCount += 1;
    },
  );
  assert.equal(dbRevokedCount, 0);
  assert.equal(socketRevokedCount, 0);

  await service.updateAccount(
    'staff-2',
    { role: 'BARISTA' },
    'mgr-1',
    () => {
      socketRevokedCount += 1;
    },
  );
  assert.equal(dbRevokedCount, 1);
  assert.equal(socketRevokedCount, 1);

  await service.updateAccount(
    'staff-2',
    { resetPassword: 'NewPassword@123' },
    'mgr-1',
    () => {
      socketRevokedCount += 1;
    },
  );
  assert.equal(dbRevokedCount, 2);
  assert.equal(socketRevokedCount, 2);
});

test('catalog router validates imageUrl protocol and normalizes blank strings to null', async () => {
  process.env.ALLOW_DEV_STAFF_HEADERS = 'true';
  const saved: Array<Record<string, unknown>> = [];
  const prisma = {
    menuItem: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        saved.push(data);
        return { id: 'item-1', ...data };
      },
    },
  } as unknown as PrismaClient;

  const app = express();
  app.use(express.json());
  app.use('/api', attachServiceContext(), createCatalogRouter(prisma));
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'invalid' });
      return;
    }
    if (err instanceof ServiceError) {
      res.status(err.statusCode).json(err.toApiError());
      return;
    }
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'err' });
  };
  app.use(onError);

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const baseBody = {
      code: 'CF-IMG',
      name: 'Latte',
      priceVnd: 55000,
      categoryId: 'cat-1',
      status: 'CON_MON',
    };
    const headers = {
      'content-type': 'application/json',
      'x-staff-role': 'MANAGER',
      'x-staff-id': 'manager-1',
    };

    for (const badUrl of [
      'javascript:alert(1)',
      'data:image/svg+xml,<svg/>',
      '//evil.example/x.png',
      'http://insecure.example/a.png',
    ]) {
      const res = await fetch(`${baseUrl}/api/admin/menu-items`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...baseBody, imageUrl: badUrl }),
      });
      assert.equal(res.status, 400, `Expected 400 for ${badUrl}`);
    }

    for (const [input, expected] of [
      ['/drinks/caffe-latte.png', '/drinks/caffe-latte.png'],
      ['https://cdn.example.com/drink.png', 'https://cdn.example.com/drink.png'],
      ['   ', null],
    ] as const) {
      const res = await fetch(`${baseUrl}/api/admin/menu-items`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...baseBody, imageUrl: input }),
      });
      assert.equal(res.status, 201, `Expected 201 for ${String(input)}`);
      assert.equal(saved[saved.length - 1]?.imageUrl, expected);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
