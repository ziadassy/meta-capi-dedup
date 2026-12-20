/**
 * One event id per order, identical on the client and the server.
 * Stable across retries, so Meta collapses the browser and server events
 * instead of counting two purchases.
 */
export function purchaseEventId(orderId) {
  const id = String(orderId ?? '').trim();
  if (!id) throw new Error('purchaseEventId: orderId is required');
  return `purchase_${id}`;
}

/** Same id space for other events that need deduplication. */
export function eventIdFor(eventName, key) {
  const name = String(eventName ?? '').trim().toLowerCase();
  const k = String(key ?? '').trim();
  if (!name || !k) throw new Error('eventIdFor: eventName and key are required');
  return `${name}_${k}`;
}
