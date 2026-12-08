# Janta Dhaba × Nexwith — QR dining demo v3

## Start the server
Extract the archive into a new folder. Use Node.js 20+ and double-click START-DEMO.bat, or run `npm run dev`. Open http://localhost:3000/demo. No npm install or image downloads are needed. Sign in as owner@nexwith.demo / Demo1234! (prefilled). This is demonstration software with sample data and credentials, not production software.

## Live phone demonstration
1. Connect your laptop and phone to the same trusted Wi-Fi. Keep the server running. On Windows, allow Node.js access on private networks only if prompted. Avoid guest Wi-Fi that isolates devices.
2. In the owner dashboard, open Tables & rooms. Click QR on Table 1. The QR dialog lists detected laptop IPv4 addresses. Choose the reachable Wi-Fi address (check `ipconfig` if needed), NOT localhost. The QR contains the signed table URL. Use Laptop preview for a laptop-only simulation. If the phone cannot connect, first try opening the displayed address in its browser, then check firewall/network isolation.
3. Scan the displayed QR with your phone camera. Enter the current three-digit visit code shown on the staff screen. The menu is locked until QR validation and code verification succeed. The restaurant and table are assigned automatically. No customer account needed.
4. Add dishes, place an order and see it arrive in Kitchen. Scan the same QR on another phone and enter the same code: both devices see the shared bill. Guests may call the waiter, request water or cutlery; staff acknowledge in Tables & rooms. Menu shortcuts lead to cart, orders/bill and service.
5. Move orders through Cooking, Ready and Served. Request the bill on the phone. In Billing, review and settle using a sample counter payment. Both guest sessions show the paid receipt, and old tokens cannot place further orders. Table code changes at settlement, so the same QR can be used for the next visit with a new code. To release a joined table with no open orders, click Release on its table card.

## Access and limits
- The table QR link is signed and scoped to the branch and table. Link and current code are needed for table access. It does not prove physical scanning; anyone with both can join, so staff should provide the visit code only to seated guests. Codes rotate at settlement/release and daily; session tokens expire after four hours. QR links remain stable for a given database and table ID; a reset creates new links.
- Pickup menu is deliberately separate and can be opened without a table scan. It does not grant table access.
- Polling refreshes live state about every three seconds while the page is active (guest polling pauses during form input/modal editing).
- A local LAN IP may change. Production permanent printed QR codes require a stable HTTPS domain, hardened authentication/session management, production database and network configuration. Do not expose this demo with default credentials to the public internet. No real online funds are collected. Receipts, dishes, and prices are illustrative; bundled photos are reference photographs, not confirmed restaurant photos.

## Tests
`npm test`, `npm run test:demo`, `npm run test:qr` — separate temporary databases, no impact on normal data. Reset sample data only when needed using `npm run reset-demo` (stop server first; read the prompt). Full physical phone and browser visual testing are still required on your actual laptop before meeting.
