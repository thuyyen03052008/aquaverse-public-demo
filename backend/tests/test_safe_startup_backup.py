"""The launcher must preserve original SQLite records before any migration."""
from pathlib import Path
import sqlite3
import subprocess
import sys


def test_backup_script_preserves_original_and_is_readable(tmp_path):
    launcher = Path(__file__).resolve().parents[2] / 'START_AQUAVERSE.command'
    contents = launcher.read_text(encoding='utf-8')
    code = contents.split("<<'PY_BACKUP'\n", 1)[1].split('\nPY_BACKUP', 1)[0]
    original = tmp_path/'aquaverse_demo.sqlite3'
    with sqlite3.connect(original) as conn:
        conn.execute('CREATE TABLE proof (id INTEGER PRIMARY KEY, value TEXT NOT NULL)')
        conn.execute('INSERT INTO proof (value) VALUES (?)', ('data-do-not-delete',))
    dest = tmp_path/'backups'
    ran = subprocess.run([sys.executable,'-c',code,str(original),str(dest)],capture_output=True,text=True)
    assert ran.returncode == 0, ran.stderr or ran.stdout
    files = list(dest.glob('aquaverse_*.sqlite3'))
    assert len(files) == 1
    for db_file in (original,files[0]):
        with sqlite3.connect(db_file) as conn:
            assert conn.execute('SELECT value FROM proof').fetchone()[0]=='data-do-not-delete'
