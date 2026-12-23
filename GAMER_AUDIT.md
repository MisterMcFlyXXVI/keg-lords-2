# KEG LORDS 2 — GAMER AUDIT (read-only)

**Build audited:** `origin/main` @ `432160a (v256, origin/main)`  
**Date:** 2026-12-23  
**Scope:** read-only review of gameplay presentation, controls/feel, level pacing, progression/economy and mobile UX. No gameplay, database, map or asset files were modified.

## Method & evidence

- Captures: headless Chromium via Playwright at **844x390 DPR 1** (`844-*.png`) and **390x844 DPR 2** (`390-*.png`, 780x1688 px) saved in `verify_shots/gamer-audit/`; zoomed crops in `verify_shots/gamer-audit/crops/` (nearest-neighbour 2x-4x).
- External network was blocked in the harness so no Supabase/cloud calls occurred.
- Environment limits (not game defects): this VM has **zero system fonts** (`fc-list` count 0), so DOM modal text (sloop naming `S-03c`, account modal) renders blank in screenshots; and `Account.open()` (`js/account.js:373-382`) **crashed the headless Chromium renderer** on 3 attempts, so `U-07` is a labeled placeholder. Canvas UI is unaffected.
- Every finding is labeled `[VERIFIED IN CODE/GATE]`, `[SCREENSHOT-CHECKED]` or `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`.

---

## 1. Gamer Verdict & Scorecard

**Verdict — would I keep playing past hour 2?** Would I keep playing past hour 2? Yes, with a caveat. The first two hours are carried by the island dioramas, the watch-view sloop with crow's-nest kegs and wake, the tavern/shop cabinets and the minigame variety (dig, vault, lockpick, shanty, duel, fishing, galley, harpoon, dungeon, three bosses). What slows the urge to continue is not the art ceiling but the floor: open-sea travel is a flat blue band in landscape and portrait, the world-event cloud is invisible in landscape watch view, portrait combat shrinks to a small band at the top, and the crew-hoard curve to open the Grand Summit Tavern (61,000 G at a 40% share of payouts) is a long grind before the strongest interior becomes the reward. I would play to hour 2 for the dioramas and feels; I would keep going only after the portrait combat and open-sea pass are fixed.

| Category | Score (1-10) | Evidence / reasoning |
|---|---|---|
| Graphics & Presentation | **7** | Dioramas, tavern interiors, shops, minigames and the watch-view sloop are genuinely strong 32-bit pixel art. Open-sea view in both views is flat banded blue with sparse wave dashes; portrait diorama opens tiny. [SCREENSHOT-CHECKED] |
| Micro-Details & Juice | **7** | Dock piling rings, dithered torch/lantern pools, fireplace spill, crates/barrels with faces, gulls and drifting flotsam are excellent. Weather is 1px-sparse (embers/ash/snow barely read), squall scene is four flat bands, contact shadows are minimal. [SCREENSHOT-CHECKED] |
| Controls & Feel | **6** | Sailing HUD (sail state / wind relation / course) is readable; deck and native mobile screens use large touch plates. But every portrait combat/boss/duel screen is a 480x320 band pinned to the top with keyboard hints and large dead space; feel/latency not tested. [SCREENSHOT-CHECKED] / [UNVERIFIED / NEEDS LIVE OR DEVICE TEST for feel] |
| Level & World Pacing | **7** | Each outpost diorama is dense and distinct (Golden Sands, Galleon's Grave, Rimehold). Open-sea travel view is visually thin, and portrait diorama pins cover ~half the small overview island. [SCREENSHOT-CHECKED] |
| Minigames & Combat | **7** | 11 route minigames and 6 bosses all have bespoke art, clear result ribbons and visible telegraphs. M-09 squall and M-10 wreckage are sparse; portrait combat is small and shows WASD/SPACE key hints. [SCREENSHOT-CHECKED] |
| Progression & Economy | **6** | 60/40 personal/hoard split, 4 hideout tiers, 4 kit items, 5 ranks + Legend, 38 commendations verified. Closing the tavern needs 61,000 G of hoard = 152,500 G of payouts at 40%; commendations are text-only rows. [VERIFIED IN CODE/GATE] / [SCREENSHOT-CHECKED] |
| Mobile UX | **6** | Native portrait screens (deck watch, market, tavern, restoration, live events, fishing, galley, dungeon) fill the phone well. Legacy 480x320 band (naval battle, boss arena, duel), landscape tavern footer at 1x type, town storefront cabinet and clipped strings hurt portrait. [SCREENSHOT-CHECKED] / [VERIFIED IN CODE/GATE] |
| Repo & Gate Health | **7** | Audit was read-only; no gameplay/SQL/map files changed. Gate suite was not re-run in this pass. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST] |

---

## 2. Complete Visual Catalog

Legend: **PASS** = ship it, **POLISH** = minor defect, **REWORK** = player-visible problem worth fixing before more content. Each row links `844x390` and `390x844` captures; extra states are shown as sub-shots. Raw files live in `verify_shots/gamer-audit/`.

| ID | Screen / Detail | 844x390 | 390x844 | Stamp | Critique |
|---|---|---|---|---|---|
| S-01 | Title / Boot Screen | ![S-01 844x390](verify_shots/gamer-audit/844-S-01.png) | ![S-01 390x844](verify_shots/gamer-audit/390-S-01.png) | **PASS** | Clean pixel logo, dark slate panels and two big primary plates; the sea behind is sparse but the title reads in one glance. Both views pass. |
| S-02 | Pirate Generator / Outfit Carousel | ![S-02 844x390](verify_shots/gamer-audit/844-S-02.png) | ![S-02 390x844](verify_shots/gamer-audit/390-S-02.png) | **PASS** | Warm shelf of ten caricature captains with big touch arrows and 2x labels. Portrait has a large empty night-sky band but the selection UI is clear. |
| S-03 | Golden Sands (D-10) Intro / Larinna / Sloop Naming | ![S-03 844x390](verify_shots/gamer-audit/844-S-03.png) | ![S-03 390x844](verify_shots/gamer-audit/390-S-03.png) | **POLISH** | Painted cutscene, bottle note, Larinna offer card and cast-off dock are all high quality. Offer card text is small on portrait, and the DOM naming modal cannot be judged in this VM (no system fonts). |
| S-04 | Open Sea Sailing (Mid-Voyage) | ![S-04 844x390](verify_shots/gamer-audit/844-S-04.png) | ![S-04 390x844](verify_shots/gamer-audit/390-S-04.png) | **REWORK** | Sea is a nearly flat blue field with sparse 2px wave dashes and a tiny sloop; "SHOAL AHEAD" and ETA lines sit on top of the ship; the island plate is clipped to "GOLDEN SANDS OU.." in landscape. Portrait wastes ~55% of the screen on empty water. |
| S-05 | Behind-the-Helm Deck View | ![S-05 844x390](verify_shots/gamer-audit/844-S-05.png) | ![S-05 390x844](verify_shots/gamer-audit/390-S-05.png) | **PASS** | Best gameplay screen: sloop with wake, crow's nest kegs, pet, cannons, lanterns, gulls, a second sail on the horizon and a single clean station bar. |
| S-06 | World-Event Horizon Clouds | ![S-06 844x390](verify_shots/gamer-audit/844-S-06.png) | ![S-06 390x844](verify_shots/gamer-audit/390-S-06.png) | **REWORK** | Portrait shows the skull/fleet/ember cloud on its horizon (small, left edge). In 844x390 landscape the cloud is drawn at horizon 104 then completely covered by the top HUD plaques: S-06/06b/06c landscape are identical empty sky. |
| S-07 | Outpost Diorama Overview & Detail | ![S-07 844x390](verify_shots/gamer-audit/844-S-07.png) | ![S-07 390x844](verify_shots/gamer-audit/390-S-07.png) | **POLISH** | Handsome dense painting with bridges, docks, palms, NPCs and clear 48x48 pins; zoomed detail is excellent. In 390 portrait the default view fits the whole island at ~44% width (wide empty sea top and bottom) and nine pins cover most of the land; title truncates to "GOLDEN SANDS OUT.". |
| S-08 | K-11 Hideout Exterior (Restoration) & Grand Tavern Interior | ![S-08 844x390](verify_shots/gamer-audit/844-S-08.png) | ![S-08 390x844](verify_shots/gamer-audit/390-S-08.png) | **REWORK** | Restoration screen is a flat slate list (STAGES/STALLS/DECOR): no hideout elevation art at all, and portrait leaves a large blank middle. Stage 4 description clips to "TAVERN.." in portrait. The tavern interior (S-08b) is the best room in the game. |
| M-01 | X-Marks-the-Spot Digging | ![M-01 844x390](verify_shots/gamer-audit/844-M-01.png) | ![M-01 390x844](verify_shots/gamer-audit/390-M-01.png) | **PASS** | Layered soil strata, shovel poses and a clear result ribbon; portrait fills the full width. |
| M-02 | Riddle Cipher / Ancient Vault Rings | ![M-02 844x390](verify_shots/gamer-audit/844-M-02.png) | ![M-02 390x844](verify_shots/gamer-audit/390-M-02.png) | **PASS** | Rich brass ring vault with readable riddle strip and a clean win state. |
| M-03 | Cursed Chest Lockpicking (pin-tumbler) | ![M-03 844x390](verify_shots/gamer-audit/844-M-03.png) | ![M-03 390x844](verify_shots/gamer-audit/390-M-03.png) | **PASS** | Chunky brass cylinder, clear pin feedback and a satisfying open ribbon. |
| M-04 | Shanty-Soothe (3-lane musical calm) | ![M-04 844x390](verify_shots/gamer-audit/844-M-04.png) | ![M-04 390x844](verify_shots/gamer-audit/390-M-04.png) | **PASS** | Great pipe-organ room with lane gates, coins and torches; full-bleed in portrait. |
| M-05 | Captain Duel (wind-up/parry + result) | ![M-05 844x390](verify_shots/gamer-audit/844-M-05.png) | ![M-05 390x844](verify_shots/gamer-audit/390-M-05.png) | **POLISH** | Arena art, telegraph ring and powder keg are excellent in 844. Portrait pins the 480x320 arena to the top ~23% of the screen and prints keyboard controls (WASD / J / K / SPACE / SHIFT) above giant touch buttons. |
| M-06 | Rail Fishing (cast/tension/hook/result) | ![M-06 844x390](verify_shots/gamer-audit/844-M-06.png) | ![M-06 390x844](verify_shots/gamer-audit/390-M-06.png) | **PASS** | The prettiest full-bleed scene: night sea, pixel moon, palm islets, piling foam, rod line and bobber. Tension gauge and bite flash read clearly. |
| M-07 | Galley Skillet (sizzle/golden/burn) | ![M-07 844x390](verify_shots/gamer-audit/844-M-07.png) | ![M-07 390x844](verify_shots/gamer-audit/390-M-07.png) | **PASS** | Rich wooden galley, big pan, clear GOLDEN / BURNING / PULL prompts and stage bar; portrait is full-bleed. |
| M-08 | Harpoon / Floating Barrel Flotsam | ![M-08 844x390](verify_shots/gamer-audit/844-M-08.png) | ![M-08 390x844](verify_shots/gamer-audit/390-M-08.png) | **PASS** | Superb night seascape: mounted harpoon, crates and face-barrels, reticle and splashes; full-bleed portrait. |
| M-09 | Passing Squall / Steady-the-Helm | ![M-09 844x390](verify_shots/gamer-audit/844-M-09.png) | ![M-09 390x844](verify_shots/gamer-audit/390-M-09.png) | **REWORK** | Four flat sky/sea bands, a tiny ship silhouette, a floating helm wheel and one small gauge. It is the weakest screen in the build and does not sell the storm. |
| M-10 | Uncharted Sandbar / Wreckage | ![M-10 844x390](verify_shots/gamer-audit/844-M-10.png) | ![M-10 390x844](verify_shots/gamer-audit/390-M-10.png) | **POLISH** | Readable and functional raft-and-lockbox scene with a good result ribbon; shares the banded sky/sea backdrop and reads thinner than the fishing and flotsam scenes. |
| M-11 | Dungeon / Combat Room | ![M-11 844x390](verify_shots/gamer-audit/844-M-11.png) | ![M-11 390x844](verify_shots/gamer-audit/390-M-11.png) | **PASS** | Dense top-down cave with water, bridge, torches, lit pools, minimap and 12-ammo HUD; full-bleed in portrait. HUD is crowded but legible. |
| B-01 | Naval Battle - Skeleton Sloop | ![B-01 844x390](verify_shots/gamer-audit/844-B-01.png) | ![B-01 390x844](verify_shots/gamer-audit/390-B-01.png) | **REWORK** | 844 is a strong broadside screen with boss card, ammo pips and section orders. Portrait places the entire 480x320 battle in the top band, labels become tiny, and the lower half is empty pad area. Marauder Skiff does not exist in this build. |
| B-02 | Megalodon Breach & Jaw Charge | ![B-02 844x390](verify_shots/gamer-audit/844-B-02.png) | ![B-02 390x844](verify_shots/gamer-audit/390-B-02.png) | **REWORK** | Breach splash, fin-lane telegraph and jaw-charge box are clear in 844 and the INTURRUPTED crit ribbon pops. Same portrait 480x320 top-band problem. |
| B-03 | Kraken (ink water + tentacles + [KEG DROP]) | ![B-03 844x390](verify_shots/gamer-audit/844-B-03.png) | ![B-03 390x844](verify_shots/gamer-audit/390-B-03.png) | **REWORK** | Ink water, multiple tentacles, curl warning card and keg ammo are all there. 844 has a label collision ("1 HULL PIP" overlaps the curl card); portrait shrinks the arena to the top band. |
| B-04 | Curse-Forged Gold Hoarder Spectral Grotto Duel | ![B-04 844x390](verify_shots/gamer-audit/844-B-04.png) | ![B-04 390x844](verify_shots/gamer-audit/390-B-04.png) | **REWORK** | The grotto duel scene and GOLD HOARDER bar are strong pixel art; portrait shows the same 480x320 cabinet at the top with big dead space and a keyboard cheat-sheet. |
| B-05 | Elemental Skeleton Captains (Gilded / Shadow / Ashen) | ![B-05 844x390](verify_shots/gamer-audit/844-B-05.png) | ![B-05 390x844](verify_shots/gamer-audit/390-B-05.png) | **REWORK** | Three distinct arena skins with readable phase pips and tips; art passes. Portrait layout is the 480x320 band again and the tip sheet quotes WASD/SPACE keys. |
| B-06 | Fort Raid / Horizon Encounter | ![B-06 844x390](verify_shots/gamer-audit/844-B-06.png) | ![B-06 390x844](verify_shots/gamer-audit/390-B-06.png) | **POLISH** | Moody fort rampart, rain, banners, torches and wave banner. Enemies are tiny and the lower battleground is a flat dark dither; portrait uses the full height better than the other bosses. |
| U-01 | Sea Chart (zoomed out + island pin cluster) | ![U-01 844x390](verify_shots/gamer-audit/844-U-01.png) | ![U-01 390x844](verify_shots/gamer-audit/390-U-01.png) | **PASS** | Both views show a legible chart, rich island pins and a very clean preview card (U-01b) with voyage time and key spots. |
| U-02 | Outpost Tavern & 4-Tab Mobile Footer | ![U-02 844x390](verify_shots/gamer-audit/844-U-02.png) | ![U-02 390x844](verify_shots/gamer-audit/390-U-02.png) | **REWORK** | Portrait matches the brief with a 4-tab footer (ARMORY/HONORS/PETS/ACCOUNT). In 844x390 the price "8000 G" is drawn over the tier name, and the six footer plates drop to 1x type ("COMMEND"/"ACCOUNT" hard to read, RESET touching the edge). |
| U-03 | Shipwright / Outfitter / Tailor / Weaponsmith Shop | ![U-03 844x390](verify_shots/gamer-audit/844-U-03.png) | ![U-03 390x844](verify_shots/gamer-audit/390-U-03.png) | **POLISH** | Shop cabinets are rich and readable in both views, with big BUY/UP/DN plates. Preview title clips at 12 chars ("MASTER SHOV."), the tabs are "SHIPWRIGHT/CLOTHIER/EQUIPMENT" rather than Tailor/Outfitter, and the Town storefront view (U-03d-g) sits in a small top cabinet in portrait. |
| U-04 | Crew / Loot Hold / Voyage Log / Captain's Log Recap | ![U-04 844x390](verify_shots/gamer-audit/844-U-04.png) | ![U-04 390x844](verify_shots/gamer-audit/390-U-04.png) | **POLISH** | Crew roster, voyage board and recap are clear. The hub LOG/BAG screens are sparse dark grids and the BAG tab row shows a clipped line of text under the header. |
| U-05 | Commendations & Tall Tales / Riddle Scroll | ![U-05 844x390](verify_shots/gamer-audit/844-U-05.png) | ![U-05 390x844](verify_shots/gamer-audit/390-U-05.png) | **POLISH** | Commendation rows and the Trail scroll grid work, but 38 commendations are text-only rows with no medal/emblem art, and the Trail scroll type is very small at 844. Tall Tale ledger is sealed behind Chapter 4. |
| U-06 | Field Journal / Story Log / Lore Reader | ![U-06 844x390](verify_shots/gamer-audit/844-U-06.png) | ![U-06 390x844](verify_shots/gamer-audit/390-U-06.png) | **PASS** | Journal log, story chapter card and the illustrated riddle scroll with Captain Brinebone all read cleanly. |
| U-07 | Account / Settings / Founder Reset Modal | ![U-07 844x390](verify_shots/gamer-audit/844-U-07.png) | ![U-07 390x844](verify_shots/gamer-audit/390-U-07.png) | **POLISH** | Founder reset modal itself is clean and legible in both views (U-07b). The main Account & Settings modal could not be captured: Account.open() crashed the headless Chromium renderer in this VM. |
| D-01 | Ocean Waves, Surf Foam & Piling Waterline Rings | [D-01a](verify_shots/gamer-audit/crops/D-01a.png) ; [D-01b](verify_shots/gamer-audit/crops/D-01b.png) | (crops) | **PASS** | Crisp two-tone oval waterline rings on dock piles and rail posts, layered plank dither; M-06 adds foam collars and glints. |
| D-02 | Ship Bow Wake, Slipstream Chevrons & Wind Ribbon | [D-02a](verify_shots/gamer-audit/crops/D-02a.png) ; [D-02b](verify_shots/gamer-audit/crops/D-02b.png) | (crops) | **PASS** | Wake foam, spray ticks and the dotted wind/current ribbon are visible and readable; canopy and barrels carry little face icons (barrels). |
| D-03 | Circling Seabirds, Sea Life & Ambient Sky | [D-03a](verify_shots/gamer-audit/crops/D-03a.png) ; [D-03b](verify_shots/gamer-audit/crops/D-03b.png) | (crops) | **PASS** | Moon with clouds, star specks and gulls over night water (M-06) and birds in the watch-view sky (S-05); debris floats with reflection ticks. |
| D-04 | Weather & Atmosphere (rain, lightning, fog, ash/embers, snow) | [D-04a](verify_shots/gamer-audit/crops/D-04a.png) ; [D-04b](verify_shots/gamer-audit/crops/D-04b.png) ; [D-04c](verify_shots/gamer-audit/crops/D-04c.png) ; [D-04d](verify_shots/gamer-audit/crops/D-04d.png) | (crops) | **REWORK** | Rain streaks read on the dark sea; embers/ash are 1-2px flecks that are easy to miss; snow flakes are barely visible and the frost vignette shows a hard vertical dithered seam in the live frame; squall is flat bands. |
| D-05 | Island Edge Alpha/Transparency & Coastline Transition | [D-05a](verify_shots/gamer-audit/crops/D-05a.png) ; [D-05b](verify_shots/gamer-audit/crops/D-05b.png) | (crops) | **PASS** | No white/cyan fringe on the diorama or cutscene coasts: sand meets dithered shallows with teal foam bands and clean alpha silhouette. |
| D-06 | Grounded Contact Shadows & Foreground Y-Sort Occlusion | [D-06a](verify_shots/gamer-audit/crops/D-06a.png) ; [D-06b](verify_shots/gamer-audit/crops/D-06b.png) | (crops) | **POLISH** | Tavern patrons, tables, bar and fireplace are y-sorted correctly and palm fronds overlap paths in the diorama; contact shadows are subtle to absent under characters, so a few props read as floating on the plank floor. |
| D-07 | Ship Figurehead, Multi-Mast Rigging, Crow's Nest Kegs & Stern Line/Bobber | [D-07a](verify_shots/gamer-audit/crops/D-07a.png) ; [D-07b](verify_shots/gamer-audit/crops/D-07b.png) | (crops) | **PASS** | Crow's-nest kegs with 2 KEGS tag, rigging lines, stern lanterns, bow figurehead, cannons, pet and crew all read; bobber and rod line are visible in the night fishing scene. Art is sloop-only here (single mast), so multi-mast rigging was not captured. |
| D-08 | Lantern Glow, Torch Flicker & Night/Dusk Dithered Lighting Pools | [D-08a](verify_shots/gamer-audit/crops/D-08a.png) ; [D-08b](verify_shots/gamer-audit/crops/D-08b.png) ; [D-08c](verify_shots/gamer-audit/crops/D-08c.png) | (crops) | **PASS** | Hard-edged dithered amber halos on dungeon and organ-room torches and warm fireplace spill in the tavern are the best micro-detail in the build. Sail night tint was not confirmed in headless clock tests. |
| D-09 | Combat & Minigame Micro-FX | [D-09a](verify_shots/gamer-audit/crops/D-09a.png) ; [D-09b](verify_shots/gamer-audit/crops/D-09b.png) ; [D-09c](verify_shots/gamer-audit/crops/D-09c.png) | (crops) | **PASS** | Breach splash and floating gold damage/crit text, duel telegraph circle, powder keg and hit spark, and kraken tentacle splash rings all read well. |
| D-10 | Tiny UI & Icon Craft (pins, icons, borders, reticles) | [D-10a](verify_shots/gamer-audit/crops/D-10a.png) ; [D-10b](verify_shots/gamer-audit/crops/D-10b.png) ; [D-10c](verify_shots/gamer-audit/crops/D-10c.png) | (crops) | **POLISH** | 48x48 pins, skull/wheel/anchor emblems and the weapon-row silhouettes are crisp and readable at 2x. Pins cover a lot of the small portrait island, shop preview titles clip, and row type is dense at native 1x. |

### Catalog plates (readable inline)

### S-01 — Title / Boot Screen  `PASS`

Clean pixel logo, dark slate panels and two big primary plates; the sea behind is sparse but the title reads in one glance. Both views pass.

| 844x390 | 390x844 |
|---|---|
| ![S-01 844x390](verify_shots/gamer-audit/844-S-01.png) | ![S-01 390x844](verify_shots/gamer-audit/390-S-01.png) |

### S-02 — Pirate Generator / Outfit Carousel  `PASS`

Warm shelf of ten caricature captains with big touch arrows and 2x labels. Portrait has a large empty night-sky band but the selection UI is clear.

| 844x390 | 390x844 |
|---|---|
| ![S-02 844x390](verify_shots/gamer-audit/844-S-02.png) | ![S-02 390x844](verify_shots/gamer-audit/390-S-02.png) |

**S-02b** — second carousel state

![S-02b 844x390](verify_shots/gamer-audit/844-S-02b.png)
![S-02b 390x844](verify_shots/gamer-audit/390-S-02b.png)

### S-03 — Golden Sands (D-10) Intro / Larinna / Sloop Naming  `POLISH`

Painted cutscene, bottle note, Larinna offer card and cast-off dock are all high quality. Offer card text is small on portrait, and the DOM naming modal cannot be judged in this VM (no system fonts).

| 844x390 | 390x844 |
|---|---|
| ![S-03 844x390](verify_shots/gamer-audit/844-S-03.png) | ![S-03 390x844](verify_shots/gamer-audit/390-S-03.png) |

**S-03-cut** — intro cutscene

![S-03-cut 844x390](verify_shots/gamer-audit/844-S-03-cut.png)
![S-03-cut 390x844](verify_shots/gamer-audit/390-S-03-cut.png)

**S-03a** — wake diorama

![S-03a 844x390](verify_shots/gamer-audit/844-S-03a.png)
![S-03a 390x844](verify_shots/gamer-audit/390-S-03a.png)

**S-03b** — bottle note

![S-03b 844x390](verify_shots/gamer-audit/844-S-03b.png)
![S-03b 390x844](verify_shots/gamer-audit/390-S-03b.png)

**S-03c** — sloop naming modal (DOM text blank = VM has 0 fonts)

![S-03c 844x390](verify_shots/gamer-audit/844-S-03c.png)
![S-03c 390x844](verify_shots/gamer-audit/390-S-03c.png)

**S-03d** — cast-off dock

![S-03d 844x390](verify_shots/gamer-audit/844-S-03d.png)
![S-03d 390x844](verify_shots/gamer-audit/390-S-03d.png)

### S-04 — Open Sea Sailing (Mid-Voyage)  `REWORK`

Sea is a nearly flat blue field with sparse 2px wave dashes and a tiny sloop; "SHOAL AHEAD" and ETA lines sit on top of the ship; the island plate is clipped to "GOLDEN SANDS OU.." in landscape. Portrait wastes ~55% of the screen on empty water.

> **Note:** Landscape island plate clips at 16 chars; portrait course card wraps under the status card.

| 844x390 | 390x844 |
|---|---|
| ![S-04 844x390](verify_shots/gamer-audit/844-S-04.png) | ![S-04 390x844](verify_shots/gamer-audit/390-S-04.png) |

### S-05 — Behind-the-Helm Deck View  `PASS`

Best gameplay screen: sloop with wake, crow's nest kegs, pet, cannons, lanterns, gulls, a second sail on the horizon and a single clean station bar.

| 844x390 | 390x844 |
|---|---|
| ![S-05 844x390](verify_shots/gamer-audit/844-S-05.png) | ![S-05 390x844](verify_shots/gamer-audit/390-S-05.png) |

### S-06 — World-Event Horizon Clouds  `REWORK`

Portrait shows the skull/fleet/ember cloud on its horizon (small, left edge). In 844x390 landscape the cloud is drawn at horizon 104 then completely covered by the top HUD plaques: S-06/06b/06c landscape are identical empty sky.

> **Note:** Landscape defect: Extras.drawHorizon is called behind the top plaques (screens.js:1611-1612 vs panels at 1620-1631).

| 844x390 | 390x844 |
|---|---|
| ![S-06 844x390](verify_shots/gamer-audit/844-S-06.png) | ![S-06 390x844](verify_shots/gamer-audit/390-S-06.png) |

**S-06b** — fleet cloud

![S-06b 844x390](verify_shots/gamer-audit/844-S-06b.png)
![S-06b 390x844](verify_shots/gamer-audit/390-S-06b.png)

**S-06c** — ember cloud

![S-06c 844x390](verify_shots/gamer-audit/844-S-06c.png)
![S-06c 390x844](verify_shots/gamer-audit/390-S-06c.png)

### S-07 — Outpost Diorama Overview & Detail  `POLISH`

Handsome dense painting with bridges, docks, palms, NPCs and clear 48x48 pins; zoomed detail is excellent. In 390 portrait the default view fits the whole island at ~44% width (wide empty sea top and bottom) and nine pins cover most of the land; title truncates to "GOLDEN SANDS OUT.".

| 844x390 | 390x844 |
|---|---|
| ![S-07 844x390](verify_shots/gamer-audit/844-S-07.png) | ![S-07 390x844](verify_shots/gamer-audit/390-S-07.png) |

**S-07b** — zoomed detail

![S-07b 844x390](verify_shots/gamer-audit/844-S-07b.png)
![S-07b 390x844](verify_shots/gamer-audit/390-S-07b.png)

**S-07c** — Galleon's Grave alternate biome

![S-07c 844x390](verify_shots/gamer-audit/844-S-07c.png)
![S-07c 390x844](verify_shots/gamer-audit/390-S-07c.png)

**S-07d** — Rimehold alternate biome

![S-07d 844x390](verify_shots/gamer-audit/844-S-07d.png)
![S-07d 390x844](verify_shots/gamer-audit/390-S-07d.png)

### S-08 — K-11 Hideout Exterior (Restoration) & Grand Tavern Interior  `REWORK`

Restoration screen is a flat slate list (STAGES/STALLS/DECOR): no hideout elevation art at all, and portrait leaves a large blank middle. Stage 4 description clips to "TAVERN.." in portrait. The tavern interior (S-08b) is the best room in the game.

| 844x390 | 390x844 |
|---|---|
| ![S-08 844x390](verify_shots/gamer-audit/844-S-08.png) | ![S-08 390x844](verify_shots/gamer-audit/390-S-08.png) |

**S-08b** — Grand tavern interior / The Salty Keg room

![S-08b 844x390](verify_shots/gamer-audit/844-S-08b.png)
![S-08b 390x844](verify_shots/gamer-audit/390-S-08b.png)

### M-01 — X-Marks-the-Spot Digging  `PASS`

Layered soil strata, shovel poses and a clear result ribbon; portrait fills the full width.

| 844x390 | 390x844 |
|---|---|
| ![M-01 844x390](verify_shots/gamer-audit/844-M-01.png) | ![M-01 390x844](verify_shots/gamer-audit/390-M-01.png) |

**M-01b** — result ribbon

![M-01b 844x390](verify_shots/gamer-audit/844-M-01b.png)
![M-01b 390x844](verify_shots/gamer-audit/390-M-01b.png)

### M-02 — Riddle Cipher / Ancient Vault Rings  `PASS`

Rich brass ring vault with readable riddle strip and a clean win state.

| 844x390 | 390x844 |
|---|---|
| ![M-02 844x390](verify_shots/gamer-audit/844-M-02.png) | ![M-02 390x844](verify_shots/gamer-audit/390-M-02.png) |

**M-02b** — success state

![M-02b 844x390](verify_shots/gamer-audit/844-M-02b.png)
![M-02b 390x844](verify_shots/gamer-audit/390-M-02b.png)

### M-03 — Cursed Chest Lockpicking (pin-tumbler)  `PASS`

Chunky brass cylinder, clear pin feedback and a satisfying open ribbon.

| 844x390 | 390x844 |
|---|---|
| ![M-03 844x390](verify_shots/gamer-audit/844-M-03.png) | ![M-03 390x844](verify_shots/gamer-audit/390-M-03.png) |

**M-03b** — clean tumbler

![M-03b 844x390](verify_shots/gamer-audit/844-M-03b.png)
![M-03b 390x844](verify_shots/gamer-audit/390-M-03b.png)

**M-03c** — result ribbon

![M-03c 844x390](verify_shots/gamer-audit/844-M-03c.png)
![M-03c 390x844](verify_shots/gamer-audit/390-M-03c.png)

### M-04 — Shanty-Soothe (3-lane musical calm)  `PASS`

Great pipe-organ room with lane gates, coins and torches; full-bleed in portrait.

| 844x390 | 390x844 |
|---|---|
| ![M-04 844x390](verify_shots/gamer-audit/844-M-04.png) | ![M-04 390x844](verify_shots/gamer-audit/390-M-04.png) |

**M-04b** — later lane state

![M-04b 844x390](verify_shots/gamer-audit/844-M-04b.png)
![M-04b 390x844](verify_shots/gamer-audit/390-M-04b.png)

### M-05 — Captain Duel (wind-up/parry + result)  `POLISH`

Arena art, telegraph ring and powder keg are excellent in 844. Portrait pins the 480x320 arena to the top ~23% of the screen and prints keyboard controls (WASD / J / K / SPACE / SHIFT) above giant touch buttons.

| 844x390 | 390x844 |
|---|---|
| ![M-05 844x390](verify_shots/gamer-audit/844-M-05.png) | ![M-05 390x844](verify_shots/gamer-audit/390-M-05.png) |

**M-05b** — parry/wind-up frame

![M-05b 844x390](verify_shots/gamer-audit/844-M-05b.png)
![M-05b 390x844](verify_shots/gamer-audit/390-M-05b.png)

**M-05c** — result frame

![M-05c 844x390](verify_shots/gamer-audit/844-M-05c.png)
![M-05c 390x844](verify_shots/gamer-audit/390-M-05c.png)

### M-06 — Rail Fishing (cast/tension/hook/result)  `PASS`

The prettiest full-bleed scene: night sea, pixel moon, palm islets, piling foam, rod line and bobber. Tension gauge and bite flash read clearly.

| 844x390 | 390x844 |
|---|---|
| ![M-06 844x390](verify_shots/gamer-audit/844-M-06.png) | ![M-06 390x844](verify_shots/gamer-audit/390-M-06.png) |

**M-06b** — bite splash

![M-06b 844x390](verify_shots/gamer-audit/844-M-06b.png)
![M-06b 390x844](verify_shots/gamer-audit/390-M-06b.png)

**M-06c** — tension fight

![M-06c 844x390](verify_shots/gamer-audit/844-M-06c.png)
![M-06c 390x844](verify_shots/gamer-audit/390-M-06c.png)

**M-06d** — catch result (result state forced via Fishing.dbg F fields; recovered via state, same renderer as land())

![M-06d 844x390](verify_shots/gamer-audit/844-M-06d.png)
![M-06d 390x844](verify_shots/gamer-audit/390-M-06d.png)

### M-07 — Galley Skillet (sizzle/golden/burn)  `PASS`

Rich wooden galley, big pan, clear GOLDEN / BURNING / PULL prompts and stage bar; portrait is full-bleed.

| 844x390 | 390x844 |
|---|---|
| ![M-07 844x390](verify_shots/gamer-audit/844-M-07.png) | ![M-07 390x844](verify_shots/gamer-audit/390-M-07.png) |

**M-07a** — sizzle

![M-07a 844x390](verify_shots/gamer-audit/844-M-07a.png)
![M-07a 390x844](verify_shots/gamer-audit/390-M-07a.png)

**M-07b** — golden sweet-spot

![M-07b 844x390](verify_shots/gamer-audit/844-M-07b.png)
![M-07b 390x844](verify_shots/gamer-audit/390-M-07b.png)

**M-07c** — burn warning

![M-07c 844x390](verify_shots/gamer-audit/844-M-07c.png)
![M-07c 390x844](verify_shots/gamer-audit/390-M-07c.png)

### M-08 — Harpoon / Floating Barrel Flotsam  `PASS`

Superb night seascape: mounted harpoon, crates and face-barrels, reticle and splashes; full-bleed portrait.

| 844x390 | 390x844 |
|---|---|
| ![M-08 844x390](verify_shots/gamer-audit/844-M-08.png) | ![M-08 390x844](verify_shots/gamer-audit/390-M-08.png) |

**M-08b** — mid-volley

![M-08b 844x390](verify_shots/gamer-audit/844-M-08b.png)
![M-08b 390x844](verify_shots/gamer-audit/390-M-08b.png)

**M-08c** — result ribbon

![M-08c 844x390](verify_shots/gamer-audit/844-M-08c.png)
![M-08c 390x844](verify_shots/gamer-audit/390-M-08c.png)

### M-09 — Passing Squall / Steady-the-Helm  `REWORK`

Four flat sky/sea bands, a tiny ship silhouette, a floating helm wheel and one small gauge. It is the weakest screen in the build and does not sell the storm.

| 844x390 | 390x844 |
|---|---|
| ![M-09 844x390](verify_shots/gamer-audit/844-M-09.png) | ![M-09 390x844](verify_shots/gamer-audit/390-M-09.png) |

**M-09b** — result frame

![M-09b 844x390](verify_shots/gamer-audit/844-M-09b.png)
![M-09b 390x844](verify_shots/gamer-audit/390-M-09b.png)

### M-10 — Uncharted Sandbar / Wreckage  `POLISH`

Readable and functional raft-and-lockbox scene with a good result ribbon; shares the banded sky/sea backdrop and reads thinner than the fishing and flotsam scenes.

| 844x390 | 390x844 |
|---|---|
| ![M-10 844x390](verify_shots/gamer-audit/844-M-10.png) | ![M-10 390x844](verify_shots/gamer-audit/390-M-10.png) |

**M-10b** — result ribbon

![M-10b 844x390](verify_shots/gamer-audit/844-M-10b.png)
![M-10b 390x844](verify_shots/gamer-audit/390-M-10b.png)

### M-11 — Dungeon / Combat Room  `PASS`

Dense top-down cave with water, bridge, torches, lit pools, minimap and 12-ammo HUD; full-bleed in portrait. HUD is crowded but legible.

| 844x390 | 390x844 |
|---|---|
| ![M-11 844x390](verify_shots/gamer-audit/844-M-11.png) | ![M-11 390x844](verify_shots/gamer-audit/390-M-11.png) |

### B-01 — Naval Battle - Skeleton Sloop  `REWORK`

844 is a strong broadside screen with boss card, ammo pips and section orders. Portrait places the entire 480x320 battle in the top band, labels become tiny, and the lower half is empty pad area. Marauder Skiff does not exist in this build.

> **Note:** B-01b Marauder Skiff: not present in Crew.BOSSES (js/crew.js:43-48 lists skelly_sloop, cap_gilded, cap_shadow, cap_ashen, megalodon, kraken). Placeholder only; no fake/reused shot.

| 844x390 | 390x844 |
|---|---|
| ![B-01 844x390](verify_shots/gamer-audit/844-B-01.png) | ![B-01 390x844](verify_shots/gamer-audit/390-B-01.png) |

### B-02 — Megalodon Breach & Jaw Charge  `REWORK`

Breach splash, fin-lane telegraph and jaw-charge box are clear in 844 and the INTURRUPTED crit ribbon pops. Same portrait 480x320 top-band problem.

| 844x390 | 390x844 |
|---|---|
| ![B-02 844x390](verify_shots/gamer-audit/844-B-02.png) | ![B-02 390x844](verify_shots/gamer-audit/390-B-02.png) |

**B-02b** — jaw charge telegraph

![B-02b 844x390](verify_shots/gamer-audit/844-B-02b.png)
![B-02b 390x844](verify_shots/gamer-audit/390-B-02b.png)

**B-02c** — interrupt crit + floating numbers

![B-02c 844x390](verify_shots/gamer-audit/844-B-02c.png)
![B-02c 390x844](verify_shots/gamer-audit/390-B-02c.png)

### B-03 — Kraken (ink water + tentacles + [KEG DROP])  `REWORK`

Ink water, multiple tentacles, curl warning card and keg ammo are all there. 844 has a label collision ("1 HULL PIP" overlaps the curl card); portrait shrinks the arena to the top band.

> **Note:** 844: warning card and hull pip text overlap the ship and each other.

| 844x390 | 390x844 |
|---|---|
| ![B-03 844x390](verify_shots/gamer-audit/844-B-03.png) | ![B-03 390x844](verify_shots/gamer-audit/390-B-03.png) |

### B-04 — Curse-Forged Gold Hoarder Spectral Grotto Duel  `REWORK`

The grotto duel scene and GOLD HOARDER bar are strong pixel art; portrait shows the same 480x320 cabinet at the top with big dead space and a keyboard cheat-sheet.

| 844x390 | 390x844 |
|---|---|
| ![B-04 844x390](verify_shots/gamer-audit/844-B-04.png) | ![B-04 390x844](verify_shots/gamer-audit/390-B-04.png) |

### B-05 — Elemental Skeleton Captains (Gilded / Shadow / Ashen)  `REWORK`

Three distinct arena skins with readable phase pips and tips; art passes. Portrait layout is the 480x320 band again and the tip sheet quotes WASD/SPACE keys.

| 844x390 | 390x844 |
|---|---|
| ![B-05 844x390](verify_shots/gamer-audit/844-B-05.png) | ![B-05 390x844](verify_shots/gamer-audit/390-B-05.png) |

**B-05b** — Shadow Captain

![B-05b 844x390](verify_shots/gamer-audit/844-B-05b.png)
![B-05b 390x844](verify_shots/gamer-audit/390-B-05b.png)

**B-05c** — Ashen Captain

![B-05c 844x390](verify_shots/gamer-audit/844-B-05c.png)
![B-05c 390x844](verify_shots/gamer-audit/390-B-05c.png)

### B-06 — Fort Raid / Horizon Encounter  `POLISH`

Moody fort rampart, rain, banners, torches and wave banner. Enemies are tiny and the lower battleground is a flat dark dither; portrait uses the full height better than the other bosses.

| 844x390 | 390x844 |
|---|---|
| ![B-06 844x390](verify_shots/gamer-audit/844-B-06.png) | ![B-06 390x844](verify_shots/gamer-audit/390-B-06.png) |

### U-01 — Sea Chart (zoomed out + island pin cluster)  `PASS`

Both views show a legible chart, rich island pins and a very clean preview card (U-01b) with voyage time and key spots.

| 844x390 | 390x844 |
|---|---|
| ![U-01 844x390](verify_shots/gamer-audit/844-U-01.png) | ![U-01 390x844](verify_shots/gamer-audit/390-U-01.png) |

**U-01b** — focused island preview

![U-01b 844x390](verify_shots/gamer-audit/844-U-01b.png)
![U-01b 390x844](verify_shots/gamer-audit/390-U-01b.png)

### U-02 — Outpost Tavern & 4-Tab Mobile Footer  `REWORK`

Portrait matches the brief with a 4-tab footer (ARMORY/HONORS/PETS/ACCOUNT). In 844x390 the price "8000 G" is drawn over the tier name, and the six footer plates drop to 1x type ("COMMEND"/"ACCOUNT" hard to read, RESET touching the edge).

> **Note:** Landscape: price at x=lw (276) overlaps two-line wrapped name at y+23/y+38; footer falls to scale 1.

| 844x390 | 390x844 |
|---|---|
| ![U-02 844x390](verify_shots/gamer-audit/844-U-02.png) | ![U-02 390x844](verify_shots/gamer-audit/390-U-02.png) |

### U-03 — Shipwright / Outfitter / Tailor / Weaponsmith Shop  `POLISH`

Shop cabinets are rich and readable in both views, with big BUY/UP/DN plates. Preview title clips at 12 chars ("MASTER SHOV."), the tabs are "SHIPWRIGHT/CLOTHIER/EQUIPMENT" rather than Tailor/Outfitter, and the Town storefront view (U-03d-g) sits in a small top cabinet in portrait.

| 844x390 | 390x844 |
|---|---|
| ![U-03 844x390](verify_shots/gamer-audit/844-U-03.png) | ![U-03 390x844](verify_shots/gamer-audit/390-U-03.png) |

**U-03b** — Clothier

![U-03b 844x390](verify_shots/gamer-audit/844-U-03b.png)
![U-03b 390x844](verify_shots/gamer-audit/390-U-03b.png)

**U-03c** — Equipment

![U-03c 844x390](verify_shots/gamer-audit/844-U-03c.png)
![U-03c 390x844](verify_shots/gamer-audit/390-U-03c.png)

**U-03d** — Town storefront: Shipwright

![U-03d 844x390](verify_shots/gamer-audit/844-U-03d.png)
![U-03d 390x844](verify_shots/gamer-audit/390-U-03d.png)

**U-03e** — Town storefront: Weaponsmith

![U-03e 844x390](verify_shots/gamer-audit/844-U-03e.png)
![U-03e 390x844](verify_shots/gamer-audit/390-U-03e.png)

**U-03f** — Town storefront: Clothier

![U-03f 844x390](verify_shots/gamer-audit/844-U-03f.png)
![U-03f 390x844](verify_shots/gamer-audit/390-U-03f.png)

**U-03g** — Town storefront: Equipment Outfitter

![U-03g 844x390](verify_shots/gamer-audit/844-U-03g.png)
![U-03g 390x844](verify_shots/gamer-audit/390-U-03g.png)

### U-04 — Crew / Loot Hold / Voyage Log / Captain's Log Recap  `POLISH`

Crew roster, voyage board and recap are clear. The hub LOG/BAG screens are sparse dark grids and the BAG tab row shows a clipped line of text under the header.

| 844x390 | 390x844 |
|---|---|
| ![U-04 844x390](verify_shots/gamer-audit/844-U-04.png) | ![U-04 390x844](verify_shots/gamer-audit/390-U-04.png) |

**U-04b** — Voyage board

![U-04b 844x390](verify_shots/gamer-audit/844-U-04b.png)
![U-04b 390x844](verify_shots/gamer-audit/390-U-04b.png)

**U-04c** — Captain's Log hub

![U-04c 844x390](verify_shots/gamer-audit/844-U-04c.png)
![U-04c 390x844](verify_shots/gamer-audit/390-U-04c.png)

**U-04d** — Loot Hold BAG tab

![U-04d 844x390](verify_shots/gamer-audit/844-U-04d.png)
![U-04d 390x844](verify_shots/gamer-audit/390-U-04d.png)

**U-04e** — Voyage recap

![U-04e 844x390](verify_shots/gamer-audit/844-U-04e.png)
![U-04e 390x844](verify_shots/gamer-audit/390-U-04e.png)

### U-05 — Commendations & Tall Tales / Riddle Scroll  `POLISH`

Commendation rows and the Trail scroll grid work, but 38 commendations are text-only rows with no medal/emblem art, and the Trail scroll type is very small at 844. Tall Tale ledger is sealed behind Chapter 4.

| 844x390 | 390x844 |
|---|---|
| ![U-05 844x390](verify_shots/gamer-audit/844-U-05.png) | ![U-05 390x844](verify_shots/gamer-audit/390-U-05.png) |

**U-05b** — Tall Tale ledger (sealed state)

![U-05b 844x390](verify_shots/gamer-audit/844-U-05b.png)
![U-05b 390x844](verify_shots/gamer-audit/390-U-05b.png)

**U-05c** — Cartographer's Trails scroll catalogue

![U-05c 844x390](verify_shots/gamer-audit/844-U-05c.png)
![U-05c 390x844](verify_shots/gamer-audit/390-U-05c.png)

### U-06 — Field Journal / Story Log / Lore Reader  `PASS`

Journal log, story chapter card and the illustrated riddle scroll with Captain Brinebone all read cleanly.

| 844x390 | 390x844 |
|---|---|
| ![U-06 844x390](verify_shots/gamer-audit/844-U-06.png) | ![U-06 390x844](verify_shots/gamer-audit/390-U-06.png) |

**U-06b** — Story log

![U-06b 844x390](verify_shots/gamer-audit/844-U-06b.png)
![U-06b 390x844](verify_shots/gamer-audit/390-U-06b.png)

**U-06c** — illustrated riddle scroll

![U-06c 844x390](verify_shots/gamer-audit/844-U-06c.png)
![U-06c 390x844](verify_shots/gamer-audit/390-U-06c.png)

### U-07 — Account / Settings / Founder Reset Modal  `POLISH`

Founder reset modal itself is clean and legible in both views (U-07b). The main Account & Settings modal could not be captured: Account.open() crashed the headless Chromium renderer in this VM.

> **Note:** U-07 PLACEHOLDER: Account & Settings DOM modal crashed the headless Chromium renderer in this VM; unreachable -> needs live/device test. Nothing shown here is faked.

| 844x390 | 390x844 |
|---|---|
| ![U-07 844x390](verify_shots/gamer-audit/844-U-07.png) | ![U-07 390x844](verify_shots/gamer-audit/390-U-07.png) |

**U-07b** — Founder reset modal (step 1 of 2)

![U-07b 844x390](verify_shots/gamer-audit/844-U-07b.png)
![U-07b 390x844](verify_shots/gamer-audit/390-U-07b.png)

### D-01 — Ocean Waves, Surf Foam & Piling Waterline Rings  `PASS`

Crisp two-tone oval waterline rings on dock piles and rail posts, layered plank dither; M-06 adds foam collars and glints.

**D-01a** — Dock piling waterline rings (from 844-S-03d, 3x) (source `844-S-03d.png`)

![D-01a](verify_shots/gamer-audit/crops/D-01a.png)

**D-01b** — Dock rail posts, rings and shanty waterline (from 844-M-06, 2x) (source `844-M-06.png`)

![D-01b](verify_shots/gamer-audit/crops/D-01b.png)

### D-02 — Ship Bow Wake, Slipstream Chevrons & Wind Ribbon  `PASS`

Wake foam, spray ticks and the dotted wind/current ribbon are visible and readable; canopy and barrels carry little face icons (barrels).

**D-02a** — Sloop wake and crow's-nest kegs tag (from 844-S-05, 2x) (source `844-S-05.png`)

![D-02a](verify_shots/gamer-audit/crops/D-02a.png)

**D-02b** — Dotted wind/current ribbon beside hull (from 390-S-05 DPR2, 2x) (source `390-S-05.png`)

![D-02b](verify_shots/gamer-audit/crops/D-02b.png)

### D-03 — Circling Seabirds, Sea Life & Ambient Sky  `PASS`

Moon with clouds, star specks and gulls over night water (M-06) and birds in the watch-view sky (S-05); debris floats with reflection ticks.

**D-03a** — Pixel moon, clouds, gulls and stars (from 844-M-06, 2x) (source `844-M-06.png`)

![D-03a](verify_shots/gamer-audit/crops/D-03a.png)

**D-03b** — Gulls, floating crates and sea rock (from 844-S-05, 2x) (source `844-S-05.png`)

![D-03b](verify_shots/gamer-audit/crops/D-03b.png)

### D-04 — Weather & Atmosphere (rain, lightning, fog, ash/embers, snow)  `REWORK`

Rain streaks read on the dark sea; embers/ash are 1-2px flecks that are easy to miss; snow flakes are barely visible and the frost vignette shows a hard vertical dithered seam in the live frame; squall is flat bands.

**D-04a** — Rain + mist (Wilds, live sea; from 844-D04-rain, 2x) (source `844-D04-rain.png`)

![D-04a](verify_shots/gamer-audit/crops/D-04a.png)

**D-04b** — Ash + embers (Devil's Roar, live sea; from 844-D04-roar, 2x) (source `844-D04-roar.png`)

![D-04b](verify_shots/gamer-audit/crops/D-04b.png)

**D-04c** — Snow + ice floes (Frozen Frontier, live sea; from 844-D04-frost, 2x) (source `844-D04-frost.png`)

![D-04c](verify_shots/gamer-audit/crops/D-04c.png)

**D-04d** — Squall sky/sea bands and helm gauge (from 844-M-09, 2x) (source `844-M-09.png`)

![D-04d](verify_shots/gamer-audit/crops/D-04d.png)

*Live frame `844-D04-rain.png`: Live open sea, Wilds atmosphere [0.11,0.08,0.74]*

![844-D04-rain](verify_shots/gamer-audit/844-D04-rain.png)

*Live frame `844-D04-roar.png`: Live open sea, Devil's Roar atmosphere*

![844-D04-roar](verify_shots/gamer-audit/844-D04-roar.png)

*Live frame `844-D04-frost.png`: Live open sea, Frozen Frontier atmosphere [0.84 frost]*

![844-D04-frost](verify_shots/gamer-audit/844-D04-frost.png)

### D-05 — Island Edge Alpha/Transparency & Coastline Transition  `PASS`

No white/cyan fringe on the diorama or cutscene coasts: sand meets dithered shallows with teal foam bands and clean alpha silhouette.

**D-05a** — Diorama coastline, shallows and pin row (from 844-S-07b, 2x) (source `844-S-07b.png`)

![D-05a](verify_shots/gamer-audit/crops/D-05a.png)

**D-05b** — Cutscene coast foam and boulders (from 844-S-03, 2x) (source `844-S-03.png`)

![D-05b](verify_shots/gamer-audit/crops/D-05b.png)

### D-06 — Grounded Contact Shadows & Foreground Y-Sort Occlusion  `POLISH`

Tavern patrons, tables, bar and fireplace are y-sorted correctly and palm fronds overlap paths in the diorama; contact shadows are subtle to absent under characters, so a few props read as floating on the plank floor.

**D-06a** — Tavern floor, table, bar and patrons y-sort (from 844-S-08b, 2x) (source `844-S-08b.png`)

![D-06a](verify_shots/gamer-audit/crops/D-06a.png)

**D-06b** — Palm fronds over path, bridge and skull pin (from 844-S-07b, 2x) (source `844-S-07b.png`)

![D-06b](verify_shots/gamer-audit/crops/D-06b.png)

### D-07 — Ship Figurehead, Multi-Mast Rigging, Crow's Nest Kegs & Stern Line/Bobber  `PASS`

Crow's-nest kegs with 2 KEGS tag, rigging lines, stern lanterns, bow figurehead, cannons, pet and crew all read; bobber and rod line are visible in the night fishing scene. Art is sloop-only here (single mast), so multi-mast rigging was not captured.

**D-07a** — Sloop close-up: kegs, rigging, figurehead, crew (from 390-S-05 DPR2, 2x) (source `390-S-05.png`)

![D-07a](verify_shots/gamer-audit/crops/D-07a.png)

**D-07b** — Rod line, bobber and piling foam (from 844-M-06, 2x) (source `844-M-06.png`)

![D-07b](verify_shots/gamer-audit/crops/D-07b.png)

### D-08 — Lantern Glow, Torch Flicker & Night/Dusk Dithered Lighting Pools  `PASS`

Hard-edged dithered amber halos on dungeon and organ-room torches and warm fireplace spill in the tavern are the best micro-detail in the build. Sail night tint was not confirmed in headless clock tests.

**D-08a** — Tavern fireplace flame and warm spill (from 844-S-08b, 3x) (source `844-S-08b.png`)

![D-08a](verify_shots/gamer-audit/crops/D-08a.png)

**D-08b** — Dungeon torch dithered light circle (from 844-M-11, 2x) (source `844-M-11.png`)

![D-08b](verify_shots/gamer-audit/crops/D-08b.png)

**D-08c** — Pipe-organ room torch halo and vines (from 844-M-04, 4x) (source `844-M-04.png`)

![D-08c](verify_shots/gamer-audit/crops/D-08c.png)

### D-09 — Combat & Minigame Micro-FX  `PASS`

Breach splash and floating gold damage/crit text, duel telegraph circle, powder keg and hit spark, and kraken tentacle splash rings all read well.

**D-09a** — Megalodon breach splash + crit text (from 844-B-02c, 3x) (source `844-B-02c.png`)

![D-09a](verify_shots/gamer-audit/crops/D-09a.png)

**D-09b** — Duel telegraph ring, keg and boss (from 844-M-05b, 3x) (source `844-M-05b.png`)

![D-09b](verify_shots/gamer-audit/crops/D-09b.png)

**D-09c** — Kraken tentacle splashes and ink water (from 844-B-03, 3x) (source `844-B-03.png`)

![D-09c](verify_shots/gamer-audit/crops/D-09c.png)

### D-10 — Tiny UI & Icon Craft (pins, icons, borders, reticles)  `POLISH`

48x48 pins, skull/wheel/anchor emblems and the weapon-row silhouettes are crisp and readable at 2x. Pins cover a lot of the small portrait island, shop preview titles clip, and row type is dense at native 1x.

**D-10a** — 48x48 map pins on diorama (from 844-S-07b, 2x) (source `844-S-07b.png`)

![D-10a](verify_shots/gamer-audit/crops/D-10a.png)

**D-10b** — Market tabs, weapon icons, prices (from 844-U-03e, 2x) (source `844-U-03e.png`)

![D-10b](verify_shots/gamer-audit/crops/D-10b.png)

**D-10c** — HUD coin/rank chips (from 844-S-04, 2x) (source `844-S-04.png`)

![D-10c](verify_shots/gamer-audit/crops/D-10c.png)

---

## 3. Graphics, Micro-Details & Art Direction Deep-Dive

**Strongest work:** the watch-view sloop (`S-05`), Golden Sands diorama (`S-07`/`S-07b`) and zoomed variants (`S-07c`/`S-07d`), the Grand Summit tavern room interior (`S-08b`), the weapon shop cabinet (`U-03e`), the night fishing sea (`M-06`), the mounted-harpoon flotsam scene (`M-08`), the dungeon cave (`M-11`) and all three elemental arenas (`B-05*`). Dock piling rings, dithered torch halos and fireplace spill are the stand-out micro-details (`D-01`, `D-08`).

### G-01 — World-event horizon cloud is completely hidden in 844x390 landscape watch view  `[SCREENSHOT-CHECKED]`

S-06, S-06b and S-06c landscape frames are identical: the skull/fleet/ember cloud never appears. Portrait draws it on the skyline (small, near the left edge).

**Code:** js/screens.js:1611-1612 (drawDeckLandscape calls Extras.drawHorizon at horizon 104, dy 30) then js/screens.js:1620-1631 (two 230x64 HUD plaques at y=8 and the status strip at y=78 cover the sky band); portrait path js/screens.js:1506-1511 uses horizon 300 so the cloud stays visible. Fix: move landscape horizon/dy to the uncovered sky strip or draw the cloud after the plaques at a higher anchor.

### G-02 — Open-sea sailing view reads flat and empty in both views  `[SCREENSHOT-CHECKED]`

S-04 landscape: solid blue field with sparse 2px dashes and a tiny sloop; portrait: ~55% of the screen is plain water. Region weather (rain/ash/snow) is the only variation and is understated.

**Code:** js/ui.js:397 (sparse wave flecks on open water) and js/game.js:1286-1305 (weather particles: 1-2px ash/ember, 4px rain streaks, low spawn rates).

### G-03 — Open-sea island label truncates in 844 landscape  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

S-04 shows "GOLDEN SANDS OU.." on the island plate; 390 portrait shows the full name.

**Code:** js/expedition.js:1209 (clipText(is.name, 26)) and js/expedition.js:1216-1218 (landscape phone: full = Viewport.clipText(label, 16) + suffix). Fix: fitText or two-line plate for landscape.

### G-04 — Shoal warning, ETA and course text overlap the sloop  `[SCREENSHOT-CHECKED]`

S-04 landscape: "SHOAL AHEAD - STEER OFF OR FURL SAILS" and "ETA 20M 25S" are drawn through the ship sprite and read poorly over blue water.

**Code:** js/ui.js:1198-1221 (drawMobileStatus) and js/ui.js:1232-1275 (drawMobileCourse fixed right-x/left-x text on HUD panels); the shoal callout is drawn in the open-sea overlay above the ship instead of in a reserved banner.

### G-05 — Portrait outpost diorama opens too small and pin-cluttered  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

S-07 portrait: island occupies ~44% of screen width with empty sea top and bottom; nine 48px pins cover most of the land; header truncates "GOLDEN SANDS OUT.".

**Code:** js/island-diorama.js:2063-2070 (maxZoom fits native painting pixels; default D.zoom = 1 at js/island-diorama.js:645,682, so overview = fit-to-width) and js/island-diorama.js:2740-2757 (drawPins at 0.8-1.0 x 48px); title clip js/island-diorama.js:2782.

### G-06 — Restoration screen shows no hideout exterior at all  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

S-08 both views: STAGES/STALLS/DECOR list only, large blank middle in portrait, stage 4 desc clipped to "TAVERN..". The painted elevation exists in code but only in the legacy 480x320 path.

**Code:** js/restoration.js:501-527 (drawElevation), js/restoration.js:554 (called only from drawScreen and only at 200x128), js/restoration.js:587-639 (drawScreenMobile = list only), and js/game.js:1538 routes state restore to Restoration.drawScreen which picks drawScreenMobile on mobile (js/restoration.js:640). Fix: include drawElevation at the top of drawScreenMobile and widen/replace the blank area, or use the painted hideout exterior backdrop from js/hideout.js:660.

### G-07 — Weather VFX are under-threshold and frost frame shows a hard vertical band  `[SCREENSHOT-CHECKED]`

D-04: rain reads; ash/ember are 1px specks; snowflakes barely read; the live frost frame shows two vertical dithered white columns (vignette seam) at the edge.

**Code:** js/game.js:1298-1304 (ash size 1-2px, ember 1px, rates 26/12 per second scaled by weight), js/frost.js:203-206 (snow rate 38*w*dt) and js/frost.js:240-247 (baked vignette drawn when w/blizz/chill crosses thresholds, blizzard wind streaks are 1px lines).

### G-08 — Captain Duel / naval / boss screens waste the portrait screen  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

M-05, B-01 to B-05 portrait: 480x320 art pinned at top, tiny HUD labels, huge empty lower area and oversized touch plates.

**Code:** js/minigame-shell.js:9 (W=480,H=320 buffer) and js/minigame-shell.js:2508-2535 (drawDuelMobile draws scene at 480x320 and footer/buttons below); js/boss-arena.js:16, 765-771 (AR floor inside 480x320, mobile frame pins ox/oy=0 top-left); js/battle.js:1527-1545 and js/battle.js:1933-1952 (portrait docks 480x320 action band above the pad strip).

### G-09 — Tavern landscape text collisions and 1x footer labels  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

U-02 844: "8000 G" overlaps the wrapped two-line tier name; footer plates (CLOSE/ARMORY/COMMEND/PETS/ACCOUNT/RESET) shrink to scale-1 pixel type and RESET touches the right edge.

**Code:** js/screens.js:433-438 (price drawn at x=lw right-aligned on y+6, name wrapped at y+23/y+38) and js/screens.js:454-466 (six footer plates in rw=vw-300 force fsc=1 when text+4 > fbW).

### G-10 — Kraken warning card and hull-pip overlap  `[SCREENSHOT-CHECKED]`

B-03 844: "1 HULL PIP" is printed across the curl card and ship; the ammo box text is cramped.

**Code:** js/battle.js portrait/landscape command hint and warning box (js/battle.js:1527-1545 bar layout; warning box text drawn inside the action band), visible in 844-B-03 at native size.

### G-11 — Shop preview clips names at 12 characters  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

U-03c shows "MASTER SHOV." as the preview title; landscape shop panel is only 156px wide.

**Code:** js/screens.js:250-256 (panel 156x158; Viewport.clipText(cur.name, 12); desc wrapped at 12 chars x4 lines).

### G-12 — Minimal grounded contact shadows in side-view rooms  `[SCREENSHOT-CHECKED]`

D-06: patrons/table/bar read as sitting on the floor but have little or no dark contact ellipse, so some props feel lightly anchored; diorama palm fronds and bridge y-sort correctly.

**Code:** js/restoration.js room draw (characters drawn without ground contact shadow pass; js/restoration.js:1291+ drawRoomNew / 1388 drawRoom); screenshot-checked in 844-S-08b.

### G-13 — Hub BAG row shows clipped header text and sparse layout  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

U-04d: a line of text is clipped under the header; U-04c/U-04d are mostly empty grid in portrait.

**Code:** js/extras.js hub tab renderer (js/extras.js:456-460 openHub, hub drawing js/extras.js:775-908); screenshot-checked.

---

## 4. Controls, Feel & Level Pacing Audit

### C-01 — Portrait combat cheat-sheet lists keyboard controls  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

M-05 portrait and B-05 portrait display "MOVE STICK / WASD", "FIRE J / Z", "SLASH K / X", "ROLL SPACE / SHIFT" above touch buttons.

**Code:** js/boss-arena.js:2486-2497 (controls card text strings) and js/minigame-shell.js:390 (arenaOn hint string "MOVE WASD. FIRE J. SLASH / COUNTER K. ROLL SPACE."). Fix: branch on Viewport.mobile and show tap/plate labels only.

### C-02 — Portrait duel/boss layout shrinks the playfield below a thumb-friendly size  `[SCREENSHOT-CHECKED]`

M-05 portrait: arena is ~420px wide x 380px tall in a 780x1688 DPR2 frame (~23% height), below a 240px tip parchment and huge buttons.

**Code:** js/boss-arena.js:765-771 (mobile frame uses 480x320 at oy=0), js/minigame-shell.js:2508-2535 and js/minigame-shell.js:3055 (legacy 480x320 cabinet path).

### C-03 — Mobile-native touch targets pass the 44px bar; legacy plates shrink type instead  `[SCREENSHOT-CHECKED / VERIFIED IN CODE/GATE]`

Deck watch, shops, tavern portrait, restoration, live events and dungeon use 56-70px plates. Tavern landscape footer and portrait map pins are the exceptions; pins are 48px but sit 10-20px apart.

**Code:** js/screens.js:412-420 (mobile tavern portrait footer 4 plates), js/screens.js:454-466 (landscape 1x fallback), js/island-diorama.js:2080-2084 (pin scale 0.8-1.0 => 38-48px), js/ui.js:1929-1937 (chart 44 CSS px tap rule).

### C-04 — Route-event feedback and result ribbons are consistent, except M-09/M-10 thinness  `[SCREENSHOT-CHECKED]`

M-01..M-08, M-11 show clear prompts, timeouts, flashes and result ribbons; M-09 squall uses a tiny needle gauge and flat bands; M-10 shares the banded backdrop.

**Code:** js/extras.js:1186-1255 (LIVE.draw: shared bands backdrop, HUD strip, ribbon; squall uses js/extras.js:1150-1160 gust model) and js/extras.js:1260+ (drawSquall).

### C-05 — Result ribbons and modals can obscure the scene but have clear dismiss  `[SCREENSHOT-CHECKED]`

Ribbons for dig/vault/lock/duel/fishing/galley/flotsam/wreckage all read with the reward paid to crew and one clear dismiss button.

**Code:** js/extras.js:1220-1235 (Horizon.ribbon result spec with BACK ON DECK), js/extras.js:1236-1245 (intro START ribbon).

### C-06 — Input latency, thumb reach and safe-area behavior not measured  `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`

This audit used headless Chromium at 844x390 DPR1 and 390x844 DPR2 with synthetic taps and forced state; real touch feel, wake-ups, device safe areas and audio are untested.

**Code:** Capture harness: verify_shots/gamer-audit/_lib.mjs and _run.mjs.

---

## 5. Progression, Economy & Loop Retention Audit

### P-01 — 60/40 split and tier costs are explicit, but the tavern gate is far  `[VERIFIED IN CODE/GATE / SCREENSHOT-CHECKED]`

Personal 60% / hoard 40% is fixed in code; K-11 needs 8,000 + 18,000 + 35,000 = 61,000 G of hoard to open the Grand Summit Tavern (plus 13,200 G of kit), i.e. 152,500 G of payouts at 40% if every payout goes to the hoard. 390-S-08 confirms the stage list with 8K G / LOCKED rows.

**Code:** js/crew.js:15-16 (PERSONAL_SHARE 0.60, HOARD_SHARE 0.40), js/crew.js:22-33 (TIERS and KIT costs), js/screens.js:425-437 and js/restoration.js:596-612 (stage display).

### P-02 — Progression content is broad: 5 ranks + Legend, 6 bosses, 38 commendations, 221 market items, trails and tall tales  `[VERIFIED IN CODE/GATE / SCREENSHOT-CHECKED]`

Ranks gate shops and refits (Swab 0, Deckhand 120, Bosun 320, Master Mariner 700, Pirate Lord 1400, Legend flag). Commendations screen shows /38, Tall Tale ledger sealed until Chapter 4, Trail scroll catalogue is present.

**Code:** js/ui.js:8-20 (RANKS, GATE_NAMES, Legend perk), js/commend.js (377 lines, text-row rendering), js/story.js:2136 (window.Story / tall tales), js/trails.js:127-162 and 557 (trail start/advance/scrolls), js/screens.js:422 (1-5 OF 221 in market header).

### P-03 — Commendations lack visual reward iconography  `[SCREENSHOT-CHECKED]`

U-05: 38 rows are name + progress bar only; no medal or emblem sprites to chase, in contrast with the rich chest/weapon pixel art elsewhere.

**Code:** js/commend.js (377 lines; no sprite atlas reference, row list rendering) - screenshot-checked in 844-U-05 / 390-U-05.

### P-04 — Tall Tales are sealed behind a long chapter gate, reducing early-loop payoff  `[SCREENSHOT-CHECKED]`

U-05b: ledger is empty and says finish Chapter 4 at K-11 before it opens; combined with P-01 this leaves the first hours without a visible tale collection target.

**Code:** js/story.js (ledger gate in talltales), js/extras.js:456-460 openHub; screenshot text in 844-U-05b.

### P-05 — Hoard economy is the main retention lever, not rank XP  `[VERIFIED IN CODE/GATE]`

Voyage turn-in, trails, secrets, fish, tales and flag retirement feed Crew.payout(); materials for K-11 come from hoard only, so the 40% share doubles every cost in effective play time.

**Code:** js/crew.js:300-333 (emissary multiplier and payout comment: one 60/40 payout for every non-voyage turn-in), js/crew.js:1116-1140 (K-11 restoration spend path), js/crew.js:22-27 (tier costs).

### P-06 — Need live confirmation of payout math in session and save persistence  `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`

All economy conclusions above are from code and screens, not from a played session with server calls (network was blocked in the harness).

**Code:** Capture harness aborts non-local requests (verify_shots/gamer-audit/_lib.mjs route).

---

## 6. Directed Revision Brief (Handoff to Gemini + Claude / Freebuff)

### Graphics / Art & Micro-Details

| ID | Screen/Detail | Files & functions | Before -> After | Fixer | Priority |
|---|---|---|---|---|---|
| G-01 | S-06 | `js/screens.js drawDeckLandscape 1592-1668 (cloud 1611-1612; plaques 1620-1631)` | Cloud hidden behind HUD plaques in 844 landscape -> cloud drawn in the uncovered sky band / after plaques, full width, with title tag visible | Freebuff | **P0** |
| G-03 | S-04 | `js/expedition.js 1209-1218` | Island plate clips to "GOLDEN SANDS OU.." -> fitText or 2-line plate, no partial word | Freebuff | **P1** |
| G-04 | S-04 | `js/ui.js 1198-1275 (drawMobileStatus / drawMobileCourse + shoal overlay)` | Shoal/ETA text drawn through ship -> move shoal callout to a reserved top banner and drop ETA under the course card, never over the hull | Freebuff | **P1** |
| G-02 | S-04 | `js/ui.js 397; js/game.js 1286-1305` | Open sea flat blue + 1px weather -> add sea-current bands, foam crests and stronger rain/ember/snow sizes and rates | Claude | **P1** |
| G-05 | S-07 | `js/island-diorama.js 645, 682, 2063-2070, 2740-2757, 2782` | Portrait diorama fits whole island at 44% width with 9 full pins -> raise default portrait zoom (~1.35x), scale pins to 0.65 on overview, collapse duplicate pins, fix title clip | Freebuff | **P1** |
| G-06 | S-08 | `js/restoration.js 501-527, 554, 587-639; js/game.js 1538` | Restoration mobile screen shows no hideout exterior and clips stage 4 desc -> add elevation art (or painted hideout backdrop) above the list and allow two-line desc | Freebuff | **P1** |
| G-07 | D-04 | `js/game.js 1298-1304; js/frost.js 203-206, 240-247` | Weather nearly invisible; frost vignette seam -> larger 2-3px flakes/embers, higher rates, smooth or full-frame vignette without vertical columns | Claude | **P2** |
| G-08 | M-05, B-01..B-05 | `js/minigame-shell.js 9, 390, 2508-2535, 3055; js/boss-arena.js 16, 765-771; js/battle.js 1527-1545, 1933-1952` | Portrait 480x320 art at top with dead space and keyboard hints -> scale scene to fill upper 60-65%, put touch controls in lower band, show mobile-only control text | Freebuff | **P0** |
| G-09 | U-02 | `js/screens.js 433-438, 454-466` | Price overlaps tier name and footer falls to 1x -> reserve right 80px for price (x=lw-8) and split footer into 2 rows of 3 at scale 2 | Freebuff | **P0** |
| G-10 | B-03 | `js/battle.js command/warning layout (1527-1545)` | "1 HULL PIP" overlaps curl card -> give hull pip its own slot in the top HUD, shorten warning text | Freebuff | **P1** |
| G-11 | U-03 | `js/screens.js 250-256` | Preview title clips at 12 chars ("MASTER SHOV.") -> use fitText to 18 chars or 2-line title; rename tabs to match brief (Tailor/Outfitter/Weaponsmith) or document current labels | Freebuff | **P2** |
| G-12 | D-06 | `js/restoration.js drawRoomNew 1291+ / 1388` | Thin contact shadows -> add 1-2px dark ellipse under characters and furniture | Claude | **P2** |
| G-13 | U-04d | `js/extras.js hub renderer 775-908` | BAG header row clipped -> reserve header height and drop the clipped subline | Freebuff | **P2** |

### Controls / Levels

| ID | Screen/Detail | Files & functions | Before -> After | Fixer | Priority |
|---|---|---|---|---|---|
| C-01 | M-05, B-05 | `js/boss-arena.js 2486-2497; js/minigame-shell.js 390` | Keyboard WASD/SPACE hint on touch -> mobile-only label set (MOVE PAD, SLASH, FIRE, ROLL buttons) | Freebuff | **P1** |
| C-02 | M-05, B-01..B-05 | `js/boss-arena.js 765-771; js/minigame-shell.js 2508-2535; js/battle.js 1527-1545` | Portrait playfield too small / dead space -> adopt full-height portrait framing like M-06/M-07 (scene top 60%, command bar docked) | Freebuff | **P0** |
| C-03 | U-02, S-07 | `js/screens.js 454-466; js/island-diorama.js 2080-2084` | Footer 1x type and dense 38px pins -> >=44px targets with 2x labels; pin hit rects >=44 CSS px and min 8px gap | Freebuff | **P1** |
| C-04 | M-09, M-10 | `js/extras.js 1140-1160, 1186-1260 (drawSquall 1260+)` | Squall and wreckage read as flat bands -> add ship bow, wave height, rain sheet, lightning flash and helm wheel art for squall; richer wreck skyline for wreckage | Claude | **P1** |
| C-05 | U-03d..g | `js/town.js 632-636; js/screens.js mobileCabinet 471+` | Town storefront preview sits in small top cabinet with blank portrait lower half -> route storefronts through drawShopMobile with store theme | Freebuff | **P2** |
| C-06 | S-03c, U-07 | `js/shipname.js 376; js/account.js 373-382` | DOM modals need live/device verification (VM had 0 fonts and crashed on Account.open) -> test on device; ensure modal has font fallback and focus trap | Freebuff | **P1** |

### Progression / Systems

| ID | Screen/Detail | Files & functions | Before -> After | Fixer | Priority |
|---|---|---|---|---|---|
| P-01 | S-08, U-02 | `js/crew.js 15-16, 22-33; js/restoration.js 596-612` | Tavern gate at 61,000 G hoard (152,500 G payouts at 40%) -> rebalance tier costs or raise hoard share, or surface progress bar "X of 61,000 G" on K-11 row | Claude | **P1** |
| P-03 | U-05 | `js/commend.js (377 lines)` | Text-only 38 commendations -> add 16x16 medal/emblem sprites and tiered reward preview | Claude | **P2** |
| P-04 | U-05b | `js/story.js talltales ledger; js/extras.js 456-460` | Tall Tales invisible until Chapter 4 -> show locked chapter cards + first-fragment progress before unlock | Freebuff | **P2** |
| P-05 | U-04c | `js/crew.js 300-333, 1116-1140` | Hoard is the only K-11 currency -> add visible hoard contribution on payout ribbons ("+X personal / +Y hoard") | Freebuff | **P2** |
| P-06 | U-07b | `js/crew.js 1302-1320 (reset path)` | Founder reset modal works headless; live wipe flow needs device test -> verify two-step confirmation and post-reset state | Freebuff | **P2** |

---

## 7. Sword/Gun Parity & Tandem Matrix (post-audit follow-up)

Follow-up directive: swords and firearms are co-primary equals; tandem sword+gun play is rewarded over pure ranged spam or melee camping. Evidence: `verify_shots/sword-gun-tandem/` captures + `capture.json`, plus `node --check`, `npm run audit`, `node tools/gate.mjs`, `node tools/verify-dungeon.mjs` at 844x390 and 390x844.

| System | Before | After (measured) | Evidence |
|---|---|---|---|
| **Encounter bias (equal viability)** | One fixed slash per swing (42 px reach, 2/3 dmg, 0.30 s cooldown); melee contact always hurt; orbs were sliced only inside the swing cone; guns owned range, barrels, stagger and DPS. | Co-primary: three blade classes with distinct reach/arc/speed/parry profiles; timed parry window deflects orb fans and lunging/winding foes; cleaver cleave arcs and x1.5 guard-break vs armoured gilded/captain/heavy grunts; guns keep range, barrel pops, pierce lines, stagger and execute shots. No dead-weapon trap: fort raid is a blade lane with no gun gate and now grants blade finds; naval battle is cannon-only by design with no melee check; duels keep parry -> riposte stagger; boss arena accepts kegs, parry counters and gun DPS alike. | js/dungeon.js swordSpec/doParry/swordHitEnemy/trySlash; js/fortraid.js win(); audit of js/minigame-shell.js, js/story.js, js/battle.js |
| **Blade catalog (mirror of GunVariants)** | No blade catalog: one base sword with fixed stats and no families, mods, ledger or shop stock. | 45 variants = 3 bases (Cutlass, Saber, Boarding Cleaver) x 15 (3 shop + 12 finds); 7 families: 3 baseline + 2 each cleave/arc, lunge/pierce, parry/shock, prime/detonate, knockback/keg, streak/finisher; 45/45 unique specs, 36/36 unique find behaviors and mechanics; blade mods use 4 fields only (zero gun mod slots); 7 family stamps on 18x10 pixel blade icons with 1 px #14100d outline. | js/swordvariants.js (SWORD_VARIANTS / SwordVariants); verify-dungeon 6e catalog checks |
| **Find sources + save ledger** | No blade finds; ownedGunVariants only. | Blade finds wired to all five sources: chests (35% on payoff chest), shrines (floor drop), vaults (guaranteed paired vault blade), fort raid wins, commendation claims. Ledger ownedSwordVariants (+ swordFindSeq) in the Extras save; defaults fall back to the base cutlass for unknown/legacy ids. | js/dungeon.js findSwordDrop/finishClaim/doInteract/roomCleared; js/fortraid.js; js/commend.js; js/extras.js |
| **Weaponsmith (Outposts)** | GUNS tab only (99 firearms). | GUNS | SWORDS tabs; SWORDS tab holds 48 blades = 3 free base classes + 45 variants (9 priced shop blades 420-1500 G + 36 finds); rows show family tag + mechanic, preview card reads BLADE ON THE RACK; find recall is blocked at outposts. | js/town.js SWORDS tab / swordItemRamp / drawPreview; verify-dungeon 6e Weaponsmith checks |
| **K-11 Hideout Armory recall** | Gun history rack only. | GUNS / SWORDS mode toggle; blade tab bar CUTLASS / SABER / CLEAVER; header OWNED n/45 BLADES; rows recall owned blades (EQUIPPED), sell shop blades (BUY) and reject unowned finds (FIND). Recall is hideout-only: blocked at outpost, at sea and on islands; touch boxes >= 44x44 CSS px with zero overlaps at both views. | js/town.js armoryDraw/arList/arEquip; js/swordvariants.js tryRecall/canRecall; verify-dungeon 6e armory checks |
| **Gungeon drop-swap** | Guns could be swapped on the floor; swords could not. | Blade pickups swap immediately, record the incoming blade in ownedSwordVariants and drop the displaced sword on that spot (source drop, unarmed until the player is >26 px away). Cross-class swaps keep the gun untouched; HUD and badge follow the saved blade. Captured swap: bosuns_riposte -> bosuns_riposte, dropped CUTLASS. | js/dungeon.js swordPickupAt/pickSwordPickup/dropSword/collectPickups/drawPickup; verify-dungeon 6e drop-swap checks |
| **Parry / riposte -> reload & ammo refund** | Old slash loop deleted enemy orbs inside the swing cone with no timing, reward or stagger. | Timed parry window (0.20 s Cutlass / 0.28 s Saber / 0.16 s Cleaver) deflects the whole orb fan and lunging/winding foes, dazes them and opens a riposte window (0.90 / 1.05 / 0.80 s) at x1.8 / x1.9 / x1.8 blade damage. One reward per swing: -0.12 s active gun reload, +1 shell refund up to the magazine cap, or refreshes a gun variant burst. Measured: trim 0 s, refund 1 shell(s), riposte window 0.9 s. | js/dungeon.js doParry/updateBullets/updateEnemies/trySlash; verify-dungeon 6e parry + riposte checks |
| **Prime & cleave detonation** | Burn/chill/soaked/tar/mark statuses only amplified gun hits. | The next blade hit on a primed foe detonates: burn -> THERMAL SHATTER x1.5, chill -> FROST SHATTER x1.4, soaked -> WASH BURST x1.45 + clears enemy orbs in radius, tar -> TAR FLARE x1.4 + re-ignite, mark -> x1.3+; 38 px splash at x0.45 to neighbours. Measured swHit on burn + mark primed foe: - -> x-; wash burst cleared the staged orbs: yes. | js/dungeon.js swordHitEnemy prime/detonate branch; verify-dungeon 6e prime & cleave checks |
| **Cleave -> quick-draw / tight-bore** | No link between melee finishers and the next shot. | A sword combo finisher (or lunge finisher) opens a 1.2 s QUICK-DRAW window: the next shot uses spread x0.55, damage x1.25 and knockback x1.3, then consumes the window. Measured: quickShots 1, shot cue QUICK-DRAW SHOT. | js/dungeon.js trySlash quickT / tryShoot quick-draw branch / fireGunVolley opts; verify-dungeon 6e quick-draw check |
| **Shared tandem meter (the weave)** | No shared momentum state. | 4-tier alternating-weapon flux: +1 each time the hit switches blade <-> gun, capped at 4, multiplier 1 + 0.15 x tier on blade combo finishers and on gun execute / charged / slug / crit finishers; HUD chip TND n/4. Resets on room clear, heavy damage and room transition (zero leaks). Measured build steps 1,2,3,4 -> tandem 4. | js/dungeon.js weaveTouch/tandemMult/weaveClearTandem/weaveClearHeavy/resetSwordState; verify-dungeon 6e tandem + hygiene checks |
| **HUD, touch targets & controls** | HUD 72 px tall, 4 rows; single HUD tap zone cycled guns only; HUD labels gun family/mechanic only. | HUD 74 px tall, 5 rows: hearts/gold, gun strip, gun footer, blade strip (variant icon + badge + family tag), cue row (parry/riposte/quick-draw/tandem/family summary) + TND n/4 chip. HUD strip split into two disjoint thumb targets: gun 96x82 buffer (844) and blade 103x82 buffer (844) at 844x390; gun 96x82 buffer (390) and blade 103x82 buffer (390) at 390x844 (>= 44 CSS px each, zero overlaps). Tap cycles the blade; R key also cycles. | js/dungeon.js renderHud/HUDTAP_GUN/HUDTAP_SWORD/hudSwordHit/onDown/onKeyDown; verify-dungeon geometry + 6e touch checks |

### Before / after captures (844x390 unless noted)

- `verify_shots/sword-gun-tandem/before-844-weaponsmith.png` — BEFORE - Weaponsmith cabinet: guns only, no blade tab
- `verify_shots/sword-gun-tandem/sh-844-01-sword-shop.png` — AFTER - Weaponsmith SWORDS tab: 48 blades, family tags, BLADE ON THE RACK preview
- `verify_shots/sword-gun-tandem/sh-844-02-sword-armory.png` — AFTER - K-11 Hideout Armory SWORDS mode: OWNED 5/45 BLADES, recall rack, EQUIP/BUY/FIND
- `verify_shots/sword-gun-tandem/before-844-dungeon-hud.png` — BEFORE - dungeon HUD: 4-row strip, gun only, no blade/tandem cues
- `verify_shots/sword-gun-tandem/sh-844-03-hud-blade.png` — AFTER - dungeon HUD: 5-row strip adds blade icon + CUTLASS + BASELINE + CUTLASS READY + TND 0/4
- `verify_shots/sword-gun-tandem/sh-844-04-drop-swap.png` — AFTER - blade drop-swap pickup resting on the floor with family + mechanic card
- `verify_shots/sword-gun-tandem/sh-844-05-parry.png` — AFTER - timed parry deflected the orb fan: PARRY! RIPOSTE cue, RIPOSTE window, TND chip
- `verify_shots/sword-gun-tandem/sh-844-06-parry-shot.png` — AFTER - parry -> snap shot weave: reload trimmed, shell refunded, scene cue PARRY! RIPOSTE
- `verify_shots/sword-gun-tandem/sh-844-07-prime-cleave-ready.png` — AFTER - primed foes (burn/chill/soak/tar/mark) staged before the cleave
- `verify_shots/sword-gun-tandem/sh-844-08-prime-cleave-detonation.png` — AFTER - prime -> cleave detonation ring on a primed foe (HUD cue + TND 1/4)
- `verify_shots/sword-gun-tandem/sh-844-09-hud-tandem-quickdraw.png` — AFTER - TND 4/4 with QUICK-DRAW SHOT cue and blast ring
- `verify_shots/sword-gun-tandem/sh-390-01-sword-shop.png` — AFTER 390x844 - Weaponsmith SWORDS tab cabinet page
- `verify_shots/sword-gun-tandem/sh-390-02-sword-armory.png` — AFTER 390x844 - K-11 armory blade rack page (12 rows, mode toggle)
- `verify_shots/sword-gun-tandem/sh-390-03-hud-blade.png` — AFTER 390x844 - dungeon HUD blade strip + TND chip
- `verify_shots/sword-gun-tandem/sh-390-08-prime-cleave-detonation.png` — AFTER 390x844 - prime -> cleave detonation
- `verify_shots/sword-gun-tandem/sh-390-09-hud-tandem-quickdraw.png` — AFTER 390x844 - tandem 4/4 quick-draw shot

---

## Appendix A — Catalog ID map

| IDs | Coverage |
|---|---|
| S-01..S-08 | Title, generator, Golden Sands intro, open sea, deck watch, horizon clouds, outpost diorama, K-11 restoration + tavern room |
| M-01..M-11 | Digging, vault, lockpick, shanty-soothe, captain duel, rail fishing, galley skillet, harpoon flotsam, squall helm, wreckage sandbar, dungeon |
| B-01..B-06 | Skeleton sloop naval battle (+Marauder Skiff placeholder), megalodon, kraken, spectral grotto hoarder duel, elemental captains, fort raid |
| U-01..U-07 | Sea chart + preview, tavern ledger + footer, shops/storefronts, crew/hold/log/recap, commendations/tall tales/trails, journal/story/riddle, account placeholder + founder reset |
| D-01..D-10 | Waterlines, wake/wind ribbon, birds/sky, weather, coast alpha, contact shadows/y-sort, ship rigging/kegs/bobber, torch/lantern dither, combat FX, icon craft |

## Appendix B — Unreachable / not present items

- **B-01b Marauder Skiff** — no entry in `Crew.BOSSES` (`js/crew.js:43-48`); placeholder cell in catalog, no fabricated capture. `[VERIFIED IN CODE]`
- **U-07 Account & Settings modal** — headless renderer crash on `Account.open()` (`js/account.js:373-382`); placeholder cell; founder reset sub-shot `U-07b` captured. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`
- **S-03c sloop naming / DOM modals** — DOM text blank because the VM has no installed fonts; canvas art verified, DOM typography needs a live device look. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`
- **Multi-mast rigging / larger hulls** — captured ship screens are sloops (single mast) only; multi-mast art not captured. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`
- **M-06d catch result** — result state forced through the `Fishing.dbg().F` fields that `previewCatch()` sets (`js/fishing.js:301`), because headless frame rate is 4-5x slower than real time; rendering path is identical to `land()` (`js/fishing.js:356-374`).
- **S-08b tavern room** — opened via `Restoration.openRoom()` directly in the harness; stage-4 gating of the tavern in normal play not exercised.
