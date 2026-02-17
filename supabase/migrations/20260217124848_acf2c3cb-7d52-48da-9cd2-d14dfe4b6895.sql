
-- Add Stripe Connect fields to professional_profiles
ALTER TABLE public.professional_profiles
ADD COLUMN stripe_account_id text,
ADD COLUMN stripe_onboarding_complete boolean NOT NULL DEFAULT false;
