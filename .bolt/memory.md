# Project memory

## Product intent & audience

- "Life Care Bridge" (repo dolatessim/life-care-bridge): healthcare/wellness booking marketplace for Portugal. Clients book and pay professionals (doctors, psychologists, nutritionists, personal trainers, occupational therapists, dermocosmetics, osteopaths) via Stripe; platform takes a 20% fee; professionals paid out via Stripe Express.
- Bilingual-ish audience: UI supports PT / EN / FR / ES with persisted language choice. Filters by category, district, insurer, and format (online/in-person). Dark/light mode toggle.
- Roles: visitor, client, professional, admin — with role-based route guards (clients redirected from /professional and /admin to home; signed-out users sent to sign-in).
- Feature surface: bookings with slot availability (working hours + blocked times), session packs with usage counter, online bookings with video-call links, invoices with HC-YYYY-000001 numbering, reviews (one per completed booking), favorites, in-app notifications (bell), reschedule/cancel-with-refund, analytics (net revenue after 20% fee), admin dashboard (users/roles, verification toggles, transactions with client+professional columns + CSV and PDF export, audit log with filters + CSV export, GDPR requests tab).

## Brand personality & voice

- Currency is EUR (€); Portuguese market context (NIF, MB WAY, Multibanco payments, cédula professional licence numbers).

## Visual design & UX direction

- Homepage: hero photo (assets must live in the repo, not `/__l5e/...` preview URLs), stats section, two main CTAs, footer. Not-found page for unknown routes.
- Professional profile shows price in €, badges (online, session pack, verified licence, insurers), reviews and average rating.
- Checkout requires health-data consent before payment; optional NIF validated (Portuguese format); billing name.
- Professional dashboard: payout-setup banner when Stripe Express incomplete; service pause/resume toggle; calendar view of bookings; working-hours and blocked-time management.
- Change Password on profile page is an inline form (no email reset) — see decisions.
- Admin transactions area has "Export CSV" and "Export PDF" buttons side by side.

## Decisions, constraints & rationale

- Admin account `admin@kuramos.pt` recreated via normal sign-up after cascade delete of a damaged record (name "KURAMOS Admin", admin role). Temporary password was issued and must be changed by the user; only one admin account.
- In-app change-password replaces email reset because admin email isn't a real inbox. "Forgot password" page still email-based; only works for real inboxes.
- Blank-screen root cause fixed earlier: app read empty `VITE_SUPABASE_PUBLISHABLE_KEY`; correct env is `VITE_SUPABASE_ANON_KEY`. Blank screen = runtime JS crash; diagnose via deployed bundle.
- Custom auth storage broker + i18n layer must stay crash-free at startup.
- Payments: Stripe via backend functions; secrets registered (secret key, webhook secret). Webhook endpoint must point at the published site URL. 8 functions: checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email.
- Backend runs on the user's **own Supabase project** (`ycgotnuyoanpcdmtbnvh.supabase.co`): confirmed schema, data, security rules, and all functions/secrets live there; reminder scheduler confirmed running. No data migration needed — old Lovable DB had no customer records beyond the admin account (present here). Don't re-attempt migration; investigate only if the user reports missing data.
- Multibanco bookings stay "processing" until reference paid. Cancelling (by client or professional, or abandoning checkout) leaves booking unpaid or issues refund.
- Professionals can't be booked until payout setup complete; booking your own service is refused; price tampering, taken/blocked/out-of-hours/past slots refused server-side.
- Blocked-time reasons and private profile details hidden from signed-out users; invoices accessible only to their owner.
- Weak/leaked passwords (e.g. "Password123") rejected.
- Platform managed DB (post-Lovable migration); platform-level issues via Database panel/support. Deploy detects changes by file timestamps — touch files to force deploy; per-session deploy limits possible.
- Audit (recent session) — fixed: entire DB feature layer was never applied during Lovable migration (NIF, invoices/sequence, insurers, online services, session packs, GDPR requests, licence verification trigger) — now ported. Also: rescheduling paid bookings, pack-session-as-used permission, reminder scheduler (runs every 15 min for 24h/1h reminders), checkout timezone (Lisbon) validation, admin revenue counts paid-only, admin GDPR Requests tab (Complete/Reject), currency symbols, audit log cap raised 200→1000.
- Transactions PDF export added: jsPDF + table plugin (first PDF lib in project), client-side only (no sensitive data leaves the browser). Landscape PDF "KURAMOS — Transactions Report": table of all bookings, totals line, report date, transaction count, page numbers; uses same data as CSV export.

## Open questions & assumptions

- Google sign-in does not exist; requires platform auth settings connection before app-side wiring.
- Booking confirmation emails fire at checkout start, not after payment — abandoned checkouts still email the professional; needs bigger rework if changed.
- Unconfirmed: whether user published post-audit fixes; admin password changed; env-key fix resolved blank screen on live; Stripe test vs live mode and webhook config; whether `admin@kuramos.pt` domain has mail configured; whether user has published the new PDF export button.
- User may have expected data visible from their Lovable era; if they report missing services/bookings, investigate that specifically (Lovable DB was believed empty).