'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { readJson, validToken, pruneExpired, setSecurityHeaders } = require('../backend/http/security');

test('JSON input must be a bounded object', async () => {
  assert.deepEqual(await readJson(Readable.from(['{"qty":2}'])), { qty: 2 });
  for (const value of ['null', '[]', 'false', '{']) {
    await assert.rejects(readJson(Readable.from([value])), { status: 400 });
  }
  await assert.rejects(readJson(Readable.from([Buffer.alloc(1_000_001)])), { status: 413 });
});

test('only issued token format is accepted', () => {
  assert.equal(validToken('a'.repeat(64)), true);
  for (const value of ['__proto__', 'constructor', '', undefined, 'a'.repeat(65)]) {
    assert.equal(validToken(value), false);
  }
});

test('expired sessions are pruned without removing active ones', () => {
  const sessions = { expired: { exp: 0 }, active: { exp: Date.now() + 60000 } };
  pruneExpired(sessions);
  assert.deepEqual(Object.keys(sessions), ['active']);
});

test('security headers prevent framing and referrer leakage', () => {
  const headers = {};
  setSecurityHeaders({ socket: { encrypted: true } }, { setHeader: (key, value) => headers[key] = value });
  assert.equal(headers['Referrer-Policy'], 'no-referrer');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.match(headers['Content-Security-Policy'], /object-src 'none'/);
  assert.match(headers['Strict-Transport-Security'], /max-age/);
});
