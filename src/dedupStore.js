/**
 * Claim-once store: the first caller for an event id wins and may send the
 * CAPI event; everyone else (a Stripe webhook retry, a double-clicked
 * confirm button, two serverless instances) is a no-op.
 *
 * Swap `MemoryClaimStore` for a Postgres `insert ... on conflict do nothing`
 * or a Redis `SET NX` in production; the interface is the same.
 */
export class MemoryClaimStore {
  constructor({ ttlMs = 7 * 24 * 60 * 60 * 1000, now = () => Date.now() } = {}) {
    this.ttlMs = ttlMs;
    this.now = now;
    this.claims = new Map();
  }

  claim(eventId) {
    const key = String(eventId);
    const existing = this.claims.get(key);
    const ts = this.now();
    if (existing !== undefined && ts - existing < this.ttlMs) return false;
    this.claims.set(key, ts);
    return true;
  }

  release(eventId) {
    this.claims.delete(String(eventId));
  }
}

/** Runs `fn` only when the claim is won; a thrown error releases the claim. */
export async function once(store, eventId, fn) {
  if (!store.claim(eventId)) return { ran: false, value: undefined };
  try {
    return { ran: true, value: await fn() };
  } catch (error) {
    store.release(eventId);
    throw error;
  }
}
