
-- Trigger to notify client AND send email when booking status changes
CREATE OR REPLACE FUNCTION public.notify_client_on_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  service_name TEXT;
  client_name TEXT;
  status_label TEXT;
  msg TEXT;
BEGIN
  -- Only fire on actual status changes
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  SELECT name INTO service_name FROM public.services WHERE id = NEW.service_id;
  SELECT full_name INTO client_name FROM public.profiles WHERE user_id = NEW.client_id;

  status_label := initcap(NEW.status);
  msg := 'Your booking for "' || COALESCE(service_name, 'a service') || '" has been ' || NEW.status || '.';

  -- Insert in-app notification for client
  INSERT INTO public.notifications (user_id, title, message, type, metadata)
  VALUES (
    NEW.client_id,
    'Booking ' || status_label,
    msg,
    'booking_status',
    jsonb_build_object('booking_id', NEW.id, 'new_status', NEW.status, 'old_status', OLD.status)
  );

  -- Call edge function for email via pg_net
  PERFORM net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-booking-status-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true)
    ),
    body := jsonb_build_object(
      'bookingId', NEW.id,
      'newStatus', NEW.status,
      'oldStatus', OLD.status
    )
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_booking_status_change
AFTER UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_client_on_status_change();
