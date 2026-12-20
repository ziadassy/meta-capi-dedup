import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { normalizeEmail, normalizePhone, hashUserData } from '../src/hash.js';

const sha = (v) => createHash('sha256').update(v).digest('hex');

test('email is lowercased and trimmed before hashing', () => {
  assert.equal(normalizeEmail('  Buyer@Example.COM '), 'buyer@example.com');
});

test('Egyptian phone numbers normalise to one form', () => {
  for (const raw of ['01012345678', '+201012345678', '00201012345678', '201012345678', '0101 234 5678']) {
    assert.equal(normalizePhone(raw), '201012345678', raw);
  }
});

test('hashed user data matches Meta normalisation', () => {
  const out = hashUserData({
    email: 'Buyer@Example.com',
    phone: '01012345678',
    firstName: 'Ziad',
    city: 'Cairo',
    fbp: 'fb.1.1700000000.123',
  });
  assert.equal(out.em, sha('buyer@example.com'));
  assert.equal(out.ph, sha('201012345678'));
  assert.equal(out.fn, sha('ziad'));
  assert.equal(out.ct, sha('cairo'));
  assert.equal(out.fbp, 'fb.1.1700000000.123');
  assert.equal('ln' in out, false);
});

test('empty values are omitted, not hashed as empty strings', () => {
  const out = hashUserData({ email: '', phone: null, city: '   ' });
  assert.deepEqual(out, {});
});
