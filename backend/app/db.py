"""Database connection and initial reference catalog for the AQUAVERSE local MVP."""

from collections.abc import Generator
from functools import lru_cache
import os
from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    pass


DEFAULT_DB_FILE = Path(__file__).resolve().parents[1] / "data" / "aquaverse.sqlite3"


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    url = os.getenv("AQUAVERSE_DATABASE_URL")
    if not url:
        DEFAULT_DB_FILE.parent.mkdir(parents=True, exist_ok=True)
        url = f"sqlite:///{DEFAULT_DB_FILE}"

    connect_args = {"check_same_thread": False} if url.startswith("sqlite:") else {}
    engine = create_engine(url, connect_args=connect_args)

    if url.startswith("sqlite:"):
        @event.listens_for(engine, "connect")
        def enable_foreign_keys(connection, _connection_record):
            cursor = connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


def get_db() -> Generator[Session, None, None]:
    session_factory = sessionmaker(bind=get_engine(), expire_on_commit=False)
    with session_factory() as session:
        yield session


def apply_schema_migrations(engine: Engine) -> None:
    """Apply small additive migrations after create_all, including legacy SQLite DBs."""
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE IF NOT EXISTS schema_migrations "
            "(version INTEGER PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)"
        ))
        applied = set(connection.execute(text("SELECT version FROM schema_migrations")).scalars())
        table_names = set(inspect(connection).get_table_names())
        if 1 not in applied:
            columns = {column["name"] for column in inspect(connection).get_columns("farming_units")} if "farming_units" in table_names else set()
            if "farming_units" in table_names and "water_environment" not in columns:
                connection.execute(text(
                    "ALTER TABLE farming_units ADD COLUMN water_environment "
                    "VARCHAR(32) NOT NULL DEFAULT 'unknown'"
                ))
            connection.execute(text("INSERT INTO schema_migrations(version) VALUES (1)"))
        if 2 not in applied:
            if "farming_units" in table_names:
                unit_columns = {column["name"] for column in inspect(connection).get_columns("farming_units")}
                if "is_archived" not in unit_columns:
                    connection.execute(text(
                        "ALTER TABLE farming_units ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT 0"
                    ))
            if "production_cycles" in table_names:
                cycle_columns = {column["name"] for column in inspect(connection).get_columns("production_cycles")}
                if "status" not in cycle_columns:
                    connection.execute(text(
                        "ALTER TABLE production_cycles ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active'"
                    ))
                if "version" not in cycle_columns:
                    connection.execute(text(
                        "ALTER TABLE production_cycles ADD COLUMN version INTEGER NOT NULL DEFAULT 1"
                    ))
            connection.execute(text("INSERT INTO schema_migrations(version) VALUES (2)"))


def init_database() -> None:
    # Import model declarations before create_all so SQLAlchemy sees the tables.
    from . import models  # Import Phase 1C models.
    from . import decision_models  # Import Phase 2A additive tables.
    from . import outcome_models  # Import Phase 2B outcome comparison tables.
    from . import connect_models  # Additive AquaConnect tables.
    from . import auth_models  # Additive auth and ownership tables; legacy rows remain unchanged.
    from . import sim_game_routes  # Additive saved simulation scenarios.
    from . import journal_corrections  # Audited journal edits.
    from .models import CultureSystem, Species
    from .species_registry import get_species_catalog

    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    apply_schema_migrations(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    with session_factory() as session:
        if session.get(Species, "monopterus_albus") is None:
            session.add(Species(
                id="monopterus_albus",
                scientific_name="Monopterus albus",
                common_name_vi="Lươn đồng",
                status="pilot",
            ))
        if session.get(CultureSystem, "mudfree_tank") is None:
            session.add(CultureSystem(
                id="mudfree_tank",
                name_vi="Bể nuôi không bùn",
                description="Cấu hình thí điểm: lươn đồng nuôi không bùn trong bể.",
            ))
        if session.get(CultureSystem, "record_only_generic") is None:
            session.add(CultureSystem(
                id="record_only_generic",
                name_vi="Hệ thống ghi nhận chung",
                description="Chỉ lưu hồ sơ cơ bản; chưa hàm ý tính phù hợp hoặc khuyến nghị kỹ thuật.",
            ))
        for profile in get_species_catalog().records:
            if profile.support_level != "catalog_only" or session.get(Species, profile.id) is not None:
                continue
            session.add(Species(
                id=profile.id,
                scientific_name=profile.scientific_name or "",
                common_name_vi=profile.common_name_vi,
                status="record_only",
            ))
        session.commit()
