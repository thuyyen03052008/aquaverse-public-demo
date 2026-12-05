#!/usr/bin/env python3
"""Non-destructive SQLite backup and restore drill for AQUAVERSE local farm data.

Never edits the source database, runs application migrations, or touches live tables.
Designed to make the milestone-1 data safety gate reproducible on the owner's Mac.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory


def sqlite_connection(path: Path, *, readonly: bool) -> sqlite3.Connection:
    if readonly:
        return sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)
    return sqlite3.connect(str(path))


def inspect_database(db: sqlite3.Connection) -> dict:
    integrity = [str(row[0]) for row in db.execute('PRAGMA integrity_check').fetchall()]
    if integrity != ['ok']:
        raise ValueError('SQLite integrity_check failed: ' + repr(integrity[:5]))
    # A dataset with dangling foreign keys cannot be signed off as pilot-ready.
    fk_errors = db.execute('PRAGMA foreign_key_check').fetchall()
    if fk_errors:
        raise ValueError('SQLite foreign_key_check failed: ' + repr(fk_errors[:5]))
    tables = [str(row[0]) for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )]
    counts = {}
    for table in tables:
        quoted = '"' + table.replace('"', '""') + '"'
        counts[table] = int(db.execute('SELECT COUNT(*) FROM ' + quoted).fetchone()[0])
    return {'integrity': 'ok', 'foreign_keys': 'ok', 'table_counts': counts}


def verify_backup(source: Path, backup_dir: Path) -> dict:
    if not source.is_file():
        raise FileNotFoundError(f'Database not found: {source}')
    if source.stat().st_size == 0:
        raise ValueError('Source database is empty')
    if backup_dir.resolve() == source.resolve():
        raise ValueError('Backup folder cannot be the database file')
    # Check input without opening it in write mode.
    with sqlite_connection(source, readonly=True) as original:
        before = inspect_database(original)
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S_%f')
        dest = backup_dir / f'aquaverse_verified_{stamp}.sqlite3'
        if dest.exists():
            raise FileExistsError(f'Backup target already exists: {dest}')
        try:
            with sqlite_connection(dest, readonly=False) as output:
                original.backup(output)
            with sqlite_connection(dest, readonly=True) as saved:
                after = inspect_database(saved)
            if after != before:
                raise ValueError('Backup table counts differ from source snapshot')
            # Restore *only* into an isolated temporary location; never modify the source.
            with TemporaryDirectory(prefix='aquaverse_restore_') as temporary:
                restored_path = Path(temporary) / 'restored.sqlite3'
                with sqlite_connection(dest, readonly=True) as saved:
                    with sqlite_connection(restored_path, readonly=False) as restored:
                        saved.backup(restored)
                with sqlite_connection(restored_path, readonly=True) as restored:
                    recovered = inspect_database(restored)
                if recovered != after:
                    raise ValueError('Temporary restore verification failed')
        except Exception:
            dest.unlink(missing_ok=True)
            raise
    return {
        'status': 'PASS',
        'source': str(source.resolve()),
        'backup': str(dest.resolve()),
        'backup_bytes': dest.stat().st_size,
        'tables_checked': len(before['table_counts']),
        'table_counts': before['table_counts'],
        'integrity_check': 'PASS',
        'foreign_key_check': 'PASS',
        'restore_drill': 'PASS',
        'source_modified': False,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Create a verified, recoverable SQLite farm-data backup')
    parser.add_argument('--database', required=True, type=Path)
    parser.add_argument('--backup-dir', required=True, type=Path)
    parser.add_argument('--report', type=Path, help='Optional JSON report location')
    args = parser.parse_args(argv)
    try:
        report = verify_backup(args.database, args.backup_dir)
        if args.report:
            args.report.parent.mkdir(parents=True, exist_ok=True)
            args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    except (OSError, sqlite3.Error, ValueError) as error:
        print(f'FAIL: {error}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
