---
name: web-design-guidelines
description: "Enforces iOS Safari PWA responsiveness, 44px touch targets, and service-worker cache hygiene."
---

# Web Design Guidelines

Apply this skill to every HTML, CSS, JS, touch-control, or `sw.js` edit in the Keg Lords PWA.

## Mandatory rules

- **Crisp art, real hit areas.** Render visual sprites at crisp native scale using the sampling mode the surface needs: nearest-neighbor for pixel art, native-resolution sampling for hand-painted charts. Never shrink the art to create a tap target. Enforce a minimum `44x44` CSS px interactive hit area on every pin, secret, `SKIP` button, HUD button, D-pad cell, sheet row, and control. Measure the hit region from the live canvas rect or DOM box; the visible sprite may be smaller, but the tappable region must be at least `44x44` CSS px. When hit regions overlap, keep exact hits first and resolve expanded hits predictably.
- **Fit both phone orientations.** Verify zero clipping and zero horizontal overflow at `390x844` portrait and `844x390` landscape. Check the top bar, bottom hints, intro `SKIP`, chart HUD, sheets, dialogs, shop, tavern, journal, map, and account modal. No label, button, or canvas hotspot may leave the viewport, overlap another control, or hide the only close path.
- **Bump the service-worker cache on every runtime change.** Always bump `CACHE` in `sw.js` whenever JS, CSS, HTML, or map/sprite assets change (for example `keg-lords-v154` to `keg-lords-v155`). Add new runtime assets to `ASSETS` so iOS Safari can load the app shell offline. Do not cache Supabase traffic.
- **Check every edited script.** Run `node --check` on all edited `.js` and `.mjs` files before committing. Fix every syntax error; do not commit unchecked scripts.
- **Respect iOS Safari PWA limits.** Use touch/pointer events safely, avoid hover-only interactions, retry audio unlock on a trusted gesture when needed, and keep safe-area/inset handling consistent with `index.html`. Do not introduce APIs that iOS Safari lacks or rely on fragile viewport units for critical controls.
- **Keep overlays and input layers exclusive.** When an overlay, minigame, or modal is open, it owns taps and close paths. A background HUD cluster or hidden button must not steal taps from the active layer.

## Checks before finishing

- Measure pins, secrets, `SKIP`, HUD buttons, and controls at both `390x844` and `844x390`; confirm each interactive region is at least `44x44` CSS px and the document has no horizontal overflow.
- Confirm `sw.js` has a new cache version and any new runtime asset is listed in `ASSETS`.
- Run `node --check` on every edited JS file and report the result.
