# Database, migrations, and backup

## Tables and integrity

Primary entities include `farms`, `farming_units`, `species`, `culture_systems`, and `production_cycles`. Cycle-owned records include feeding, water quality, growth, care, expense, decision scenario/choice/outcome, and harvest batches. Evidence documents reference harvest batches. SQLite foreign-key enforcement is enabled on each connection; history relations use `ON DELETE RESTRICT`.

Production cycles have `status` and optimistic-concurrency `version` fields. Units have `is_archived`. Archive keeps all IDs and dependent rows. A cycle with dependent records or a unit with cycles cannot be deleted through the API.

## Schema versioning

`schema_migrations` records applied additive migration versions. `init_database()` first creates missing tables, then `apply_schema_migrations()` adds legacy `water_environment` (v1), unit `is_archived`, and cycle `status`/`version` (v2) when missing. Existing rows receive safe defaults; migrations are idempotent and do not drop columns or tables. This is a small in-code SQLite migration mechanism, not Alembic; rollback migrations are not yet provided.

## Backup before upgrade

Stop AQUAVERSE first, then use SQLite's online backup facility (recommended for a live DB) or copy the stopped file:

```bash
mkdir -p "$HOME/Desktop/AQUAVERSE_DEMO/backups"
cp "$HOME/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3" \
  "$HOME/Desktop/AQUAVERSE_DEMO/backups/aquaverse_demo-$(date +%Y%m%d-%H%M%S).sqlite3"
```

To recover, stop the app, move the current DB aside, copy the selected backup to `aquaverse_demo.sqlite3`, then restart. Keep at least one backup outside the source folder.
