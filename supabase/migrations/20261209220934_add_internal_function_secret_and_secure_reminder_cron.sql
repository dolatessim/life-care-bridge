/*
# Internal caller secret for server-to-server function calls

1. New Tables
   - `internal_function_secrets`
     - `name` (text, primary key) — logical name of the secret
     - `value` (text) — random secret value, generated in the database
     - `created_at` (timestamptz)

2. Security
   - Row level security is enabled and NO policies are created, so no client role
     can read the table through the Data API.
   - Only `service_role` is granted SELECT, so edge functions running with the
     service role key can read the secret to verify internal callers.

3. Notes
   1. A random value for `internal_caller` is seeded once; re-running the migration
      leaves the existing value untouched.
   2. The scheduled reminder job is re-scheduled so that it sends this secret in an
      `x-internal-secret` header, and so that it targets the current project instead
      of the old project URL it still referenced.
*/

CREATE TABLE IF NOT EXISTS public.internal_function_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.internal_function_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.internal_function_secrets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.internal_function_secrets TO service_role;

INSERT INTO public.internal_function_secrets (name, value)
VALUES ('internal_caller', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (name) DO NOTHING;

DO $$
DECLARE
  v_secret text;
BEGIN
  SELECT value INTO v_secret FROM public.internal_function_secrets WHERE name = 'internal_caller';

  PERFORM cron.schedule(
    'send-booking-reminders',
    '*/15 * * * *',
    format(
      $cmd$SELECT net.http_post(url := 'https://nlexkkypeckplqnmvizq.supabase.co/functions/v1/send-booking-reminders', headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', %L))$cmd$,
      v_secret
    )
  );
END $$;
