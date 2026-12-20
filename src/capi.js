const GRAPH_VERSION = 'v21.0';
const GRAPH_HOST = 'https://graph.facebook.com';

export function buildPurchasePayload({
  eventId,
  eventTime,
  eventSourceUrl,
  userData,
  value,
  currency = 'EGP',
  orderId,
  contents,
  actionSource = 'website',
}) {
  if (!eventId) throw new Error('buildPurchasePayload: eventId is required');
  const payload = {
    event_name: 'Purchase',
    event_time: eventTime ?? Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: actionSource,
    user_data: userData ?? {},
    custom_data: {
      currency,
      value: Number(value),
      order_id: String(orderId),
    },
  };
  if (eventSourceUrl) payload.event_source_url = eventSourceUrl;
  if (contents) payload.custom_data.contents = contents;
  return payload;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * POSTs one event. Retries 429/5xx with exponential backoff, because a dropped
 * purchase event silently costs match quality. 4xx other than 429 is a payload
 * problem: retrying it would just send the same bad event again.
 */
export async function sendPurchaseEvent({
  pixelId,
  accessToken,
  payload,
  fetchImpl = globalThis.fetch,
  maxAttempts = 3,
  baseDelayMs = 200,
}) {
  if (!pixelId || !accessToken) throw new Error('sendPurchaseEvent: pixelId and accessToken are required');
  const url = `${GRAPH_HOST}/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`;
  const body = JSON.stringify({ data: [payload] });
  let lastStatus = 0;
  let lastBody = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    lastStatus = res.status;
    lastBody = await res.json().catch(() => null);
    if (res.ok) return { ok: true, status: res.status, body: lastBody, attempts: attempt };
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === maxAttempts) {
      return { ok: false, status: res.status, body: lastBody, attempts: attempt };
    }
    await sleep(baseDelayMs * 2 ** (attempt - 1));
  }
  return { ok: false, status: lastStatus, body: lastBody, attempts: maxAttempts };
}
