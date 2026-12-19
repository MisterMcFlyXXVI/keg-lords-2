# HANDOFF — Keg Lords

- **Repo:** `MisterMcFlyXXVI/keg-lords-2`
- **Cache:** `sw.js` = `keg-lords-v218`
- **Baseline:** `0caf8d1` plus Passes 1–4 (60/40 split, creator reset tombstones, touch commendations, portrait footers, unified K-11 ladder, outpost shop routing, minigame/battle input guards, CI gate and docs hygiene).

## Quick start

Keg Lords is a zero-build static HTML/JS PWA. Serve the repository root:

```bash
npm start                 # python3 -m http.server 3000
# or: python3 -m http.server 3000
```

Open `http://127.0.0.1:3000/`. Install dev dependencies with `npm ci` for the audit and gate tools.

```bash
npm run audit             # JS/MJS syntax + island audit + zero legacy foot-mode refs
npm run gate              # headless Chromium flow at 390x844 and 844x390
npm test                  # audit then gate
```

`npm run gate` needs a Chromium binary. CI runs both `npm run audit` and the gate (with Chromium system libraries installed) and uploads `verify_shots/gate-report.json` plus `gate-*.png` as artifacts. For a local gate run, install Playwright Chromium (`npx playwright install --with-deps chromium`) or point `KL_CHROME` at a Chromium executable (optional `KL_LIB_PATH` for extra shared libraries).

## Current world

- **106 live charts, 784 pins.** `node tools/audit-islands.js` reports `RASTER COVERAGE 106/106 (100%)`, `MAPS 106`, `MOORING ALIGNED 106/106`, `PROCEDURAL FALLBACKS 0`, `MAPS 108 PINS 784` (includes the two shared template charts), and `FLOATING 0`.
- Every live island is a committed `maps/<slug>/ground.png` painting rendered at native resolution. `js/raster-islands.js` carries the alpha-derived collision/shelf manifest; there is no procedural island fallback.
- The old walkable foot mode is retired. The audit gate asserts **0** runtime references to it; islands open as non-traversable scenic dioramas with pins, secrets, and challenges.
- World data lives in `worldMap.json`; map folders also contain `island.json` (hotspots, blurb, secrets, ambience). `tools/audit-islands.js` validates pins, secrets, journal entries, and moorings.

## Active systems

- **Title and opening:** mobile title layouts for portrait/landscape, New Voyage → Infinite Pirate Generator → Golden Sands wake-up → bottle note → pan to Larinna → starter sloop offer → live 24s cast-off with a skip plate → open-sea sailing toward K-11. `Intro.castOff()` drives the live unfurl camera inside `mode='sail'`.
- **Viewport and shell:** responsive buffers — 480-wide tall portrait, full-width 320-tall landscape, and legacy 480x320 desktop — with integer/pixelated rendering, safe-area insets, 44 CSS px touch targets, DOM d-pad/A-B controls, and brass/bone/steel HUD tokens (`js/viewport.js`, `index.html`).
- **Open sea:** raster sailing with steering, sail states, currents, tailwind, shoals, spyglass, ship cosmetics/livery, cargo chests and curses, fishing, pets, floating wreckage, and exploration events (`js/game.js`, `js/world.js`, `js/horizon.js`, `js/fishing.js`, `js/pets.js`, `js/curse.js`).
- **Dioramas and minigames:** scenic charts with pan/zoom, 16x16 pin art with expanded touch targets, boardable NPC talk sheets, field journal secrets, and the shared minigame shell (`dig`, `vault`, `lock`, `duel`) with wipes, hit-stop, shake, and tap/swipe/hold input (`js/island-diorama.js`, `js/minigame-shell.js`, `js/portraits.js`).
- **Progression and economy:** pirate ranks, guild/emissary tiers (pay bonus only while a flag flies; combat grade/sink scoped to the active faction; lower clears heat), outpost keepers routed to `Town.STORES` shops, ship upgrades, personal gold and crew hoard, cosmetics and guild milestone rewards, one canonical four-stage K-11 restoration ladder (legacy 3-tier saves migrate into `S.kit.r2/r3`; bonuses live only in `Restoration.voyBonus/hullBonus/hoardBonus`), the K-11 stronghold hall, and the Legend/Athena's Fortune track (`js/crew.js`, `js/extras.js`, `js/emissary.js`, `js/rewards.js`, `js/legend.js`, `js/costume.js`, `js/sailmotif.js`).
- **Commendations:** 38 tracked entries. All counters are wired (`storm`, `trim`, `shallow`, `bigfish`, `regions`, `trophy`, `bounty`, `cargo`, `treasure`, `letter`, `wreck`), K-11 kit-out counts only the four whitelisted props, reward descriptions match `Rewards.R`, and reward garments/sails map to registered items with matching names.
- **Story and trails:** the four-chapter Mister McFly XXVI story layered over the Gilded Sands arc, plus Cartographer's Trails, Explore/field journal, and the scrolling trail overlay (`js/story.js`, `js/arc.js`, `js/trails.js`, `js/explore.js`, `js/commend.js`).
- **Trails/exploration:** `Trails.start(0)` starts the three-leg short trail; pins are drawn by the diorama; rewards include gold, hoard, Pathfinder rank, and a cursed chest or collector's trinket.

## Cloud save and Supabase status

- **Supabase is configured** in `js/supabase-config.js`: project URL plus a public anon key (safe in the browser; RLS protects data). Accounts, shared worlds, and sync are optional; the game falls back to local play when offline or unconfigured.
- Schema and RPCs live in `supabase/schema.sql` (`kl_profiles`, `kl_worlds`, `kl_world_members`, `kl_world_events`, `kl_active_battles`; functions including `kl_save_profile`, `kl_create_world`, `kl_join_world`, `kl_leave_world`, `kl_my_worlds`, `kl_world_state`, `kl_hoard_add`, `kl_hoard_spend`, battle RPCs, and `kl_reset_world`). `supabase/restore_spend.sql` owns the K-11 restoration price list and must be applied in the Supabase SQL editor when that price list changes.
- **`kl_arc_v1` story/progression sync (v159):** `Arc.exportSave()` produces a canonical timestamped snapshot `{ v: 1, updatedAt, flags }` for the true milestone/tip flags (`bottle`, `sloop`, `seadog`, `maiden`, `crew`, `xmap`, `tip_*`). `Arc.mergeSave()` / `Arc.importSave()` union flags with true winning and keep the newest `updatedAt`, so one-time milestones are never cleared by a device with less progress. `Account.collect()` stores it at `wallet.arc`; `Account.applyCloud()` restores/merges it, `reconcile()`/conflict branches merge the cloud arc before presenting a save choice, and `KEEP THIS DEVICE` pushes the merged union. A merged local milestone missing from the cloud schedules a follow-up push.
- **Operational requirements:** apply `supabase/schema.sql` (and `restore_spend.sql`) to the project, set the Auth Site URL and redirect URLs for the deployed origin, and keep the `service_role` key out of the repo. The headless gate does not sign into a live Supabase account; verify account login, RLS, and magic-link redirects against the deployed origin before release.

## Verification gates and artifacts

- **`npm run audit`** (`tools/audit.mjs`): runs `node --check` on every `.js`/`.mjs` outside `node_modules`/`.git`, runs `tools/audit-islands.js` and asserts 100% raster coverage, aligned moorings, zero procedural fallbacks, zero floating pins, and zero legacy foot-mode runtime references.
- **`npm run gate`** (`tools/gate.mjs`): starts its own local static server and drives a fresh headless Chromium context at **390x844 (portrait, 2x DPR)** and **844x390 (landscape, 1x DPR)** through Title → New Voyage → Captain → Cast-off (24s timeline + SKIP tap) → Sail → Diorama overview → hotspot sheet → book overlay → mobile dialogue panel → dig minigame → Explore/Trail. It writes `verify_shots/gate-report.json` (per-viewport checks, state capture, errors, label `keg-lords-v218`) and exits non-zero on any failed check, page error, console error, or HTTP error. If Chromium cannot launch, it records a fatal report with a clear fallback message and exits non-zero instead of reporting a pass. No hardcoded workspace or shared-library paths remain; use `KL_CHROME` / `KL_LIB_PATH` only when overriding Playwright.
- **CI:** `.github/workflows/gate.yml` runs `npm ci` + `npm run audit` in an audit job and installs Chromium with system libraries (`npx playwright install --with-deps chromium`) to run `node tools/gate.mjs` in a gate job; `verify_shots/gate-report.json` and `gate-*.png` are uploaded as artifacts. `.github/workflows/bake-sprites.yml` remains the optional headless Blender sprite baker.
- **Verification artifacts:** `verify_shots/` keeps the committed historical captures plus the latest gate captures and `gate-report.json`; each gate run overwrites `gate-390-*.png`, `gate-844-*.png`, and `gate-report.json`. Retired scripts, the old `screenshots/` directory, and obsolete reports are not part of the current workflow.

## Recent changes (through v213)

- Unified the K-11 ladder: legacy tiers map onto the four Restoration stages (`S.kit.r2/r3/r4`), legacy stacked bonuses were removed, Stage 2's +10% voyage turn-in is applied in `Crew.turnIn()`, and copy now says STAGE consistently.
- Routed outpost keepers/hotspots and K-11 stalls to `Town.STORES` through `Town.open`/`Town.storeFor`, making weapons, tools/instruments, clothing, and Emporium pets/outfits reachable.
- Wired every commendation counter, whitelisted kit-out keys, aligned reward descriptions with registered items, and added missing reward entries.
- Gated `Emissary.payMult()` on an active flag, scoped combat grade/sink to the active faction, and cleared heat on lowering a flag.
- Fixed paid hull liveries 8/9, composed the eye-patch overlay in Costume strips/busts, defaulted unset themed ship slots to `hullSet`, resolved `RASTER_ALIAS` in portrait/hotspot lookups, and made unchanged ship renames free no-ops with correct crest progression.
- Removed hardcoded gate paths, added the CI gate job with report artifacts and fatal fallback reporting, refreshed stale `verify-v167/v168/v177` assertions, refreshed this handoff/README, and bumped `sw.js` to `keg-lords-v201`.
- Completed the K-11 legacy stage-4 migration (`hoardTier` and `Extras.restore` into `S.kit.r2/r3/r4`), hardened stale cloud-save/wallet rejection against reset tombstones, cleared held input when the Update modal opens, normalized `Town.storeFor` aliases, and bumped `sw.js` to `keg-lords-v202`.
- Fixed the clipped mobile diorama header label: the `JOURNAL n/total` button now sizes to its full text while the island title shrinks to fit, and bumped `sw.js` to `keg-lords-v203`.
- Inset the mobile diorama HUD inside the iPhone safe-area notch/home-indicator bounds so `< SHIP`, `JOURNAL` and `MAP` stay visible and tappable; added thumb-sized `<`/`>` turn arrows to the mobile captain generator and `^`/`v` page arrows to mobile Commendations; bumped `sw.js` to `keg-lords-v204`.
- Track 2 raster audit: verified all 100 map masters match their `source.*` dimensions 1:1, zeroed RGB in the fully transparent PNG palette slot across all 100 masters without touching alpha or semi-transparent reef/coast fringe, added reusable palette cleanup to the raster scripts, and bumped `sw.js` to `keg-lords-v205`.
- Track 3 sprite/portrait/ship audit: verified 252 ship PNGs, 18 themed sets and liveries 8/9 wiring; routed special/reward player costume busts to the existing pre-baked legacy artist and mapped the storefront Admiral Coat to the raster Admiral outfit; documented missing monster/overlay sheets in `TRACK3_SPRITE_PORTRAIT_SHIP_AUDIT.md`; bumped `sw.js` to `keg-lords-v206`.
- Track 4 monster art: sliced `assets/monsters/` sheets into 29 keyed PNGs (`scripts/slice-monsters.mjs`) with locked master cells and zero magenta/transparent RGB; wired six Megalodon variants plus the classic shark into `js/bosses.js`/`js/battle.js`, Kraken head and four tentacle poses into encounters, and Skull/Fleet/Tornado clouds into `js/horizon.js` sky events, all with procedural/baked fallbacks; bumped `sw.js` to `keg-lords-v207`.
- Visual polish pass: replaced the diagonal crosshatched diorama ocean with organic swell, sparse hash ripples and sunlit sparkles; moved the Golden Sands tavern captain/Larinna anchors and tavern hotspot onto the front steps and porch; centered deck captains and helm wheels inward on the quarterdeck and seated figureheads on the prow stem; rebuilt open-sea waves with layered troughs, whitecaps, drifting foam, soaring gulls and foam-ringed flotsam; added battle wave bands, spray, warm muzzle/lantern glow and ship pitch/bob; bumped `sw.js` to `keg-lords-v208`.
- Encounter names now use the Megalodon variant name (Shrouded Ghost, Shadowmaw, Crested Queen, Ancient Terror, Ashen Maw, Hungering One, Shark) in the battle HUD, intro/result text, crew SOS list, log lines and boss records, with a MEGALODON fallback; bumped `sw.js` to `keg-lords-v209`.
- Mobile UI audit (portrait and landscape): combat command bar now avoids the DOM D-pad/A-B pads (landscape docks it in the centre gap with compact labels on narrow phones; portrait uses a two-row bar above the pads) with larger touch targets; the DOM A/B captions switch to FIRE/REPAIR/WATER/LAMP/BRACE in battle; the pirate generator hides the DOM pads so its own turn arrows are clear; the three-faction island stage centres its 480x320 frame over a cabinet surround on mobile, drops its duplicate canvas touch pad and uses the DOM D-pad/A-B with JUMP/SLASH captions plus a larger EXIT plate; bumped `sw.js` to `keg-lords-v210`.
- Mobile pirate rename: added a `RENAME CAPTAIN` plate below the portrait confirm bar, a `RENAME` plate beside the landscape name plaque and a tappable portrait name plaque; all open a DOM captain-name modal (`#piratemodal`) with live sanitising, 14-character limit and 48px KEEP/CANCEL buttons so iOS and Android show their keyboard; the desktop inline keyboard naming is unchanged; bumped `sw.js` to `keg-lords-v211`.
- Live voyage watch view: setting a course from the chart on mobile now opens the 3/4 sea watch view, and signing or resuming a voyage does the same; the watch ship heaves and surges with streaming foam lines while the voyage clock runs; deck, live chart and cinematic states no longer hold the sloop, so the ship marker travels along the route on the chart (with a follow view that stops when the chart is dragged or an island is tapped) and closing the chart returns to the watch view; bumped `sw.js` to `keg-lords-v212`.
- Pirate sprite roster v214: re-sliced the three uploaded sheets (10x5 starter bases, 5x5 + 5x5 clothing rows) into 40 keyed/de-fringed 192x64 strips + 48x48 busts; registered 10 uniform-fit bases (5 male, 5 female) on the 10-slot Pirate Generator roster with legacy save aliases; mapped all 10 clothing rows to boots/coat/hat/bust slots with hideHair; synced dialogue/locker busts and eye patches; bumped `sw.js` to `keg-lords-v214`.
- iPhone top safe area: the whole game shell now starts below the status bar inset, and the viewport measures the usable height, so every canvas HUD and menu clears the blurry top bar in portrait and landscape; bumped `sw.js` to `keg-lords-v216`.
- Sailing SOS banner: the flashing CREW SOS strip on the sailing HUD is now a tap target that opens the crew battle (own or crewmate SOS); Watch Voyage SOS plaques open the correct voyage's battle; bumped `sw.js` to `keg-lords-v217`.
- Sailing view zoom and island diversions: the open-sea view now zooms with HUD `-`/`+` plates, mouse wheel and pinch (clamped 0.32x-1.6x, stacked with the spyglass) and labels visible islands plus off-screen "nearby island" edge plates. During a voyage the mobile HUD shows a `NEARBY` row and desktop the `[DROP ANCHOR]` button; one tap starts a short timed divert leg to an adjacent island (within 1.2 chart cells). The booked voyage clock, encounter and arrival pause at the same remaining time while away. On arrival a LANDFALL panel offers GO ASHORE (opens the island diorama for secrets, digging and skeleton duels) or RESUME COURSE; a loss of signal or closed tab finishes the divert leg by wall clock and reopens on the LANDFALL panel with the booked ETA intact. Bumped `sw.js` to `keg-lords-v218`.
- Watch Voyage trip view: the sea now streams left to right past the bow with depth parallax while a course is under way. Flotsam, siren rocks, surfacing mermaids (near lane at 2x), leaping fish and a patrolling fin ride endless lanes so items visibly pass the ship instead of sitting still; supply barrels drift and bob with wake and moving tap targets in portrait, landscape and desktop views; foam streaks, bow spray and wake run the right way, and a distant destination isle grows from a speck into a palm-lined beach with a harbour lamp as the voyage nears port; bumped `sw.js` to `keg-lords-v215`.
- Opening voyage pace and shoreline bottle: removed the 4-minute Golden Sands to Sea Dog exception so every route uses the chart pace (D-10 to K-11 is now about 26:43 and auto-sail moves at roughly manual full-sail speed instead of racing); redrew the opening message bottle as a corked green glass bottle with a rolled note, red seal and a wind-blown sand drift that blends into the beach; bumped `sw.js` to `keg-lords-v214`.

## Known limits

- Headless Chromium gate covers the fresh local flow and both mobile orientations; it does not test a signed-in live Supabase session, physical iOS Safari, or measured 60 FPS on device.
- Headless Chromium needs its system libraries. Install with `npx playwright install --with-deps chromium` (CI does this); if a custom build still misses libraries, set `KL_LIB_PATH`. Without a working browser the gate writes a fatal report and exits non-zero; it does not fall back to a fake pass. This cloud session could not launch Playwright, so the gate was not visually re-run here.
- Canvas text and hit targets were measured in headless Chromium; system UI labels inside DOM controls are not rendered as image text, so hitboxes were measured from `getBoundingClientRect()`.

## Key files

| Path | Role |
| --- | --- |
| `index.html` | Shell, CSS HUD, touch controls, script boot order |
| `sw.js` | Offline app-shell cache (`keg-lords-v218`); Supabase traffic bypasses cache |
| `js/game.js` | Boot, loop, input routing, sailing, save/load |
| `js/island-diorama.js` | Scenic island charts, pins, sheets, secrets, dialogue, challenges |
| `js/intro.js` | Golden Sands opening and live cast-off controller |
| `js/account.js` | Account modal, cloud profile collect/apply/reconcile/push |
| `js/arc.js` | Gilded Sands opening flags (`kl_arc_v1`) and cloud merge helpers |
| `js/story.js` | Four-chapter story arc and chapter progression |
| `js/minigame-shell.js` | Shared dig/vault/lock/duel minigame shell |
| `js/trails.js`, `js/explore.js` | Cartographer's Trails and Explore/field journal |
| `js/crew.js`, `js/extras.js` | Wallet, shared worlds, hoard, guilds, inventory, save exports |
| `tools/audit.mjs`, `tools/gate.mjs` | Repeatable audit and visual/flow gate |
| `tools/audit-islands.js` | Island raster/pin/secret/mooring audit |
| `supabase/` | Schema, RPCs, and restoration spend SQL |
| `verify_shots/` | Saved verification captures and the latest `gate-report.json` |
