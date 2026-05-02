CREATE OR REPLACE FUNCTION public.log_booking_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  prof_user_id UUID;
  service_name TEXT;
BEGIN
  SELECT user_id INTO prof_user_id FROM public.professional_profiles WHERE id = NEW.professional_id;
  SELECT name INTO service_name FROM public.services WHERE id = NEW.service_id;

  -- Status change
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value, metadata)
    VALUES (
      auth.uid(),
      'booking_' || NEW.status,
      NEW.client_id,
      'bookings',
      jsonb_build_object('status', OLD.status),
      jsonb_build_object('status', NEW.status),
      jsonb_build_object(
        'booking_id', NEW.id,
        'service_id', NEW.service_id,
        'service_name', service_name,
        'professional_id', NEW.professional_id,
        'professional_user_id', prof_user_id,
        'scheduled_at', NEW.scheduled_at,
        'total_amount', NEW.total_amount
      )
    );
  END IF;

  -- Reschedule
  IF OLD.scheduled_at IS DISTINCT FROM NEW.scheduled_at THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value, metadata)
    VALUES (
      auth.uid(),
      'booking_rescheduled',
      NEW.client_id,
      'bookings',
      jsonb_build_object('scheduled_at', OLD.scheduled_at),
      jsonb_build_object('scheduled_at', NEW.scheduled_at),
      jsonb_build_object(
        'booking_id', NEW.id,
        'service_id', NEW.service_id,
        'service_name', service_name,
        'professional_id', NEW.professional_id,
        'professional_user_id', prof_user_id
      )
    );
  END IF;

  -- Payment status change
  IF OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    INSERT INTO public.admin_audit_log (actor_id, action, target_user_id, target_table, old_value, new_value, metadata)
    VALUES (
      auth.uid(),
      'booking_payment_' || COALESCE(NEW.payment_status, 'unknown'),
      NEW.client_id,
      'bookings',
      jsonb_build_object('payment_status', OLD.payment_status),
      jsonb_build_object('payment_status', NEW.payment_status),
      jsonb_build_object(
        'booking_id', NEW.id,
        'service_id', NEW.service_id,
        'service_name', service_name,
        'professional_id', NEW.professional_id,
        'professional_user_id', prof_user_id,
        'total_amount', NEW.total_amount,
        'platform_fee', NEW.platform_fee
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_log_booking_status_change ON public.bookings;
CREATE TRIGGER trg_log_booking_status_change
AFTER UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.log_booking_status_change();