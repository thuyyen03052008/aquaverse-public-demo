# M3 technical changes

## Backend

- `backend/app/integration_routes.py`: canonical owner-scoped context, owned cycle index, farm overview, cross-module consistency check.
- `backend/app/mentor_simulation_context.py`: owner-/cycle-scoped deterministic comparison of two saved serious-game scenarios; no LLM call.
- `backend/app/mentor_routes.py`: scenario-comparison intent routing and optional explicit scenario IDs; rejecting scenario IDs without selected cycle.
- `backend/app/sim_game_routes.py`: immutable source record snapshot and model version stored with new scenarios.
- `backend/app/main.py`: register integration router; allow explicitly isolated M3 QA database filename in loopback-only acceptance mode.
- `backend/tests/test_milestone3_integration.py`: 7 integration, isolation, cross-ownership, aggregation and provenance tests.

## Frontend

- `frontend/src/ExperienceApp.tsx`: cross-module actions, owner-verified context recovery, deep link for selected cycle, light farm overview, optimized passport selector, context label.
- `frontend/src/GameSim.tsx`: import selected cycle on navigation, show actual-data reference apart from simulation assumptions, link to AquaMentor.
- `frontend/src/AquaMentor.tsx`: user-triggered saved-scenario comparison prompt and response mode label.
- `frontend/src/experience.css`, `frontend/src/game-sim.css`: restrained supporting layouts.

## Acceptance

- `tests/e2e/qa_m3_integration.py`: isolated synthetic browser test for cross-module journey, PDF, deep-link restoration, sample-only no-overflow check.
- `RUN_M3_ACCEPTANCE.command`: repeatable Mac QA, disposable database, port 8001, required reports.

## Safety model

- No schema-breaking migration in M3; simulation source snapshots are additive JSON keys in newly saved records.
- No live database, authentication cookies, user attachments or API keys are included in the release package.
- Frontend URL/localStorage never grant ownership; access is verified again by backend APIs.
- Existing M1/M2 applications and their databases are not modified by QA.
