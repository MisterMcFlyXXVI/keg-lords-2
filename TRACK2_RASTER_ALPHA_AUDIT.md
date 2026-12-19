# Track 2 — Raster Resolution & Alpha Spot-Checks

**Baseline:** `origin/main` at `6c842ed` (`sw.js` `keg-lords-v204`), fetched and pulled (already up to date).
**Mode:** Read-only audit first, then safe palette-only cleanup. No `maps/_inbox/`, `supabase/*`, `worldMap.json`, or runtime GBA rendering files were changed.

---

## 1. 1:1 dimensions and shared art

**Result: PASS — 100/100 masters match their source at 1:1.** Every `maps/<slug>/ground.png` (98 files) matches its `source.jpeg`; the two shared seapost masters match their source files. No downsampling was found.

| Spot-check | Source | ground.png | Result |
|---|---|---|---|
| `z11-molten-sands-fortress` | 2688×1512 | 2688×1512 | 1:1 OK |
| `d5-sandy-shallows` | 2496×1664 | 2496×1664 | 1:1 OK |
| `l20-thieves-haven` | 2688×1512 | 2688×1512 | 1:1 OK |
| `g16-plunder-valley` | 2496×1664 | 2496×1664 | 1:1 OK |
| `p19-devils-ridge` | 2304×1728 | 2304×1728 | 1:1 OK |
| `m16-crooks-hollow` | 2496×1664 | 2496×1664 | 1:1 OK |
| `h19-shark-bait-cove` | 2496×1664 | 2496×1664 | 1:1 OK |
| `k16-snake-island` | 2688×1512 | 2688×1512 | 1:1 OK |
| `e17-discovery-ridge` | 2688×1512 | 2688×1512 | 1:1 OK |
| `i16-chicken-isle` | 2688×1512 | 2688×1512 | 1:1 OK |
| `i14-fools-lagoon` | 2688×1512 | 2688×1512 | 1:1 OK |
| `j14-castaway-isle` | 2688×1512 | 2688×1512 | 1:1 OK |
| `l17-paradise-spring` | 2496×1664 | 2496×1664 | 1:1 OK |
| `m18-cutlass-cay` | 2688×1512 | 2688×1512 | 1:1 OK |
| `n19-mutineer-rock` | 2496×1664 | 2496×1664 | 1:1 OK |
| `i20-lookout-point` | 2688×1512 | 2688×1512 | 1:1 OK |
| `k20-booty-isle` | 2304×1728 | 2304×1728 | 1:1 OK |
| `o15-barnacle-cay` | 2496×1664 | 2496×1664 | 1:1 OK |
| `f18-old-salts-atoll` | 2688×1512 | 2688×1512 | 1:1 OK |
| `f19-ancient-gold-fortress` | 2688×1512 | 2688×1512 | 1:1 OK |
| `k21-old-brinestone-fortress` | 2688×1512 | 2688×1512 | 1:1 OK |
| `_shared/seapost-ground.png` | 2496×1664 | 2496×1664 | 1:1 OK |
| `_shared/roar-seapost-ground.png` | 2304×1728 | 2304×1728 | 1:1 OK |

Full scan: `98 ground.png + 2 shared masters = 100 checked`, `100 matched`, `0 mismatches`, `0 missing sources`.

---

## 2. Alpha residue and fringe audit

### Before cleanup

All 100 masters are indexed palette PNGs (`IHDR` colour type 3) with 256 palette colours and a single fully transparent palette entry (index 0). That transparent slot carried display colour `RGB(76,105,113)` with `tRNS[0] = 0`. No visible pixel uses `RGB(76,105,113)`.

| Measure | Before cleanup |
|---|---:|
| Masters scanned | 100 |
| Masters with non-zero RGB under `alpha === 0` | 100 |
| Fully transparent pixels (`alpha === 0`) | 23,905,272 |
| Transparent pixels with RGB `76,105,113` | 23,905,272 |
| Visible pixels (`alpha > 0`) with RGB `76,105,113` | 0 |
| Semi-transparent pixels (`1..254`) | 21,915,454 (5.63% of all pixels) |

`z11-molten-sands-fortress`: 2,075,697 zero-alpha pixels (all RGB `76,105,113` before), 311,997 semi-transparent pixels (7.68%).
`d5-sandy-shallows`: 2,998,308 zero-alpha pixels (all RGB `76,105,113` before), 304,769 semi-transparent pixels (7.34%).

### Safe cleanup applied

The residue was a PNG encoder palette-slot artefact, not painted art: the keyer writes RGB `0,0,0` under zero alpha, but libvips re-encodes transparent pixels through one shared palette slot with RGB `76,105,113`.

- Added `scripts/lib/png-palette.mjs` and `scripts/clean-alpha-rgb.mjs` to rewrite only `PLTE` RGB bytes for palette entries whose `tRNS` alpha is 0.
- Wired `cleanTransparentPalettePng()` into `scripts/rebuild-grounds.mjs`, `scripts/process-inbox.mjs`, and `scripts/process-inbox-scenic.mjs` so future rebuilds do not reintroduce the residue.
- Patched 100 of 100 map masters: `PLTE[0]` is now `RGB(0,0,0)`.
- **Not touched:** `tRNS` alpha values, all semi-transparent fringe pixels, palette indices, dimensions, JPEG sources, IDAT image pixels, and all visible RGBA bytes.

### Semi-transparent fringe decision

**No erosion was applied.** The semi-transparent fringe is the intentional soft reef shelf, surf lip, and seaport edge fade produced by `scripts/lib/ocean-key.mjs` (`keyOuterOcean` blurred land field / `edgeFade`). It protects reef foam, piers, beaches, and cliffs, and feeds the alpha threshold used by collision masks. Removing or hard-eroding it would change silhouettes and collision geometry. It stays intact; only the fully transparent palette RGB slot was cleaned.

### After cleanup

| Measure | After cleanup |
|---|---:|
| Masters with non-zero RGB under `alpha === 0` | 0 |
| Transparent pixels with non-zero RGB | 0 |
| Visible pixels with RGB `76,105,113` | 0 |
| Semi-transparent pixel count | 21,915,454 (unchanged) |
| Dimensions changed | 0 |
| Visible RGBA hash changes (`alpha > 0`) | 0 / 100 |
| Full alpha-channel hash changes | 0 / 100 |

Focused maps after cleanup:

| Map | Zero-alpha pixels | RGB under alpha 0 after | Semi-transparent fringe after |
|---|---:|---:|---:|
| `z11-molten-sands-fortress` | 2,075,697 | 0 | 311,997 |
| `d5-sandy-shallows` | 2,998,308 | 0 | 304,769 |
| `l20-thieves-haven` | 1,481,119 | 0 | 305,866 |
| `g16-plunder-valley` | 2,171,592 | 0 | 226,577 |
| `f18-old-salts-atoll` | 3,094,085 | 0 | 310,793 |
| `h19-shark-bait-cove` | 1,899,171 | 0 | 621,929 |

### Ancient Isles spot-check details

| Map | Size | Zero-alpha pixels | Before RGB under alpha 0 | Semi-transparent fringe | After RGB under alpha 0 |
|---|---:|---:|---:|---:|---:|
| `l20-thieves-haven` | 2688×1512 | 1,481,119 | 1,481,119 | 305,866 | 0 |
| `g16-plunder-valley` | 2496×1664 | 2,171,592 | 2,171,592 | 226,577 | 0 |
| `p19-devils-ridge` | 2304×1728 | 2,083,224 | 2,083,224 | 242,450 | 0 |
| `m16-crooks-hollow` | 2496×1664 | 2,211,388 | 2,211,388 | 244,701 | 0 |
| `h19-shark-bait-cove` | 2496×1664 | 1,899,171 | 1,899,171 | 621,929 | 0 |
| `k16-snake-island` | 2688×1512 | 2,944,596 | 2,944,596 | 233,140 | 0 |
| `e17-discovery-ridge` | 2688×1512 | 2,316,248 | 2,316,248 | 272,376 | 0 |
| `i16-chicken-isle` | 2688×1512 | 2,936,028 | 2,936,028 | 226,612 | 0 |
| `i14-fools-lagoon` | 2688×1512 | 3,010,509 | 3,010,509 | 233,843 | 0 |
| `j14-castaway-isle` | 2688×1512 | 3,271,086 | 3,271,086 | 138,315 | 0 |
| `l17-paradise-spring` | 2496×1664 | 2,219,361 | 2,219,361 | 250,233 | 0 |
| `m18-cutlass-cay` | 2688×1512 | 3,619,977 | 3,619,977 | 123,108 | 0 |
| `n19-mutineer-rock` | 2496×1664 | 2,802,107 | 2,802,107 | 316,309 | 0 |
| `i20-lookout-point` | 2688×1512 | 2,337,773 | 2,337,773 | 180,864 | 0 |
| `k20-booty-isle` | 2304×1728 | 2,877,181 | 2,877,181 | 181,765 | 0 |
| `o15-barnacle-cay` | 2496×1664 | 2,166,951 | 2,166,951 | 150,753 | 0 |
| `f18-old-salts-atoll` | 2688×1512 | 3,094,085 | 3,094,085 | 310,793 | 0 |
| `f19-ancient-gold-fortress` | 2688×1512 | 2,150,463 | 2,150,463 | 296,552 | 0 |
| `k21-old-brinestone-fortress` | 2688×1512 | 2,318,896 | 2,318,896 | 206,057 | 0 |

### Visual spot-check notes (before vs after)

Generated offscreen contact-sheet composites of `z11-molten-sands-fortress`, `g16-plunder-valley`, `f18-old-salts-atoll`, `l20-thieves-haven`, `d5-sandy-shallows`, and `h19-shark-bait-cove` over dark ocean `#071620` and light ocean `#96cdd7`, scaled with smooth sampling for inspection. Before and after composites have **0 channel differences** across both sheets. The two `_shared` masters were also included in the numerical scan and passed the same checks.

These were offscreen image composites, not live browser captures. A real browser/Chromium gate was not run in this container.

---

## 3. GBA buffer and smooth scenic layer policy

- **GBA 480×320 buffer:** unchanged. `imageSmoothingEnabled = false` remains set in `js/game.js`, `js/art.js`, `js/minigame-shell.js`, `js/stages.js`, `js/px.js`, and the diorama GBA buffer (`js/island-diorama.js` `fitBuffer` and related draw passes).
- **Intentional smooth scenic layer (documented, not regressed):** `js/island-diorama.js` keeps its separate device-resolution scenic canvas / mip path:
  - `buildMips()` uses high-quality smoothing for downscaled mip canvases.
  - `buildOcean()` uses smoothing for its low-resolution ocean depth field.
  - `paintScenic()` keeps smoothing only when the view scale is not 1:1, and uses nearest sampling at 1:1.
- No runtime JS rendering code was changed in Track 2. Only `sw.js` changed (cache `keg-lords-v204` → `keg-lords-v205`).

---

## 4. Verification

- `node scripts/clean-alpha-rgb.mjs` — 100 map PNGs checked, 100 transparent palette slots patched; second run idempotent (0 patched).
- Before/after decoded RGBA comparison — 100/100 dimensions unchanged, 0 visible hash mismatches, 0 alpha hash mismatches, semi-transparent counts unchanged, 0 non-zero RGB under `alpha === 0` after.
- `node --check` on all changed/added `.mjs` scripts — passed.
- `npm run audit` — passed (`RASTER COVERAGE 106/106`, `MOORING ALIGNED 106/106`, `PROCEDURAL FALLBACKS 0`, `MAPS 108 PINS 784`, `FLOATING 0`).
- `sw.js` cache bumped to `keg-lords-v205`; gate/report labels and docs updated to match.

**Files changed:** 100 map PNGs (palette transparent slot only), `scripts/lib/png-palette.mjs`, `scripts/clean-alpha-rgb.mjs`, `scripts/rebuild-grounds.mjs`, `scripts/process-inbox.mjs`, `scripts/process-inbox-scenic.mjs`, `sw.js`, `tools/gate.mjs`, `tools/verify-v177.mjs`, `HANDOFF.md`, `README.md`, `TRACK2_RASTER_ALPHA_AUDIT.md`.
