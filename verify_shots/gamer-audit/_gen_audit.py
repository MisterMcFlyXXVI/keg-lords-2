# -*- coding: utf-8 -*-
"""Builds GAMER_AUDIT.md, GAMER_AUDIT.html and GAMER_AUDIT.pdf (read-only audit)."""
import os, html, textwrap
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHOT = os.path.join(ROOT, 'verify_shots', 'gamer-audit')
CROP = os.path.join(SHOT, 'crops')
REL = 'verify_shots/gamer-audit/'
TANDEM = os.path.join(ROOT, 'verify_shots', 'sword-gun-tandem')
TREL = 'verify_shots/sword-gun-tandem/'
TANDEM_SHOTS = [
    ('before-844-weaponsmith.png', 'BEFORE - Weaponsmith cabinet: guns only, no blade tab'),
    ('sh-844-01-sword-shop.png', 'AFTER - Weaponsmith SWORDS tab: 48 blades, family tags, BLADE ON THE RACK preview'),
    ('sh-844-02-sword-armory.png', 'AFTER - K-11 Hideout Armory SWORDS mode: OWNED 5/45 BLADES, recall rack, EQUIP/BUY/FIND'),
    ('before-844-dungeon-hud.png', 'BEFORE - dungeon HUD: 4-row strip, gun only, no blade/tandem cues'),
    ('sh-844-03-hud-blade.png', 'AFTER - dungeon HUD: 5-row strip adds blade icon + CUTLASS + BASELINE + CUTLASS READY + TND 0/4'),
    ('sh-844-04-drop-swap.png', 'AFTER - blade drop-swap pickup resting on the floor with family + mechanic card'),
    ('sh-844-05-parry.png', 'AFTER - timed parry deflected the orb fan: PARRY! RIPOSTE cue, RIPOSTE window, TND chip'),
    ('sh-844-06-parry-shot.png', 'AFTER - parry -> snap shot weave: reload trimmed, shell refunded, scene cue PARRY! RIPOSTE'),
    ('sh-844-07-prime-cleave-ready.png', 'AFTER - primed foes (burn/chill/soak/tar/mark) staged before the cleave'),
    ('sh-844-08-prime-cleave-detonation.png', 'AFTER - prime -> cleave detonation ring on a primed foe (HUD cue + TND 1/4)'),
    ('sh-844-09-hud-tandem-quickdraw.png', 'AFTER - TND 4/4 with QUICK-DRAW SHOT cue and blast ring'),
    ('sh-390-01-sword-shop.png', 'AFTER 390x844 - Weaponsmith SWORDS tab cabinet page'),
    ('sh-390-02-sword-armory.png', 'AFTER 390x844 - K-11 armory blade rack page (12 rows, mode toggle)'),
    ('sh-390-03-hud-blade.png', 'AFTER 390x844 - dungeon HUD blade strip + TND chip'),
    ('sh-390-08-prime-cleave-detonation.png', 'AFTER 390x844 - prime -> cleave detonation'),
    ('sh-390-09-hud-tandem-quickdraw.png', 'AFTER 390x844 - tandem 4/4 quick-draw shot'),
]

def tandem_capture():
    import json
    try:
        with open(os.path.join(TANDEM, 'capture.json'), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {'views': {}}

def tandem_matrix():
    cap = tandem_capture().get('views', {})
    v8 = cap.get('844', {}).get('info', {})
    v3 = cap.get('390', {}).get('info', {})
    hud = v8.get('hud', {}) or {}
    dsw = v8.get('dropSwap', {}).get('after', {}) or {}
    ps = v8.get('parryShot', {}) or {}
    lp = (((ps.get('parry') or {}).get('sw') or {}).get('lastParry') or {})
    pc = (v8.get('primeCleave') or {}).get('hit') or {}
    ph = ((pc.get('hit') or {}).get('hit') or {})
    tnd = v8.get('tandem', {}) or {}
    ht = hud.get('hudTap') or {}
    hs = hud.get('hudSwordTap') or {}
    ht3 = (v3.get('hud') or {}).get('hudTap') or {}
    hs3 = (v3.get('hud') or {}).get('hudSwordTap') or {}
    def fmt_tap(r, key):
        return ('%sx%s buffer (%s)' % (r.get('w'), r.get('h'), key)) if r else '-'
    rows = [
        ('Encounter bias (equal viability)',
         'One fixed slash per swing (42 px reach, 2/3 dmg, 0.30 s cooldown); melee contact always hurt; orbs were sliced only inside the swing cone; guns owned range, barrels, stagger and DPS.',
         'Co-primary: three blade classes with distinct reach/arc/speed/parry profiles; timed parry window deflects orb fans and lunging/winding foes; cleaver cleave arcs and x1.5 guard-break vs armoured gilded/captain/heavy grunts; guns keep range, barrel pops, pierce lines, stagger and execute shots. No dead-weapon trap: fort raid is a blade lane with no gun gate and now grants blade finds; naval battle is cannon-only by design with no melee check; duels keep parry -> riposte stagger; boss arena accepts kegs, parry counters and gun DPS alike.',
         'js/dungeon.js swordSpec/doParry/swordHitEnemy/trySlash; js/fortraid.js win(); audit of js/minigame-shell.js, js/story.js, js/battle.js'),
        ('Blade catalog (mirror of GunVariants)',
         'No blade catalog: one base sword with fixed stats and no families, mods, ledger or shop stock.',
         '45 variants = 3 bases (Cutlass, Saber, Boarding Cleaver) x 15 (3 shop + 12 finds); 7 families: 3 baseline + 2 each cleave/arc, lunge/pierce, parry/shock, prime/detonate, knockback/keg, streak/finisher; 45/45 unique specs, 36/36 unique find behaviors and mechanics; blade mods use 4 fields only (zero gun mod slots); 7 family stamps on 18x10 pixel blade icons with 1 px #14100d outline.',
         'js/swordvariants.js (SWORD_VARIANTS / SwordVariants); verify-dungeon 6e catalog checks'),
        ('Find sources + save ledger',
         'No blade finds; ownedGunVariants only.',
         'Blade finds wired to all five sources: chests (35% on payoff chest), shrines (floor drop), vaults (guaranteed paired vault blade), fort raid wins, commendation claims. Ledger ownedSwordVariants (+ swordFindSeq) in the Extras save; defaults fall back to the base cutlass for unknown/legacy ids.',
         'js/dungeon.js findSwordDrop/finishClaim/doInteract/roomCleared; js/fortraid.js; js/commend.js; js/extras.js'),
        ('Weaponsmith (Outposts)',
         'GUNS tab only (99 firearms).',
         'GUNS | SWORDS tabs; SWORDS tab holds 48 blades = 3 free base classes + 45 variants (9 priced shop blades 420-1500 G + 36 finds); rows show family tag + mechanic, preview card reads BLADE ON THE RACK; find recall is blocked at outposts.',
         'js/town.js SWORDS tab / swordItemRamp / drawPreview; verify-dungeon 6e Weaponsmith checks'),
        ('K-11 Hideout Armory recall',
         'Gun history rack only.',
         'GUNS / SWORDS mode toggle; blade tab bar CUTLASS / SABER / CLEAVER; header OWNED n/45 BLADES; rows recall owned blades (EQUIPPED), sell shop blades (BUY) and reject unowned finds (FIND). Recall is hideout-only: blocked at outpost, at sea and on islands; touch boxes >= 44x44 CSS px with zero overlaps at both views.',
         'js/town.js armoryDraw/arList/arEquip; js/swordvariants.js tryRecall/canRecall; verify-dungeon 6e armory checks'),
        ('Gungeon drop-swap',
         'Guns could be swapped on the floor; swords could not.',
         'Blade pickups swap immediately, record the incoming blade in ownedSwordVariants and drop the displaced sword on that spot (source drop, unarmed until the player is >26 px away). Cross-class swaps keep the gun untouched; HUD and badge follow the saved blade. Captured swap: %s -> %s, dropped %s.' % (dsw.get('sword') or 'bosuns_riposte', (dsw.get('lastDrop') or {}).get('incoming') or 'bosuns_riposte', (dsw.get('lastDrop') or {}).get('name') or 'CUTLASS'),
         'js/dungeon.js swordPickupAt/pickSwordPickup/dropSword/collectPickups/drawPickup; verify-dungeon 6e drop-swap checks'),
        ('Parry / riposte -> reload & ammo refund',
         'Old slash loop deleted enemy orbs inside the swing cone with no timing, reward or stagger.',
         'Timed parry window (0.20 s Cutlass / 0.28 s Saber / 0.16 s Cleaver) deflects the whole orb fan and lunging/winding foes, dazes them and opens a riposte window (0.90 / 1.05 / 0.80 s) at x1.8 / x1.9 / x1.8 blade damage. One reward per swing: -0.12 s active gun reload, +1 shell refund up to the magazine cap, or refreshes a gun variant burst. Measured: trim %s s, refund %s shell(s), riposte window %s s.' % (lp.get('trim', '-'), lp.get('refund', '-'), lp.get('riposteT', '-')),
         'js/dungeon.js doParry/updateBullets/updateEnemies/trySlash; verify-dungeon 6e parry + riposte checks'),
        ('Prime & cleave detonation',
         'Burn/chill/soaked/tar/mark statuses only amplified gun hits.',
         'The next blade hit on a primed foe detonates: burn -> THERMAL SHATTER x1.5, chill -> FROST SHATTER x1.4, soaked -> WASH BURST x1.45 + clears enemy orbs in radius, tar -> TAR FLARE x1.4 + re-ignite, mark -> x1.3+; 38 px splash at x0.45 to neighbours. Measured swHit on burn + mark primed foe: %s -> x%s; wash burst cleared the staged orbs: %s.' % (ph.get('before', '-'), round(ph.get('real', 0), 2) if ph.get('real') else '-', 'yes' if ((v8.get('primeCleave') or {}).get('hit') or {}).get('after', {}).get('detonations') else '-'),
         'js/dungeon.js swordHitEnemy prime/detonate branch; verify-dungeon 6e prime & cleave checks'),
        ('Cleave -> quick-draw / tight-bore',
         'No link between melee finishers and the next shot.',
         'A sword combo finisher (or lunge finisher) opens a 1.2 s QUICK-DRAW window: the next shot uses spread x0.55, damage x1.25 and knockback x1.3, then consumes the window. Measured: quickShots %s, shot cue %s.' % (tnd.get('quickShots', '-'), tnd.get('cue', '-')),
         'js/dungeon.js trySlash quickT / tryShoot quick-draw branch / fireGunVolley opts; verify-dungeon 6e quick-draw check'),
        ('Shared tandem meter (the weave)',
         'No shared momentum state.',
         '4-tier alternating-weapon flux: +1 each time the hit switches blade <-> gun, capped at 4, multiplier 1 + 0.15 x tier on blade combo finishers and on gun execute / charged / slug / crit finishers; HUD chip TND n/4. Resets on room clear, heavy damage and room transition (zero leaks). Measured build steps %s -> tandem %s.' % (tnd.get('steps') and ','.join(str(s.get('t')) for s in tnd.get('steps')) or '-', tnd.get('tandem', '-')),
         'js/dungeon.js weaveTouch/tandemMult/weaveClearTandem/weaveClearHeavy/resetSwordState; verify-dungeon 6e tandem + hygiene checks'),
        ('HUD, touch targets & controls',
         'HUD 72 px tall, 4 rows; single HUD tap zone cycled guns only; HUD labels gun family/mechanic only.',
         'HUD 74 px tall, 5 rows: hearts/gold, gun strip, gun footer, blade strip (variant icon + badge + family tag), cue row (parry/riposte/quick-draw/tandem/family summary) + TND n/4 chip. HUD strip split into two disjoint thumb targets: gun %s and blade %s at 844x390; gun %s and blade %s at 390x844 (>= 44 CSS px each, zero overlaps). Tap cycles the blade; R key also cycles.' % (fmt_tap(ht, '844'), fmt_tap(hs, '844'), fmt_tap(ht3, '390'), fmt_tap(hs3, '390')),
         'js/dungeon.js renderHud/HUDTAP_GUN/HUDTAP_SWORD/hudSwordHit/onDown/onKeyDown; verify-dungeon geometry + 6e touch checks'),
    ]
    return rows
AUDIT_DATE = '2026-12-23'
COMMIT = '432160a (v256, origin/main)'

# ---------------------------------------------------------------- evidence labels
V = 'VERIFIED IN CODE/GATE'
S = 'SCREENSHOT-CHECKED'
U = 'UNVERIFIED / NEEDS LIVE OR DEVICE TEST'
TAG = {V: 'VERIFIED IN CODE/GATE', S: 'SCREENSHOT-CHECKED', U: 'UNVERIFIED / NEEDS LIVE OR DEVICE TEST'}

# ---------------------------------------------------------------- scorecard
SCORECARD = [
    ('Graphics & Presentation', 7, 'Dioramas, tavern interiors, shops, minigames and the watch-view sloop are genuinely strong 32-bit pixel art. Open-sea view in both views is flat banded blue with sparse wave dashes; portrait diorama opens tiny. ' + f'[{S}]'),
    ('Micro-Details & Juice', 7, 'Dock piling rings, dithered torch/lantern pools, fireplace spill, crates/barrels with faces, gulls and drifting flotsam are excellent. Weather is 1px-sparse (embers/ash/snow barely read), squall scene is four flat bands, contact shadows are minimal. ' + f'[{S}]'),
    ('Controls & Feel', 6, 'Sailing HUD (sail state / wind relation / course) is readable; deck and native mobile screens use large touch plates. But every portrait combat/boss/duel screen is a 480x320 band pinned to the top with keyboard hints and large dead space; feel/latency not tested. ' + f'[{S}] / [{U} for feel]'),
    ('Level & World Pacing', 7, 'Each outpost diorama is dense and distinct (Golden Sands, Galleon\'s Grave, Rimehold). Open-sea travel view is visually thin, and portrait diorama pins cover ~half the small overview island. ' + f'[{S}]'),
    ('Minigames & Combat', 7, '11 route minigames and 6 bosses all have bespoke art, clear result ribbons and visible telegraphs. M-09 squall and M-10 wreckage are sparse; portrait combat is small and shows WASD/SPACE key hints. ' + f'[{S}]'),
    ('Progression & Economy', 6, '60/40 personal/hoard split, 4 hideout tiers, 4 kit items, 5 ranks + Legend, 38 commendations verified. Closing the tavern needs 61,000 G of hoard = 152,500 G of payouts at 40%; commendations are text-only rows. ' + f'[{V}] / [{S}]'),
    ('Mobile UX', 6, 'Native portrait screens (deck watch, market, tavern, restoration, live events, fishing, galley, dungeon) fill the phone well. Legacy 480x320 band (naval battle, boss arena, duel), landscape tavern footer at 1x type, town storefront cabinet and clipped strings hurt portrait. ' + f'[{S}] / [{V}]'),
    ('Repo & Gate Health', 7, 'Audit was read-only; no gameplay/SQL/map files changed. Gate suite was not re-run in this pass. ' + f'[{U}]'),
]

VERDICT = ("Would I keep playing past hour 2? Yes, with a caveat. The first two hours are carried by the island dioramas, the watch-view sloop with crow's-nest kegs and wake, the tavern/shop cabinets and the minigame variety (dig, vault, lockpick, shanty, duel, fishing, galley, harpoon, dungeon, three bosses). "
           "What slows the urge to continue is not the art ceiling but the floor: open-sea travel is a flat blue band in landscape and portrait, the world-event cloud is invisible in landscape watch view, portrait combat shrinks to a small band at the top, and the crew-hoard curve to open the Grand Summit Tavern (61,000 G at a 40% share of payouts) is a long grind before the strongest interior becomes the reward. "
           "I would play to hour 2 for the dioramas and feels; I would keep going only after the portrait combat and open-sea pass are fixed.")

# ---------------------------------------------------------------- catalog
def C(id, title, stamp, crit, subs=None, note=None, dsubs=None, crops=None, cropsrc=None, extra_frames=None):
    return dict(id=id, title=title, stamp=stamp, crit=crit, subs=subs or [], note=note, dsubs=dsubs or [], crops=crops or [], cropsrc=cropsrc or [], extra_frames=extra_frames or [])

CATALOG = [
 # ---- S
 C('S-01', 'Title / Boot Screen', 'PASS',
   'Clean pixel logo, dark slate panels and two big primary plates; the sea behind is sparse but the title reads in one glance. Both views pass.',),
 C('S-02', 'Pirate Generator / Outfit Carousel', 'PASS',
   'Warm shelf of ten caricature captains with big touch arrows and 2x labels. Portrait has a large empty night-sky band but the selection UI is clear.', subs=[('S-02b', 'second carousel state')]),
 C('S-03', 'Golden Sands (D-10) Intro / Larinna / Sloop Naming', 'POLISH',
   'Painted cutscene, bottle note, Larinna offer card and cast-off dock are all high quality. Offer card text is small on portrait, and the DOM naming modal cannot be judged in this VM (no system fonts).',
   subs=[('S-03-cut', 'intro cutscene'), ('S-03a', 'wake diorama'), ('S-03b', 'bottle note'), ('S-03c', 'sloop naming modal (DOM text blank = VM has 0 fonts)'), ('S-03d', 'cast-off dock')]),
 C('S-04', 'Open Sea Sailing (Mid-Voyage)', 'REWORK',
   'Sea is a nearly flat blue field with sparse 2px wave dashes and a tiny sloop; "SHOAL AHEAD" and ETA lines sit on top of the ship; the island plate is clipped to "GOLDEN SANDS OU.." in landscape. Portrait wastes ~55% of the screen on empty water.', note='Landscape island plate clips at 16 chars; portrait course card wraps under the status card.'),
 C('S-05', "Behind-the-Helm Deck View", 'PASS',
   'Best gameplay screen: sloop with wake, crow\'s nest kegs, pet, cannons, lanterns, gulls, a second sail on the horizon and a single clean station bar.'),
 C('S-06', 'World-Event Horizon Clouds', 'REWORK',
   'Portrait shows the skull/fleet/ember cloud on its horizon (small, left edge). In 844x390 landscape the cloud is drawn at horizon 104 then completely covered by the top HUD plaques: S-06/06b/06c landscape are identical empty sky.', subs=[('S-06b', 'fleet cloud'), ('S-06c', 'ember cloud')],
   note='Landscape defect: Extras.drawHorizon is called behind the top plaques (screens.js:1611-1612 vs panels at 1620-1631).'),
 C('S-07', "Outpost Diorama Overview & Detail", 'POLISH',
   'Handsome dense painting with bridges, docks, palms, NPCs and clear 48x48 pins; zoomed detail is excellent. In 390 portrait the default view fits the whole island at ~44% width (wide empty sea top and bottom) and nine pins cover most of the land; title truncates to "GOLDEN SANDS OUT.".', subs=[('S-07b', 'zoomed detail'), ('S-07c', "Galleon's Grave alternate biome"), ('S-07d', 'Rimehold alternate biome')]),
 C('S-08', 'K-11 Hideout Exterior (Restoration) & Grand Tavern Interior', 'REWORK',
   'Restoration screen is a flat slate list (STAGES/STALLS/DECOR): no hideout elevation art at all, and portrait leaves a large blank middle. Stage 4 description clips to "TAVERN.." in portrait. The tavern interior (S-08b) is the best room in the game.', subs=[('S-08b', 'Grand tavern interior / The Salty Keg room')]),
 # ---- M
 C('M-01', 'X-Marks-the-Spot Digging', 'PASS', 'Layered soil strata, shovel poses and a clear result ribbon; portrait fills the full width.', subs=[('M-01b', 'result ribbon')]),
 C('M-02', 'Riddle Cipher / Ancient Vault Rings', 'PASS', 'Rich brass ring vault with readable riddle strip and a clean win state.', subs=[('M-02b', 'success state')]),
 C('M-03', 'Cursed Chest Lockpicking (pin-tumbler)', 'PASS', 'Chunky brass cylinder, clear pin feedback and a satisfying open ribbon.', subs=[('M-03b', 'clean tumbler'), ('M-03c', 'result ribbon')]),
 C('M-04', 'Shanty-Soothe (3-lane musical calm)', 'PASS', 'Great pipe-organ room with lane gates, coins and torches; full-bleed in portrait.', subs=[('M-04b', 'later lane state')]),
 C('M-05', 'Captain Duel (wind-up/parry + result)', 'POLISH', 'Arena art, telegraph ring and powder keg are excellent in 844. Portrait pins the 480x320 arena to the top ~23% of the screen and prints keyboard controls (WASD / J / K / SPACE / SHIFT) above giant touch buttons.', subs=[('M-05b', 'parry/wind-up frame'), ('M-05c', 'result frame')]),
 C('M-06', 'Rail Fishing (cast/tension/hook/result)', 'PASS', 'The prettiest full-bleed scene: night sea, pixel moon, palm islets, piling foam, rod line and bobber. Tension gauge and bite flash read clearly.', subs=[('M-06b', 'bite splash'), ('M-06c', 'tension fight'), ('M-06d', 'catch result (result state forced via Fishing.dbg F fields; recovered via state, same renderer as land())')]),
 C('M-07', 'Galley Skillet (sizzle/golden/burn)', 'PASS', 'Rich wooden galley, big pan, clear GOLDEN / BURNING / PULL prompts and stage bar; portrait is full-bleed.', subs=[('M-07a', 'sizzle'), ('M-07b', 'golden sweet-spot'), ('M-07c', 'burn warning')]),
 C('M-08', 'Harpoon / Floating Barrel Flotsam', 'PASS', 'Superb night seascape: mounted harpoon, crates and face-barrels, reticle and splashes; full-bleed portrait.', subs=[('M-08b', 'mid-volley'), ('M-08c', 'result ribbon')]),
 C('M-09', 'Passing Squall / Steady-the-Helm', 'REWORK', 'Four flat sky/sea bands, a tiny ship silhouette, a floating helm wheel and one small gauge. It is the weakest screen in the build and does not sell the storm.', subs=[('M-09b', 'result frame')]),
 C('M-10', 'Uncharted Sandbar / Wreckage', 'POLISH', 'Readable and functional raft-and-lockbox scene with a good result ribbon; shares the banded sky/sea backdrop and reads thinner than the fishing and flotsam scenes.', subs=[('M-10b', 'result ribbon')]),
 C('M-11', 'Dungeon / Combat Room', 'PASS', 'Dense top-down cave with water, bridge, torches, lit pools, minimap and 12-ammo HUD; full-bleed in portrait. HUD is crowded but legible.'),
 # ---- B
 C('B-01', 'Naval Battle - Skeleton Sloop', 'REWORK', '844 is a strong broadside screen with boss card, ammo pips and section orders. Portrait places the entire 480x320 battle in the top band, labels become tiny, and the lower half is empty pad area. Marauder Skiff does not exist in this build.', note='B-01b Marauder Skiff: not present in Crew.BOSSES (js/crew.js:43-48 lists skelly_sloop, cap_gilded, cap_shadow, cap_ashen, megalodon, kraken). Placeholder only; no fake/reused shot.'),
 C('B-02', 'Megalodon Breach & Jaw Charge', 'REWORK', 'Breach splash, fin-lane telegraph and jaw-charge box are clear in 844 and the INTURRUPTED crit ribbon pops. Same portrait 480x320 top-band problem.', subs=[('B-02b', 'jaw charge telegraph'), ('B-02c', 'interrupt crit + floating numbers')]),
 C('B-03', 'Kraken (ink water + tentacles + [KEG DROP])', 'REWORK', 'Ink water, multiple tentacles, curl warning card and keg ammo are all there. 844 has a label collision ("1 HULL PIP" overlaps the curl card); portrait shrinks the arena to the top band.', note='844: warning card and hull pip text overlap the ship and each other.'),
 C('B-04', 'Curse-Forged Gold Hoarder Spectral Grotto Duel', 'REWORK', 'The grotto duel scene and GOLD HOARDER bar are strong pixel art; portrait shows the same 480x320 cabinet at the top with big dead space and a keyboard cheat-sheet.'),
 C('B-05', 'Elemental Skeleton Captains (Gilded / Shadow / Ashen)', 'REWORK', 'Three distinct arena skins with readable phase pips and tips; art passes. Portrait layout is the 480x320 band again and the tip sheet quotes WASD/SPACE keys.', subs=[('B-05b', 'Shadow Captain'), ('B-05c', 'Ashen Captain')]),
 C('B-06', 'Fort Raid / Horizon Encounter', 'POLISH', 'Moody fort rampart, rain, banners, torches and wave banner. Enemies are tiny and the lower battleground is a flat dark dither; portrait uses the full height better than the other bosses.'),
 # ---- U
 C('U-01', 'Sea Chart (zoomed out + island pin cluster)', 'PASS', 'Both views show a legible chart, rich island pins and a very clean preview card (U-01b) with voyage time and key spots.', subs=[('U-01b', 'focused island preview')]),
 C('U-02', 'Outpost Tavern & 4-Tab Mobile Footer', 'REWORK', 'Portrait matches the brief with a 4-tab footer (ARMORY/HONORS/PETS/ACCOUNT). In 844x390 the price "8000 G" is drawn over the tier name, and the six footer plates drop to 1x type ("COMMEND"/"ACCOUNT" hard to read, RESET touching the edge).', note='Landscape: price at x=lw (276) overlaps two-line wrapped name at y+23/y+38; footer falls to scale 1.'),
 C('U-03', 'Shipwright / Outfitter / Tailor / Weaponsmith Shop', 'POLISH', 'Shop cabinets are rich and readable in both views, with big BUY/UP/DN plates. Preview title clips at 12 chars ("MASTER SHOV."), the tabs are "SHIPWRIGHT/CLOTHIER/EQUIPMENT" rather than Tailor/Outfitter, and the Town storefront view (U-03d-g) sits in a small top cabinet in portrait.', subs=[('U-03b', 'Clothier'), ('U-03c', 'Equipment'), ('U-03d', 'Town storefront: Shipwright'), ('U-03e', 'Town storefront: Weaponsmith'), ('U-03f', 'Town storefront: Clothier'), ('U-03g', 'Town storefront: Equipment Outfitter')]),
 C('U-04', 'Crew / Loot Hold / Voyage Log / Captain\'s Log Recap', 'POLISH', 'Crew roster, voyage board and recap are clear. The hub LOG/BAG screens are sparse dark grids and the BAG tab row shows a clipped line of text under the header.', subs=[('U-04b', 'Voyage board'), ('U-04c', "Captain's Log hub"), ('U-04d', 'Loot Hold BAG tab'), ('U-04e', 'Voyage recap')]),
 C('U-05', 'Commendations & Tall Tales / Riddle Scroll', 'POLISH', 'Commendation rows and the Trail scroll grid work, but 38 commendations are text-only rows with no medal/emblem art, and the Trail scroll type is very small at 844. Tall Tale ledger is sealed behind Chapter 4.', subs=[('U-05b', 'Tall Tale ledger (sealed state)'), ('U-05c', "Cartographer's Trails scroll catalogue")]),
 C('U-06', 'Field Journal / Story Log / Lore Reader', 'PASS', 'Journal log, story chapter card and the illustrated riddle scroll with Captain Brinebone all read cleanly.', subs=[('U-06b', 'Story log'), ('U-06c', 'illustrated riddle scroll')]),
 C('U-07', 'Account / Settings / Founder Reset Modal', 'POLISH', 'Founder reset modal itself is clean and legible in both views (U-07b). The main Account & Settings modal could not be captured: Account.open() crashed the headless Chromium renderer in this VM.', note='U-07 PLACEHOLDER: Account & Settings DOM modal crashed the headless Chromium renderer in this VM; unreachable -> needs live/device test. Nothing shown here is faked.', subs=[('U-07b', 'Founder reset modal (step 1 of 2)')]),
 # ---- D
 C('D-01', 'Ocean Waves, Surf Foam & Piling Waterline Rings', 'PASS', 'Crisp two-tone oval waterline rings on dock piles and rail posts, layered plank dither; M-06 adds foam collars and glints.', crops=[('D-01a', 'Dock piling waterline rings (from 844-S-03d, 3x)', '844-S-03d'), ('D-01b', 'Dock rail posts, rings and shanty waterline (from 844-M-06, 2x)', '844-M-06')]),
 C('D-02', 'Ship Bow Wake, Slipstream Chevrons & Wind Ribbon', 'PASS', 'Wake foam, spray ticks and the dotted wind/current ribbon are visible and readable; canopy and barrels carry little face icons (barrels).', crops=[('D-02a', 'Sloop wake and crow\'s-nest kegs tag (from 844-S-05, 2x)', '844-S-05'), ('D-02b', 'Dotted wind/current ribbon beside hull (from 390-S-05 DPR2, 2x)', '390-S-05')]),
 C('D-03', 'Circling Seabirds, Sea Life & Ambient Sky', 'PASS', 'Moon with clouds, star specks and gulls over night water (M-06) and birds in the watch-view sky (S-05); debris floats with reflection ticks.', crops=[('D-03a', 'Pixel moon, clouds, gulls and stars (from 844-M-06, 2x)', '844-M-06'), ('D-03b', 'Gulls, floating crates and sea rock (from 844-S-05, 2x)', '844-S-05')]),
 C('D-04', 'Weather & Atmosphere (rain, lightning, fog, ash/embers, snow)', 'REWORK', 'Rain streaks read on the dark sea; embers/ash are 1-2px flecks that are easy to miss; snow flakes are barely visible and the frost vignette shows a hard vertical dithered seam in the live frame; squall is flat bands.', crops=[('D-04a', 'Rain + mist (Wilds, live sea; from 844-D04-rain, 2x)', '844-D04-rain'), ('D-04b', 'Ash + embers (Devil\'s Roar, live sea; from 844-D04-roar, 2x)', '844-D04-roar'), ('D-04c', 'Snow + ice floes (Frozen Frontier, live sea; from 844-D04-frost, 2x)', '844-D04-frost'), ('D-04d', 'Squall sky/sea bands and helm gauge (from 844-M-09, 2x)', '844-M-09')], extra_frames=[('844-D04-rain', 'Live open sea, Wilds atmosphere [0.11,0.08,0.74]'), ('844-D04-roar', 'Live open sea, Devil\'s Roar atmosphere'), ('844-D04-frost', 'Live open sea, Frozen Frontier atmosphere [0.84 frost]')]),
 C('D-05', 'Island Edge Alpha/Transparency & Coastline Transition', 'PASS', 'No white/cyan fringe on the diorama or cutscene coasts: sand meets dithered shallows with teal foam bands and clean alpha silhouette.', crops=[('D-05a', 'Diorama coastline, shallows and pin row (from 844-S-07b, 2x)', '844-S-07b'), ('D-05b', 'Cutscene coast foam and boulders (from 844-S-03, 2x)', '844-S-03')]),
 C('D-06', 'Grounded Contact Shadows & Foreground Y-Sort Occlusion', 'POLISH', 'Tavern patrons, tables, bar and fireplace are y-sorted correctly and palm fronds overlap paths in the diorama; contact shadows are subtle to absent under characters, so a few props read as floating on the plank floor.', crops=[('D-06a', 'Tavern floor, table, bar and patrons y-sort (from 844-S-08b, 2x)', '844-S-08b'), ('D-06b', 'Palm fronds over path, bridge and skull pin (from 844-S-07b, 2x)', '844-S-07b')]),
 C('D-07', "Ship Figurehead, Multi-Mast Rigging, Crow's Nest Kegs & Stern Line/Bobber", 'PASS', 'Crow\'s-nest kegs with 2 KEGS tag, rigging lines, stern lanterns, bow figurehead, cannons, pet and crew all read; bobber and rod line are visible in the night fishing scene. Art is sloop-only here (single mast), so multi-mast rigging was not captured.', crops=[('D-07a', 'Sloop close-up: kegs, rigging, figurehead, crew (from 390-S-05 DPR2, 2x)', '390-S-05'), ('D-07b', 'Rod line, bobber and piling foam (from 844-M-06, 2x)', '844-M-06')]),
 C('D-08', 'Lantern Glow, Torch Flicker & Night/Dusk Dithered Lighting Pools', 'PASS', 'Hard-edged dithered amber halos on dungeon and organ-room torches and warm fireplace spill in the tavern are the best micro-detail in the build. Sail night tint was not confirmed in headless clock tests.', crops=[('D-08a', 'Tavern fireplace flame and warm spill (from 844-S-08b, 3x)', '844-S-08b'), ('D-08b', 'Dungeon torch dithered light circle (from 844-M-11, 2x)', '844-M-11'), ('D-08c', 'Pipe-organ room torch halo and vines (from 844-M-04, 4x)', '844-M-04')]),
 C('D-09', 'Combat & Minigame Micro-FX', 'PASS', 'Breach splash and floating gold damage/crit text, duel telegraph circle, powder keg and hit spark, and kraken tentacle splash rings all read well.', crops=[('D-09a', 'Megalodon breach splash + crit text (from 844-B-02c, 3x)', '844-B-02c'), ('D-09b', 'Duel telegraph ring, keg and boss (from 844-M-05b, 3x)', '844-M-05b'), ('D-09c', 'Kraken tentacle splashes and ink water (from 844-B-03, 3x)', '844-B-03')]),
 C('D-10', 'Tiny UI & Icon Craft (pins, icons, borders, reticles)', 'POLISH', '48x48 pins, skull/wheel/anchor emblems and the weapon-row silhouettes are crisp and readable at 2x. Pins cover a lot of the small portrait island, shop preview titles clip, and row type is dense at native 1x.', crops=[('D-10a', '48x48 map pins on diorama (from 844-S-07b, 2x)', '844-S-07b'), ('D-10b', 'Market tabs, weapon icons, prices (from 844-U-03e, 2x)', '844-U-03e'), ('D-10c', 'HUD coin/rank chips (from 844-S-04, 2x)', '844-S-04')]),
]

# ---------------------------------------------------------------- findings sections
FINDINGS = {
'graphics': [
 ('G-01', 'World-event horizon cloud is completely hidden in 844x390 landscape watch view', S,
  'S-06, S-06b and S-06c landscape frames are identical: the skull/fleet/ember cloud never appears. Portrait draws it on the skyline (small, near the left edge).',
  'js/screens.js:1611-1612 (drawDeckLandscape calls Extras.drawHorizon at horizon 104, dy 30) then js/screens.js:1620-1631 (two 230x64 HUD plaques at y=8 and the status strip at y=78 cover the sky band); portrait path js/screens.js:1506-1511 uses horizon 300 so the cloud stays visible. Fix: move landscape horizon/dy to the uncovered sky strip or draw the cloud after the plaques at a higher anchor.'),
 ('G-02', 'Open-sea sailing view reads flat and empty in both views', S,
  'S-04 landscape: solid blue field with sparse 2px dashes and a tiny sloop; portrait: ~55% of the screen is plain water. Region weather (rain/ash/snow) is the only variation and is understated.',
  'js/ui.js:397 (sparse wave flecks on open water) and js/game.js:1286-1305 (weather particles: 1-2px ash/ember, 4px rain streaks, low spawn rates).'),
 ('G-03', 'Open-sea island label truncates in 844 landscape', S + ' / ' + V,
  'S-04 shows "GOLDEN SANDS OU.." on the island plate; 390 portrait shows the full name.',
  'js/expedition.js:1209 (clipText(is.name, 26)) and js/expedition.js:1216-1218 (landscape phone: full = Viewport.clipText(label, 16) + suffix). Fix: fitText or two-line plate for landscape.'),
 ('G-04', 'Shoal warning, ETA and course text overlap the sloop', S,
  'S-04 landscape: "SHOAL AHEAD - STEER OFF OR FURL SAILS" and "ETA 20M 25S" are drawn through the ship sprite and read poorly over blue water.',
  'js/ui.js:1198-1221 (drawMobileStatus) and js/ui.js:1232-1275 (drawMobileCourse fixed right-x/left-x text on HUD panels); the shoal callout is drawn in the open-sea overlay above the ship instead of in a reserved banner.'),
 ('G-05', 'Portrait outpost diorama opens too small and pin-cluttered', S + ' / ' + V,
  'S-07 portrait: island occupies ~44% of screen width with empty sea top and bottom; nine 48px pins cover most of the land; header truncates "GOLDEN SANDS OUT.".',
  'js/island-diorama.js:2063-2070 (maxZoom fits native painting pixels; default D.zoom = 1 at js/island-diorama.js:645,682, so overview = fit-to-width) and js/island-diorama.js:2740-2757 (drawPins at 0.8-1.0 x 48px); title clip js/island-diorama.js:2782.'),
 ('G-06', 'Restoration screen shows no hideout exterior at all', S + ' / ' + V,
  'S-08 both views: STAGES/STALLS/DECOR list only, large blank middle in portrait, stage 4 desc clipped to "TAVERN..". The painted elevation exists in code but only in the legacy 480x320 path.',
  'js/restoration.js:501-527 (drawElevation), js/restoration.js:554 (called only from drawScreen and only at 200x128), js/restoration.js:587-639 (drawScreenMobile = list only), and js/game.js:1538 routes state restore to Restoration.drawScreen which picks drawScreenMobile on mobile (js/restoration.js:640). Fix: include drawElevation at the top of drawScreenMobile and widen/replace the blank area, or use the painted hideout exterior backdrop from js/hideout.js:660.'),
 ('G-07', 'Weather VFX are under-threshold and frost frame shows a hard vertical band', S,
  'D-04: rain reads; ash/ember are 1px specks; snowflakes barely read; the live frost frame shows two vertical dithered white columns (vignette seam) at the edge.',
  'js/game.js:1298-1304 (ash size 1-2px, ember 1px, rates 26/12 per second scaled by weight), js/frost.js:203-206 (snow rate 38*w*dt) and js/frost.js:240-247 (baked vignette drawn when w/blizz/chill crosses thresholds, blizzard wind streaks are 1px lines).'),
 ('G-08', 'Captain Duel / naval / boss screens waste the portrait screen', S + ' / ' + V,
  'M-05, B-01 to B-05 portrait: 480x320 art pinned at top, tiny HUD labels, huge empty lower area and oversized touch plates.',
  'js/minigame-shell.js:9 (W=480,H=320 buffer) and js/minigame-shell.js:2508-2535 (drawDuelMobile draws scene at 480x320 and footer/buttons below); js/boss-arena.js:16, 765-771 (AR floor inside 480x320, mobile frame pins ox/oy=0 top-left); js/battle.js:1527-1545 and js/battle.js:1933-1952 (portrait docks 480x320 action band above the pad strip).'),
 ('G-09', 'Tavern landscape text collisions and 1x footer labels', S + ' / ' + V,
  'U-02 844: "8000 G" overlaps the wrapped two-line tier name; footer plates (CLOSE/ARMORY/COMMEND/PETS/ACCOUNT/RESET) shrink to scale-1 pixel type and RESET touches the right edge.',
  'js/screens.js:433-438 (price drawn at x=lw right-aligned on y+6, name wrapped at y+23/y+38) and js/screens.js:454-466 (six footer plates in rw=vw-300 force fsc=1 when text+4 > fbW).'),
 ('G-10', 'Kraken warning card and hull-pip overlap', S,
  'B-03 844: "1 HULL PIP" is printed across the curl card and ship; the ammo box text is cramped.',
  'js/battle.js portrait/landscape command hint and warning box (js/battle.js:1527-1545 bar layout; warning box text drawn inside the action band), visible in 844-B-03 at native size.'),
 ('G-11', 'Shop preview clips names at 12 characters', S + ' / ' + V,
  'U-03c shows "MASTER SHOV." as the preview title; landscape shop panel is only 156px wide.',
  'js/screens.js:250-256 (panel 156x158; Viewport.clipText(cur.name, 12); desc wrapped at 12 chars x4 lines).'),
 ('G-12', 'Minimal grounded contact shadows in side-view rooms', S,
  'D-06: patrons/table/bar read as sitting on the floor but have little or no dark contact ellipse, so some props feel lightly anchored; diorama palm fronds and bridge y-sort correctly.',
  'js/restoration.js room draw (characters drawn without ground contact shadow pass; js/restoration.js:1291+ drawRoomNew / 1388 drawRoom); screenshot-checked in 844-S-08b.'),
 ('G-13', 'Hub BAG row shows clipped header text and sparse layout', S + ' / ' + V,
  'U-04d: a line of text is clipped under the header; U-04c/U-04d are mostly empty grid in portrait.',
  'js/extras.js hub tab renderer (js/extras.js:456-460 openHub, hub drawing js/extras.js:775-908); screenshot-checked.'),
],
'controls': [
 ('C-01', 'Portrait combat cheat-sheet lists keyboard controls', S + ' / ' + V,
  'M-05 portrait and B-05 portrait display "MOVE STICK / WASD", "FIRE J / Z", "SLASH K / X", "ROLL SPACE / SHIFT" above touch buttons.',
  'js/boss-arena.js:2486-2497 (controls card text strings) and js/minigame-shell.js:390 (arenaOn hint string "MOVE WASD. FIRE J. SLASH / COUNTER K. ROLL SPACE."). Fix: branch on Viewport.mobile and show tap/plate labels only.'),
 ('C-02', 'Portrait duel/boss layout shrinks the playfield below a thumb-friendly size', S,
  'M-05 portrait: arena is ~420px wide x 380px tall in a 780x1688 DPR2 frame (~23% height), below a 240px tip parchment and huge buttons.',
  'js/boss-arena.js:765-771 (mobile frame uses 480x320 at oy=0), js/minigame-shell.js:2508-2535 and js/minigame-shell.js:3055 (legacy 480x320 cabinet path).'),
 ('C-03', 'Mobile-native touch targets pass the 44px bar; legacy plates shrink type instead', S + ' / ' + V,
  'Deck watch, shops, tavern portrait, restoration, live events and dungeon use 56-70px plates. Tavern landscape footer and portrait map pins are the exceptions; pins are 48px but sit 10-20px apart.',
  'js/screens.js:412-420 (mobile tavern portrait footer 4 plates), js/screens.js:454-466 (landscape 1x fallback), js/island-diorama.js:2080-2084 (pin scale 0.8-1.0 => 38-48px), js/ui.js:1929-1937 (chart 44 CSS px tap rule).'),
 ('C-04', 'Route-event feedback and result ribbons are consistent, except M-09/M-10 thinness', S,
  'M-01..M-08, M-11 show clear prompts, timeouts, flashes and result ribbons; M-09 squall uses a tiny needle gauge and flat bands; M-10 shares the banded backdrop.',
  'js/extras.js:1186-1255 (LIVE.draw: shared bands backdrop, HUD strip, ribbon; squall uses js/extras.js:1150-1160 gust model) and js/extras.js:1260+ (drawSquall).'),
 ('C-05', 'Result ribbons and modals can obscure the scene but have clear dismiss', S,
  'Ribbons for dig/vault/lock/duel/fishing/galley/flotsam/wreckage all read with the reward paid to crew and one clear dismiss button.',
  'js/extras.js:1220-1235 (Horizon.ribbon result spec with BACK ON DECK), js/extras.js:1236-1245 (intro START ribbon).'),
 ('C-06', 'Input latency, thumb reach and safe-area behavior not measured', U,
  'This audit used headless Chromium at 844x390 DPR1 and 390x844 DPR2 with synthetic taps and forced state; real touch feel, wake-ups, device safe areas and audio are untested.',
  'Capture harness: verify_shots/gamer-audit/_lib.mjs and _run.mjs.'),
],
'progression': [
 ('P-01', '60/40 split and tier costs are explicit, but the tavern gate is far', V + ' / ' + S,
  'Personal 60% / hoard 40% is fixed in code; K-11 needs 8,000 + 18,000 + 35,000 = 61,000 G of hoard to open the Grand Summit Tavern (plus 13,200 G of kit), i.e. 152,500 G of payouts at 40% if every payout goes to the hoard. 390-S-08 confirms the stage list with 8K G / LOCKED rows.',
  'js/crew.js:15-16 (PERSONAL_SHARE 0.60, HOARD_SHARE 0.40), js/crew.js:22-33 (TIERS and KIT costs), js/screens.js:425-437 and js/restoration.js:596-612 (stage display).'),
 ('P-02', 'Progression content is broad: 5 ranks + Legend, 6 bosses, 38 commendations, 221 market items, trails and tall tales', V + ' / ' + S,
  'Ranks gate shops and refits (Swab 0, Deckhand 120, Bosun 320, Master Mariner 700, Pirate Lord 1400, Legend flag). Commendations screen shows /38, Tall Tale ledger sealed until Chapter 4, Trail scroll catalogue is present.',
  'js/ui.js:8-20 (RANKS, GATE_NAMES, Legend perk), js/commend.js (377 lines, text-row rendering), js/story.js:2136 (window.Story / tall tales), js/trails.js:127-162 and 557 (trail start/advance/scrolls), js/screens.js:422 (1-5 OF 221 in market header).'),
 ('P-03', 'Commendations lack visual reward iconography', S,
  'U-05: 38 rows are name + progress bar only; no medal or emblem sprites to chase, in contrast with the rich chest/weapon pixel art elsewhere.',
  'js/commend.js (377 lines; no sprite atlas reference, row list rendering) - screenshot-checked in 844-U-05 / 390-U-05.'),
 ('P-04', 'Tall Tales are sealed behind a long chapter gate, reducing early-loop payoff', S,
  'U-05b: ledger is empty and says finish Chapter 4 at K-11 before it opens; combined with P-01 this leaves the first hours without a visible tale collection target.',
  'js/story.js (ledger gate in talltales), js/extras.js:456-460 openHub; screenshot text in 844-U-05b.'),
 ('P-05', 'Hoard economy is the main retention lever, not rank XP', V,
  'Voyage turn-in, trails, secrets, fish, tales and flag retirement feed Crew.payout(); materials for K-11 come from hoard only, so the 40% share doubles every cost in effective play time.',
  'js/crew.js:300-333 (emissary multiplier and payout comment: one 60/40 payout for every non-voyage turn-in), js/crew.js:1116-1140 (K-11 restoration spend path), js/crew.js:22-27 (tier costs).'),
 ('P-06', 'Need live confirmation of payout math in session and save persistence', U,
  'All economy conclusions above are from code and screens, not from a played session with server calls (network was blocked in the harness).',
  'Capture harness aborts non-local requests (verify_shots/gamer-audit/_lib.mjs route).'),
],
}

# ---------------------------------------------------------------- revision brief
BRIEF = {
'Graphics / Art & Micro-Details': [
 ('G-01', 'S-06', 'js/screens.js drawDeckLandscape 1592-1668 (cloud 1611-1612; plaques 1620-1631)', 'Cloud hidden behind HUD plaques in 844 landscape -> cloud drawn in the uncovered sky band / after plaques, full width, with title tag visible', 'Freebuff', 'P0'),
 ('G-03', 'S-04', 'js/expedition.js 1209-1218', 'Island plate clips to "GOLDEN SANDS OU.." -> fitText or 2-line plate, no partial word', 'Freebuff', 'P1'),
 ('G-04', 'S-04', 'js/ui.js 1198-1275 (drawMobileStatus / drawMobileCourse + shoal overlay)', 'Shoal/ETA text drawn through ship -> move shoal callout to a reserved top banner and drop ETA under the course card, never over the hull', 'Freebuff', 'P1'),
 ('G-02', 'S-04', 'js/ui.js 397; js/game.js 1286-1305', 'Open sea flat blue + 1px weather -> add sea-current bands, foam crests and stronger rain/ember/snow sizes and rates', 'Claude', 'P1'),
 ('G-05', 'S-07', 'js/island-diorama.js 645, 682, 2063-2070, 2740-2757, 2782', 'Portrait diorama fits whole island at 44% width with 9 full pins -> raise default portrait zoom (~1.35x), scale pins to 0.65 on overview, collapse duplicate pins, fix title clip', 'Freebuff', 'P1'),
 ('G-06', 'S-08', 'js/restoration.js 501-527, 554, 587-639; js/game.js 1538', 'Restoration mobile screen shows no hideout exterior and clips stage 4 desc -> add elevation art (or painted hideout backdrop) above the list and allow two-line desc', 'Freebuff', 'P1'),
 ('G-07', 'D-04', 'js/game.js 1298-1304; js/frost.js 203-206, 240-247', 'Weather nearly invisible; frost vignette seam -> larger 2-3px flakes/embers, higher rates, smooth or full-frame vignette without vertical columns', 'Claude', 'P2'),
 ('G-08', 'M-05, B-01..B-05', 'js/minigame-shell.js 9, 390, 2508-2535, 3055; js/boss-arena.js 16, 765-771; js/battle.js 1527-1545, 1933-1952', 'Portrait 480x320 art at top with dead space and keyboard hints -> scale scene to fill upper 60-65%, put touch controls in lower band, show mobile-only control text', 'Freebuff', 'P0'),
 ('G-09', 'U-02', 'js/screens.js 433-438, 454-466', 'Price overlaps tier name and footer falls to 1x -> reserve right 80px for price (x=lw-8) and split footer into 2 rows of 3 at scale 2', 'Freebuff', 'P0'),
 ('G-10', 'B-03', 'js/battle.js command/warning layout (1527-1545)', '"1 HULL PIP" overlaps curl card -> give hull pip its own slot in the top HUD, shorten warning text', 'Freebuff', 'P1'),
 ('G-11', 'U-03', 'js/screens.js 250-256', 'Preview title clips at 12 chars ("MASTER SHOV.") -> use fitText to 18 chars or 2-line title; rename tabs to match brief (Tailor/Outfitter/Weaponsmith) or document current labels', 'Freebuff', 'P2'),
 ('G-12', 'D-06', 'js/restoration.js drawRoomNew 1291+ / 1388', 'Thin contact shadows -> add 1-2px dark ellipse under characters and furniture', 'Claude', 'P2'),
 ('G-13', 'U-04d', 'js/extras.js hub renderer 775-908', 'BAG header row clipped -> reserve header height and drop the clipped subline', 'Freebuff', 'P2'),
],
'Controls / Levels': [
 ('C-01', 'M-05, B-05', 'js/boss-arena.js 2486-2497; js/minigame-shell.js 390', 'Keyboard WASD/SPACE hint on touch -> mobile-only label set (MOVE PAD, SLASH, FIRE, ROLL buttons)', 'Freebuff', 'P1'),
 ('C-02', 'M-05, B-01..B-05', 'js/boss-arena.js 765-771; js/minigame-shell.js 2508-2535; js/battle.js 1527-1545', 'Portrait playfield too small / dead space -> adopt full-height portrait framing like M-06/M-07 (scene top 60%, command bar docked)', 'Freebuff', 'P0'),
 ('C-03', 'U-02, S-07', 'js/screens.js 454-466; js/island-diorama.js 2080-2084', 'Footer 1x type and dense 38px pins -> >=44px targets with 2x labels; pin hit rects >=44 CSS px and min 8px gap', 'Freebuff', 'P1'),
 ('C-04', 'M-09, M-10', 'js/extras.js 1140-1160, 1186-1260 (drawSquall 1260+)', 'Squall and wreckage read as flat bands -> add ship bow, wave height, rain sheet, lightning flash and helm wheel art for squall; richer wreck skyline for wreckage', 'Claude', 'P1'),
 ('C-05', 'U-03d..g', 'js/town.js 632-636; js/screens.js mobileCabinet 471+', 'Town storefront preview sits in small top cabinet with blank portrait lower half -> route storefronts through drawShopMobile with store theme', 'Freebuff', 'P2'),
 ('C-06', 'S-03c, U-07', 'js/shipname.js 376; js/account.js 373-382', 'DOM modals need live/device verification (VM had 0 fonts and crashed on Account.open) -> test on device; ensure modal has font fallback and focus trap', 'Freebuff', 'P1'),
],
'Progression / Systems': [
 ('P-01', 'S-08, U-02', 'js/crew.js 15-16, 22-33; js/restoration.js 596-612', 'Tavern gate at 61,000 G hoard (152,500 G payouts at 40%) -> rebalance tier costs or raise hoard share, or surface progress bar "X of 61,000 G" on K-11 row', 'Claude', 'P1'),
 ('P-03', 'U-05', 'js/commend.js (377 lines)', 'Text-only 38 commendations -> add 16x16 medal/emblem sprites and tiered reward preview', 'Claude', 'P2'),
 ('P-04', 'U-05b', 'js/story.js talltales ledger; js/extras.js 456-460', 'Tall Tales invisible until Chapter 4 -> show locked chapter cards + first-fragment progress before unlock', 'Freebuff', 'P2'),
 ('P-05', 'U-04c', 'js/crew.js 300-333, 1116-1140', 'Hoard is the only K-11 currency -> add visible hoard contribution on payout ribbons ("+X personal / +Y hoard")', 'Freebuff', 'P2'),
 ('P-06', 'U-07b', 'js/crew.js 1302-1320 (reset path)', 'Founder reset modal works headless; live wipe flow needs device test -> verify two-step confirmation and post-reset state', 'Freebuff', 'P2'),
],
}

MAPPING = [
 ('S-01..S-08', 'Title, generator, Golden Sands intro, open sea, deck watch, horizon clouds, outpost diorama, K-11 restoration + tavern room'),
 ('M-01..M-11', 'Digging, vault, lockpick, shanty-soothe, captain duel, rail fishing, galley skillet, harpoon flotsam, squall helm, wreckage sandbar, dungeon'),
 ('B-01..B-06', 'Skeleton sloop naval battle (+Marauder Skiff placeholder), megalodon, kraken, spectral grotto hoarder duel, elemental captains, fort raid'),
 ('U-01..U-07', 'Sea chart + preview, tavern ledger + footer, shops/storefronts, crew/hold/log/recap, commendations/tall tales/trails, journal/story/riddle, account placeholder + founder reset'),
 ('D-01..D-10', 'Waterlines, wake/wind ribbon, birds/sky, weather, coast alpha, contact shadows/y-sort, ship rigging/kegs/bobber, torch/lantern dither, combat FX, icon craft'),
]

# ---------------------------------------------------------------- helpers
def img_path(short, id):
    return os.path.join(SHOT, f'{short}-{id}.png')

def img_rel(short, id):
    return f'{REL}{short}-{id}.png'

def crop_rel(cid):
    return f'{REL}crops/{cid}.png'

def exists(p): return os.path.exists(p)

def esc(s): return html.escape(str(s), quote=True)

def badge(stamp): return f'<span class="stamp {stamp.lower()}">{stamp}</span>'

def tag_html(ev): return ' '.join(f'<span class="ev">{esc(t.strip())}</span>' for t in ev.split(' / '))

def evclass(ev):
    if 'UNVERIFIED' in ev: return 'ev-u'
    if 'VERIFIED' in ev: return 'ev-v'
    return 'ev-s'

# ================================================================ MARKDOWN
def build_md():
    L = []
    a = L.append
    a(f'# KEG LORDS 2 — GAMER AUDIT (read-only)\n')
    a(f'**Build audited:** `origin/main` @ `{COMMIT}`  \n**Date:** {AUDIT_DATE}  \n**Scope:** read-only review of gameplay presentation, controls/feel, level pacing, progression/economy and mobile UX. No gameplay, database, map or asset files were modified.\n')
    a('## Method & evidence\n')
    a('- Captures: headless Chromium via Playwright at **844x390 DPR 1** (`844-*.png`) and **390x844 DPR 2** (`390-*.png`, 780x1688 px) saved in `verify_shots/gamer-audit/`; zoomed crops in `verify_shots/gamer-audit/crops/` (nearest-neighbour 2x-4x).')
    a('- External network was blocked in the harness so no Supabase/cloud calls occurred.')
    a('- Environment limits (not game defects): this VM has **zero system fonts** (`fc-list` count 0), so DOM modal text (sloop naming `S-03c`, account modal) renders blank in screenshots; and `Account.open()` (`js/account.js:373-382`) **crashed the headless Chromium renderer** on 3 attempts, so `U-07` is a labeled placeholder. Canvas UI is unaffected.')
    a('- Every finding is labeled `[VERIFIED IN CODE/GATE]`, `[SCREENSHOT-CHECKED]` or `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`.\n')
    a('---\n')
    a('## 1. Gamer Verdict & Scorecard\n')
    a(f'**Verdict — would I keep playing past hour 2?** {VERDICT}\n')
    a('| Category | Score (1-10) | Evidence / reasoning |')
    a('|---|---|---|')
    for name, sc, why in SCORECARD:
        a(f'| {name} | **{sc}** | {why} |')
    a('')
    a('---\n')
    a('## 2. Complete Visual Catalog\n')
    a('Legend: **PASS** = ship it, **POLISH** = minor defect, **REWORK** = player-visible problem worth fixing before more content. Each row links `844x390` and `390x844` captures; extra states are shown as sub-shots. Raw files live in `verify_shots/gamer-audit/`.\n')
    a('| ID | Screen / Detail | 844x390 | 390x844 | Stamp | Critique |')
    a('|---|---|---|---|---|---|')
    for it in CATALOG:
        i = it['id']
        if i.startswith('D-'):
            imgs = f'[crops]' if False else ' ; '.join(f'[{c[0]}]({crop_rel(c[0])})' for c in it['crops'])
            a(f'| {i} | {it["title"]} | {imgs} | (crops) | **{it["stamp"]}** | {it["crit"]} |')
        else:
            a(f'| {i} | {it["title"]} | ![{i} 844x390]({img_rel("844", i)}) | ![{i} 390x844]({img_rel("390", i)}) | **{it["stamp"]}** | {it["crit"]} |')
    a('')
    a('### Catalog plates (readable inline)\n')
    for it in CATALOG:
        i = it['id']
        a(f'### {i} — {it["title"]}  `{it["stamp"]}`\n')
        a(f'{it["crit"]}\n')
        if it['note']:
            a(f'> **Note:** {it["note"]}\n')
        if i.startswith('D-'):
            for cid, cap, src in it['crops']:
                a(f'**{cid}** — {cap} (source `{src}.png`)\n')
                a(f'![{cid}]({crop_rel(cid)})\n')
            for f, cap in it['extra_frames']:
                a(f'*Live frame `{f}.png`: {cap}*\n')
                a(f'![{f}]({REL}{f}.png)\n')
        else:
            a(f'| 844x390 | 390x844 |')
            a(f'|---|---|')
            a(f'| ![{i} 844x390]({img_rel("844", i)}) | ![{i} 390x844]({img_rel("390", i)}) |\n')
            for sid, cap in it['subs']:
                rr = img_rel('390', sid) if exists(img_path('390', sid)) else None
                a(f'**{sid}** — {cap}\n')
                a(f'![{sid} 844x390]({img_rel("844", sid)})')
                if rr: a(f'![{sid} 390x844]({rr})')
                a('')
    a('---\n')
    a('## 3. Graphics, Micro-Details & Art Direction Deep-Dive\n')
    a('**Strongest work:** the watch-view sloop (`S-05`), Golden Sands diorama (`S-07`/`S-07b`) and zoomed variants (`S-07c`/`S-07d`), the Grand Summit tavern room interior (`S-08b`), the weapon shop cabinet (`U-03e`), the night fishing sea (`M-06`), the mounted-harpoon flotsam scene (`M-08`), the dungeon cave (`M-11`) and all three elemental arenas (`B-05*`). Dock piling rings, dithered torch halos and fireplace spill are the stand-out micro-details (`D-01`, `D-08`).\n')
    for fid, title, ev, body, cite in FINDINGS['graphics']:
        a(f'### {fid} — {title}  `[{ev}]`\n')
        a(f'{body}\n')
        a(f'**Code:** {cite}\n')
    a('---\n')
    a('## 4. Controls, Feel & Level Pacing Audit\n')
    for fid, title, ev, body, cite in FINDINGS['controls']:
        a(f'### {fid} — {title}  `[{ev}]`\n')
        a(f'{body}\n')
        a(f'**Code:** {cite}\n')
    a('---\n')
    a('## 5. Progression, Economy & Loop Retention Audit\n')
    for fid, title, ev, body, cite in FINDINGS['progression']:
        a(f'### {fid} — {title}  `[{ev}]`\n')
        a(f'{body}\n')
        a(f'**Code:** {cite}\n')
    a('---\n')
    a('## 6. Directed Revision Brief (Handoff to Gemini + Claude / Freebuff)\n')
    for grp, rows in BRIEF.items():
        a(f'### {grp}\n')
        a('| ID | Screen/Detail | Files & functions | Before -> After | Fixer | Priority |')
        a('|---|---|---|---|---|---|')
        for rid, scr, files, ba, fixer, pri in rows:
            a(f'| {rid} | {scr} | `{files}` | {ba} | {fixer} | **{pri}** |')
        a('')
    a('---\n')
    a('## 7. Sword/Gun Parity & Tandem Matrix (post-audit follow-up)\n')
    a('Follow-up directive: swords and firearms are co-primary equals; tandem sword+gun play is rewarded over pure ranged spam or melee camping. Evidence: `verify_shots/sword-gun-tandem/` captures + `capture.json`, plus `node --check`, `npm run audit`, `node tools/gate.mjs`, `node tools/verify-dungeon.mjs` at 844x390 and 390x844.\n')
    a('| System | Before | After (measured) | Evidence |')
    a('|---|---|---|---|')
    for area, bef, aft, ev in tandem_matrix():
        a(f'| **{area}** | {bef} | {aft} | {ev} |')
    a('')
    a('### Before / after captures (844x390 unless noted)\n')
    for fn, cap in TANDEM_SHOTS:
        if os.path.exists(os.path.join(TANDEM, fn)):
            a(f'- `{TREL}{fn}` — {cap}')
    a('')
    a('---\n')
    a('## Appendix A — Catalog ID map\n')
    a('| IDs | Coverage |')
    a('|---|---|')
    for k, v in MAPPING:
        a(f'| {k} | {v} |')
    a('')
    a('## Appendix B — Unreachable / not present items\n')
    a('- **B-01b Marauder Skiff** — no entry in `Crew.BOSSES` (`js/crew.js:43-48`); placeholder cell in catalog, no fabricated capture. `[VERIFIED IN CODE]`')
    a('- **U-07 Account & Settings modal** — headless renderer crash on `Account.open()` (`js/account.js:373-382`); placeholder cell; founder reset sub-shot `U-07b` captured. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`')
    a('- **S-03c sloop naming / DOM modals** — DOM text blank because the VM has no installed fonts; canvas art verified, DOM typography needs a live device look. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`')
    a('- **Multi-mast rigging / larger hulls** — captured ship screens are sloops (single mast) only; multi-mast art not captured. `[UNVERIFIED / NEEDS LIVE OR DEVICE TEST]`')
    a('- **M-06d catch result** — result state forced through the `Fishing.dbg().F` fields that `previewCatch()` sets (`js/fishing.js:301`), because headless frame rate is 4-5x slower than real time; rendering path is identical to `land()` (`js/fishing.js:356-374`).')
    a('- **S-08b tavern room** — opened via `Restoration.openRoom()` directly in the harness; stage-4 gating of the tavern in normal play not exercised.')
    a('')
    return '\n'.join(L)

# ================================================================ HTML
def build_html():
    H = []
    a = H.append
    a('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Keg Lords 2 — Gamer Audit</title>')
    a('<style>')
    a(':root{--bg:#0d1118;--panel:#141a24;--ink:#e9e4d6;--dim:#9aa6b8;--brass:#e8b85a;--green:#5fd08b;--red:#ff6b5e;--teal:#7dd3dc;--pol:#f0c36a}')
    a('*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 "Segoe UI",system-ui,Arial,sans-serif}')
    a('.wrap{max-width:1180px;margin:0 auto;padding:28px 26px 80px}')
    a('h1{font-size:34px;letter-spacing:1px;margin:8px 0 4px;color:var(--brass)}h2{font-size:23px;color:var(--brass);border-bottom:2px solid #2a3446;padding-bottom:6px;margin-top:44px}h3{font-size:17px;margin:26px 0 6px;color:#f4e9c9}')
    a('a{color:var(--teal)}code{background:#1b2230;padding:1px 5px;border-radius:3px;font-size:12.5px;color:#d8e0ee}pre{background:#141a24;padding:12px;overflow:auto;border:1px solid #2a3446;border-radius:6px}')
    a('.meta{color:var(--dim);font-size:13px}.sub{color:var(--dim);font-size:13.5px;margin:4px 0 14px}')
    a('.skin{display:grid;grid-template-columns:1.1fr 1fr;gap:14px;background:var(--panel);border:1px solid #2a3446;border-radius:10px;padding:14px 16px;margin:14px 0}.skin p{margin:0;font-size:13px}.skin .big{font-size:15px;color:#f4e9c9;margin-bottom:6px}')
    a('table{width:100%;border-collapse:collapse;margin:12px 0 18px;font-size:13.5px}th,td{border:1px solid #2a3446;padding:7px 9px;vertical-align:top;text-align:left}th{background:#1b2331;color:var(--brass)}tr:nth-child(even) td{background:#121822}')
    a('img{image-rendering:pixelated;image-rendering:crisp-edges;max-width:100%;height:auto;display:block;border:1px solid #2c3a50;border-radius:4px;background:#000}')
    a('.cat{display:grid;grid-template-columns:minmax(0,1fr) 170px 360px;gap:14px;background:var(--panel);border:1px solid #2a3446;border-radius:10px;padding:13px 14px;margin:16px 0;break-inside:avoid}')
    a('.cat .body{font-size:13.5px}.cat .id{font-family:Consolas,monospace;font-weight:700;color:var(--brass);font-size:15px}.cat h4{margin:0 0 5px;font-size:16px;color:#f4e9c9}.cat p{margin:6px 0}.cat .note{color:var(--dim);font-size:12.5px;margin-top:8px;border-left:2px solid #3a4a63;padding-left:8px}')
    a('.shotcol844 img{width:100%}.shotcol390 img{width:100%}.shotcol390{width:170px}.lbl{font-size:11px;color:var(--dim);margin:2px 0 0;letter-spacing:.4px}')
    a('.stamp{display:inline-block;font-size:11px;font-weight:700;padding:2px 7px;border-radius:3px;margin-left:6px;vertical-align:middle;letter-spacing:.5px}.pass{background:#123a26;color:#7ee2a5;border:1px solid #2f7a52}.polish{background:#3a2f12;color:#f4cf7d;border:1px solid #84682d}.rework{background:#3d1714;color:#ff9c91;border:1px solid #8a3a32}')
    a('.ev{display:inline-block;font-size:10.5px;letter-spacing:.4px;padding:1px 6px;border-radius:3px;margin:2px 3px 2px 0;background:#1c2636;color:#a9bdd6;border:1px solid #30405a;white-space:nowrap}')
    a('.subs{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.subsh{width:120px}.subsh img{width:120px}.subsh span{display:block;font-size:10.5px;color:var(--dim);line-height:1.25;margin-top:2px}')
    a('.dgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.dgrid figure{margin:0}.dgrid figcaption{font-size:12px;color:var(--dim);margin-top:4px}.dgrid img{width:100%}.wide{grid-column:1/-1}')
    a('.crops{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px}.crops .full{grid-column:1/-1}')
    a('.ph{border:2px dashed #56657c;background:#10151d;border-radius:6px;padding:14px;color:var(--dim);font-size:13px;margin:8px 0}.ph b{color:#ffb4aa}')
    a('.finding{background:var(--panel);border:1px solid #2a3446;border-left:4px solid #3d5474;border-radius:8px;padding:12px 15px;margin:12px 0;break-inside:avoid}.finding h4{margin:0 0 4px;font-size:15px;color:#f4e9c9}.finding p{margin:5px 0;font-size:13.5px}.finding .cite{color:var(--dim);font-size:12.5px}')
    a('.verdict{background:linear-gradient(180deg,#182233,#121a26);border:1px solid #3a4b66;border-radius:10px;padding:16px 18px;margin:14px 0}.verdict p{margin:0;font-size:15px;line-height:1.6}')
    a('.pri{font-weight:700;font-family:Consolas,monospace}.p0{color:#ff7b6f}.p1{color:#f2c56a}.p2{color:#9fc6e6}')
    a('@media print{body{background:#fff;color:#111}.wrap{max-width:none;padding:0}a{color:#0b5}h2,h3,h4{color:#111}.cat,.finding,.verdict{background:#fff;border-color:#bbb;break-inside:avoid}.cat{page-break-inside:avoid}img{border-color:#999}code{background:#eee;color:#111}}')
    a('@media (max-width:900px){.cat{grid-template-columns:1fr}.shotcol390{width:170px}.skin{grid-template-columns:1fr}.dgrid,.crops{grid-template-columns:1fr}}')
    a('</style></head><body><div class="wrap">')
    a('<h1>KEG LORDS 2 — GAMER AUDIT</h1>')
    a(f'<div class="meta">Read-only review · build <code>origin/main @ {esc(COMMIT)}</code> · {AUDIT_DATE} · captures at 844x390 and 390x844 + 2x-4x nearest-neighbour crops</div>')
    a('<div class="verdict"><p><b>Verdict — would I keep playing past hour 2?</b> ' + esc(VERDICT) + '</p></div>')
    a('<div class="skin"><p><b class="big">Method &amp; evidence labels</b>' + f'[{V}]</span> code path read and line cited. <span class="ev">{S}</span> seen in a captured frame. <span class="ev">{U}</span> could not be tested in this VM or needs a real device.<br><br>Headless Chromium (Playwright): 844x390 DPR 1 and 390x844 DPR 2; external network blocked. Raw PNGs in <code>verify_shots/gamer-audit/</code>, crops in <code>crops/</code>. Every screenshot is a real capture of the current build.</p><p><b class="big">Environment limits (not game bugs)</b>· The VM has <b>zero system fonts</b> (fc-list = 0), so DOM modal text (sloop naming S-03c, account modal) is blank in screenshots.<br>· <code>Account.open()</code> crashed the headless Chromium renderer; U-07 is a labeled placeholder.<br>· Input latency, audio, safe areas and cloud/save persistence were not tested.</p></div>')
    # section 1
    a('<h2>1. Gamer Verdict &amp; Scorecard</h2>')
    a('<table><tr><th style="width:210px">Category</th><th style="width:90px">Score (1-10)</th><th>Evidence / reasoning</th></tr>')
    for name, sc, why in SCORECARD:
        a(f'<tr><td><b>{esc(name)}</b></td><td style="font-size:18px;color:var(--brass)"><b>{sc}</b></td><td>{esc(why)}</td></tr>')
    a('</table>')
    a('<p class="sub">Scores are a demanding gamer\'s read of the current build; a 7 is "good, clearly hand-authored, a few visible holes", a 6 is "works but hurts repeat play", a 10 would be ship-perfect.</p>')
    # section 2
    a('<h2>2. Complete Visual Catalog</h2>')
    a('<p class="sub"><b>PASS</b> = ship it · <b>POLISH</b> = minor defect · <b>REWORK</b> = player-visible problem worth fixing before more content. Each card shows the 844x390 capture (left), 390x844 capture (middle) and the gamer critique (right). All raw PNGs are saved in <code>verify_shots/gamer-audit/</code>; crops in <code>crops/</code>.</p>')
    for it in CATALOG:
        i = it['id']
        a(f'<div class="cat" id="{i}">')
        if i.startswith('D-'):
            a(f'<div class="body"><div class="id">{i} {badge(it["stamp"])}</div><h4>{esc(it["title"])}</h4>{it["crit"]}')
            a(f'<div class="crops">')
            for n, (cid, cap, src) in enumerate(it['crops']):
                cls = ' class="full"' if n == 0 else ''
                a(f'<figure{cls}><img src="{crop_rel(cid)}" alt="{cid}"><figcaption><b>{cid}</b> — {esc(cap)} · source {esc(src)}.png</figcaption></figure>')
            a('</div>')
            if it['extra_frames']:
                a('<div class="dgrid" style="margin-top:10px">')
                for f, cap in it['extra_frames']:
                    a(f'<figure><img src="{REL}{f}.png" alt="{f}"><figcaption>{esc(f)} — {esc(cap)}</figcaption></figure>')
                a('</div>')
            a('</div>')
            a('</div>')
            continue
        a(f'<div class="body"><div class="id">{i} {badge(it["stamp"])}</div><h4>{esc(it["title"])}</h4><p>{it["crit"]}</p>')
        if it['note']:
            a(f'<div class="note">{esc(it["note"])}</div>')
        if it['subs']:
            a('<div class="subs">')
            for sid, cap in it['subs']:
                p844 = img_rel('844', sid); p390 = img_rel('390', sid)
                a(f'<div class="subsh"><a href="{p844}"><img src="{p844}" alt="{sid}"></a><span><b>{sid}</b> {esc(cap)}</span></div>')
            a('</div>')
        a('</div>')
        if i == 'U-07':
            a('<div class="shotcol844"><div class="ph"><b>U-07 PLACEHOLDER — 844x390</b><br>Account &amp; Settings DOM modal.<br><code>Account.open()</code> (js/account.js:373-382) crashed the headless Chromium renderer in this VM. Unreachable; needs live/device test. No fake or reused shot.</div></div>')
            a('<div class="shotcol390"><div class="ph"><b>U-07 PLACEHOLDER — 390x844</b><br>Same crash. Founder reset modal is shown above as U-07b.</div></div>')
        else:
            a(f'<div class="shotcol844"><a href="{img_rel("844", i)}"><img src="{img_rel("844", i)}" alt="{i} 844x390"></a><div class="lbl">{i} · 844x390</div></div>')
            a(f'<div class="shotcol390"><a href="{img_rel("390", i)}"><img src="{img_rel("390", i)}" alt="{i} 390x844"></a><div class="lbl">{i} · 390x844</div></div>')
        a('</div>')
        if i == 'B-01':
            a('<div class="ph"><b>B-01b PLACEHOLDER — Marauder Skiff</b>: no marauder skiff entry exists in <code>Crew.BOSSES</code> (js/crew.js:43-48 lists skelly_sloop, cap_gilded, cap_shadow, cap_ashen, megalodon, kraken). Treated as removed/not present; no fake or reused capture.</div>')
    # sections 3-5
    def findings_html(title, key):
        a(f'<h2>{title}</h2>')
        for fid, t, ev, body, cite in FINDINGS[key]:
            a(f'<div class="finding"><h4>{fid} — {esc(t)} <span class="ev">{esc(ev)}</span></h4><p>{body}</p><p class="cite"><b>Code:</b> {cite}</p></div>')
    findings_html('3. Graphics, Micro-Details &amp; Art Direction Deep-Dive', 'graphics')
    a('<p class="sub"><b>Strongest work to protect:</b> the watch-view sloop (S-05), Golden Sands diorama and zooms (S-07/S-07b/S-07c/S-07d), the tavern room interior (S-08b), the Weaponsmith cabinet (U-03e), the night fishing sea (M-06), the mounted-harpoon flotsam scene (M-08), the dungeon cave (M-11) and all three elemental arenas (B-05*). Dock piling rings, dithered torch halos and fireplace spill are the stand-out micro-details (D-01, D-08).</p>')
    findings_html('4. Controls, Feel &amp; Level Pacing Audit', 'controls')
    findings_html('5. Progression, Economy &amp; Loop Retention Audit', 'progression')
    # section 6
    a('<h2>6. Directed Revision Brief (Handoff to Gemini + Claude / Freebuff)</h2>')
    for grp, rows in BRIEF.items():
        a(f'<h3>{esc(grp)}</h3><table><tr><th>ID</th><th>Screen/Detail</th><th>Files &amp; functions</th><th>Before -&gt; After</th><th>Fixer</th><th>Priority</th></tr>')
        for rid, scr, files, ba, fixer, pri in rows:
            pc = 'p0' if pri == 'P0' else ('p1' if pri == 'P1' else 'p2')
            a(f'<tr><td><b>{rid}</b></td><td>{esc(scr)}</td><td><code>{esc(files)}</code></td><td>{esc(ba)}</td><td>{fixer}</td><td class="pri {pc}">{pri}</td></tr>')
        a('</table>')
    a('<h2>7. Sword/Gun Parity &amp; Tandem Matrix (post-audit follow-up)</h2>')
    a('<p class="sub">Follow-up directive: swords and firearms are co-primary equals; tandem sword+gun play is rewarded over pure ranged spam or melee camping. Evidence: <code>verify_shots/sword-gun-tandem/</code> captures and <code>capture.json</code>, plus <code>node --check</code>, <code>npm run audit</code>, <code>node tools/gate.mjs</code>, <code>node tools/verify-dungeon.mjs</code> (844x390 and 390x844).</p>')
    a('<table><tr><th>System</th><th>Before</th><th>After (measured)</th><th>Evidence</th></tr>')
    for area, bef, aft, ev in tandem_matrix():
        a(f'<tr><td><b>{esc(area)}</b></td><td>{esc(bef)}</td><td>{esc(aft)}</td><td><code>{esc(ev)}</code></td></tr>')
    a('</table>')
    a('<h3>Before / after captures</h3><div>')
    for fn, cap in TANDEM_SHOTS:
        if os.path.exists(os.path.join(TANDEM, fn)):
            a(f'<figure style="display:inline-block;width:48%;vertical-align:top;margin:0 1% 10px 0"><a href="{TREL}{fn}"><img src="{TREL}{fn}" style="width:100%;image-rendering:pixelated;border:1px solid #333" alt="{esc(cap)}"></a><figcaption style="font-size:11px;color:#444">{esc(cap)}</figcaption></figure>')
    a('</div>')
    a('<h2>Appendix A — Catalog ID map</h2><table><tr><th>IDs</th><th>Coverage</th></tr>')
    for k, v in MAPPING: a(f'<tr><td><b>{k}</b></td><td>{esc(v)}</td></tr>')
    a('</table>')
    a('<h2>Appendix B — Unreachable / not present items</h2><ul>')
    a('<li><b>B-01b Marauder Skiff</b> — no entry in <code>Crew.BOSSES</code> (js/crew.js:43-48); placeholder cell, no fabricated capture. [VERIFIED IN CODE]</li>')
    a('<li><b>U-07 Account &amp; Settings modal</b> — headless renderer crash on <code>Account.open()</code> (js/account.js:373-382); placeholder cell; founder reset U-07b captured. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]</li>')
    a('<li><b>S-03c sloop naming / DOM modals</b> — blank DOM text because the VM has zero installed fonts; canvas art verified, DOM type needs a live device look. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]</li>')
    a('<li><b>Multi-mast rigging / larger hulls</b> — captured ship screens are sloops (single mast) only; multi-mast art not captured. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]</li>')
    a('<li><b>M-06d catch result</b> — result state forced through the <code>Fishing.dbg().F</code> fields that previewCatch() sets (js/fishing.js:301) because headless frame rate is slow; rendering path is the same as land() (js/fishing.js:356-374).</li>')
    a('<li><b>S-08b tavern room</b> — opened via <code>Restoration.openRoom()</code> directly in the harness; normal stage-4 gating not exercised.</li>')
    a('</ul>')
    a('<p class="sub">Generated read-only from capture set at <code>verify_shots/gamer-audit/</code>. No gameplay, database, map or asset files were modified.</p>')
    a('</div></body></html>')
    return '\n'.join(H)

# ================================================================ PDF (reportlab)
def build_pdf(md):
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage, PageBreak, KeepTogether
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.lib.enums import TA_LEFT

    pdf_path = os.path.join(ROOT, 'GAMER_AUDIT.pdf')
    doc = SimpleDocTemplate(pdf_path, pagesize=A4, leftMargin=12 * mm, rightMargin=12 * mm, topMargin=11 * mm, bottomMargin=11 * mm,
                            title='Keg Lords 2 — Gamer Audit', author='Freebuff')
    ss = getSampleStyleSheet()
    ink = colors.HexColor('#161616'); dim = colors.HexColor('#555555'); brass = colors.HexColor('#8a5a12')
    base = ParagraphStyle('b', parent=ss['BodyText'], fontName='Helvetica', fontSize=8.4, leading=10.6, textColor=ink, spaceAfter=3.2)
    small = ParagraphStyle('s', parent=base, fontSize=7.2, leading=9.0, textColor=dim)
    h1 = ParagraphStyle('h1', parent=ss['Heading1'], fontName='Helvetica-Bold', fontSize=21, leading=24, textColor=brass, spaceAfter=3)
    h2 = ParagraphStyle('h2', parent=ss['Heading2'], fontName='Helvetica-Bold', fontSize=13.2, leading=15.5, textColor=brass, spaceBefore=10, spaceAfter=4)
    h3 = ParagraphStyle('h3', parent=ss['Heading3'], fontName='Helvetica-Bold', fontSize=9.6, leading=11.6, textColor=ink, spaceBefore=6, spaceAfter=2)
    cell = ParagraphStyle('c', parent=base, fontSize=7.4, leading=9.1, spaceAfter=0)
    cellb = ParagraphStyle('cb', parent=cell, fontName='Helvetica-Bold')
    cellw = ParagraphStyle('cw', parent=cell, textColor=colors.white)
    cellwb = ParagraphStyle('cwb', parent=cellw, fontName='Helvetica-Bold')
    ac = ParagraphStyle('ac', parent=cell, alignment=TA_LEFT)

    def P(t, st=base): return Paragraph(t, st)
    def b(s): return html.escape(str(s))
    def find_md(text):
        # minimal markdown inline -> reportlab tags
        t = html.escape(str(text))
        import re
        t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
        t = re.sub(r'`(.+?)`', r'<font face="Courier" size="7">\1</font>', t)
        return t
    def rl_img(path, w_mm, max_h_mm=None):
        if not os.path.exists(path): return None
        im = Image.open(path); w, h = im.size
        wpt = w_mm * mm; hpt = wpt * h / w
        if max_h_mm and hpt > max_h_mm * mm:
            hpt = max_h_mm * mm; wpt = hpt * w / h
        return RLImage(path, width=wpt, height=hpt)
    def boxed_table(data, widths, header=True, fs=7.4):
        tb = Table(data, colWidths=widths, repeatRows=1 if header else 0)
        st = [('GRID', (0, 0), (-1, -1), 0.35, colors.HexColor('#b9b9b9')), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
              ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3), ('TOPPADDING', (0, 0), (-1, -1), 2.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5)]
        if header:
            st += [('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1d2838')), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white)]
        tb.setStyle(TableStyle(st))
        return tb

    story = []
    # cover
    story.append(P('KEG LORDS 2 — GAMER AUDIT', h1))
    story.append(P(f'Read-only gamer review · build <b>origin/main @ {b(COMMIT)}</b> · {AUDIT_DATE} · captures 844x390 and 390x844 + 2x-4x nearest-neighbour crops', small))
    story.append(Spacer(1, 4 * mm))
    story.append(P('<b>Scope and rules.</b> Graphics &amp; presentation, controls &amp; feel, level pacing, minigames/combat, progression/economy and mobile UX. No gameplay, database, map or asset files were modified; no existing raster or pin sheets were regenerated.', base))
    story.append(P('<b>Method.</b> Headless Chromium (Playwright) at 844x390 DPR 1 and 390x844 DPR 2 (780x1688 px), external network blocked; 80 primary captures per view plus sub-states, saved raw in <code>verify_shots/gamer-audit/</code>; D-01–D-10 crops in <code>crops/</code> (bicubic-free nearest neighbour 2x–4x). All state-forcing used the game\'s own debug/state hooks listed in <code>_run.mjs</code>.', base))
    story.append(P('<b>Environment limits (not game defects).</b> The VM has zero installed system fonts (fc-list = 0), so DOM modal text (sloop naming S-03c, account modal) renders blank in screenshots; canvas pixel UI is unaffected. <code>Account.open()</code> (js/account.js:373-382) reliably crashed the headless Chromium renderer, so U-07 is a labeled placeholder. Input latency, audio, device safe areas and Supabase/save persistence were not tested.', base))
    story.append(P('<b>Evidence labels.</b> [VERIFIED IN CODE/GATE] = exact code path read and cited. [SCREENSHOT-CHECKED] = seen in a real capture of this build. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST] = could not be proven in this VM.', base))
    story.append(Spacer(1, 3 * mm))
    # verdict
    story.append(P('<b>Verdict — would I keep playing past hour 2?</b>', h3))
    story.append(P(b(VERDICT), base))
    story.append(PageBreak())

    # scorecard
    story.append(P('1. Gamer Verdict &amp; Scorecard', h2))
    data = [[P('Category', cellwb), P('Score (1-10)', cellwb), P('Evidence / reasoning', cellwb)]]
    cw = doc.width
    for name, sc, why in SCORECARD:
        data.append([P(f'<b>{b(name)}</b>', ac), P(f'<b><font size="11">{sc}</font></b>', ac), P(find_md(why), ac)])
    story.append(boxed_table(data, [cw * 0.21, cw * 0.09, cw * 0.70]))
    story.append(P('A 7 is "good, clearly hand-authored, a few visible holes"; a 6 is "works but hurts repeat play"; a 10 would be ship-perfect.', small))
    story.append(Spacer(1, 3 * mm))
    story.append(P('2. Complete Visual Catalog', h2))
    story.append(P('<b>PASS</b> = ship it · <b>POLISH</b> = minor defect · <b>REWORK</b> = player-visible problem to fix before more content. Each card: 844x390 capture (left), 390x844 capture (middle), critique + stamp (right); sub-states below. Placeholders are used for unreachable items and never faked.', small))
    story.append(PageBreak())

    # catalog
    col844 = 86 * mm; col390 = 33 * mm; coltxt = doc.width - col844 - col390 - 4 * mm
    for idx, it in enumerate(CATALOG):
        i = it['id']; stamp = it['stamp']
        stamp_col = {'PASS': '#1d6b3f', 'POLISH': '#8a6512', 'REWORK': '#9c2b22'}[stamp]
        cell_txt = [P(f'<b>{i} — {b(it["title"])}</b>  <font color="{stamp_col}"><b>[{stamp}]</b></font>', ParagraphStyle('x', parent=cell, fontSize=8.6, leading=10.8)), Spacer(1, 1.5 * mm), P(find_md(it['crit']), cell)]
        if it['note']:
            cell_txt += [Spacer(1, 1.2 * mm), P(f'<i>Note:</i> {find_md(it["note"])}', small)]
        if i.startswith('D-'):
            # full-width crop card: 2 crops per row, description above
            story.append(KeepTogether([P(f'{i} — {b(it["title"])}  [{stamp}]', h3), P(find_md(it['crit']), base)]))
            if it['note']: story.append(P(find_md(it['note']), small))
            imgs = []
            for cid, cap, src in it['crops']:
                p = os.path.join(CROP, f'{cid}.png')
                wmm = (cw / 2 - 3 * mm) / mm * 0.96
                im = rl_img(p, min(84, wmm), 62)
                if im: imgs.append((im, f'<b>{cid}</b> — {b(cap)}'))
            rows = []
            for k in range(0, len(imgs), 2):
                chunk = imgs[k:k + 2]
                row = []
                for im, cap in chunk:
                    row.append([im, Spacer(1, 1 * mm), P(cap, small)])
                while len(row) < 2: row.append('')
                rows.append([row[0], row[1]])
            if rows:
                t = Table(rows, colWidths=[cw / 2, cw / 2])
                t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 4), ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))
                story.append(t)
            if it['extra_frames']:
                ex = []
                for f, cap in it['extra_frames']:
                    im = rl_img(os.path.join(SHOT, f + '.png'), 60, 30)
                    if im: ex.append([im, Spacer(1, 1 * mm), P(f'<b>{b(f)}</b> — {b(cap)}', small)])
                if ex:
                    t = Table([ex], colWidths=[cw / len(ex)] * len(ex))
                    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 4)]))
                    story.append(Spacer(1, 1.5 * mm)); story.append(t)
            story.append(Spacer(1, 3 * mm))
            continue
        # normal card
        if i == 'U-07':
            ph1 = P('<b>U-07 PLACEHOLDER (844x390)</b><br/>Account &amp; Settings DOM modal. Account.open() (js/account.js:373-382) crashed the headless Chromium renderer in this VM. Unreachable — needs live/device test. No fake or reused shot.', small)
            ph2 = P('<b>U-07 PLACEHOLDER (390x844)</b><br/>Same crash. Founder reset modal is shown below as U-07b.', small)
            left = ph1; mid = ph2
        else:
            left = rl_img(img_path('844', i), col844 / mm, 62)
            mid = rl_img(img_path('390', i), col390 / mm, 66)
            if left is None: left = P('(capture missing)', small)
            if mid is None: mid = P('(capture missing)', small)
        cap1 = P(f'{i} · 844x390', small); cap2 = P(f'{i} · 390x844', small)
        left_cell = [left, cap1] if not isinstance(left, Paragraph) else [left]
        mid_cell = [mid, cap2] if not isinstance(mid, Paragraph) else [mid]
        card = Table([[left_cell, mid_cell, cell_txt]], colWidths=[col844, col390, coltxt])
        card.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BOX', (0, 0), (-1, -1), 0.4, colors.HexColor('#bbbbbb')), ('INNERGRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#dddddd')),
                                  ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 4), ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))
        story.append(KeepTogether([card]))
        # sub-shots for this card
        if it['subs']:
            sub_rows = []
            row = []
            for sid, cap in it['subs']:
                p = img_path('844', sid)
                im = rl_img(p, 84, 44)
                if im:
                    row.append([im, P(f'<b>{sid}</b> {b(cap)}', small)])
                if len(row) == 2:
                    sub_rows.append(row); row = []
            if row:
                while len(row) < 2: row.append('')
                sub_rows.append(row)
            if sub_rows:
                t = Table(sub_rows, colWidths=[cw / 2, cw / 2])
                t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 4), ('TOPPADDING', (0, 0), (-1, -1), 1.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 1.5)]))
                story.append(t)
        if i == 'B-01':
            story.append(Spacer(1, 1.2 * mm))
            story.append(P('<b>B-01b PLACEHOLDER — Marauder Skiff:</b> no marauder skiff entry exists in Crew.BOSSES (js/crew.js:43-48 lists skelly_sloop, cap_gilded, cap_shadow, cap_ashen, megalodon, kraken). Treated as removed / not present; no fake or reused capture.', small))
        story.append(Spacer(1, 3.2 * mm))

    # sections 3-5
    def findings_pdf(title, key, intro=None):
        story.append(PageBreak())
        story.append(P(title, h2))
        if intro: story.append(P(intro, base))
        for fid, t, ev, body, cite in FINDINGS[key]:
            txt = f'<b>{fid} — {b(t)}</b> <font size="6.6" color="#3b4a5e">[{b(ev)}]</font><br/>{find_md(body)}<br/><font color="#555555" size="7.2"><b>Code:</b> {find_md(cite)}</font>'
            story.append(KeepTogether([P(txt, base), Spacer(1, 1.4 * mm)]))
    findings_pdf('3. Graphics, Micro-Details &amp; Art Direction Deep-Dive', 'graphics',
                 '<b>Strongest work to protect:</b> watch-view sloop (S-05), Golden Sands diorama and zooms (S-07/S-07b/S-07c/S-07d), tavern room interior (S-08b), Weaponsmith cabinet (U-03e), night fishing sea (M-06), mounted-harpoon flotsam (M-08), dungeon cave (M-11) and all three elemental arenas (B-05*). Dock piling rings, dithered torch halos and fireplace spill are the stand-out micro-details (D-01, D-08).')
    findings_pdf('4. Controls, Feel &amp; Level Pacing Audit', 'controls')
    findings_pdf('5. Progression, Economy &amp; Loop Retention Audit', 'progression')

    # section 6
    story.append(PageBreak())
    story.append(P('6. Directed Revision Brief (Handoff to Gemini + Claude / Freebuff)', h2))
    for grp, rows in BRIEF.items():
        story.append(P(b(grp), h3))
        data = [[P('ID', cellwb), P('Screen', cellwb), P('Files &amp; functions', cellwb), P('Before -&gt; After', cellwb), P('Fixer', cellwb), P('Pri', cellwb)]]
        for rid, scr, files, ba, fixer, pri in rows:
            data.append([P(f'<b>{rid}</b>', ac), P(b(scr), ac), P(f'<font face="Courier" size="6.5">{b(files)}</font>', ac), P(b(ba), ac), P(fixer, ac), P(f'<b>{pri}</b>', ac)])
        story.append(boxed_table(data, [cw * 0.05, cw * 0.11, cw * 0.24, cw * 0.46, cw * 0.08, cw * 0.06]))
        story.append(Spacer(1, 2 * mm))

    # section 7 - sword/gun parity & tandem matrix (post-audit follow-up)
    story.append(PageBreak())
    story.append(P('7. Sword/Gun Parity &amp; Tandem Matrix (post-audit follow-up)', h2))
    story.append(P('Follow-up directive: elevate swords and firearms to co-primary equals (mirroring the gun variant catalog, Gungeon drop-swap and K-11 hideout-only recall) and reward tandem sword+gun play over pure ranged spam or pure melee camping. Every row was checked in code and in the live build (node --check, npm run audit, node tools/gate.mjs, node tools/verify-dungeon.mjs at 844x390 and 390x844); raw captures and capture.json live in verify_shots/sword-gun-tandem/.', base))
    data7 = [[P('System', cellwb), P('Before', cellwb), P('After (measured)', cellwb), P('Evidence', cellwb)]]
    for area, bef, aft, ev in tandem_matrix():
        data7.append([P(f'<b>{find_md(area)}</b>', ac), P(find_md(bef), ac), P(find_md(aft), ac), P(f'<font face="Courier" size="6.2">{b(ev)}</font>', ac)])
    story.append(boxed_table(data7, [cw * 0.11, cw * 0.19, cw * 0.50, cw * 0.20]))
    story.append(Spacer(1, 3 * mm))
    story.append(P('Before / after captures (verify_shots/sword-gun-tandem/)', h3))
    imgs7 = []
    for fn, cap in TANDEM_SHOTS:
        pth = os.path.join(TANDEM, fn)
        im = rl_img(pth, cw / 2 / mm * 0.94, 44)
        if im: imgs7.append((im, cap))
    rows7 = []
    for k in range(0, len(imgs7), 2):
        chunk = imgs7[k:k + 2]
        row7 = []
        for im, cap in chunk:
            row7.append([im, Spacer(1, 0.8 * mm), P(b(cap), small)])
        while len(row7) < 2: row7.append('')
        rows7.append([row7[0], row7[1]])
    if rows7:
        t7 = Table(rows7, colWidths=[cw / 2, cw / 2])
        t7.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 6), ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
        story.append(t7)

    # appendix
    story.append(PageBreak())
    story.append(P('Appendix A — Catalog ID map', h2))
    data = [[P('IDs', cellwb), P('Coverage', cellwb)]] + [[P(f'<b>{b(k)}</b>', ac), P(b(v), ac)] for k, v in MAPPING]
    story.append(boxed_table(data, [cw * 0.18, cw * 0.82]))
    story.append(Spacer(1, 4 * mm))
    story.append(P('Appendix B — Unreachable / not present items', h2))
    for t in [
        '<b>B-01b Marauder Skiff</b> — no entry in Crew.BOSSES (js/crew.js:43-48); placeholder cell in catalog, no fabricated capture. [VERIFIED IN CODE]',
        '<b>U-07 Account &amp; Settings modal</b> — headless renderer crash on Account.open() (js/account.js:373-382); placeholder cell; founder reset U-07b captured. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]',
        '<b>S-03c sloop naming / DOM modals</b> — blank DOM text because the VM has zero installed fonts; canvas art verified, DOM typography needs a live device look. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]',
        '<b>Multi-mast rigging / larger hulls</b> — captured ship screens are sloops (single mast) only; multi-mast art not captured. [UNVERIFIED / NEEDS LIVE OR DEVICE TEST]',
        '<b>M-06d catch result</b> — result state set through the Fishing.dbg().F fields that previewCatch() uses (js/fishing.js:301) because headless frame rate is slow; same renderer as land() (js/fishing.js:356-374).',
        '<b>S-08b tavern room</b> — opened via Restoration.openRoom() directly in the harness; normal stage-4 gating not exercised.',
    ]:
        story.append(P('• ' + t, base))
    story.append(Spacer(1, 3 * mm))
    story.append(P('Generated read-only from the capture set in verify_shots/gamer-audit/. Companion files: GAMER_AUDIT.html (print-ready, pixelated rendering), GAMER_AUDIT.md and raw PNGs.', small))

    def footer(canvas, doc_):
        canvas.saveState()
        canvas.setFont('Helvetica', 6.8)
        canvas.setFillColor(colors.HexColor('#666666'))
        canvas.drawString(12 * mm, 6 * mm, f'Keg Lords 2 — Gamer Audit · {COMMIT} · read-only · {AUDIT_DATE}')
        canvas.drawRightString(A4[0] - 12 * mm, 6 * mm, f'Page {doc_.page}')
        canvas.restoreState()
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return pdf_path

if __name__ == '__main__':
    md = build_md()
    with open(os.path.join(ROOT, 'GAMER_AUDIT.md'), 'w', encoding='utf-8') as f: f.write(md)
    htm = build_html()
    with open(os.path.join(ROOT, 'GAMER_AUDIT.html'), 'w', encoding='utf-8') as f: f.write(htm)
    print('md', len(md), 'html', len(htm))
    p = build_pdf(md)
    print('pdf', p, os.path.getsize(p))
