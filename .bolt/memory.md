# Project memory

## Product intent & audience

- Web app (SPA) with a managed backend (Bolt-managed, formerly Lovable Cloud) and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Includes automated booking email notifications.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs.

## Decisions, constraints & rationale

- Current managed backend is healthy except the auth service; data (one admin account) and all 8 payment/email functions are intact and working.
- Agreed fallback plan: if platform support can't fix auth, user will create a separate Supabase project and grant access; migration would require rebuilding tables/security rules, redeploying all 8 functions, re-registering Stripe keys/email settings, and repointing the app. Assistant recommended exhausting the support/Database-panel route first.
- Backend was migrated from Lovable Cloud to the platform's managed database; platform-level issues must be fixed via the project's Database panel or support.
- Hero image must be referenced from a local project asset; sandbox-only URLs (`/__l5e/...`) break in production.
- App uses a custom auth storage broker on top of the managed backend and an i18n layer; both must stay crash-free at startup.
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via the deployed bundle, not just local build success. Earlier blank-screen issue resolved — app builds cleanly and is ready to republish.
- Payments: Stripe via backend functions; secret key + webhook secret registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, Connect onboarding (create-connect-account), connect status (check-connect-status), send-booking-email, send-booking-reminders, send-booking-status-email.
- Stripe webhook endpoint must point at the published site URL for payment confirmations to reach the app.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits.

## Open questions & assumptions

- Active issue: sign-in fails with 500 "Database error querying schema" before password check; platform-side, not app code. Support error reference: `01a25c84-533a-7a31-93a0-a20ae9f84104`. Next steps: reconnect via Database panel, then contact platform support; Supabase migration only if that fails.
- Whether the earlier stale-build deploy was a one-off or recurring is unknown.
- Stripe keys test vs live mode — unconfirmed; user's webhook endpoint configuration unconfirmed.