# Project memory

## Product intent & audience

- Web app (SPA) with a managed backend (Bolt-managed, formerly Lovable Cloud; no separate user-owned Supabase) and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Includes automated booking email notifications.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs.

## Decisions, constraints & rationale

- Backend was migrated from Lovable Cloud to the platform's managed database; there is no separate user-managed Supabase account — platform-level issues must be fixed via the project's Database panel or support.
- Hero image must be referenced from a local project asset; sandbox-only URLs (`/__l5e/...`) break in production.
- App uses a custom auth storage broker on top of the managed backend and an i18n layer; both must stay crash-free at startup.
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via the deployed bundle, not just local build success. The earlier blank-screen issue is resolved — app builds cleanly and is ready to republish.
- Payments: Stripe integrated via backend functions; Stripe secret key + webhook secret registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, Connect onboarding (create-connect-account), connect status (check-connect-status), send-booking-email, send-booking-reminders, send-booking-status-email.
- Webhook endpoint in Stripe dashboard must point at the published site URL for payment confirmations to reach the app — user may not have configured it yet.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits.

## Open questions & assumptions

- Active issue: sign-in service fails with a 500 "Database error querying schema" from the auth service, even with a wrong password — breaks before password check; platform-side (managed backend), not app code. Error reference for support: `01a25c84-533a-7a31-93a0-a20ae9f84104`. User advised to try reconnecting via the Database panel and/or report to platform support.
- User data and admin account confirmed intact; all non-auth backend requests work.
- Whether the earlier stale-build deploy was a one-off or recurring is unknown.
- Stripe keys test vs live mode — unconfirmed; webhook endpoint configuration by user unconfirmed.