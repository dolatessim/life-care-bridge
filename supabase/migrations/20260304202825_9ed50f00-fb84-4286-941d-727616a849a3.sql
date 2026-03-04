
-- 1. Create safe public view for profiles (excludes phone)
CREATE VIEW public.profiles_public AS
SELECT id, user_id, full_name, avatar_url, created_at, updated_at
FROM public.profiles;

GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- 2. Restrict base profiles table (remove public access)
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;

CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 3. Restrict blocked_times to authenticated users only
DROP POLICY IF EXISTS "Anyone can read blocked times for availability" ON public.blocked_times;

CREATE POLICY "Authenticated can read blocked times"
ON public.blocked_times FOR SELECT TO authenticated
USING (true);

-- 4. Restrict working_hours to authenticated users only
DROP POLICY IF EXISTS "Anyone can read working hours" ON public.working_hours;

CREATE POLICY "Authenticated can read working hours"
ON public.working_hours FOR SELECT TO authenticated
USING (true);

-- 5. Remove overly permissive notifications INSERT policy
-- The notify_professional_on_booking function uses SECURITY DEFINER, bypassing RLS
DROP POLICY IF EXISTS "Service role can insert notifications" ON public.notifications;

-- 6. Add trigger for notify_professional_on_booking (was missing)
CREATE TRIGGER on_booking_created
AFTER INSERT ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_professional_on_booking();
