import { NextResponse } from 'next/server';
import { purchaseEventId } from '../../../src/eventId.js';
import { hashUserData } from '../../../src/hash.js';
import { buildPurchasePayload, sendPurchaseEvent } from '../../../src/capi.js';
import { MemoryClaimStore, once } from '../../../src/dedupStore.js';

// One process-wide claim store. In a multi-instance deployment use Postgres/Redis.
const claims = globalThis.__metaCapiClaims ?? (globalThis.__metaCapiClaims = new MemoryClaimStore());

/**
 * POST /api/meta-capi
 * body: { orderId, email, phone, firstName, lastName, city, country, value, currency, fbp, fbc, eventSourceUrl }
 *
 * Call this from the same place that marks the order paid (the Stripe webhook
 * handler). The browser Pixel sends the same event id, so Meta deduplicates.
 */
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }
  const { orderId, value, currency = 'EGP', fbp, fbc, eventSourceUrl } = body ?? {};
  if (!orderId) return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
  if (value === undefined) return NextResponse.json({ error: 'value is required' }, { status: 400 });

  const eventId = purchaseEventId(orderId);
  const result = await once(claims, eventId, async () => {
    const payload = buildPurchasePayload({
      eventId,
      eventSourceUrl,
      value,
      currency,
      orderId,
      userData: hashUserData({ ...body, fbp, fbc }),
    });
    return sendPurchaseEvent({
      pixelId: process.env.META_PIXEL_ID,
      accessToken: process.env.META_CAPI_TOKEN,
      payload,
    });
  });

  return NextResponse.json({ eventId, deduplicated: !result.ran, sent: result.value ?? null });
}
