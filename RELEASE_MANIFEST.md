# AQUAVERSE REDESIGNED — Release manifest

**Name:** AQUAVERSE_REDESIGNED_FINAL.zip  
**Target:** Local macOS academic demonstration source release candidate  
**Date:** 2026-12-02  
**Public deployment:** Not authorized  
**Status:** Source implemented, backend verified; browser/build gates pending

## Main additions
- Rebuilt root React UI with original responsive ocean-styled homepage and animated feature cards.
- Animated original SVG eel, fish, shrimp, AI mascot, and farmer; native SVG/CSS animations with reduced-motion support.
- Interactive 2D farm map driven by SQLite and persistent custom unit positions; pond detail and journals.
- Interactive assumption-based eel/fish/shrimp simulator (scenario vs observations isolated).
- AquaMentor conversation history; existing RAG/farm-context retrieval reused.
- Cohort-level aquatic passport with timeline and generated Vietnamese PDF.
- Playwright desktop/mobile acceptance script and report directory.
- Legacy app retained behind `/legacy` for compatibility.

## Verification
- `pytest -q`: 66/66 PASS.
- TypeScript syntax: 18/18 PASS, full type check not run.
- PDF generator: verified via synthetic data and rendered page.
- React/Vite production build: NOT VERIFIED.
- Browser E2E / native macOS: NOT VERIFIED.

## Assets
- Original SVG animated characters are encoded in `frontend/src/AquaticArt.tsx` and `frontend/src/experience.css`; source is editable.
- `docs/APPROVED_UI_REFERENCE.png` is the user-approved illustrative design board; NOT an actual screenshot of this built app.

Read `README_START_HERE.md`, `TEST_REPORT.md`, `KNOWN_LIMITATIONS.md` before usage.

## 2026-12-03 additional files

- `backend/app/farm_mapping_routes.py` (farm geometry, image, GPS, bulk cycle overview)
- `frontend/src/FarmMappingSetup.tsx`, `FarmGeoPicker.tsx`, `farm-mapping.css`
- `backend/tests/test_farm_mapping_completion.py`
- `tests/e2e/qa_farm_mapping.py` and `RUN_FARM_MAPPING_QA.command`
- `COMPLETION_IMPLEMENTATION_REPORT_20261203.md`

Status: source-level development candidate; React build/browser QA and Mac sync remain pending.
