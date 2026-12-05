# AquaSim assumption timeline — scope and equations

This engine is designed for a transparent *what-if* serious game. It does not claim scientific calibration for eel, fish or shrimp.

Given initial animals `N0`, assumed final survival fraction `s`, duration `D` days, initial and target weights `w0` and `wD` (g/animal):

- At day `t`, survivors `N(t) = N0 × (1 − (1−s) × t/D)`.
- Average assumed weight `w(t) = w0 + (wD−w0) × t/D`.
- Biomass `B(t) = N(t) × w(t) / 1000` kg.
- During day `t`, approximate modeled feed `F_t = [(N(t−1)+N(t))/2] × [(wD−w0)/D] × FCR / 1000` kg, only for nonnegative weight gain.
- Cumulative feed is `ΣF_t` plus explicitly selected extra-feeding actions. Each extra-feeding action adds its chosen quantity to feed and cost on the specified simulated day but **never** automatically causes additional growth. Feed expense is `Σ(F_t × price_t)`, where a simulated price event changes `price_t` from its selected day onward.
- Seed cost is `N0 × seed_price` at day zero. Assumed other costs accumulate linearly as `other_cost × t/D`.
- Total cost = seed + feed expense + prorated other cost.
- Estimated revenue if harvested at day `t` = `B(t) × selling_price`.
- Estimated balance = revenue − total cost.

**Important limits:** The FCR method is *not* a calibrated feed model and excludes feed maintenance, waste, and detailed mortality timing. Animals shown in the 2D scene are representative symbols; scale follows the stated weight assumption, not empirical growth. Price events are user-created hypotheses, not market intelligence. Water readings and diagnostic interventions are intentionally excluded from dynamic prediction.

No scenario modifies `feeding_records`, `water_quality_records`, `growth_samples` or `expense_records`. Saving a scenario writes only to `saved_game_scenarios`.
