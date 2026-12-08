> **Version 3 QR dining:** Read [QR-DEMO-GUIDE.md](QR-DEMO-GUIDE.md) first. Table QR links now require signature + current visit code, and guests receive a receipt after settlement.

# Janta Dhaba • Nexwith | Client demonstration

## Start in less than a minute
- Extract the whole ZIP. Install Node.js 20+ if needed.
- In the extracted folder, double-click `START-DEMO.bat` on Windows, or run `npm run dev` from a terminal.
- Open http://localhost:3000/demo. Keep the terminal open. No npm install, online assets, account or API key is needed.
- Sign in as owner (`owner@nexwith.demo`, password `Demo1234!`). The credentials are prefilled.

## Five-minute meeting sequence
1. Open **Tables & rooms** in the owner dashboard. Table 1 is initially empty. Show its QR and current three-digit access code. Explain that the QR can be printed permanently, while the visit code is displayed separately.
2. Open the Table 1 customer menu in another tab and join with that code. Browse the photo menu. Add two Pakoras and one Salted Lassi (example subtotal ₹185). Place the order. The sample 5% tax makes the total ₹194.25.
3. Switch to **Kitchen display**. The new order appears within about three seconds while idle. Click Start cooking → Mark ready → Mark served on that ticket. The customer tab shows the same statuses.
4. In the guest menu click Request bill / pay at desk. Switch to **Billing**. Review Table 1, select Cash, confirm payment and accept the confirmation dialog. The receipt and table release show the completed loop. No money is collected.
5. Open Analytics and show the updated sales. Then show Menu management: toggle a dish’s availability or change a demo price; reload the guest page to see the change. Restore it afterwards if desired.

## Before the meeting
- Start a clean demo the night before; test the exact sequence on your laptop. Keep the same port and browser.
- To reset: stop server, run `npm run reset-demo -- --confirm`, and restart. Existing demo data is moved to a backup, not deleted. A clean install is recommended over copying old data; old data does not automatically gain new dishes.
- For a phone on the same trusted Wi-Fi, use your laptop's LAN address (run `ipconfig` on Windows), open the desktop at that LAN URL, and generate the QR from there. `localhost` on a phone points at the phone, not the laptop. Test firewall access before the meeting.
- Five genuine reference photographs work offline. The rest of the 16-item demo menu uses a clean text-only layout; you can upload the actual food photos in the admin UI. Prices, restaurant menu scope and branding require approval before go-live.
- Treat the seeded history, table count, staff and sample prices as illustrative. Do not describe it as a live deployment. Online payment gateways, production database, GST invoicing, subscription management and external integrations are not implemented.
