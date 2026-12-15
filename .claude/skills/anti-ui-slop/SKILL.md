---
name: anti-ui-slop
description: "Enforces Keg Lords 32-bit GBA / hand-painted pirate aesthetic and prevents generic AI UI defaults or mixed art styles."
---

# Anti UI Slop

Apply this skill to every UI, HUD, icon, palette, menu, and island art change. The target is Keg Lords' 32-bit GBA / hand-painted pirate look: warm brass and bone over tarnished steel, crisp silhouettes, deliberate pixels, and no generic AI interface gloss.

## Mandatory rules

- **Zero Unicode emojis anywhere in UI, HUD, or menus.** Use custom pixel, SVG, or canvas icons only. Never place an emoji in HTML, canvas `fillText`, toasts, titles, dialogue, or button labels. Draw, bake, or reuse project icon art such as `assets/ui-pins.png`.
- **Enforce the palette tokens:** brass `#d4a84f`, bone ivory `#efe3c6`, and tarnished steel `#9aa7b2`. Use derived shades and tints of these tokens for surfaces, borders, labels, and highlights. Do not replace them with purple/indigo gradients, neon cyan, pure black overlays, default blue links, glassmorphism, or glossy stock-style cards.
- **Never leave legacy pixelated/raster island art active once final art is loaded.** Remove, disable, or gate off `RasterIsland`, old generated island assets, and procedural fallbacks when the final `maps/<slug>/ground.png` chart is available. Do not add a new legacy fallback. The boat, islands, HUD, and menus must read as one coherent art style.
- **Ensure `#ff00ff` chroma keying leaves zero magenta fringe against ocean tiles.** Key and despill sprite/tile edges, then check the composite at 1:1 over both dark and light ocean backgrounds. Reject any sprite with solid magenta pixels, purple halos, or pink edge pixels.
- Keep iconography and HUD drawing consistent with the existing 480x320 GBA buffer: hard ink outlines (`#14100d` or the established outline token), stepped/dithered shading where gradients are needed, and shapes sized for the existing HUD weight. Do not add blur filters, photographic textures, or a new visual language for one widget.
- When unsure, copy the treatment of the nearest existing pirate/GBA screen instead of inventing a new style.

## Checks before finishing

- Search edited UI, HUD, menu, and canvas code for Unicode emoji characters. The result must be zero.
- Search for `RasterIsland` and old generated-island references. No legacy fallback may be active after final art loads.
- Confirm the palette-bearing surfaces use `#d4a84f`, `#efe3c6`, and `#9aa7b2` (or their derived shades/tints).
- Inspect key frames and sprites over ocean backgrounds for dark halos, white boxes, pink fringe, clipping, or mixed art styles. Record what you inspected.
