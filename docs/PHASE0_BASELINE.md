# Phase 0 Baseline and Phase 1A Review

**Reviewed:** 2026-12-02  
**Repository baseline:** `f7d7ee1`  
**Branch:** `codex/multispecies-species-registry`

## Baseline findings

- Existing application: React/Vite frontend and FastAPI/SQLAlchemy backend.
- Existing features: farms, tanks, production cycles, daily journals, assumption-based scenario arithmetic, evidence lookup, and traceability.
- Operational species and culture system: one pilot, Asian swamp eel (`Monopterus albus`), and mud-free tank (`mudfree_tank`).
- Fish and shrimp workflows are not implemented. Existing tank and cycle endpoints reject unsupported systems/species.
- Public demo is temporary and explicitly unsuitable for real farm data.
- Baseline frontend production build passed. Baseline lint exited successfully with 11 warnings.
- Initial repository contained no backend tests. This branch adds registry-specific API tests only.

## Implemented

- A read-only catalog for 14 requested species or strain/hybrid profiles across eel, freshwater fish, and shrimp/prawn.
- Separate `lineage_id` values for `Monopterus` and `Anguilla`.
- Explicit support levels and knowledge coverage. Only the existing eel pilot is operational.
- Red tilapia is represented as a strain/hybrid, not a separate species.
- Freshwater prawn notes distinguish freshwater grow-out from larval-stage requirements.
- `GET /api/species/catalog`, optional group filter, and `GET /api/species/catalog/sources`.
- Existing `GET /api/species` and farm workflow behavior remain unchanged.

## Phase review

- **Verified:** 6 backend registry/API tests pass; frontend TypeScript production build passes; JSON validation and `git diff --check` pass.
- **Issue fixed:** Initial test collection could not import the backend package; added test path setup and reran tests.
- **Remaining release blockers:** Database migrations, fish/shrimp operational workflows, multi-system onboarding, full auth/economic/RAG/traceability regression coverage, and deployment verification.
- **Gate:** PASS for this read-only catalog increment; FAIL for the full multi-species product release.
