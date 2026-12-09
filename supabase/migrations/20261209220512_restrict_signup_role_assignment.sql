/*
# Only client or professional can be chosen at sign-up

1. Background
   - `handle_new_user()` copied the `role` value out of the new user's own sign-up
     metadata, which anyone can set when calling the public sign-up endpoint.
     Submitting `role: "admin"` therefore created an administrator account.

2. Security changes
   - The trigger now accepts only `professional`; every other value, including `admin`,
     falls back to `client`. Administrator rights can from now on only be granted by an
     existing administrator through the `user_roles` table, which is already protected.

3. Notes
   1. Existing accounts and roles are untouched.
   2. Normal sign-up as a client or a professional keeps working exactly as before.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  requested_role text;
  safe_role public.app_role;
BEGIN
  requested_role := NEW.raw_user_meta_data->>'role';

  -- Never trust user-supplied metadata for privilege: only these two are self-service.
  IF requested_role = 'professional' THEN
    safe_role := 'professional'::public.app_role;
  ELSE
    safe_role := 'client'::public.app_role;
  END IF;

  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, safe_role);

  IF safe_role = 'professional'::public.app_role THEN
    INSERT INTO public.professional_profiles (user_id, specialty, title)
    VALUES (NEW.id, '', '');
  END IF;

  RETURN NEW;
END;
$function$;
