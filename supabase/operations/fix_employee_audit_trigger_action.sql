-- =============================================================================
-- ARCHIVED SCRIPT -- DO NOT RUN. NOT A MIGRATION.
-- This file is a historical copy kept for reference. Production already contains
-- a LATER state of these objects (see supabase/snapshots/). Re-running it can
-- REVERT security fixes (e.g. trips read/insert policies, EXECUTE grants).
-- Run only deliberately, on a disposable database:
--   SELECT set_config('asatuli.allow_archive_run', 'yes', false);
-- and use psql -v ON_ERROR_STOP=1.
-- =============================================================================
DO $asatuli_archive_guard$
BEGIN
  IF coalesce(current_setting('asatuli.allow_archive_run', true), '') <> 'yes' THEN
    RAISE EXCEPTION 'ARCHIVED SCRIPT supabase/operations/fix_employee_audit_trigger_action.sql was NOT run: it can revert production security fixes. See supabase/operations/README.md';
  END IF;
END
$asatuli_archive_guard$;

-- The audit action check constraint accepts only INSERT/UPDATE/DELETE.
-- The employee audit trigger must use the canonical INSERT action value.
CREATE OR REPLACE FUNCTION public.log_employee_operational_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  INSERT INTO public.fleet_audit_log(
    company_id, actor_user_id, table_name, action, record_id, new_data
  )
  VALUES (
    NEW.company_id, auth.uid(), TG_TABLE_NAME, 'INSERT', NEW.id::text, to_jsonb(NEW)
  );
  RETURN NEW;
END;
$function$;

-- This trigger function is invoked by its installed triggers only.
REVOKE EXECUTE ON FUNCTION public.log_employee_operational_entry() FROM PUBLIC, anon, authenticated;
