-- Log professional verification toggles
CREATE OR REPLACE FUNCTION public.log_professional_verification_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(OLD.is_verified, false) IS DISTINCT FROM COALESCE(NEW.is_verified, false) THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value)
    VALUES (
      auth.uid(),
      CASE WHEN NEW.is_verified THEN 'professional_verified' ELSE 'professional_unverified' END,
      NEW.user_id,
      'professional_profiles',
      jsonb_build_object('is_verified', OLD.is_verified, 'professional_id', OLD.id),
      jsonb_build_object('is_verified', NEW.is_verified, 'professional_id', NEW.id, 'title', NEW.title)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_professional_verification_change
AFTER UPDATE ON public.professional_profiles
FOR EACH ROW
EXECUTE FUNCTION public.log_professional_verification_change();

-- Log service deletions
CREATE OR REPLACE FUNCTION public.log_service_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  owner_user_id UUID;
BEGIN
  SELECT user_id INTO owner_user_id
  FROM public.professional_profiles
  WHERE id = OLD.professional_id;

  INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value)
  VALUES (
    auth.uid(),
    'service_deleted',
    owner_user_id,
    'services',
    jsonb_build_object(
      'service_id', OLD.id,
      'name', OLD.name,
      'price', OLD.price,
      'category', OLD.category,
      'professional_id', OLD.professional_id
    )
  );
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_log_service_deletion
AFTER DELETE ON public.services
FOR EACH ROW
EXECUTE FUNCTION public.log_service_deletion();