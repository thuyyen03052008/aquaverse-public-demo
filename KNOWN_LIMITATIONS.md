# AQUAVERSE REDESIGNED — Known limitations

1. **Frontend build unverified:** npm dependency installation blocked by the tool environment's DNS/network. Old `frontend/dist` is NOT a build of redesigned code; only build on macOS (or another machine with npm registry) can serve the new UI.
2. **Browser/mobile/Safari not run:** no real React screenshots or 2D scene performance measurements. Browser QA script is supplied but unexecuted.
3. **RAG scope:** existing evidence retrieval is strongest for eel and is not a broad, evaluated multi-species RAG model. Generative answer synthesis requires authorized LLM configuration. Do not call it fully personalized generative AI without that configuration.
4. **Growth simulation is assumptions-based:** it reuses financial scenario formula, does not biologically simulate age-dependent growth or validate species-specific survival. Controls for feeding particles/aeration are educational visuals only.
5. **FCR feed budget:** existing economic calculation excludes feeding costs incurred for animals dying before harvest; forecasts may understate true feed expense.
6. **Fish/shrimp support:** visual characters and basic scenario/record features are present, but specialized biology and research-supported species-specific rules are not validated.
7. **Digital farm map (new development candidate):** auto grid, free drag/resize, reference photo and map pin/GPS are implemented at source/API level, but full frontend build and browser touch testing are not complete. Reference photos are NOT automatically georeferenced to GPS boundaries; OSM tiles require connectivity and are for visual local use.
8. **No live IoT/water sensors:** observations entered by the user; do not infer water safety from absent measurements.
9. **Stock passport:** represents a farmed cohort/production cycle, not an identifiable animal unless individual identity exists. PDF is a self-declaration, not government/third-party certification.
10. **PDF fonts:** requires an appropriate Unicode Vietnamese TrueType font already installed on the host. macOS system paths are probed; specific Mac configuration unverified. No font files included.
11. **Demo data:** Synthetic data must be separately seeded and is never evidence from real farmers. `CREATE_FINAL_DEMO.command` requires explicit confirmation.
12. **Deployment:** local guest/auto-login is loopback-only and should never be exposed directly on public Internet. Public authentication/security review is outstanding.
13. **UX polish:** Core navigation and 4 area shells implemented, but PDF's style and legacy chat interior are functional rather than reference-quality design; would benefit from final graphical review.

**Do not represent this build as 100% finished.** Product readiness requires the blocked acceptance checks to be run and defects resolved.

14. **Google Maps/geocoding:** Google Maps integration requires an authorized API key and billing. Current source supports interactive OpenStreetMap tile map and manual/GPS coordinates but not address-name search or drone georeferencing.
15. **Mac synchronization:** Not performed; no runtime access to the user's personal Downloads or Desktop SQLite.
