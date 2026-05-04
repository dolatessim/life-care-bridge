-- Re-revoke from every role that could call it via API or SQL
REVOKE EXECUTE ON FUNCTION public.enforce_audit_log_retention() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_audit_log_retention() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_audit_log_retention() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_audit_log_retention() FROM service_role;

-- pg_cron jobs run as the job owner; postgres owns the function and the scheduled job,
-- so postgres is the only role that needs EXECUTE for the cron path.
-- Admin users are gated by the in-function has_role() check, not by GRANT,
-- because role membership lives in public.user_roles (not a Postgres role).
GRANT EXECUTE ON FUNCTION public.enforce_audit_log_retention() TO postgres;