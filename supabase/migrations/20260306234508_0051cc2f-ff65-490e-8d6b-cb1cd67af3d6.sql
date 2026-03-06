
-- Allow clients to update their own bookings (for cancellation)
CREATE POLICY "Clients can update own bookings"
ON public.bookings
FOR UPDATE
TO authenticated
USING (auth.uid() = client_id)
WITH CHECK (auth.uid() = client_id);
