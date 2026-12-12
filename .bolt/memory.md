# Project memory

## Product intent & audience

- "Life Care Bridge" (repo dolatessim/life-care-bridge): healthcare/wellness booking marketplace for Portugal. Clients book and pay professionals (doctors, psychologists, nutritionists, personal trainers, occupational therapists, dermocosmetics, osteopaths) via Stripe; platform takes a 20% fee; professionals paid out via Stripe Express.
- UI supports PT / EN / FR / ES with persisted language choice. Filters by category, district, insurer, format (online/in-person). Dark/light mode toggle.
- Roles: visitor, client, professional, admin — role-based route guards (clients redirected from /professional and /admin to home; signed-out users sent to sign-in).
- Feature surface: bookings with slot availability (working hours + blocked times), session packs with usage counter, online bookings with video-call links, invoices with HC-YYYY-000001 numbering, reviews (one per completed booking), favorites, in-app notifications (bell), reschedule/cancel-with-refund, analytics (net revenue after 20% fee), admin dashboard (users/roles, verification toggles, transactions with client+professional columns + CSV/PDF export, audit log with filters + CSV export, GDPR requests tab).

## Brand personality & voice

- Currency EUR (€); Portuguese market context (NIF, MB WAY, Multibanco payments, cédula professional licence numbers).

## Visual design & UX direction

- Homepage: hero photo (assets must live in the repo, not `/__l5e/...` preview URLs), stats section, two main CTAs, footer; not-found page for unknown routes.
- Professional profile: price in €, badges (online, session pack, verified licence, insurers), reviews and average rating.
- Checkout requires health-data consent before payment; optional NIF validated (Portuguese format); billing name.
- Professional dashboard: payout-setup banner when Stripe Express incomplete; service pause/resume toggle; calendar view; working-hours and blocked-time management.
- Change Password on profile page is an inline form (no email reset) — see decisions.
- Admin transactions: "Export CSV" and "Export PDF" buttons side by side.

## Decisions, constraints & rationale

- **Dependency remediation (dev branch effort):** all 10 npm audit vulnerabilities fixed — vitest 3.2.4 → 5.1.2, vite 5.4.19 → **7** (not the audit-suggested Vite 8: too new, Vite 7 clears the vulnerable range with less risk), @vitejs/plugin-react-swc → 4.3.3, jsdom 20 → 31.2.0, @tailwindcss/typography → 0.5.20. Two package.json **overrides** instead of force upgrades: `postcss-selector-parser ≥6.1.5` (pinned by typography plugin) and `esbuild ≥0.28.2` (old drizzle-kit loader chain). No `npm audit fix --force`; no code/config migrations were needed; workflow file untouched.
- **Pre-existing lint failure:** `npm run lint` fails with 176 problems (mostly `no-explicit-any`); verified not caused by the upgrades — a known baseline debt to clean up separately.
- **Project structure caveats:** Bolt workspace had no git repo/remote at time of remediation (branch ops not possible there); no `api/slack.js`/`api/health.js` and no Vercel config exist in the local copy — user may have extra files in the GitHub repo; dependency changes apply identically since they're in shared package files.
- **Supabase migration to external project cancelled by user.** Database stays on the current project; no migration will be performed. If revisited later, requires project URL plus anon/service_role keys (secrets must never be stored in memory) and a schema-creation choice (DB connection string vs SQL setup file).
- Admin account `admin@kuramos.pt` (name "KURAMOS Admin", admin role); only one admin. Recreated via normal sign-up after a cascade delete. Password issued and must be changed by user — never stored here.
- In-app change-password replaces email reset because admin email isn't a real inbox. "Forgot password" page is email-based; only works for real inboxes.
- Blank-screen root cause fixed earlier: app read empty `VITE_SUPABASE_PUBLISHABLE_KEY`; correct env is `VITE_SUPABASE_ANON_KEY`. Blank screen = runtime JS crash; diagnose via deployed bundle. Custom auth storage broker + i18n layer must stay crash-free at startup.
- Payments: Stripe via backend functions; 8 functions — checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email. Webhook endpoint must point at published site URL.
- Multibanco bookings stay "processing" until reference paid. Cancelling (client/professional/abandoned checkout) leaves booking unpaid or issues refund.
- Server-side guards: no booking until payout setup complete; no self-booking; price tampering, taken/blocked/out-of-hours/past slots refused.
- Blocked-time reasons and private profile details hidden from signed-out users; invoices accessible only to their owner.
- Weak/leaked passwords rejected.
- Deploy detects changes by file timestamps — touch files to force deploy; per-session deploy limits possible.
- Audit (earlier session) — ported missing DB feature layer (NIF, invoices/sequence, insurers, online services, session packs, GDPR requests, licence verification trigger); rescheduling paid bookings; pack-session-as-used permission; reminder scheduler (every 15 min, 24h/1h reminders); checkout timezone (Lisbon) validation; admin revenue counts paid-only; admin GDPR Requests tab (Complete/Reject); currency symbols; audit log cap 200→1000.
- Transactions PDF export: jsPDF + table plugin, client-side only; landscape "KURAMOS — Transactions Report" with totals, date, count, page numbers; same data as CSV export.
- **`profiles` RLS (verified live):** `anon` may SELECT via explicit policy plus equivalents for authenticated and admins. Read grants are column-scoped: anon/authenticated see only `id`, `user_id`, `full_name`, `avatar_url`, `created_at`, `updated_at`. Private fields (`phone`, `nif`, `gdpr_consent_at`, `marketing_consent`) excluded. Writes: anon none; authenticated users can update only their own row and only `full_name`, `phone`, `nif`, `marketing_consent`, `avatar_url` — never role or verification state. Server-side code bypasses RLS for sensitive reads (invoices, dashboards). Design intent: public name/avatar for listings, private contact/consent data.

## Open questions & assumptions

- GitHub Actions CI/CD user requirements reference branches, Slack/Vercel configs, and endpoints that don't exist in the local workspace; user's GitHub repo may contain additional files — confirm sync state before expecting pipeline runs.
- Whether the dependency upgrades are synced/pushed to GitHub and pass the real CI pipeline.
- Google sign-in does not exist; requires platform auth settings connection before app-side wiring.
- Booking confirmation emails fire at checkout start, not after payment — abandoned checkouts still email the professional; bigger rework if changed.
- Unconfirmed: post-audit fixes published; admin password changed; env-key fix resolved live blank screen; Stripe test vs live mode and webhook config; whether `admin@kuramos.pt` domain has mail configured; whether PDF export button published.