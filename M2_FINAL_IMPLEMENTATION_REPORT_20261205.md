# M2 code completion report — 2026-12-05

## Baseline
AQUAVERSE_M2_AQUAFARM_GAME_DEV_20261205.zip. Separate working directory. Mac and GitHub NOT updated.

## Implemented in this revision
- Prevent overlapping active/harvesting cycles for the same farming unit in both tank and generic unit creation routes.
- Display audited journal corrections and readable field-level before/after data; keep backend history and existing ownership guard.
- Default pilot farm grid to mud-free eel tanks while permitting other types.
- Keep AquaSim scenario growth and operating-cost horizon independent of scenario length; 90 vs 120 days now yields different simulated end states, not identical target weights.
- Show side-by-side comparison table for two saved scenarios and progressive chart with current-day marker.
- Keep latest observed average sample weight as labeled reference data, separate from user-entered scenario targets.
- Create isolated Mac browser QA runner `RUN_M2_ACCEPTANCE.command`, plus new browser QA tests for the 20-tank farm, correction history, 30-day synthetic logs, 90/120-day simulation comparison, and mobile viewport.
- Add five backend regression tests covering reference horizon, event accounting, cycle exclusivity, actual sample provenance, and cross-user journal privacy.

## Tests actually run in development environment
- `PYTHONPATH=backend python -m pytest -q backend/tests`: **100/100 PASSED**.
- Node farm layout regression: separately verified at the end of packaging.
- Python script and shell syntax: verified locally.
- Global TypeScript parser: modified TSX source parses; this **does not substitute for full TypeScript checking**.

## Not yet verified
- New M2 React production bundle on Mac.
- Browser E2E for this revision (Chromium and Safari).
- Detailed usability studies with aquaculture operators.
- Scientific validation of the model for real species.
- Production-scale authorization, recovery, performance and deployment controls.

## Honest status
**Ready for local Mac acceptance testing; not yet certified as completed Milestone 2 or production-ready.**
