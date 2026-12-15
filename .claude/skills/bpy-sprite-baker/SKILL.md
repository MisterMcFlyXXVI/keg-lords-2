---
name: bpy-sprite-baker
description: "Generates deterministic, angle-locked 2D sprite sheets from headless Blender Python (`bpy`) scripts via GitHub Actions."
---

# bpy Sprite Baker

Use this skill when a request needs new animated sprites (ships turning, Kraken, Megalodon, waves, or similar). Author the Blender generator, then bake lightweight PNG sheets with the headless GitHub Action so the mobile PWA has zero 3D runtime overhead.

## Mandatory rules

- Write standalone `scripts/bpy/*.py` scripts compatible with `blender --background --python <script>`. A script must run from a clean checkout with no manual Blender UI steps, add-ons, external textures, or local absolute paths.
- Lock an orthographic camera at Keg Lords' exact projection angle. Use one fixed camera, target, and ortho scale for the whole strip. Do not animate the camera or auto-frame individual frames.
- Use flat or cel-shaded toon materials with crisp ink outlines. Avoid generic smooth PBR shading, glossy specular blobs, blur, and noisy textures. Keep colors on the Keg Lords tokens (`#d4a84f`, `#efe3c6`, `#9aa7b2` plus controlled accents and ink outlines).
- Render transparent PNG frames at fixed cell dimensions (for example `64x64` or `128x128` per frame) with `film_transparent` and RGBA output. Lock the shared bounding box and anchor pivot across every frame; never auto-crop or resize individual frames to their own alpha bounds.
- Use dedicated 3–6 frame loops per action. Loops must close cleanly; never play an attack/submerge loop backward to fake recovery.
- Output contact sheets and horizontal sprite strips into `assets/sprites/baked/` so the mobile PWA loads lightweight PNG sheets with zero 3D runtime overhead. Do not ship `.blend` files, 3D models, or Blender runtime code to the browser.

## Workflow contract (`.github/workflows/bake-sprites.yml`)

- Trigger: `workflow_dispatch` with input `script_path`, a file under `scripts/bpy/` (default `scripts/bpy/example_wake_buoy.py`). The slug is the script basename without `.py` and must use lowercase letters, digits, `_`, or `-`.
- The action passes `KEG_SPRITE_FRAMES_DIR` and `KEG_SPRITE_SLUG` to the Blender process. Read `KEG_SPRITE_FRAMES_DIR` when set, clear stale `frame_*.png` files there, and write zero-padded frames named `frame_000.png`, `frame_001.png`, and so on. With no env override, use a local frames folder.
- The action runs `blender --background --python "$SCRIPT_PATH"` on Ubuntu, then packs `frame_*.png` with Python Pillow into:
  - `assets/sprites/baked/<slug>-strip.png` — horizontal strip, cell width × frame count
  - `assets/sprites/baked/<slug>-contact.png` — labelled contact sheet on a dark ocean tone
  and commits both PNGs back to the dispatched branch.
- The packer fails and commits nothing if there are fewer than 2 frames, if frame sizes differ, or if a frame is fully transparent. Fix the script and re-run the action.
- Keep output deterministic: fixed seed, samples, camera, frame count, loop phases, and no time- or random-based variation.

## Checklist for a new sprite

1. Start from `scripts/bpy/example_wake_buoy.py` for the locked orthographic camera, cel/toon material helper, transparent render settings, env-driven output directory, and 4-frame loop export.
2. Set the camera, cell size, frame count, anchor, and loop phases explicitly. Keep the loop seamless.
3. Run locally when Blender is available:
   `KEG_SPRITE_FRAMES_DIR=/tmp/keg-frames blender --background --python scripts/bpy/<name>.py`
4. Trigger or prepare the headless GitHub Action with `script_path: scripts/bpy/<name>.py`, then pull/download the committed sheets from `assets/sprites/baked/`.
5. Inspect the contact sheet and strip, then apply `canvas-pixel-gate` before shipping. If a new sheet becomes a runtime asset, add it to `sw.js` `ASSETS` and bump the cache as required by `web-design-guidelines`.
