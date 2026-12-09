/*
# Clients cannot create pre-paid bookings

1. New Functions
   - `public.enforce_booking_insert_integrity()` — BEFORE INSERT trigger on `bookings`.

2. Rules enforced
   1. A booking created by a signed-in user through the Data API is always forced to
      `status = 'pending'`, `payment_status = 'pending'`, no payment intent, no
      invoice number and `sessions_used = 0`, regardless of what the request body
      contained.
   2. Server-side code (checkout, the Stripe webhook, scheduled jobs) runs with no
      authenticated user and is therefore unaffected, so the real payment flow keeps
      setting these fields.

3. Notes
   1. Without this, a signed-in user could insert a booking that already claims to be
      paid, obtaining an appointment without paying.
*/

CREATE OR REPLACE FUNCTION public.enforce_booking_insert_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.status := 'pending';
  NEW.payment_status := 'pending';
  NEW.payment_intent_id := NULL;
  NEW.invoice_number := NULL;
  NEW.invoice_issued_at := NULL;
  NEW.sessions_used := 0;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_booking_insert_integrity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_booking_insert_integrity ON public.bookings;
CREATE TRIGGER enforce_booking_insert_integrity
BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_insert_integrity();
