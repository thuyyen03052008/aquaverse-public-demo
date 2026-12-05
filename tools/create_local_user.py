#!/usr/bin/env python3
"""Provision one private AQUAVERSE account without storing plaintext passwords.

Run with PYTHONPATH=backend python tools/create_local_user.py --database /path/to/private.sqlite3
Backups of existing SQLite files are taken and restore-verified BEFORE migrations.
This is a local admin operation, NOT an internet signup service.
"""
from __future__ import annotations
import argparse
from getpass import getpass
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--database', type=Path, required=True, help='Absolute path to a PRIVATE SQLite database')
    parser.add_argument('--email', required=True)
    parser.add_argument('--display-name', required=True)
    args = parser.parse_args()
    dbfile = args.database.expanduser()
    if not dbfile.is_absolute() or dbfile.is_symlink() or dbfile.parent.is_symlink():
        raise SystemExit('Use an absolute private database path without symlinks.')
    if str(dbfile.resolve()).startswith(str(ROOT.resolve())):
        raise SystemExit('Store a private database OUTSIDE the source release.')
    if dbfile.suffix not in ('.sqlite3', '.db'):
        raise SystemExit('Expected a .sqlite3 or .db destination.')
    dbfile.parent.mkdir(parents=True, exist_ok=True)
    if dbfile.exists():
        from verify_database_backup import verify_backup
        backup = verify_backup(dbfile, dbfile.parent / 'backups')
        print('Existing SQLite backed up and temporary restore verified:', backup['backup'])
    password = getpass('Mật khẩu (tối thiểu 12 ký tự): ')
    confirmation = getpass('Xác nhận mật khẩu: ')
    if password != confirmation or not 12 <= len(password) <= 128:
        raise SystemExit('Password confirmation failed or length outside 12–128 characters.')
    # This process always provisions a private account, never an anonymous demo.
    os.environ['AQUAVERSE_DATABASE_URL'] = 'sqlite:///' + str(dbfile)
    os.environ['AQUAVERSE_PUBLIC_DEMO'] = '0'
    from app.db import get_engine, init_database
    from app.auth import hasher, RegisterData
    from app.auth_models import User
    from sqlalchemy import select
    from sqlalchemy.orm import Session
    from pydantic import ValidationError
    try:
        data = RegisterData(email=args.email, password=password, display_name=args.display_name)
    except ValidationError as exc:
        raise SystemExit(f'Invalid account metadata: {exc}') from exc
    init_database()
    with Session(get_engine()) as db:
        if db.scalar(select(User.id).where(User.email == data.email)) is not None:
            raise SystemExit('Account already exists; did not change it.')
        db.add(User(email=data.email, password_hash=hasher.hash(data.password), display_name=data.display_name))
        db.commit()
    print('Created one account. Credentials were not written to a file.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
