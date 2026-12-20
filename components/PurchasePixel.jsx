'use client';

import { useEffect } from 'react';
import { purchaseEventId } from '../src/eventId.js';

/**
 * Fires the browser Pixel purchase with the SAME event id the server sends,
 * which is what makes Meta deduplicate instead of counting two purchases.
 */
export default function PurchasePixel({ orderId, value, currency = 'EGP', contentIds = [] }) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
    window.fbq(
      'track',
      'Purchase',
      { value: Number(value), currency, content_ids: contentIds },
      { eventID: purchaseEventId(orderId) },
    );
  }, [orderId, value, currency, contentIds.join(',')]);

  return null;
}
