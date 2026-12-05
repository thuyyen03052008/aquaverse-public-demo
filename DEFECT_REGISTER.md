# Defect register — AQUAVERSE local release

Reviewed 2026-12-02 against the React/FastAPI repository and the uploaded v1.1 ZIP.

| ID | Severity | Finding | Resolution / state |
|---|---|---|---|
| AV-01 | P0 | v1.1 standalone HTML `save()` returned success synchronously for server writes. Delete handlers immediately removed client state and showed success while queued `/api/state` writes could fail validation (HTTP 422); database rollback left the row behind. | The authoritative React app uses resource-oriented endpoints. This release adds server-confirmed lifecycle/archive actions, version checks, and blocks deleting cycles/units with dependent records. UI updates only after a successful server response and refetches authoritative state on failure. Regressions cover cycle→harvest-batch and unit→cycle→batch. |
| AV-02 | P1 | v1.1 snapshot state model is separate from SQLAlchemy's relational data model, so the two apps do not provide one safe source of truth. | Keep React + TypeScript + FastAPI + SQLAlchemy + SQLite as the sole local product. No v1.1 snapshot code is copied into the app. |
| AV-03 | P1 | Existing rows need lifecycle/archive columns without dropping local data. | Additive schema migration versions 1 and 2; existing unit/cycle rows receive safe defaults. No destructive migration runs. |
| AV-04 | P1 | Completed/archived-cycle writes could add new operational records after history is closed. | Journal, decision-write, and archived-cycle harvest-batch guards return HTTP 409. Read access remains available. |
| AV-05 | P1 | macOS startup previously required separate API and Vite terminals. | Added single-origin start/stop/check scripts. Scripts and actual Mac execution remain unverified on macOS in this Linux environment. |

## Reproduction and verification

The v1.1 HTML's queued `save()` path returns `true` before the fetch settles. A cycle snapshot that omits a still-referenced harvest batch fails backend state validation, while its click handler already rendered the deleted cycle and success toast. The current relational API rejects the analogous deletion with HTTP 409 and retains the batch and cycle. See `TEST_REPORT.md` for executed checks and limits.
