/*
# Fix booking update grants for reschedule and pack-session marking

1. Problem
- Column grants on `bookings` only allowed authenticated users to UPDATE
  (notes, status, scheduled_at, updated_at). Two app features were thereby
  broken:
  a) Marking a pack session as used (sessions_used) failed with a
     permission error.
  b) The reschedule policy permitted status IN (pending, cancelled) but the
     confirmed status was refused at the grant layer anyway for scheduled_at
     — actually scheduled_at was granted; the reschedule fix is in the RLS
     policy, handled separately.

2. Changes
- Grant UPDATE on sessions_used to authenticated (RLS still limits WHO can
  update a booking; the policy restricts client vs professional roles).

3. Security
- RLS unchanged: only the booking's client, owning professional or an admin
  can update the row. The client-side policy restricts client updates to
  specific statuses; professionals have their own policy.
*/

GRANT UPDATE (sessions_used) ON public.bookings TO authenticated;