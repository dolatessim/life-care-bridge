# KURAMOS — Life Care Bridge

A healthcare and wellness booking marketplace for Portugal. Clients find verified
professionals, book appointments (online or in person), and pay securely by card or
Multibanco through Stripe. Professionals manage their availability, receive payouts
via Stripe Express, and keep 80% of each booking — the platform fee is 20%.

**Live site**: https://dolatessim-life-care-m082.bolt.host/

## Features

- **Browse and book** — filter services by category, district, insurer and format
  (online / in person); pick a slot from each professional's published working hours.
- **Payments** — Stripe Checkout with card and Multibanco; session packs with a usage
  counter; automatic refunds on cancellation; invoices with `HC-YYYY-000001` numbering.
- **Accounts and roles** — visitor, client, professional and admin roles with
  route-level and database-level access control. Professionals complete Stripe
  Express onboarding before they can accept bookings.
- **Reviews** — one review per completed booking, tied to the appointment server-side.
- **Dashboard** — clients manage bookings and session packs; professionals manage
  services, working hours, blocked times and see net-revenue analytics; admins manage
  users, verifications, transactions (CSV and PDF export), the audit log and GDPR
  requests.
- **Notifications** — in-app notification bell plus booking confirmation and reminder
  emails (24-hour and 1-hour before).
- **Multilingual** — interface in Portuguese, English, French and Spanish.
- **Dark mode** — light/dark toggle, persisted per visitor.

## Technology

- React 18 + TypeScript + Vite
- Tailwind CSS + shadcn/ui components
- Supabase (PostgreSQL database, authentication, row-level security, Edge Functions)
- Stripe (checkout, Connect Express payouts, refunds, webhooks)
- i18next for translations; jsPDF for admin report export

## Project structure

```
src/                    Application code
  pages/                One file per screen
  components/           Shared UI (booking, reviews, navigation, dashboards)
  contexts/             Authentication state
  integrations/supabase/  Database client and generated types
  i18n/                 Translation files (pt, en, fr, es)
supabase/
  functions/            Edge Functions (checkout, refunds, emails, webhooks)
  migrations/           Database schema history
```

## Getting started

Requirements: Node.js 18+ and npm.

```sh
npm install
npm run dev      # start a local development server
npm run build    # production build to dist/
npm run test     # run the test suite
```

The project connects to a Supabase backend. Local configuration lives in `.env`
(`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` — both publishable values).

Database changes are applied as versioned SQL migrations under `supabase/migrations/`.
Edge Functions live under `supabase/functions/` and are deployed through the Bolt
Supabase integration.

## Security notes

- All tables have row-level security; identity columns on reviews and booking money
  fields are server-owned and cannot be set by the browser.
- Payments, refunds and payout account creation happen only in server-side Edge
  Functions; client-side code never handles Stripe secrets.
- Email and booking reminders are sent by a scheduled server job.

## Admin access

The platform administrator signs in at `/admin`. The admin account can also verify
professional licences and manage user roles from the dashboard.
