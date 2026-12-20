import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPurchasePayload, sendPurchaseEvent } from '../src/capi.js';
import { purchaseEventId } from '../src/eventId.js';

const payloadFor = (orderId) => buildPurchasePayload({
  eventId: purchaseEventId(orderId),
  eventTime: 1_700_000_000,
  value: 1250,
  currency: 'EGP',
  orderId,
  userData: { em: 'abc' },
  eventSourceUrl: 'https://shop.example/checkout/success',
});

test('the server payload carries the same event id the browser sends', () => {
  const payload = payloadFor('ord_55');
  assert.equal(payload.event_id, 'purchase_ord_55');
  assert.equal(payload.event_name, 'Purchase');
  assert.equal(payload.action_source, 'website');
});

test('custom_data carries value, currency and order id', () => {
  const payload = payloadFor('ord_55');
  assert.equal(payload.custom_data.value, 1250);
  assert.equal(payload.custom_data.currency, 'EGP');
  assert.equal(payload.custom_data.order_id, 'ord_55');
});

test('a 500 is retried and a later success returns ok', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return calls === 1
      ? { ok: false, status: 500, json: async () => ({ error: 'boom' }) }
      : { ok: true, status: 200, json: async () => ({ events_received: 1 }) };
  };
  const result = await sendPurchaseEvent({
    pixelId: '123', accessToken: 'tok', payload: payloadFor('ord_1'), fetchImpl: fakeFetch, baseDelayMs: 1,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
  assert.equal(calls, 2);
});

test('a 400 is not retried (bad payload stays bad)', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return { ok: false, status: 400, json: async () => ({ error: 'bad param' }) };
  };
  const result = await sendPurchaseEvent({
    pixelId: '123', accessToken: 'tok', payload: payloadFor('ord_2'), fetchImpl: fakeFetch, baseDelayMs: 1,
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.equal(calls, 1);
});

test('a 429 is retried', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return calls === 1
      ? { ok: false, status: 429, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => ({}) };
  };
  const result = await sendPurchaseEvent({
    pixelId: '123', accessToken: 'tok', payload: payloadFor('ord_3'), fetchImpl: fakeFetch, baseDelayMs: 1,
  });
  assert.equal(result.ok, true);
  assert.equal(calls, 2);
});
