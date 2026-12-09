# Project memory

## Product intent & audience

- Web app (SPA) with Supabase-backed backend and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Includes automated booking email notifications.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs.

## Decisions, constraints & rationale

- Hero image must be referenced from a local project asset; sandbox-only URLs (`/__l5e/...`) break in production.
- Supabase connection settings come from environment variables that must be baked into the production build; a stale deployment without them crashes at startup ("supabaseUrl is required").
- App uses a custom auth storage broker on top of Supabase and an i18n layer; both must stay crash-free at startup.
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via the deployed bundle, not just local build success.
- Payments: Stripe integrated via backend functions; Stripe secret key + webhook secret are registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, Connect onboarding (create-connect-account), connect status (check-connect-status), send-booking-email, send-booking-reminders, send-booking-status-email.
- Webhook endpoint in Stripe dashboard must point at the published site URL for payment confirmations to reach the app — user may not have configured it yet.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits (a cosmetic-only redeploy of 5 functions was pending; they are already live and functional).

## Open questions & assumptions

- Confirmation pending that the blank screen is resolved post-republish.
- Whether the prior stale-build deploy was a one-off or a recurring pipeline issue is unknown.
- Stripe keys may be test or live mode — unconfirmed; webhook endpoint configuration by user unconfirmed.