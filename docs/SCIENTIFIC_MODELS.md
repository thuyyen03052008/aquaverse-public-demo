# Modeling limitations and equations

Scenario preview calls existing `compute_scenario(...)` with user-defined inputs: stocked count `N`, initial mean weight `w0`, target harvest mean weight `wh`, assumed survival fraction `s`, feed conversion assumption `FCR`, unit prices, and operating cost.

- Assumed harvest biomass (kg): `N * s * wh / 1000` (with weight in grams).
- Starting biomass for assumed survivors: `N * s * w0 / 1000`.
- Approximate target biomass gain: harvest biomass minus that survivors' starting biomass.
- Assumed feed: nonnegative target biomass gain multiplied by assumed FCR.
- Estimated revenue: harvest biomass × assumed selling price.
- Estimated costs: feed + seed + other costs, per current model implementation.
- Assumed balance: estimated revenue minus estimated costs.

**Major limitation:** The simple feed model ignores feed consumed by animals that die before harvest. It can underestimate total feed cost. It is not a biologically calibrated predictor and does not model disease or water quality.

The previous V2.3 model retains data-readiness checks, chronological backtesting and refusal of unsupported extrapolation. The new simulator does not interpret these as validation of live growth outcomes.

No claims of real-world biological forecast accuracy, survival prediction accuracy, disease prediction or water-quality safety are made.
