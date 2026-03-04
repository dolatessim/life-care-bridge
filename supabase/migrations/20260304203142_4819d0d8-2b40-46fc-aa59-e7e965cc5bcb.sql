
-- Allow authenticated users to read professional profiles (needed for FK joins from services)
-- stripe_account_id exposure is low-risk (read-only identifier)
CREATE POLICY "Authenticated can view professional profiles"
ON public.professional_profiles FOR SELECT TO authenticated
USING (true);
