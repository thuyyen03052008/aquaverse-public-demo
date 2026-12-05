"""Read-only species catalog, separate from operationally supported farm species.

Catalog presence is descriptive and must never grant access to unsupported
husbandry, prediction, or record-management workflows.
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError


REGISTRY_PATH = Path(__file__).resolve().parents[1] / "knowledge" / "species_registry.json"


class SpeciesCatalogEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    group_id: Literal["eel", "freshwater_fish", "shrimp_prawn"]
    lineage_id: str = Field(min_length=1)
    entity_type: Literal["species", "strain_or_hybrid"]
    common_name_vi: str = Field(min_length=1)
    common_name_en: str = Field(min_length=1)
    scientific_name: str | None
    accepted_taxonomy: str = Field(min_length=1)
    local_aliases: list[str]
    regional_relevance: str = Field(min_length=1)
    water_environment: list[str]
    compatible_culture_systems: list[str]
    supported_growth_stages: list[str]
    knowledge_coverage: dict[str, bool]
    support_level: Literal["operational_pilot", "catalog_only", "representation_only"]
    validation_status: str = Field(min_length=1)
    last_reviewed: str = Field(min_length=1)
    source_references: list[str]


class SpeciesCatalogSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    url: str | None
    role: str


class SpeciesCatalog(BaseModel):
    registry_version: str
    reviewed_on: str
    records: list[SpeciesCatalogEntry]
    sources: dict[str, SpeciesCatalogSource]


@lru_cache(maxsize=1)
def get_species_catalog() -> SpeciesCatalog:
    """Load and validate the committed catalog once per process."""
    try:
        data = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
        catalog = SpeciesCatalog.model_validate(data)
    except (OSError, json.JSONDecodeError, ValidationError) as exc:
        raise RuntimeError(f"Invalid species registry at {REGISTRY_PATH}: {exc}") from exc

    ids = [entry.id for entry in catalog.records]
    if len(ids) != len(set(ids)):
        raise RuntimeError("Species registry contains duplicate IDs")
    unknown_sources = {
        source_id
        for entry in catalog.records
        for source_id in entry.source_references
        if source_id not in catalog.sources
    }
    if unknown_sources:
        raise RuntimeError(f"Species registry references unknown sources: {sorted(unknown_sources)}")

    pilot_ids = [entry.id for entry in catalog.records if entry.support_level == "operational_pilot"]
    if pilot_ids != ["monopterus_albus"]:
        raise RuntimeError("Operational pilot status changed; review API/workflow support before enabling it")
    return catalog


def list_species_catalog(group_id: str | None = None) -> list[SpeciesCatalogEntry]:
    records = get_species_catalog().records
    if group_id is not None:
        records = [entry for entry in records if entry.group_id == group_id]
    return records
