## Mandatory Skill Routing

ALWAYS check `.claude/skills/` before editing code, UI, maps, or sprites—even when the user does not type a `/skill` slash command. Read the matching `SKILL.md` in full before making changes.

- **Multi-step changes, intro rewrites, or asset migrations** -> obey `.claude/skills/grill-me/SKILL.md` FIRST: ask 3–5 clarifying questions and wait for the answers before editing.
- **Any UI, HUD, icon, palette, or island art work** -> obey `.claude/skills/anti-ui-slop/SKILL.md`: zero emojis, the `#d4a84f` / `#efe3c6` / `#9aa7b2` palette, and zero legacy `RasterIsland` / old pixelated island fallbacks.
- **Any HTML, CSS, JS, touch control, or `sw.js` edit** -> obey `.claude/skills/web-design-guidelines/SKILL.md`: `44x44` CSS px hitboxes, verify at `390x844` and `844x390`, bump the `sw.js` cache version, and run `node --check` on every edited JS file.
- **Any ship cosmetic, animation loop, particle/water FX, or diorama caching** -> obey `.claude/skills/sprite-forge/SKILL.md`: 3-layer modular ship cosmetics, locked master pivot and dimensions, 3–6 frame loops, and 2D canvas FX over static hero art.
- **Any request for new animated sprites (ships turning, Kraken, Megalodon, waves)** -> obey `.claude/skills/bpy-sprite-baker/SKILL.md`: write `scripts/bpy/*.py` and trigger or prepare the headless Blender GitHub Action.
- **Before finishing any visual or gameplay PR** -> obey `.claude/skills/canvas-pixel-gate/SKILL.md`: verify clean alpha/chroma edges, no blank/grey-box/magenta frames, and valid `G.state` tap guards.
