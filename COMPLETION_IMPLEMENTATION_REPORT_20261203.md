# AQUAVERSE — Implementation continuation report (2026-12-03)

## Status
**Source-level development candidate, not a production release.** The latest working baseline is `AQUAVERSE_CONTINUED_WORKING_SOURCE.zip` (previously 70 backend passing tests), copied into an isolated development workspace. The connected GitHub `main` was previously confirmed to contain an older NoLogin release; no unsafe overwrite was performed. Neither the user's Mac Downloads directory nor their private local SQLite database has been modified.

## Implemented and integrated in this continuation

### AquaFarm — three combined setup methods
1. **Automatic layout + manual editor:** Create 1–120 new farming units per operation using a row/column grid; supports cages, ponds, generic tanks, and mud-free eel tanks. Auto-arrange existing units without deleting their associated production cycles. Drag units, resize them, choose round/rectangular display, and save the geometry. Rename/change unit type when safe. Unit deletion is restricted to units without any cycle; otherwise historical records are protected.
2. **Reference photo:** Authenticated JPG/PNG/WebP upload, up to 8 MiB and 20 megapixels, re-encoded to JPEG with EXIF removed. Photo is stored privately in the farm's SQLite records; the existing SQLite backup includes the photo. The editor supports background opacity, rotation, and scaling. GPS EXIF, when present, is returned only as an *uncommitted suggestion*.
3. **Farm location:** Interactive OSM tile map with click-to-place, directions, zoom, manual lat/long and browser GPS. User explicitly confirms coordinates before persistence. Browser GPS permission failures handled. A single point is not a cadastral boundary or a per-cage georeference.

Farm map display uses persistent geometry when available. Existing smaller legacy scene positions remain available. A new bulk cycle overview endpoint avoids one request per cage for large farms. CORS now permits authorized PUT, PATCH and DELETE in development mode.

### AquaMentor
Added comparison of feed amounts *recorded* in the latest seven days versus the preceding seven days, with per-period recorded-day coverage. This makes user-entered history more useful while prohibiting claims about true appetite when logs are incomplete. Existing evidence-only/RAG modes, farm ownership checks and optional LLM mode are preserved; no new external LLM credentials or unverified research corpus have been invented.

### AquaSim and Hồ sơ
Preserved existing scenario calculations, experimental 2D interface, farm-to-simulation initial data, passport timeline, and Vietnamese PDF export. No new species-specific biological calibration, Google billing, third-party certification or real farm trial is claimed.

## Verification executed here
- `python -m pytest backend/tests -q`: **81 passed** (70 inherited, 11 new tests).
- Python compilation of new browser QA script: PASS.
- Node/TypeScript parser: **22 TS/TSX files, 0 syntax errors**.
- macOS shell launcher syntax (`bash -n`): PASS.
- **Not passed/verified:** full React `tsc -b` + `vite build` (npm registry dependencies unavailable in current environment). Chromium/Safari E2E has not run for these changes. The new `RUN_FARM_MAPPING_QA.command` is supplied for localhost on a disposable demo database.

## Verification of data integrity
- Grid generation and persistence across separate GETs.
- Rename, prevent duplicate names, prevent changing in-use farming systems.
- Deletion of empty units with dependent map data cleaned; preservation of units with cycles.
- Image content validation, size checks and ownership-scoped private reads.
- GPS ranges, saved source, and EXIF S/W direction interpretation.
- Bulk species lookup for multiple units.
- Preexisting feeding records and passport totals survive layout rearrangement.
- Two separate demo visitors cannot read/modify another person's map.

## Remaining blockers — do not claim 100% completion
- Build and test production React on a machine that can install `npm ci`, run `npm run build`, and run the browser QA. The Mac user's existing version has **not** been synchronized by this container.
- Run real mobile/Safari touch and drag interactions and fix any CSS/interaction defects found.
- Google Maps is not configured; OpenStreetMap tiles are used when Internet is available, with manual coordinate entry offline. Address-name search/geocoding has not been integrated.
- This is a *schematic layout editor*; uploaded photography is an alignment backdrop, not automatically GPS-georeferenced polygons.
- AquaMentor is strongest for eel and requires authorized API configuration for generative RAG; multi-species source coverage needs research and evaluation.
- AquaSim scenario math is assumption-based, not an empirically calibrated biological forecast (especially mortality feed economics).
- The app is not approved for Internet-facing multi-user production deployment. Additional authentication/security, backup-restore, real farmer usability, and privacy testing are mandatory.

## Using the new editor after synchronization
Open **AquaFarm → select a farm → “Thiết lập sơ đồ · Ảnh · GPS”**.
Tabs: **1. Tạo & chỉnh sơ đồ**, **2. Ảnh nền tham chiếu**, **3. Bản đồ & GPS**.
Map edits and image settings persist in SQLite; current pond journal data is not replaced.

## No hidden remote update
No commit, automatic Mac sync, production deployment, or background job was performed. Source files are preserved in this release candidate for explicit review/integration.
