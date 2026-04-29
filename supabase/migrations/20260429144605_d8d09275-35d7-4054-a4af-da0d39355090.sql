-- ============================================================
-- 1) SERVICES: log create + update
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_service_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  owner_user_id UUID;
  changed JSONB := '{}'::jsonb;
BEGIN
  SELECT user_id INTO owner_user_id
  FROM public.professional_profiles
  WHERE id = COALESCE(NEW.professional_id, OLD.professional_id);

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, new_value, metadata)
    VALUES (
      auth.uid(),
      'service_created',
      owner_user_id,
      'services',
      jsonb_build_object(
        'service_id', NEW.id,
        'name', NEW.name,
        'price', NEW.price,
        'category', NEW.category,
        'duration_minutes', NEW.duration_minutes,
        'is_active', NEW.is_active
      ),
      jsonb_build_object('professional_id', NEW.professional_id)
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Only build a change record if something meaningful changed
    IF OLD.name IS DISTINCT FROM NEW.name THEN
      changed := changed || jsonb_build_object('name', jsonb_build_object('old', OLD.name, 'new', NEW.name));
    END IF;
    IF OLD.price IS DISTINCT FROM NEW.price THEN
      changed := changed || jsonb_build_object('price', jsonb_build_object('old', OLD.price, 'new', NEW.price));
    END IF;
    IF OLD.description IS DISTINCT FROM NEW.description THEN
      changed := changed || jsonb_build_object('description', jsonb_build_object('old', OLD.description, 'new', NEW.description));
    END IF;
    IF OLD.category IS DISTINCT FROM NEW.category THEN
      changed := changed || jsonb_build_object('category', jsonb_build_object('old', OLD.category, 'new', NEW.category));
    END IF;
    IF OLD.duration_minutes IS DISTINCT FROM NEW.duration_minutes THEN
      changed := changed || jsonb_build_object('duration_minutes', jsonb_build_object('old', OLD.duration_minutes, 'new', NEW.duration_minutes));
    END IF;
    IF OLD.is_active IS DISTINCT FROM NEW.is_active THEN
      changed := changed || jsonb_build_object('is_active', jsonb_build_object('old', OLD.is_active, 'new', NEW.is_active));
    END IF;

    IF changed <> '{}'::jsonb THEN
      INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value, metadata)
      VALUES (
        auth.uid(),
        'service_updated',
        owner_user_id,
        'services',
        jsonb_build_object('name', OLD.name, 'price', OLD.price),
        jsonb_build_object('name', NEW.name, 'price', NEW.price, 'changes', changed),
        jsonb_build_object('service_id', NEW.id, 'professional_id', NEW.professional_id)
      );
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_log_service_change ON public.services;
CREATE TRIGGER trg_log_service_change
AFTER INSERT OR UPDATE ON public.services
FOR EACH ROW
EXECUTE FUNCTION public.log_service_change();

-- ============================================================
-- 2) PROFESSIONAL PROFILES: log non-verification updates
--    (verification toggles already handled by existing trigger)
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_professional_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  changed JSONB := '{}'::jsonb;
  is_security_sensitive BOOLEAN := false;
BEGIN
  IF OLD.title IS DISTINCT FROM NEW.title THEN
    changed := changed || jsonb_build_object('title', jsonb_build_object('old', OLD.title, 'new', NEW.title));
  END IF;
  IF OLD.specialty IS DISTINCT FROM NEW.specialty THEN
    changed := changed || jsonb_build_object('specialty', jsonb_build_object('old', OLD.specialty, 'new', NEW.specialty));
  END IF;
  IF OLD.bio IS DISTINCT FROM NEW.bio THEN
    changed := changed || jsonb_build_object('bio', jsonb_build_object('old', OLD.bio, 'new', NEW.bio));
  END IF;
  IF OLD.location IS DISTINCT FROM NEW.location THEN
    changed := changed || jsonb_build_object('location', jsonb_build_object('old', OLD.location, 'new', NEW.location));
  END IF;
  IF OLD.experience_years IS DISTINCT FROM NEW.experience_years THEN
    changed := changed || jsonb_build_object('experience_years', jsonb_build_object('old', OLD.experience_years, 'new', NEW.experience_years));
  END IF;
  IF OLD.stripe_account_id IS DISTINCT FROM NEW.stripe_account_id THEN
    changed := changed || jsonb_build_object('stripe_account_id', jsonb_build_object('old', OLD.stripe_account_id, 'new', NEW.stripe_account_id));
    is_security_sensitive := true;
  END IF;
  IF OLD.stripe_onboarding_complete IS DISTINCT FROM NEW.stripe_onboarding_complete THEN
    changed := changed || jsonb_build_object('stripe_onboarding_complete', jsonb_build_object('old', OLD.stripe_onboarding_complete, 'new', NEW.stripe_onboarding_complete));
    is_security_sensitive := true;
  END IF;

  IF changed <> '{}'::jsonb THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value, metadata)
    VALUES (
      auth.uid(),
      CASE WHEN is_security_sensitive THEN 'professional_stripe_changed' ELSE 'professional_profile_updated' END,
      NEW.user_id,
      'professional_profiles',
      jsonb_build_object('professional_id', OLD.id),
      jsonb_build_object('changes', changed),
      jsonb_build_object('professional_id', NEW.id, 'security_sensitive', is_security_sensitive)
    );
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_log_professional_profile_update ON public.professional_profiles;
CREATE TRIGGER trg_log_professional_profile_update
AFTER UPDATE ON public.professional_profiles
FOR EACH ROW
EXECUTE FUNCTION public.log_professional_profile_update();

-- ============================================================
-- 3) Indexes for audit log query performance
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at
  ON public.admin_audit_log (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_action
  ON public.admin_audit_log (action);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_actor_id
  ON public.admin_audit_log (actor_id);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target_user_id
  ON public.admin_audit_log (target_user_id);