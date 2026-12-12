# Developer guide

## Layout

- `frontend/public/`: browser HTML, CSS, JavaScript and restaurant images. `app.js` is the staff UI, `guest.js` is the customer UI and `ui.js` supplies shared theme and progress UI.
- `backend/server.js`: HTTP entry point, authorization, restaurant workflows, and public/staff API routing.
- `backend/http/security.js`: request body limits, token validation, expired-session cleanup and security headers.
- `backend/http/static.js`: allowlisted static routes, conditional HTTP caching and gzip.
- `backend/cloud-store.js`: Supabase HTTPS persistence and optimistic concurrency control.
- `backend/menu-seed.json`: initial restaurant menu.
- `backend/vendor/QRCode/`: bundled third-party QR library.
- `supabase/schema.sql`: current cloud schema and access grants.
- `tests/` and root test scripts: unit, integration, QR and mocked cloud tests.
- Root `server.js` is a small compatibility entry point for local development and Vercel.

## Development

Run Node 24 and `npm install`, then `npm run dev`. Use the existing local data directory; the refactor does not change the persisted schema or URLs. Run `npm run test:all` before merging. Run `npm run format` to format source with the pinned Prettier development dependency; do not format the third-party QR source unless necessary.

## Request flow

Browser → root server entry → backend request handler → security headers → public/staff API or static file responder → Supabase cloud store (or local JSON store). Public QR endpoints validate branch/table and guest token; staff endpoints validate bearer token, role and branch membership. The cloud store uses optimistic version checks to prevent lost updates.

## Security and performance review

Implemented: strict JSON object/byte limits, token format checks, no-referrer and security headers, async password verification, expired-session pruning, removal of cost fields from non-manager order mutation responses, paused hidden-tab polling, no idle pickup polling, ETags and gzip for static assets, async image decoding and removal of duplicate old application sources.

Remaining before production: move staff bearer tokens to secure HttpOnly cookies with CSRF protection; unique staff passwords and rotation/revocation; stronger table access codes and aggregate rate limits; order idempotency; structured audit logs; limit anonymous pickup abuse; normalize the single JSONB row into relational tables and move uploaded images into Storage; consider incremental state or Realtime; verify production RLS/grants and environment variables; conduct actual browser and load/security testing. The existing shared seed password is only for initialization and changing it in Vercel does not rotate persisted passwords. Keep demo and production Supabase environments separate. Never commit secret keys or real customer data.

This refactor intentionally preserves existing UI, QR links, data and API contracts; it is not a full production security certification.

See [Founder-approved cancellation](CANCELLATION-APPROVAL.md) for email OTP configuration, workflow and limitations.
