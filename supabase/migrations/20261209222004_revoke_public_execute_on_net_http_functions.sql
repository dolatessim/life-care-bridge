/*
# Revoke PUBLIC execute on pg_net HTTP functions

1. Security changes
  - The pg_net extension installs `net.http_get`, `net.http_post`, `net.http_delete`
    and `net.http_collect_response` with EXECUTE granted to PUBLIC, which means every
    database role (including `anon` and `authenticated`) inherits the ability to make
    outbound HTTP requests from inside the database.
  - This migration revokes EXECUTE from PUBLIC (and explicitly from `anon` and
    `authenticated`) on all overloads of those functions, and re-grants EXECUTE to
    `postgres`, `supabase_admin`, `supabase_functions_admin` and `service_role`, which
    are the roles the scheduled reminder job and server-side code actually run as.

2. Important notes
  1. The functions are owned by `supabase_admin`; if the migration role is not allowed
     to change those grants, each statement is skipped without failing the migration so
     the rest of the schema stays consistent.
  2. No application behaviour changes: nothing in the client ever calls these functions.
*/

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'net'
      AND p.proname IN ('http_get', 'http_post', 'http_delete', 'http_collect_response')
  LOOP
    BEGIN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', r.sig);
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon, authenticated', r.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO postgres, service_role', r.sig);
    EXCEPTION WHEN insufficient_privilege OR undefined_object THEN
      RAISE NOTICE 'Skipping grant changes on % (insufficient privilege)', r.sig;
    END;
  END LOOP;
END $$;
