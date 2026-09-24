-- Admin-only full-column view over profiles (runs as owner, gated by admin check)
CREATE OR REPLACE VIEW public.profiles_admin AS
SELECT p.id, p.user_id, p.full_name, p.avatar_url, p.phone, p.created_at, p.updated_at
FROM public.profiles p
WHERE public.has_role(auth.uid(), 'admin'::app_role);

ALTER VIEW public.profiles_admin SET (security_invoker = off);
GRANT SELECT ON public.profiles_admin TO authenticated;

-- Admin-only full-column view over professional_profiles
CREATE OR REPLACE VIEW public.professional_profiles_admin AS
SELECT pp.id, pp.user_id, pp.specialty, pp.title, pp.bio, pp.experience_years,
       pp.location, pp.is_verified, pp.stripe_account_id, pp.stripe_onboarding_complete,
       pp.created_at, pp.updated_at
FROM public.professional_profiles pp
WHERE public.has_role(auth.uid(), 'admin'::app_role);

ALTER VIEW public.professional_profiles_admin SET (security_invoker = off);
GRANT SELECT ON public.professional_profiles_admin TO authenticated;

-- Own-row view so a signed-in user can read their own phone number
CREATE OR REPLACE VIEW public.profiles_self AS
SELECT p.id, p.user_id, p.full_name, p.avatar_url, p.phone, p.created_at, p.updated_at
FROM public.profiles p
WHERE p.user_id = auth.uid();

ALTER VIEW public.profiles_self SET (security_invoker = off);
GRANT SELECT ON public.profiles_self TO authenticated;

-- Own-row view so a professional can read their own Stripe status
CREATE OR REPLACE VIEW public.professional_profiles_self AS
SELECT pp.id, pp.user_id, pp.specialty, pp.title, pp.bio, pp.experience_years,
       pp.location, pp.is_verified, pp.stripe_account_id, pp.stripe_onboarding_complete,
       pp.created_at, pp.updated_at
FROM public.professional_profiles pp
WHERE pp.user_id = auth.uid();

ALTER VIEW public.professional_profiles_self SET (security_invoker = off);
GRANT SELECT ON public.professional_profiles_self TO authenticated;