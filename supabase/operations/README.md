# supabase/operations — archived SQL

These files are retained as historical operational scripts. They are **not deployment migrations** and should not be run against the live database.

The production database may have newer migrations and security policies than the versions represented here. Re-running an older script can restore outdated policies or grants and weaken access controls.

Each script begins with a guard that raises an exception unless the session explicitly sets:

```sql
SELECT set_config('asatuli.allow_archive_run', 'yes', false);
```

Only bypass the guard deliberately on a disposable test database after reviewing the complete script. When using `psql`, also pass `-v ON_ERROR_STOP=1`; without it, psql can continue with statements after a failed command outside a transaction.

For production changes, create a new numbered migration based on the current schema and review it separately. Do not edit or execute these archived scripts as a substitute.
