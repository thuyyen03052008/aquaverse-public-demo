import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text

from app.db import apply_schema_migrations, get_engine
from app.main import app


@pytest.fixture
def public_demo_client(tmp_path, monkeypatch):
    monkeypatch.setenv("AQUAVERSE_DATABASE_URL", f"sqlite:///{tmp_path / 'aquaverse-test.sqlite3'}")
    monkeypatch.setenv("AQUAVERSE_PUBLIC_DEMO", "1")
    monkeypatch.setenv("AQUAVERSE_DEMO_AUTOLOGIN", "0")
    monkeypatch.setenv("AQUAVERSE_SECURE_COOKIES", "1")
    monkeypatch.setenv("AQUAVERSE_PUBLIC_ORIGIN", "http://testserver")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_engine.cache_clear()
    with TestClient(app, base_url="https://testserver") as client:
        session = client.post("/api/auth/demo-session", headers={"origin": "http://testserver"})
        assert session.status_code == 200
        client.headers.update({"X-AQUAVERSE-CSRF": session.json()["csrf_token"]})
        yield client
    get_engine.cache_clear()


def create_farm_and_generic_unit(client):
    farm_response = client.post("/api/farms", json={"name": "Demo farm", "region": "Đồng Tháp"})
    assert farm_response.status_code == 201
    farm_id = farm_response.json()["id"]
    unit_response = client.post(
        f"/api/farms/{farm_id}/units",
        json={
            "name": "Pond 1",
            "unit_type": "pond",
            "water_environment": "seasonal_transition",
            "area_m2": 120,
        },
    )
    assert unit_response.status_code == 201
    return farm_id, unit_response.json()


def test_catalog_species_can_have_generic_records_without_husbandry_claims(public_demo_client):
    _, unit = create_farm_and_generic_unit(public_demo_client)
    assert unit["culture_system_id"] == "record_only_generic"
    assert unit["water_environment"] == "seasonal_transition"

    cycle_response = public_demo_client.post(
        f"/api/units/{unit['id']}/cycles",
        json={"species_id": "pangasianodon_hypophthalmus", "start_date": "2026-12-02", "stocked_count": 800},
    )
    assert cycle_response.status_code == 201
    cycle_id = cycle_response.json()["id"]

    record_response = public_demo_client.post(
        f"/api/cycles/{cycle_id}/feeding-records",
        json={"recorded_on": "2026-12-02", "feed_name": "User-entered feed", "amount_kg": 1.5},
    )
    assert record_response.status_code == 201
    assert record_response.json()["amount_kg"] == 1.5


def test_record_only_species_cannot_use_specialized_or_biological_advice(public_demo_client):
    _, unit = create_farm_and_generic_unit(public_demo_client)
    cycle_response = public_demo_client.post(
        f"/api/units/{unit['id']}/cycles",
        json={"species_id": "penaeus_monodon", "start_date": "2026-12-02", "stocked_count": 500},
    )
    assert cycle_response.status_code == 201
    cycle_id = cycle_response.json()["id"]

    decision = public_demo_client.post(
        f"/api/cycles/{cycle_id}/decision/preview",
        json={"assumptions": {
            "starting_avg_weight_g": 1, "harvest_avg_weight_g": 10, "survival_percent": 80,
            "fcr_assumed": 1.5, "feed_price_vnd_per_kg": 25000,
            "seed_price_vnd_per_animal": 1000, "other_cost_vnd": 1000,
            "quality_cost_vnd": 0, "selling_price_vnd_per_kg": 100000,
        }},
    )
    mentor = public_demo_client.post(
        "/api/mentor/ask",
        json={"question": "What feeding rate should I use?", "species_id": "penaeus_monodon", "cycle_id": cycle_id},
    )
    mismatch = public_demo_client.post(
        "/api/mentor/ask",
        json={"question": "Summarize my farm records", "species_id": "monopterus_albus", "cycle_id": cycle_id},
    )
    no_context = public_demo_client.post(
        "/api/mentor/ask",
        json={"question": "What water conditions are best?", "species_id": "penaeus_monodon"},
    )

    assert decision.status_code == 422
    assert mentor.status_code == 422
    assert mismatch.status_code == 422
    assert no_context.status_code == 422


def test_generic_unit_rejects_unverified_culture_system_and_bad_area(public_demo_client):
    farm_response = public_demo_client.post("/api/farms", json={"name": "Another farm"})
    farm_id = farm_response.json()["id"]
    unsupported_system = public_demo_client.post(
        f"/api/farms/{farm_id}/units",
        json={"name": "Pond", "unit_type": "pond", "culture_system_id": "lined_pond"},
    )
    invalid_area = public_demo_client.post(
        f"/api/farms/{farm_id}/units",
        json={"name": "Pond", "unit_type": "pond", "area_m2": -3},
    )
    assert unsupported_system.status_code == 422
    assert invalid_area.status_code == 422


def test_additive_migration_upgrades_legacy_farming_units_and_is_idempotent():
    engine = create_engine("sqlite:///:memory:")
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE farming_units (id INTEGER PRIMARY KEY, name VARCHAR(120) NOT NULL)"
        ))

    apply_schema_migrations(engine)
    apply_schema_migrations(engine)

    columns = {column["name"]: column for column in inspect(engine).get_columns("farming_units")}
    with engine.connect() as connection:
        versions = connection.execute(text("SELECT version FROM schema_migrations")).scalars().all()
    assert columns["water_environment"]["nullable"] is False
    assert versions == [1]
    engine.dispose()
