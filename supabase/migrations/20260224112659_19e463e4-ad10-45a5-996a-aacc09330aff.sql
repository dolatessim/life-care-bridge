
-- Create blocked_times table for professionals to mark unavailable slots
CREATE TABLE public.blocked_times (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  professional_id UUID NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE NOT NULL,
  reason TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.blocked_times ENABLE ROW LEVEL SECURITY;

-- Professionals can view their own blocked times
CREATE POLICY "Professionals can view their own blocked times"
ON public.blocked_times FOR SELECT
USING (
  professional_id IN (
    SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
  )
);

-- Anyone can read blocked times (clients need this to check availability)
CREATE POLICY "Anyone can read blocked times for availability"
ON public.blocked_times FOR SELECT
USING (true);

-- Professionals can insert their own blocked times
CREATE POLICY "Professionals can insert their own blocked times"
ON public.blocked_times FOR INSERT
WITH CHECK (
  professional_id IN (
    SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
  )
);

-- Professionals can delete their own blocked times
CREATE POLICY "Professionals can delete their own blocked times"
ON public.blocked_times FOR DELETE
USING (
  professional_id IN (
    SELECT id FROM public.professional_profiles WHERE user_id = auth.uid()
  )
);

CREATE INDEX idx_blocked_times_professional ON public.blocked_times(professional_id);
CREATE INDEX idx_blocked_times_range ON public.blocked_times(start_time, end_time);
