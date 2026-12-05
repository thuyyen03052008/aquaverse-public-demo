# Editable 2D animation system

## Original vector components
- `frontend/src/AquaticArt.tsx`: `Farmer`, `Eel`, `Fish`, `Shrimp`, `MentorMascot`, `Animal`, `AquaticScene`.
- CSS-scoped movement in `frontend/src/experience.css`: swimming, gentle bob, waving farmer hand, floating bubbles, water/grass motion, mascot eye animation.
- Species-specific simulator: appropriate aquatic animal per selected scene; feed amount controls visible particles; aeration controls visual bubbles.

## Honest scope
This is **educational scene animation**, not a digital twin, game engine with modeled ecology, or observed animal movement. Changes in graphics are not evidence of real biological effects.

## Performance and accessibility
Animations use CSS transforms where practical, plus a React interval for the illustrated day timeline. Reduced-motion media query disables transitions/animations. Renderer-level FPS and memory profiling on Safari and mobile has NOT been executed.

## Asset ownership
SVG characters are hand-authored original vector sources within this project; no external copyrighted characters or external font files are bundled.
