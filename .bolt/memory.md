# Project memory

## Product intent & audience

- Web app (SPA) with a managed backend and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Automated booking email notifications included.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs (`/__l5e/...` sandbox URLs break in production).

## Decisions, constraints & rationale

- Admin account `admin@kuramos.pt` was fixed by deleting the damaged credential record (profile/role cascade with it) and recreating via normal sign-up: same email, name "KURAMOS Admin", admin role. Sign-in verified working. Temporary password issued; user instructed to change it. A temporary test account from diagnosis was also removed — only the one admin account remains.
- Recurring blank-screen (preview + live) root cause: app read the DB connection key from `VITE_SUPABASE_PUBLISHABLE_KEY`, which was empty; the key exists as `VITE_SUPABASE_ANON_KEY`. Fixed by pointing the app at the correct env name and rebuilding; user re-published. Blank screen = runtime JS crash (HTML shell loads fine); diagnose via the deployed bundle/preview, not local build.
- App uses a custom auth storage broker on top of the managed backend plus an i18n layer; both must stay crash-free at startup.
- Payments: Stripe via backend functions; secret key + webhook secret registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email.
- Stripe webhook endpoint must point at the published site URL for payment confirmations to reach the app.
- System rejects well-known/leaked passwords (e.g., "Password123").
- Backend migrated from Lovable Cloud to the platform's managed database; platform-level issues go via the Database panel or support.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits.

## Open questions & assumptions

- Whether the user has signed in and changed the temporary admin password yet — unconfirmed.
- Whether the latest publish (after the env-key fix) actually resolved the blank screen on the live link — unconfirmed.
- Stripe keys test vs live mode — unconfirmed; user's webhook endpoint configuration unconfirmed.
- Whether deploys reliably pick up changes (timestamps) or this is recurring is unknown.