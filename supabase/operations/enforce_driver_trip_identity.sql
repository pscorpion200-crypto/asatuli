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
    RAISE EXCEPTION 'ARCHIVED SCRIPT supabase/operations/enforce_driver_trip_identity.sql was NOT run: it can revert production security fixes. See supabase/operations/README.md';
  END IF;
END
$asatuli_archive_guard$;

-- A driver assigned to a vehicle may only submit trips under their own
-- linked drivers.id. Owners/managers retain their existing module permissions.
DROP POLICY IF EXISTS module_insert ON public.trips;
CREATE POLICY module_insert ON public.trips
FOR INSERT TO authenticated
WITH CHECK (
  (
    employee_assigned_vehicle(company_id, vehicle_id)
    AND EXISTS (
      SELECT 1
      FROM public.drivers d
      WHERE d.company_id = trips.company_id
        AND d.user_id = (SELECT auth.uid())
        AND d.id = trips.driver_id
    )
  )
  OR is_company_owner(company_id)
  OR EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.company_id = trips.company_id
      AND m.user_id = (SELECT auth.uid())
      AND m.role = 'manager'
      AND has_module_permission(trips.company_id, 'trips', 'add')
  )
);
