# supabase/operations — ARCHIVE (do not run)

These 8 files are **historical copies** of SQL that was applied to production earlier. They are **not migrations** and are **not safe to re-run**:

* `consolidate_fleet_rls_policies.sql` is older than the later trips/fuel/maintenance policy migrations; re-running it would put back broader trips read/insert policies.
* `driver_portal_access_repair.sql` re-grants EXECUTE on `owner_approve_employee` to `authenticated` (production revoked it in `20261127185742`).
* Some scripts have not been independently verified as byte-for-byte copies of the SQL applied to production. Review the live definition before relying on any one of them.

Each file starts with a guard that raises an exception unless the session explicitly sets `asatuli.allow_archive_run = 'yes'`. The guard is defence in depth: with plain `psql` and **no** `ON_ERROR_STOP`, statements outside a transaction could still continue after the error — use `-v ON_ERROR_STOP=1`, and never run these against production.

## Production source-of-truth status

The live Supabase migration ledger is available, but the repository currently does **not** contain a verified production schema snapshot or a complete set of migration source files. The previously referenced `supabase/snapshots/production_schema_snapshot.sql` and `supabase/snapshots/production_schema_audit.md` are not present in `main`.

Do not treat this archive as a schema baseline, do not invent replacement migration files, and do not run archived scripts to reconstruct production. First take and verify a restorable database backup, then export the production schema and reconcile the migration source history in a disposable test environment.
