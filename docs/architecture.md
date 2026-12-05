# Architecture

```text
React + TypeScript + Vite production build
               │ same-origin HTTP
               ▼
FastAPI routes ── Pydantic contracts ── SQLAlchemy
                                      │
                                      ▼
                            SQLite local database
```

FastAPI serves `frontend/dist` and the `/api/*` routes from one origin on `127.0.0.1:8000`. The Vite dev server remains available through `run_local_demo.sh`. The React app is the authoritative UI; the v1.1 standalone HTML snapshot app is not part of the release.

Core records are relational and use stable integer IDs. Foreign keys use restrictive deletion semantics where history could be lost. Farm ownership is checked for private farm/cycle/batch routes; mutating requests use a CSRF token. The local guest bootstrap is gated to loopback plus the exact demo DB path and origin.

Module state: AquaFarm supports farm/unit/cycle records and journals; AquaDecision stores assumption-based scenarios and user-entered outcomes; AquaMentor retrieves curated evidence with species checks; AquaConnect handles harvest batches, private evidence metadata, publish-controlled trace views, and QR codes. Refer to `../KNOWN_LIMITATIONS.md` for incomplete workflows.
