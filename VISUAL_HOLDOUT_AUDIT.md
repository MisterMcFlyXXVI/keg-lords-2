# Holdout Visual Audit — keg-lords-2

**Commit audited:** `752d7ea` (v175) on `origin/main` (`git pull --ff-only origin main`: already up to date, working tree clean)
**Mode:** Read-only. No code, art, `maps/_inbox/`, island rasters or ship rasters were touched.
**Method:** Line-by-line review of every `draw*` path reachable from `Game.draw` (`js/game.js:1227-1305`) and every `Extras`/minigame/arena/duel renderer, cross-checked against the existing UI screenshots in `verify_shots/` (`mobile-390x844-2x-tavern.png`, `mobile-390x844-2x-shop.png`, `gate-390-minigame.png`, `seadog-arena-hub.png`, `seadog-arena-fight.png`, `v163-fishing-fight.png`). No new screenshots were captured and the app was not run for this audit.
**Standard:** 480×320 32-bit GBA pixel art — `imageSmoothingEnabled=false`, 1px dark umber/navy outlines (`#14100c`/`#14100d`/`#1b110c`), 4-tone hue-shifted ramps with Bayer dither, grounded contact shadows, reference quality = `js/bosses.js`, `js/ship-raster.js`, `js/story.js` (`bakeHoarder` `L201-314`, `bakeGrotto` `L315-453`), `js/minigame-shell.js` (`paintDuelBackdrop` `L1323-1510`, `bakeFoe` `L912-1004`), `js/stages.js` (`L543-1210`).

> **Note on "The Salty Keg":** There is no tavern named The Salty Keg in the codebase. `THE SALTY KEG` is the default **ship name** (`js/shipname.js`, displayed in `Screens.drawDeckMobile` `js/screens.js:966`). The actual tavern screens are:
> - **The Glorious Sea Dog** ledger cabinet — `Screens.drawTavernMobile` `js/screens.js:251-361` / `drawTavernLegacy` `js/screens.js:538-634` (text ledger only, **no interior art at all**).
> - **The Grand Summit Tavern (K-11)** walkable room — `Restoration.drawRoom` `js/restoration.js:641-743` (the only tavern interior; full programmer block-art, see #1).

---

## Verdict in one paragraph

The world layer, islands, ships, bosses, battle, story duel, voyage stages and the duel minigame are at or near GBA reference quality. **Everything the player walks into when they leave the overworld is still programmer block-art or a text grid.** The five worst offenders — K-11 Grand Tavern room, Sea Dog Arena, Below-Deck Galley + cooking, Fishing scene, and Legend's spectral arenas — are 100% flat `fillRect` rectangles with no outlines, no ramps, no dither, no texture; they are the exact opposite of `js/bosses.js`. The cabinet layer (shop, tavern, tally, voyage, crew, commendations, reset) is flat dark-grid rows with no icons, no previews and visibly truncated labels. `imageSmoothingEnabled=false` is already set everywhere that matters (`js/game.js:1228`, `js/minigame-shell.js:20`, `js/seadog-arena.js` runs on the 480×320 buffer), so the gap is **art**, not scaling.

---

## Ranked hit-list

Grades: **F** = flat programmer block-art, no texture; **D** = mostly flat rects with 1-2 baked elements; **C** = baked subject on flat/flat-UI backdrop; **B** = near standard, chrome/UI pass only; **A** = reference, leave alone.

### P0 — Flat programmer block-art (draw full sprite/tile sets)

---

#### 1. K-11 Grand Tavern interior — Grade F
**Files:** `js/restoration.js`
- `drawRoom` **L641-743** (back wall stripes **L646-651**, banners/hearth **L654-687**, bar + barkeep **L689-712**, boarded alcove **L713-721**, floor **L723-731**, long table **L732-738**, war table **L739-745**)
- Frame-derived props: `lantern` **L51**, `barrel` **L52**, `skull` **L56-60**, `stall` **L123-184**, `goldPile` **L185-194**
- `drawElevation` (spire + tavern silhouette) **L467-535**
**What looks bad:**
- Back wall = 44 alternating 10px `fillRect` columns; floor = 15 alternating 10px `fillRect` rows. Literal striped wallpaper, zero grain, zero dither, zero outline.
- Hearth = grey rectangle + 5 stacked 1px lines + 5 nested fire rectangles. No stonework, no soot ramp, no flame frames, no contact shadow.
- Bar = 172×70 brown rectangle with 12 1px vertical lines; barkeep = 18×22 red rectangle, 12×12 skin rectangle, two 2×2 pixel eyes (`L701-712`). He is a block above a counter.
- Banners = 3×7 blocks of 3px stripes (`L708-711`); skulls = rect eyes on a rect skull (`L56-60`); gold piles/barrels are tiny procedural props drawn on top of flat stripes.
- Only the captain sprite (`Art.pirate`, `L764-768`), `PROP.rest_gold*` and `rest_kraken` are baked.
**Draw to reach standard:**
- **Tiles (16×16, 2-3 variants each):** back wall wainscot planks (4-tone oak ramp + 1px umber seams + nail/peg pixels), upper plaster/beam tile, floor plank tile in 3/4 perspective (grain dither, knots, worn path variant), threshold/rug tile.
- **Props:** bar counter sprite (~184×96, 3/4 view: oak panels, brass footrail, bottle shelf with ~8 individual bottle sprites, mugs, glass highlights, dithered underside shadow); hearth sprite (~128×112: stacked stone blocks with mortar outline, arch, soot ramp, animated 4-frame fire + ember sprite, floor glow dither); barkeep sprite (48×64 half-body, 3/4, apron/vest 4-tone ramp, face with eye whites, hands on bar, idle bob 2 frames); 2 banner sprites (20×26, cloth folds, crest embroidery, tattered bottom); boarded-alcove door sprite (~52×88, planks w/ nails, dark gap); long-table sprite (~64×40, bench, tankards, candle w/ light dither); war-table prop (chart/pins baked, not 1px rects); trophy case, skull/rib wall trophies, chandelier + light cones (dither).
- **`drawElevation` L467-535:** replace flat rect spire/tavern with stacked baked prop art (reuse `rest_*` prop pipeline at `L31-121`).
**Acceptance:** No raw `fillRect` larger than 4px in `drawRoom`; every prop via `reg()`/`PROP`; hearth has ≥4 animation frames.

---

#### 2. Sea Dog Arena (hub / fight / wave-clear / bust) — Grade F
**Files:** `js/seadog-arena.js` (whole file, drawn through `SEA.draw` **L361-372**)
- `backdrop` **L43-113**: flat plank wall stripes, 6 flat banners with rect skull crests (**L55-70**), 4 lantern rects, 2 rows of 17 block-head crowd rects (**L75-86**), flat sand stripes (**L90-101**), lane grooves, dithered corner triangles
- `drawBoss` **L122-150**: champion is a 48×38 coat rectangle + 26×25 head rectangle, block arms, 2 rect eyes
- `drawFight` **L151-204**: sword slash = three white rects (**L171**), lane markers, `!` warning flash rects, particles = 1-2px squares
- `heart` **L114-121**, `drawWaveClear` **L205-221** (flat coin icon), `drawBust` **L222-233**, `drawHub` **L234-260**
**Screenshot evidence:** `verify_shots/seadog-arena-fight.png`, `verify_shots/seadog-arena-hub.png` — the champion reads as a brown Tetris block; banners/crowd are flat shapes; sand is flat bands.
**What looks bad:** The file header even says "Flat pixel rects in brass, bone and steel; no gradients, no external art." Every scene element except the player sprite (`Art.pirate`, `L168-170`) is a rectangle. No outlines around limbs, no ramp shading on coats/skin, no dither, no contact shadow under the boss (one 52×5 translucent rect, `L125`).
**Draw to reach standard:**
- **Backdrop 480×320 baked layer(s):** timber ring wall (plank + beam tiles), 6 banner sprites (46×56, folds + sea-dog crest in 4 tones), 4 lantern sprites with dithered glow pools, crowd sprites (2-3 rows of 24×24 patron silhouettes with 4-tone rim-lit ramps and 4-6 idle bob frames, not identical blocks), ring ropes with knots, sand floor tile (dither + footprint variants + stains), corner posts with brass caps.
- **5 champion sprites** (~56×72, 5 palettes per `CHAMPS` `L9-15`): idle (2 frames), attack windup, stunned (2 frames + stars sprite), hurt flash silhouette, KO frame. 1px umber outline, 4-tone coat/skin ramps, dithered highlights. Optional 2× larger "GOLDEN SEA DOG" final boss.
- **VFX sprites:** slash arc 3 frames (reuse `stages.js:slashArt` style), impact star/burst, dust puff 3 frames, coin burst, bell sprite for wave start, floor contact shadow ellipse tile.
- **Crest + coin + heart** 9×9 sprites instead of rect glyphs; wave-clear parchment illustration (champion belt/coin stack).
**Acceptance:** Boss has outline + ≥4 tones per material + 3 poses; backdrop has zero untextured regions larger than a tile; no raw white 30×3 slash rect.

---

#### 3. Below-Deck Galley & 4-Stage Cooking — Grade F
**Files:** `js/fishing.js`
- `drawFood` **L572-580** (block ellipse food)
- `drawGalleyMobile` **L581-708** (portrait; takes the legacy layout and re-positions flat rects)
- `GALLEY.draw` **L709-828** (landscape cabin + all cooking UI)
- Fallback raw item icon: **L815** (`R(ctx, 108, 254, 20, 16, e.kind === 'fruit' ? '#e85d04' : '#8a3f1f')`)
**What looks bad:**
- Cabin walls = alternating 13px `fillRect` planks (`L727`), floor = 40px vertical `fillRect` strips (`L729-730`). Comment literally: "cabin walls and floor, flat wood tones".
- Porthole = 3 concentric `disc()` calls (flat gold ring, flat blue) with a 1px horizontal scanline loop (`L733-734`); no glass, no frame rivets, no sea animation beyond a 6px colour cycle.
- Stove = 126×66 grey rectangle with 1px rib lines + 3 nested orange rects as fire (`L757-758`); skillet = 62×6 grey bar with 40×4 handle (`L762-764`); oil bubbles/sparks are 1px dots.
- Map table, pet perch, lantern: all 4-8 rects each (`L736-752`, `L754`).
- Food: `drawFood` is an ellipse stack; the pan holds a blob, and the picker shows a 20×16 coloured box for every non-fish item (`L815`).
- Stage thermometer = 4 flat colour bars + 1px white ticks (`L783-791`); picker panel is text-only.
- `drawGalleyMobile` repeats the same flat rects in a tall phone layout.
**Draw to reach standard:**
- **Tiles:** ship-interior wall planks (16×16, 3 variants: wainscot, beam, porthole frame), floor planks in perspective (16×16 ×3 variants with dither grain), ceiling beams.
- **Sprites/props:** porthole sprite (~72×72 brass ring with rivets + glass highlight + 4-frame sea/cloud loop); hanging lantern swing sprite + dithered light cone; map-table sprite; pet-perch sprite (cushion, rope collar, wood grain); cast-iron range (~130×96, 4-tone iron ramp, hob rings, door, 4-frame firebox glow); skillet sprite (2 sizes + handle highlight); steam puff sprites (3-4 frames, 3 sizes); sizzle/oil-splash sprites.
- **Food sprites:** per cookable (fish species already have `drawFish` `L141-230`; add 16×16 icons for fruit/meat/provision kinds) × 4 stage frames (`RAW`/`SEAR`/`GOLD`/`BURN`) — 4-tone hue ramp with char dither on burn; plated meal sprite.
- **UI:** thermometer gauge sprite frame (brass/wood, segmented amber fill, tick labels baked or crisp), item picker frame w/ sprite icons, paper recipe card.
**Acceptance:** Galley cabin is a baked 480×320 interior; every cookable has a 16×16 sprite in the picker and pan; fire/stove has ≥4 animation frames; no `R(...)` placeholder food box.

---

#### 4. Fishing minigame scene — Grade D
**Files:** `js/fishing.js`
- `drawRail` **L432-437** (flat brown plank block pier)
- `FISH.draw` **L438-570** (scene draw; `ctx.imageSmoothingEnabled=false` at `L454`, pixel scene from `px.js` backdrop + flat rail and line)
- Screenshot evidence: `verify_shots/v163-fishing-fight.png` — flat brown rectangle pier, straight 1px rod, flat ocean bands.
**What looks bad:** The pier/rail is a solid brown block with 1px seams; the rod is a 1px line; the fishing line/bobber/fight telegraph are primitive geometry over a banded-sea background. No plank grain, no posts, no rope coils, no bucket, no lantern, no contact shadows.
**Draw to reach standard:**
- **Tiles/props:** pier deck tile set (planks with grain + dark seams, post tops, mooring bollard, rope coil sprite, bait bucket sprite); rail sprite with grain/highlight; sea backdrop tile set if the `px.js` scene is still flat bands (banded gradients + dither stipple, wave lip sprites).
- **Sprites:** rod + held-line sprite (idle/cast/reel frames), bobber, bite splash 3 frames, fight tension meter frame, hooked-fish silhouette sprites (per species), catch card fish sprites (reuse `drawFish`).
**Acceptance:** Pier reads as timber, not a brown rectangle; rod has thickness + outline; water has dithered wave lips.

---

#### 5. Legend spectral dig / arena / cargo run — Grade F
**Files:** `js/legend.js` (whole file, 278 lines)
- `backdrop` **L10-17** (4-tone flat bands + stalactite triangles)
- `spectralChest` **L18-24** (flat two-tone box)
- `drawHeart` **L189-195**
- `LEG.draw` **L196-277**: hub **L197-212**, dig grid **L213-221** (flat 6×? blocks, no tile art), spectral arena **L227-248** (hooded boss = flat rect stack **L231-236**, flat slash), cargo run **L249-263** (ghost-fire = flat rects **L252-255**), finale **L264-277**
- Player reuses `Art.pirate` (`L241`, `L258`)
**What looks bad:** Comment in `spectralChest` = "rect chest"; every stage backdrop is banded colour with flat props; the arena boss is a hood rectangle; the dig grid is a spreadsheet of flat squares; the ghost cargo-run obstacles are 4 nested rectangles of orange.
**Draw to reach standard:**
- **Baked backdrop per stage (480×320):** spectral crypt (dithered stone, cobweb tiles, ghost-light pools), spectral arena (pillars, dithered mist floor, torch sprites), cargo run (docked deck/wreck walkway).
- **Sprites:** hooded warden boss (~56×72, wispy hem frames, glowing eyes 2 frames, hit silhouette); spectral chest (3 frames: closed/shimmer/open); dig tile set (cobble/soil tile ×3, crack overlay, shovel sprite, relic shard 12×12 ×3, X-marker sprite); ghost-fire obstacle sprite 4 frames; helm/cargo crate sprites for run.
**Acceptance:** Same bar as `seadog-arena.js` fixes — all three stages share the new backdrop/sprite pipeline.

---

#### 6. Opening arc: Crow's Nest kegs, bottle/chest props, journal scroll — Grade D
**Files:** `js/arc.js`
- `bottle` **L201-210** (flat 12×7 bottle rects)
- `chest` **L212-228** (flat 24×22 chest rects + 3px-edge journal)
- `drawScroll` **L278-301** (parchment rects + roll line; text-only sheet)
- `deck` **L457-489**: crow's nest **L460-464** (21×6 basket rects), kegs **L466-473** (6×8 red rects with 1px iron lines), trailing fishing line **L475-487** (pixel dots + 4×4 bobber)
**What looks bad:** The crow's nest is the game's namesake and it is a 24×6 brown bar with a 6×8 red square per keg. The bottle/chest read as flat blocks. The scroll has no rolled ends, torn edges, stains or wax seal.
**Draw to reach standard:**
- Crow's nest basket sprite (~36×16: wood weave, rope lashings, iron bands), 3 keg sprites (12×14 each, stave ramp, iron hoops, fuse spark frames), fuse-smoke puff sprites, airborne/thrown keg sprite, explosion 4-frame sprite.
- Bottle-in-the-water sprite (~16×12 glass ramp + cork + sparkle frames), sea chest sprite (~32×28 with lid, lock, journal prop).
- Scroll frame: rolled-parchment ends (left/right sprites 16×64), torn edge overlay, ink divider, wax seal sprite.
**Acceptance:** No keg/basket drawn from a single `R()` fill; all above drawn from cached canvases like `fishing.js`/`stages.js`.

---

#### 7. Extras LIVE route events (Flotsam / Squall / Wreckage) — Grade D
**Files:** `js/extras.js`
- `drawFloat` **L648-702**
- `LIVE.draw` **L756-788**
- `drawFlotsam` **L791-808**: sloop bow rail = 128×52 brown rect with 16px seam lines, harpoon gun = 5 rects
- `drawSquall` **L809-826**: helm wheel = 5 concentric `disc()` + 8 rect spokes, compass = flat panel rects, rain = 1×5 rects
- `drawWreckage` **L827-…** (flat plank raft, barrel, crate, buoy, broken mast rects)
**What looks bad:** Three full-screen set-piece scenes built from flat rectangles and raw discs; screenshot-equivalent of programmer art. The scenes are conceptually good (bow rail + harpoon, storm helm, floating wreck) but visually one step above debug drawing.
**Draw to reach standard:**
- **Backdrops (480×320 baked or 2-3 parallax layers):** open-sea band with dithered swells; storm sky layer with cloud sprites + lightning frame; wreck lagoon water layer.
- **Sprites:** bow rail + harpoon gun turret (aim/recoil frames), floating cargo sprites (crate/barrel/plank 16-24px, bob 2 frames), helm wheel sprite (rotating frames or sprite-rotation at 16 angles), compass rose sprite, rain streak tile, wreck deck sprite (~200×90: lashed planks, broken mast, barrels, crate, buoy sprite with bell).
**Acceptance:** No `disc()`/`fillRect` scene blocks left; all elements cached pixel canvases.

---

#### 8. Emissary desk screen + Master Emissary Voting Tables — Grade D
**Files:** `js/emissary.js` (emblem **L245-280**, pennant **L281-310**, badge **L311-343**, `draw` **L344-431**), `js/emissarytable.js` (miniship **L73-90**, `drawGuild` **L107-130**, `drawReaper` **L131-175**, `drawMaster` **L176-206**, `draw` **L207-215**, K-11 room hook `roomDraw` used at `js/restoration.js:743`)
**What looks bad:** `emissary.js:draw` is a full-screen striped background with flat rect glyph emblems, pennants and badges; `emissarytable.js` tables are block-rect counters with block-rect emissaries standing behind them (shown on islands and inside the K-11 tavern room).
**Draw to reach standard:**
- Faction emblem pixel sprites ×3 (16×16 and 32×32, 4-tone per faction), pennant sprites (20×28, 2-frame flutter), badge/ribbon sprite, desk-room baked backdrop (480×320: harbour-office wall, ledgers, lantern, window with sea).
- Emissary half-body sprites ×3 guild masters (48×64, 3/4, 4-tone ramps, idle 2 frames) — or reuse `Portraits` raster busts; voting table sprite (~72×48 with dockets, inkwell, gavel, seal), `miniship` sprite.
**Acceptance:** Room 743 calls a sprite-based table; no raw striped background.

---

### P1 — Flat cabinets / overlays / HUD chrome (draw sprite kits + fix layout)

---

#### 9. Shop cabinet (mobile + legacy) — Grade D
**Files:** `js/screens.js`: `mBg` **L104-111** (flat dark grid bg), `drawShopMobile` **L139-249**, `drawShopLegacy` **L427-537**, shared `mobileCabinet` **L363-415**, dispatch **L416-420**
**Screenshot evidence:** `verify_shots/mobile-390x844-2x-shop.png` — text-only dark panels; no item icons, no previews.
**What looks bad:** Every shop row is text on a flat dark grid: no item icon, no equipped/ship preview panel, no keeper art, no price coin sprite (a flat `coin()` at `L92-94`), flat plates/buttons (`plate` `L47-74`, `button` `L75-87`). Category headers and truncated labels (e.g. "RESTORED SHIPWRIGHT.", "GALLEY HEARTH.").
**Draw to reach standard:**
- **Cabinet kit:** 480×320-capable mobile frame: timber/brass border tile (corners, edges, rivets), dark leather panel fill with 4-tone dither instead of grid lines, parchment header ribbon, selected-row highlight sprite, lock/tag/owned badges as 12×12 icons, coin sprite.
- **Item icons:** 24×24 (and 16×16 mini) sprite per shop line — shipwright tiers, galley upgrades, trims, cosmetics, ammo, provisions; or reuse existing `catalog.js`/`render` icon canvases if present. At minimum a category icon per row + an item preview pane.
- **Keeper bust:** raster `Portraits.drawBust` watermark in shop header.
- **Layout:** wrap long labels instead of `clipText`-truncating; keep full names visible.
**Acceptance:** No text-only list; every purchasable has a visible icon; no truncated label strings.

---

#### 10. Tavern cabinet — The Glorious Sea Dog — Grade D
**Files:** `js/screens.js`: `drawTavernMobile` **L251-361**, `drawTavernLegacy` **L538-634** (shared `mBg` **L104-111**)
**Screenshot evidence:** `verify_shots/mobile-390x844-2x-tavern.png` — flat dark grid rows, truncated tier/kit labels, zero interior art.
**What looks bad:** This is the "tavern" most players see, and it is a spreadsheet. No tavern room, no barkeep, no hearth, no grog mugs, no crew at the bar. Tiers/kit names clip with ".". Purely `Art.panel`/`Art.text` rows over the dark grid (`L104-111`).
**Draw to reach standard:**
- **Tavern ledger backdrop:** either (a) a baked 480×320 tavern interior backdrop (fireplace glow, bar silhouette, hanging lanterns, smoky dither, timber beams) behind a parchment ledger panel, or (b) a full painted ledger-book page sprite (leather cover corners, stitched spine, ruled lines, ribbon bookmark, wax seal) — with the patron/barkeep bust in the margin.
- **Crew/patron sprites:** 2-3 seated patron silhouettes or raster pirate mugs/crew busts; mug, coin, tankard, bed/rest icon sprites per row.
- **Layout/type:** wrapped row labels, no mid-word "..." truncation; larger touch rows on mobile.
**Acceptance:** Screen reads as a tavern, not a debug list; no clipped label strings; distinct rest/turn-in/crew section icons.

---

#### 11. Tally / Voyage / Crew / Deck cabinets + Reset modal — Grade D
**Files:** `js/screens.js`: `mobileCabinet` **L363-415**; `drawTallyLegacy` **L635-687**; `bar` **L688-704**; `drawVoyageLegacy` **L710-796**; `drawCrewLegacy` **L797-836**; deck: `deckScene` **L854-890**, `drawDeckBackdrop` **L890-920**, `drawDeckMobile` **L933-1037**, `drawDeckLegacy` **L1038-1173**; `resetFrame` **L1195-1249**, `resetModal` **L1249-1277**
**What looks bad:**
- Mobile wraps the legacy 480×320 cabinets via `mobileCabinet` (`L363-415`) — a small legacy panel floating in a flat dark grid, same disease as the minigame cabinet.
- Tally/voyage/crew legacy are parchment/dark panels with flat bars (`bar` L688-704), no icons, no ship art in tally rows; voyage table shows ship stats as text.
- Deck: background ship art is raster (good), but the HUD chrome on top is flat `plate`/`button` rectangles (`L47-87`), flat stat chips (`chip` **L95-102**), flat forecast bars; no compass/sail/lantern/cargo sprite icons.
- Reset modal: flat rect skulls (`skull` **L1225-1248**) and generic dark panels; no illustration.
**Draw to reach standard:**
- One **cabinet frame kit** shared by all five (corners, brass edge, leather/parchment fills, scrollbar sprites, tab sprites) sized for both 480×320 and portrait.
- **Row icons:** gold coin stack, hoard chest, XP star, hull/health, cargo barrel, compass, sail-trim 4-frame icon, crew head sprite, shiny trinket per tally row.
- **Voyage table:** mini ship-preview using `ShipRaster` scaled, route chart thumbnail with dashed line (reuse `Expedition.drawRouteOnChart`), weather icon sprites.
- **Deck chrome:** compass rose sprite, 4-frame sail trim dial, lantern toggle sprite, anchor/board/unboard/barrel icons (24×24), barrel sprite on deck.
- **Reset modal:** baked warning-scroll backdrop with illustration, hazard-stripe border sprite, skull sprite from `bosses.js`-tier art.
**Acceptance:** Portrait cabinets fill the frame with art; deck HUD buttons are sprites, not flat plates; no text-only tally rows.

---

#### 12. Minigame cabinet shell — Dig / Vault / Lock art + portrait wrapper — Grade D/C
**Files:** `js/minigame-shell.js`: `digDraw` **L418-585** (flat sky/earth bands; atlas sprites only for layers/pit — L455-467; X marker 1px lines; fallback shovel rects around **L495**), `vaultDraw` **L586-737** (atlas sprites + flat rings/backing), `lockDraw` **L738-911**, `drawMobileCabinet` **L1898-1951** (wraps legacy 480×320 art in big empty grid), `drawLegacyFrame` **L1952-1988**, `draw` **L1989-2076**
**Screenshot evidence:** `verify_shots/gate-390-minigame.png` — legacy 480×320 dig cabinet rendered tiny inside the portrait frame with huge empty dark grid gaps.
**What looks bad:** Duel art in the same file is reference quality (`paintDuelBackdrop` L1323-1510, `bakeFoe` L912-1004) — which makes the flat dig/vault/lock layers and the portrait wrapper look worse by contrast. On phones, 40-50% of the screen is empty dark grid.
**Draw to reach standard:**
- **Portrait layout:** dedicated portrait cabinet composition (controls/playfield stacked, art fills the viewport, no grid gutters), or scale the legacy frame to fill width with painted side bolsters.
- **digDraw:** baked dig-site backdrop layers (sky, sea strip, cliff, soil strata) that sit under the existing atlas sprites; X-marker sprite (12×12), fallback shovel sprite (not rects).
- **vaultDraw / lockDraw:** sprite for vault backing ring, lock plate, cylinder, keyhole, shackle; keep atlas sprites for the animated parts.
**Acceptance:** Portrait minigame has no empty grid gutters > 16px; no flat band or rect fallback visible in dig/vault/lock.

---

#### 13. Commendations cabinet — Grade C
**Files:** `js/commend.js` `draw` **L125-178** (flat rows `L155-162`, flat tab chips `L135-141`, 3px progress bars `L160-162`, text-only "NEXT UP" panel `L172-177`)
**What looks bad:** Flat dark rects on wood panel; zero medal/ribbon/title art; reward unlock is text only ("UNLOCKS: ...").
**Draw to reach standard:** 24×24 medal sprites per group (ribbon + brass disc, earned/locked states), title badge sprite, tab sprites, progress bar sprite frame, reward preview icon.
**Acceptance:** Rows show earned/locked medal art; progress bars are framed sprites.

---

#### 14. Ship naming plaque screen — Grade C
**Files:** `js/shipname.js`: `plaque` **L120-166**, `draw` **L282-367**, `crest` **L84-100**
**What looks bad:** The "THE SALTY KEG" plaque that appears in the deck screenshot is drawn from flat plank rects and a text call; crest selection is text keys, not crest sprites. No carved border, no rivets, no paint/ink effect.
**Draw to reach standard:** plaque sprite (double-line carved border, wood grain dither, brass rivets, shadow), crest emblem sprites ×N (12×12 and 24×24), ink/scratch flourish, ship bow preview using `ShipRaster` if space allows.
**Acceptance:** Plaque is a sprite, crests render as icons.

---

#### 15. Field Journal / Lore / Trails scroll & field props — Grade C
**Files:** `js/explore.js`: `LORE.draw` **L454-466** (parchment panel, text only), `drawJournal` **L469-490** (rows are flat `Art.panel`); `js/trails.js`: `drawTotem` **L233-248**, `drawRib` **L249-264**, `drawWreck` **L265-290**, `SCROLL.draw` **L324-369**, `roll` **L318**
**What looks bad:** Discovery rows have no per-type icon (journal/mural/egg/cairn); lore reader is a blank parchment. Trail scroll is a flat parchment panel with rect rolls; world props (totem, ribcage, wreck) are surprisingly detailed 1px-rect mosaics but lack 4-tone ramps, dither and baked caching (lighting is flat rect alpha overlays).
**Draw to reach standard:** discovery-type icons (24×24: journal book, mural frame, egg, cairn stones, trinket), scroll frame sprites (rolled ends + torn edge + seal), baked totem (28×56), ribcage (48×24), wreck (64×48, 2-frame bob) pixel sprites with outlines + ramps.
**Acceptance:** Journal rows show icons; scroll has rolled ends; field props are cached sprites.

---

#### 16. Cast-off HUD — Grade C
**Files:** `js/intro.js`: `hudBox` **L302-311**, `drawCompass` **L312-330**, `drawWaypoint` **L331-337**, `drawSailIcon` **L338-372**, `drawCastoffHud` **L373-435**
**What looks bad:** Flat rectangular HUD boxes and rect glyph compass/sail icons over the otherwise good diorama; every element is `fillRect` composition.
**Draw to reach standard:** HUD frame sprite (wood/brass bevel, corner studs), compass rose sprite (32×32), 4-frame sail-trim icon, waypoint chevron sprite, wind arrow sprite.
**Acceptance:** All castoff HUD icons are sprites.

---

#### 17. Pets: emporium panels + 26px rect pets — Grade C
**Files:** `js/pets.js`: `drawRaw` **L35-100** (rect-composed pets with `#1b110c` outline + 2-3 tone fills), `drawShop` **L110-133** (panel grid, pets scaled 3× as the icon)
**What looks bad:** Pets are built from `fillRect` limbs (parrot, monkey, cat/dog/fox); 1px outlines exist, but no dither/ramp detail and the shop is dark panels with 3× scaled sprites. Includes placeholder-ish `r(-4, 3 - 3, 1, 1, p.s)` math (`L44`).
**Draw to reach standard:** 24×24 baked pet sprites per species × 4 variants × (sit/walk/dance/sleep); emporium panel icons, price coin sprite, pet accessory icons.
**Acceptance:** Pets are cached sprites with 4-tone ramps; shop panels use a shared cabinet kit.

---

### P2 — Near standard; polish / verify only

| # | Screen | File:lines | Grade | Note |
|---|---|---|---|---|
| 18 | Sea chart / map / popup / dialogue chrome | `js/ui.js`: `drawMapMobile` **L1384-1529**, `drawDialogueMobile` **L1530-1580**, `drawDialogue` **L983-1017**, `drawChartView` **L1762-1838**, `drawPopupButton/Close/Art/Eta` **L1918-1984**, `drawChartFrame` **L1725-1738** | B | Chart raster art and `drawPopupArt` (raster island preview, `L1946-1971`) are good. Flat chrome: `drawChartFrame`, popup buttons, dialogue panel. Swap in the cabinet frame kit + dialogue portrait bust if not already using `Portraits`. |
| 19 | Title screen | `js/ui.js`: `drawTitleMobile` **L1018-1122**, `drawTitle` **L828-982**, `drawTitleDecor` **L134-152**, `pixelSea` **L230+** | B+ | Raster title art + `drawTitleDecor` sprites are good. `drawTitleMobile` is panel/typography layout — confirm on phone that it reads as pixel-art menu, not web UI. |
| 20 | Minigame duel scene | `js/minigame-shell.js`: `paintDuelBackdrop` **L1323-1510**, `bakeFoe` **L912-1004**, `drawDuelScene` **L1546-1645**, `drawDuelHud` **L1646-1697**, `duelDraw` **L1698-1732**, `drawDuelMobile` **L1762-1897** | A- | Reference quality; keep as the visual target for all other minigames. Only chrome is plain. |
| 21 | Voyage stages (Hoarders platformer, Souls arena, Merchant cargo run) | `js/stages.js`: `skyArt` **L634**, `groundArt` **L792**, `platArt` **L898**, `skelArt` **L953**, `snakeArt` **L1023**, `chestArt` **L1060**, `slashArt` **L1122**, `drawSky` **L1211-1248**, `drawGround` **L1249-1274**, `drawPirate` **L1281-1295** | A-/B+ | Custom baked sprites with dither/outline pipeline (`L543-600`). Not visible in `verify_shots/`; verify in-engine once and close. |
| 22 | Story duel / grotto / riddle | `js/story.js`: `bakeHoarder` **L201-314**, `bakeGrotto` **L315-453**, `bakeChest` **L454-474**, `bakeRiddle` **L526-777**, `D.draw` **L694-777**, `drawLog` **L802-828** | A- | Reference quality. |
| 23 | Battle (ship combat + crow's nest keg HUD) | `js/battle.js`: baked props **L683-1013**, `drawHUD` **L1031-1138**, `draw` **L1163+** | A- | Raster ship + baked kegs/tentacles. Crow's-nest keg readout (`L1087-1092`) is text — acceptable HUD. |
| 24 | Island diorama, world, raster islands, ship sprites, hideout/outpost/storefront/town world props | `js/island-diorama.js`, `js/world.js`, `js/raster-islands.js`, `js/ship-raster.js`, `js/bosses.js`, `js/hideout.js`, `js/outpost.js`, `js/storefront.js`, `js/town.js`, `js/px.js` | A | Out of scope / reference. `town.js:SHOP.draw` **L424-506** uses panels + raster keeper bust; `drawPreview` uses raster. |

---

## Cross-cutting defect list

1. **No shared interior/cabinet art kit.** Six unrelated files each re-invent flat dark panels and rect icons (`seadog-arena.js`, `restoration.js`, `screens.js`, `commend.js`, `emissary.js`, `shipname.js`). Draw one 16×16 tileable frame set (timber, brass, leather, parchment) + one outline/dither helper module, then reuse it. `minigame-shell.js` (`L17-107`) and `stages.js` (`L543-600`) already have the right primitives (`outlined()`, `dith()`, `dither ramps`) — copy that pattern, not the flat-rect one.
2. **Portrait mobile layout bug (not just art).** `minigame-shell.js:drawMobileCabinet` **L1898-1951** and `screens.js:mobileCabinet` **L363-415** render legacy 480×320 art small inside the portrait buffer with flat dark-grid gutters (`gate-390-minigame.png`). Re-compose portrait layouts per screen; do not wrap legacy frames.
3. **Text truncation in cabinets.** `mobile-390x844-2x-tavern.png` shows "RESTORED SHIPWRIGHT." / "GALLEY HEARTH." cut mid-phrase. `Art.text` has no wrap in shop/tavern rows. Wrap to 2 lines or widen the column.
4. **No item icons anywhere in the economy screens.** Shop, tally, journal, commendations, galley picker, voyage table are all text-only. A single 24×24 icon set (shipwright tiers, galley upgrades, trims, provisions, fish, trinkets, medals, discoveries) unlocks six screens at once.
5. **Outlines missing in scene art.** `seadog-arena.js:drawBoss`, `legend.js` boss/chest, `arc.js` kegs/bottle/chest, `fishing.js` rail/food, `restoration.js` keeper/hearth/bar have no 1px dark umber/navy outline and no 4-tone ramps — the defining GBA read. `restoration.js:skull` **L56-60** and `seadog-arena.js:heart` **L114-121** show the right idea (outlined small sprites) but stop at 2 tones and no dither.
6. **Low-contrast/empty overlays.** `mBg` grid (`screens.js:104-111`), `emissary.js` striped bg (`L344-431`), `extras.js:drawSquall` flat compass, `minigame-shell` portrait gutters. Replace with painted/dithered backgrounds so text sits on art.
7. **Reference targets in-repo to copy from:** `js/bosses.js`, `js/ship-raster.js`, `js/story.js:bakeHoarder/bakeGrotto`, `js/minigame-shell.js:paintDuelBackdrop/bakeFoe`, `js/stages.js:skelArt/chestArt`, `js/art.js:panel()`. Palette anchors: brass `#d4a84f`, bone `#efe3c6`, steel `#9aa7b2`, ink `#14100d`/`#14100c`, umber `#2a1a0e`.

---

## Suggested art-production order (highest visual payoff first)

| Order | Deliverable | Screens fixed | Est. sprites/tiles |
|---|---|---|---|
| 1 | K-11 tavern tile + prop pack (wall, floor, bar, hearth, keeper, banners, table) | #1 | ~14 sprites, 4 tiles |
| 2 | Sea Dog Arena backdrop + 5 champion sheets + VFX | #2 | ~12 sprites |
| 3 | Galley interior tile pack + stove/skillet/porthole + food stage sprites | #3 (desktop + portrait) | ~20 sprites, 3 tiles |
| 4 | Cabinet frame kit + 24×24 economy icon set + portrait relayout | #9, #10, #11, #13, #15, #18 | ~10 frame tiles, ~30 icons |
| 5 | Fishing pier tile pack + rod/line/bobber sprites | #4 | ~8 sprites, 3 tiles |
| 6 | Legend spectral backdrop + boss/chest/dig tiles + cargo run | #5 | ~10 sprites |
| 7 | Arc kegs/crow's nest/bottle/chest/scroll + LIVE event sprites | #6, #7 | ~14 sprites |
| 8 | Emissary desk + voting table/bust sprites | #8 | ~8 sprites |
| 9 | Shipname plaque + crests, castoff HUD kit, pet sprites | #14, #16, #17 | ~15 sprites |
| 10 | Duel/minigame portrait frame + dig/vault/lock backing sprites | #12 | ~6 sprites |

---

## Out of scope / not changed
- `maps/_inbox/` not opened; no island or ship raster regenerated; no source file, asset or config modified. Only this Markdown file was created.
- Helper modules that render only world FX or data (`js/ambient.js`, `js/horizon.js`, `js/life.js`, `js/rigging.js`, `js/sailmotif.js`, `js/rituals.js`, `js/frost.js`, `js/curse.js`, `js/ammo.js`, `js/catalog.js`, `js/cosmetics.js`, `js/costume.js`, `js/rewards.js`, `js/portraits.js`, `js/cloud.js`, `js/account.js`, `js/expedition.js`) were not flagged as screens; they draw onto the overworld/diorama, not standalone interiors. `js/expedition.js:drawCinematic` **L473-563** uses `ShipRaster.seaScene` (good); `drawLog` **L565-618** and `drawEventBanner` **L268-310** are panel UI that can inherit the cabinet kit.
