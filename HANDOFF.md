# HANDOFF — Sea of Thieves (GBA pixel PWA)

**Repo:** `MisterMcFlyXXVI/keg-lords-2` · branch `main` (work branch `freebuff/08c1090f1aeee01be140bd8f`)
**Last visual pass:** full GBA pixel overhaul (new `js/px.js` engine, behind-the-helm deck, rebuilt battles, parchment UI, 32×40 pirate).
**State of the tree:** nothing committed since `8a8e2ec Create Blank.txt`; every file below is untracked working-tree content.

Read section 2 before touching anything. The save format and the crew economy are the parts that break players' progress.

---

## 1. ARCHITECTURE & FILE MAP

### 1.1 Runtime shape

Zero build step, zero bundler, zero `package.json`. Plain ES5 script tags in a fixed order; every module is an IIFE that hangs one object on `window`. Host it from any static server (`python3 -m http.server 3000`), install via the service worker.

| Path | Lines | Responsibility |
|---|---|---|
| `index.html` | 208 | Markup, all CSS (inline `<style>`), canvas, D-pad/A/B/menu/music/spy buttons, boot splash. Script order matters (see 1.4). |
| `js/art.js` | 2331 | Legacy GBA art kit: tiles for 4 biomes, props, shore/fringe/water-edge, `Art.panel` window frames, fonts, 32×40 captain (`drawCaptain`), NPC portraits, map sloop bake, ship liveries. |
| `js/px.js` | 1441 | **New** pixel engine (`window.Px`). Owns all offscreen bakes + scene layers for Deck cutscene and Naval SOS. Exposes `Px.scene/sky/ocean/crests/landmarks/deck/sail/helm/meg/skelly/tentacle/cannon/reticle/B`. |
| `js/world.js` | 1567 | World generation: 93 islands across 4 regions, terrain grid, region field/weights, props, geysers, walkability, `World.at/blocked`, seaports, forts, hideout K-11. |
| `js/game.js` | 1673 | Main loop, input, state machine, overworld update/draw, sailing, digging, hazards, weather particles, save/load, `window.Game`. |
| `js/ui.js` | 599 | Title screen, ship's chart (map tabs), HUD, parchment maps bake, dialogue box, rank table, legacy shop item list. |
| `js/screens.js` | 465 | Full-screen overlays: shop, tavern (K-11 ledger), tally, voyage, crew roster, deck cutscene frame + barrels. |
| `js/battle.js` | 762 | Naval SOS defense: phases, boss AI, cannon/brace, multi-crew defenders, HUD, monster/tentacle drawing (delegated to `Px`). |
| `js/stages.js` | 890 | Faction land stages: side-scroller (Hoarders), 3-wave arena (Souls), cargo run + snake concertina (Merchant). |
| `js/crew.js` | 611 | **Persistence core**: personal gold / crew hoard, voyages, SOS, first mates, tavern tiers, Supabase REST transport + 1.5 s poll. |
| `js/cosmetics.js` | 232 | Shop stock, palettes, ownership/equip, ship spec, pirate sprite variants. |
| `js/audio.js` | 287 | Procedural chiptune music + SFX on WebAudio (`window.Chiptune`). |
| `js/supabase-config.js` | 7 | `window.SOFS_SUPABASE = { url, key }`. Placeholders ⇒ offline mode. |
| `sw.js` | 61 | Cache-first service worker, `CACHE = 'sea-of-thieves-v9'`, 15 assets. |
| `manifest.webmanifest` | 45 | PWA manifest (standalone, portrait-agnostic, icons). |
| `supabase/schema.sql` | 43 | 3 tables + indexes + RLS policies. **Has a syntax bug — see 2.4.** |
| `icon.svg`, `icon-192.png`, `icon-512.png` | — | Icons. |
| `screenshots/*.png` | 58 files | Reference captures from the visual pass (not shipped, not cached). |
| `Blank.txt` | 1 | Placeholder from the initial commit. |

No CSS, JS test, or config files exist outside this list. The verification harnesses used during development live outside the repo (`/tmp/verify/run.mjs`, `hazards.mjs`, `@napi-rs/canvas` headless) and are not committed — recreate them if you need them.

### 1.2 Global state objects

There is no `gameState.js`. Three globals hold everything:

**`Game.g` — "gameState"** (`js/game.js:11-29`, the `G` object)
```
state, time, mode ('sail'|'foot'), hasSave,
gold, hoard, rep,                       // gold/hoard are CACHES of Crew wallets
upgrades {speed,turn,shovel,spy,livery,hull,cannon,cutlass},
sloop {x,y,angle,speed,sail,chests[]},
player {x,y,dir,frame,anim,walking},    // "playerState"
carry, groundChest, maps[], mapTab,
tally, dialog, prompt, toasts[], hotspots[],
digStrikes, cam{x,y}, shake, spyView, music,
usedBottles{}, gifts{}, vaults{}, home, purse,
currentIsland, region, sloopRegion,
atmoW[4], weather[], burnCd, geyserCd, burnFlash,
deckConcertina, deckHold, voyageTick, sosBlink, stageWas
```

**`Crew.S` — "crewState"** (`js/crew.js:47-56`)
```
v, crewId, personal, hoard, hoardTier, kit{},
me {id,name,cosmetics{coat,hat,patch,blade},ship{livery,emblem,figurehead,lantern}},
voyage, friends[], log[], events[], seen{}, seenEid,
boarding, crewName, lastDirty, heroism, mateEarnings,
cos {owned{},ship{},pirate{}}            // injected lazily by Cosmetics.cos()
```

`Game.g.player` is the only player-state object; there is no separate `playerState` global.

### 1.3 Canvas layers & resolution

- Single visible canvas `#screen`, backing store **480×320** (`index.html:124`), `image-rendering: pixelated`.
- CSS size is set by `resize()` (`js/game.js:1609-1617`): `scale = min(vw/480, vh/320)`, snapped to `floor(scale*2)/2` above 1.9, and never below 0.6. This produces half-integer scales on big screens — see 4.3.
- `ctx.imageSmoothingEnabled = false` set once in `init()`; `Px.init()` bakes 480×320 (deck 544 px wide) offscreen canvases with smoothing off.
- Everything draws into that one context, in this order per frame (`render()`, `js/game.js:1143`):
  `title` → `UI.drawTitle`; `map` → `UI.drawMap`; `deck` → `Screens.drawDeck`; `battle` → `Battle.draw`; `stage` → `Stages.draw`; default → `drawWorld()` + `UI.drawHUD()` + overlay screens (`screens.drawShop/drawTavern/drawTally/drawVoyage/drawCrew`).
- `drawWorld()` paints: region-tinted sky backdrop, `drawTiles`, shore/fringe, entities/props, pirate, sloop, weather particles, lava glow (`drawAtmosphere`, `js/game.js:1204`).

### 1.4 Screen / mode transitions

`G.state` has **12 values** (not the 10 names in the brief — those map onto them):

| Requested name | Actual implementation |
|---|---|
| `overworld` | `state 'play'` + `mode 'sail' \| 'foot'` (no separate state) |
| `deck_cutscene` | `state 'deck'` → `Screens.drawDeck` + `updateDeck` |
| `naval_sos` | `state 'battle'` → `Battle` |
| `platformer` | `state 'stage'`, `Stages.faction === 'hoarders'` |
| `arena` | `state 'stage'`, `faction 'souls'` |
| `merchant_run` | `state 'stage'`, `faction 'merchant'` |
| `merchant_safari` | **no separate mode** (snakes inside merchant run) |
| `galley` | **missing** (only a `kitchen` hoard upgrade flag) |
| `hideout` | world island `seadog` + `state 'tavern'` overlay |
| `shops` | `state 'shop'`; also `'voyage'`, `'crew'`, `'tally'`, `'map'`, `'dialog'`, `'title'` |

Transitions live in `pressA/pressB` (`js/game.js:303-400`) and the hotspot `switch` (`js/game.js:336-345`):
`title → play` (`newGame`/`continue`), `play ⇄ map` (chart), `play → dialog` (NPCs), `play → shop|tavern|tally`, `play → deck` (voyage table "DECK" hotspot, or boarding a friend as mate), `play → battle` (`openBattle`), `landfall + stage` (`openStage`), `battle→play` and `stage→play` when their phase returns to idle.

Script load order in `index.html`: `supabase-config → audio → art → px → world → crew → cosmetics → ui → screens → battle → stages → game`. `Px.init()`, `Crew.init()`, `Cosmetics.init()`, `Art.init()`, `Game.init()` are called at the end. **`px.js` must come after `art.js` and before `battle.js`/`screens.js`.**

---

## 2. SUPABASE & PERSISTENCE CONTRACT (do not break)

### 2.1 localStorage keys (exact)

| Key | Writer | Schema |
|---|---|---|
| `seaoftheives.crew.v1` | `Crew.save()` (`js/crew.js:81`) | whole `Crew.S` object, JSON. Authoritative for gold, hoard, tiers, kit, cosmetics, voyage, friends, log, events (`events` capped at 240), `seen` map, `seenEid`. |
| `seaoftheives.save.v2` | `Game.save()` (`js/game.js:126`) | `{v:2, gold, rep, upgrades, music, sloop{x,y,angle,sail,chests[{tier,ashen}]}, player{x,y,dir}, mode, carry, groundChest, usedBottles, gifts, vaults, home, purse, spy, maps[{id,spotId,island,islandName,label,x,y,tier,found,dug,strikes}]}` |

Migration rules: `Crew.load()` accepts any superset of the key; `Crew.migrate()` copies `save.v2.gold` into `S.personal` when the crew save has no wallet. `Game.load()` **overwrites** `G.gold/G.hoard` from `Crew.personal()/Crew.hoard()` (`js/game.js:138-139`), so `save.v2.gold` is a legacy mirror only. `Game.save()` returns early while `state === 'title'`.

Note the key misspelling `seaoftheives` (not `seaofthethieves`). Keep it; changing it wipes saves.

### 2.2 Supabase objects (from `supabase/schema.sql`)

| Table | Columns | Client use |
|---|---|---|
| `sofs_crew` | `id text pk, name text, data jsonb, updated bigint` | One row per crew on `Crew.init()`; `data.tier` only. Upserted, never read back. |
| `sofs_events` | `eid bigint pk, crew_id text, kind text, n int, pid text, name text, voyage_id text, t bigint, inserted timestamptz` | Append-only combat/hoard log. `kind ∈ {dmg, repair, hoard, mate_cut}`. Index `(crew_id, eid)`. |
| `sofs_defenders` | `crew_id, voyage_id, pid, name, cosmetics jsonb, station text, updated bigint`, PK `(crew_id, voyage_id, pid)` | Who mans which gun. Upserted with `resolution=merge-duplicates`. |

No RPCs. All access is PostgREST:

- **Write** `POST /rest/v1/sofs_events` with `Prefer: return=minimal` (`pushEvent`).
- **Read** `GET /rest/v1/sofs_events?crew_id=eq.<id>&eid=gt.<seenEid>&order=eid.asc&limit=200`.
- **Read** `GET /rest/v1/sofs_defenders?crew_id=eq.<id>&order=updated.desc&limit=40`.
- **Upsert** `POST /rest/v1/sofs_crew` and `/sofs_defenders` with `Prefer: resolution=merge-duplicates`.

Transport is `remote()` (`js/crew.js:29-45`). Every failure is swallowed and returns `null` — the game never blocks on the network.

**Polling interval: 1500 ms**, from `setInterval(poll + tickVoyage, 1500)` in `Crew.init()` (`js/crew.js:578`). There is **no Realtime subscription**; the brief's "polling/Realtime" is polling only.

### 2.3 Offline fallback

`ONLINE` is true only when `url` and `key` exist and the URL does not match `/YOUR-|example/i` (`js/crew.js:41`). With the shipped placeholders every `remote()` resolves `null` immediately, `poll()` is a no-op, and the whole game runs from localStorage. Friends, their voyages and their SOS calls are **seeded locally** (`seedFriends`, 4 fixed friends) and simulated on their own clocks by `tickVoyage`, with a 150 s auto-resolve for unattended friend battles (75 % win). So the "multi-crew" experience is real offline, just nobody else's device is involved.

### 2.4 Known races, gaps and edge cases

**P0 — `schema.sql` will not run as written.** `CREATE POLICY IF NOT EXISTS` is not valid PostgreSQL (`create table if not exists` is; `CREATE POLICY` has no `IF NOT EXISTS` — only `DROP POLICY IF EXISTS` accepts it, see https://www.postgresql.org/docs/current/sql-createpolicy.html). Running the file in the Supabase SQL editor errors on the three policy lines, leaving the tables without policies and RLS enabled → every request 401s. Fix by `DROP POLICY IF EXISTS ... ; CREATE POLICY ...` (see 5.1).

**P0 — double payout on a co-op win.** `Battle.finish()` calls `Crew.resolveBattle(v, true)` on **every** device that is in the fight (`js/battle.js:191`). `resolveBattle` calls `addPersonal(hero)` and `addHoard(...)`, both of which write locally *and* push a `hoard` event; the other phone applies that event on its next poll. Result: personal gold and hoard credited twice per defender, heroism inflated, and the same voyage can be resolved twice. Fix: only the defender with the lowest `pid` (or a `sofs_crew.data.resolved_voyage`) resolves and broadcasts a `victory` event.

**P0 — `eid` collisions and dropped events.** `pushEvent` builds `eid = Date.now()*1000 + (S.events.length % 1000)` (`js/crew.js:246`). Two phones can produce the same eid in the same millisecond with the same local event count → primary-key conflict, insert rejected, silently lost. Worse, `poll()` uses `eid=gt.seenEid` as a watermark: any event that lands with a *lower* eid (clock skew between phones, retry after an offline burst) is **never fetched again**. Fix: server-generated id (`bigint generated always as identity`) + a per-crew `since` timestamp with overlap, or a `created_at` cursor.

**P1 — First Mate is cosmetic-only across devices.** `offerMate()` and `boardAsMate()` mutate `S.voyage.firstMate` / `S.boarding` in local memory and `save()` to localStorage (`js/crew.js:520-545`). Nothing is pushed. A remote captain never learns a human boarded, never sees the mate on the deck, and `applyTailwind()` (also local) changes `arrivalAt` on one phone only — the two clocks then disagree about when the voyage lands. The AI mate (`battle.js:272-296`, `aiDefenders`) and the stage mate (`stages.js:296-310`) only exist because `Crew.joinBattle` injects `{ ai: true }` from the *local* copy.

**P1 — boss HP is not authoritative.** Boss `hp`/`sloopHp` live only in `S.voyage.boss` and are re-derived by replaying `dmg`/`repair` events. A phone that joins mid-fight or misses events sees a different bar; `Crew.BOSSES` base HP is the same for everyone, so drift is silent. No row ever stores current HP, and nothing clamps a `repair` event above `maxSloopHp` on the sender side (`applyEvent` clamps only the receiver).

**P2 — defender rows are never pruned.** `sofs_defenders` grows forever; the query pulls the newest 40 rows for the whole crew (no `voyage_id` filter), `mergeDefender` drops rows whose voyage is unknown, and stale stations from finished voyages can still render as crew ghosts until they age out of the 40-row window.

**P2 — `seenEid` never resets** and is local per device, so a reinstall replays history (fine) but a clock-skewed device can permanently park its watermark above newer server ids.

**P2 — open RLS.** Every table has `for all using (true) with check (true)` for the anon key. Anyone with the key can read/write any crew. Acceptable for a friends-only game, unacceptable if published; needs at least a per-crew secret.

**P3 — `sofs_crew` is write-only.** `data.tier` is pushed but never read, so two phones in one crew keep independent tavern tiers and hoards. The split-wallet model is per-device by design right now.

---

## 3. FEATURE COMPLETENESS — HONEST GAP AUDIT

Legend: **[COMPLETE]** playable and wired end to end · **[PARTIAL / STUBBED]** exists but shallow, local-only, or missing a named sub-feature · **[MISSING]** no code.

### 3.1 World & 4 regional biomes — **[COMPLETE] with caveats**

- Four regions implemented as a weighted field: `REGION_KEYS = ['shore','ancient','wilds','roar']` (`js/world.js:572`), `World.regionAt/regionField/regionWeights`. Names map to Shores of Plenty / Ancient Isles / Wilds / Devil's Roar.
- 93 islands (`World.islands`), including 4 outposts with taverns + hoarder tents + shipwrights (`plunder`, `spire`, `galleon`, `dagger`, `morrow`), 8 seaports (`finest`, `stephens`, `wildstore`, `paceseast`, `brians`, `roaringtraders`, …), 6 forts with vaults, and the hideout **THE GLORIOUS SEA DOG** at grid `K-11` (`js/world.js:675`).
- Per-region terrain art sets (`Art.TILES_R`), props, shoreline/fringe, and `atmoW` tint lerp (`js/game.js:1215`).
- Weather particles per region weights: gulls/spray (shore), pollen/leaf (wilds), rain/mist (ancient), ash/ember (roar) — `js/game.js:1070-1083`. It is **ambience only**: no sail/wind effect, no storm damage.
- Hazards: lava tile scorches and knocks the pirate back (`burnPirate`, `js/game.js:1046`), steam geysers erupt on a 1.3 s cycle and shake the camera (`js/game.js:1024-1035`, `World.geysers`).
- **Caveats:** geysers are Roar-only by generation; there is no day/night cycle; the tavern restore tiers change the *ledger UI*, not the 3D K-11 interior (there is no tavern interior scene).

### 3.2 Real-time idle voyages & GBA deck cutscene — **[PARTIAL]**

- Timestamp math is sound and offline-safe: `makeVoyage` sets `startedAt`, `durationMs` (6 min base, cut up to 35 % by Swift Sails and 5 % by the Music Stage kit), `arrivalAt`; `tickVoyage()` runs every 1.5 s, triggers an encounter at 45–70 % of the run and `deliverCargo()` at `arrivalAt`. `Crew.timeLeft/fmtMs` drive the UI. Voyages survive reloads because the whole object is in `crew.v1`.
- Friends sail asynchronously; unattended friend SOS auto-resolves after 150 s; a finished friend starts a new voyage 4 min after landfall. Ghost/passing sloops appear in the deck and battle scenes (`Px.scene` → `landmarks`/passing sloops).
- Deck cutscene **exists and looks right** (behind-the-helm perspective, wheel, binnacle, captain, concertina mate, sail and rigging, quantized bob) but is **shallow**: `Screens.drawDeck` (`js/screens.js:380`) is reached only from the voyage table or by boarding a friend, auto-closes on arrival, and its only interaction is hold **[B]** on the port rail to play the concertina for a 15 % tailwind (`updateDeck`, `js/game.js:806-819`).
- **The 3 passive route events are [MISSING].** There is no flotsam harpoon, no storm wheel trim, no sandbar row-ashore. Grep proves it: no `flotsam`, no `harpoon`, no `wheel trim`, no route-event code anywhere. The only route interaction is the concertina.

### 3.3 Faction gameplay modes — **[PARTIAL]**

- **Gold Hoarders platformer — [COMPLETE]** for what it is: `Stages.open('hoarders')` (`js/stages.js:93`) builds a 800 px side-scroller with platforms, 3 skeleton guards, 3 chests to carry to the rowboat, a mate who carries one, and a sword (A). 
- **Order of Souls arena — [COMPLETE]**: 3 waves, 3–5 skeletons, gold captain in wave 3 with 4 HP (`js/stages.js:380-400`). Elemental variants (fire/ice) are **not** implemented — the gold captain is the only variant, no elemental attacks or resistances.
- **Merchant Alliance cargo run — [COMPLETE]**: 2 crates, mate carries the second, snakes patrol and are calmed by playing the concertina (hold A) — `js/stages.js:264-276`.
- **Merchant "Animal/Concertina Safari" as an alternating mode — [MISSING]**. There is no separate safari, no net/trap, no animal species other than the snake hazard inside the cargo run. The concertina already has a role, but it calms snakes, it does not collect them.
- **Athena's Fortune multi-stage voyages — [MISSING]**. A voyage has a single boolean `stageDone`; there is no stage chain, no Athena faction id (`Crew.FACTION` has only hoarders/souls/merchant), no legendary voyage currency.

### 3.4 Fishing, Galley cooking & Pets — **[MISSING]**

- Fishing: **no code.** Zero matches for `fish` (the single hit is the word "sharkfin" in an island name). No rod, no cast, no regional/weather/time-of-day species, no Trophy variants.
- Cooking: **no code.** No skillet, no 4-stage cook, no buffs. The `kitchen` hoard upgrade is a flat `+10 sloop hull` flag (`Crew.bossFor`).
- Pets: **no code.** No pet species, no ship pet, no following companion.
- What *does* exist: the Kraken drops a `MEAT` cargo item on victory (`Crew.resolveBattle`), but it is only loot value — it cannot be cooked.

### 3.5 Economy, cosmetics & legend track — **[PARTIAL]**

- **60/40 split — [COMPLETE]** (`PERSONAL_SHARE 0.60`, `HOARD_SHARE 0.40`) in `Crew.turnIn`, with a co-op multiplier of +10 % per extra defender (cap +30 %) and +2 % with the Cannon Range. Tally screen shows base, co-op %, personal, hoard, rep, first-mate cut (`MATE_CUT 0.25` on `base`).
- **Sea Dog Tavern Tiers 1–3 — [COMPLETE]**: Beach Camp / Shipwright Workshop 10 000 g / Restored Sea Dog Tavern 35 000 g via `Crew.unlockNextTier`, spent from the hoard. Four kit-out props (`lanterns`, `stage`, `range`, `kitchen`) gated behind Tier 2, `Crew.buyKit`, each with a real effect (+5 % tailwind, +5 % boss damage, +10 hull, lanterns flavour only).
- **Ship cosmetics — [COMPLETE]**: 5 liveries, 4 emblems, 3 figureheads, 3 lanterns, all live on the map sloop and in the Px deck/battle scenes via `Cosmetics.shipSpec()`.
- **Pirate cosmetics — [COMPLETE]**: 6 coats, 4 hats, 2 eye patches, 4 blades with palette bakes (`Cosmetics.artFor`, `Art.bakePirateVariant`).
- **Pirate Legend (Level 50 × 3) — [MISSING]**. Progression is a single `rep` counter with 5 ranks (`ROGUE → PIRATE LORD` at 1400 XP, `js/ui.js:5-8`). No faction levels, no 50-cap per faction, no legend unlock, no Athena.
- **Dual-source wallet drift — see 4.2.**

---

## 4. KNOWN BUGS, VISUAL DEBT & MOBILE/iOS ISSUES

### 4.1 Functional bugs

1. **`supabase/schema.sql` cannot execute** (`CREATE POLICY IF NOT EXISTS`) — online sync is dead on arrival for anyone who follows the README steps. See 2.4/5.1.
2. **Co-op victory pays twice** (2.4). Every extra defender doubles the payout.
3. **`eid` collision / watermark data loss** (2.4).
4. **First mate & tailwind never sync** (2.4) — cross-device idle voyaging is one-sided.
5. **`G.gold` / `G.hoard` are stale caches.** `G.gold` is only refreshed at `load()` and after specific actions (`js/game.js:682, 701, 742, 850`); any UI that reads `G.gold` between refreshes shows an old number, and `burnPirate()` writes `G.gold -= lost` **without** calling `Crew.spendPersonal` (`js/game.js:1055-1056`), so the lava loss shows in the HUD but is silently reverted on the next `Crew` refresh. Gold is not actually lost on lava.
6. **`newGame()` is only a partial reset** (`js/game.js:174-181`): it zeroes `G.gold`, `Crew.S.personal` and `Crew.S.voyage`, but leaves `Crew.S.hoard`, `hoardTier`, `kit`, `cos`, `friends`, `heroism` and `events` intact. "New Game" therefore keeps the crew hoard, tavern tier, cosmetics and logbook.
7. **Stale defenders** render as extra crew ghosts in battles (2.4, P2).
8. **Boss HP drift** when a phone joins late (2.4, P1).
9. **Cosmetic defaults live in two places** — `Crew.S.me` (`js/crew.js:52`) and the lazy `Cosmetics.cos()` defaults (`js/cosmetics.js:112-120`). Only `equip()` writes both, so on a fresh save they agree by coincidence, not by construction; adding a new default slot in one place silently diverges.
10. **Voyage `stowed` flag** (`syncVoyage`, `js/game.js:796-805`) prevents re-stowing cargo, but `deliverCargo` can run again after a loss because `status` returns to `sailing` — cargo can be delivered twice for the same run in edge cases.

### 4.2 Visual debt / clip-art holdovers

The anti-clip-art rules were applied to the new views only. Remaining offenders, exact sites:

- `js/art.js:1863-1961` — **map sloop** (`SLOOP` bake) still draws its hull with `ellipse()` calls (5 sites). It is the ship you see on the overworld at all times, so it is the most visible holdover.
- `js/stages.js:532-544` — **land-stage sky** still uses `createLinearGradient` plus a smooth `arc()` sun; `js/stages.js:639, 793` use `arc()` for slash arcs and the mate's carry ring.
- `js/game.js:1212-1306` — atmospheric `ellipse` shadow, radial gradients for lantern glow and lava bloom, `arc()` for the sun/LOD. These are *effects* over pixel terrain, but gradient fills are exactly what the brief banned.
- `js/game.js:1521` — smooth `arc()` torch-glow ring around the player.
- `js/art.js` — NPC portraits and several props are still softly shaded; the new 32×40 captain is crisp, the merchant/tavern NPCs next to him are not.
- **Low-contrast spots fixed**: tally, shop, tavern, HUD. **Still weak**: chart island names at 4 px (`UI.drawMap` label pass), and the grey toast colour (`'grey'`) on the pale parchment stripe.
- **Sprite alignment**: after the 32×40 change all draw sites use `-16/-39` (`js/game.js:1543`, `js/stages.js:613`), but `Art.npc` art was not re-authored, so NPCs are 8 px shorter than the player and read as smaller — intentional-ish, but it looks like a scale bug next to the captain.
- `screenshots/` holds both old and new captures (`ashen-reaches.png` vs `ashenreaches.png`, etc.); delete the stale ones before shipping.

### 4.3 Mobile / iOS Safari

- **Audio unlock** is a `{once:true}` listener on the first `pointerdown|keydown|touchstart` (`js/game.js:1657-1659`). After app-switching, iOS suspends the context; `ensureAudio()` resumes it on the next input (`js/game.js:286-292`), but there is **no `visibilitychange` handler**, so returning to the app can leave the soundtrack silent until the player taps a button. `Chiptune.unlock()` also only restarts the music scheduler if `musicOn && !timer` — a suspended-then-resumed timer is not rebuilt.
- **Half-integer canvas scaling**: `resize()` snaps to `floor(scale*2)/2` above 1.9, so a 1.5× screen maps one art pixel to 1.5 device pixels — uneven pixel widths, visible on iPad and desktop. Use integer scales only, or set the CSS size to `480*k` with `k = floor(scale)`.
- **Touch targets**: D-pad is a fixed 158 px grid at `left 14 / bottom 14`; A/B are bottom-right. On small phones in landscape the D-pad overlaps the bottom HUD band (the battle command bar sits at y 278–320), which eats taps on `PORT`/`STARBOARD`. `touch-action:none` and `user-scalable=no` are set correctly; safe-area insets are respected for the pads but **not** for the top-right spy/music buttons on notched phones (they use `--safeT`, that part is fine).
- **No landscape lock/prompt**; the game is 3:2 and letterboxes, which is acceptable but should be called out in the install copy.
- **PWA manifest** is served 403 by the preview host (no `Content-Type` for `.webmanifest`), so install prompts fail in the *preview* only; static hosts serve it correctly. Service worker is cache-first with a manual `CACHE` bump — **bump `sw.js` on every JS change or players keep the old build.**
- No haptics, no gamepad, no multi-touch chord (A+B) support beyond separate buttons.

### 4.4 Dead / unused code

- `js/ui.js:19-27` `SHOP_ITEMS` is superseded by `Cosmetics.ITEMS`; the list is still referenced by legacy shop draw paths only.
- `G.turn` upgrade is bought and saved but never read by the sailing code (`speedBonus` uses only `speed`).
- `Crew.S.lastDirty`, `Crew.S.crewName` (written to `sofs_crew`, never read), `Crew.joinBattle`'s `station` default, and `B.slamT` reset paths are all vestigial.
- `Px.B` exposes several baked sprites (`barrel`, `lantern`, `rope`, `capstan`) that no caller uses directly — harmless, ~40 ms of bake time.
- `Blank.txt` is a leftover.

---

## 5. RECOMMENDED PRIORITY QUEUE FOR CLAUDE

**1. Make Supabase actually usable — `supabase/schema.sql`.**
Replace the three `create policy if not exists` lines with `drop policy if exists …; create policy …;`. Then set `js/supabase-config.js` from a real project and test two browsers in one crew: sign a voyage on A, verify B receives the SOS within 1.5 s and both bosses show the same HP. Nothing downstream is worth fixing until two devices can share a fight.

**2. Stop the double payout — `Crew.resolveBattle` (`js/crew.js:452`) + `Battle.finish` (`js/battle.js:180-191`).**
Add an idempotency guard (`sofs_crew.data.resolved` or "lowest pid wins"), make `addPersonal/addHoard` skip the event push for victory credits, and clear `v.bossAt`/`v.stageDone` once. Also fix `Crew.pushEvent` eids (server-generated id or `bigint` cursor) and the `seenEid` watermark so late events are not dropped.

**3. Sync the First Mate — `Crew.offerMate` / `boardAsMate` / `applyTailwind` (`js/crew.js:520-556`).**
Persist `firstMate`, `boarding` and `tailwind` through a `sofs_defenders`-style row (or a `sofs_crew.data.mate` blob), extend the 1.5 s poll to read it, and have `Battle.stationDefs` honour a remote mate instead of the local `ai:true` stub. This is what makes "idle crew voyaging" real rather than a single-device illusion.

**4. Build the deck cutscene into the voyage loop — `Game.updateDeck` (`js/game.js:806`) + `Screens.drawDeck` (`js/screens.js:380`) + `Px.scene`.**
Auto-open the deck when a voyage departs and when the encounter starts (not only from the table), and add the three missing passive route events the brief names: flotsam harpoon (tap to hook bonus cargo), storm wheel trim (short steer-the-wheel mini-beat that removes a tailwind debuff), sandbar row-ashore (rhythm tap to free the hull). Each should write to the voyage (`cargo`, `limping`, `remainingMs`) so it is not cosmetic. `Px` already has every sprite these need.

**5. Finish the pixel pass where it is still clip-art, then fix wallet/mobile drift.**
Replace the `ellipse()` hull in `Art`'s sloop bake (`js/art.js:1863-1961`) and the gradient sky/sun in `js/stages.js:530-544` with dithered bakes (tile the same ramps from `js/px.js`); then remove the `G.gold` cache in favour of `Crew.personal()` at every read site, make `burnPirate` call `Crew.spendPersonal`, make `newGame()` reset `Crew.S`, add a `visibilitychange` audio resume, and force integer canvas scaling in `resize()` (`js/game.js:1609`).

After those five: fishing/cooking/pets and Athena/Pirate Legend are the two whole systems that have no code at all (section 3.4, 3.5). Both need design decisions, not just implementation — do not start them before the sync contract is stable.
