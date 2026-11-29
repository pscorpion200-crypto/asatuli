# supabase/operations — ARCHIVE (do not run)

These 8 files are **historical copies** of SQL that was applied to production earlier. They are **not migrations** and are **not safe to re-run**:

* `consolidate_fleet_rls_policies.sql` is older than the later trips/fuel/maintenance policy migrations; re-running it would put back broader trips read/insert policies.
* `driver_portal_access_repair.sql` re-grants EXECUTE on `owner_approve_employee` to `authenticated` (production revoked it in `20261127185742`).
* Some scripts have not been independently verified as byte-for-byte copies of the SQL applied to production. Review the live definition before relying on any one of them.

Each file starts with a guard that raises an exception unless the session explicitly sets `asatuli.allow_archive_run = 'yes'`. The guard is defence in depth: with plain `psql` and **no** `ON_ERROR_STOP`, statements outside a transaction could still continue after the error — use `-v ON_ERROR_STOP=1`, and never run these against production.

## Production source-of-truth status

The live Supabase migration ledger is available, but the repository currently does **not** contain a verified production schema snapshot or a complete set of migration source files. The previously referenced `supabase/snapshots/production_schema_snapshot.sql` and `supabase/snapshots/production_schema_audit.md` are not present in `main`.

Do not treat this archive as a schema baseline, do not invent replacement migration files, and do not run archived scripts to reconstruct production. First take and verify a restorable database backup, then export the production schema and reconcile the migration source history in a disposable test environment.

## SECURITY DEFINER advisory review (2026-11-28)

The Supabase Security Advisor currently reports eight authenticated-callable `SECURITY DEFINER` functions. This is a review warning, not by itself proof that the functions are exploitable. The current production definitions were inspected read-only:

- `accept_member_invites()` requires an authenticated user and accepts invitations only for the email in that user's JWT.
- `employee_assigned_vehicle(uuid, uuid)` scopes its lookup to `auth.uid()`, a current company membership, that user's vehicle assignment, and the `driver` membership role.
- `has_module_permission(uuid, text, text)` returns owner access or an explicit manager/viewer permission for the requested module/action.
- `is_company_owner(uuid)` checks the caller's owner membership in the requested company.
- `my_companies()` returns only company IDs attached to `auth.uid()`.
- `owner_invite_member`, `owner_remove_member`, and `owner_set_member_permissions` enforce owner authorization; the permission setter also limits target roles and module names.

The application directly calls the invitation, owner-check, invite-member, remove-member, and set-permissions RPCs. The assignment and module-permission functions are also referenced by RLS policies. Do not blanket-revoke `EXECUTE`, or change these functions to `SECURITY INVOKER`, without tracing every policy and client call and running tenant-isolation tests. A targeted privilege reduction for an actually unused RPC such as `my_companies()` requires a separate usage review first.

The inspected definitions set `search_path` to `pg_catalog, public, pg_temp`. Keep this hardening in place for all privileged functions.

A separate Auth Advisor warning reports that leaked-password protection is disabled. Enable the leaked-password protection setting in Supabase Auth configuration as a dashboard release task, then verify the sign-in and password-reset flows. This setting was not changed during this code review.

## Frontend production release gate

The GitHub Pages deploy job requires repository variable `ASATULI_PRODUCTION_MIGRATIONS_READY=true`. The required production migrations were applied and verified on 2026-11-28: `20261128105009_driver_operational_submission_idempotency.sql` and `20261128105014_require_driver_role_for_assigned_vehicle_access.sql`. The production migration ledger records both versions; the `fuel` and `maintenance` nullable `submission_id` columns, partial unique indexes, and driver-only assignment helper were verified. Temporary driver RLS and duplicate-submission tests were rolled back; no test rows remain in production.

At this update, keep `ASATULI_PRODUCTION_MIGRATIONS_READY` unset/false. The isolated manager/driver sign-in, manager/viewer permission, and multi-company switching tests are still outstanding because no separate Supabase test branch or test credentials have been provisioned. The validate job and Netlify PR preview remain available while the production deploy job is skipped. Only after those end-to-end checks and explicit release approval may an authorized maintainer set the variable and run the workflow on `main`.
