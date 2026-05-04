-- Lock down EXECUTE on every SECURITY DEFINER function in the public schema.
-- These are all trigger handlers or the cron-only retention job — none should
-- be callable via PostgREST by anon/authenticated/service_role.
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT n.nspname AS schema_name,
           p.proname AS func_name,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND p.proname <> 'has_role' -- has_role is intentionally callable by authenticated users
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM PUBLIC', fn.schema_name, fn.func_name, fn.args);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM anon', fn.schema_name, fn.func_name, fn.args);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM authenticated', fn.schema_name, fn.func_name, fn.args);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM service_role', fn.schema_name, fn.func_name, fn.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO postgres', fn.schema_name, fn.func_name, fn.args);
  END LOOP;
END
$$;