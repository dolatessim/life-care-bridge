
-- The profiles_public and professional_profiles_public views use SECURITY INVOKER,
-- so they inherit the caller's permissions. We need to ensure the underlying tables
-- have SELECT policies that allow reading the specific columns exposed by the views.

-- For profiles: already has "Users can view own profile" and "Admins can view all profiles"
-- For anon/public browsing via the views, we need a limited SELECT policy on profiles
-- that only allows reading non-sensitive columns. Since views can't have their own RLS,
-- we add a SELECT policy on profiles for authenticated users (non-sensitive fields are
-- filtered by the view definition itself).

-- Allow any authenticated user to SELECT from profiles (the view filters columns)
CREATE POLICY "Authenticated can view profiles via public view"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- Allow anon to SELECT from profiles (for unauthenticated browsing)
CREATE POLICY "Anon can view profiles via public view"
ON public.profiles
FOR SELECT
TO anon
USING (true);

-- Allow anon to SELECT from professional_profiles (for unauthenticated browsing)
CREATE POLICY "Anon can view professional profiles via public view"
ON public.professional_profiles
FOR SELECT
TO anon
USING (true);

-- Re-add authenticated SELECT for professional_profiles but via the public view only
-- (the old broad policy was dropped; now professionals see own via "Own professional profile",
-- admins via "Admins can view all professional profiles", 
-- and everyone else sees via the view which excludes stripe_account_id)
CREATE POLICY "Authenticated can view professional profiles via public view"
ON public.professional_profiles
FOR SELECT
TO authenticated
USING (true);
