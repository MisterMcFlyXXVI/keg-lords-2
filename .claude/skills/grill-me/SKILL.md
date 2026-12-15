---
name: grill-me
description: "Mandatory pre-flight check before multi-step edits, intro rewrites, asset migrations, or gameplay system changes."
---

# Grill Me

Use this skill FIRST for multi-step changes, intro rewrites, asset migrations, or gameplay system changes. It is a gate, not a brainstorming session.

## Non-negotiable rules

- Never write code or delete assets on a multi-part request until ambiguity is resolved.
- Ask 3–5 numbered, specific questions before touching any file. Make each question concrete to the request; do not ask vague "any preferences?" questions.
- Cover every topic below. If the user's request already answers a topic explicitly, confirm it in one line instead of asking an open question. If it is unclear, ask.
  1. **Exact asset filenames and paths:** which `maps/<slug>/` folders, `ground.png` / `source.jpeg` files, and sprite sheets are in scope? What are the exact output filenames?
  2. **State guards:** should new or changed canvas taps route only when `G.state === 'play'`? When relevant, which `G.mode` (`sail`, `diorama`) applies, and which intro, overlay, combat, or island views must block taps?
  3. **`sw.js` cache bump:** should this change bump `CACHE` in `sw.js` (for example `keg-lords-v154` to `keg-lords-v155`), and should new runtime assets be added to `ASSETS`?
  4. **Legacy cleanup:** should legacy raster/pixel fallbacks (`RasterIsland`, old generated island assets, procedural fallbacks) be deleted, kept, or disabled?
  5. **Scope and acceptance:** which files may change, which files must stay untouched, and what proves completion (specific viewports, sprite sheets, test scripts, or audit commands)?
- Wait for the user's explicit answers before modifying files. Do not assume defaults, start "prep" edits, or delete assets while waiting.
- After the answers arrive, restate the resolved decisions in one short paragraph, then apply the other routed skills (`anti-ui-slop`, `web-design-guidelines`, `sprite-forge`, `bpy-sprite-baker`, `canvas-pixel-gate`) as needed.
- If the user replies without answering a material question, ask once more for that decision. Continue only when they answer it or explicitly waive it.

## When not to use

- Skip the question round only for a single, small, unambiguous request with no asset path, state guard, or cache decision. The other routing rules still apply.
