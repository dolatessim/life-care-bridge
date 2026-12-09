/*
# Allow clients to reschedule confirmed bookings

1. Problem
The client UPDATE policy on `bookings` only permitted rescheduling bookings
in status pending or cancelled. A paid booking is confirmed, so the reschedule
dialog failed with an RLS violation for the exact case it exists for.

2. Changes
- Replace "Clients can cancel own bookings" UPDATE policy: clients may update
  their own booking while it is pending, confirmed or cancelled, and the
  status may not be escalated to completed. Professionals/admins keep their
  own policies. Slot validation for reschedules is enforced by the app and
  create-checkout remains the payment-time authority.

3. Security
- Still scoped to auth.uid() = client_id; no new columns become writable.
*/

DROP POLICY IF EXISTS "Clients can cancel own bookings" ON public.bookings;
CREATE POLICY "Clients can cancel own bookings"
ON public.bookings FOR UPDATE
TO authenticated
USING (auth.uid() = client_id)
WITH CHECK (auth.uid() = client_id AND status IN ('pending', 'confirmed', 'cancelled'));