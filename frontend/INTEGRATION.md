# AQUAVERSE Frontend — Local FastAPI Integration Guide

## 1. Connecting to the Existing AQUAVERSE FastAPI Backend

1. Configure the optional backend origin in `.env.local` (or leave empty when serving behind a same-origin reverse proxy / Vite proxy):

```bash
VITE_API_URL="http://localhost:8000"
```

2. Run the Vite frontend:

```bash
npm install
npm run dev
```

3. Open the **Account / Connection** modal in the top-right bar, select **Connect FastAPI Backend**, verify `/api/health`, and sign in with an existing account (or `/api/auth/demo-session` if enabled by your backend).
   - Every request uses `credentials: "include"`.
   - Mutating requests send `X-AQUAVERSE-CSRF` strictly from in-memory state (never persisted in `localStorage`).
   - Connected Mode never silently falls back to Preview Mode synthetic data on errors.

## 2. Verified OpenAPI 3.1.0 (`v1.0.0-rc`) Endpoints Wired

- **Auth & Catalog**: `/api/health`, `/api/auth/me`, `/api/auth/login`, `/api/auth/demo-session`, `/api/auth/logout`, `/api/species/catalog`, `/api/species/catalog/sources`, `/api/culture-systems`
- **AquaFarm & Map**: `/api/farms`, `/api/farms/{farm_id}/map`, `/api/farms/{farm_id}/cycle-overview`, `/api/farms/{farm_id}/map/generate`, `/api/farms/{farm_id}/map/arrange`, `/api/farms/{farm_id}/map/units/{unit_id}` (`PUT`/`PATCH`/`DELETE`), `/api/farms/{farm_id}/map/location`, `/api/farms/{farm_id}/map/background`, `/api/farms/{farm_id}/map/image`, `/api/units/{unit_id}/cycles`
- **Journal**: `/api/cycles/{cycle_id}/feeding-records`, `/water-records`, `/growth-samples`, `/expenses`, `/care-activities`, `/summary`
- **AquaSim / AquaDecision**: `/api/simulation/preview`, `/api/cycles/{cycle_id}/decision/preview`, `/api/cycles/{cycle_id}/decision/scenarios`, `/api/cycles/{cycle_id}/decision/sensitivity`
- **AquaMentor**: `/api/mentor/status`, `/api/mentor/sources`, `/api/mentor/ask`, `/api/mentor/conversations`, `/api/mentor/conversations/{conversation_id}/messages`
- **Stock Passport**: `/api/cycles/{cycle_id}/passport`, `/api/cycles/{cycle_id}/passport.pdf`, `/api/cycles/{cycle_id}/passport-harvest`

## 3. Unimplemented / Divergent Backend Routes (vs. Draft Brief Section 11)

The attached OpenAPI 3.1.0 (`v1.0.0-rc`) schema does **not** currently expose the following draft endpoints mentioned in the design brief:
- `/api/simulation/game/timeline`, `/api/simulation/game/farm-cycles`, `/api/simulation/game/scenarios` — Adapted cleanly to the verified OpenAPI routes (`/api/simulation/preview` and `/api/cycles/{cycle_id}/decision/*`), with daily visual playback interpolated strictly from the authoritative backend `ScenarioResult`.
- `/api/integration/owned-cycles`, `/api/integration/cycles/{cycle_id}`, `/api/integration/farms/{farm_id}/overview` — Adapted to use the verified `/api/farms/{farm_id}/cycle-overview` and `/api/farms/{farm_id}/map` endpoints.
- `/api/cycles/{cycle_id}/journal/` audited correction route — Not present in the attached OpenAPI 3.1.0 spec; omitted from live UI calls until deployed on the backend.
- `scenario_ids` field on `/api/mentor/ask` — Not present in the attached `AskRequest` schema (`question`, `species_id`, `history`, `cycle_id`); omitted to avoid 422 validation errors.
