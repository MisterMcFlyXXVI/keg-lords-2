# Track 3 — Sprite, Portrait & Ship Polish Audit

**Baseline:** `61851c3` on `origin/main` (`sw.js` = `keg-lords-v205`)  
**Branch:** `freebuff/9f08a1b5a40ac95862a1cb14`  
**Scope:** Report-first inventory of ship liveries, player/NPC bust overlays, modular monster/deck/event art, and K-11 restoration stage visuals; then safe, non-destructive wiring polish using only existing repository assets.  
**Guardrails:** Passes 1–4 were not reconsidered. `supabase/*` was not modified. No `maps/*/ground.png` dimensions or alpha masks were changed. No missing raster art was fabricated.

---

## 1. Inventory: wired vs. missing

### Ship liveries 8–9 and hull/sail/figurehead mappings — **wired**

Actual load order is `art.js` → `town.js` → `catalog.js` → `rewards.js` → `story.js`:

- `Art.LIVERIES` starts with **6** classic entries (`js/art.js`).
- `js/town.js` appends **4** collector entries at indices **6–9** (`KRAKENBONE`, `EMBERFORGE`, `ADMIRAL'S GILT`, `MOONWAKE SPECTRE`).
- `js/catalog.js` captures `base = Art.LIVERIES.length` (10) and appends **14** entries at indices **10–23** (`CASTAWAY BILGE RAT` … `ANGEL'S SHARE BARRELHOUSE`).
- `js/rewards.js` appends **5** reward liveries at runtime; `js/story.js` can append `GOLDEN RELIC SAILS`.

**Livery 8 and 9 are therefore `ADMIRAL'S GILT` and `MOONWAKE SPECTRE`.** (`ROYAL SOVEREIGN` and `CRIMSON SEA DOG` are catalog liveries 12 and 13.)

| Wiring | Status | Evidence |
| --- | --- | --- |
| Livery 8 / 9 data | Wired | `js/town.js` collector hulls + `SETS` (`set_admiral` uses hull 8, `set_spectre` uses hull 9) |
| Paid hull recolor | Wired | `RECOLOR = { 2, 3, 4, 6, 7, 8, 9 }` in `js/ship-raster.js`; `hullImage()` recolors warm timber pixels only |
| Sail / figurehead / fittings theme | Wired | `themeForLivery()` resolves `ADMIRAL'S GILT` → `sovereign`, `MOONWAKE SPECTRE` → `kraken`; `setsForSpec()` resolves each slot and falls back unset themed slots to `hullSet` |
| Shipwright `HULLS` shelf | Wired, no duplicates | `['hull_0'…'hull_4','hull_6'…'hull_9'].concat(X.hulls)` gives `hull_0–4`, `hull_6–23` once (`hull_5` is legend-only) |
| Themed 18 sets | Wired | `Catalog.shipParts` 6 × 18, `Catalog.shipSets` 18, `Cosmetics` 126 `sh_*` items |
| Ship raster assets | Complete | `assets/ships/` has **252 PNGs**: 24 sets × 8 parts (wheel, capstan, cannon, figurehead, 3 billows, furled) = 192, plus 6 base hulls and 18 × 3 per-class hulls = 54; total 252 |
| Runtime preload | Wired | 6 classic sets preloaded; themed sets lazy-load through `preloadSpec()` / `hullImage()` and cache on first view |

**No ship code change was needed.** Cosmetic-only naming note: `Art.LIVERIES[1]` is `SOVEREIGN GOLD` while item `hull_1` is `SOVEREIGN EMERALD`; left unchanged to avoid item-name churn.

### Eye-patch / costume / headgear overlays on player & NPC busts — **partially wired; fixed safe gap**

**Player busts**
- `js/costume.js` composes raster base + raster outfit + drawn eye-patch overlay (`drawEyePatch` for strips, `drawBustPatch` for busts). Left-facing strips are already mirrored by `sourceStrip()`, and `drawEyePatch(..., mirror=true)` mirrors the patch coordinates to match; verified as correct.
- Raster assets present: **24 PNGs** in `assets/sprites/sliced/` = 6 bases × (strip + bust) + 6 outfits × (strip + bust). No eye-patch PNG exists; the patch is a code overlay.
- **Gap found & fixed:** `captainBust()` and `bakeCaptain()` in `js/portraits.js` selected `Costume.composeBust()` before checking special/reward costumes. Reward coats with `costume` values (`ember`, `kraken`, `spectral`, `vault`, `bone`, `still`, and `goldleaf` admiral) are drawn by the existing `bakeCaptainLegacy()` artist in the same file, so their special hats/costumes never appeared on player busts. The raster composer now runs only for normal coats; any non-empty `pal.costume` uses the pre-baked legacy bust. The intended `admiral` legacy branch is reachable again for `goldleaf`.
- **Safe alias added:** storefront `co_admiral` uses coat value `admiral`, which previously fell through `Costume.outfitFor()` to the default sea-dog outfit. `OUTFIT_ALIAS.admiral = 'admiral-navy'` now maps it to the existing raster Grand Admiral outfit.

**NPC busts**
- **7 raster busts** in `assets/portraits/sliced/`: `flameheart`, `humphrey`, `larinna`, `merrick`, `olivia`, `ramsey`, `vance`.
- All other NPCs use baked procedural `BUST` art in `js/portraits.js` (e.g. `seadog` includes its eye patch).
- `RASTER_ALIAS` resolves `syndicate/trader/merchant → vance`, `guild/hoarder → humphrey`, `hunter/angler → merrick`; already wired by Pass 3.
- **Not present:** separate NPC costume/headgear overlay sheets or a runtime NPC overlay system. NPC bust art is baked into each PNG/procedural bust.

### Modular deck / monster / event art — **procedural code-backed; raster pack missing**

- `assets/monsters/` **does not exist**. No external monster, boss, deck, or route-event raster sheet files were found (besides ship assets such as `assets/ships/*kraken*`, `assets/minigames.png`, and `assets/intro/*.PNG`).
- Existing art is code-backed and wired:
  - `js/bosses.js` exports `window.Bosses` (`meg`, `skelly`, `tentacle`, `khead`, `krakenWater`, `bakeSkelly`, `megFrame`, `tail`) and installs overrides `Px.meg`, `Px.skelly`, `Px.tentacle` when `window.Px` exists.
  - Load order is `px.js` → `bosses.js` → `battle.js`; `js/battle.js` draws `Px.meg`, `Px.skelly`, `Px.tentacle` and `Bosses.krakenWater` / `Bosses.tentacle`, plus baked battle props and decorated enemy sloops via `ShipRaster.drawHull()`. Signatures and call sites match.
  - `js/battle.js` baked props, `js/stages.js` sprites, `js/px.js` legacy geometry, and `assets/minigames.png` cover the current deck/minigame art.
- **No code change was made** in this area; there is no missing wiring, only missing external raster art.

### K-11 progressive restoration stage visuals — **code-backed; no missing wiring**

- `js/restoration.js` defines 4 canonical stages (`r2`, `r3`, `r4` in `Crew.S.kit`) and stage bonuses.
- **World stage props** (`reg()` baked sprites): Stage 2 `rest_pier`, `rest_lift`; Stage 3 `rest_dock`; Stage 4 `rest_banner`; plus purchasable stall props, galley, decor/monuments, gold piles, and kraken trophy. `drawActors()` gates each spot by stage/shop/decor ownership and adds Stage 4 banners.
- **Hall states:** `js/hideout.js` provides `sd_hall_ruin` (stage 1), `sd_hall_mend` (stage 2–3), and `sd_hall` (stage 4); `campDress()` maps stage/tier and `Crew.syncStage()` migrates legacy tiers.
- **Evaluation pane:** `drawElevation()` loads `maps/k11-sea-dog-tavern/ground.png` (2304×1728), uses stage-specific `K11_CROP` boxes and `K11_WASH` dimming (0.46 → 0.30 → 0.14 → 0), plus stage overlays (campfire stages 1–3, lit windows stage 4). All four crop boxes are within source bounds.
- **Walkable tavern room:** `Restoration.drawRoom()` dispatches to `drawRoomNew()` in `js/restoration.js`, which uses baked canvas sprites (`roomWall`, `roomFloor`, `roomHearth` with 4-frame fire, `roomBar`, `roomKeeper`, patrons, `roomAlcove`, long/ war tables, trophy case, banners, sconces, vignette). The old flat `drawRoomOld()` remains defined but is not called.
- **No missing K-11 stage visuals or wiring found.** There is no separate painted K-11 stage raster sheet beyond the map ground painting; stage dressing is code-baked from existing assets and palette ramps. No change was made.

---

## 2. Safe wiring changes in this track

| File | Change |
| --- | --- |
| `js/portraits.js` | Special/reward `pal.costume` player busts now use the existing `bakeCaptainLegacy()` art instead of being bypassed by `Costume.composeBust()`. Applies to both `captainBust()` and `bakeCaptain()`. |
| `js/costume.js` | Added `OUTFIT_ALIAS.admiral = 'admiral-navy'` so the storefront Admiral Coat maps to the existing raster Grand Admiral outfit. |
| `tools/verify-v167.mjs` | Refreshed the stale ship-PNG static assertion: `sw.js` intentionally precaches only the code shell since v192; ship PNGs are runtime-cached on first view. The check now validates `sw.js` cache version only. |
| `sw.js`, `tools/gate.mjs`, `tools/verify-v177.mjs`, `HANDOFF.md`, `README.md` | Bumped cache/report labels to `keg-lords-v206` and recorded Track 3 results. |

No forbidden files were touched; no raster sheet was created or regenerated.

---

## 3. Missing art handoff (do not fabricate)

1. **`assets/monsters/` raster pack** — no external sheets for Megalodon, Kraken, Skeleton Sloop, deck props, or route events. Current implementation is procedural/baked in `js/bosses.js`, `js/battle.js`, `js/stages.js`, and `js/px.js`.
2. **Reward/special costume raster overlays** — no raster strips/busts for `ember`, `kraken`, `spectral`, `vault`, `bone`, `still`, or `goldleaf` admiral costumes. Player busts use the existing baked legacy artist; on-deck sprites use the closest raster outfit and do not reproduce those special silhouettes.
3. **NPC costume/headgear overlays** — no overlay PNGs or runtime overlay layer for NPC busts; the 7 core NPC raster busts and procedural busts are baked as-is.
4. **K-11 painted stage pack** — no dedicated stage-1..4 exterior/interior raster sheet beyond `maps/k11-sea-dog-tavern/ground.png`; current stage visuals are code-baked props + crop/wash + baked tavern room.

---

## 4. Verification

- `node --check` on every edited JS/MJS/script file.
- `npm run audit` (syntax, island raster audit, zero legacy foot-mode refs).
- Browser visual gate could not be re-run in this container: Playwright Chromium is present at the cached path but host system libraries (`libglib`, `libnss3`, `libgbm`, etc.) are missing. No visual screenshots were generated for Track 3.
- No K-11 or full map/Supabase data changed.
