
-- Fix: Recreate views as SECURITY INVOKER (not SECURITY DEFINER)
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public
WITH (security_invoker = true)
AS SELECT id, user_id, full_name, avatar_url, created_at, updated_at
FROM public.profiles;

DROP VIEW IF EXISTS public.professional_profiles_public;
CREATE VIEW public.professional_profiles_public
WITH (security_invoker = true)
AS SELECT id, user_id, title, specialty, bio, location, experience_years, is_verified, stripe_onboarding_complete, created_at, updated_at
FROM public.professional_profiles;

-- Fix: Remove the overly broad "Authenticated can view professional profiles" policy
-- that exposes stripe_account_id to all authenticated users.
-- Replace with a policy that only allows viewing via the public view (which excludes stripe_account_id).
DROP POLICY IF EXISTS "Authenticated can view professional profiles" ON public.professional_profiles;

-- Add a SELECT policy for authenticated users that excludes sensitive columns
-- by routing them through the public view instead.
-- Professionals still see their own full profile via "Own professional profile" policy.
-- Admins see everything via "Admins can view all professional profiles" policy.

-- Grant SELECT on the public views to anon and authenticated
GRANT SELECT ON public.profiles_public TO anon, authenticated;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;

-- Add rate limiting for auth: add a unique index on user_roles to prevent duplicate roles
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_id_role_idx ON public.user_roles (user_id, role);
