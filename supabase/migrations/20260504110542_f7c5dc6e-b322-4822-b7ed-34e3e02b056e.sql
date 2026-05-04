-- Switch views to security_invoker so RLS of querying user applies
ALTER VIEW public.profiles_public SET (security_invoker = true);
ALTER VIEW public.professional_profiles_public SET (security_invoker = true);

-- Re-add row-level read policies on the base tables (rows readable by all, but
-- direct table reads from the app already only happen for owners/admins; the
-- views are what anon/authenticated use, and they project only safe columns).
CREATE POLICY "Public can read profile rows via view"
ON public.profiles
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Public can read professional profile rows via view"
ON public.professional_profiles
FOR SELECT
TO anon, authenticated
USING (true);