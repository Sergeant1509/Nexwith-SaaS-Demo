# Verification — v4 QR dining

All three Node test suites passed against temporary databases:
- `npm test`: login, authorization, branch isolation, modifiers, table ordering, shared tab, status transitions, settlement, pickup, QR generation, menu editing, local images.
- `npm run test:demo`: static routes, five local JPEG assets byte-for-byte over HTTP, featured/all/search menu rendering, nine administration screen rendering functions, QR gate rendering, sample ₹194.25 transaction, receipt and table release, closed-session screen rendering.
- `npm run test:qr`: signed QR validation, rejection of missing/invalid scan and incorrect code, scoped tokens, two independent guest tokens sharing a table, request acknowledgement, multiple ordering rounds, closed-session receipts, old-session rejection, visit code rotation, fresh session, manual release, QR SVG generation.

Browser navigation attempt with Chromium/Playwright returned net::ERR_BLOCKED_BY_ADMINISTRATOR on localhost. Actual browser layout, clicks, camera decoding and cross-device Wi-Fi are not verified in this environment. Run the walkthrough in QR-DEMO-GUIDE.md on your laptop/phone before presenting.

Demonstration software only. Sample menu and prices; five reference food photos, not authenticated photos of this restaurant. Counter-payment recording only, no real payment gateway. Do not expose the default-credential demo server to the public internet.

## v4 interface verification
- `npm test`, `npm run test:demo`, `npm run test:qr`, and `npm run test:ui`: all passed.
- New UI test verifies CSS delivery, Sidhauli branding, elapsed timer formatting and overdue state, mutation loader state and four-stage order rendering.
- Full browser navigation attempted using headless Chromium; local URL navigation was blocked by administrator policy. Actual visual/click testing and physical QR scanning must be rehearsed on the presenter laptop.
- Typeface choice is local system fonts (Bahnschrift/Aptos/Segoe UI, with Arial fallback). No external font downloads.
