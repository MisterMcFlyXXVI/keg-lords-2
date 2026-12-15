# HANDOFF — Keg Lords (GBA pixel PWA)

**Repo:** `MisterMcFlyXXVI/keg-lords-2`
**Canonical faction names (15 Dec 2026): display names reverted, save keys untouched.**

- **Faction labels.** `Crew.FACTION`, `Emissary.FACTIONS`, `Extras.GUILDS`, the town directory in `js/town.js`, the outpost landmark names in `js/world.js`, the portrait subtitles and dialogue in `js/portraits.js`, the Trails reward line and the guild milestone coats now read **Gold Hoarders**, **Order of Souls**, **Merchant Alliance**, **Hunter's Call** and **Reaper's Bones**. The internal ids stay `hoarders`, `souls`, `merchant`, `anglers` and `reaper`, so every existing save still loads. Emissary short labels are `HOARDERS`, `SOULS`, `MERCHANT`, `HUNTER`, `REAPER`.
- **Legend and Sea Dog.** The guild standing panel and the Legend Voyage title now read **Athena's Fortune**, and the ghost livery, set, coat and circlet carry the same name. The K-11 tavern keeper is tied to **The Glorious Sea Dog**. Rank names (`PIRATE LEGEND`) and the Spectral Grotto place name are unchanged.
- **Data and generators.** `worldMap.json` building and landmark notes, `tools/build-diorama-jsons.js` and `tools/calibrate-scenic.mjs` use the same names, so a rebuild stays canonical. The two `maps/*/island.json` blurbs that said "the Syndicate" now say "the Alliance". No ground bitmap and nothing under `maps/_inbox/` was touched.
- **Verification.** A case-insensitive search for `Treasure Guild`, `Skull Order`, `Trade Syndicate`, `Angler's Guild` and `Spectral Legend` across `js/`, `worldMap.json`, `maps/*/island.json`, `tools/` and `sw.js` returns zero matches. `node --check` passes on all 17 changed scripts, both edited JSONs parse, `node tools/audit-islands.js` is unchanged (108 maps, 784 pins, 0 floating), and `verify_shots/capture-pass2.mjs` still passes **46/46 with 0 HTTP, page or console errors**. `sw.js` is `keg-lords-v150`.

**Pass & Polish (14 Dec 2026): touch targets, overlay close paths, minigame juice and a gradient-free buffer.**

- **Touch targets.** `hotspotAt` in `js/game.js`, `Extras.tap`, `Emissary.tap` and the diorama's own `tap` now expand every small drawn hotspot to at least 46 CSS px, measured from the live canvas rect and clamped to 24-72 buffer px. An exact hit always wins; otherwise the nearest expanded box takes the tap, so dense rows (shop stock, guild rows, map tabs) still resolve to the row you touched. Diorama pins keep their 16x16 art with a 56-76 buffer px target and secrets get a 30+ px radius. `.pxbtn` is 44x44 CSS px, the d-pad cells are 50.7 px (44 px at the 520 px landscape breakpoint) and the account modal buttons are 44 px tall.
- **Overlay flow.** The chart HUD owns the top bar: `syncChrome` hides the DOM SPY/MUSIC/MAP cluster while a chart session is open, so it can no longer sit on the JOURNAL button or steal a close tap in a tight window. The chart HUD gained `MUSIC ON/OFF` and `MAP` buttons in the bottom row (both 56 buffer px tall). The shop and tavern now draw a real `CLOSE` plate (the shop's top strip was the only tap-out and the category tabs covered most of it); the guild hub, map X, hall, grotto, servant and discovery cards all keep a visible close path.
- **Minigame juice.** Hit-stop is counted in 60 Hz frames (1-3) so a slow frame cannot swallow the freeze, and the shake peak is held during the freeze. A win fires a 45 ms stop, 2 px shake, a stepped gold frame flash and the reward burst; a loss fires a 45 ms stop, a shake and a dust burst. Vault ring targets are 56 buffer px. The shanty counts a resist only for a mistimed tap within 44 px of the beat line, so a stray palm or a fast double tap no longer breaks the calm.
- **Audio.** `Chiptune` parks its scheduler on `visibilitychange` and resumes on return with a re-entry guard, so the two listeners (`audio.js` and `game.js`) cannot restart the tune twice. SFX and instrument notes are skipped while the page is hidden. The MUSIC toggle is respected across unlock, background and resume (verified).
- **Visual grounding.** The last smooth gradients in the buffer are gone: the Roar lava bloom, the Wilds lantern glow and the lava-crystal halo are hard-edged dithered diamonds (`atmoGlow`), the Wilds cloud shadows are stepped 4x2 dither bars and the caldera smoke is blocky pixel puffs. The DOM shell lost its two radial gradients (`#stage`, A/B buttons) for flat 4-tone fills with hard inset steps. The tavern tool row moved into the open band above the donate/rest plates so nothing overlaps.
- **Verification.** `node --check` passes on every changed file; `node tools/audit-islands.js` still reports **108 maps, 784 pins, 0 floating**. `node verify_shots/capture-pass2.mjs` runs the real canvas at **390x844 touch** and **1440x900 mouse**: first-gesture audio unlock, mute + background resume, every HUD and sheet button >= 44 CSS px, an off-centre pin tap, a secret tap, journal, map, shop, tavern and guild close paths, all four minigames played to a paid win with hit-stop, shake and particles observed, and an instrumented 2D context that reports **0 gradients, 0 shadowBlur, 0 filter blur**. **46/46 checks pass, 0 HTTP errors, 0 page errors, 0 console errors**; shots are `verify_shots/p2-<viewport>-*.png` and the report is `pass2-report.json`. `sw.js` is bumped to `keg-lords-v149`.
- **Not verified.** A physical iOS Safari run and the 60 FPS target on a device. The DOM labels inside the A/B and top-right buttons do not render in this headless container (it has no system fonts, so the spans measure 0x0); canvas text and every hit target were measured and are correct.

**Pass 1 Island & Loot charts (14 Dec 2026): 7 small islands and 6 Sea Forts at native 1:1.**

- **13 uploads swept.** `scripts/process-inbox-scenic.mjs` routed every `maps/_inbox/` painting to `maps/<slug>/source.jpeg` and a keyed `ground.png` at the **exact source size** (2304x1728 for the three Roar/shore squares, 2688x1512 for the rest). The processor asserts the size after the PNG encode and fails the run on any mismatch, so no chart is ever downsampled. `maps/_inbox/` now holds only `.gitkeep`.
- **Keying and palette.** `keyOuterOcean` floods only the border-connected sea and keeps a soft reef shelf, so surf, sandbars, docks and fort walls stay opaque with no cyan rim. `scripts/lib/scenic-grade.mjs` adds the regional grade after the key: the Devil's Roar rows (`v19-flames-end`, `u21-roaring-sands`) grade every green leaf to ash brown (**measured 0 green pixels** in both `ground.png` files) and the four Wilds rows (`q6`, `p13`, `s6`, `p14`) get a 70% desaturation with a cool shadow. `scripts/rebuild-grounds.mjs` applies the same grade when it re-keys from `source.jpeg`.
- **Registration.** `PASS1_ISLES` in `scripts/lib/scenic-catalog.mjs` carries the canonical name, grid, region and live id for all 13. `scripts/register-scenic.mjs` writes them to `worldMap.json` (all 13 squares verified). The seven small islands already had live terrain in `js/world.js`; the six forts are new fort rows there (`royalcrest`, `imperialcrown`, `ancientgold`, `brinestone`, `traitorsfate`, `mercysend`). `js/island-diorama.js` maps every id to its folder.
- **Hotspots and secrets.** `tools/calibrate-scenic.mjs` has a `PASS1` block on the native-pixel analyser: small islands get mooring / buried cache / riddle stone / captain, forts get dock / courtyard raid / strongroom vault / garrison cache, each with a name that carries the chart. Every chart also gets **3 subtle secrets** (glint, bottle, rune or crab) from the regional cue table. `node tools/audit-islands.js` reports **108 maps, 784 pins, 0 floating**.
- **Verification.** `node verify_shots/capture-pass1.mjs` boots the game at 512x384 @4x, enters all 13 charts and shoots `verify_shots/<slug>-ingame.png` over the animated sea with the pins and HUD: **13 shots, 0 failed images, 0 weak pins, 0 HTTP errors, 0 page errors**. Two close-ups (`j6-royal-crest-fortress-closeup.png`, `v19-flames-end-closeup.png`) pin the camera at `D.zoom = 1 / fitZoom`, one painting pixel per screen pixel, to prove the 1:1 sharpness. `sw.js` is bumped to `keg-lords-v148`.
- **Not verified.** A physical iOS Safari run and the 60 FPS target on a device. The diorama keeps `imageSmoothingEnabled = false` on the main and offscreen buffers at every zoom.

**Pass 1 Island & Loot minigame suite (14 Dec 2026): four GBA minigames in one shared shell.**

- `js/minigame-shell.js` (new, `window.Minigame`) is the only renderer for a chart challenge. It draws a 480x320 bezel on the GBA buffer with `imageSmoothingEnabled = false`, a stepped 220 ms entrance wipe and 180 ms exit wipe, 30-50 ms hit-stop, 1-2 px quantized shake, pooled 1-2 px particles, 1 px `#14100d` outlines and dithered 4-tone ramps. Every action is a tap, swipe or hold inside a target of at least 56 buffer px (44 CSS px at the 390 px phone viewport); `dt` is capped at 50 ms so a long frame cannot skip a parry window or a falling note. It runs inside the existing rAF loop, so no timers are added.
- `assets/minigames.png` (new) is a 256x256, 8x8-cell atlas of 56 sprites: shovels and spoil piles, 8 strata tiles, 8 chest lids, brass pins/picks/plates, rune tiles, slash arcs, elemental cues, notes and a concertina. `tools/bake-minigame-atlas.mjs` bakes it pixel by pixel through `sharp` (raw RGBA, alpha exactly 0 or 255, 1 px outline, self-check on cell edges).
- **Four games.** Dig: a cross-section pit with three strata, a sweet spot that walks along the rhythm bar on every strike, a metal clank and a chest at depth 3. Vault: 3-5 carved stone rings with rune plates, a north keeper and an hourglass timer. Lock: a brass escutcheon with a pin stack and a gold shear line, 3 picks; when a cursed chest is aboard (Sorrow / Rage / Thousand Grogs) the lock ends in a three-rope shanty-soothe lane stage and calms that chest. Duel: an over-the-shoulder captain (baked back view with the equipped `costume.js` gear) against a 3-frame skeleton captain or lord in Gilded, Shadow and Ashen skins, with weapon glints, tap parries, swipe dodges for red overheads, stagger windows and one heavy cut per stagger.
- **Wiring.** `IslandDiorama.startChallenge` still builds the same `D.challenge` record and opens the shell; `tap`, `down`, `move`, `up`, `pressA`, `update` and `drawChallenge` route to `Minigame` while the shell is active, and the chart HUD cannot steal a swing. Rewards, journal XP, the clean-run +25% bonus and the toast stay in `challengeWin`/`challengeLose`, so every hotspot pays through one path. Kind mapping: a cursed chest in the hold gives the pin-tumbler lock; an Ancient Isles chart (or a 6/11 hotspot hash elsewhere) gives the riddle vault; the rest are locks. Duel skins: Roar is Ashen, Wilds and Frost are Shadow, the Shores and Ancient Isles mix Gilded and Shadow.
- **Verification.** `node --check` passes on every changed `.js`/`.mjs`. `node verify_shots/capture-minigames.mjs` boots the game at 512x384 @4x, opens one hotspot of each kind on Plunder Valley and drives the real canvas with mouse taps and swipes: **4/4 paid wins, 0 missed inputs, 0 HTTP errors, 0 page errors, 0 console errors**; the shots are `verify_shots/minigame-*.png` and the report is `minigame-report.json`. `node tools/audit-islands.js` still reports **95 maps, 690 pins, 0 floating**; no chart, `maps/_inbox/` or processed render was touched. `sw.js` is bumped to `keg-lords-v147` and caches the shell and the atlas.
- **Not verified.** A physical iOS Safari run and the 60 FPS target on a device (no device attached); the shell draws in the existing 60 FPS loop and adds no per-frame allocation beyond the bounded particle pool.

**Frozen Frontier + seapost pass (14 Dec 2026): 9 ice charts and the Devil's Roar seapost painting at native resolution.**

- `maps/_inbox/` is empty. The nine *Frozen Frontier* uploads are now `maps/<grid>-<slug>/source.jpeg` plus a full-resolution, alpha-keyed `ground.png`: Rimehold C-21 (2688x1512), Glacier's Maw Fort C-18 (2688x1512), Shatterglass Reach E-23, Wraithwind Spire A-22, Frostfang Caldera B-24, Driftice Islet B-19, Shivering Shoals D-25, Rime Cay A-16 (all 1344x756) and the Frostbound Seapost E-20 (2304x1728). No resize call runs: `ground.png` is the exact source size, checked by `verify_shots/frost-check.mjs`.
- **Keying.** The normal reef keyer eats these charts: shadowed snow is pale blue and reads as water, so C-21, E-23 and A-16 lost their snow fields. Every frost row carries `keyMode: 'silhouette'` (texture silhouette, `silClose: 4`, `minLand: 300`), which keeps snow, glacier ice, surf, drift floes, piers and buildings. The Frostbound Seapost also sets `keyTopClean: 0.16`: the new `dropTopIce()` pass in `scripts/lib/ocean-key.mjs` drops small pale distant-berg fragments that the smooth horizon leaves adrift in the keyed sea. All four canvas corners of every ice chart are alpha 0, and there are 0 grass-green pixels in the batch.
- **World table.** Six new frost isles join `js/world.js`: `glaciersmaw` C-18 fort, `shatterglass` E-23 large, `wraithwind` A-22 large, `frostfang` B-24 large, `driftice` B-19 small, `shivering` D-25 small. Two cells were reassigned to the painted charts: E-20 `whitecap` becomes the `frostbound` seaport and E-23 `frostbite` becomes `shatterglass` (the old ids are gone; the frost sea still has one seaport). The outpost `rimehold` C-21 and the isle `rimecay` A-16 keep their ids. All nine are mapped in `js/island-diorama.js` (`SLUGS`) and registered in `worldMap.json`.
- **Pins.** Rimehold carries 5 pins (mooring & shipwright yard on the harbor pier, hearth tavern, hoarder tent, outfitter, emissary table). Glacier's Maw Fort carries 4 (dock, captain raid, strongroom, garrison cache). The six wild isles carry 4 each (mooring, buried cache, riddle stone, frost captain). The Frostbound Seapost carries the trader and the pier mooring. Secrets: 3-4 per isle (snow crab, ice-glint, frozen bottle, rime-cut rune) and exactly 2 per seapost.
- **Devil's Roar seaposts.** `roar-seapost-template.JPG` became `maps/_shared/roar-seapost-source.jpeg` + `roar-seapost-ground.png` (2304x1728, outer deep ocean at alpha 0 with no cyan halo). `y12-brians-bazaar` and `u20-roaring-traders` now point at that painting (`../_shared/roar-seapost-ground.png`) instead of the shore/ancient/wilds seapost art, with their own calibrated trader, mooring and 2 secrets. `maps/roar-seapost-template/` is the template chart. The six other seaposts keep `maps/_shared/seapost-ground.png`. All 8 seaposts have 0 grass-green pixels.
- **Calibration.** `tools/calibrate-scenic.mjs` gained `FROST_ISLES` (with `frostPins`/`frostSecrets`) and the roar seapost block; `CALIB_ONLY=frost` and `CALIB_ONLY=roarseapost` keep a run inside one batch. `node tools/audit-islands.js`: **95 maps, 690 pins, 0 floating pins, 0 duplicate journal entries, 0 duplicate hotspot names**.
- **Verification.** `node verify_shots/capture-frost.mjs` boots the game in headless Chromium at 512x384 @4x, enters all 11 charts and writes `verify_shots/<grid>-<slug>-ingame.png` plus `frost-ingame-report.json`: 0 failed images, 0 weak or off-map pins, 0 HTTP errors, 0 page errors. Two 1:1 close-ups: `c21-rimehold-outpost-closeup.png`, `e20-frostbound-seapost-closeup.png`. `node verify_shots/frost-check.mjs` writes `frost-native-dimensions.json` and `.md` (source vs ground, keyed share, snow/ice share, grass pixels) and reports 9 charts, 0 flagged. Rimehold, Frostbound, Brian's Bazaar and the raw previews of all nine were inspected by eye.
- `sw.js` is bumped to `keg-lords-v146`.
- **Not done, on purpose.** `foreground.png` with `sortY` bands and `collision.json` are not written: the non-traversable diorama has no sprite depth sort and no walk mesh, so those files would be dead weight (section 1.0). Not verified: a physical iOS Safari run, and the 60 FPS target on a device.

**Devil's Roar pass (14 Dec 2026): all 12 Roar scenic charts at native resolution.**

- `maps/_inbox/` is empty. The 12 *Devil's Roar* uploads are now `maps/<grid>-<slug>/source.jpeg` plus a full-resolution, alpha-keyed `ground.png` at 2304–2688 px wide: Ashen Reaches V-23, Fetcher's Rest V-12, Flintlock Peninsula W-14, Ruby's Fall Y-16, The Devil's Thirst W-21, Brimstone Rock X-18, Cinder Islet U-14, Cursewater Shores Y-13, The Forsaken Brink U-16, Glowstone Cay Z-18, Magma's Tide Y-20 and Scorched Pass X-11. The upload folder `x19-scorched-pass` keeps its name; the chart square stays canonical at X-11.
- Every ground is the exact source size (2304x1728, 2496x1664 or 2688x1512) with no resize call. The outer sea is alpha 0 with no cyan halo; black-ash beaches, basalt cliffs, lava rivers, piers and offshore rocks stay opaque. A painted chart frame along the canvas edge is dropped, because it would float over the animated sea.
- Five uploads paint a flat, dark slate sea that the blue-water test cannot see. They carry `keyMode: 'silhouette'` in the catalog and use the texture-silhouette keyer with `silClose: 4`, which keeps smooth dark rock and lava fields solid. The other seven use the normal reef keyer. The blue test now accepts blue-violet sea (`g >= r-2`).
- Every chart has 4 calibrated 16x16 pins (mooring, buried cache, riddle stone, ashen captain) and 3–4 volcanic secrets (obsidian glint, ashen journal bottle, magma-cut rune, cinder crab). `node tools/audit-islands.js`: **85 maps, 622 pins, 0 floating pins, 0 duplicate journal entries, 0 duplicate hotspot names**.
- **Verification.** `node verify_shots/capture-roar.mjs` boots the game in headless Chromium at 512x384 @4x, enters every chart and writes `verify_shots/<grid>-<slug>-ingame.png` (12 shots, 2048x1536) plus `roar-ingame-report.json`: 0 failed images, 0 weak or off-map pins, 0 HTTP errors, 0 page errors. Two native 1:1 close-ups (`v23-ashen-reaches-closeup.png`, `z18-glowstone-cay-closeup.png`) confirm sharp pixels at the deepest zoom. V-23, W-14, U-14 and Z-18 were inspected by eye at full size.
- `sw.js` is bumped to `keg-lords-v145`.

**Wilds pass (14 Dec 2026): all 15 Wilds scenic charts at native resolution.**

- `maps/_inbox/` is empty. The 15 *Wilds* uploads are now `maps/<grid>-<slug>/source.jpeg` plus a full-resolution, alpha-keyed `ground.png` at 2304–2688 px wide: Old Faithful Isle M-4, Marauder's Arch Q-3, Kraken's Fall R-12, Shipwreck Bay M-10, The Crooked Masts O-11, The Sunken Grove P-7, Blind Man's Lagoon N-6, Black Water Enclave R-5, Black Sand Atoll O-3, Scurvy Isley K-4, Isle of Last Words O-9, Tri-Rock Isle R-10, Liar's Backbone S-11, Shiver Retreat Q-11 and Picaroon Palms I-4.
- Picaroon Palms is canonically in the Shores of Plenty, so it keeps `region: 'shore'` inside the new `WILDS_ISLES` batch. Every grid is registered in `worldMap.json`; no `js/world.js` table change was needed because all 15 live ids already existed.
- The reef keyer now restores enclosed interior pockets after the border flood, so painted lagoons and caves stay opaque while the outer sea goes to alpha 0. R-5's olive field uses the per-map `keyBg` option and the texture-silhouette keyer, because the normal colour flood ate its dark rock wall; the result keeps the whole cliff and the offshore islet.
- Every chart has 4 calibrated 16x16 pins and 3–4 diegetic secrets. `node tools/audit-islands.js`: **73 maps, 533 pins, 0 floating pins, 0 duplicate journal entries, 0 duplicate hotspot names**.
- **Verification.** `node verify_shots/capture-wilds.mjs` boots the game in headless Chromium at 512x384 @4x, enters every chart and writes `verify_shots/<grid>-<slug>-ingame.png` (15 shots, 2048x1536) plus `wilds-ingame-report.json`: 0 failed images, 0 weak or off-map pins, 0 HTTP errors, 0 page errors. R-5, P-7, O-3 and M-4 were inspected by eye at full size.
- `sw.js` was bumped to `keg-lords-v144` for that pass (current: `keg-lords-v145`).

**Quality pass (14 Dec 2026): every scenic chart renders at device resolution.**

- `index.html` adds `#scenic`, a second canvas behind the 480x320 `#screen`. In a diorama, `js/island-diorama.js` paints the sea, the chart and the shoreline surf into `#scenic` at device resolution (`devicePixelRatio`, capped at 3x and 4.6 MP); `#screen` goes transparent and keeps the pins, HUD and text at native GBA pixels.
- Sampling uses the densest mip that covers the screen texels: high-quality smoothing when downscaled or upscaled, exact nearest at 1:1. `maxZoom()` stops near native (about one chart pixel per device pixel), not one chart pixel per buffer pixel.
- `resetBuffer()` restores the opaque buffer and hides `#scenic` on `leave()`/`finishIntro()`. `resize()` keeps both canvases on the same rect. The procedural fallback chart uses the same path with nearest-neighbor pixels.
- Verified: `node verify_shots/capture-ancient.mjs` (16 shots, 0 weak pins, 0 HTTP/page errors), `node tools/audit-islands.js` (58 maps, 422 pins, 0 floating), plus desktop 1x, phone 3x, portrait 3x, deep zoom, shop overlay, resize, intro and returned-to-sea checks. Pan stayed at ~60 fps (median 16.7 ms) at 1920x1280.
- `sw.js` was bumped to `keg-lords-v143` for that pass (current: `keg-lords-v144`).
- **New chart rule.** Add each painting to `maps/_inbox/` at its full upload size, at least 2300 px wide. Do not resize, crop or pre-scale it. `process-inbox-scenic.mjs` and `rebuild-grounds.mjs` keep `ground.png` at the exact native size and fail the job if it shrinks. `paintScenic()` in `js/island-diorama.js` is the only chart draw path, so every new chart gets the device-resolution layer automatically; never add a per-chart draw path or a 480x320 bake.

**Previous pass (14 Dec 2026): the 16 Ancient Isles scenic dioramas.**

- `maps/_inbox/` is empty. All 16 *Ancient Isles* paintings are now `maps/<grid>-<slug>/source.jpeg` plus a full-resolution, reef-safe alpha-keyed `ground.png`: no downsampling, outer deep ocean at alpha 0 with no neon rim, and turquoise shelf, surf foam, inner lagoons, beaches, limestone, ruins, totems, bridges and jungle kept intact.
- Great and mid-size isles: Thieves' Haven L-20, Plunder Valley G-16, Devil's Ridge P-19, Crook's Hollow M-16, Shark Bait Cove H-19, Snake Island K-16, Discovery Ridge E-17. Small cays: Chicken Isle I-16, Fools Lagoon I-14, Castaway Isle K-14, Paradise Spring L-17, Cutlass Cay M-18, Mutineer Rock N-19, Lookout Point I-20, Booty Isle K-20, Barnacle Cay O-15. The upload folder `j14-castaway-isle` keeps its name; the chart square stays canonical at K-14.
- Every chart carries 4 calibrated 16x16 pins (mooring, buried cache, riddle stone, skeleton captain) and 3-4 diegetic secrets. `node tools/audit-islands.js`: **58 maps, 422 pins, 0 floating pins, 0 duplicate journal entries, 0 duplicate hotspot names**.
- `scripts/lib/scenic-catalog.mjs` gained `ANCIENT_ISLES`; the inbox sweeper, `scripts/register-scenic.mjs` and `tools/calibrate-scenic.mjs` read it. `CALIB_ONLY=ancient` (also `scenic`, `outposts`, `seapost`) keeps a calibration run inside one region, because a full run rewrites every scenic chart.
- `js/island-diorama.js` maps the 16 live island ids to their chart folders.
- **Verification.** `node verify_shots/capture-ancient.mjs` boots the game in headless Chromium at 512x384 @4x, enters every chart and writes `verify_shots/<grid>-<slug>-ingame.png` (16 shots, 2048x1536) plus `ancient-ingame-report.json`: 0 failed images, 0 weak or off-map pins, 0 HTTP errors, 0 page errors. All 16 shots were inspected by eye.
- `sw.js` is bumped to `keg-lords-v142`.

**Previous pass (14 Dec 2026, overnight): gameplay loop + faction contracts + sea encounter polish.**

- **42 chart audit.** `tools/audit-islands.js` (new) checks every primary pin against `ground.png` alpha and checks hotspot/secret labels. Final report: **42 maps, 303 pins, 0 floating pins, 0 duplicate journal entries, 0 duplicate hotspot names**. Every chart now has **3–4 secrets** (37 maps with 3, 5 with 4; range 2–4). Run `node tools/audit-islands.js` for a report, `--fix` to repair.
- **K-11.** `crew` opens the Grand Hall and `grotto` opens the Spectral Grotto. The hall shows all four Crew Hoard stages (0 / 10,000 / 20,000 / Pirate Legend), costs, per-stage perks, tier banners/lanterns on the chart, a working fund button with 56-canvas-px hit areas, and the Legend entry when three guilds reach 50.
- **Regional minigames.** One ladder drives digs, multi-dial locks and parries: shore zone 0.150 / 3 dials / 0.72 speed, ancient 0.130 / 4 / 0.82, wilds 0.112 / 4 / 0.92, roar 0.096 / 5 / 1.02, frost 0.082 / 5 / 1.12 (fallback charts in the Frozen Frontier use the frost row). Verified D-10 (shore), Q-17 (ancient), P-9 (wilds), Z-11 (roar) and I-12 lock (4 dials); a clean run pays +25%.
- **Elemental captains.** Gilded: `[B]` water gives 5s rust and 1.6x damage. Shadow: `[B]` lantern gives 4s lit and 1.8x damage. Ashen: fire is doused at the centre station, then the follow-up centre `[A]` lands a −35 cutlass combo. Captain sprites, auras, wakes, telegraphs and a dynamic `[B]` label are in `js/battle.js`.
- **Trade Syndicate cargo.** Rum loses condition to time and cannon hits; plants and animals lose condition over time, reset at a landing, or via a 60s `[A]` care action while sailing. Payout scales with condition and speed; the deck shows the meal buff and the sail HUD offers the care action.
- **The Servant of the Flame (I-12).** Takes every loot tier, pays 1.25x under a Reaper flag plus the Servant bonus, adds Emissary grade/heat, and raises sea ambush odds through `Emissary.hunterRoll()`.
- **Sea and deck polish.** Pet warnings fire 5s before a boss encounter and when a chart has uncollected secrets. Skillet cooking shows the four-stage RAW/SEAR/GOLD/BURN strip and buff. The always-on `NEXT:` HUD line follows a voyage, an open chart, or a fresh Tavern Rumor/Bottled Lead; turn-ins, digs and cargo stows call `ensureLead()`.
- **Audio / persistence.** `ensureAudio()` now retries `Chiptune.init()` on later gestures, because iOS Safari can refuse the first trusted tap; verified a real button tap moves the context from `none` to `running` in Chromium. `Game.save()`/`load()` round-trips `keg_lords.save.v2`; crew saves remain in `keg_lords.crew.v1`.
- **Verification.** `node --check` passed on all **85** `.js`/`.mjs` files. Portrait 390×844 and landscape 844×390 screenshots are in `verify_shots/overnight-*.png` (shop, secret, journal, K-11 hall/overview, I-12 servant, deck, galley, battle, landscape). `sw.js` is bumped to `keg-lords-v141`.

**Not verified in this pass:** a physical iOS Safari run and the 60 FPS target (no device attached); Supabase cloud sync (the repo has placeholder credentials, so all tests were offline); and a complete touch-only playthrough (shop, secret and journal taps were tested, while captain/cargo/challenge mechanics were exercised through their public game calls).

Read section 2 before touching anything. The save format, the crew economy and the SQL functions are the parts that break players' progress.

### 1.0 Current island architecture (read this first)

- `js/island-diorama.js` is the landing layer. `enter()` draws `maps/<slug>/ground.png` and `island.json`; `enterFallback()` paints a procedural scenic chart for islands without a map. On-foot walking, `foreground.png`, `collision.json` and `RasterIsland` are retired.
- 58 maps exist. Each has `hotspots`, `secrets`, `ambience`, `water` and `spawn`. Hotspots open the sheet, then `shop`, `tavern`, `guild`, `journal`, `emissary`, `voyage` or a challenge.
- `handleTap` sends taps to the diorama only when `Game.g.mode === 'diorama' && Game.g.state === 'play'`. All overlays therefore receive normal hotspots. When a diorama overlay is open, the game shows A/B again so mobile players can always close it.
- A/B remain hidden in the scenic view itself. The canvas shows `< SHIP`, `JOURNAL`, the sheet and the bottom hint instead.
- The image cache is capped at two decoded charts. Eviction sets `Image.src = ''` (or calls `ImageBitmap.close()`) and zeroes every mip canvas; `IslandDiorama.cacheInfo()` reports the live set.
- Intro loading and error states are canvas screens inside the diorama. `CHART MISSING` offers `RETRY` and `EXIT TO SEA`; `[B]` or `introBack()` at the wake stage exits to sea. It never waits behind a hidden A/B button. Normal landings with a missing chart also offer `RETRY` and `BACK TO SEA`.
- Ambient wildlife is procedural: two wheeling gulls, a perched gull and up to two scuttling crabs, alongside the map's smoke, lantern, palm and banner entries.

---

## 1. ARCHITECTURE & FILE MAP

### 1.1 Runtime shape

Zero build step, zero bundler, zero `package.json`. Plain ES5 script tags in a fixed order; every module is an IIFE that hangs one object on `window`. Host it from any static server (`python3 -m http.server 3000`), install via the service worker.

| Path | Lines | Responsibility |
|---|---|---|
| `index.html` | 289 | Markup, all CSS (inline `<style>`), canvas, D-pad/A/B/menu/music/spy buttons, boot splash. Script order matters (see 1.4). |
| `js/island-diorama.js` | 1466 | Scenic landing engine: chart cache, mips, shoreline surf, hotspot pins, secrets, journal, intro, wildlife and the 2-chart eviction cap. |
| `js/ui-pins.js` | 75 | `Pins` sprite sheet loader for `assets/ui-pins.png`; matrix fallback. |
| `assets/ui-pins.png` | — | 144x16 pin sheet: anchor, tankards, chest, skull, crate, cutlass, banner, quest, key. |
| `maps/*/island.json`, `maps/*/ground.png` | 58 maps | Non-traversable scenic charts, hotspots, secrets and ambience. Audited by `tools/audit-islands.js` (pin alpha + label uniqueness). |
| `verify_shots/shoot-f7.js`, `shoot-k11.js` | — | Playwright diorama proof scripts (390x844 overview, sheet, secret). |
| `js/art.js` | 2331 | Legacy GBA art kit: tiles for 4 biomes, props, shore/fringe/water-edge, `Art.panel` window frames, fonts, 32×40 captain (`drawCaptain`), NPC portraits, map sloop bake, ship liveries. |
| `js/px.js` | 1441 | **New** pixel engine (`window.Px`). Owns all offscreen bakes + scene layers for Deck cutscene and Naval SOS. Exposes `Px.scene/sky/ocean/crests/landmarks/deck/sail/helm/meg/skelly/tentacle/cannon/reticle/B`. |
| `js/world.js` | 1567 | World generation: 93 islands across 4 regions, terrain grid, region field/weights, props, geysers, walkability, `World.at/blocked`, seaports, forts, hideout K-11. |
| `js/game.js` | 2436 | Main loop, input, state machine, overworld update/draw, sailing, hazards, weather particles, save/load, `window.Game`. Diorama taps route only while `state === 'play'`. |
| `js/ui.js` | 599 | Title screen, ship's chart (map tabs), HUD, parchment maps bake, dialogue box, rank table, legacy shop item list. |
| `js/screens.js` | 713 | Full-screen overlays: shop, tavern (K-11 ledger), tally, voyage, crew roster, deck cutscene frame + barrels. Shop tabs and close strips use 56 canvas px (44 CSS px at 390) hit boxes. |
| `js/battle.js` | 762 | Naval SOS defense: phases, boss AI, cannon/brace, multi-crew defenders, HUD, monster/tentacle drawing (delegated to `Px`). |
| `js/stages.js` | 890 | Faction land stages: side-scroller (Hoarders), 3-wave arena (Souls), cargo run + snake concertina (Merchant). |
| `js/crew.js` | 611 | **Persistence core**: personal gold / crew hoard, voyages, SOS, first mates, tavern tiers, Supabase REST transport + 1.5 s poll. |
| `js/cosmetics.js` | 232 | Shop stock, palettes, ownership/equip, ship spec, pirate sprite variants. |
| `js/audio.js` | 287 | Procedural chiptune music + SFX on WebAudio (`window.Chiptune`). |
| `js/cloud.js` | ~190 | **New.** Supabase transport with no library: GoTrue auth (password, magic link, refresh), PostgREST/RPC `fetch`, invite-link capture, and the one-time `seaoftheives.*` → `keg_lords.*` key migration. Loaded right after the config. |
| `js/account.js` | ~330 | **New.** ACCOUNT & CREW modal (a DOM overlay, so iOS shows a real keyboard), local-save → `kl_profiles` binding/sync, world create/join/switch UI, invite handling. Initialised last. |
| `js/supabase-config.js` | 9 | `window.KEG_LORDS_SUPABASE = { url, key }`. Placeholders ⇒ offline mode. |
| `sw.js` | 103 | Cache-first service worker, `CACHE = 'keg-lords-v141'`; caches the app shell, pin sheet and eight outpost charts. Supabase requests bypass it. |
| `manifest.webmanifest` | 45 | PWA manifest (standalone, portrait-agnostic, icons). |
| `supabase/schema.sql` | ~420 | 5 `kl_*` tables, RLS, 13 RPCs. Re-runnable (`DROP POLICY IF EXISTS` + `CREATE POLICY`). Tested against Postgres 16. |
| `icon.svg`, `icon-192.png`, `icon-512.png` | — | Icons. |
| `screenshots/*.png` | 58 files | Reference captures from the visual pass (not shipped, not cached). |

No CSS or config files exist outside this list. Two Playwright proof scripts live in `verify_shots/` (`shoot-f7.js`, `shoot-k11.js`) and use the current `IslandDiorama` API; run them against a local server on port 3003. They are developer aids, not part of the shipped shell.

### 1.2 Global state objects

There is no `gameState.js`. Three globals hold everything:

**`Game.g` — "gameState"** (`js/game.js:11-29`, the `G` object)
```
state, time, mode ('sail'|'diorama'), hasSave,
gold, hoard, rep,                       // gold/hoard are CACHES of Crew wallets
upgrades {speed,turn,shovel,spy,livery,hull,cannon,cutlass},
sloop {x,y,angle,speed,sail,chests[]},
player {x,y,dir,frame,anim,walking},    // legacy sail/arc position; not a walking controller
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
voyage, friends[], log[], events[], worldId, worldName, inviteCode, worlds[], cursor, processed{}, outbox[], paid{},
boarding, crewName, lastDirty, heroism, mateEarnings,
cos {owned{},ship{},pirate{}}            // injected lazily by Cosmetics.cos()
```

`Game.g.player` is the only player-state object; there is no separate `playerState` global.

### 1.3 Canvas layers & resolution

- `#screen` is the visible 480×320 GBA buffer (`image-rendering: pixelated`). `#scenic` sits behind it, matches its rect, and draws the sea, chart and surf at device resolution in a diorama; `#screen` turns transparent for that mode.
- CSS size is set by `resize()` (`js/game.js`): integer floor of `min(vw/480, vh/320)`; below 1× the buffer shrinks to fit and keeps its 3:2 aspect.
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
| `galley` | `state 'extra'` + `Extras.open('galley')` → `js/fishing.js` skillet (RAW/SEAR/GOLD/BURN) |
| `hideout` | world island `seadog` + `state 'tavern'` overlay |
| `shops` | `state 'shop'`; also `'voyage'`, `'crew'`, `'tally'`, `'map'`, `'dialog'`, `'title'` |

Transitions live in `pressA/pressB` (`js/game.js:303-400`) and the hotspot `switch` (`js/game.js:336-345`):
`title → play` (`newGame`/`continue`), `play ⇄ map` (chart), `play → dialog` (NPCs), `play → shop|tavern|tally`, `play → deck` (voyage table "DECK" hotspot, or boarding a friend as mate), `play → battle` (`openBattle`), `landfall + stage` (`openStage`), `battle→play` and `stage→play` when their phase returns to idle.

Script load order in `index.html`: `supabase-config → cloud → audio → art → px → world → crew → cosmetics → ui → screens → battle → stages → game → account`. `Px.init()`, `Crew.init()`, `Cosmetics.init()`, `Art.init()`, `Game.init()`, `Account.init()` are called at the end. **`px.js` must come after `art.js` and before `battle.js`/`screens.js`.**

---

## 2. SUPABASE & PERSISTENCE CONTRACT (do not break)

### 2.1 localStorage keys (exact)

| Key | Writer | Schema |
|---|---|---|
| `keg_lords.crew.v1` | `Crew.save()` | whole `Crew.S`: wallet (`personal`, `hoardBase` = last server hoard, `hoard` = base + queued ops), tier, kit, cosmetics (`cos`), voyage, friends, log, `worldId/worldName/inviteCode/worlds`, `cursor`, `processed` (event-id set, capped 600), `outbox` (queued idempotent server ops), `paid` (battle ids already paid), `tw` (tailwinds sent). |
| `keg_lords.save.v2` | `Game.save()` | unchanged shape: `{v:2, gold, rep, upgrades, music, sloop, player, mode, carry, groundChest, usedBottles, gifts, vaults, home, purse, spy, maps[]}`. `gold` is a legacy mirror. |
| `keg_lords.auth.v1` | `Cloud` | `{access_token, refresh_token, expires_at, user:{id,email}}` |
| `keg_lords.cloud.v1` | `Account` | `{uid, rev, hash, at}`: last synced profile revision for this device |
| `keg_lords.invite.v1` | `Cloud` | pending `?invite=` code (survives the magic-link redirect) |

`Cloud` migrates `seaoftheives.crew.v1` / `seaoftheives.save.v2` into the new names on load (copy, then remove the old key; never overwrites an existing new key). `G.gold` / `G.hoard` are now getters over `Crew.personal()` / `Crew.hoard()`; there is no cache to go stale.

### 2.2 Supabase objects (`supabase/schema.sql`)

| Table | Purpose |
|---|---|
| `kl_profiles` | `user_id` PK → `auth.users`. `display_name, personal_gold, wallet jsonb {personalGold, cosmetics, ship, cos, shipUpgrades, factionXp, heroism}, save jsonb, rev`. Written only by `kl_save_profile` (optimistic concurrency on `rev`). |
| `kl_worlds` | `id, name, invite_code (unique, 6 chars, no I/O/0/1), founder_id, hoard, hoard_tier, kit, max_members (4)`. |
| `kl_world_members` | `(world_id, user_id)` PK, `pirate_name, cosmetics, voyage jsonb` (owner's published voyage — what a First Mate boards), `ship jsonb`. Members may update only those columns on their own row. |
| `kl_world_events` | `id bigint identity` (server id), `client_uid uuid` (echo detection), `dedupe_key` (deterministic keys, partial unique), `kind, n, name, voyage_id, payload`. Members may insert only `log, mate_offer, mate_board, mate_leave, tailwind, sos`; `hoard/victory/defeat` come from RPCs. |
| `kl_active_battles` | one row per `(world_id, voyage_id)`: `boss_hp, max_boss_hp, sloop_hp, max_sloop_hp, encounter_type, active_defenders jsonb, status 'active'\|'resolved', result, resolved_by/at`. |

RLS is on for every table; the only readers are authenticated members of the row's world (`kl_is_member()`), and profiles are readable only by their owner. Everything atomic is a `SECURITY DEFINER` RPC that re-checks `auth.uid()`:
`kl_create_world, kl_join_world` (row lock ⇒ the 4-pirate cap can't be raced), `kl_leave_world, kl_my_worlds, kl_world_state` (one poll round trip: world + members + battles + events after cursor), `kl_hoard_add, kl_hoard_spend` (server owns the price list), `kl_begin_battle, kl_battle_delta, kl_battle_station, kl_resolve_battle`, `kl_save_profile`.

### 2.3 Modes

- **Offline / local pirate** (`supabase-config.js` placeholders, or signed out): everything runs from localStorage; the four seeded friends are simulated on their own clocks. `Crew.inWorld()` is false.
- **Bound pirate**: signed in with Supabase Auth (password or magic link). The local save + wallet migrate into `kl_profiles` on first sign-in; later logins pull the cloud save, or show an explicit USE CLOUD / KEEP THIS DEVICE choice when both sides changed.
- **In a world** (`Crew.inWorld()`): the world row, members, battles and events are authoritative. Real crewmates replace the seeded friends (`friend.real = true`, never simulated). Poll = `flushOutbox → flushBattle → kl_world_state` every 1.5 s. Network down ⇒ ops stay in `S.outbox` and replay idempotently.

### 2.4 Sync rules (what the code now guarantees)

1. **Battle payout is exactly-once.** Every defender's `Battle.finish` queues the same `kl_resolve_battle`. The first caller flips `status → 'resolved'` under a row lock and credits the hoard in the same transaction with dedupe key `resolve:<battle id>`; everyone else gets `already:true`. Each client then pays its own Personal Gold once, guarded by `S.paid[battle_id]`, and only if it is in `active_defenders`. Offline, a `v.battle.status/applied` flag makes `Crew.resolveBattle` idempotent.
2. **Events can't collide or be skipped.** Ids are server identity ids. The cursor is `max(id)`, but each poll asks from `cursor - 100` and drops anything in `S.processed` (ids and `u:<client_uid>`), so a late-committing lower id is still seen exactly once.
3. **Boss HP is on the row.** `Crew.damage/repair` apply locally, accumulate in `PEND`, and flush as atomic `kl_battle_delta` (clamped server-side). Displayed HP = row + unflushed deltas. A late joiner reads the row on its first poll.
4. **First Mate / Tailwind sync.** `offerMate/boardAsMate/unboard` post `mate_*` events and republish the voyage snapshot; the captain's client applies `mate_board`, so `assignedMate()` (stages, battle AI mate, deck sprite) works. `applyTailwind` computes the cut once and posts it; every client applies the same `cut` to `arrivalAt` (guarded by `v.tailwind`, `S.tw`).
5. **Defenders are per battle row** (heartbeat every 8 s, dropped after 30 s), so stale ghosts from old voyages can't appear.

Known limits: hoard seeds and donations are client-asserted (capped per call) because personal gold lives client-side; there is no Realtime subscription (polling only); a voyage lives on the device that signed it (the profile syncs save + wallet, not the in-flight voyage).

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

**Fixed in the latest pass:** items 1–6 and 8 below (schema, double payout, event ids, First Mate/tailwind sync, wallet cache + lava, `newGame`, boss HP). Item 7 is fixed for worlds; items 9–10 remain.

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

- **Audio unlock (fixed: `visibilitychange` now calls `Chiptune.pause()` / `Chiptune.resume()` which wakes the context and rebuilds the scheduler; `pageshow` does the same).** It is still a `{once:true}` listener on the first `pointerdown|keydown|touchstart` (`js/game.js:1657-1659`). After app-switching, iOS suspends the context; `ensureAudio()` resumes it on the next input (`js/game.js:286-292`), but there is **no `visibilitychange` handler**, so returning to the app can leave the soundtrack silent until the player taps a button. `Chiptune.unlock()` also only restarts the music scheduler if `musicOn && !timer` — a suspended-then-resumed timer is not rebuilt.
- **Canvas scaling (fixed)**: `resize()` now uses `k = max(1, floor(fit))`, so every art pixel is a whole number of CSS pixels. Only a viewport narrower than 480 CSS px (a phone in portrait) falls back to a fractional shrink-to-fit, because clipping the game would be worse.
- **Touch targets**: D-pad is a fixed 158 px grid at `left 14 / bottom 14`; A/B are bottom-right. On small phones in landscape the D-pad overlaps the bottom HUD band (the battle command bar sits at y 278–320), which eats taps on `PORT`/`STARBOARD`. `touch-action:none` and `user-scalable=no` are set correctly; safe-area insets are respected for the pads but **not** for the top-right spy/music buttons on notched phones (they use `--safeT`, that part is fine).
- **No landscape lock/prompt**; the game is 3:2 and letterboxes, which is acceptable but should be called out in the install copy.
- **PWA manifest** is served 403 by the preview host (no `Content-Type` for `.webmanifest`), so install prompts fail in the *preview* only; static hosts serve it correctly. Service worker is cache-first with a manual `CACHE` bump — **bump `sw.js` on every JS change or players keep the old build.**
- No haptics, no gamepad, no multi-touch chord (A+B) support beyond separate buttons.

### 4.4 Dead / unused code

(`Blank.txt` and the `sofs_*` tables are gone.)

- `js/ui.js:19-27` `SHOP_ITEMS` is superseded by `Cosmetics.ITEMS`; the list is still referenced by legacy shop draw paths only.
- `G.turn` upgrade is bought and saved but never read by the sailing code (`speedBonus` uses only `speed`).
- `Crew.S.lastDirty`, `Crew.S.crewName` (written to `sofs_crew`, never read), `Crew.joinBattle`'s `station` default, and `B.slamT` reset paths are all vestigial.
- `Px.B` exposes several baked sprites (`barrel`, `lantern`, `rope`, `capstan`) that no caller uses directly — harmless, ~40 ms of bake time.
- `Blank.txt` is a leftover.

---

## 5. RECOMMENDED NEXT STEPS

1. Deck cutscene into the voyage loop and the three missing passive route events (old queue item 4; section 3.2).
2. Pixel-art cleanup of the remaining clip-art sites (section 4.2).
3. Optional: Supabase Realtime instead of 1.5 s polling; move donations/hoard seeding behind server-verified wallet transfers if the game is ever public.
4. Fishing/cooking/pets and Athena/Pirate Legend (sections 3.4, 3.5) need design decisions first.

## 6. WHAT CHANGED IN THE KEG LORDS PASS

- **Rebrand:** title/meta/manifest/`sw.js` (`keg-lords-v10`), pixel title crest (two iron-hooped kegs), `localStorage` → `keg_lords.*` with silent migration.
- **Accounts:** `js/cloud.js`, `js/account.js`, `kl_profiles`, ACCOUNT & CREW buttons on the title screen and in the tavern.
- **Worlds:** `kl_worlds / kl_world_members / kl_world_events / kl_active_battles`, invite codes and `?invite=` links, world switcher (tap the tavern header when you belong to more than one), RLS.
- **Bug fixes:** double payout, event ids/watermark, boss HP persistence, First Mate + tailwind sync, lava via `Crew.spendPersonal`, `newGame()` keeps hoard/cosmetics (and the whole wallet when signed in), integer scaling, iOS audio resume.
- **Setup (static host such as Vercel, no build step):** run `supabase/schema.sql` in the Supabase SQL editor; paste Project URL + anon key into `js/supabase-config.js`; in Supabase *Authentication → URL Configuration* set the Site URL to your deployed URL and add it under Redirect URLs (needed for magic links and invite links).

## 7. Gameplay systems pass (route events, fishing, galley, pets, Legend)

Supabase: `supabase/schema.sql` is applied to the live project (all five `kl_*` tables, RLS on, 8 policies, 13 RPCs executable only by `authenticated`; `kl_gen_code` is internal). `js/supabase-config.js` holds the project URL and the public anon key.

New files (loaded after `stages.js`, before `game.js`):
- `js/extras.js` — core. Persistent state `keg_lords.extras.v1` (also exported in the cloud wallet as `wallet.extras`). Route events at 25/55/80% of a voyage (`scheduleTick`), Captain's Log recap, hub screens (LOG/BAG/DEX/GUILDS/PETS), guild levels (cumulative XP `round(10500*L*(L+1)/2550)`, level 50 = 10,500 XP; voyages give 350 XP, chest turn-ins 100/200/320/450 by tier), Pirate Legend unlock (3 guilds at 50), provisions (cooked meals), HUD buttons.
- `js/fishing.js` — 32 species (5 Finbacks, 4 regions x 5, Tempest Marlin, Hull-Lurker Wreckfish) baked as 4-tone dithered sprites with 20% trophy variants; rail fishing minigame; fish bag; Seapost sales; galley cooking (raw, seared, golden, burnt).
- `js/pets.js` — 5 species x 4 variants, placement on bow, galley perch, deck dance, shore follow.
- `js/legend.js` — Spectral Grotto and the 3-stage Legend Voyage (relic dig, arena duel, cargo run) ending in the Chest of Legends.

Game state `'extra'` hands update/draw/input to `Extras`. Hooks: `Game.update` calls `Extras.frame`; `Crew.hullDamage` calls `Extras.absorbHull`; `Battle` reload uses `Extras.reloadMul` and win calls `Extras.onMonsterSlain`; `Stages.boost` and shield/fire-immunity checks in `hurtPlayer`; `Game.burnPirate` checks `Extras.fireImmune`.

Design decisions to know about:
- `[B]` still cycles the sails. Casting a line is the `[CAST LINE]` HUD button or the `F` key (and `[B]` leaves the fishing screen).
- Region mapping for fish: shore = Coral Shallows, ancient = Emerald Isles, wilds = Craggy Wilds, roar = Volcanic Caldera.
- Route-event delays (+2/+3/+3 min) apply to the captain's own voyage only. A First Mate playing live earns the reward locally; it does not change the captain's clock.
- Fire immunity ends all damage for 45s while on foot in the Roar region (there are no caldera stages in the current build).
- Cosmetics flagged `legend: true` stay out of the shops until earned.


## 8. Characters, World Events, Riddle Trails & Free-Roam pass
New modules (script order after `legend.js`): `portraits.js`, `horizon.js`, `rituals.js`, `trails.js`, `explore.js`. They plug into `Extras` through `Extras.world({update, actors, action, sail, footB, hud, hudDraw, chart, horizon, post})`; `game.js` calls `Extras.fieldList/fieldAction/sailAction/footB/postFx` and `Extras.drawChartFx/drawHorizon` (Sea Chart, deck view).
- **portraits.js**: baked 32x32 busts (Ramsey, Larinna, Old Merrick, Madame Olivia, Master Humphrey, Lord Flameheart) + `talk` dialogue screen with menus. Larinna (always opens with "I need a very, very large drink.") gives 3 daily bounties and Letters of Recommendation (+1 full guild level); Merrick buys fish at Seaposts; Olivia/Humphrey/Merrick/Larinna are reachable from the GUILDS tab TALK buttons; Ramsey from the Spectral Grotto.
- **horizon.js**: one world event about every 45 min (Skull Cloud = Fort Raid, Galleon Cloud = Skeleton Fleet, Ember Tornado = Volcanic Boss), shown on the Sea Chart and the deck-view horizon; Flameheart taunts over fleet/ember; sail within range and press A to engage the `fray` broadside minigame.
- **rituals.js**: cursed chests (Sorrow/Grogs/Rage, 3x gold, fields `curse/calm/heat` on `G.carry`), Cannon Player Launch (`[LAUNCH]`), Grog Barrel wobble (tavern + galley), instruments with First Mate harmony (`[PLAY]`, `Chiptune.note`), lantern raise on `[B]` (foot mode, near a lantern spot).
- **trails.js**: Cartographer's Trails (3 or 4 legs: island clue, open-sea wreck salvage, hidden Ancient Cache). Started at the tavern, or from message bottles (35%). No auto-pin; the Sea Chart shows the grid.
- **explore.js**: foraging, wildlife (boar, plumed fowl, sand viper, armored crab; raw meat goes to the galley/Seaposts), 25 Field Journal discoveries (JOURNAL hub tab). `[EXPLORE]` HUD button drops anchor at any island.
Existing islands are the biome maps; no separate map screens were added.

## 9. Outpost towns, boss overhaul & hideout tiers pass
New modules (all ES5 IIFEs on `window`, registered in `index.html` + `sw.js`, cache `keg-lords-v18`):
- `js/storefront.js` — bakes storefront `Art.PROP`s (`dockyard`, `weaponsmith`/`weaponsmith2`, `outfitter`, `emporium`, `clothier`, `tent_*`, `grogbarrel`). `Art.init()` bakes its own props after this file, so never reuse an existing prop name.
- `js/town.js` — shop roster (`Town.STORES`: ship / weapons / outfit / cloth / emporium), collector ship sets, gear skins, pet outfits, `[FAST TRAVEL]` (`'ftravel'`), live sloop preview. State is `Extras.S().town = {owned, eq}`; spends personal gold only.
- `js/bosses.js` — replaces `Px.meg/skelly/tentacle`; `Bosses.khead()` is the Kraken head used by `battle.js`; `Bosses.krakenWater` is the ink water.
- `js/hideout.js` — tier buildings (`hall1..3`) + kit props. `Extras.world` actors swap the seadog tavern prop's `art` per `Crew.S.hoardTier` and draw owned kit props. Spectral Grotto stairs unlock with the vault kit item (one-time 750 personal gold + ghost-fire guns `cn_ghost`).
- `world.js` `layoutTown()` runs for `outpost` islands only (not the hideout).
- Fishing (`FishFx`), galley steam and the shore-stage parallax backdrop (`stages.js drawSky`) were redrawn in place.

**Server price list caveat:** `kl_hoard_spend` in `supabase/schema.sql` owns kit ids/prices (`lanterns 1500, stage 2500, range 3000, kitchen 2000`). The four hideout props reuse those ids so shared worlds keep working: `stage`=Grog & Shanty Stage, `range`=Cartographer's War Table, `kitchen`=Galley Hearth & Smokehouse, `lanterns`=Armory & Trophy Vault. The design prices (2500/4000/5000/7500) need a server migration to take effect; client prices mirror the server.
Tier effects: tier 2 = +10% sloop hull (`Crew bossFor`), tier 3 = +10% hoard share in `Crew turnIn`.
Not done: tavern exterior warm-window glow at night, interior bar counter, moored sloop physically at the pier (shown only in the shipwright preview).

## 10. Frozen Frontier, Kraken rewrite, rigging, specialty catalogue

- `js/frost.js`: 5th region (SW), snowfall/aurora/blizzard FX, Chilled/Frostbite hazard (warm via campfire/lantern/hot galley meal), glacierfish in `fishing.js`.
- Kraken: no head. `Bosses.tentacle(ctx,t,up,x,baseY,variant,slam,slamP,opts)` is a spine-integrated S-coil stamped with discs (outline/base/shade/highlight), suction cups, red telegraph tip, slam fold-over (`B.tentacles[i].slamming` timeline in `battle.js`; damage lands 0.28s into the slam). Two extra deep-water arms are drawn behind the three lane arms. HUD label is boss-specific (`THE KRAKEN`). Aim guide is now a solid pixel line.
- `js/rigging.js`: layered perspective chop (`Rigging.chop`), bow wake, main mast + crow's nest + ratlines + stays, fore/mizzen masts by `Cosmetics.cos().ship.klass` (`sloop` / `brigantine` / `galleon`), and the main sail is raised/lowered from `Game.g.sloop.sail` (FURLED / HALF / FULL). Hooked from `Px.scene`.
- `js/catalog.js`: 14 new hulls (12 classic sets, Vault-13 Pioneer, Angel's Share), emblems (`Px.EMB` / `Art.EMB`), figureheads (`Art.FIG`), lanterns, gun/capstan/wheel finishes, gear skins, coats/hat, pet outfits, ship sets (`Town.SETS`, with `klass`), plus the moored sloop at outpost piers and tavern window glow at night. `town.js build()` reads `window.Catalog` (`X`) for extra list entries and calls `X.extend`.
- `kl_hoard_spend` prices: stage 2500, range (War Table) 4000, kitchen (Galley Hearth) 5000, lanterns (Armory & Trophy Vault) 7500. Applied to the live DB (migration `hoard_kit_prices_v2`), `supabase/schema.sql` and `Crew.KIT`.
- SW cache `keg-lords-v20`.

## 11. Outpost architecture pass (in progress, merged as-is)

- `js/outpost.js` (new, loads after `storefront.js`, uses `Storefront.h` helpers) registers `op_*` props: `op_tavern` (+ `op_tavern_glow` night-window overlay), `op_grog`, `op_yard` (shipwright), `op_forge`/`op_forge2` (weaponsmith, 2 frames), `op_outfit`, `op_emporium` (loft with exterior stair; floor sits 50px above its anchor so it rests on the outfitter canopy), `op_tailor`, `op_tent_treasure`, `op_tent_skull`, `op_tent_trade`. `world.js PROP_DEFS` points the landmark types at them. `town.js door()` for the emporium moved to the stair foot (`+82,+28`).
- `catalog.js` actors draw tavern chimney smoke rings, night window glow, and violet incense at the skull hut.
- Checked in a browser at Plunder Outpost, no console errors. Known gaps: `layoutTown` spacing in `world.js` still uses the old, smaller footprints so the bigger buildings crowd each other (the Skull Order hut sits in front of the tavern; the loft and outfitter stack as intended). Raise the `put(...)` radii and `okAt` spacing next. Night glow, snow variants of the new props, the other outposts and the shop-door prompts were not re-checked.
- Rigging fix: shrouds anchor to the sampled bulwark edge, mast has a deck boot, fore sails sit on the centreline; the galleon's mizzen is behind the camera so it isn't drawn.

## 13. Progression spine and sea hazards (partial pass)

- `ui.js RANKS` is now five XP tiers: SWAB 0, DECKHAND 400, BOSUN 1,200, MASTER MARINER 3,000, PIRATE LORD 6,500, with PIRATE LEGEND as the sixth state (three guilds at level 50, shown by `rankName()`). `rankIdx()` and `rankName()` are exported.
- `town.js` rank gates every shop line by price: 3,500 g and up needs BOSUN, 10,000 g and up needs PIRATE LORD, a brigantine hull needs BOSUN and a galleon hull needs MASTER MARINER. The row tag shows the rank in red, the button reads LOCKED, and `buy()` refuses with `NEEDS <RANK>`. The four legacy sets now carry a class and a hat (`kraken` brigantine + krakenhat, `ember` sloop + ashhelm, `admiral` galleon + gadbicorn, `spectre` galleon + spectralcirclet).
- `extras.js` guild milestones: level 10, 25 and 50 grant an exclusive coat per guild (12 in `catalog.js`, shown in the coat tab marked EARN IT and never sold), and level 50 pays that faction 10% more through `guildPerk()` in `Crew.turnIn()`.
- K-11 hoard tier 3 costs 20,000 now (was 35,000).
- Wind: `Game.g.wind` drifts slowly; full sail within about 35 degrees of it gives a +25% tailwind surge (`G.tailwind`). Measured 213 speed against the 170 base.
- Shoals: full sail over shallow water scrapes the hull (-5 to `G.hullWear`, crunch SFX, 2.5 s cooldown). The wear comes off the battle hull (`crew.js bossFor`) until REPAIR HULL (120 g) is bought at the shipwright.
- Rumor loop: a turn-in with no maps left marks a fresh island, so the map tab is never empty.

## 12. Outpost spacing, Megalodon, matching sets and chart polish

- `world.js layoutTown()`: `TOWN_FOOT` holds the real half-width of every outpost prop. The three hand-placed anchors (tavern, hoarder tent, shipwright) are spread first, then each shop is placed by a 4-scale search (1, 0.86, 0.72, 0.58) over 22 rings x 36 angles that scores walkable ground and box clearance. A final pass parts any pair whose wall boxes still touch, sideways first. Spacing is an AABB (`0.9 x half-width` by `0.52 x half-width`), so wide buildings pack side by side without their walls meeting. The Emporium loft picks the offset above the outfitter that leaves its stair foot reachable, and the stair foot is reserved so nothing is placed on it. The grog barrel is placed on the clearest of 12 spots around the tavern.
- `town.js`: the Emporium door moved to the stair foot (`+88,+27`) with a 34 px prompt radius; a set purchase now also grants its sail crest, figurehead and matching hat.
- `bosses.js`: the 112x72 Megalodon was redrawn with a dithered slate-to-pale-belly ramp, five gill slits, four healed scars, ten barnacles, a notched dorsal fin, fin rays and a bitten pectoral edge, a heavier amber eye with a slit pupil, and denser irregular teeth in all three jaw frames.
- `catalog.js`: 10 new sail crests (`Px.EMB`: lion, gold key, skull and crossbones, tentacle, crab claw, dragon fang, compass star, phoenix wing, obsidian crystal, mystic eye) plus anchor and parrot, 12 matching figureheads (`Art.FIG`) and 12 matching hats (`C.HAT`). Every classic set now carries `emblem`, `figurehead` and `hat`; `Town.SETS` entries gained the `hat` field.
- `ui.js drawChart()`: every island marks its whole silhouette (from `is.bounds`) as occupied, names are placed at 4 directions x 3 distances outside that silhouette, and a crowded sea falls back to the closest in-frame spot instead of dropping the name. The sloop marker is reserved. Short names drop leading articles and join words up to 12 characters. Open water gets 1px dithered wave-trough dashes (pale crest + dark trough) per grid cell.
- `catalog.js` tavern windows glow from 17:00 (dusk) instead of 19:00.
- SW cache `keg-lords-v23`.
- Ship classes now sail differently (`Cosmetics.SHIPCLASS`, exposed as `shipClass()`): sloop speed x1, accel x1.25, turn x1.28, battle hull x1; brigantine x1.16 / 1 / 0.95 / 1.25; galleon x0.86 / 0.7 / 0.7 / 1.6. `game.js updateSail()` applies speed and accel to the sail target and `turn` to the wheel, so the sloop is small and nimble, the brigantine is the fastest, and the galleon is slow to answer but hard to sink. `crew.js bossFor()` scales the battle hull, and the ship shop line now ends with the class and its trait (e.g. `GALLEON: BIG AND STRONG.`).
- `art.js bakeSloop()`: the four thin bars that read as oars were cannons. They are now barrels that point out over the water from a gunport, with a carriage on the deck, a dark breech band and a muzzle ring with a black bore. Two ports a side, set in the gaps between the sails so they stay visible.
- Three ship classes in the top-down sprite, driven by `spec.klass`: sloop (1 mast), brigantine (2 masts, hull x1.08), galleon (3 masts, hull x1.16). Each mast gets its own yard, caps, braces and furled/set canvas; the pennant and the sail crest stay on the main mast. `Cosmetics.shipSpec()` and the shop preview now pass `klass`, so a bought set changes the hull you see on the map and at the pier.
- `battle.js drawStationGear()`: the port/starboard gun was drawn at a fixed screen x far outside the hull, so it floated on the water. It is now drawn at 0.75 scale with its carriage on the planks and the barrel over the bulwark, mirrored for the port side.
- `px.js bakeIsle()`: the palms of the coast islands were baked at sprite rows 15-28 while the ridge sits at rows 62-82, so they hung in the sky above the island. They are planted at rows 70-78 now. The two passing far sloops also sit on the waterline (`HORIZON-7`) instead of 8 px above it.
- `rigging.js squareSail()`: the yard is a brown spar with a lit top edge and trim caps on the arms, not a bare dark bar that sticks out past the canvas.
- `battle.js`: the Naval SOS backdrop now draws the mast, shrouds, ratlines and crow's nest (`Rigging.masts`) and drops the main sail to y=54 so it shows below the SOS panels instead of hiding behind them. The hull bar names the class (`SLOOP HULL`, `BRIGANTINE HULL`, `GALLEON HULL`).
- Verified in headless Chromium: all 7 shop towns place with no wall-box overlap (worst pair 1-2 px clear; the grog barrel touches the hoarder tent by 11 px on Rimehold), every shop prompt fires (including the Emporium stair foot), the 12 sets bake their crest and figurehead, all 5 shop screens draw, and no JS console errors. The only console noise is the preview host's 403 for `manifest.webmanifest`.

## 14. Skull Order elemental captains (no arena)

The old arena island stays the K-11 hideout. There is no arena there and none is planned.

Skull Order voyages (faction `souls`) now roll a captain half of the time: `cap_gilded`,
`cap_shadow`, `cap_ashen`. Each sails a skeleton-sloop hull, so the boarding fight is the
same fight, and each has one counter:

- **Gilded**: gold plating halves every shot (x0.5). Hit the powder keg in his lane to crack
the armour for 4 s; cracked hits do x1.6.
- **Shadow**: x0.4 in the dark, x1.8 for 2 s every 3.5 s when the moonlight catches him.
- **Ashen**: sets the deck alight. `B.fire` builds to 100 and burns hull every 2 s. When
stationed at the centre, A douses the fire instead of repairing.

Code: `Crew.CAPTAINS`, `Crew.BOSSES.cap_*`, `Crew.bossFor` (maps captains onto the sloop
body), `battle.js` `fireCannon` / `bossAI` / `pressA` and the FIRE! bar in the HUD.

## 15. Currents and contact shadows

- `World.currentAt(x,y)` returns `{a, m}`: a smooth flow field, stable for the same water.
- `updateSail`: sailing with the flow (dot > 0.7, m > 0.3) sets `G.slipstream` and +150p
  speed, and the hull drifts with the current every frame.
- `drawCurrents` lays flat teal arrowheads over water on a 190 px grid; the vane panel shows
  `SLIPSTREAM +15%`.
- Props now draw a crisp 2px contact shadow at their true ground point (`p.y`) instead of a
  translucent 3px band, and short props get one too.

Still not done: pier pilings with foam rings and the island silhouette rework. Both live in the
baked tile art, not in the draw loop.

## 16. Piers with pilings and foam

`drawDockEdge` runs for every DOCK tile that touches the sea: a 1px hard shadow where the deck
hangs over water, a two-frame 1px foam ring, and pilings every 8px on that edge. Interior pier
tiles draw nothing extra, so long piers stay clean.

## 17. Island contour shadow

Water tiles that touch land now darken their land-facing 3px at 34% before the foam is drawn, so
an island reads as one mass sitting in the sea instead of a row of loose tiles. Works for all four
regions because it is drawn from the same land mask the foam uses.

## 18. K-11 Base Restoration (`js/restoration.js`)

Four structural stages (0 / 5,000 / 10,000 / 20,000 hoard), four crew-funded stalls (stage 2+) and
six decor tracks, all paid from the Crew Hoard and drawn on the island:

- `Restoration.STAGES` drives the pier + cliff lift (S2), the shipwright dry-dock (S3) and the summit
  tavern with banners (S4). Bonuses: `voyBonus()` -10% voyage duration, `hullBonus()` +15% hull in
  `Crew.bossFor`, `hoardBonus()` +15% hoard in `Crew.turnIn`.
- `SHOPS`: shipwright stall (Town ship screen), outfitter loft (cloth), galley (+1 supply per voyage
  in `startVoyage`), guild envoy (Portance merchant menu).
- `DECOR`: pet sanctuary, gold vault (piles scale with the hoard in four sizes), bone detailing,
  Megalodon jaw arch and Kraken case (gated on a kill), museum wing.
- `drawActors()` is called from `hideout.js` so every purchase appears on K-11; `actions()` adds the
  `[A]` prompts at the stalls and the museum.
- `drawScreen()` is the RESTORE page: face-on spire elevation plus stage / stall / decor cards and a
  museum gallery page. Reached from the tavern ledger `RESTORATION >` button (`G.state === 'restore'`).
- Persistence: `Extras.S().restore = { stage, shops, decor }`.

## 19. Walkable Grand Tavern interior

`Restoration.openRoom()` sets `G.state = 'tavernroom'`; `drawRoom` draws one flat 480x320 room
(timber wall, bar, keeper, stove fire, long table, museum doorway) and moves the captain with
`Game.held()` at 84 px/s inside bounds, blocked by five furniture rects. `[A]` prompts at the bar
(save), the hearth, the long table and the museum door (opens the gallery page). `[B] LEAVE`
returns to the island. Entered from K-11 by `[A] ENTER THE GRAND TAVERN` once stage 4 is built.
Gold piles and the Kraken case stand on the floor and are drawn after the floor so they are visible.

## 20. Walkable museum wing

`Restoration.openMuseumRoom()` opens `G.state = 'museumroom'`: stone gallery with four glass cases
(treasure tiers + ashen + cursed, bestiary skull/fin/tentacle, angler species count, field pages),
brass plaques, a velvet rope and the captain walking with `Game.held()`.

Real save keys drive the cases (no fake counters):
- `Extras.S().bestiary` — now written by `Extras.onMonsterSlain(type)` for every slain boss.
- `Extras.S().treasure` — `t1..t3`, `ashen`, `curse`, written in `game.js sellChest()`.
- `Extras.S().dex` — the fishing species journal.
- `Extras.S().field.found` — castaway field pages.
The ledger gallery page reads the same four counters. `[B] LEAVE` returns to the tavern.

## 21. Museum removed

The museum wing, its walkable room, its gallery page, its art and its 7,500 G purchase are gone.
The tavern alcove where the door stood is boarded over. The `bestiary` and `treasure` save records
stay (they are cheap and may be useful later), but nothing reads them now.

## 22. K-11 purchases go through the shared crew world

Stage, stall and decor keys live in `Crew.S.kit` (`r2..r4`, `s_<shop>`, `d_<decor>`) instead of
`Extras.S().restore`. `Restoration.pay()` calls `Crew.buyRestore(key, cost)`, which queues the same
`kl_hoard_spend` op the hideout kit uses with `p_action = restore`. The server checks the price,
deducts `kl_worlds.hoard` and merges `kit` with the new key. Solo play (no crew world) falls back
to `spendHoardLocal`.

Order rules now live on the server: `r3` needs `r2`, `r4` needs `r3`, stalls and displays need
`r2`. Price list: r2 5000, r3 10000, r4 20000, s_ship 3500, s_tailor 3500, s_galley 3000,
s_envoy 6000, d_pets 2500, d_gold 2000, d_bones 3000, d_jaw 2500, d_kraken 2500.

Existing saves keep their buildings: the first `Restoration` read copies `Extras.restore` into the kit.

**Apply `supabase/restore_spend.sql` in the Supabase SQL editor.** Until it runs, an in-world purchase
fails on the server (BAD_ACTION) and the building does not persist. `schema.sql` already has it for
fresh installs.

## 23. Ambient life, surface grain and weather (js/life.js)

New module, hooked in four places: `Life.world` + `Life.actors` in `game.js drawWorld`, `Life.sky`
after `drawAtmosphere`, `Life.deck` in `screens.js drawDeck`, `Life.room` in the tavern room.

- **Ground grain:** one hashed decal per 22px cell — shells, pebbles, driftwood, tide wrack, crab
  holes on sand; swaying grass tufts, wildflowers, canopy dapple, mossy flagstones on grass; moss and
  cracks on stone and docks; frost glitter and rimed rock in the frost region; ash drift and glowing
  grit in the roar region. Nothing is stored; the cost follows the camera view.
- **Shore:** dithered wet-sand tide lines on sand that touches water, plus travelling water glints
  that turn silver at night and amber at dusk.
- **Wildlife:** gulls that hop, preen and flush upward when the captain is within 70px, crabs that
  sidestep and bury themselves within 42px, butterflies by day, fireflies at night, pigs on grass,
  a cat and dog at every tavern landmark.
- **Wind and smoke:** pennants at taverns, beacons, arches and tents sway with `G.wind`; smoke and
  embers drift at the wind's angle from beacons, forges and taverns.
- **Sea life:** flying fish ahead of the bow and a dolphin arc in the wake while sailing.
- **Sky:** drifting dithered fog banks, lightning flashes in storms, an indigo night veil with stars
  and a warm dusk band. Veils are 2x2 baked checker patterns, so a full-screen grade is one fillRect.
- **Deck:** two hanging lanterns with warm dithered light pools at night, rigging ropes that breathe
  with the wind, a rope coil that shifts with the swell, two gulls on the wind.
- **Interior:** dust motes in the hearth light and rising sparks in the tavern room.

Measured 122 frames in 2014ms (60.6 FPS) in Chromium at the K-11 shore with all layers on.

Not in this pass: grain inside the baked tile atlases (it is an overlay), icicle fringes under eaves,
new NPC idle frames (the existing four-frame loop is unchanged), and hull pitch beyond the existing bob.

## 24. Gilded Sands arc, Trimmed Sails, Crow's Nest kegs (js/arc.js)

- **Opening:** Port Merrick at D-10 is now **GILDED SANDS**. `Arc.begin()` (called by `newGame`) wakes
  the captain on the Golden Sands diorama with a 2,500 G pouch and a bottle in the sand. `[A]` on the bottle
  opens a parchment with the Mister McFly note; the flag is kept in `localStorage.kl_arc_v1`.
- **Larinna:** her menu sells a sloop for 2,000 G from the pouch (`Arc.buySloop`).
- **K-11:** an old crew chest and journal sit by the Sea Dog camp; `[A]` reads the crew journal.
- **Trimmed Sails:** sail state 3, `[0, 84, 170, 110]` speed table (65% of full). While trimmed and
  moving, `Arc.tick` rolls a catch every 20-30 s from `Fishing.SPECIES` for the current region, toasts
  `CAUGHT: <name>!` and keeps the last 12 in `Arc.hold()`.
- **Crow's Nest kegs:** `[K]` near any fort landmark hauls a keg (max 3), drawn red-banded in the nest
  in `Arc.deck`. In a storm with kegs aboard, a sizzle warning is followed by an ignition that blows
  the nest, shakes the screen, drops sails to half and takes 40 hull.

Not built: the scripted maiden-voyage encounter, keg detonation damage inside `Battle`, the sea-chart
fish icon, a granted starter X map, and per-keeper one-line tips. Tuned under `Arc.state()`.

## 25. Golden Sands rename and combat kegs

- D-10 is `GOLDEN SANDS OUTPOST` (id stays `merrick`). `Arc.begin` matches /GOLDEN SANDS/ first.
- The rest of the chart already carries classic names (Sanctuary, Galleon's Grave, Dagger Tooth, Morrow's Peak,
  the eight seaposts, the forts and the named islands). Plunder Outpost and Ancient Spire Outpost are
  not on this chart yet; adding them produced duplicate chart entries, so they were removed.
- `Battle.kegBlast()` + `[K] FIRE KEG`: one nest keg, 250 damage, shake, boom, toast. Measured
  900 -> 650 HP and 2 -> 1 keg. Arc routes [K] to the battle while one is open.

Still missing: the scripted maiden-voyage skiff, keeper one-line tips, the starter X map grant, and
the sea chart bobber icon. Deck view with kegs could not be captured (state is `deck` but the world
frame renders), so the nest kegs and stern rod remain visually unverified.

## 26. Outpost audit, chart lure, starter map

- Plunder Outpost (J-18) and Ancient Spire Outpost (Q-17) already exist once in `blueprint()`; adding
  them to `ISLANDS` was what duplicated them. Verified: one island each, `dupLabels: 0` across 109
  islands.
- Sea chart: a lure and bobber now trail the sloop mark while trimmed (ui.js drawMap).
- `Game.randomMap` exported; reading the K-11 journal grants one starter X map once (`kl_arc_v1.xmap`).

Still open: keeper one-line tips, the scripted maiden-voyage skiff, and the deck/chart screenshots.
The headless canvas stopped repainting after the state was forced, so captures show a stale water
frame and prove nothing.

## 27. Keeper tips and the maiden skiff

- `Arc.tipLine(key)` holds one in-character line per keeper (shipwright, merrick, hoarder, hunter, souls,
  merchant, tailor, outfitter, weaponsmith, tavern, seadog). `portraits.say()` prepends it once, then
  sets `kl_arc_v1.tip_<key>` so it never repeats.
- `Arc.maidenCheck` runs in the play tick: after Larinna sells the sloop, the first voyage that travels
  520px from where it started gets a forced `{ type: skelly_sloop, maiden: true }` encounter (the
  voyage encounter shape Crew already understands) plus a tutorial toast. One time only
  (`kl_arc_v1.maiden`).

The forced skiff uses the standard skelly sloop hull, not a custom 200 HP stat block.
Deck view capture is still unverified: the preview browser dropped its CDP connection and a manual
`Screens.drawDeck` frame could not be saved.

## 28. Infinite Pirate Generator (js/pirate.js)

`Pirate.open()` from the title NEW CREW button shows eight procedurally rolled captains on
barrel pedestals under lantern strings. Each roll picks build, skin, hair style, beard, hat,
coat, eyepatch, hook, peg, scar, gold tooth and tattoo, then bakes a 32x32 bust (flat rects,
4-tone ramps, 1px outline pass) cached by seed.

Keys: arrows turn, X spins the unlocked slots (lantern smoke puff), Y favourites a slot,
A confirms. A confirm writes the look to `Extras.S().look`, `Crew.S.me.look` and
`localStorage[keg_lords.look]`, then starts the normal new game at Golden Sands.

Scope: only the carousel shipped from this request. Commendations, specialised cannon ammo,
the bow harpoon, cursed chest hazards, tavern social features, world events and the audio pass
are not built.

## 29. Full-body animated pirates and custom names

`js/pirate.js` rebuilt: the carousel now bakes 26x44 full bodies instead of busts. Each captain wears
one of three starter rigs (deckhand stripes and trousers, torn rags, bare chest and shorts) and
idles in a two-frame loop at one of four activities: concertina, grog, cutlass or flintlock. Peg legs,
hooks, hats, beards, patches and scars carry over. Feet sit on the barrel top with a 2px shadow.

[N] opens a name box: type up to 14 characters, Enter keeps, Esc cancels. The custom name is stored
with the look and shown on the plate under the lineup.

## 30. Commendations ledger (js/commend.js)

24 commendations in six tabs (combat, sailing, fishing, factions, crew hoard, exploration).
`Cmd.check()` reads counters the game already keeps (boss bestiary, treasure kinds, fish dex, field
pages, trails, crew hoard and tier, restoration stage) plus `Extras.S().cd` for events other systems
report (`Cmd.bump(key, n)`, already called by the battle keg blast). Unlocks land in
`Extras.S().cmd` with a toast and a chime.

Screen: state `commend`, opened with [C] in play, tabs with arrows, row shows name, condition,
progress bar, earned mark and the cosmetic it unlocks. A NEXT UP strip points at the nearest
unfinished one.

Not wired yet: the shop lock badges and the cosmetic items themselves only exist as named rewards.

## 31. Commendation rewards you can take and wear as a title

On the ledger, [A] on an earned row calls `Cmd.collect(id)`: it writes `Extras.S().cmdOwned[id]`
and toasts `WARDROBE: <reward>`. The row then reads IN WARDROBE. `Cmd.title()` returns the last
collected reward name, and the K-11 tavern room paints it on a brass plate over the bar, so an earned
commendation is visible in play.

Still to do: the named cosmetics themselves (coats, sails, figureheads) are not modelled as items in
the tailor or shipwright stock yet.

## 32. Reward effects you can wear (js/rewards.js)

`Rewards` maps all 24 commendation rewards to a look: an aura kind (fire, ink, ghost, frost, gold,
storm, barnacle) and/or a sail overlay (ink, glacier, storm, charred, ember, barnacle, sandbar).
Hand-placed pixels, no gradients: embers, ink drips, ghost wisps, frost shards, coin sparks, storm
arcs, barnacle crust. `Rewards.boost` adds a soft dithered halo and three offset particle passes so
the effect reads next to a small captain. `Rewards.world(ctx, G)` is hooked after `Arc.drawWorld`.

Ledger: [A] takes the reward, [A] again wears it, a third press puts it away. Worn reward shows as
WORN NOW and sets the title plate in the K-11 tavern.

Known: the effects are still thin at 1x on a 20px captain.

## 33. Rewards as real garments and sail liveries

`js/rewards.js` registers six coat palettes (fuse, ink, goldleaf, barnacle, frost, storm), four hat
palettes (singed, marlin, bone, gilt) and four new `Art.LIVERIES` entries (KRAKEN INK, STORM GLASS,
GLACIER SCALE, SPIRE BANNER) as legend items, so they never appear in a shop shelf. Taking a
commendation calls `Rewards.grant`, wearing calls `Cosmetics.equip`, which bakes the captain sprite
or re-bakes the sloop at the new livery. Putting it away writes back the coat, hat and livery the
captain had before.

Offline harness: `node verify_shots/reward-harness.js` stubs Cosmetics/Art/Extras and prints the
registered palettes, hull item values and the wear/put-away results.

## 34. Reward colours and auras tuned on a real render

The chat preview proxy answered 404 for the dev server, so the tuning was done with a Node harness that
runs the shipped `art.js`, `cosmetics.js` and `rewards.js` on @napi-rs/canvas: `verify_shots/render-rewards.js`
(2x detail sheet) and `verify_shots/render-1x.js` (true 1x captains on sea water plus chart-scale ships).

Changes from what the renders showed: halo is now an oval of 1px rows (it read as a hard box), mote ring
is 3px and bright, particle counts up (fire 11, ink/ghost 9, frost/gold 10, barnacle 10), coat palettes
pushed apart (fuse near-black + hot orange trim, ink violet + lilac trim, gold-leaf bright gold, barnacle
olive, frost ice blue, storm slate blue), Kraken-Ink sail lifted from near-black to `#4a3068`, Spire Banner
from `#e85d04` to `#c94a0a` so the sail is not a flat slab.

## 35. Oar-looking bits on the sloop hull

Two causes. (1) The pale brace ropes ran 12px out from the sail leech at 0.8px width, which read as thin oars
sticking out of the hull. They are now short, dark and tied to the yard. (2) The cannon barrels used the bright
finish colour as their whole body, so a brass gun was a pale bar. The barrel is now a dark 12px body with a
1px highlight, a bright muzzle ring with a black bore, a trunnion band and a shadow on the water.
Checked at 2x on a baked sloop and at 0.4 chart scale: no pale bars stick out of the hull.

## 36. The real oar culprits on the sloop sprite

At 4x the "oars" were the yard and masthead pennant, not the guns: the canvas half-span was 42 against a hull
beam of about 13, so the sail band, the 100px yard and its caps all hung out past the hull. Fixed by clamping the
sail span to the beam (12 sloop, 13 brigantine, 14 galleon), shortening the yard to the sail, dropping the
masthead pennant, clamping the deck sail shadow, and moving the guns fully inside the gunwale: a dark port notch,
a dark barrel and a bright muzzle face, nothing beyond the hull. Checked at 4x and at half chart scale.

## 37. True silhouette pass, sail motifs, ship naming

New modules: `js/costume.js` (7 set overlays on the 32x40 captain: bone spikes + ribcage + horned crest, ember plate
with magma cracks and a 3-frame fire hat, kraken tentacle trim and cephalopod hood with amber eyes, spectral
tattered hem with rim light and phantom bicorne, admiral epaulets and plume, vault visor and pip-pad, still
barrel-stave pauldrons and copper still hat), `js/sailmotif.js` (kraken, bone, ember, spectral, gilded sail art
plus 6 pixel figureheads) and `js/shipname.js` (22-char naming, free first time then 500 G, five crest plaque
styles, christening screen).

Wired: `art.js` calls Costume.draw after the base captain and SailMotif.draw after the sail; `game.js` renders
state `shipname`; rewards carry a `costume` id; the K-11 tavern hangs a plaque that opens naming; `[V]` opens it
anywhere in play. The old halo and scattered dot cloud are gone: only 2-4 edge pixels per frame now.

Still open: portrait busts do not show the new silhouettes; the shipwright shelf has no NAME YOUR SHIP row; the
plaque is on the K-11 wall only, not yet on the deck stern rail, the chart banner or the roster.

## 38. Naming visibility, portrait busts, cursed chests, ammo

Ship naming is reachable from the outpost shipwright shelf, the town shipwright NAME tab, the K-11 plaque and [V].
The carved board draws on the deck stern rail, above the chart, and in the crew roster. shipname.js fixes: plaque()
accepts the crest object, the truncation loop always shortens, and plaque text uses named Art colours.
Portraits.drawBust mirrors the seven costume silhouettes on the 32x32 captain bust.
js/curse.js: Sorrow bilge (bail [B], 30 hull at full), Rage heat (splash [B], fire ring, 25 hull), Thousand Grogs
sway; tick/draw/sway hooked in game.js. js/ammo.js: iron, chainshot, firebomb, blunderbomb with recoil, smoke
ring, 40 ms hitstop and shake in battle.js; [C] cycles; barrels do not stock it yet.

Live browser verification still blocked: the preview host answers 404 for every path while the same server
answers 200 locally with the preview Host header, so the cloud browser never reaches this VM.

## 39. Faction Emissary flags, grades and hunters

js/emissary.js: five factions (hoarders, souls, merchant, anglers, reaper), grades I-V with 1.0/1.33/1.67/2.0/2.5x
(reaper 1.5-2.5x), retirement 500/1500/3000/5000 split 60/40, sinking wipes the flag, hunter risk 15-55%,
mission lock via allows(), pennant and corner badge drawing, table screen with [E] or the docked [EMISSARY] chip.
game.js renders state 'emissary', routes pick/raise/lower taps. crew.js applies turnInMult and installs the
hunter encounter. screens/ui draw the deck masthead pennant and the chart grade chip. battle.js calls sink on a loss.
js/emissarytable.js draws the carved oak Emissary Tables in the world: one beside each guild tent (hoarders,
souls, merchant), one Angler table at each outpost's water line, a Reaper bone cage and crimson altar near the
headland, and the K-11 Master Voting Table beside the Guild Envoy Desk once it is built; the same master table
stands inside the Grand Tavern. Placement is solved against the building colliders (gap >= 3 px, walkable, dry
land), [A] opens the table screen and [E] works while standing at one. Posts: 3 tables per outpost (21), an
Angler and a Reaper table on each of the seven outposts, plus K-11 = 35.
Verified live in headless Chromium: verify_shots/live-emissary.js (overlap report, screenshots 200-212).

## 40. Outpost islands widen to harbour towns (v86)

The outposts were built on chart-cell islands and the town filled them to the brim. `world.js` now gives every
outpost a harbour silhouette of its own and twice the walkable land:

- `genIsland()`: `kind === 'outpost'` uses `base = 252 + rnd()*22` (was 180+30) and a new part set: a wide main
  mass, a low beach shelf, two arms running out to the water, a cove bite between them and a rocky headland
  across the bay. `is.harbour` holds the cove mouth and its axis; the pier is 44 wide, 210 long and runs out of
  the cove. The two hand-built harbours (plunder, spire) are grown 1.42x by `scaleIsland()`, which scales the
  parts, highlands, docks, paths and landmark anchor points about the island centre and leaves every building
  at its baked size.
- `spreadOutports()` runs on the blueprint list before painting: any island that comes within 54 px of an
  outpost is pushed out along the line between the two centres (max 64 px a pass, 5 passes) so each port keeps
  a channel of water. Chart dots are drawn at island centres at a fixed 2x2 px, so the icons stay the same size;
  outpost labels on the chart are shortened ("GOLDEN SANDS", "DAGGER TOOTH", "RIMEHOLD GLACIAL") to keep them
  off each other.
- `layoutTown()` is rewritten. The town is laid out on `is.harbour.dir` (h = out to the pier, q = across the
  bay): shipwright at the pier head, trade booth at the dock base, tavern + grog barrel on the cobbles, forge,
  outfitter (+ Emporium loft) and clothier round the square, treasure and skull tents on the rise. Every
  building reserves its walls plus a 44x42 px doorway fan, `TOWN_GAP = 46` (2.9 walk tiles) is required between
  wall boxes, and the final repair pass parts walls, keeps doorways on walkable ground and steps neighbours off
  a doorway (repair takes three turns). `markSolidWall()` blocks the wall tiles but never the tile under the
  doorway; `buildProps()` keeps 84 px off town buildings and 60 px off their doorways.
- `js/emissarytable.js`: `landmarkBox()` now uses the real `World.TOWN_FOOT` boxes, `CLEAR` rose 3 -> 50 px,
  guild tables stand in the tent forecourt about 3 tiles clear of the wall (left of the door, away from the
  master's talk spot), the Angler table moves to the pier rail when the harbour has a dock, and `seat()` puts a
  table back on dry ground if a spot has lost its footing.

Verified live at http://127.0.0.1:3000/ in headless Chromium (verify_shots/town-audit.js,
verify_shots/live-towns.js):

- walkable land per outpost 670-995 tiles (was 429-595), land boxes 496x592 to 880x784;
- building-to-building wall gaps 11-46 px: 46 px everywhere except spire weaponsmith/loft 11, merrick
  tavern/loft 26, galleon tavern/grog barrel 34, dagger tavern/grog barrel 40, morrow tent/grog barrel 44;
- 0 blocked doorways (every door opens on walkable ground), 7 doorways under 40 px to the nearest wall;
- Emissary tables 24-50 px off the nearest wall (most >= 40), all on walkable ground;
- 0 page errors. Shots: 300-306 (Golden Sands, Plunder, Galleon's Grave full and zoomed, pier, guild row,
  table prompt, chart).

## 41. Outpost clearance polish, chart label de-crowding, ports 4-7 verified (v87)

The last five crowded pairs are gone and the Sea Chart labels no longer collide.

- `layoutTown()`: the Emporium loft is scored on the real walls only (the doorway fans below are paths, not
  walls) and its offset list now reaches the low, right-hand berths. After the town settles, pass 4b sweeps the
  loft and the grog barrel, which carry no building box: the loft tries every 8 px offset around its outfitter
  berth (x -160..160, y -200..60) and takes the nearest spot where its walls and its stair landing are 44 px
  clear of every other wall, its doorway tiles are free (`tileBlocked()` mirrors the `markSolidWall()` band that
  runs later, at x+88 y+27/35/43) and its stair foot is walkable. A neighbour that still leans on the loft steps
  back itself (16 directions, its own 44 px path kept), so the loft never drifts across the town.
- `grogbarrel`: step 4 scans two radii of 24 angles for a 46 px berth; pass 4b then rolls it out over rings of
  56-224 px until it clears every wall, every doorway fan and the loft by 44 px.
- `spreadOutports()` keeps a per-island displacement cap (`CAP = 192`, under two thirds of a 320 px chart cell):
  a neighbour is nudged, never relocated to another grid square. True land-to-land distances are unchanged
  from v86 (the audit's neighbour figures are a bounding-radius estimate, not a tile distance).
- `js/ui.js` chart labels: a 2D bounding-box pass with four stages. Every name tries above/below/left/right of
  its icon, four distances, five sideways slides, as one line and as two stacked lines; then it may cross its
  own island art, then a minor isle's art (never another port's), and only a last-resort berth overlaps. Text is
  always centred inside its own backing bar (a slid label used to spill onto its neighbour), the port name is
  only shortened when the whole name cannot fit, and `#__chartLabels` / `#__chartMissing` expose what was drawn
  for the audit.

Verified live at http://127.0.0.1:3000/ in headless Chromium (`verify_shots/town-audit.js`,
`verify_shots/live-ports.js`, `verify_shots/probe-gaps.js`, `verify_shots/probe-chart.js`):

- building-to-building wall gaps: 46-51 px on all 8 outposts, zero pairs under 46 (was 11/26/34/40/44);
- Emporium loft vs weaponsmith / tavern / clothier: 46 px or more everywhere (was 11 px at Ancient Spire, 26 px
  at Golden Sands); grog barrel vs tavern: 46-129 px (was 34-47);
- 0 blocked doorways (every door, hall and loft landing opens on walkable ground); 5 doorways sit 22-43 px from
  the nearest wall, all walkable and all pre-existing; Emissary tables 24-38 px off the nearest wall in 2 cases
  (`rimehold` 24, `dagger` 38), both standable;
- Sea Chart: 9 labels drawn (8 outposts + the hideout), 0 overlaps, 0 missing ports, names read in full
  ("GOLDEN SANDS", "DAGGER TOOTH" and "MORROW'S" on two lines, "ANCIENT SPIRE", "GALLEON'S GRAVE",
  "THE GLORIOUS SEA DOG", "RIMEHOLD GLACIAL"); two labels sit over a small isle's 2-4 px marker dot but never
  over its art or another label;
- touch: a held right d-pad press walked the captain east (x 1030 -> 1034, dir right), a canvas tap and a long
  6-step swipe both left the game in `play` with the captain in place, and the A button at the weaponsmith door
  opened the shop screen; 0 page errors;
- dusk (18:00) and night (21:00) runs show the tavern and shop windows lit and the lantern pools on the cobbles.
  Same camera at Golden Sands with the clock fixed by a Date stub: day (12:05) world mean 126.8, night (21:05)
  world mean 80.4, sample grass pixel 115,155,87 -> 50,68,60, so the night grade reaches the town as well as the
  sea. Shots: 310 chart (+crop), 320-323 the four ports (west, east, square, pier), 330-332 touch, 340-341
  dusk/night, 352/353 the same square at noon and at 21:00.
