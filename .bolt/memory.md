# Project memory

## Product intent & audience

- Web app (SPA) with a managed backend and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Automated booking email notifications included.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs (`/__l5e/...` sandbox URLs break in production).

## Decisions, constraints & rationale

- Admin sign-in issue (`admin@kuramos.pt`) is deeper than a legacy password format: the account's credential record is damaged/corrupted in a way the sign-in service can't read. Password reset was applied correctly but sign-in still fails; patching the record (two approaches) didn't help. Newly created accounts sign in fine, confirming the auth service itself works.
- Agreed fix path: delete the damaged credential record and recreate the account via normal sign-up — same email, name ("KURAMOS Admin"), admin role, new temporary password; then verify sign-in end to end. User confirmed the account is the only one in the system with no bookings/history, so nothing at risk. Awaiting user's go-ahead.
- System rejects well-known/leaked passwords (e.g., "Password123").
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via deployed bundle, not local build. Earlier blank-screen issue resolved; app builds cleanly.
- App uses a custom auth storage broker on top of the managed backend plus an i18n layer; both must stay crash-free at startup.
- Payments: Stripe via backend functions; secret key + webhook secret registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email.
- Stripe webhook endpoint must point at the published site URL for payment confirmations to reach the app.
- Backend migrated from Lovable Cloud to the platform's managed database; platform-level issues go via the Database panel or support.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits.

## Open questions & assumptions

- Pending: user approval to delete + recreate the damaged admin record; then verify admin sign-in works end to end.
- Whether any other accounts share the damaged/legacy credential format — unknown (currently only one account exists).
- Stripe keys test vs live mode — unconfirmed; user's webhook endpoint configuration unconfirmed.
- Whether the earlier stale-build deploy was a one-off or recurring is unknown.