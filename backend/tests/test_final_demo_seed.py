"""Safety and idempotency of optional synthetic showcase; never touches user's DB."""
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker
import pytest

from app.db import get_engine
from app.models import Farm, ProductionCycle, WaterQualityRecord
from app.auth_models import FarmOwnership
from seed_final_showcase import EXAMPLES, seed
from seed_local_demo import main as seed_base


def setup_fake_mac_home(monkeypatch, tmp_path):
    monkeypatch.setenv('HOME',str(tmp_path))
    root=tmp_path/'Desktop'/'AQUAVERSE_DEMO';root.mkdir(parents=True)
    dbfile=root/'aquaverse_demo.sqlite3'
    monkeypatch.setenv('AQUAVERSE_DATABASE_URL','sqlite:///'+str(dbfile))
    monkeypatch.setenv('AQUAVERSE_DEMO_AUTOLOGIN','1')
    monkeypatch.setenv('AQUAVERSE_PUBLIC_DEMO','0')
    get_engine.cache_clear()
    return dbfile


def test_showcase_is_rejected_when_database_not_started(monkeypatch,tmp_path):
    setup_fake_mac_home(monkeypatch,tmp_path)
    with pytest.raises(SystemExit,match='TỪ CHỐI'):
        seed()
    get_engine.cache_clear()


def test_showcase_three_groups_and_repeat_is_idempotent(monkeypatch,tmp_path):
    dbfile=setup_fake_mac_home(monkeypatch,tmp_path)
    seed_base()
    ids=seed()
    assert len(ids)==3 and dbfile.is_file()
    assert seed()==ids
    with sessionmaker(bind=get_engine())() as db:
        for i,case in zip(ids,EXAMPLES):
            farm=db.get(Farm,i)
            assert farm is not None and farm.name.startswith('[GIẢ LẬP]')
            assert db.get(FarmOwnership,i) is not None
            cycle=db.scalar(select(ProductionCycle).join(ProductionCycle.unit).where(ProductionCycle.unit.has(farm_id=i)))
            assert cycle.species_id == case[6]
            assert len(db.scalars(select(WaterQualityRecord).where(WaterQualityRecord.cycle_id==cycle.id)).all())==7
    get_engine.cache_clear()


def test_showcase_refuses_nonlocal_database(monkeypatch,tmp_path):
    setup_fake_mac_home(monkeypatch,tmp_path)
    monkeypatch.setenv('AQUAVERSE_DATABASE_URL','sqlite:////tmp/unrelated-data.sqlite3')
    with pytest.raises(SystemExit,match='TỪ CHỐI'):
        seed()
    get_engine.cache_clear()
