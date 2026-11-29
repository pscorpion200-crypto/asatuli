-- =============================================================================
-- ARCHIVED SCRIPT -- DO NOT RUN. NOT A MIGRATION.
-- Historical operations SQL can revert later production security changes.
-- Keep for reference only; see supabase/operations/README.md.
-- =============================================================================
DO $asatuli_archive_guard$
BEGIN
  IF coalesce(current_setting('asatuli.allow_archive_run', true), '') <> 'yes' THEN
    RAISE EXCEPTION 'ARCHIVED SCRIPT supabase/operations/remove_duplicate_employee_audit_triggers.sql was NOT run. It may revert production security changes. See supabase/operations/README.md';
  END IF;
END
$asatuli_archive_guard$;

-- The generic log_fleet_change trigger already records INSERT/UPDATE/DELETE
-- for fuel, maintenance and trips. Remove the additional insert-only triggers
-- to prevent duplicate audit rows and duplicate constraint failures.
DROP TRIGGER IF EXISTS employee_fuel_audit ON public.fuel;
DROP TRIGGER IF EXISTS employee_maintenance_audit ON public.maintenance;
DROP TRIGGER IF EXISTS employee_trip_audit ON public.trips;

-- No remaining trigger uses this employee-only audit function.
DROP FUNCTION IF EXISTS public.log_employee_operational_entry();
