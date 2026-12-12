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

- **ESLint remediation (dev branch):** full lint debt cleared — 161 errors + 15 warnings → 0/0 (`npx eslint . --max-warnings=0` passes). Root causes: ~150 `any`s from untyped Supabase query results/JSON columns (despite client being fully typed via `createClient<Database>`), stale generated types (missing admin verification RPCs), fast-refresh warnings from files exporting components + non-components, deliberately-omitted hook deps (one hidden behind an eslint-disable), two empty interfaces, one CommonJS `require` in tailwind.config.ts.
- **Type fixes:** all `any`s replaced with generated `Tables<>` types, local row interfaces, `Pick<>` subsets, `Json` guard helpers (`isRecord`/`jsonStr`/`jsonNum`) for audit-log payloads; role update uses real `app_role` enum; Stripe objects use `Stripe.Checkout.SessionCreateParams` / `Charge | PaymentIntent`; added two admin RPC signatures to generated types (both `Returns: undefined` per migration); jsPDF autoTable via typed `__createTable`/`__drawTable`. No `eslint-disable`/`@ts-ignore`/exclusions used.
- **Fast-refresh restructure (consumers must use new import paths):** variant builders moved to dedicated files (`button-variants.ts` etc.); `useAuth` split into `src/hooks/useAuth.ts` (all 12 consumers repointed); internal-only hooks un-exported. Rendering/styling/behaviour unchanged.
- **Hook fixes, no behaviour change:** fetch functions inline or `useCallback` (NotificationBell, ClientDashboard, ProfessionalDashboard); `new Date()` moved into memo bodies; effects run once per user/session change.
- **Edge functions redeployed live** (type-level changes only, Deno-compatible esm.sh imports): create-checkout, send-booking-email, send-booking-reminders, send-booking-status-email, stripe-webhook.
- **Validation results (executed):** npm ci, npm audit (0 vulns), lint, `tsc --noEmit` for tsconfig.app + tsconfig.node, `npm test` (1/1), build (pre-existing chunk-size warning only). **Deno type-checking not run** — `deno` not installed in workspace.
- **Prior dependency remediation:** all npm audit vulnerabilities fixed (vite 5→7, vitest 3.2.4→5.1.2, jsdom→31.2.0, plugin-react-swc→4.3.3, typography→0.5.20) with package.json overrides for `postcss-selector-parser ≥6.1.5` and `esbuild ≥0.28.2`; no forced upgrades or migrations.
- **Project structure caveats:** Bolt workspace has no git repo/remote — branch ops and CI runs happen via user publishing/pushes. No `api/slack.js`/`api/health.js` or Vercel config in local copy; user's GitHub repo may contain extras. CI workflow, DB schemas/RLS and tests left untouched during lint work.
- **Supabase migration to external project cancelled by user.** Database stays on current project; if revisited, requires project URL + keys (never stored in memory) and schema-creation choice.
- Admin account `admin@kuramos.pt` (name "KURAMOS Admin", admin role); only one admin. Recreated via normal sign-up after cascade delete. Password issued, must be changed by user — never stored here.
- In-app change-password replaces email reset because admin email isn't a real inbox; "Forgot password" page is email-based.
- Blank-screen root cause fixed earlier: app read empty `VITE_SUPABASE_PUBLISHABLE_KEY`; correct env is `VITE_SUPABASE_ANON_KEY`. Blank screen = runtime JS crash; custom auth storage broker + i18n layer must stay crash-free at startup.
- Payments: Stripe via 8 backend functions (checkout/payment, refunds, payment webhook, create-connect-account, check-connect-status, send-booking-email, send-booking-reminders, send-booking-status-email). Webhook endpoint points at published site URL.
- Multibanco bookings stay "processing" until reference paid. Cancelling (client/professional/abandoned checkout) leaves booking unpaid or issues refund.
- Server-side guards: no booking until payout setup complete; no self-booking; price tampering, taken/blocked/out-of-hours/past slots refused.
- Blocked-time reasons and private profile details hidden from signed-out users; invoices accessible only to their owner. Weak/leaked passwords rejected.
- Deploy detects changes by file timestamps — touch files to force deploy; per-session deploy limits possible.
- Prior audit session: ported missing DB feature layer (NIF, invoices/sequence, insurers, online services, session packs, GDPR requests, licence verification trigger); rescheduling paid bookings; pack-session-as-used permission; reminder scheduler (every 15 min, 24h/1h reminders); checkout Lisbon timezone validation; admin revenue counts paid-only; admin GDPR tab (Complete/Reject); currency symbols; audit log cap 200→1000.
- Transactions PDF export: jsPDF + table plugin, client-side landscape "KURAMOS — Transactions Report" with totals, date, count, page numbers; same data as CSV export.
- **`profiles` RLS (verified live):** anon/authenticated SELECT via explicit policies, column-scoped to `id`, `user_id`, `full_name`, `avatar_url`, `created_at`, `updated_at`; private fields (`phone`, `nif`, `gdpr_consent_at`, `marketing_consent`) excluded. Authenticated users update only own row, only `full_name`, `phone`, `nif`, `marketing_consent`, `avatar_url` — never role/verification. Server-side code bypasses RLS for sensitive reads.

## Open questions & assumptions

- Whether lint fixes and edge-function updates are synced/pushed to GitHub and pass the real CI pipeline; branch promotion via CI only (no direct deploys/merges to main/staging).
- User's GitHub repo may contain files missing locally (api endpoints, Slack config, Vercel configs, workflow) — confirm sync state before expecting pipeline behaviour.
- Google sign-in does not exist; requires platform auth settings connection before app-side wiring.
- Booking confirmation emails fire at checkout start, not after payment — abandoned checkouts still email the professional; bigger rewo…