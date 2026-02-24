
-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'booking',
  is_read BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT
USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE
USING (auth.uid() = user_id);

-- Allow inserts from service role (trigger/edge function)
CREATE POLICY "Service role can insert notifications"
ON public.notifications FOR INSERT
WITH CHECK (true);

-- Create function to notify professional on new booking
CREATE OR REPLACE FUNCTION public.notify_professional_on_booking()
RETURNS TRIGGER AS $$
DECLARE
  service_name TEXT;
  prof_user_id UUID;
  client_name TEXT;
  scheduled_text TEXT;
BEGIN
  -- Get service name
  SELECT name INTO service_name FROM public.services WHERE id = NEW.service_id;
  
  -- Get professional's user_id
  SELECT user_id INTO prof_user_id FROM public.professional_profiles WHERE id = NEW.professional_id;
  
  -- Get client name
  SELECT full_name INTO client_name FROM public.profiles WHERE user_id = NEW.client_id;
  
  -- Format scheduled time
  IF NEW.scheduled_at IS NOT NULL THEN
    scheduled_text := to_char(NEW.scheduled_at AT TIME ZONE 'UTC', 'Mon DD, YYYY at HH12:MI AM');
  ELSE
    scheduled_text := 'TBD';
  END IF;

  -- Insert notification
  INSERT INTO public.notifications (user_id, title, message, type, metadata)
  VALUES (
    prof_user_id,
    'New Booking',
    COALESCE(client_name, 'A client') || ' booked "' || COALESCE(service_name, 'a service') || '" for ' || scheduled_text,
    'booking',
    jsonb_build_object('booking_id', NEW.id, 'service_id', NEW.service_id, 'scheduled_at', NEW.scheduled_at)
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger
CREATE TRIGGER on_new_booking_notify
AFTER INSERT ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_professional_on_booking();
