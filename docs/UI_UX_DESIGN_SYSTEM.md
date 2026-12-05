# AQUAVERSE 2D UX design system

**Visual intention:** underwater-inspired, premium yet friendly, Vietnamese-first. Main navigation: Landing / Farm / Mô phỏng / AI Mentor / Hồ sơ. No extra feature menu.

**Palette:** dark maritime teal, turquoise water, evergreen, warm off-white, light mint; implemented in `frontend/src/experience.css` via scoped `.av-*` classes.

**Visual system:** full-bleed layered aquatic hero, real moving original vector characters, scene-based farm navigation and compact context panel. Hover/tap pond opens records; buttons move pond positions persistently; form inputs are contextual.

**Responsive:** desktop top nav and grid, mobile bottom nav, stacked scene and detail; media queries in CSS. Real browser testing not completed here; inspect 390px, 768px and 1440px with Playwright runner.

**Accessibility:** textual navigation labels, semantic button for each pond, ARIA label on scene, reduced-motion CSS, semantic form labels. Automated WCAG audit not completed.

**Reference:** `APPROVED_UI_REFERENCE.png` is the earlier agreed illustrative design proposal. It is a guide, not a screenshot proving a running site.
