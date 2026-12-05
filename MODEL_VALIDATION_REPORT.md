# Mathematical and scientific validation — AQUAVERSE FINAL

**Verification date:** 2026-12-02. All outcomes below concern software-level calculations. The application is not a validated biological decision system.

## Preserved V2.3 capabilities

The growth model uses farmer-entered samples. It fits a statistical trend, performs chronological rolling backtests, evaluates MAE and RMSE, compares to a naive last-observation baseline, and withholds extrapolations where data are inadequate or the horizon exceeds validated intervals. These safeguards were not removed.

**Scientific limitation:** Samples are not representative whole-cohort biomass measurements. No scientifically calibrated species-specific growth, mortality, disease or production-yield model exists in this release.

## AquaDecision

The scenario model computes surviving cohort harvest mass and seed/feed/other costs. FCR is applied to surviving-cohort *biomass gain*, not total lifetime feeding. This can underestimate feed required if deaths occur after substantial feeding. Simulation outputs represent user assumptions, not reliable business forecasts. AquaFarm expense ledger is not silently counted twice.

## New AquaWater

Median and MAD-based statistical flags are arithmetic transformations of **entered observations**. No FAO source has been interpreted as a universal threshold. The model highlights possible measurement-review candidates only.

## New AquaInsight

Validated local parser tests confirm date and coordinate checks, missing-value handling, upstream errors, and historical-only metadata. No live NASA POWER request succeeded from the restricted execution environment, and no current weather reading was fabricated.

## External validation not completed

- No prospective farm dataset.
- No independent validation of water-quality thresholds for the selected eel stage.
- No blind, species-stratified predictive study.
- No official commercial decision accuracy study.

**Readiness classification:** software demonstration only.
