/*
# Schedule the booking reminder job (pg_cron + pg_net)

1. Problem
The `send-booking-reminders` edge function sends 24h and 1h reminder emails
for upcoming paid bookings, but nothing ever called it — no cron job existed,
so reminders were never sent.

2. Changes
- Add a pg_cron job running every 15 minutes that calls the deployed edge
  function over HTTP using pg_net. The function URL and service role key are
  read from Supabase's custom settings (app.settings.supabase_url /
  app.settings.supabase_service_role_key), the same mechanism the
  booking-status email trigger uses. If either setting is absent the job
  registers a no-op query so scheduling still succeeds.

3. Security
- The call authenticates with the service role key; the function itself
  requires no user context (verify_jwt = false).
*/

DO $$
DECLARE
  v_url text;
  v_key text;
  v_command text;
BEGIN
  v_url := NULLIF(current_setting('app.settings.supabase_url', true), '');
  v_key := NULLIF(current_setting('app.settings.supabase_service_role_key', true), '');

  IF v_url IS NULL OR v_key IS NULL THEN
    RAISE NOTICE 'app.settings.* not set; reminder cron registered as no-op';
    v_command := 'SELECT 1';
  ELSE
    v_command := format(
      'SELECT net.http_post(' ||
      'url := %L, ' ||
      'headers := jsonb_build_object(''Content-Type'', ''application/json'', ''Authorization'', ''Bearer '' || %L))',
      v_url || '/functions/v1/send-booking-reminders',
      v_key
    );
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'send-booking-reminders') THEN
    PERFORM cron.unschedule('send-booking-reminders');
  END IF;
  PERFORM cron.schedule('send-booking-reminders', '*/15 * * * *', v_command);
END $$;