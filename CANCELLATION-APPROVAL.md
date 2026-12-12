# Founder-approved cancellation

Existing owner and manager roles (including the cashier workflow) can request cancellation. The founder's email receives the restaurant, requester, amount, reason, reference and a 6-digit one-time approval code. No direct order cancellation, unpaid table/pickup bill cancellation, or settled invoice void is allowed without approval. Codes expire in five minutes, are HMAC-hashed in persisted state, scoped to requester and exact bill snapshot, and consumed on success. Five verification attempts per challenge; resend is limited to one per target per minute plus user/branch limits. No SMS is implemented.

## Vercel configuration (Production)

1. Create a Resend account and verify a sender domain (or use its restricted test sender for testing).
2. Add `RESEND_API_KEY` (server-only sending API key).
3. Add `CANCELLATION_EMAIL_FROM` (verified sender address).
4. Add `FOUNDER_APPROVAL_EMAIL` (founder email, optionally comma-separated addresses, any recipient can approve).
5. Add `CANCELLATION_OTP_SECRET` (random secret, at least 32 characters; generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
6. Redeploy. Configure a different email and isolated Supabase database for previews. If any setting is absent, cancellation fails closed; other workflows continue.

Billing → Review bill → Cancel bill, or Payment history → Void invoice. Enter reason, request OTP, and enter code shared by founder. Order details also require approval. The system preserves original invoice, amount, time, reason and requesting staff. Voided invoices are marked and excluded from sales analytics; CSV retains both paid and voided records. Voiding does not move money, issue refunds, or produce GST credit notes; handle those separately. The approval is evidence of possession of the configured email code, not independently authenticated founder identity. Never share secrets in chat or commit them. Real email delivery needs configuration and a live test. Existing Supabase state schema requires no migration.
