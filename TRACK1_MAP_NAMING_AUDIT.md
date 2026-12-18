# Track 1 — Map & Naming Audit

**Baseline:** `origin/main` at `7d5c18e` (`keg-lords-v204`). The requested `e32b16b`/`v203` baseline was already superseded by the pushed v204 safe-area fix; kept newer work, no reset.
**Mode:** Report-first. No `supabase/*` files or `maps/*/ground.png` pixels were changed. Folder slugs were left in place for save compatibility.

---

## 1. Golden Sands display naming

**Result: PASS — no rename needed.** No user-facing `Port Merrick` / `PORT MERRICK` strings exist in the repository. Display naming is already **Golden Sands** everywhere, while `merrick` remains the world/save ID.

| Surface | Location | Current text |
|---|---|---|
| Sea Chart | `worldMap.json` `D-10`; `js/world.js` `ISLAND_DEFS` | `Golden Sands Outpost`; `GOLDEN SANDS OUTPOST` |
| Map metadata | `maps/d10-golden-sands-outpost/island.json` | `name: "GOLDEN SANDS OUTPOST (D-10)"`, `saveId: "merrick"` |
| Diorama header | `js/island-diorama.js:1506` | `GOLDEN SANDS - DAWN` |
| Diorama loading/error copy | `js/island-diorama.js:1119` | `THE GOLDEN SANDS CHART DID NOT LOAD.` |
| Bottle note | `js/island-diorama.js:1077` / `js/arc.js:438` | `FIND OUR CAMP AT SEA DOGS... -- MISTER McFLY XXVI` (no conflicting port name) |
| Opening/story logs | `js/intro.js:77-78`, `js/story.js:1174` | `GOLDEN SANDS BEACH`, `READ MCFLY'S BOTTLE ON GOLDEN SANDS`, `SAIL FROM GOLDEN SANDS TO K-11` |
| Save/world ID | `worldMap.json`, `js/island-diorama.js:17`, `island.json`, `js/world.js` | `merrick` → folder `d10-golden-sands-outpost` remains unchanged |

No code or JSON changes were required for Golden Sands.

---

## 2. Seapost art audit

All shared seaposts reference existing rasters; no missing plants/raster files were invented. Every PNG under `maps/*/ground.png` and `maps/_shared/*.png` has a unique byte hash, so reuse is through `art` paths, not duplicate files.

### Shared raster inventory

| Raster | Dimensions | Bytes | SHA-256 prefix | Used by |
|---|---:|---:|---|---|
| `maps/_shared/seapost-ground.png` | 2496×1664 | 873,052 | `06854cf11583b987` | 6 live seaposts + `seapost-template` |
| `maps/_shared/roar-seapost-ground.png` | 2304×1728 | 1,074,314 | `fbf9075a34b4641e` | 2 live seaposts + `roar-seapost-template` |
| `maps/_shared/seapost-source.jpeg` | — | 1,020,218 | — | Source crop for `seapost-ground.png` |
| `maps/_shared/roar-seapost-source.jpeg` | — | 828,444 | — | Source crop for `roar-seapost-ground.png` |
| `maps/e20-frostbound-seapost/ground.png` | 2304×1728 | 1,388,890 | `e825f302375f6191` | Unique Frostbound Seapost art |

### Live seapost assignments (current vs recommended)

| Slug | Grid | Save ID | Region | Current art | Current variant | Recommended assignment |
|---|---|---|---|---|---|---|
| `b7-spoils-of-plenty-store` | B-7 | `spoils` | shore | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated shore master exists; then shore variant |
| `h10-north-star-seapost` | H-10 | `northstar` | shore | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated shore master exists; then shore variant |
| `f17-finest-trading-post` | F-17 | `finest` | ancient | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated ancient master exists; then ancient variant |
| `l15-stephens-spoils` | L-15 | `stephens` | ancient | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated ancient master exists; then ancient variant |
| `o4-wild-treasures-store` | O-4 | `wildstore` | wilds | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated wilds master exists; then wilds variant |
| `s9-three-paces-east-seapost` | S-10 | `paceseast` | wilds | `_shared/seapost-ground.png` | Generic shared | Keep until a dedicated wilds master exists; then wilds variant |
| `y12-brians-bazaar` | Y-12 | `brians` | roar | `_shared/roar-seapost-ground.png` | Roar variant | Keep — matches region |
| `u20-roaring-traders` | U-20 | `roaringtraders` | roar | `_shared/roar-seapost-ground.png` | Roar variant | Keep — matches region |
| `e20-frostbound-seapost` | E-20 | `frostbound` | frost | `ground.png` | Frost unique | Keep — unique frost art |

**Templates:** `seapost-template` uses `_shared/seapost-ground.png`; `roar-seapost-template` uses `_shared/roar-seapost-ground.png`.

**Audit-tool region fix:** `tools/audit-islands.js` had stale slug-prefix region entries (`f17` and `l15` as `shore` instead of `ancient`; `s9` as `shore` instead of `wilds`) and lacked the 13 Pass 1 prefixes. The `REGION` table is now aligned with `worldMap.json` so future `--fix` fallback journal lines use the correct regional text. No map art or runtime JSON changed.

**Recommendation:** Keep current shared assignments. No dedicated shore/ancient/wilds seapost rasters exist, and the roar master must not be reused outside the Devil's Roar. Produce separate regional masters later only if new art is commissioned.

---

## 3. Stale folder slugs

**Result: leave folder names in place.** The folder slug is the runtime map key and the Field Journal save key: `S.found[slug]` in `keg_lords.diorama.v1` (`js/island-diorama.js:282-293`) and the fetch path (`maps/<slug>/island.json`). Renaming the folder would orphan saved secret discoveries. The live world ID → folder mapping in `SLUGS` plus the canonical chart square is the working safe redirect; no old grid-token (`H-12`, `S-9`, `J-14`, `X-19`) references exist in code or saves.

| Folder slug | Folder token | Canonical chart grid | Save ID | `worldMap.json` key | `island.json` grid | References | Decision |
|---|---|---|---|---|---|---|---|
| `h12-wanderers-refuge` | `h12` | F-12 | `wanderers` | F-12 | F-12 | `scenic-catalog.mjs`, `worldMap.json`, `maps/.../island.json`, `island-diorama.js` | Keep folder slug; chart canonical F-12 |
| `s9-three-paces-east-seapost` | `s9` | S-10 | `paceseast` | S-10 | S-10 | same four files | Keep folder slug; chart canonical S-10; tool region corrected to wilds |
| `j14-castaway-isle` | `j14` | K-14 | `castaway` | K-14 | K-14 | same four files | Keep folder slug; chart canonical K-14 |
| `x19-scorched-pass` | `x19` | X-11 | `scorched` | X-11 | X-11 | same four files | Keep folder slug; chart canonical X-11 |

These mismatches are documented in `scripts/lib/scenic-catalog.mjs`; the uploaded folder name is intentional for path/save stability.

---

## 4. 13 canonical locations (7 small islands, 6 sea forts)

All 13 are present in `scripts/lib/scenic-catalog.mjs` (`PASS1_ISLES`), `worldMap.json`, `js/world.js` (`ISLAND_DEFS`), `maps/<slug>/island.json`, and `js/raster-islands.js`. Chart entries, grids, regions, save IDs, and raster art match. Every map has **4 hotspots and 3 secrets**; all pins anchor on opaque land/pier pixels (`FLOATING 0`), and mooring alignment passes (`MOORING ALIGNED 106/106`).

| Slug | Save ID | Grid | Kind | Region | Hotspots | Secrets | Pins | Mooring |
|---|---|---|---|---:|---:|---:|---|---|
| `g3-salty-sands` | `saltysands` | G-3 | small | shore | 4 | 3 | all aligned | OK |
| `c11-sea-dogs-rest` | `seadogrest` | C-11 | small | shore | 4 | 3 | all aligned | OK |
| `f18-old-salts-atoll` | `oldsalts` | F-18 | small | ancient | 4 | 3 | all aligned | OK |
| `q6-plunderers-plight` | `plight` | Q-6 | small | wilds | 4 | 3 | all aligned | OK |
| `p13-shark-tooth-key` | `sharktooth` | P-13 | small | wilds | 4 | 3 | all aligned | OK |
| `v19-flames-end` | `flamesend` | V-19 | small | roar | 4 | 3 | all aligned | OK |
| `u21-roaring-sands` | `roaringsands` | U-21 | small | roar | 4 | 3 | all aligned | OK |
| `j6-royal-crest-fortress` | `royalcrest` | J-6 | fort | shore | 4 | 3 | all aligned | OK |
| `b11-imperial-crown-fortress` | `imperialcrown` | B-11 | fort | shore | 4 | 3 | all aligned | OK |
| `f19-ancient-gold-fortress` | `ancientgold` | F-19 | fort | ancient | 4 | 3 | all aligned | OK |
| `k21-old-brinestone-fortress` | `brinestone` | K-21 | fort | ancient | 4 | 3 | all aligned | OK |
| `s6-traitors-fate-fortress` | `traitorsfate` | S-6 | fort | wilds | 4 | 3 | all aligned | OK |
| `p14-mercys-end-fortress` | `mercysend` | P-14 | fort | wilds | 4 | 3 | all aligned | OK |

No missing/unaligned pins were found; no coordinates were fabricated or changed.

---

## 5. Verification

- `node --check tools/audit-islands.js`
- `npm run audit` — syntax pass, `RASTER COVERAGE 106/106`, `MOORING ALIGNED 106/106`, `PROCEDURAL FALLBACKS 0`, `MAPS 108 PINS 784`, `FLOATING 0`
- `sw.js` remains `keg-lords-v204` (already v204 at baseline; no cached browser asset changed).

**Files changed in this track:** `tools/audit-islands.js` (region metadata only), `TRACK1_MAP_NAMING_AUDIT.md`.
