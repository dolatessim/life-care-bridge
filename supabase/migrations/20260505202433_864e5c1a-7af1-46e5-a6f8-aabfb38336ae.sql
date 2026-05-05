-- Add type-safe constraint values used by reminders + index for cron query performance
CREATE INDEX IF NOT EXISTS idx_bookings_scheduled_paid
  ON public.bookings (scheduled_at)
  WHERE payment_status = 'paid' AND status <> 'cancelled';

-- Index for notifications dedupe lookup
CREATE INDEX IF NOT EXISTS idx_notifications_reminder_dedupe
  ON public.notifications (user_id, type)
  WHERE type = 'booking_reminder';

-- Ensure pg_cron + pg_net are enabled (idempotent)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;