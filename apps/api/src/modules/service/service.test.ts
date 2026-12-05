import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { StaffUserContext } from './auth.js';
import { ServiceError } from './errors.js';
import type { ServiceEventPublisher } from './events.js';
import { InMemoryPendingStore } from './pending-store.js';
import { InMemoryServiceRepository, type MenuItemRecord } from './repository.js';
import { ServiceFlow } from './service.js';

interface RecordedEvent {
  type: 'order:pending' | 'order:confirmed' | 'order:updated' | 'item:updated' | 'session:closed';
  payload: unknown;
}

function createFixture(options?: {
  initialNow?: number;
  pendingTtlSeconds?: number;
  shouldFailNextTransaction?: () => boolean;
}) {
  let currentNow = options?.initialNow ?? Date.parse('2026-12-05T08:00:00.000Z');
  const events: RecordedEvent[] = [];

  const publisher: ServiceEventPublisher = {
    emitOrderPending: (request) => events.push({ type: 'order:pending', payload: request }),
    emitOrderConfirmed: (payload) => events.push({ type: 'order:confirmed', payload }),
    emitOrderUpdated: (payload) => events.push({ type: 'order:updated', payload }),
    emitItemUpdated: (payload) => events.push({ type: 'item:updated', payload }),
    emitSessionClosed: (payload) => events.push({ type: 'session:closed', payload }),
  };

  const initialMenuItems: MenuItemRecord[] = [
    { id: 'coffee', code: 'CF01', name: 'Cà phê sữa đá', priceVnd: 30000, available: true },
    { id: 'tea', code: 'TR01', name: 'Trà đào cam sả', priceVnd: 35000, available: true },
    { id: 'soldout', code: 'SO01', name: 'Bánh croissant', priceVnd: 40000, available: false },
  ];

  const repository = new InMemoryServiceRepository({
    initialMenuItems,
    initialTables: [
      {
        id: 'tbl-1',
        code: 'B01',
        name: 'Bàn 01',
        qrCode: 'QR-B01',
        operationalStatus: 'ACTIVE',
        status: 'EMPTY',
      },
      {
        id: 'tbl-inactive',
        code: 'B99',
        name: 'Bàn 99',
        qrCode: 'QR-B99',
        operationalStatus: 'INACTIVE',
        status: 'EMPTY',
      },
    ],
    shouldFailNextTransaction: options?.shouldFailNextTransaction,
  });

  const pendingStore = new InMemoryPendingStore(
    options?.pendingTtlSeconds ?? 900,
    () => currentNow,
  );

  const service = new ServiceFlow({
    repository,
    pendingStore,
    publisher,
    pendingTtlSeconds: options?.pendingTtlSeconds ?? 900,
    now: () => currentNow,
  });

  const serverStaff: StaffUserContext = { id: 'staff-server-1', role: 'SERVER' };
  const baristaStaff: StaffUserContext = { id: 'staff-barista-1', role: 'BARISTA' };

  return {
    repository,
    pendingStore,
    service,
    events,
    serverStaff,
    baristaStaff,
    advanceTimeMs: (ms: number) => {
      currentNow += ms;
    },
  };
}

describe('ServiceFlow acceptance criteria (TV1)', () => {
  it('TC-01: validates active QR, rejects invalid QR and inactive table', async () => {
    const { service } = createFixture();

    const ok = await service.accessTableByQr('QR-B01');
    assert.equal(ok.table.code, 'B01');
    assert.equal(ok.hasOpenSession, false);

    await assert.rejects(
      () => service.accessTableByQr('QR-UNKNOWN'),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_QR',
    );

    await assert.rejects(
      () => service.accessTableByQr('QR-B99'),
      (err: unknown) => err instanceof ServiceError && err.code === 'TABLE_INACTIVE',
    );
  });

  it('TC-02: initial request stays PENDING in Redis (not in KDS) until SERVER approves; add-on saves directly', async () => {
    const { service, events, serverStaff, baristaStaff } = createFixture();

    // Validation errors: empty list, zero, negative, non-integer
    await assert.rejects(
      () => service.createOrder({ qrCode: 'QR-B01', items: [] }),
      (err: unknown) => err instanceof ServiceError && err.code === 'VALIDATION_ERROR',
    );
    await assert.rejects(
      () => service.createOrder({ qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 0 }] }),
      (err: unknown) => err instanceof ServiceError && err.code === 'VALIDATION_ERROR',
    );
    await assert.rejects(
      () => service.createOrder({ qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 1.5 }] }),
      (err: unknown) => err instanceof ServiceError && err.code === 'VALIDATION_ERROR',
    );

    // Submit initial order
    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 2, expectedPriceVnd: 30000, note: 'Ít đá' }],
    });
    assert.equal(created.statusCode, 202);
    assert.equal(created.payload.mode, 'PENDING');
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'order:pending');

    // KDS must NOT see pending request
    const kdsBefore = await service.getKdsQueue(baristaStaff);
    assert.equal(kdsBefore.queue.length, 0);

    // Approve by SERVER
    const approved = await service.approvePendingRequest(created.payload.request.id, serverStaff);
    assert.equal(approved.session.status, 'OPEN');
    assert.equal(approved.order.items.length, 1);
    assert.equal(approved.order.items[0].status, 'CONFIRMED');
    assert.equal(approved.order.items[0].note, 'Ít đá');

    // KDS now sees confirmed item
    const kdsAfter = await service.getKdsQueue(baristaStaff);
    assert.equal(kdsAfter.queue.length, 1);

    // Add-on with valid sessionToken skips approval and writes directly to order
    const updatedOrder = await service.addItemsToOrder(
      approved.order.id,
      { items: [{ menuItemId: 'tea', quantity: 1, expectedPriceVnd: 35000 }] },
      { sessionToken: approved.sessionToken },
    );
    assert.equal(updatedOrder.items.length, 2);
    assert.equal(updatedOrder.totalVnd, 95000);
  });

  it('TC-03: rejects unavailable menu item at submission and when becoming unavailable before approval', async () => {
    const { service, repository, serverStaff, baristaStaff } = createFixture();

    await assert.rejects(
      () => service.createOrder({ qrCode: 'QR-B01', items: [{ menuItemId: 'soldout', quantity: 1 }] }),
      (err: unknown) => err instanceof ServiceError && err.code === 'MENU_ITEM_UNAVAILABLE',
    );

    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(created.payload.mode, 'PENDING');
    const pendingRequestId = created.payload.request.id;

    // Manager marks coffee unavailable before server approves
    repository.upsertFallbackMenuItem({
      id: 'coffee',
      code: 'CF01',
      name: 'Cà phê sữa đá',
      priceVnd: 30000,
      available: false,
    });

    await assert.rejects(
      () => service.approvePendingRequest(pendingRequestId, serverStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'MENU_ITEM_UNAVAILABLE',
    );

    const kds = await service.getKdsQueue(baristaStaff);
    assert.equal(kds.queue.length, 0);
  });

  it('TC-04: rejects price mismatch before submit and preserves locked price after price update', async () => {
    const { service, repository, serverStaff } = createFixture();

    // Price changed from 30k to 35k before submit
    repository.upsertFallbackMenuItem({
      id: 'coffee',
      code: 'CF01',
      name: 'Cà phê sữa đá',
      priceVnd: 35000,
      available: true,
    });

    await assert.rejects(
      () =>
        service.createOrder({
          qrCode: 'QR-B01',
          items: [{ menuItemId: 'coffee', quantity: 2, expectedPriceVnd: 30000 }],
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'PRICE_CHANGED',
    );

    // Reset to 30k, submit & approve 2 cups = 60k
    repository.upsertFallbackMenuItem({
      id: 'coffee',
      code: 'CF01',
      name: 'Cà phê sữa đá',
      priceVnd: 30000,
      available: true,
    });
    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 2, expectedPriceVnd: 30000 }],
    });
    assert.equal(created.payload.mode, 'PENDING');
    const approved = await service.approvePendingRequest(created.payload.request.id, serverStaff);
    assert.equal(approved.order.totalVnd, 60000);

    // Price increases to 35k; add 1 more cup -> total = 60k + 35k = 95k
    repository.upsertFallbackMenuItem({
      id: 'coffee',
      code: 'CF01',
      name: 'Cà phê sữa đá',
      priceVnd: 35000,
      available: true,
    });
    const afterAdd = await service.addItemsToOrder(
      approved.order.id,
      { items: [{ menuItemId: 'coffee', quantity: 1, expectedPriceVnd: 35000 }] },
      { sessionToken: approved.sessionToken },
    );
    assert.equal(afterAdd.items.length, 2);
    assert.equal(afterAdd.items[0].unitPriceVnd, 30000);
    assert.equal(afterAdd.items[1].unitPriceVnd, 35000);
    assert.equal(afterAdd.totalVnd, 95000);
  });

  it('TC-05: idempotency key prevents duplicates and two guests at same table merge into one order', async () => {
    const { service, serverStaff } = createFixture();

    const first = await service.createOrder(
      { qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 1 }] },
      { idempotencyKey: 'idem-guest-1' },
    );
    const retry = await service.createOrder(
      { qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 1 }] },
      { idempotencyKey: 'idem-guest-1' },
    );
    assert.equal(first.payload.mode, 'PENDING');
    assert.equal(retry.payload.mode, 'PENDING');
    assert.equal(first.payload.request.id, retry.payload.request.id);

    const guest2 = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'tea', quantity: 1 }],
    });
    assert.equal(guest2.payload.mode, 'PENDING');

    const app1 = await service.approvePendingRequest(first.payload.request.id, serverStaff);
    const app2 = await service.approvePendingRequest(guest2.payload.request.id, serverStaff);

    assert.equal(app1.session.id, app2.session.id);
    assert.equal(app1.order.id, app2.order.id);
    assert.equal(app2.order.items.length, 2);
  });

  it('TC-06 & TC-17: KDS one-way progress, RBAC separation, and no duplicate serve', async () => {
    const { service, serverStaff, baristaStaff } = createFixture();

    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(created.payload.mode, 'PENDING');
    const approved = await service.approvePendingRequest(created.payload.request.id, serverStaff);
    const itemId = approved.order.items[0].id;

    // Cannot skip CONFIRMED -> READY
    await assert.rejects(
      () => service.updateItemKdsStatus(itemId, 'READY', baristaStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_STATE_TRANSITION',
    );

    const prep = await service.updateItemKdsStatus(itemId, 'PREPARING', baristaStaff);
    assert.equal(prep.item.status, 'PREPARING');

    const ready = await service.updateItemKdsStatus(itemId, 'READY', baristaStaff);
    assert.equal(ready.item.status, 'READY');

    // BARISTA cannot mark SERVED
    await assert.rejects(
      () => service.markItemServed(itemId, baristaStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN',
    );

    // SERVER marks SERVED once; second call fails (TC-17)
    const served = await service.markItemServed(itemId, serverStaff);
    assert.equal(served.item.status, 'SERVED');

    await assert.rejects(
      () => service.markItemServed(itemId, serverStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_STATE_TRANSITION',
    );
  });

  it('TC-07, TC-08, TC-09: edit/cancel rules, unavailable with mandatory reason, and payment lock', async () => {
    const { service, repository, serverStaff, baristaStaff } = createFixture();

    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [
        { menuItemId: 'coffee', quantity: 2 },
        { menuItemId: 'tea', quantity: 1 },
      ],
    });
    assert.equal(created.payload.mode, 'PENDING');
    const approved = await service.approvePendingRequest(created.payload.request.id, serverStaff);
    const [coffeeItem, teaItem] = approved.order.items;

    // TC-07: Reduce coffee 2 -> 1 while CONFIRMED
    const reduced = await service.updateOrderItem(
      approved.order.id,
      coffeeItem.id,
      { quantity: 1 },
      { sessionToken: approved.sessionToken },
    );
    assert.equal(reduced.item.quantity, 1);
    assert.equal(reduced.order.totalVnd, 65000);
    assert.equal(reduced.auditLog.action, 'UPDATE_QUANTITY');

    // TC-08: Unavailable without reason rejected
    await assert.rejects(
      () => service.markItemUnavailable(teaItem.id, '   ', baristaStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'VALIDATION_ERROR',
    );

    // Mark tea unavailable with reason, then customer cancels it
    const unavail = await service.markItemUnavailable(teaItem.id, 'Hết đào', baristaStaff);
    assert.equal(unavail.item.status, 'UNAVAILABLE');
    assert.equal(unavail.item.unavailableReason, 'Hết đào');

    const cancelledTea = await service.updateOrderItem(
      approved.order.id,
      teaItem.id,
      { cancel: true, reason: 'Khách đồng ý hủy' },
      { sessionToken: approved.sessionToken },
    );
    assert.equal(cancelledTea.item.status, 'CANCELLED');
    assert.equal(cancelledTea.order.totalVnd, 30000);

    // TC-07: Once PREPARING starts, customer cannot edit or cancel
    await service.updateItemKdsStatus(coffeeItem.id, 'PREPARING', baristaStaff);
    await assert.rejects(
      () =>
        service.updateOrderItem(
          approved.order.id,
          coffeeItem.id,
          { cancel: true },
          { sessionToken: approved.sessionToken },
        ),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_STATE_TRANSITION',
    );

    // TC-09: Order locked in PAYMENT_PENDING rejects add-on
    repository.setOrderStatusForTest(approved.order.id, 'PAYMENT_PENDING');
    await assert.rejects(
      () =>
        service.addItemsToOrder(
          approved.order.id,
          { items: [{ menuItemId: 'coffee', quantity: 1 }] },
          { sessionToken: approved.sessionToken },
        ),
      (err: unknown) => err instanceof ServiceError && err.code === 'ORDER_LOCKED_FOR_PAYMENT',
    );
  });

  it('TC-11 & TC-12: close all-cancelled session without payment and isolate Session A from Session B', async () => {
    const { service, serverStaff } = createFixture();

    // Session A
    const reqA = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(reqA.payload.mode, 'PENDING');
    const sessionA = await service.approvePendingRequest(reqA.payload.request.id, serverStaff);

    // Cannot close-empty while active item exists
    await assert.rejects(
      () => service.closeEmptySession(sessionA.session.id, serverStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'SESSION_HAS_BILLABLE_ITEMS',
    );

    // Cancel all items -> close-empty succeeds (TC-12)
    await service.updateOrderItem(
      sessionA.order.id,
      sessionA.order.items[0].id,
      { cancel: true },
      { sessionToken: sessionA.sessionToken },
    );
    const closedA = await service.closeEmptySession(sessionA.session.id, serverStaff);
    assert.equal(closedA.session.status, 'CLOSED');
    assert.equal(closedA.order?.status, 'CANCELLED');
    assert.equal(closedA.table.status, 'EMPTY');

    // Session B opens on the same table
    const reqB = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'tea', quantity: 1 }],
    });
    assert.equal(reqB.payload.mode, 'PENDING');
    const sessionB = await service.approvePendingRequest(reqB.payload.request.id, serverStaff);

    // TC-11: Session A token cannot access or add to Session B
    const accessWithOldToken = await service.accessTableByQr('QR-B01', sessionA.sessionToken);
    assert.equal(accessWithOldToken.hasOpenSession, true);
    assert.equal(accessWithOldToken.hasSessionAccess, false);
    assert.equal(accessWithOldToken.order, null);

    await assert.rejects(
      () => service.getOrder(sessionB.order.id, { sessionToken: sessionA.sessionToken }),
      (err: unknown) => err instanceof ServiceError && err.code === 'SESSION_ACCESS_DENIED',
    );
    await assert.rejects(
      () =>
        service.addItemsToOrder(
          sessionB.order.id,
          { items: [{ menuItemId: 'coffee', quantity: 1 }] },
          { sessionToken: sessionA.sessionToken },
        ),
      (err: unknown) => err instanceof ServiceError && err.code === 'SESSION_ACCESS_DENIED',
    );
  });

  it('TC-19: expired pending request cannot be approved; DB commit failure preserves Redis pending and emits no KDS event', async () => {
    // Part 1: Expired pending request
    const expiredFixture = createFixture({ pendingTtlSeconds: 60 });
    const req = await expiredFixture.service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(req.payload.mode, 'PENDING');
    const expiredRequestId = req.payload.request.id;
    expiredFixture.advanceTimeMs(61_000);

    await assert.rejects(
      () => expiredFixture.service.approvePendingRequest(expiredRequestId, expiredFixture.serverStaff),
      (err: unknown) => err instanceof ServiceError && err.code === 'REQUEST_EXPIRED',
    );

    // Part 2: DB commit failure preserves Redis pending record and emits NO order:confirmed event
    let failOnce = true;
    const failFixture = createFixture({
      shouldFailNextTransaction: () => {
        if (failOnce) {
          failOnce = false;
          return true;
        }
        return false;
      },
    });

    const req2 = await failFixture.service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(req2.payload.mode, 'PENDING');
    const retryRequestId = req2.payload.request.id;

    await assert.rejects(() =>
      failFixture.service.approvePendingRequest(retryRequestId, failFixture.serverStaff),
    );

    // Pending request must still exist in Redis and NO order:confirmed was emitted
    const stillPending = await failFixture.pendingStore.getPendingRequest(retryRequestId);
    assert.ok(stillPending, 'Pending request must remain in Redis when DB commit fails');
    assert.equal(
      failFixture.events.some((e) => e.type === 'order:confirmed'),
      false,
    );

    // Subsequent retry succeeds cleanly and deletes Redis pending record
    const approved = await failFixture.service.approvePendingRequest(
      retryRequestId,
      failFixture.serverStaff,
    );
    assert.equal(approved.session.status, 'OPEN');
    assert.equal(
      await failFixture.pendingStore.getPendingRequest(retryRequestId),
      null,
    );
    assert.equal(
      failFixture.events.some((e) => e.type === 'order:confirmed'),
      true,
    );
  });
});
