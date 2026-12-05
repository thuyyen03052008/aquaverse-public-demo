# AQUAVERSE V2.3 — Methodology and scientific boundaries

## Scope

**Function:** exploratory trend in the **mean weight of sampled animals**, measured in grams per sampled animal (g/con). This is **NOT** a species-calibrated eel growth model, a fitted animal-level model, a survival model, or a livestock biomass forecast. It does not infer actual FCR, water safety, feed requirements, disease probability, or harvest timing.

**Input:** existing SQLite `growth_samples` rows from a user-authorized production cycle; `recorded_on`, `avg_weight_g`, `sample_count`. `sample_count` is displayed for provenance only; it is **not** used as survival population or statistical precision. One recorded mean per distinct day is retained; when duplicates exist, the last database row for that date wins. Future-dated samples are excluded.

## Estimation (transparent deterministic OLS)

With unique sample dates indexed by `i`, define:

- `t_i`: whole calendar days elapsed since the first included sampling date;
- `w_i`: farmer-entered mean weight in g/con for that date.

Ordinary least squares on sample-day means:

```
w_hat(t) = alpha + beta * t
beta = Σ[(t_i - mean(t)) (w_i - mean(w))] / Σ[(t_i - mean(t))²]
alpha = mean(w) - beta * mean(t)
```

Each distinct sampling date has **equal weight**. This is a simple line, not a mechanistic or nonlinear biological growth curve. Linear fit may fail on a plateau, disease event, changed sampling protocol, or rapid life-stage transition.

## Chronological backtest

A backtest is available only if at least **six distinct dated samples** span **14 calendar days**. For observations `i = 4, ..., n` (1-based):

1. Train on dates `1..i−1` only (minimum three observations).
2. Predict the next recorded date using OLS.
3. Compare with recorded mean weight for that date.
4. Compare with a persistence baseline: the mean weight from the immediately prior sampled date.

Calculate:

```
MAE_linear = mean(abs(linear_predicted - actual))
RMSE_linear = sqrt(mean(abs(linear_predicted - actual)²))
MAE_baseline = mean(abs(previous_observed - actual))
```

Reported backtest errors are **not** an independent farm-to-farm evaluation. They do not define a confidence interval or guarantee prospective accuracy. Backtest steps can have unequal gaps; the response exposes the largest tested gap.

## Gated experimental extrapolation

A future numerical projection is displayed only when all conditions hold:

- At least 6 distinct sampling dates spanning 14+ days.
- At least 3 rolling backtest predictions.
- The most recent included sample is no older than 30 days (`STALE_DAYS` is an **information freshness policy**, not a species husbandry threshold).
- Fitted trend coefficient is strictly positive.
- Linear MAE is strictly less than persistence MAE.
- Requested extrapolation horizon is within **1–14 days** and no longer than the largest gap represented in rolling backtests.
- Predicted sample mean is positive.

If any criterion fails, **do not show a numeric future estimate**. Show the observed trend/backtest if available and clear Vietnamese reason(s). The numeric future point, if shown, is an **experimental linear extrapolation**, not a validated biological forecast.

## Key limitations and failure modes

- Different sampled individuals across dates can alter mean weight without reflecting the growth of the same animals.
- Source samples are user-entered and may contain measurement or transcription error.
- Last-write-wins for duplicate dates does not aggregate independent replicate samples; this rule is disclosed in the UI.
- No sex, stage, water/temperature, feed, stress, mortality, sensor/calibration, or animal-specific effects are modeled.
- Conditions and weights can change nonlinearly; a positive OLS slope does not establish future growth.
- Error measured within one cycle does not establish transfer validity to another species or farm.
- No verified fish/shrimp/eel calibration datasets, standardized growth parameters, or expert-reviewed aquaculture thresholds were used.
- This module is generic time-series descriptive analysis and **must not be used as husbandry guidance**.

## Version / API

- Algorithm: `transparent_linear_sample_trend_v2_3`
- Endpoint: `GET /api/cycles/{cycle_id}/growth/model?horizon_days=7`
- Owner checks: inherited from the AquaFarm journal router (`authorize_resource`)
- Response: `GrowthModelReport` including `observed_points`, `backtest_points`, `projection | null`, MAE/RMSE, readiness flags, provenance, and disclaimer.
- Side effects: **none**. No database schema migration.

## Test evidence

`backend/tests/test_growth_model_v23.py` covers an exact linear benchmark, sparse samples, future-dated and duplicate records, stale inputs, negative slopes, regression worse than naive baseline, untested horizon, invalid parameters, session/ownership checks, and read-only behavior. See `TEST_REPORT.md` for executed results and frontend build limitations.
