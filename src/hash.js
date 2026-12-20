import { createHash } from 'node:crypto';

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

/**
 * Digits only, E.164 style. Egyptian numbers arrive as 01012345678,
 * +201012345678, 00201012345678 or 201012345678 - all normalise to 201012345678.
 */
export function normalizePhone(phone, defaultCountryCode = '20') {
  let digits = String(phone ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = defaultCountryCode + digits.slice(1);
  else if (!digits.startsWith(defaultCountryCode) && digits.length <= 10) {
    digits = defaultCountryCode + digits;
  }
  return digits;
}

export function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Meta expects SHA-256 of normalised values. Only keys that have a value are
 * returned, so an empty phone does not dilute match quality with a hash of "".
 */
export function hashUserData({ email, phone, firstName, lastName, city, country, externalId, fbp, fbc } = {}) {
  const out = {};
  const put = (key, value, normalise = normalizeText) => {
    const normalised = normalise(value);
    if (normalised) out[key] = sha256(normalised);
  };
  put('em', email, normalizeEmail);
  put('ph', phone, (v) => normalizePhone(v));
  put('fn', firstName);
  put('ln', lastName);
  put('ct', city);
  put('country', country);
  put('external_id', externalId);
  // fbp/fbc are not hashed by Meta; they are sent verbatim as click/browser ids.
  if (fbp) out.fbp = String(fbp).trim();
  if (fbc) out.fbc = String(fbc).trim();
  return out;
}
