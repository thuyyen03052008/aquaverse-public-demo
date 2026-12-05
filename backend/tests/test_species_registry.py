from fastapi.testclient import TestClient

from app.main import app
from app.species_registry import get_species_catalog, list_species_catalog


def test_registry_ids_are_unique_and_sources_resolve():
    catalog = get_species_catalog()
    ids = [record.id for record in catalog.records]
    assert len(ids) == len(set(ids))
    assert all(source in catalog.sources for record in catalog.records for source in record.source_references)


def test_catalog_contains_requested_groups_without_marking_them_operational():
    records = list_species_catalog()
    assert {record.group_id for record in records} == {"eel", "freshwater_fish", "shrimp_prawn"}
    assert [record.id for record in records if record.support_level == "operational_pilot"] == ["monopterus_albus"]
    assert all(
        not record.knowledge_coverage["validated_quantitative_biological_model"]
        for record in records
    )


def test_red_tilapia_is_not_represented_as_a_distinct_species():
    record = next(item for item in list_species_catalog() if item.id == "red_tilapia_strain_or_hybrid")
    assert record.entity_type == "strain_or_hybrid"
    assert record.scientific_name is None
    assert record.support_level == "representation_only"


def test_giant_freshwater_prawn_notes_stage_specific_environment():
    record = next(item for item in list_species_catalog() if item.id == "macrobrachium_rosenbergii")
    assert any("larval stage" in item for item in record.water_environment)
    assert record.support_level == "catalog_only"


def test_monopterus_and_anguilla_are_separate_lineages():
    by_id = {item.id: item for item in list_species_catalog()}
    assert by_id["monopterus_albus"].lineage_id == "monopterus"
    assert by_id["anguilla_marmorata"].lineage_id == "anguilla"
    assert by_id["monopterus_albus"].lineage_id != by_id["anguilla_marmorata"].lineage_id


def test_catalog_api_filters_groups_and_rejects_unknown_group():
    with TestClient(app) as client:
        operational = client.get("/api/species")
        fish = client.get("/api/species/catalog", params={"group_id": "freshwater_fish"})
        bad = client.get("/api/species/catalog", params={"group_id": "marine_mammal"})
        sources = client.get("/api/species/catalog/sources")

    assert fish.status_code == 200
    assert fish.json() and all(row["group_id"] == "freshwater_fish" for row in fish.json())
    assert operational.status_code == 200
    assert [row["id"] for row in operational.json()] == ["monopterus_albus"]
    assert bad.status_code == 422
    assert sources.status_code == 200
    assert "fao_giant_river_prawn" in sources.json()
