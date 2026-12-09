/*
# Port missing Portugal / invoicing / GDPR features to live database

1. Problem
The Lovable-to-Bolt migration left the drizzle-era feature layer unapplied.
The frontend calls columns, tables, views and triggers that did not exist:
NIF fields, insurers, licence verification, online services, session packs,
invoices with HC-YYYY-000001 numbering, meeting links and GDPR requests.

2. New columns
- `professional_profiles`: license_body, license_number, license_verified,
  insurers (text[]), district.
- `profiles`: nif, gdpr_consent_at, marketing_consent.
- `services`: is_online, sessions_count (1..50).
- `bookings`: client_nif, billing_name, invoice_number (unique),
  invoice_issued_at, sessions_total, sessions_used, is_online, meeting_url,
  health_data_consent_at, plus a check that sessions_used stays within
  sessions_total.

3. New objects
- Trigger `trg_protect_license_verified`: only admins may set
  license_verified; changing licence number/body by a non-admin resets it.
- Sequence `invoice_number_seq` + trigger `trg_assign_invoice_number`:
  assigns HC-YYYY-000001 numbering on first paid status and auto-creates a
  Jitsi meeting link for online bookings.
- Table `gdpr_requests` (export/deletion requests) with RLS: users see/insert
  their own; admins read all and update status.

4. Views
- `profiles_self` / `profiles_admin`: own-row and admin-only profile views
  including the new private columns.
- `professional_profiles_self` / `_admin` / `_public` including licence and
  insurer fields.

5. Security
- RLS enabled on `gdpr_requests` with three scoped policies; grants limited
  to authenticated plus service_role.
- Views follow existing owner-rights pattern already granted for the public
  variants; `_self`/`_admin` views re-granted to authenticated.
*/

ALTER TABLE public.professional_profiles
  ADD COLUMN IF NOT EXISTS license_body text DEFAULT '',
  ADD COLUMN IF NOT EXISTS license_number text DEFAULT '',
  ADD COLUMN IF NOT EXISTS license_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS insurers text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS district text DEFAULT '';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nif text,
  ADD COLUMN IF NOT EXISTS gdpr_consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false;

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sessions_count integer NOT NULL DEFAULT 1 CHECK (sessions_count BETWEEN 1 AND 50);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS client_nif text,
  ADD COLUMN IF NOT EXISTS billing_name text,
  ADD COLUMN IF NOT EXISTS invoice_number text UNIQUE,
  ADD COLUMN IF NOT EXISTS invoice_issued_at timestamptz,
  ADD COLUMN IF NOT EXISTS sessions_total integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS sessions_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS meeting_url text,
  ADD COLUMN IF NOT EXISTS health_data_consent_at timestamptz;

DO $$ BEGIN
  ALTER TABLE public.bookings ADD CONSTRAINT bookings_sessions_used_range CHECK (sessions_used >= 0 AND sessions_used <= sessions_total);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.protect_license_verified()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.license_verified IS DISTINCT FROM OLD.license_verified
     AND auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.license_verified := OLD.license_verified;
  END IF;
  IF (NEW.license_number IS DISTINCT FROM OLD.license_number OR NEW.license_body IS DISTINCT FROM OLD.license_body)
     AND auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.license_verified := false;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_license_verified ON public.professional_profiles;
CREATE TRIGGER trg_protect_license_verified BEFORE UPDATE ON public.professional_profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_license_verified();

CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq;
GRANT USAGE ON SEQUENCE public.invoice_number_seq TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_invoice_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.payment_status = 'paid' AND NEW.invoice_number IS NULL THEN
    NEW.invoice_number := 'HC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0');
    NEW.invoice_issued_at := now();
  END IF;
  IF NEW.is_online AND NEW.meeting_url IS NULL THEN
    NEW.meeting_url := 'https://meet.jit.si/healthconnect-' || replace(NEW.id::text, '-', '');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_assign_invoice_number ON public.bookings;
CREATE TRIGGER trg_assign_invoice_number BEFORE INSERT OR UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.assign_invoice_number();

UPDATE public.bookings SET payment_status = payment_status WHERE payment_status = 'paid' AND invoice_number IS NULL;

CREATE TABLE IF NOT EXISTS public.gdpr_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type text NOT NULL CHECK (request_type IN ('export','deletion')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.gdpr_requests TO authenticated;
GRANT ALL ON public.gdpr_requests TO service_role;
ALTER TABLE public.gdpr_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own gdpr requests" ON public.gdpr_requests;
CREATE POLICY "Users view own gdpr requests" ON public.gdpr_requests FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "Users create own gdpr requests" ON public.gdpr_requests;
CREATE POLICY "Users create own gdpr requests" ON public.gdpr_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');
DROP POLICY IF EXISTS "Admins update gdpr requests" ON public.gdpr_requests;
CREATE POLICY "Admins update gdpr requests" ON public.gdpr_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'::app_role)) WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

CREATE OR REPLACE VIEW public.professional_profiles_public AS
SELECT id, user_id, title, specialty, bio, location, experience_years, is_verified, stripe_onboarding_complete, created_at, updated_at,
  license_body, license_number, license_verified, insurers, district
FROM public.professional_profiles;

CREATE OR REPLACE VIEW public.professional_profiles_self AS
SELECT id, user_id, specialty, title, bio, experience_years, location, is_verified, stripe_account_id, stripe_onboarding_complete, created_at, updated_at,
  license_body, license_number, license_verified, insurers, district
FROM public.professional_profiles pp WHERE user_id = auth.uid();

CREATE OR REPLACE VIEW public.professional_profiles_admin AS
SELECT id, user_id, specialty, title, bio, experience_years, location, is_verified, stripe_account_id, stripe_onboarding_complete, created_at, updated_at,
  license_body, license_number, license_verified, insurers, district
FROM public.professional_profiles pp WHERE public.has_role(auth.uid(), 'admin'::app_role);

CREATE OR REPLACE VIEW public.profiles_self AS
SELECT id, user_id, full_name, avatar_url, phone, created_at, updated_at, nif, gdpr_consent_at, marketing_consent
FROM public.profiles p WHERE user_id = auth.uid();

CREATE OR REPLACE VIEW public.profiles_admin AS
SELECT id, user_id, full_name, avatar_url, phone, created_at, updated_at, nif, gdpr_consent_at, marketing_consent
FROM public.profiles p WHERE public.has_role(auth.uid(), 'admin'::app_role);

GRANT SELECT ON public.professional_profiles_self, public.professional_profiles_admin, public.profiles_self, public.profiles_admin TO authenticated;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;