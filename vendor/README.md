> **Version 3 QR dining:** Read [QR-DEMO-GUIDE.md](QR-DEMO-GUIDE.md) first. Table QR links now require signature + current visit code, and guests receive a receipt after settlement.

# Janta Dhaba Sidhauli — Restaurant OS by Nexwith

A runnable, original restaurant operations MVP inspired by the public product requirements at https://restaurants.msgora.com/. Not affiliated with Msgora. The source is independently written; no private pages, code, branding or restaurant data were copied.

## Start locally (Windows, macOS, Linux)

1. Install Node.js 20 or newer (Node 22 recommended).
2. Extract the ZIP and open the `Janta-Dhaba-Demo` folder in VS Code.
3. Open a terminal in that folder and run `npm run dev`.
4. Open http://localhost:3000/demo in a browser.

No npm install, database account, API key or build step is required. The backend creates `data/store.json` on first start, with sample restaurant data. It persists edits across server restarts. To reset only the demo, stop the server, back up the file if needed, delete `data/store.json`, and restart.

Demo users (all use `Demo1234!`):

| Role | Email |
|---|---|
| Owner | owner@nexwith.demo |
| Manager | manager@nexwith.demo |
| Chef | chef@nexwith.demo |
| Floor staff | floor@nexwith.demo |

The Sidhauli workspace uses five publicly listed prices and eleven provisional demo prices. All transactions, staff, costs and table count are illustrative. Five reference photographs are bundled and served offline without downloads; eleven other dishes are text-only until photos are supplied. See PHOTO-SETUP.md and the in-app photo credits. See DEMO-GUIDE.md for the meeting walkthrough. Use Menu management → Edit → Upload restaurant food photo to replace them. Verify menu and tax settings before launch. Existing data files are preserved; the original reference URLs are automatically migrated to local photo paths.

## Try the complete order lifecycle

- Sign in as owner. Open Tables & rooms. Choose a free table and click QR. Note the three-digit visit code, then open the guest menu link.
- Enter the code as a guest. Choose an item, quantity, optional portion/add-on and notes. Place the order. The order joins the table's shared running tab.
- Back on the owner dashboard, open Kitchen display. Click Start cooking, Mark ready, then Mark served. Updates propagate through polling every three seconds when the screen is idle.
- Guest selects Request bill / pay at desk. Owner or manager reviews the table tab in Billing, confirms that payment has actually been received, and prints the demo receipt. The table becomes available and previous guest sessions are revoked.
- For pickup, open Guest menu preview instead, add dishes, enter a name and submit. The customer sees a pickup token and preparation status. Staff can mark the order served and settle it in Billing.
- Sign out and sign in as Chef or Floor to see restricted workflows. Use separate browser profiles to simulate multiple users simultaneously.

## QR / phone testing

For phones on the same trusted Wi-Fi, find the server computer's LAN IP (`ipconfig` on Windows) and open `http://YOUR-LAN-IP:3000` on the desktop before generating QR codes. Allow local network access if your firewall asks. Do not expose the demo server directly to the public internet. A production deployment must use HTTPS. NFC tags can contain the same stable guest URL, using a separate NFC writer; NFC hardware programming is not included. Table codes rotate after payment/release and daily at midnight IST and should be displayed separately from permanently printed QR stickers. They are a limited anti-abuse measure, not proof of physical presence.

## What's implemented

- Owner overview with seeded and live operational metrics; seven-day revenue chart.
- Staff-created and public guest orders, statuses, cancellation rules, kitchen tickets, station filter, elapsed timers, dark kitchen mode.
- Table/room creation, occupancy, per-table visit code, printable SVG QR, multi-round table bills, request-bill flow.
- Pickup menu and status tracking, optional desired pickup time.
- Menu management with categories, photos via URL, dietary tags, variants, add-ons, availability and food cost.
- Manual verified cash / UPI / card-at-counter settlement; printable receipts, CSV payment export; configurable tax and service charge.
- Analytics for channel totals, peak settlement hour and estimated item margins.
- Staff roles, password hashing, branch-level authorization, additional branches and branch switching.
- Server-side price calculations, guest tokens, basic in-memory rate limits and file persistence.

## Not production-ready / feature gaps

This is an MVP, not a full commercial replacement. Online Razorpay/UPI payment processing, verified webhooks, refunds, compliant GST invoices, split payments, tenant self-registration, subscription billing, super-admin, independent tenant provisioning, staff password reset/revocation, cross-branch comparative reporting, table-turnaround analytics, item-level kitchen dispatch, audio notifications, ingredient/inventory management, offline sync and automated notifications are not included. Station filtering is display-only: order status applies to the whole ticket. Browser print can save a receipt as PDF; it is not a generated tax invoice. The app uses one process and a JSON file, not a production database or distributed architecture. All sample accounts are public demo credentials; replace demo authentication before deployment. A real deployment needs a proper database, tenant isolation, HTTPS, secure session cookies, backups, idempotency, robust rate limiting and auditing, validation/security reviews and operational testing. No actual funds are collected.

The reference landing page and public FAQs were available; authenticated screens were not inspected. Its advertised performance and settlement claims were not verified. See `FEATURES.md` for the implementation mapping.

## Code layout

- `server.js`: Node HTTP API, authorization, persistence, menu/order/settlement logic, QR generation.
- `public/index.html`, `app.js`: admin, floor and chef interface.
- `public/guest.html`, `guest.js`: mobile-responsive digital menu and checkout.
- `public/style.css`: original minimal visual system.
- `vendor/QRCode`: MIT-licensed QR generator by Kazuhiko Arase, bundled to avoid install dependencies.
- `test.js`: integration tests against temporary data and a separate local port.

Run `npm test` to verify login, branch authorization, code validation, guest ordering, modifier pricing, shared tab totals, payment settlement, pickup tracking, status transitions and QR generation. This test does not touch your normal data. See TEST-RESULTS.md for this release’s verification results. Test the UI on your actual presentation laptop before meeting the client.

## v4 — Refined interface
Warm ivory, brick red, muted olive accents and modern system sans-serif typography. Customer menu and demo launch page use shorter copy, larger real reference photographs and visual order stages. Kitchen elapsed timers update every second, with an overdue indicator relative to the order's estimated prep duration. Mutation and boot loading indicators reflect actual requests, with reduced-motion CSS. No additional libraries, API keys or connectors are needed. Five bundled reference photos are retained; they are not verified photographs from Janta Dhaba. Use the existing menu photo-upload control to replace them with approved restaurant images.

Run `npm run test:ui` for the additional interface checks. See TEST-RESULTS.md for verification limits.
