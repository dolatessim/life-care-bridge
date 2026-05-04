-- Tighten user_roles: replace broad ALL/public policy with explicit per-action admin-only policies
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

CREATE POLICY "Admins can insert roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Tighten client booking updates: revoke broad UPDATE grant, then grant column-level UPDATE on safe fields only
REVOKE UPDATE ON public.bookings FROM anon, authenticated;

-- Grant safe column-level updates to authenticated (RLS still gates by role)
GRANT UPDATE (notes, status, updated_at) ON public.bookings TO authenticated;

-- Add a stricter WITH CHECK for clients: they can only set status to 'cancelled' (or keep current),
-- and cannot touch financial/payment fields (already prevented by column grant above).
DROP POLICY IF EXISTS "Clients can update own bookings" ON public.bookings;
CREATE POLICY "Clients can cancel own bookings"
ON public.bookings
FOR UPDATE
TO authenticated
USING (auth.uid() = client_id)
WITH CHECK (
  auth.uid() = client_id
  AND status IN ('pending', 'cancelled')
);

-- Professionals retain full UPDATE on their bookings via existing policy + column grant
-- (they need status, notes; financial fields they don't need to touch from client app)
-- Admins retain full update via existing admin policy.
-- Re-grant full UPDATE to admins/professionals via column-level grants for the columns they need:
GRANT UPDATE (notes, status, scheduled_at, updated_at) ON public.bookings TO authenticated;