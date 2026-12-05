# AQUAVERSE integration QA continuation — 2026-12-03

**Working copy:** isolated source copy derived from `AQUAVERSE_PRODUCT_COMPLETION_RC_20261203.zip`. The user's Mac folder, local database, and the GitHub `main` branch were **not modified**.

## Reproduced tests

- Backend: **82/82 passed**. Includes one new request-to-database synthetic workflow: farm creation → location and image → layout and production cycle → feeding and water records → simulation preview → contextual AquaMentor request → passport and Vietnamese PDF.
- Node-based farm-map placement tests: **5/5 passed**. Includes 1, 5, 9, 20, 50, 100, 1000 units, legacy positions, custom + auto mix, stable IDs and no overlap for generated positions.
- TypeScript/TSX parse (global TypeScript 5.8, syntax check only): **22/22 passed**.
- Python browser QA file compilation and macOS shell syntax: **passed**.
- npm package installation attempted: **blocked by DNS/network access to npm registry**. Vite bundle and full `tsc -b` cannot be validated here. **No browser E2E or actual Safari validation for this update**.

## Actual corrections

1. `FarmMapScene.tsx` now computes the world layout from **all units**, not just search results. Searching for a pond does not change its position on the map.
2. `farmLayout.ts` now provides a stable, tested resolver. Newly unpositioned units are placed below the farmer's hand-positioned region rather than colliding with it, and older small-farm coordinates remain associated with the correct unit IDs.
3. `FarmGeoPicker.tsx` synchronizes its coordinate inputs when the selected farm location changes externally, including photo EXIF suggestions.
4. `FarmMappingSetup.tsx` adds arrow-key positioning for accessible keyboard control (Shift + arrow moves by 20 map units), in addition to pointer dragging; canceled pointer movements are not committed.
5. Browser QA test updated to explicitly reselect its synthetic farm after reload or mobile navigation and check that a searched unit does not jump.
6. Adds isolated cross-module backend test, map layout unit tests, and a future GitHub Actions workflow. The workflow is **not active** until the source code is synchronized to the right repository/branch.

## Release-blocking gaps

- Full React/Vite build and browser integration were not validated in this environment.
- No actual external Google Maps integration or real phone GPS/drone field testing has occurred.
- No changes were copied to the Mac or pushed to GitHub because there is no direct access to the running Mac directory, and repository `main` is historically older.
- AquaMentor RAG quality, model calibration and public multi-tenant security require additional validation before live-farm use.

**Verdict:** An improved, backend-verified **development candidate**, not production-ready. Do not substitute an older bundled `frontend/dist` for the new React source and claim it demonstrates the new mapping UI.
