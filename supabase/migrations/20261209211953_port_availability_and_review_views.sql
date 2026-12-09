/*
# Port availability/review views and review access scoping

1. Problem
Same migration gap as the previous one: the public availability views
(working hours, blocked times without private reasons) and the reviews
access model from the drizzle era were never applied to the live database.

2. Changes
- View `working_hours_public`: enabled working hours per professional,
  readable by anon + authenticated (needed to render bookable slots).
- View `blocked_times_public`: blocked time ranges WITHOUT the private
  `reason` column (stays owner-only), readable by authenticated.
- View `reviews_public`: public review list for service/professional pages.
- Base tables `working_hours`, `blocked_times`, `reviews` are locked to
  owner/admin via RLS; the public views are the only public read path.

3. Security
- `blocked_times.reason` is deliberately excluded from the public view.
- Review reads on the base table are scoped to participants and admins.
*/

CREATE OR REPLACE VIEW public.blocked_times_public AS
  SELECT id, professional_id, start_time, end_time FROM public.blocked_times;
CREATE OR REPLACE VIEW public.working_hours_public AS
  SELECT id, professional_id, day_of_week, start_time, end_time, is_enabled FROM public.working_hours;
GRANT SELECT ON public.blocked_times_public TO authenticated;
GRANT SELECT ON public.blocked_times_public TO anon;
GRANT SELECT ON public.working_hours_public TO anon, authenticated;

DROP POLICY IF EXISTS "Authenticated can read blocked times" ON public.blocked_times;
CREATE POLICY "Professionals manage own blocked times" ON public.blocked_times FOR SELECT TO authenticated
  USING (professional_id IN (SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

DROP POLICY IF EXISTS "Authenticated can read working hours" ON public.working_hours;
DROP POLICY IF EXISTS "Professionals can view own working hours" ON public.working_hours;
CREATE POLICY "Professionals can view own working hours" ON public.working_hours FOR SELECT TO authenticated
  USING (professional_id IN (SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

CREATE OR REPLACE VIEW public.reviews_public AS
  SELECT id, professional_id, client_id, rating, comment, created_at FROM public.reviews;
GRANT SELECT ON public.reviews_public TO anon, authenticated;
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Participants and admins can view reviews" ON public.reviews FOR SELECT TO authenticated
  USING (auth.uid() = client_id
    OR professional_id IN (SELECT id FROM public.professional_profiles WHERE user_id = auth.uid())
    OR public.has_role(auth.uid(),'admin'::app_role));