# AQUAVERSE REDESIGNED — Technical notes

## Components
- Frontend: React 19, TypeScript, Vite (`frontend/src/ExperienceApp.tsx`, `AquaticArt.tsx`, `experience.css`). Old UI retained at `frontend/src/LegacyApp.tsx` and `/legacy` for migration safety.
- Backend: FastAPI + SQLAlchemy + SQLite. Existing routes reused for Farm, journal, Decision, Mentor and Connect.
- New API: `backend/app/experience_routes.py` additive tables/endpoints: scene positions, standalone simulation preview, passport JSON+PDF, self-declared harvest events, mentor conversation history.
- `backend/app/main.py` includes the router; startup metadata creates additive tables for existing SQLite demo. No destructive schema migration is performed.

## Security
- All new private endpoints require `current_user`; farm, unit, cycle, conversation ownership checked server-side.
- Existing journal and Decision routers are protected by `authorize_resource` in `main.py`.
- The local app's auto-login is restricted to explicitly configured loopback/demo conditions. **Do not open its port to a public interface.**
- Documents generated from user-entered records are explicitly labelled unverified.

## Scenario model
- `POST /api/simulation/preview` reuses `backend/app/decision_engine.py:compute_scenario` and never mutates production observations. Inputs are user-entered assumptions, not calibrated biological estimates.
- Existing known limitation: assumed FCR omits feed consumed by animals that die before harvest; see `docs/SCIENTIFIC_MODELS.md`.

## Reproducibility
- Existing `frontend/package-lock.json` remains the source of dependency locks. `npm ci` requires working npm registry.
- Run `pytest -q` from backend for backend gates, and `npm run build` from frontend for TypeScript+Vite gates.
- Run `RUN_BROWSER_QA.command` on a Mac only after local startup. Browser runner writes `docs/qa/redesign/results.json` and screenshots.

## API additions
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/farms/{farm_id}/scene-layout` | Farm-owned pond positions |
| POST | `/api/units/{unit_id}/scene-position` | Save selected unit layout |
| POST | `/api/simulation/preview` | Assumption-based scenario preview |
| GET | `/api/cycles/{cycle_id}/passport` | Production-cohort record |
| POST | `/api/cycles/{cycle_id}/passport-harvest` | Self-reported harvest |
| GET | `/api/cycles/{cycle_id}/passport.pdf` | Vietnamese PDF export |
| GET/POST | `/api/mentor/conversations` | User-owned conversation list/create |
| GET/POST | `/api/mentor/conversations/{id}/messages` | User-owned message history |
| DELETE | `/api/mentor/conversations/{id}` | Delete conversation and its messages |

One public landing page + four app areas; the old extra modules are hidden behind legacy route, not promoted in navigation.
