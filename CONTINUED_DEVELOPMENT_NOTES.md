# AQUAVERSE — Farm Scalability & Journal Scheduling (working source)

Date: 2026-12-02

## Implemented

- Replaced fixed-height 3×3 farm drawing with scrollable 2D world, search, zoom, and automatic non-overlapping placement for more than nine ponds/tanks. Retains existing manually saved small-farm scene coordinates. A selected pond in a large farm scrolls into view automatically.
- Added a persisted daily feeding-schedule list, with authorized creation, listing and deletion per production cycle. Planned amounts are **not** written as real feeding records or included in consumed feed totals.
- Added local SQLite snapshot backup before database startup/migrations, retaining the ten latest automatic snapshots. The launcher refuses to continue if backup fails; it never deletes the original database.
- Preserved the existing redesigned landing, simulation, mentor, and aquatic passport modules.

## Tests executed

- Python `pytest`: **70 passed** (includes older regression tests, 20 tank API test, schedule validation/ownership tests and SQLite backup verification).
- Farm map geometry Node test: passed counts 0, 1, 5, 9, 10, 20, 50, 100, and 1,000; no tile overlaps for automatic large-farm placement.
- TypeScript/TSX syntax-only transpilation: **20 files, 0 syntax errors**.
- `bash -n` launcher check: passed.

## Not yet verified

- React production TypeScript type check and Vite build; npm dependencies are unavailable in this execution environment.
- Visual browser E2E tests and physical macOS execution of these new modifications.
- Repositioning custom coordinates for farms with >9 units (auto-layout instead). Legacy custom positions are retained for <=9 units.
- Reminders/notifications for future feeding times; only schedule display and storage are implemented.
- Automatic update of a live Mac directory: NOT POSSIBLE from this isolated execution environment. The connected GitHub repository is an older public-demo baseline and was intentionally not overwritten.

## Safe migration

Only a new additive table `cycle_feeding_schedules` is introduced via `Base.metadata.create_all` at startup. Existing farm, tank, cycle and journal tables remain unchanged. A SQLite backup is taken first by the macOS startup script.
