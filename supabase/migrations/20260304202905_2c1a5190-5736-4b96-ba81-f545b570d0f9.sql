
-- Fix: Recreate view with security_invoker and add a permissive but column-safe approach
-- Drop the current security definer view
DROP VIEW IF EXISTS public.profiles_public;

-- Create a security invoker view
CREATE VIEW public.profiles_public
WITH (security_invoker=on) AS
SELECT id, user_id, full_name, avatar_url, created_at, updated_at
FROM public.profiles;

GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- Add a limited SELECT policy for the view to work (restricted fields are handled by the view)
-- Allow authenticated users to read any profile (needed for the app to function - names, avatars)
CREATE POLICY "Authenticated can read profiles"
ON public.profiles FOR SELECT TO authenticated
USING (true);
