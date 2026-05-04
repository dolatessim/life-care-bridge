-- has_role is used inside RLS policies (which run as the policy definer, not the caller),
-- so revoking direct EXECUTE from anon/authenticated does not break policy evaluation.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO postgres;