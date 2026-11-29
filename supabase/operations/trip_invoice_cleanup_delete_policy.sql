-- =============================================================================
-- ARCHIVED SCRIPT -- DO NOT RUN. NOT A MIGRATION.
-- Historical operations SQL can revert later production security changes.
-- Keep for reference only; see supabase/operations/README.md.
-- =============================================================================
DO $asatuli_archive_guard$
BEGIN
  IF coalesce(current_setting('asatuli.allow_archive_run', true), '') <> 'yes' THEN
    RAISE EXCEPTION 'ARCHIVED SCRIPT supabase/operations/trip_invoice_cleanup_delete_policy.sql was NOT run. It may revert production security changes. See supabase/operations/README.md';
  END IF;
END
$asatuli_archive_guard$;

-- Allow authenticated members to clean up only their own trip invoice uploads.
-- Folder format: <company_id>/<auth.uid()>/<trip_id>/<filename>

DROP POLICY IF EXISTS trip_invoice_delete_self ON storage.objects;

CREATE POLICY trip_invoice_delete_self
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'trip-invoices'
  AND (storage.foldername(name))[1] IN (
    SELECT members.company_id::text
    FROM public.members
    WHERE members.user_id = (SELECT auth.uid())
      AND members.role = ANY (ARRAY['owner', 'manager', 'viewer']::text[])
  )
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);
