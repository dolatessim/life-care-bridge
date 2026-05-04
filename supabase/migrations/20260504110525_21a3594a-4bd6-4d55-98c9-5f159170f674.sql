-- 1. Drop broad anon/authenticated SELECT policies on profiles
DROP POLICY IF EXISTS "Anon can view profiles via public view" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated can view profiles via public view" ON public.profiles;

-- 2. Drop broad anon/authenticated SELECT policies on professional_profiles
DROP POLICY IF EXISTS "Anon can view professional profiles via public view" ON public.professional_profiles;
DROP POLICY IF EXISTS "Authenticated can view professional profiles via public view" ON public.professional_profiles;

-- 3. Ensure the public views are readable by anon/authenticated (views bypass base-table RLS via security_invoker=false default)
-- Recreate as security_invoker=false explicitly so the view owner's grants apply
ALTER VIEW public.profiles_public SET (security_invoker = false);
ALTER VIEW public.professional_profiles_public SET (security_invoker = false);

GRANT SELECT ON public.profiles_public TO anon, authenticated;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;

-- 4. Restrictive policy on user_roles to block any non-admin from INSERT/UPDATE/DELETE
-- (Permissive admin policies still grant access; this restrictive ensures non-admins are denied even if a permissive policy is added later.)
CREATE POLICY "Only admins can modify roles (restrictive)"
ON public.user_roles
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 5. Realtime channel access control
-- Ensure RLS is on for realtime.messages and add policy: only allow subscribing to a user's own notification topic
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can subscribe to their own notification channel" ON realtime.messages;
CREATE POLICY "Users can subscribe to their own notification channel"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  -- Allow only channels named exactly 'notifications:<auth.uid()>' or postgres_changes filtered by user_id
  (realtime.topic() = 'notifications:' || auth.uid()::text)
  OR (extension = 'postgres_changes')
);

-- For postgres_changes, the underlying RLS on the notifications table already restricts rows to (auth.uid() = user_id),
-- so realtime will only deliver rows the user can SELECT.