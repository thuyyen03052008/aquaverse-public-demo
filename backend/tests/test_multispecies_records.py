import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text

from app.db import apply_schema_migrations, get_engine
from app.main import app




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
    assert versions == [1, 2]
    engine.dispose()


def test_cycle_with_harvest_batch_cannot_be_deleted_and_can_be_archived(public_demo_client):
    client = public_demo_client
    farm_id, _ = create_farm_and_generic_unit(client)
    unit = client.post(f"/api/farms/{farm_id}/tanks", json={"name": "Eel tank", "area_m2": 12}).json()
    cycle = client.post(f"/api/tanks/{unit['id']}/cycles", json={
        "species_id": "monopterus_albus", "start_date": "2026-12-02", "stocked_count": 800,
    }).json()
    batch_response = client.post(f"/api/cycles/{cycle['id']}/batches", json={
        "batch_code": "POND-BATCH-01", "harvest_date": "2026-12-02", "quantity_kg": 22.5,
        "source_kind": "synthetic_demo", "notes": "Test record",
    })
    assert batch_response.status_code == 201

    rejected = client.delete(f"/api/cycles/{cycle['id']}")
    assert rejected.status_code == 409
    assert client.get(f"/api/tanks/{unit['id']}/cycles").json()[0]["id"] == cycle["id"]
    assert client.get(f"/api/cycles/{cycle['id']}/batches").json()[0]["id"] == batch_response.json()["id"]

    completed = client.post(f"/api/cycles/{cycle['id']}/complete", json={"expected_version": cycle["version"]})
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    archived = client.post(f"/api/cycles/{cycle['id']}/archive", json={"expected_version": completed.json()["version"]})
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
    stale = client.post(f"/api/cycles/{cycle['id']}/archive", json={"expected_version": completed.json()["version"]})
    assert stale.status_code == 409
    assert client.get(f"/api/cycles/{cycle['id']}/batches").json()[0]["id"] == batch_response.json()["id"]


def test_unit_with_cycle_and_batch_cannot_be_deleted_and_archive_keeps_history(public_demo_client):
    client = public_demo_client
    farm_id, _ = create_farm_and_generic_unit(client)
    unit = client.post(f"/api/farms/{farm_id}/tanks", json={"name": "Eel tank", "area_m2": 12}).json()
    cycle = client.post(f"/api/tanks/{unit['id']}/cycles", json={
        "species_id": "monopterus_albus", "start_date": "2026-12-02", "stocked_count": 800,
    }).json()
    batch = client.post(f"/api/cycles/{cycle['id']}/batches", json={
        "batch_code": "POND-BATCH-02", "harvest_date": "2026-12-02", "quantity_kg": 22.5,
        "source_kind": "synthetic_demo",
    }).json()

    rejected = client.delete(f"/api/units/{unit['id']}")
    assert rejected.status_code == 409
    unit_archive = client.post(f"/api/units/{unit['id']}/archive")
    assert unit_archive.status_code == 200 and unit_archive.json()["is_archived"] is True
    created_after_archive = client.post(f"/api/tanks/{unit['id']}/cycles", json={
        "species_id": "monopterus_albus", "start_date": "2026-12-02", "stocked_count": 50,
    })
    assert created_after_archive.status_code == 409
    units = client.get(f"/api/farms/{unit['farm_id']}/units").json()
    assert next(row for row in units if row["id"] == unit["id"])["is_archived"] is True
    assert client.get(f"/api/tanks/{unit['id']}/cycles").json()[0]["id"] == cycle["id"]
    assert client.get(f"/api/cycles/{cycle['id']}/batches").json()[0]["id"] == batch["id"]
