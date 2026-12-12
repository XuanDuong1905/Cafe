import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '@prisma/client';
import { CatalogService } from './service.js';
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
