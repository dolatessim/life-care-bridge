/*
# Restore EXECUTE permission on has_role so RLS policies can run

1. Problem
- The `has_role` function is used inside row level security policies
  (e.g. "Admins can view all roles", "Users can view own roles" on `user_roles`,
  admin policies on `profiles` and `admin_audit_log`).
- A previous hardening migration revoked EXECUTE on `has_role` from PUBLIC,
  but the policies themselves need to call the function. Every role lookup by
  the signed-in app then failed with `permission denied for function has_role`
  (HTTP 403, code 42501), which made login silently stall.

2. Changes
- Grant EXECUTE on `public.has_role(uuid, app_role)` to `anon` and
  `authenticated` so RLS policy expressions can evaluate.
- No policy or table changes. The function is SECURITY DEFINER with a fixed
  `search_path = public`, so granting execute is safe.

3. Security
- Executing `has_role` only returns a boolean for the calling user's own role
  check; no data is exposed through it.
*/

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated;