'use strict';

// Shared HTTP and input safeguards. Authentication remains token-based.
const MAX_BODY_BYTES = 1_000_000;
const httpError = (status, message) => Object.assign(new Error(message), { status });

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw httpError(413, 'Request too large');
    chunks.push(buffer);
  }
  if (!size) return {};
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw httpError(400, 'Invalid JSON');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw httpError(400, 'Expected a JSON object');
  }
  return value;
}

function validToken(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function pruneExpired(sessions) {
  const now = Date.now();
  for (const [key, session] of Object.entries(sessions)) {
    if (session.exp <= now) delete sessions[key];
  }
}

function setSecurityHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.VERCEL || req.socket?.encrypted) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "img-src 'self' data: blob: https: http:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "script-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'self'"
  ].join('; '));
}

module.exports = { readJson, validToken, pruneExpired, setSecurityHeaders };
