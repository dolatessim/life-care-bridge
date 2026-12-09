/*
# Remove public access to internal database routines

1. Security changes
   - Postgres grants EXECUTE on every new function to PUBLIC, which means the
     browser-facing `anon` and `authenticated` roles could call them through the
     Data API's RPC endpoint. This migration revokes EXECUTE from PUBLIC, `anon`
     and `authenticated` on every routine that is internal:
     - all trigger functions (`assign_invoice_number`, `protect_license_verified`,
       `handle_new_user`, the `log_*` auditing triggers, the `notify_*` triggers,
       `update_updated_at_column`, and the two booking integrity triggers)
     - `enforce_audit_log_retention()`, which deletes audit-log rows and is meant to
       be run only by the scheduled maintenance job
   - Revokes EXECUTE on the `pg_net` HTTP functions (`http_get`, `http_post`,
     `http_delete`, `http_collect_response`) from `anon` and `authenticated`, so the
     client-facing roles cannot make the database issue outbound network requests.

2. Notes
   1. `has_role` keeps its grant because row level security policies evaluate it as
      the calling user; revoking it would break every policy that uses it.
   2. `get_professional_avg_rating` stays public: it is an intentional read-only RPC
      used by the professional profile pages.
   3. Triggers continue to work: a trigger function runs as part of the statement and
      does not need an EXECUTE grant for the calling role.
*/

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND (
        p.prorettype = 'trigger'::regtype
        OR p.proname = 'enforce_audit_log_retention'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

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
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon, authenticated', r.sig);
  END LOOP;
END $$;
