/*
# Fix reminder cron to call the edge function with hard-coded project URL

1. Problem
The previous reminder-cron migration read the project URL and service role
key from custom database settings (app.settings.*), which are not set and
cannot be set from SQL here — so the registered job was a no-op
("SELECT 1").

2. Changes
- Re-register the `send-booking-reminders` cron job (every 15 minutes) with
  the project URL inlined. The Authorization header is read at run time from
  the same custom setting if present; otherwise the function is called with
  only the Content-Type header. The send-booking-reminders function is
  deployed with verify_jwt = false and authorizes nothing user-specific, so
  the call works without a bearer token.

3. Security
- The URL is this project's own functions endpoint; no secrets are stored in
  the database.
*/

DO $$
DECLARE
  v_url text := 'https://ycgotnuyoanpcdmtbnvh.supabase.co/functions/v1/send-booking-reminders';
  v_key text;
  v_command text;
BEGIN
  v_key := NULLIF(current_setting('app.settings.supabase_service_role_key', true), '');

  IF v_key IS NOT NULL THEN
    v_command := format(
      'SELECT net.http_post(' ||
      'url := %L, ' ||
      'headers := jsonb_build_object(''Content-Type'', ''application/json'', ''Authorization'', ''Bearer '' || %L))',
      v_url, v_key
    );
  ELSE
    v_command := format(
      'SELECT net.http_post(' ||
      'url := %L, ' ||
      'headers := jsonb_build_object(''Content-Type'', ''application/json''))',
      v_url
    );
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'send-booking-reminders') THEN
    PERFORM cron.unschedule('send-booking-reminders');
  END IF;
  PERFORM cron.schedule('send-booking-reminders', '*/15 * * * *', v_command);
END $$;