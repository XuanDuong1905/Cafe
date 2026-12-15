import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import express from 'express';

import {
  AuthService,
  createAuthenticateStaffMiddleware,
  createAuthRouter,
  InMemoryAuthRepository,
} from '../auth/index.js';

import { CatalogError } from './errors.js';
import { InMemoryCatalogRepository } from './repository.js';
import { createCatalogRouter } from './router.js';
import { CatalogService } from './service.js';

function createCatalogFixture() {
  const repository = new InMemoryCatalogRepository();
  const service = new CatalogService(repository);
  return { repository, service };
}

describe('Catalog module (TV3 — CN-01, CN-11, CN-12, QD-01, QD-03, TC-14)', () => {
  it('GET /api/menu returns category, description, status, hides NGUNG_BAN and shows TAM_HET', async () => {
    const { service } = createCatalogFixture();
    const menu = await service.getPublicMenu();

    assert.ok(menu.categories.length >= 3);
    assert.ok(menu.items.every((item) => item.status !== 'NGUNG_BAN'));
    const soldOut = menu.items.find((item) => item.status === 'TAM_HET');
    assert.ok(soldOut, 'Expected TAM_HET item to remain visible in public menu');
    assert.equal(soldOut.available, false);
    assert.ok(soldOut.categoryName.length > 0);
    assert.ok(soldOut.description.length > 0);
  });

  it('TC-14 / QD-03: creates, updates, and deletes menu items while rejecting non-positive prices and items with transactions', async () => {
    const { repository, service } = createCatalogFixture();

    const created = await service.createMenuItem({
      name: 'Cold Brew Cam Sả',
      description: 'Cà phê ủ lạnh thanh mát.',
      priceVnd: 42000,
      categoryId: 'cat-coffee',
      status: 'CON_MON',
    });
    assert.equal(created.name, 'Cold Brew Cam Sả');
    assert.equal(created.priceVnd, 42000);
    assert.equal(created.available, true);

    await assert.rejects(
      () =>
        service.createMenuItem({
          name: 'Món giá 0',
          priceVnd: 0,
          categoryId: 'cat-coffee',
        }),
      (err: unknown) => err instanceof CatalogError && err.code === 'VALIDATION_ERROR',
    );

    await assert.rejects(
      () =>
        service.createMenuItem({
          name: 'Món giá âm',
          priceVnd: -10000,
          categoryId: 'cat-coffee',
        }),
      (err: unknown) => err instanceof CatalogError && err.code === 'VALIDATION_ERROR',
    );

    const updated = await service.updateMenuItem(created.id, {
      priceVnd: 45000,
      status: 'TAM_HET',
    });
    assert.equal(updated.priceVnd, 45000);
    assert.equal(updated.status, 'TAM_HET');
    assert.equal(updated.available, false);

    // Item without transactions can be deleted
    const deleted = await service.deleteMenuItem(created.id);
    assert.equal(deleted.deletedId, created.id);

    // Item with transactions cannot be deleted
    repository.setMenuItemHasTransactions('menu-cf-sua', true);
    await assert.rejects(
      () => service.deleteMenuItem('menu-cf-sua'),
      (err: unknown) => err instanceof CatalogError && err.code === 'MENU_ITEM_HAS_TRANSACTIONS',
    );
  });

  it('TC-14 / QD-01: manages tables & QR codes and blocks deactivating a table with an OPEN session', async () => {
    const { repository, service } = createCatalogFixture();

    const created = await service.createTable({
      code: 'B10',
      name: 'Bàn 10',
      area: 'Ban công',
    });
    assert.equal(created.code, 'B10');
    assert.equal(created.qrCode, 'QR-B10');
    assert.equal(created.operationalStatus, 'ACTIVE');

    await assert.rejects(
      () => service.createTable({ code: 'B10', name: 'Trùng mã' }),
      (err: unknown) => err instanceof CatalogError && err.code === 'TABLE_CODE_TAKEN',
    );

    await assert.rejects(
      () => service.createTable({ code: 'B11', name: 'Trùng QR', qrCode: 'QR-B10' }),
      (err: unknown) => err instanceof CatalogError && err.code === 'TABLE_QR_TAKEN',
    );

    // Open session blocks deactivating the table
    repository.setTableOpenSession(created.id, true);
    await assert.rejects(
      () => service.updateTable(created.id, { operationalStatus: 'INACTIVE' }),
      (err: unknown) => err instanceof CatalogError && err.code === 'TABLE_HAS_OPEN_SESSION',
    );

    // Once session closes, deactivating succeeds
    repository.setTableOpenSession(created.id, false);
    const deactivated = await service.updateTable(created.id, { operationalStatus: 'INACTIVE' });
    assert.equal(deactivated.operationalStatus, 'INACTIVE');

    // PA02 UC-S02 & PA03 UNIQUE(area, name): duplicate name in same area rejected, different area allowed
    await assert.rejects(
      () => service.createTable({ code: 'B12', name: 'bàn 10', area: 'ban công' }),
      (err: unknown) => err instanceof CatalogError && err.code === 'TABLE_AREA_NAME_TAKEN',
    );
    const sameNameOtherArea = await service.createTable({
      code: 'B12',
      name: 'Bàn 10',
      area: 'Tầng 2',
    });
    assert.equal(sameNameOtherArea.area, 'Tầng 2');

    // PA02 UC-S02 (3a): regenerate QR generates a fresh unique token
    const regenerated = await service.regenerateTableQr(created.id);
    assert.notEqual(regenerated.qrCode, created.qrCode);
    assert.ok(regenerated.qrCode.startsWith('QR-B10-'));
  });

  it('PA03 uq_dishes_name_active: blocks duplicate active dish names but allows reusing a discontinued dish name', async () => {
    const { service } = createCatalogFixture();

    await assert.rejects(
      () =>
        service.createMenuItem({
          name: 'cà phê sữa đá',
          priceVnd: 32000,
          categoryId: 'cat-coffee',
          status: 'CON_MON',
        }),
      (err: unknown) => err instanceof CatalogError && err.code === 'MENU_ITEM_NAME_TAKEN',
    );

    // Seeded 'Trà sen vàng (mùa cũ)' has status NGUNG_BAN -> reusing its name for a new active dish succeeds
    const recreated = await service.createMenuItem({
      name: 'Trà sen vàng (mùa cũ)',
      priceVnd: 44000,
      categoryId: 'cat-tea',
      status: 'CON_MON',
    });
    assert.equal(recreated.status, 'CON_MON');
  });

  it('TC-13: enforces MANAGER-only access on /api/admin/menu-items and /api/admin/tables while /api/menu stays public', async () => {
    const authService = new AuthService({
      repository: new InMemoryAuthRepository(),
      jwtSecret: 'test-jwt-secret-key-for-catalog-tests',
    });
    const catalogService = new CatalogService(new InMemoryCatalogRepository());

    const app = express();
    app.use(express.json());
    app.use('/api', createAuthenticateStaffMiddleware(authService));
    app.use('/api', createAuthRouter(authService));
    app.use('/api', createCatalogRouter(catalogService));

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    assert(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      // Public menu works without auth
      const publicMenu = await fetch(`${baseUrl}/api/menu`);
      assert.equal(publicMenu.status, 200);

      // Unauthenticated request to admin menu fails with 401
      const unauthAdmin = await fetch(`${baseUrl}/api/admin/menu-items`);
      assert.equal(unauthAdmin.status, 401);

      // SERVER cannot update menu prices (TC-13)
      const serverLogin = await authService.login({ username: 'server', password: 'Server@123' });
      const serverForbidden = await fetch(`${baseUrl}/api/admin/menu-items/menu-cf-sua`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${serverLogin.accessToken}`,
        },
        body: JSON.stringify({ priceVnd: 99000 }),
      });
      assert.equal(serverForbidden.status, 403);

      // MANAGER can fetch and update menu
      const managerLogin = await authService.login({ username: 'manager', password: 'Manager@123' });
      const managerOk = await fetch(`${baseUrl}/api/admin/menu-items/menu-cf-sua`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${managerLogin.accessToken}`,
        },
        body: JSON.stringify({ priceVnd: 35000 }),
      });
      assert.equal(managerOk.status, 200);
      const updatedBody = (await managerOk.json()) as { item: { priceVnd: number } };
      assert.equal(updatedBody.item.priceVnd, 35000);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
