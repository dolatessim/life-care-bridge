-- Public profile views run with owner rights and expose only safe columns
ALTER VIEW public.profiles_public SET (security_invoker = false);
GRANT SELECT ON public.profiles_public TO anon, authenticated;
GRANT SELECT ON public.professional_profiles_public TO anon, authenticated;
DROP POLICY IF EXISTS "Public can read profile rows via view" ON public.profiles;
DROP POLICY IF EXISTS "Public can read professional profile rows via view" ON public.professional_profiles;

-- Availability views without private reasons
CREATE OR REPLACE VIEW public.blocked_times_public AS
  SELECT id, professional_id, start_time, end_time FROM public.blocked_times;
CREATE OR REPLACE VIEW public.working_hours_public AS
  SELECT id, professional_id, day_of_week, start_time, end_time, is_enabled FROM public.working_hours;
GRANT SELECT ON public.blocked_times_public TO authenticated;
GRANT SELECT ON public.working_hours_public TO anon, authenticated;
DROP POLICY IF EXISTS "Authenticated can read blocked times" ON public.blocked_times;
DROP POLICY IF EXISTS "Authenticated can read working hours" ON public.working_hours;
DROP POLICY IF EXISTS "Professionals can view own working hours" ON public.working_hours;
CREATE POLICY "Professionals can view own working hours" ON public.working_hours FOR SELECT TO authenticated
  USING (professional_id IN (SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- Reviews: scoped base-table access, public view for listings
CREATE OR REPLACE VIEW public.reviews_public AS
  SELECT id, professional_id, client_id, rating, comment, created_at FROM public.reviews;
GRANT SELECT ON public.reviews_public TO anon, authenticated;
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Participants and admins can view reviews" ON public.reviews FOR SELECT TO authenticated
  USING (auth.uid() = client_id
    OR professional_id IN (SELECT id FROM public.professional_profiles WHERE user_id = auth.uid())
    OR public.has_role(auth.uid(),'admin'::app_role));

CREATE OR REPLACE FUNCTION public.get_professional_avg_rating(prof_id uuid)
 RETURNS TABLE(avg_rating numeric, review_count bigint)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT COALESCE(ROUND(AVG(rating)::numeric, 1), 0), COUNT(*) FROM public.reviews WHERE professional_id = prof_id
$$;