# supabase/operations — ARCHIVE (do not run)

These 8 files are **historical copies** of SQL that was applied to production earlier (each has a same-named
entry in the production migration ledger). They are **not migrations** and are **not safe to re-run**:

* `consolidate_fleet_rls_policies.sql` is older than the later trips/fuel/maintenance policy migrations;
  re-running it would put back the broader trips read/insert policies.
* `driver_portal_access_repair.sql` re-grants EXECUTE on `owner_approve_employee` to `authenticated`
  (production revoked it in `20261127185742`).
* Several files differ from the text that was actually applied (see `supabase/snapshots/production_schema_audit.md` §3).

Each file now starts with a guard that raises an exception unless the session explicitly sets
`asatuli.allow_archive_run = 'yes'`. The guard is defence in depth: with plain `psql` and **no**
`ON_ERROR_STOP`, statements outside a transaction would still continue after the error — use
`-v ON_ERROR_STOP=1`, and never run these against production.

The source of truth for production is the migration ledger + `supabase/snapshots/production_schema_snapshot.sql`.
