/*
# Limit which profile columns users can write, and move verification to admin-only functions

1. Background
   - `profiles` and `professional_profiles` granted UPDATE on EVERY column to signed-in
     users. The row level policies only check row ownership, so a professional could set
     their own `is_verified` badge, their Stripe payout account and the onboarding flag,
     and any user could erase their own `gdpr_consent_at` consent record.

2. Security changes
   - Replace the table-wide UPDATE grants with column lists covering exactly the fields
     the application edits.
   - Add `admin_set_professional_verified()` and `admin_set_license_verified()`, which run
     with elevated rights but refuse to do anything unless the caller is an administrator.
     EXECUTE is revoked from PUBLIC and `anon`.

3. Notes
   1. Editing a profile or a professional profile from the app is unchanged.
   2. Verification badges are now only settable through the two admin functions.
   3. Stripe payout fields remain writable by the server-side functions only
      (service_role bypasses these grants).
*/

-- profiles: only the fields the profile screen and avatar upload actually write
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, avatar_url, phone, nif, marketing_consent, updated_at)
  ON public.profiles TO authenticated;

-- professional_profiles: only the fields the professional dashboard actually writes
REVOKE UPDATE ON public.professional_profiles FROM anon, authenticated;
GRANT UPDATE (title, bio, specialty, location, experience_years, district,
              license_body, license_number, insurers, updated_at)
  ON public.professional_profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_professional_verified(prof_id uuid, verified boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.professional_profiles
     SET is_verified = verified,
         updated_at = now()
   WHERE id = prof_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_license_verified(prof_id uuid, verified boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.professional_profiles
     SET license_verified = verified,
         updated_at = now()
   WHERE id = prof_id;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_set_professional_verified(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_license_verified(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_professional_verified(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_license_verified(uuid, boolean) TO authenticated;
