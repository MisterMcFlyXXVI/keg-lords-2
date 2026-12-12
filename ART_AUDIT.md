# Art & Rendering Audit (hand to Freebuff)

Rule of thumb: baked offscreen sprite (`Px`/`Art` bake, 1px `#10161c` outline, 4-tone ramp, dither, 1-2px contact shadow) is fine. Per-frame `fillRect` stacks and flat `rgba()` boxes are the problem.

## Worst offenders
| File:lines | Problem | Redraw as |
|---|---|---|
| js/story.js:134-163 (`D.draw`) | Gold Hoarder duel is ~20 raw rects on a flat `#0b0716` fill, random single-pixel "stars", a 1px floor line. Hoarder is a crowned box with a rectangle sword; player is a 10x18 stack of rects. No outlines, ramps or dither. | Baked 64x80 Hoarder sprite (skull, crown, tattered royal cloak, gold-ringed ribcage, 3 idle + 3 wind-up + 2 hit frames). Baked 32x40 player (use `Pirate`/`Costume` bust+body with equipped coat/hat). Grotto backdrop: cavern wall rows, stalactites, dithered torch glow, crystal pillars, stone floor tiles, gold piles with coin highlights. |
| js/story.js:36-44 `drawCaptain` | Stick-figure skeleton captain (rect body, rect head, 1px sword). Used in world AND riddle screen (line 106). | Baked 3-frame skeleton captain per site (Brinebone barnacled, Hullrot rotted tricorn, Rimeclaw frosted); idle sway, outlined, ramped. |
| js/story.js:45-50 `drawChest` | 16x11 rect chest, 4 rising pixels. | Reuse the cursed-chest sprite (dc979b1) with ghost-glow overlay. |
| js/story.js:51-57 `hatchArt` | Brown rect with a gold rect "lock". | Baked trapdoor in planks with iron bands, keyhole, 3 fragment sockets that light up (0-3). |
| js/story.js:93-125 `PZ.draw` | Riddle UI is `Art.panel` + text over a flat black fill; captain re-uses stick figure. | Ruined-deck/cove backdrop per site, captain portrait bust (`portraits.js`), carved-wood answer plaques. |
| js/story.js:165-180 `drawLog` | Checkbox = two rects; text only. | Parchment scroll with wax-seal chapter headers and a key-fragment icon row (3 baked icons). |
| js/screens.js:202-232 `resetModal`/RESET button | Crimson `fillRect` frame + hazard strip, flat `#14100c` button. | Baked iron-bound 9-slice frame with skull-and-chains corners; real button sprite. |
| js/battle.js:487-495 | Kraken-spray / station gear drawn as rect stacks. | Baked cannon-station/powder-keg sprites. |
| js/battle.js:519-545 `drawStationGear` | Deck gear is rect blocks (186..292 x 224..266). | Baked deck props (barrel, ammo rack, swab bucket) with outline + ramp. |
| js/battle.js:641-735 `drawHUD` | All bars/buttons = flat `fillRect` + `rgba(255,255,255,.22)` gloss strip. | Baked bar frames (brass cap, segment ticks), button sprites; no translucent gloss boxes. |
| js/battle.js:798-812 | Cannonballs: a 4x4 grey square + 3 orange pixels. Enemy shot identical. | 6x6 baked iron ball w/ highlight, 4-frame smoke tail, dithered. |
| js/battle.js:446-480, 566-575, 591-595 | Sparks, ripple rings, aim reticle = rect strokes; reticle is a 1px rect outline. | Baked 3-frame splash + reticle sprites. |
| js/battle.js:822 | Full-screen `rgba` red hit flash. | Vignette sprite with dithered edge. |
| js/screens.js:19-22,30-44,62-83,161-197,240-273,292-297,324-370 | Every menu row/tab/bar is `rgba()` fill + 1px line; ~45 flat translucent boxes. Pirate "ledger" has no art. | Route all through `Art.panel` 9-slice styles (wood/parch/dark/iron); bar sprite helper; row hover = tinted sprite. |
| js/screens.js:117-119 | 48x40 flat portrait box + `rgba(0,0,0,.35)` strip. | Framed portrait from `portraits.js`. |
| js/stages.js:542-800 (`drawSky`, `drawGround`, `drawRowboat`, `drawSkeleton`, `drawSnake`, `drawChestProp`, `drawCrate`, `drawHearts`) | ~75 inline `fillRect` calls, redrawn every frame, not baked; skeleton/snake are rect stacks. | Bake each to a sprite sheet (2-4 frames), tile ground with dithered strata, parallax sky layers. |
| js/intro.js (200 rects: `panelStorm`, `panelTide`, `panelDawn`, `prone`, `standCaptain`, `wakeActor`, `pouch`, `beacon`) | Whole cutscene is per-frame rect painting; clouds are rect blobs, sea is flat bands. Best-looking of the lot but unbaked, so no sprite-quality outlines on clouds/palms. | Bake the 3 panels as layered sprites (sky, sea, props), animate offsets only. |
| js/emissarytable.js (43), js/emissary.js (28), js/shipname.js (18) | Rect tables/signs; check outlines. | Verify 1px outline + 4-tone ramp; bake. |
| js/explore.js:40-52, 256-330 | Secrets/eggs drawn from `R()` pixel loops (ok) but with flat `rgba(0,0,0,.25)` shadows, not 2-tone contact shadow. | Baked props + dithered contact shadow. |
| js/restoration.js:483-562 (`drawElevation`, `drawScreen`) | 100 rect calls; K-11 elevation is rect composition. | Bake elevation to one canvas; add stained-glass, twin-spire silhouette. |
| js/world.js (new 757-790) | Not rendering: I changed island **geometry** only (ellipses + bridges). Galleon hull is just an elongated ellipse, no hull/mast/ladder art; Sanctuary arch is a hole, no stone arch sprite; Golden Sands boardwalk is generic bridge tiles; K-11 spires are plain `rock` highlands. | Needs landmark PROPS: `gal_hull` (barnacle-crusted galleon on stack, tavern in stern, ladders/catwalks), `sanct_arch`, `gold_palm_islet`, `kl_spire_twin`. These do not exist yet. |
| js/art.js:1526-1531, 1882-2070 | Sails/hull built with `lineTo` polygons + antialiased `stroke()` (anti-aliasing breaks pixel crispness unless baked at 1x). | Rasterise with `Px.poly` (non-AA) or post-threshold alpha. |
| js/bosses.js | Mostly good (`poly` helper, outlines, dither). Keep as the quality bar. | n/a |

## Known honesty notes
- Story duel is functional but visually below the galleon/kraken bar. It is a placeholder.
- Island landmarks: only silhouettes changed; no new landmark art exists. Galleon's Grave tavern is NOT in a stern cabin, no rope ladders/catwalks; K-11 tavern interior/stained glass untouched.
- Earlier handoff claimed `sw.js` bumped to v23; it was never changed (cache was v89 on main). Now v90.
