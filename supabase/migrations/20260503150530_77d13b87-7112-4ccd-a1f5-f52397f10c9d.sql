
-- Enable pg_cron for scheduling
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Archive table mirrors admin_audit_log
CREATE TABLE IF NOT EXISTS public.admin_audit_log_archive (
  id UUID PRIMARY KEY,
  actor_id UUID,
  action TEXT NOT NULL,
  target_user_id UUID,
  target_table TEXT,
  old_value JSONB,
  new_value JSONB,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_archive_created_at ON public.admin_audit_log_archive (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_archive_action ON public.admin_audit_log_archive (action);
CREATE INDEX IF NOT EXISTS idx_audit_archive_actor ON public.admin_audit_log_archive (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_archive_target ON public.admin_audit_log_archive (target_user_id);

ALTER TABLE public.admin_audit_log_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view audit archive" ON public.admin_audit_log_archive;
CREATE POLICY "Admins can view audit archive"
ON public.admin_audit_log_archive
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Retention function: archive >12 months, purge archive >24 months
CREATE OR REPLACE FUNCTION public.enforce_audit_log_retention()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  archived_count INT := 0;
  purged_count INT := 0;
BEGIN
  WITH moved AS (
    DELETE FROM public.admin_audit_log
    WHERE created_at < now() - INTERVAL '12 months'
    RETURNING *
  ), inserted AS (
    INSERT INTO public.admin_audit_log_archive
      (id, actor_id, action, target_user_id, target_table, old_value, new_value, metadata, created_at)
    SELECT id, actor_id, action, target_user_id, target_table, old_value, new_value, metadata, created_at
    FROM moved
    ON CONFLICT (id) DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO archived_count FROM inserted;

  WITH purged AS (
    DELETE FROM public.admin_audit_log_archive
    WHERE created_at < now() - INTERVAL '24 months'
    RETURNING 1
  )
  SELECT COUNT(*) INTO purged_count FROM purged;

  RETURN jsonb_build_object(
    'archived', archived_count,
    'purged', purged_count,
    'ran_at', now()
  );
END;
$$;

-- Restrict execution
REVOKE ALL ON FUNCTION public.enforce_audit_log_retention() FROM PUBLIC, anon, authenticated;

-- Schedule daily at 03:15 UTC
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'enforce-audit-log-retention') THEN
    PERFORM cron.unschedule('enforce-audit-log-retention');
  END IF;
  PERFORM cron.schedule(
    'enforce-audit-log-retention',
    '15 3 * * *',
    $cron$ SELECT public.enforce_audit_log_retention(); $cron$
  );
END;
$$;
