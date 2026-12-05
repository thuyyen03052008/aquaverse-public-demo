# AquaDecision calculation scope

AquaDecision currently computes deterministic arithmetic from user-supplied scenario assumptions. It is a comparison aid, not an eel-growth, survival, FCR, or harvest forecast validated against farm observations.

The engine accepts stocking count, starting and harvest average weights, assumed survival, FCR, feed/seed/other/quality cost, and selling price. Unit conversions and output fields are implemented in `backend/app/decision_engine.py`; saved scenarios persist both the input assumptions and a frozen result with an engine version. Actual harvest/outcome entries are stored separately and compared against that frozen scenario.

The calculation currently uses assumed harvest weight and survival to estimate harvest biomass, then derives feed and economic values from the chosen assumptions. FCR convention and mortality/feed accounting must be reviewed against an independently verified reference workbook before scientific or operational claims. No independent numerical cross-validation was run for this release. UI labels should continue to call these values assumptions/estimates, not predictions.
