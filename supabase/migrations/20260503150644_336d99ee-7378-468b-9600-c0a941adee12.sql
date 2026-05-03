
CREATE OR REPLACE FUNCTION public.enforce_audit_log_retention()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  archived_count INT := 0;
  purged_count INT := 0;
  caller UUID := auth.uid();
BEGIN
  -- Allow only: background/cron (no auth context) OR an authenticated admin.
  IF caller IS NOT NULL AND NOT public.has_role(caller, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized to run audit retention'
      USING ERRCODE = '42501';
  END IF;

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

REVOKE ALL ON FUNCTION public.enforce_audit_log_retention() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_audit_log_retention() FROM anon;
REVOKE ALL ON FUNCTION public.enforce_audit_log_retention() FROM authenticated;
