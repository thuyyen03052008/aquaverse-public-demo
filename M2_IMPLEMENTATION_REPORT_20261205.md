# AQUAVERSE — Milestone 2 + AquaSim Game development update

**Source baseline:** `AQUAVERSE_MILESTONES_PROGRESS_20261205.zip` (the user's latest Milestone 1 release). This is a separate working copy; the user's Mac and GitHub were **not** modified.

## Work completed in source

1. **AquaSim assumption timeline engine** (`backend/app/sim_game_engine.py`): day 0 to day N, modeled surviving stock, mean weight, biomass, feed accrued, operating expenses, seed/feed costs, hypothetical revenue and balance. Optional reproducible feed-price shocks. This is a scenario calculation, **not** species-calibrated biology.
2. **AquaSim scenario persistence and ownership** (`backend/app/sim_game_routes.py`): owner-specific scenario list/save/reopen, validation of any source production cycle, isolated data from actual journals. New additive table `saved_game_scenarios`.
3. **AquaSim serious-game interface** (`frontend/src/GameSim.tsx`, `game-sim.css`): working progression day-by-day, 2D animals that visually scale with the assumed weight, play/pause/reset/accelerate, hypothetical price decisions and extra-feeding actions, financial indicators, optional trend chart, save/reopen/compare. A game question is presented in understandable Vietnamese; results carry explicit caveats.
4. **Farm-based AquaSim**: select an owned production cycle through a dedicated listing API or load the currently selected AquaFarm cycle. Farm data become *inputs to an independent scenario*; journal records are not altered.
5. **AquaFarm journal correction audit** (`backend/app/journal_corrections.py`): edit a recorded observation with a required reason, store before/after values, recalculate summaries, preserve audit history. Corrections are prohibited on finished/archived cycles. New additive table `journal_corrections`. Frontend editing fields added to `FarmJournal.tsx`.
6. **Existing farm mapping**: all previously built automatic/manual geometry, images, GPS and feeding schedules remain in the codebase; existing regression tests stay present.
7. **Browser QA**: existing Playwright script adjusted for the new AquaSim controls, price event, saved scenarios and corrected feeding-status selector.

## Test evidence in this execution environment

- `python -m pytest -q backend/tests`: **95 passed**, including eight simulation tests and one audit-correction test (at source completion).
- Global TypeScript parser checked `GameSim.tsx`, `ExperienceApp.tsx`, `AquaticArt.tsx`, `FarmJournal.tsx`: **0 syntax diagnostics**.
- The production React bundle and browser end-to-end tests **were not run here**: npm registry dependencies were unavailable from this container. Previous Mac React build evidence is for **Milestone 1**, not for this newer release.

## Known gaps — do not call this final/production-ready

- Manual testing of AquaFarm edit/history and AquaSim navigation on real Mac Safari and Chromium is pending.
- The AquaSim weight and survival trajectories use **linear interpolation between user-entered assumptions**, not animal growth/health models verified in trials. Environmental color/aeration visuals are decorative.
- FCR accounting uses the average modeled survivors during each day multiplied by user-assumed weight gain and FCR. It does not model feed waste, maintenance needs, or individual death timings.
- Scenario feeding actions alter assumed feed/cost only; they do not create unsupported growth effects. Economic comparisons only compare arithmetic under declared inputs; not recommendations for real stocking, feed decisions or harvesting.
- The original frontend has existing lint warnings; this container did not re-run the full lint/build process against the modified release.
- Needs full 20-tank/30-day **browser** acceptance, production user testing, privacy/security review, and real-world model validation.
- Existing backend `AquaMentor` and passport are preserved, not overhauled in this focused update.

**Status:** Implemented development candidate for Milestone 2 / serious-game AquaSim; **not yet accepted** pending Mac browser verification.
