import test from 'node:test';
import assert from 'node:assert/strict';
import { purchaseEventId, eventIdFor } from '../src/eventId.js';
import { MemoryClaimStore, once } from '../src/dedupStore.js';

test('the same order always produces the same event id', () => {
  assert.equal(purchaseEventId('ord_123'), 'purchase_ord_123');
  assert.equal(purchaseEventId(' ord_123 '), purchaseEventId('ord_123'));
});

test('different orders never share an event id', () => {
  assert.notEqual(purchaseEventId('ord_1'), purchaseEventId('ord_2'));
});

test('a missing order id is an error, not a silent empty id', () => {
  assert.throws(() => purchaseEventId(''), /orderId is required/);
});

test('event ids for other events are namespaced', () => {
  assert.equal(eventIdFor('AddToCart', 'cart_9'), 'addtocart_cart_9');
});

test('only the first claim wins (webhook retry is a no-op)', () => {
  const store = new MemoryClaimStore();
  assert.equal(store.claim('purchase_ord_1'), true);
  assert.equal(store.claim('purchase_ord_1'), false);
  assert.equal(store.claim('purchase_ord_2'), true);
});

test('once() runs the work exactly once under concurrent retries', async () => {
  const store = new MemoryClaimStore();
  let calls = 0;
  const work = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 10));
    return 'sent';
  };
  const results = await Promise.all([
    once(store, 'purchase_ord_7', work),
    once(store, 'purchase_ord_7', work),
    once(store, 'purchase_ord_7', work),
  ]);
  assert.equal(calls, 1);
  assert.equal(results.filter((r) => r.ran).length, 1);
});

test('a failed send releases the claim so a retry can try again', async () => {
  const store = new MemoryClaimStore();
  await assert.rejects(once(store, 'purchase_ord_8', async () => { throw new Error('network'); }));
  assert.equal(store.claim('purchase_ord_8'), true);
});

test('claims expire after the TTL', () => {
  let now = 1_000;
  const store = new MemoryClaimStore({ ttlMs: 100, now: () => now });
  assert.equal(store.claim('e1'), true);
  now += 50;
  assert.equal(store.claim('e1'), false);
  now += 100;
  assert.equal(store.claim('e1'), true);
});
