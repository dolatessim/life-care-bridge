/*
# Remove write access to the read-only helper views

1. Background
   - The application exposes ten views in the `public` schema. All of them are read-only
     helpers used by the frontend; no code path writes through a view.
   - Eight of these views run with the privileges of their owner (a role that bypasses
     row level security). Because simple single-table views are automatically updatable,
     the INSERT/UPDATE/DELETE privileges previously granted to `anon` and `authenticated`
     allowed writes to the underlying tables with NO row level security check at all.

2. Security changes
   - Revoke INSERT, UPDATE and DELETE on every public view from `anon` and `authenticated`.
   - SELECT is deliberately left in place: it is the intended public read path.

3. Notes
   1. No application behaviour changes: all writes in the app target the base tables,
      where the existing policies continue to apply.
*/

REVOKE INSERT, UPDATE, DELETE ON public.professional_profiles_public FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.professional_profiles_self   FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.professional_profiles_admin  FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.profiles_public              FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.profiles_self                FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.profiles_admin               FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.reviews_public               FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.working_hours_public         FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.blocked_times_public         FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.blocked_times_owner          FROM anon, authenticated;
