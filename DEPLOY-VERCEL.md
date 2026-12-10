# Deploy Nexwith on Vercel + Supabase

This branch keeps the existing Node application and its local JSON mode. Hosted requests use Supabase PostgREST over HTTPS; no database password or pg package is necessary. The cloud state uses one JSONB row with optimistic version-checked writes. This is intentionally a demo architecture, not a normalized multi-tenant production database.

1. Create a new Supabase project. Run `supabase/schema.sql` in SQL Editor. Enable the Data API and ensure public is an exposed schema.
2. Copy the project URL and a server-only secret API key (sb_secret_...). A legacy service-role JWT can instead be configured as SUPABASE_SERVICE_ROLE_KEY. Never use a publishable key or place the secret in browser code.
3. Import this repository in Vercel, choose Other, root directory /, Node 24.x. Use the checked-in vercel.json; no custom build or output directory. Add environment variables SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_PASSWORD (a unique private password of 12–120 characters). Set these for the intended environment before deploying. Use separate Supabase projects for production and previews to prevent shared demo state.
4. Deploy. Visit /demo and sign in as owner@nexwith.demo with the private password. The other initial demo accounts use the same password. It is only used on first initialization; changing the environment variable after initialization does not change stored passwords.
5. Open Tables & rooms, generate a QR for Table 1 using the public HTTPS origin, scan it on a phone, enter the table code, place an order, advance kitchen status, settle and confirm the receipt. Verify persistence after redeployment. Use a public deployment without Vercel access protection for guest scans, or grant guest access appropriately.
6. Local mode remains available without Supabase variables: npm run dev, owner@nexwith.demo / Demo1234!. Never deploy that password. npm test, npm run test:demo, npm run test:qr and npm run test:cloud use isolated temporary or mocked databases. Do not run the local reset script against cloud data.

The cloud database starts with fresh sample data; existing localhost orders are not imported automatically. Payments are simulated counter records, not actual online payments. Do not use this prototype for live restaurant transactions. Uploaded menu images are stored in the JSONB row; large menus and frequent polling need a normalized database/storage architecture before commercial rollout. Vercel Hobby is limited to personal noncommercial use; choose an appropriate plan for client demos.

## Refactored layout
The Vercel root remains `/` and `server.js` is the compatibility entry point. Static files are in `frontend/public`; backend source is in `backend`. Existing environment variables and database schema are unchanged. Verify preview environment variables point to an isolated database before making test orders.
