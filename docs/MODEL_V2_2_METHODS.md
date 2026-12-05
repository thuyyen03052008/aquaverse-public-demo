# AQUAVERSE V2.2 — Observations and financial what-if methods

This version introduces **descriptive observation analytics** and a **one-factor-at-a-time financial scenario stress test**. It does **not** train or fit a machine-learning model, predict biological performance, or determine species-specific safety thresholds.

## 1. Observation layer: farmer-entered data, read-only

API: `GET /api/cycles/{cycle_id}/observations/insights`.

Data are read from the existing SQLite journal tables. This route does not modify farm records or database schemas and uses the existing cycle-level authorization.

- Feed total: sum of recorded feed kilograms across entries in that production cycle. Dates without entries are **missing**, not necessarily zero feeding.
- Feed chart: the most recent 14 **recorded** dates, not necessarily the last 14 calendar dates. Entries on the same date are aggregated.
- Ledger cost: sum of entered `amount_vnd`; category grouping is displayed. The feed ledger cost comes from rows explicitly tagged `feed`. Feed kilograms do **not** automatically generate a cost, preventing possible double-counting.
- Latest water record: reports the latest entered values with its date. **No safety judgment** is issued, and TAN is not interchangeable with un-ionized NH3.
- Latest growth sample: recorded mean weight and sample count. Sampling count is **not** the stock survival count.
- Observed weight-change rate: `(latest mean weight − previous mean weight from a distinct earlier sample date) / days between sample dates`. Multiple records on the latest date use the latest entered record; earlier comparator is the latest record from a preceding day. This arithmetic is not a forecast or growth curve.
- Apparent/economic FCR: **not computed**, because accurate denominator biomass gains and mortality/harvest information are not available in this journal structure. It returns `null` rather than a fabricated ratio.

## 2. Scenario financial arithmetic (existing v1 convention)

Preserved baseline formula:

- Surviving animals = stocked count × assumed survival fraction.
- Harvest biomass = surviving animals × assumed average harvest weight (kg).
- Survivor biomass gain = surviving animals × (assumed harvest weight − starting weight) (kg).
- Assumed feed = survivor biomass gain × assumed FCR.
- Total estimated cost = calculated feed cost + seed cost + manually entered operating and testing costs.
- Estimated balance = assumed revenue − estimated cost.
- Break-even selling price = total estimated cost / assumed harvest biomass (if non-zero).

**Known limitation:** The assumed FCR applies to biomass gain of animals surviving to harvest. Feed eaten by animals dying before harvest is not modeled. This convention can materially understate actual feed use. The journal ledger and scenario costs are **not combined** automatically; the user must reconcile assumptions with their own records to avoid double-counting. Results remain hypothetical, not calibrated biological forecasts.

For definitions and factors affecting FCR, see FAO training resources:
- [FAO — Feeding and feed conversion ratio](https://www.fao.org/4/S4314E/s4314e03.htm)
- [FAO — Management for freshwater fish culture](https://www.fao.org/fishery/docs/CDrom/FAO_Training/FAO_Training/General/x6709e/x6709e10.htm)

## 3. One-factor financial sensitivity (new V2.2)

API: `POST /api/cycles/{cycle_id}/decision/sensitivity` with `assumptions` and `shock_percent` (1–50, default 10).

For each of four factors — selling price, feed price, assumed FCR and assumed survival — calculate **two independent hypothetical variations** by multiplying the original assumption by `(1−shock)` and `(1+shock)`. Only one parameter changes per calculation. Survival is capped at 100%; monetary parameters are rounded to whole VND (ROUND_HALF_UP). All other assumptions stay fixed. Return baseline, low/high balances and differences to baseline. There is **no stochastic distribution** and **no confidence interval**.

This tool shows the direction/magnitude of financial sensitivity under assumptions, not which intervention is biologically safe or likely.

## 4. API examples

`GET /api/cycles/1/observations/insights`

`POST /api/cycles/1/decision/sensitivity`:

```json
{
  "assumptions": {
    "starting_avg_weight_g": 10,
    "harvest_avg_weight_g": 110,
    "survival_percent": 80,
    "fcr_assumed": 1.5,
    "feed_price_vnd_per_kg": 20000,
    "seed_price_vnd_per_animal": 1000,
    "other_cost_vnd": 50000,
    "quality_cost_vnd": 0,
    "selling_price_vnd_per_kg": 100000
  },
  "shock_percent": 10
}
```

Example input values are **synthetic demonstration assumptions**, not eel husbandry recommendations or local market prices.

## 5. Verification and readiness

- Model arithmetic verified in `backend/tests/test_model_v22.py`, including reference values, stress directions, clamping, date grouping, latest growth-sample selection, and access without a cookie.
- Original backend tests remain applicable; run `RUN_MODEL_TESTS.command` after the Mac launch creates `.venv`.
- Source TSX and CSS were modified to display observations in AquaFarm and AquaDecision, and stress-test results within AquaDecision.
- Frontend Vite production build and Safari/Chromium E2E **must be executed on the Mac** if the development environment cannot fetch NPM dependencies. Never treat a previously compiled `dist` asset as evidence that this new interface was built.
- This is a **local exploratory engineering prototype**, not suitable for real husbandry decisions or public deployment.
