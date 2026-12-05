# AQUAVERSE FINAL — engineering candidate · 2026-12-02

Preserved baseline from AQUAVERSE V2.3 Growth & Risk Local without overwriting previous releases.

## Added

- AquaWater: database-backed water observation trends, medians, MAD anomaly-review markers, missing data, historical charts, relevant FAO documentation.
- AquaInsight: opt-in NASA POWER Daily historical meteorology lookup with validated coordinates/dates and explicit network fallback.
- AquaSim: 2D SVG visualization for eel, fish and shrimp; interactive visual feed/aeration controls; display of recorded water values.
- Desktop/mobile navigation for new modules.
- AquaMentor beginner taxonomy response grounded in publicly linked FishBase and WoRMS records, without fabricated popularity claims.
- Optional, idempotent synthetic 3-farm demonstration package and Mac command.
- Extended browser QA for the added modules.
- Comprehensive backend regression tests for water and insight, permissions, missing values, mocked NASA responses, and demo seeding.
- Documentation and provenance/limitations register.

## Preserved

- React/TypeScript frontend, FastAPI backend, SQLite persistence, auth and CSRF, owner-scoped farm records, observation analytics, economic sensitivity, growth-model safeguards, AquaConnect.

## Not performed

- Final production TypeScript/Vite build in this runtime due npm registry DNS errors.
- End-to-end browser test on the updated frontend.
- macOS launcher test.
- Full biological model training or scientific calibration.
