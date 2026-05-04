-- Revoke broad table-level SELECT, then grant only safe columns to anon/authenticated.
-- Owners/admins still get everything via their RLS policies (which run as table owner-grant
-- isn't required since RLS policies on a table only apply when the role has SELECT grant).
-- We therefore keep full grants for the postgres/service roles and grant explicit columns
-- to anon/authenticated.

REVOKE SELECT ON public.profiles FROM anon, authenticated;
REVOKE SELECT ON public.professional_profiles FROM anon, authenticated;

-- Grant only non-sensitive columns
GRANT SELECT (id, user_id, full_name, avatar_url, created_at, updated_at)
  ON public.profiles TO anon, authenticated;

GRANT SELECT (id, user_id, title, specialty, bio, location, experience_years,
              is_verified, stripe_onboarding_complete, created_at, updated_at)
  ON public.professional_profiles TO anon, authenticated;

-- Also grant the views (already granted previously, but ensure idempotent)
GRANT SELECT ON public.profiles_public TO anon, authenticated;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;