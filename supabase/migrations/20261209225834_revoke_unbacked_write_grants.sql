/*
# Remove write privileges that no policy backs

1. Plain-English explanation
Several tables handed out insert, update or delete permission to signed-in visitors (and in
some cases to anonymous visitors) even though no rule allows those writes. The writes are
already refused today, but leaving the permission in place means any future rule change
could silently open them. The most sensitive case is the admin activity log, which records
moderation actions and must never be editable from a browser.

2. Security changes
- `admin_audit_log`, `admin_audit_log_archive`: revoke INSERT, UPDATE, DELETE, TRUNCATE
  from `anon` and `authenticated` (admins keep read access through the existing policy;
  rows are written by SECURITY DEFINER triggers and service-role code).
- `bookings`: revoke DELETE and TRUNCATE from `anon` and `authenticated` (no delete policy
  exists; cancellation is a status change, not a delete).
- `favorites`: revoke UPDATE; `gdpr_requests`: revoke DELETE and UPDATE.
- `notifications`, `services`, `user_roles`, `working_hours`, `blocked_times`: revoke
  TRUNCATE, and revoke INSERT/UPDATE/DELETE from `anon` only (anonymous visitors have no
  write rules on any of them).

3. Notes
- Every privilege removed here has no policy permitting it, so no working feature changes.
  Client, professional and admin writes continue to run through the policies and grants that
  back them.
*/

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.admin_audit_log FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.admin_audit_log_archive FROM anon, authenticated;

REVOKE DELETE, TRUNCATE ON public.bookings FROM anon, authenticated;

REVOKE UPDATE ON public.favorites FROM anon, authenticated;
REVOKE DELETE, UPDATE ON public.gdpr_requests FROM anon, authenticated;

REVOKE TRUNCATE ON public.notifications FROM anon, authenticated;
REVOKE TRUNCATE ON public.services FROM anon, authenticated;
REVOKE TRUNCATE ON public.user_roles FROM anon, authenticated;
REVOKE TRUNCATE ON public.working_hours FROM anon, authenticated;
REVOKE TRUNCATE ON public.blocked_times FROM anon, authenticated;
REVOKE TRUNCATE ON public.reviews FROM anon, authenticated;
REVOKE TRUNCATE ON public.favorites FROM anon, authenticated;
REVOKE TRUNCATE ON public.gdpr_requests FROM anon, authenticated;
REVOKE TRUNCATE ON public.professional_profiles FROM anon, authenticated;
REVOKE TRUNCATE ON public.profiles FROM anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.notifications FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.services FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.working_hours FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.blocked_times FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.reviews FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.favorites FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.gdpr_requests FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.professional_profiles FROM anon;