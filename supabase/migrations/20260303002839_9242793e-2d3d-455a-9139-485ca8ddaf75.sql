
-- Allow professionals to update their own bookings (confirm/complete/cancel)
CREATE POLICY "Professionals can update their bookings"
ON public.bookings
FOR UPDATE
TO authenticated
USING (professional_id IN (
  SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
))
WITH CHECK (professional_id IN (
  SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
));

-- Allow admins to update any booking
CREATE POLICY "Admins can update any booking"
ON public.bookings
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Allow admins to update any professional profile (for verify/unverify)
CREATE POLICY "Admins can update professional profiles"
ON public.professional_profiles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
