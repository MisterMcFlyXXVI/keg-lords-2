---
name: canvas-pixel-gate
description: "Visual verification gate for canvas renders and sprite sheets before shipping changes."
---

# Canvas Pixel Gate

Run this gate before finishing any visual or gameplay PR, and after every sprite bake, canvas change, or HUD change. A build or syntax check does not replace this gate.

## Visual checks

- **Valid color diversity.** Inspect rendered frames and sheets. Reject blank, single-color, grey-box/placeholder, or solid-magenta (`#ff00ff`) frames. Every intended frame must show the expected art, readable shapes, and HUD elements.
- **Intact HUD visibility.** Confirm the HUD, prompts, labels, and controls are visible, legible, and inside the viewport in both `390x844` portrait and `844x390` landscape. No overlay may cover a control the player needs, and no open overlay may lose its close path.
- **Clean alpha and chroma edges.** Check frames/sheets at 1:1 over both dark and light ocean backgrounds. Look for magenta chroma-key fringe, white boxes, dark halos, hard rectangular cutouts, and stale pixels. For `#ff00ff` keyed art, verify zero magenta pixels and zero purple halo pixels on the final composite. Transparent margins must match the locked master bounding box so frames do not jitter or auto-crop.
- **Aligned layers.** Confirm the 480x320 buffer, scenic canvas layer, hit regions, and DOM controls still share the same rect at tested viewports, with no clipping or horizontal overflow.
- **Distinct, readable frames.** Confirm every frame in a strip differs as intended, frame order matches the loop, and the last frame leads cleanly back to the first.

## State guards

Verify all `G.state` guards block or allow canvas taps correctly in each view. Test both the allow case and the block case.

- **Intro and wake-up:** states such as `intro` and `wake` route taps only to the intended intro controls (`SKIP`, `RETRY`, `EXIT TO SEA`, or the current intro prompt). Taps must not fall through to sailing, combat, or island hotspots.
- **Sailing:** taps route only in `G.mode === 'sail'` with `G.state === 'play'`, and reach the intended sail HUD/controls. When `G.state` is not `play` (dialog, shop, tavern, tally, voyage, crew, map, deck, battle, stage, and so on), sailing taps must be blocked or routed only to the active overlay.
- **Combat and stages:** in `battle` and `stage`, taps go only to `Battle.handleTap` / `Stages.handleTap`. They must not leak into sailing or diorama hotspots. Other non-play states such as `deck`, `dialog`, `extra`, `cinematic`, and `voyagelog` must handle their own taps or ignore them.
- **Island diorama:** diorama taps route only when `G.mode === 'diorama' && G.state === 'play'`, and when the diorama is active (for example `handleTap` → `IslandDiorama.tap`). During intro, or while a diorama challenge, minigame, journal, shop, or other overlay is open, taps must go only to that active layer. Pins, secrets, and buttons must keep the `44x44` CSS px hit target from `web-design-guidelines`.
- **No bypass:** confirm keyboard focus, A/B presses, or open overlays cannot bypass a blocked tap guard or trigger a hidden background control.

## Evidence to report

- State which viewports, states, frames, and sprite sheets you checked and what you observed.
- If you could not run a real browser, iOS Safari, or Blender bake, say so and name the exact check the user should run. Never claim visual correctness from a build alone.
