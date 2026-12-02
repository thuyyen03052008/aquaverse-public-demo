# AQUAVERSE Phase 0 Baseline Audit

**Reviewed:** 2026-12-02
**Repository:** `thuyyen03052008/aquaverse-public-demo`
**Baseline commit:** `f7d7ee1` (`Deploy-ready AQUAVERSE NoLogin public demo`)
**Working branch:** `codex/multispecies-species-registry`

## Implemented and verified at baseline

- React 19 + Vite frontend and FastAPI + SQLAlchemy backend are present.
- Existing workflows cover farms, tanks, production cycles, journals, scenario arithmetic, evidence lookup, and traceability.
- `Species` and `CultureSystem` database tables exist, but initialization seeds one species (`Monopterus albus`) and one culture system (`mudfree_tank`).
- Production-cycle creation accepts only records whose status is `pilot`; the current seed makes eel the only operational species.
- The public-demo deployment explicitly labels farm data as temporary and warns users not to enter real farm data.
- Decision calculations are documented in code as assumption-based arithmetic, not biological forecasts.

## Commands run

| Check | Result |
|---|---|
| `npm ci` | Passed; 28 packages installed |
| `npm run build` | Passed; TypeScript and Vite production build completed |
| `npm run lint` | Passed with 11 existing warnings and no errors |
| Initial backend `pytest` | Blocked because the runtime did not include pytest |
| Backend environment setup | Installed the declared `backend/requirements.txt` in a repository-local virtual environment |

The initial checkout had no backend test files. This branch adds a first registry-focused test suite; it does not claim product-wide coverage.

## Findings and severity

| Severity | Finding | Consequence |
|---|---|---|
| P1 | Only the eel pilot is represented in the operational database; the new descriptive registry does not enable fish or shrimp workflows. | Fish and shrimp farm records cannot yet be created. |
| P1 | The current culture-system API and tank creation logic allow only the mud-free eel tank. | Species-specific onboarding and pond/rice-shrimp systems are not implemented. |
| P1 | No migration framework or explicit database migration history is present. | Schema expansion needs additive, tested migrations before changing existing tables. |
| P1 | The initial repository had no automated test suite; this branch adds only registry/API coverage. | Auth, isolation, economics, AI retrieval, traceability, and UI flows still lack a checked-in regression baseline. |
| P2 | Frontend lint reports 11 warnings about render purity, effects, and hook dependencies. | These should be reviewed during UI work; lint currently exits successfully. |
| P2 | `README_DEPLOY_VI.md` states the public demo is temporary and not suitable for real farm data. | Do not present the public demo as production-ready or deploy feature changes without a separate deployment decision. |

## Phase 1A/1B review

**Implemented:** Read-only species registry and source APIs; generic farm units for ponds, lined ponds, tanks, cages, rice fields, or other units; a user-declared water environment; record-only production cycles for catalog species; and a versioned additive migration for existing databases. The interface now lets users choose catalog species and save basic records. AquaDecision remains eel-only, and AquaMentor rejects species-specific advice for unsupported profiles or species mismatches.
**Verified:** 10 backend tests pass, including authenticated create-and-record flows and a legacy-schema migration test. Frontend TypeScript production build passes. Lint passes with 11 pre-existing warnings.
**Issues found:** The initial test run could not import `app`; test configuration was updated to add the backend root to `sys.path`. No product-wide regression suite exists yet.
**Changes made:** Added backend import setup, registry and workflow tests, database migration logic, API gating, and the record-only interface.
**Tests rerun:** 10 passed.
**Remaining limitations:** Generic records do not validate species/culture-system suitability, provide husbandry thresholds, issue alerts, or predict biology. Current market data, expanded scientific knowledge, comprehensive auth/economics/RAG/traceability tests, accessibility review, and deployment remain outstanding.
**Release gate:** PASS for catalog and generic record-keeping increment; FAIL for the full multi-species product gates.
