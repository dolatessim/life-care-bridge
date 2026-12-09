/*
# Server-side integrity rules for booking updates

1. New Functions
   - `public.enforce_booking_update_integrity()` — a BEFORE UPDATE trigger function on
     `bookings` that re-checks, in the database, the rules the browser was previously
     trusted to honour.

2. Rules enforced
   1. Rescheduling: when `scheduled_at` changes, the new time must be in the future,
      must not overlap another active booking of the same professional, and must not
      fall inside one of that professional's blocked times.
   2. Session counter: the client who owns a booking may not change `sessions_used`
      (only the professional who delivers the service, an administrator, or
      server-side code may), and it may never exceed `sessions_total` or go negative.
   3. Payment state: the booking's client may not move the booking to `confirmed`
      while `payment_status` is not `paid`.

3. Notes
   1. Privileged server-side code (edge functions using the service role, the Stripe
      webhook, scheduled jobs) runs without an authenticated user and is unaffected.
   2. The trigger is created with `DROP TRIGGER IF EXISTS` first so the migration is
      safe to re-run.
*/

CREATE OR REPLACE FUNCTION public.enforce_booking_update_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_client boolean;
  v_is_professional boolean;
  v_is_admin boolean;
  v_duration integer;
  v_conflict integer;
BEGIN
  -- Server-side / privileged code has no authenticated user: leave it alone.
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  v_is_client := (NEW.client_id = v_uid);
  v_is_admin := public.has_role(v_uid, 'admin');
  SELECT EXISTS (
    SELECT 1 FROM public.professional_profiles p
    WHERE p.id = NEW.professional_id AND p.user_id = v_uid
  ) INTO v_is_professional;

  -- 1. Rescheduling rules
  IF NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at AND NEW.scheduled_at IS NOT NULL THEN
    IF NEW.scheduled_at <= now() THEN
      RAISE EXCEPTION 'The selected time is in the past';
    END IF;

    SELECT COALESCE(s.duration_minutes, 60) INTO v_duration
    FROM public.services s WHERE s.id = NEW.service_id;
    v_duration := COALESCE(v_duration, 60);

    SELECT count(*) INTO v_conflict
    FROM public.bookings b
    LEFT JOIN public.services s2 ON s2.id = b.service_id
    WHERE b.id <> NEW.id
      AND b.professional_id = NEW.professional_id
      AND b.status <> 'cancelled'
      AND b.scheduled_at IS NOT NULL
      AND NEW.scheduled_at < b.scheduled_at + make_interval(mins => COALESCE(s2.duration_minutes, 60))
      AND NEW.scheduled_at + make_interval(mins => v_duration) > b.scheduled_at;

    IF v_conflict > 0 THEN
      RAISE EXCEPTION 'That time slot is no longer available';
    END IF;

    SELECT count(*) INTO v_conflict
    FROM public.blocked_times bt
    WHERE bt.professional_id = NEW.professional_id
      AND NEW.scheduled_at < bt.end_time
      AND NEW.scheduled_at + make_interval(mins => v_duration) > bt.start_time;

    IF v_conflict > 0 THEN
      RAISE EXCEPTION 'That time slot is no longer available';
    END IF;
  END IF;

  -- 2. Session counter rules
  IF NEW.sessions_used IS DISTINCT FROM OLD.sessions_used THEN
    IF NOT (v_is_professional OR v_is_admin) THEN
      RAISE EXCEPTION 'Not allowed to change the session count';
    END IF;
    IF COALESCE(NEW.sessions_used, 0) < 0
       OR COALESCE(NEW.sessions_used, 0) > COALESCE(NEW.sessions_total, 1) THEN
      RAISE EXCEPTION 'Invalid session count';
    END IF;
  END IF;

  -- 3. Payment state rules
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status = 'confirmed'
     AND v_is_client AND NOT (v_is_professional OR v_is_admin)
     AND COALESCE(NEW.payment_status, '') <> 'paid' THEN
    RAISE EXCEPTION 'This booking has not been paid for';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_booking_update_integrity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_booking_update_integrity ON public.bookings;
CREATE TRIGGER enforce_booking_update_integrity
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_update_integrity();
