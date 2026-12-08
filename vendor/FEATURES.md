# Public reference analysis and feature mapping

Source: https://restaurants.msgora.com/ — public product, features, solutions, onboarding, pricing and FAQ sections; sign-in and registration links. No authenticated access used. The following is an independent functional summary.

| Advertised capability | MVP status |
|---|---|
| Scan QR or tap NFC to browse menu | QR generator and public menu implemented; NFC can store the URL externally |
| Daily three-digit access check | Implemented with HMAC-derived code, short-lived guest token and rate limit |
| Live KDS | Implemented with 3-second polling, elapsed timers, station filters, order-level transitions |
| Table occupancy and tabs | Implemented, including multi-round orders and payment request |
| Online pickup | Implemented, with optional preferred pickup time and tracking token |
| Configurable menu | Implemented, including variants, add-ons, price, URL photo, diet, availability |
| Analytics | Daily revenue, active orders, occupancy, average bill, channel totals, item sales and estimated food margin |
| Direct merchant Razorpay | Not implemented; manual verified counter payment only |
| Owner, manager, chef and floor roles | Implemented for demo staff with branch permission checks |
| Receipt and billing | Unified tab, counter payments, print/save PDF and CSV; not compliant GST invoice or split payments |
| Multiple branches | Branch creation and switching, staff scoped to branches; no separate tenant SaaS provisioning |
| Hotel room ordering | Add a room and use same QR/order flow |
| Subscription plans / expiry | Not implemented |
| Table turn optimization | Settlement releases table; dedicated turnaround analysis not implemented |

Reference also advertises specific workflows for cafés, quick-service outlets, bistros, fine dining, cloud kitchens and hotels. This MVP uses configurable categories, menu stations, table/room channels and takeaway to cover the common workflow. Specialized course pacing, combo builders, independent virtual brands and room folio integrations are outside scope.

Reference's business model: flat recurring restaurant subscriptions with tier-dependent limits, pickup and analytics. This build does not enforce tiers or collect SaaS subscription fees.

## Suggested production architecture

Use a React front end (or retain this frontend), Node/Express API, PostgreSQL or Supabase, authenticated tenant/user/branch IDs on every relevant query, transactional orders and bills, and WebSocket/SSE updates. Store menu photos in object storage. Add server-side Razorpay order creation, payment signature verification, idempotent webhooks and reconciliation. Implement tax invoice requirements with an accountant and verify payment settlement terms. Add tenant signup, subscription management, monitoring, backups and restore drills before selling as a service.
