---
name: sprite-forge
description: "Standards for modular ship layers, master-locked sprite animations, and 2D canvas shader/particle FX."
---

# Sprite Forge

Apply this skill to ship cosmetics, animation loops, particle/water FX, and island diorama caching.

## Mandatory standards

1. **Three-layer modular ship cosmetics.** Separate every ship cosmetic into 3 distinct layers:
   - Layer 1: **Hull**
   - Layer 2: **Equipment** (wheel, capstan, cannons)
   - Layer 3: **Sails & Figurehead**
   Compose the layers against one shared alignment. A cosmetic change must not redraw or shift unrelated layers, and the layers must not be flattened into one fixed sprite for all ships.
2. **Lock a single master still.** Pick one master still and one shared bounding box and anchor pivot for every frame of an animation. Every frame keeps the same cell dimensions, camera, pivot, baseline, and transparent margins. Never auto-crop or resize individual frames to their own alpha bounds; that causes jitter and drift between frames.
3. **Use dedicated 3–6 frame loops.** Each action gets its own 3–6 frame loop: for example idle, furled, turn-port, turn-starboard, attack, submerge, or recovery. Never play an attack or submerge loop backward to fake recovery. If recovery needs animation, author a separate recovery loop. Loops must close cleanly, with the last frame leading back into the first without a pop or pivot jump.
4. **Pair static hero/island art with procedural 2D canvas FX.** Use wake ribbons, wave shimmer, cannon smoke, sail sway, spray, and glints drawn in canvas over static hero and island art instead of redrawing or rebaking the static background every frame. Draw FX in the existing 2D canvas pass, keep particle pools bounded, and avoid per-frame allocations in hot loops.
5. **Bound diorama memory to the current island plus one previous island.** Keep at most 2 decoded charts. When a new island loads, evict the older chart, clear its image reference/source, and zero any offscreen mip canvases so memory cannot grow across a voyage. Report the live cache set if the layer exposes cache diagnostics.
6. **Check the animation before shipping.** Inspect every frame at 1:1 over dark and light ocean backgrounds for jitter, clipping, seams, edge halos, and wrong-layer overlaps. For new baked sprites, follow `bpy-sprite-baker`; before finishing, run `canvas-pixel-gate`.

## Do not

- Do not auto-trim frames, normalize each frame to its own alpha bounds, or move the pivot mid-animation.
- Do not reverse an attack/submerge clip as a recovery loop.
- Do not merge the 3 ship layers into one flat asset.
- Do not add 3D runtime dependencies or per-frame static background rebakes to the mobile PWA.
