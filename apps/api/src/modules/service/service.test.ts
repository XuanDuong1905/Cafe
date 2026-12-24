import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { StaffUserContext } from './auth.js';
import { ServiceError } from './errors.js';
import type { ServiceEventPublisher } from './events.js';
import { InMemoryPendingStore } from './pending-store.js';
import { InMemoryServiceRepository, type MenuItemRecord } from './repository.js';
import { ServiceFlow } from './service.js';

interface RecordedEvent {
  type:
    | 'order:pending'
    | 'order:pending:cancelled'
    | 'order:confirmed'
    | 'order:updated'
    | 'item:updated'
    | 'session:closed';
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
    emitPendingCancelled: (request) =>
      events.push({ type: 'order:pending:cancelled', payload: request }),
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
  it('replays the same pending request when its atomic save succeeds but the reply is lost', async (t) => {
    const { service, pendingStore, events } = createFixture();
    const save = pendingStore.savePendingRequest.bind(pendingStore);
    let fail = true;
    t.mock.method(pendingStore, 'savePendingRequest', async (...args: Parameters<typeof save>) => {
      await save(...args);
      if (fail) { fail = false; throw new Error('Lost Redis reply after commit'); }
    });
    const body = { qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 1 }] };
    await assert.rejects(() => service.createOrder(body, { idempotencyKey: 'pending-retry' }));
    const original = (await pendingStore.listPendingRequests())[0];
    const retried = await service.createOrder(body, { idempotencyKey: 'pending-retry' });
    assert.equal(retried.payload.mode, 'PENDING');
    if (retried.payload.mode !== 'PENDING') return;
    assert.equal(retried.payload.request.id, original.request.id);
    assert.equal(retried.payload.pendingToken, original.pendingToken);
    assert.equal((await pendingStore.listPendingRequests()).length, 1);
    assert.equal(events.filter(event => event.type === 'order:pending').length, 1);
  });
  it('rejects oversized pending requests, add-ons and quantity edits without committing them', async () => {
    const { service, repository, serverStaff, pendingStore } = createFixture();
    repository.upsertFallbackMenuItem({ id: 'coffee', code: 'CF01', name: 'Coffee', priceVnd: 10000000, available: true });
    const tooBig = { qrCode: 'QR-B01', items: [1, 2, 3].map(() => ({ menuItemId: 'coffee', quantity: 100 })) };
    await assert.rejects(() => service.createOrder(tooBig), error => error instanceof ServiceError && error.statusCode === 400);
    assert.equal((await pendingStore.listPendingRequests()).length, 0);
    const small = await service.createOrder({ qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 100 }, { menuItemId: 'coffee', quantity: 100 }, { menuItemId: 'coffee', quantity: 1 }] });
    if (small.payload.mode !== 'PENDING') throw new Error('Expected pending');
    const approved = await service.approvePendingRequest(small.payload.request.id, serverStaff);
    const options = { sessionToken: approved.sessionToken };
    await assert.rejects(() => service.addItemsToOrder(approved.order.id, { items: [{ menuItemId: 'coffee', quantity: 100 }] }, options), error => error instanceof ServiceError && error.statusCode === 400);
    await assert.rejects(() => service.updateOrderItem(approved.order.id, approved.order.items[2].id, { quantity: 100 }, options), error => error instanceof ServiceError && error.statusCode === 400);
    const order = await service.getOrder(approved.order.id, options);
    assert.equal(order.items.length, 3);
    assert.equal(order.items[2].quantity, 1);
    assert.equal(order.totalVnd, 2010000000);
  });
  it('closes a session without payment after the customer cancels the unavailable item', async () => {
    const { service, serverStaff, baristaStaff } = createFixture();
    const created = await service.createOrder({ qrCode: 'QR-B01', items: [{ menuItemId: 'coffee', quantity: 2 }] });
    assert.equal(created.payload.mode, 'PENDING');
    if (created.payload.mode !== 'PENDING') return;
    const approved = await service.approvePendingRequest(created.payload.request.id, serverStaff);
    const unavailable = await service.markItemUnavailable(approved.order.items[0].id, 'Hết nguyên liệu', baristaStaff);
    assert.equal(unavailable.order.totalVnd, 60000);
    await assert.rejects(
      () => service.closeEmptySession(approved.session.id, serverStaff),
      (error) =>
        error instanceof ServiceError &&
        error.code === 'UNRESOLVED_UNAVAILABLE_ITEMS',
    );
    const resolved = await service.updateOrderItem(
      approved.order.id,
      unavailable.item.id,
      { cancel: true },
      { sessionToken: approved.sessionToken },
    );
    assert.equal(resolved.order.totalVnd, 0);
    const closed = await service.closeEmptySession(approved.session.id, serverStaff);
    assert.equal(closed.session.status, 'CLOSED');
    assert.equal(closed.order?.status, 'CANCELLED');
    assert.equal(closed.table.status, 'EMPTY');
  });
  it('recovers pending cleanup and notifications after a Redis failure following database commit', async (t) => {
    const { service, repository, pendingStore, events, serverStaff } =
      createFixture();
    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    assert.equal(created.payload.mode, 'PENDING');
    if (created.payload.mode !== 'PENDING') return;
    assert.match(
      created.payload.request.id,
      /^REQ-[A-F0-9]{8}-[A-F0-9]{4}-4[A-F0-9]{3}-[89AB][A-F0-9]{3}-[A-F0-9]{12}$/,
    );
    const requestId = created.payload.request.id;
    const remove = pendingStore.deletePendingRequest.bind(pendingStore);
    let failed = false;
    t.mock.method(
      pendingStore,
      'deletePendingRequest',
      async (id: string, tableId: string) => {
        if (!failed) {
          failed = true;
          throw new Error('Redis unavailable after commit');
        }
        return remove(id, tableId);
      },
    );
    await assert.rejects(() =>
      service.approvePendingRequest(requestId, serverStaff),
    );
    assert.equal((await repository.listOpenOrders()).length, 1);
    assert.equal((await pendingStore.listPendingRequests()).length, 1);
    const result = await service.approvePendingRequest(requestId, serverStaff);
    assert.equal((await pendingStore.listPendingRequests()).length, 0);
    assert.equal((await repository.listOpenOrders()).length, 1);
    assert.equal(result.order.items.length, 1);
    assert.equal(
      events.filter((event) => event.type === 'order:confirmed').length,
      1,
    );
    assert.equal(
      (await service.getRequestStatus(requestId, created.payload.pendingToken))
        .mode,
      'APPROVED',
    );
  });

  it('retries notification failures without a second order, token, or approval cache', async (t) => {
    const { service, repository, pendingStore, serverStaff } = createFixture();
    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    if (created.payload.mode !== 'PENDING')
      throw new Error('Expected pending request');
    const requestId = created.payload.request.id;
    t.mock.method(pendingStore, 'saveIdempotencyRecord', async () => {
      throw new Error('Approval must not depend on a redundant Redis cache');
    });
    const { NOOP_SERVICE_EVENT_PUBLISHER } = await import('./events.js');
    let emitted = 0;
    const recovered = new ServiceFlow({
      repository,
      pendingStore,
      publisher: {
        ...NOOP_SERVICE_EVENT_PUBLISHER,
        emitOrderConfirmed: () => {
          if (++emitted === 1) throw new Error('Notification failed');
        },
      },
    });
    await assert.rejects(() =>
      recovered.approvePendingRequest(requestId, serverStaff, 'first-key'),
    );
    assert.equal((await pendingStore.listPendingRequests()).length, 0);
    const retry = await recovered.approvePendingRequest(
      created.payload.request.id,
      serverStaff,
      'another-key',
    );
    const repeated = await recovered.approvePendingRequest(
      created.payload.request.id,
      serverStaff,
    );
    assert.equal(retry.order.id, repeated.order.id);
    assert.equal(retry.sessionToken, repeated.sessionToken);
    assert.equal((await repository.listOpenOrders()).length, 1);
    await service.updateOrderItem(
      retry.order.id,
      retry.order.items[0].id,
      { cancel: true },
      { sessionToken: retry.sessionToken },
    );
    await service.closeEmptySession(retry.session.id, serverStaff);
    const afterClosed = await recovered.approvePendingRequest(
      created.payload.request.id,
      serverStaff,
    );
    assert.equal(afterClosed.session.status, 'CLOSED');
    assert.equal(afterClosed.order.status, 'CANCELLED');
    assert.equal(emitted, 3); // No new confirmation is emitted for a closed session.
  });

  it('rejects a reused request id whose owner differs from the durable receipt', async () => {
    const { service, pendingStore, serverStaff } = createFixture();
    const created = await service.createOrder({
      qrCode: 'QR-B01',
      items: [{ menuItemId: 'coffee', quantity: 1 }],
    });
    if (created.payload.mode !== 'PENDING')
      throw new Error('Expected pending request');
    const requestId = created.payload.request.id;
    await service.approvePendingRequest(created.payload.request.id, serverStaff);
    await pendingStore.savePendingRequest({
      request: created.payload.request,
      pendingToken: 'different-owner',
    });
    await assert.rejects(
      () => service.approvePendingRequest(requestId, serverStaff),
      (error) =>
        error instanceof ServiceError && error.code === 'IDEMPOTENCY_CONFLICT',
    );
    assert.equal(
      (await pendingStore.getPendingRequest(created.payload.request.id))
        ?.pendingToken,
      'different-owner',
    );
  });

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

  it('QD-02: separates staff roles, emits cancel and serve events, and caps pending requests per table', async () => {
    const fixture = createFixture();
    const { service, serverStaff, baristaStaff } = fixture;
    const manager: StaffUserContext = {
      id: 'manager-1',
      role: 'MANAGER',
      fullName: 'Quản lý',
    };

    // Pending cap: up to 5 concurrent requests allowed on one table, 6th rejected with 429 RATE_LIMITED
    const pendingIds: string[] = [];
    for (let i = 0; i < 5; i++) {
      const created = await fixture.service.createOrder({
        qrCode: 'QR-B01',
        items: [{ menuItemId: 'coffee', quantity: 1 }],
      });
      assert.equal(created.payload.mode, 'PENDING');
      pendingIds.push(created.payload.request.id);
    }
    await assert.rejects(
      () =>
        fixture.service.createOrder({
          qrCode: 'QR-B01',
          items: [{ menuItemId: 'coffee', quantity: 1 }],
        }),
      (err: unknown) =>
        err instanceof ServiceError &&
        err.statusCode === 429 &&
        err.code === 'RATE_LIMITED',
    );

    await assert.rejects(() => service.getPosOverview(manager), { code: 'FORBIDDEN' });
    await assert.rejects(() => service.getKdsQueue(manager), { code: 'FORBIDDEN' });
    await assert.rejects(
      () => service.approvePendingRequest(pendingIds[0]!, manager),
      { code: 'FORBIDDEN' },
    );
    await assert.rejects(
      () => service.cancelPendingRequest(pendingIds[0]!, {
        staff: manager,
        reason: 'Khách đổi ý',
      }),
      { code: 'FORBIDDEN' },
    );
    assert.equal((await service.getPosOverview(serverStaff)).pendingRequests.length, 5);

    // Cancel emits realtime event immediately
    const cancelled = await fixture.service.cancelPendingRequest(
      pendingIds[0]!,
      { staff: serverStaff, reason: 'Khách đổi ý' },
    );
    assert.equal(cancelled.request.status, 'REJECTED');
    assert.equal(
      fixture.events.some((e) => e.type === 'order:pending:cancelled'),
      true,
    );

    const overview = await service.getPosOverview(serverStaff);
    assert.equal(overview.pendingRequests.length, 4);

    const approved = await fixture.service.approvePendingRequest(
      pendingIds[1]!,
      serverStaff,
    );
    const kds = await service.getKdsQueue(baristaStaff);
    assert.equal(kds.queue.length, 1);

    const itemId = approved.order.items[0]!.id;
    await assert.rejects(
      () => service.updateOrderItem(approved.order.id, itemId, { cancel: true }, { staff: manager }),
      { code: 'FORBIDDEN' },
    );
    await assert.rejects(
      () => service.markItemUnavailable(itemId, 'Hết món', manager),
      { code: 'FORBIDDEN' },
    );
    await assert.rejects(
      () => service.updateItemKdsStatus(itemId, 'PREPARING', manager),
      { code: 'FORBIDDEN' },
    );
    await assert.rejects(
      () => service.closeEmptySession(approved.session.id, manager),
      { code: 'FORBIDDEN' },
    );
    await service.updateItemKdsStatus(itemId, 'PREPARING', baristaStaff);
    await service.updateItemKdsStatus(itemId, 'READY', baristaStaff);
    fixture.events.length = 0;
    await assert.rejects(() => service.markItemServed(itemId, manager), { code: 'FORBIDDEN' });
    assert.equal((await service.getOrder(approved.order.id, { staff: manager })).items[0].status, 'READY');
    assert.equal(fixture.events.length, 0);
    await service.markItemServed(itemId, serverStaff);

    const servedEvent = fixture.events.find((e) => e.type === 'item:updated');
    assert.ok(servedEvent);
    assert.equal(
      (servedEvent.payload as { notifyKds?: boolean }).notifyKds,
      true,
    );
  });
});
