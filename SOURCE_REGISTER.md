# Source register — AQUAVERSE FINAL

Checked against public source pages during development on 2026-12-02. Links are cited for their specific scope and are NOT claims of farm-level validity.

| ID | Publisher | Source / link | Used for | NOT used for |
|---|---|---|---|---|
| NASA-POWER | NASA | https://power.larc.nasa.gov/docs/services/api/temporal/daily/ | Daily historical gridded meteorological API and parameter provenance | Live pond temperature, weather forecast, farm disease prediction |
| FAO-WATER | FAO | https://www.fao.org/4/T0555E/T0555E09.htm | General need for monitoring water quality | Automatic species-specific safety thresholds |
| FAO-CHEMISTRY | FAO | https://www.fao.org/4/ac175e/ac175e00.htm | Water chemistry context | Independent threshold validation for swamp eel |
| FISHBASE-ALBUS | FishBase | https://www.fishbase.org/summary/Monopterus_albus.html | Introductory taxonomy of *Monopterus albus* | Proving prevalence in Vietnam |
| WORMS-MARMORATA | WoRMS | https://www.marinespecies.org/aphia.php?id=217457&p=taxdetails | Introductory taxonomy of *Anguilla marmorata* | Husbandry recommendations for swamp eel |

Additional eel-research sources exist in `backend/knowledge/eel_sources.json` and have separate metadata/review controls. They were inherited from V2.3; no blanket independent verification of every imported passage is claimed.

### Missing evidence

- No controlled biological growth/calibration dataset suitable for eel survival or harvest prediction.
- No verified current aquaculture commodity price feed.
- No local pond sensor feed or salinity intrusion time series.
- No third-party audit proving traceability records or certificates.

The application uses assumptions or explicitly explains the missing data rather than manufacturing these outputs.
