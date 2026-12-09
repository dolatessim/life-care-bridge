# Project memory

## Product intent & audience

- Web app (SPA) with a managed backend and authentication; end-user facing website with a homepage hero section.
- Booking/marketplace product: clients book and pay professionals via Stripe; professionals receive payouts; either side can request refunds. Automated booking email notifications included.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs (`/__l5e/...` sandbox URLs break in production).

## Decisions, constraints & rationale

- Auth service was never broken: root cause of the sign-in failure is the admin account's stored password saved in a weakened/legacy format; the service errors on that format instead of a normal auth error, so even wrong passwords hit the same wall. Newly created accounts sign in fine (confirmed via test account).
- Agreed fix: reset the admin account's password so it's stored in the correct format; account, role, and data remain untouched. Awaiting user's choice: user-provided password or temporary strong password (changed later from profile page).
- System rejects well-known/leaked passwords (e.g., "Password123").
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via deployed bundle, not local build. Earlier blank-screen issue resolved; app builds cleanly.
- App uses a custom auth storage broker on top of the managed backend plus an i18n layer; both must stay crash-free at startup.
- Payments: Stripe via backend functions; secret key + webhook secret registered as secrets. 8 functions deployed: checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email.
- Stripe webhook endpoint must point at the published site URL for payment confirmations to reach the app.
- Backend migrated from Lovable Cloud to the platform's managed database; platform-level issues go via the Database panel or support.
- Deploy tool detects changes by file timestamps; may need to touch files to force deploy, and can hit per-session deploy limits.

## Open questions & assumptions

- Pending: user to choose admin password reset option; after reset, confirm admin sign-in works end-to-end.
- Whether the earlier stale-build deploy was a one-off or recurring is unknown.
- Stripe keys test vs live mode — unconfirmed; user's webhook endpoint configuration unconfirmed.
- Whether any other legacy accounts share the weakened password format — not yet checked.