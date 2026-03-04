
-- 1. Fix profiles: Remove broad authenticated policy, recreate view as security definer
DROP POLICY IF EXISTS "Authenticated can read profiles" ON public.profiles;

DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public AS
SELECT id, user_id, full_name, avatar_url, created_at, updated_at
FROM public.profiles;
GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- 2. Fix professional_profiles: Restrict base table, create safe view
CREATE VIEW public.professional_profiles_public AS
SELECT id, user_id, title, specialty, bio, location, experience_years, 
       is_verified, stripe_onboarding_complete, created_at, updated_at
FROM public.professional_profiles;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can view professional profiles" ON public.professional_profiles;

CREATE POLICY "Own professional profile"
ON public.professional_profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all professional profiles"
ON public.professional_profiles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
