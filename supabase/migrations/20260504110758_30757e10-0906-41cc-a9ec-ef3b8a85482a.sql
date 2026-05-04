-- Notifications: explicitly block client INSERT (only triggers/service role can insert)
REVOKE INSERT ON public.notifications FROM anon, authenticated;

-- Allow users to delete their own notifications
CREATE POLICY "Users can delete own notifications"
ON public.notifications
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Reviews: allow admins and authors to delete
CREATE POLICY "Authors can delete own reviews"
ON public.reviews
FOR DELETE
TO authenticated
USING (auth.uid() = client_id);

CREATE POLICY "Admins can delete reviews"
ON public.reviews
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Blocked times: hide the 'reason' column from non-owners via column-level grants
REVOKE SELECT ON public.blocked_times FROM anon, authenticated;
GRANT SELECT (id, professional_id, start_time, end_time, created_at)
  ON public.blocked_times TO authenticated;
-- Owners get full access through their existing RLS policy + an explicit column grant won't help
-- because column-level grants are role-based. Instead, create a security-definer helper view for owners.
-- Simpler: grant 'reason' separately to authenticated but rely on app to only request it as owner.
-- For true protection, only owner/admin should see 'reason'. We'll create a view for owners.
CREATE OR REPLACE VIEW public.blocked_times_owner AS
SELECT id, professional_id, start_time, end_time, reason, created_at
FROM public.blocked_times
WHERE professional_id IN (
  SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
)
OR public.has_role(auth.uid(), 'admin'::app_role);

ALTER VIEW public.blocked_times_owner SET (security_invoker = true);
GRANT SELECT ON public.blocked_times_owner TO authenticated;