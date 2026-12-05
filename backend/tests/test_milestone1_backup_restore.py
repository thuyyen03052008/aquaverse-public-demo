"""Actual non-destructive disaster-recovery check for real local SQLite backups."""
from pathlib import Path
import sqlite3
import subprocess
import sys


SCRIPT = Path(__file__).resolve().parents[2] / 'tools' / 'verify_database_backup.py'


def _run(*args):
    return subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], capture_output=True, text=True)


def test_backup_restores_data_and_leaves_original_untouched(tmp_path):
    src = tmp_path / 'local.sqlite3'
    with sqlite3.connect(src) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.execute('CREATE TABLE farms(id INTEGER PRIMARY KEY, name TEXT NOT NULL)')
        db.execute('CREATE TABLE journal(id INTEGER PRIMARY KEY, farm_id INTEGER REFERENCES farms(id), note TEXT NOT NULL)')
        db.execute('INSERT INTO farms(id,name) VALUES(1,?)', ('Trại kiểm thử',))
        db.execute('INSERT INTO journal(farm_id,note) VALUES(1,?)', ('Bể A01 ăn 3 kg',))
    contents = src.read_bytes()
    report = tmp_path / 'qa' / 'data-safety.json'
    run = _run('--database', src, '--backup-dir', tmp_path/'backup', '--report', report)
    assert run.returncode == 0, run.stderr
    assert src.read_bytes() == contents
    assert report.is_file()
    import json
    result = json.loads(report.read_text(encoding='utf-8'))
    assert result['status'] == 'PASS'
    assert result['restore_drill'] == 'PASS'
    assert result['table_counts'] == {'farms': 1, 'journal': 1}
    assert result['source_modified'] is False
    with sqlite3.connect(result['backup']) as db:
        assert db.execute('SELECT note FROM journal').fetchone()[0] == 'Bể A01 ăn 3 kg'


def test_missing_database_fails_closed_without_creating_file(tmp_path):
    src = tmp_path / 'not-there.sqlite3'
    result = _run('--database', src, '--backup-dir', tmp_path/'backup')
    assert result.returncode != 0
    assert not src.exists()


def test_inconsistent_foreign_keys_block_verified_backup(tmp_path):
    src = tmp_path / 'bad.sqlite3'
    with sqlite3.connect(src) as db:
        db.execute('CREATE TABLE parent(id INTEGER PRIMARY KEY)')
        db.execute('CREATE TABLE child(parent_id INTEGER REFERENCES parent(id))')
        db.execute('INSERT INTO child VALUES(999)')
    result = _run('--database', src, '--backup-dir', tmp_path/'backup')
    assert result.returncode != 0
    assert 'foreign_key_check' in result.stderr
    assert not list((tmp_path/'backup').glob('*.sqlite3')) if (tmp_path/'backup').exists() else True
