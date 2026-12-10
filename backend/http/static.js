'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { gzipSync } = require('node:zlib');

// Explicit URL allowlist: never resolve arbitrary client paths from disk.
const routes = new Map(Object.entries({
  '/': 'index.html',
  '/index.html': 'index.html',
  '/welcome': 'demo.html',
  '/guest': 'guest.html',
  '/photo-credits': 'photo-credits.html',
  '/app.js': 'app.js',
  '/guest.js': 'guest.js',
  '/ui.js': 'ui.js',
  '/style.css': 'style.css',
  '/brand.css': 'brand.css',
  '/guest-session.css': 'guest-session.css',
  '/brand-logo.webp': 'brand-logo.webp'
}));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};
const cache = new Map();

function loadAsset(file, stat) {
  const stamp = stat.mtimeMs + ':' + stat.size;
  const hit = cache.get(file);
  if (hit?.stamp === stamp) return hit;
  const bytes = fs.readFileSync(file);
  const text = /\.(html|js|css)$/.test(file);
  const entry = {
    stamp, bytes,
    etag: 'W/"' + crypto.createHash('sha256').update(bytes).digest('hex') + '"',
    gzip: text && bytes.length > 1024 ? gzipSync(bytes) : null
  };
  if (cache.size >= 48) cache.delete(cache.keys().next().value);
  cache.set(file, entry);
  return entry;
}

function acceptsGzip(req) {
  return String(req.headers['accept-encoding'] || '').split(',').some(part => {
    const [name, ...params] = part.trim().split(';');
    return name.trim().toLowerCase() === 'gzip' &&
      !params.some(p => /^\s*q\s*=\s*0(?:\.0*)?\s*$/i.test(p));
  });
}

function serveStatic(req, res, urlPath, { publicDir, photoDir, localPhotoPaths }) {
  const filename = routes.get(urlPath);
  const file = filename ? path.join(publicDir, filename)
    : localPhotoPaths.has(urlPath) ? path.join(photoDir, path.basename(urlPath))
    : null;
  if (!file) return false;
  let stat;
  try { stat = fs.statSync(file); }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  if (!stat.isFile()) return false;

  const asset = loadAsset(file, stat);
  const ext = path.extname(file);
  res.setHeader('Content-Type', types[ext]);
  res.setHeader('Cache-Control', /\.(jpg|webp)$/.test(file)
    ? 'public, max-age=3600, must-revalidate'
    : 'public, max-age=0, must-revalidate');
  res.setHeader('ETag', asset.etag);
  if (asset.gzip) res.setHeader('Vary', 'Accept-Encoding');
  const tags = String(req.headers['if-none-match'] || '').split(',').map(x => x.trim());
  if (tags.includes('*') || tags.includes(asset.etag)) {
    res.writeHead(304);
    res.end();
    return true;
  }
  const compressed = asset.gzip && acceptsGzip(req);
  const bytes = compressed ? asset.gzip : asset.bytes;
  if (compressed) res.setHeader('Content-Encoding', 'gzip');
  res.setHeader('Content-Length', bytes.length);
  res.writeHead(200);
  res.end(req.method === 'HEAD' ? undefined : bytes);
  return true;
}

module.exports = { serveStatic };
