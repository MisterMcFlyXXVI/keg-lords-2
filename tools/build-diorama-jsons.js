/* Build the five scenic diorama calibration files (maps/<slug>/island.json).
 * Coordinates are art pixels on the matching ground.png. Hotspots sit on the
 * painted landmark; secrets are 1-2px diegetic cues with a forgiving hit area.
 * Usage: node tools/build-diorama-jsons.js
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ISLANDS = [
  {
    slug: 'k11-sea-dog-tavern', grid: 'K-11', saveId: 'seadog',
    calib: { w: 1843, h: 1382 },   /* pixels the points below were drawn on */
    name: 'THE GLORIOUS SEA DOG (K-11)', water: '#0b2e40',
    hotspots: [
      { id: 'shipwright', icon: 'anchor', name: 'MAIN PIER SHIPWRIGHT', sub: 'SW MAIN PIER', x: 200, y: 700, action: 'shop', cat: 0, blurb: 'HULLS, SAILS AND A DRY BERTH. THE OLD PIER TAKES ANY SHIP THAT STILL FLOATS.', lines: ['THE OLD PIER HOLDS, EVEN NOW.', 'BUY A STRONGER HULL BEFORE THE NEXT SQUALL.'] },
      { id: 'tavern', icon: 'tankards', name: 'THE GLORIOUS SEA DOG', sub: 'STACKED-GALLEON GRAND HALL', x: 724, y: 770, action: 'tavern', blurb: 'GROG, SHANTIES AND OLD CREW TALES UNDER A HULL STACKED THREE HIGH.', lines: ['THE GRAND HALL STILL POURS.', 'REST HERE AND THE CREW REMEMBERS YOUR NAME.'] },
      { id: 'crew', icon: 'chest', name: 'CREW HOARD & UPGRADE WINGS', sub: 'STAGE 1-4 WINGS', x: 805, y: 690, action: 'guild', blurb: 'THE CREW HOARD, THE STAGE WINGS AND EVERY PENNY THE OLD CREW LEFT BEHIND.', lines: ['THE HOARD IS OPEN.', 'EVERY WING REMEMBERS A CAPTAIN WHO CAME BEFORE YOU.'] },
      { id: 'journal', icon: 'key', name: "OLD CREW'S JOURNAL", sub: 'STARTER X-MAP', x: 650, y: 790, action: 'journal', blurb: 'A SALT-STAINED LOG WITH A CHARTER FOLDED INTO THE SPINE.', lines: ['THE INK IS FADED BUT THE X IS STILL THERE.', 'TAKE THE CHART. THE OLD CREW WOULD WANT IT.'] },
      { id: 'grotto', icon: 'skull', name: 'SPECTRAL GROTTO HATCH', sub: 'UNDER THE SEA ARCH', x: 1100, y: 680, action: 'dig', blurb: 'A COLD DRAFT RISES FROM THE HATCH. SOMETHING BELOW IS STILL AWAKE.', lines: ['THE HATCH IS COLD AS THE DEEP.', 'SOMETHING DOWN THERE KNOWS YOUR NAME.'] },
      { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'UPPER DECK', x: 780, y: 450, action: 'emissary', blurb: 'A BANNER TABLE FOR THE GUILDS OF THE ISLES.', lines: ['RAISE A BANNER AND THE ISLES WILL KNOW YOU.'] }
    ],
    secrets: [
      { id: 'gull', cue: 'glint', name: 'GLINT IN THE GULL ROCK', x: 307, y: 627, reward: 40, text: 'A SAILOR\'S SILVER BUTTON IS WEDGED IN THE GULL ROCK. THE ENGRAVING READS "HOLD FAST".' },
      { id: 'bottle', cue: 'bottle', name: 'BOTTLE IN THE WEST SURF', x: 448, y: 1011, reward: 40, text: 'A GREEN BOTTLE ROLLS IN THE FOAM. A DRY NOTE INSIDE NAMES A REEF AND A PRAYER.' },
      { id: 'arch', cue: 'rune', name: 'RUNE IN THE SEA ARCH', x: 1152, y: 640, reward: 70, text: 'A VIOLET RUNE FLICKERS ON THE ARCH. THE OLD CREW CUT IT THERE TO KEEP THE SPECTRES IN.' },
      { id: 'crab', cue: 'crab', name: 'TRICORN CRAB OF THE SOUTH CAY', x: 691, y: 1139, reward: 60, text: 'A TINY CRAB WEARS A PIECE OF OLD TRICORN LEATHER. IT REFUSES TO GIVE IT BACK.' }
    ],
    ambience: [{ type: 'smoke', x: 700, y: 590 }, { type: 'lantern', x: 210, y: 650 }, { type: 'banner', x: 700, y: 560 }, { type: 'palm', x: 300, y: 760 }]
  },
  {
    slug: 'f7-sanctuary-outpost', grid: 'F-7', saveId: 'sanctuary',
    calib: { w: 1229, h: 819 },
    name: 'SANCTUARY OUTPOST (F-7)', water: '#0b2e40',
    hotspots: [
      { id: 'shipwright', icon: 'anchor', name: 'SOUTH PIER SHIPWRIGHT', sub: 'MAIN SOUTH PIER', x: 350, y: 548, action: 'shop', cat: 0, blurb: 'A LOADED YARD AT THE END OF THE LONG SOUTH PIER.', lines: ['THE SOUTH PIER TAKES YOUR HULL.', 'I CAN FIT A NEW SAIL BEFORE THE TIDE TURNS.'] },
      { id: 'tavern', icon: 'tankards', name: 'THE UNICORN TAVERN', sub: 'WESTERN TERRACE', x: 606, y: 392, action: 'tavern', blurb: 'A WARM FIRE ON THE WEST TERRACE. THE GROG IS HONEST AND THE BEDS ARE DRY.', lines: ['THE UNICORN KEEPS A FIRE ALL NIGHT.', 'SIT. THE ROAD UP THE SPIRE CAN WAIT.'] },
      { id: 'trade', icon: 'crate', name: 'MERCHANT ALLIANCE', sub: 'EAST T-PIER', x: 1110, y: 341, action: 'guild', blurb: 'CARGO STALLS, CONTRACTS AND A LEDGER THAT NEVER SLEEPS.', lines: ['CARGO IN, COIN OUT.', 'THE ALLIANCE PAYS ON TIME. MOSTLY.'] },
      { id: 'treasure', icon: 'chest', name: 'GOLD HOARDERS', sub: 'CLEARING', x: 717, y: 427, action: 'guild', blurb: 'THE GOLD HOARDERS COUNT CHESTS IN THE SHADE OF THE PALMS.', lines: ['BRING A CHEST AND WE WILL TALK.', 'GOLD LOVES A CLEAN HAND AND A SHARP SHOVEL.'] },
      { id: 'skull', icon: 'skull', name: 'ORDER OF SOULS', sub: 'NORTHEAST LANDING', x: 819, y: 290, action: 'guild', blurb: 'THE ORDER KEEPS ITS OWN COUNSEL AND ITS OWN SPECTRES.', lines: ['THE ORDER SEES WHAT THE LIVING MISS.'] },
      { id: 'outfitter', icon: 'crate', name: 'EQUIPMENT OUTFITTER', sub: 'CLEARING', x: 768, y: 444, action: 'shop', cat: 2, blurb: 'ROPE, LANTERNS, SHOVELS AND EVERY SMALL THING A VOYAGE EATS.', lines: ['EVERYTHING A VOYAGE EATS, I SELL.'] },
      { id: 'campfire', icon: 'quest', name: 'NORTH ISLET CAMPFIRE', sub: 'NW ISLET', x: 512, y: 85, action: 'dig', blurb: 'A STONE RING, TWO TENTS AND A FIRE THAT SOMEONE LEFT BURNING.', lines: ['A FIRE STILL BURNS FOR A CREW THAT NEVER CAME BACK.'] },
      { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'TAVERN TERRACE', x: 546, y: 410, action: 'emissary', blurb: 'A QUIET TABLE FOR LOUD ALLEGIANCES.', lines: ['CHOOSE A FLAG AND THE ISLES WILL ANSWER.'] }
    ],
    secrets: [
      { id: 'glint', cue: 'glint', name: 'GLINT IN THE WEST ROCKS', x: 393, y: 461, reward: 40, text: 'A GLASS BEAD CATCHES THE SUN BETWEEN TWO BOULDERS. A CHILD\'S TRINKET, LOST FOR YEARS.' },
      { id: 'bottle', cue: 'bottle', name: 'BOTTLE ON THE SOUTH SHORE', x: 666, y: 597, reward: 40, text: 'A BARNACLED BOTTLE HOLDS HALF A LETTER. THE OTHER HALF IS SOMEWHERE SOUTH.' },
      { id: 'rune', cue: 'rune', name: 'RUNE ON THE SE ISLET', x: 1041, y: 683, reward: 70, text: 'A SMALL RUNE FLARES ON THE ROCK. THE SANCTUARY KEEPERS MARKED EVERY SAFE LANDING.' },
      { id: 'crab', cue: 'crab', name: 'CRAB OF THE NORTH ISLET', x: 427, y: 154, reward: 60, text: 'A CRAB CARRIES A TINY BRASS KEY. IT HAS NO IDEA WHAT IT OPENS.' }
    ],
    ambience: [{ type: 'smoke', x: 480, y: 380 }, { type: 'lantern', x: 360, y: 530 }, { type: 'palm', x: 620, y: 320 }, { type: 'banner', x: 1110, y: 330 }]
  },
  {
    slug: 'd10-golden-sands-outpost', grid: 'D-10', saveId: 'merrick',
    calib: { w: 1229, h: 819 },
    name: 'GOLDEN SANDS OUTPOST (D-10)', water: '#123c53',
    hotspots: [
      { id: 'shipwright', icon: 'anchor', name: "LARINNA'S SHIPWRIGHT", sub: 'SW HARBOR PIER', x: 205, y: 592, action: 'shop', cat: 0, blurb: 'THE SW HARBOR L-DOCK. LARINNA KNOWS EVERY HULL THAT SAILS PAST.', lines: ['LARINNA RUNS A TIGHT YARD.', 'YOUR HULL WILL HOLD. THE NEXT STORM WILL NOT.'] },
      { id: 'tavern', icon: 'tankards', name: "THE CAPTAIN'S HEAD", sub: 'CENTRAL HUB ISLET', x: 611, y: 505, action: 'tavern', blurb: 'THE HUB TAVERN, WHERE EVERY BRIDGE IN THE OUTPOST MEETS.', lines: ['EVERY BRIDGE LEADS HERE.', 'SIT DOWN. THE GROG IS WARM AND THE RUMORS ARE FREE.'] },
      { id: 'trading', icon: 'crate', name: 'NW TRADING COMPANY', sub: 'NORTHWEST ISLET', x: 300, y: 190, action: 'shop', cat: 2, blurb: 'THE NORTHWEST MARKET: EMPORIUM, WEAPONS AND CLOTH UNDER ONE AWNING.', lines: ['THE NORTHWEST MARKET OPENS EARLY.'] },
      { id: 'treasure', icon: 'chest', name: 'GOLD HOARDERS', sub: 'SOUTHWEST ISLET', x: 290, y: 706, action: 'guild', blurb: 'A HOARDER TENT ON THE SW ISLET, BESIDE THE OLD L-DOCK.', lines: ['GOLD IN THE HAND IS BETTER THAN GOLD IN THE SEA.'] },
      { id: 'skull', icon: 'skull', name: 'ORDER OF SOULS', sub: 'EAST ISLET', x: 975, y: 428, action: 'guild', blurb: 'THE ORDER WAITS ON THE EAST ISLET, BEHIND A DARK CANVAS.', lines: ['THE ORDER DOES NOT WAIT. IT WATCHES.'] },
      { id: 'eastpier', icon: 'crate', name: 'EAST T-PIER', sub: 'OUTFITTER & GUILD BOOTHS', x: 1100, y: 400, action: 'shop', cat: 2, blurb: 'THE LONG EAST T-PIER CARRIES THE OUTFITTER AND THE GUILD BOOTHS.', lines: ['THE EAST PIER HAS WHAT THE HUB FORGETS.'] },
      { id: 'cove', icon: 'quest', name: 'STARTING BEACH COVE', sub: 'MISTER MCFLY\'S BOTTLE', x: 958, y: 514, action: 'dig', blurb: 'THE COVE WHERE EVERY NEW CAPTAIN WAKES UP. A BOTTLE STILL LIES IN THE SAND.', lines: ['EVERY CAPTAIN WAKES HERE.', 'THE BOTTLE IS STILL IN THE SAND.'] },
      { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'HUB TERRACE', x: 640, y: 545, action: 'emissary', blurb: 'A BANNER TABLE BESIDE THE HUB TAVERN.', lines: ['RAISE YOUR FLAG AT THE HUB.'] }
    ],
    secrets: [
      { id: 'glint', cue: 'glint', name: 'GLINT IN THE NW ROCKS', x: 324, y: 290, reward: 40, text: 'A GOLD NUGGET THE SIZE OF A TOOTH SITS IN A CRACK. THE MARKET MISSED IT.' },
      { id: 'bottle', cue: 'bottle', name: 'BOTTLE ON THE SOUTH BEACH', x: 1024, y: 649, reward: 40, text: 'A BOTTLE WASHES IN AT THE SOUTH TIP. THE NOTE SAYS "KEEP THE LANTERN LIT".' },
      { id: 'rune', cue: 'rune', name: 'RUNE UNDER THE EAST PIER', x: 1126, y: 512, reward: 70, text: 'A VIOLET RUNE GLOWS ON A PILING. THE TIDE HAS NOT TOUCHED IT IN YEARS.' },
      { id: 'crab', cue: 'crab', name: 'CRAB OF THE SW ROCKS', x: 188, y: 495, reward: 60, text: 'A CRAB GUARDS A PILE OF SEA GLASS. IT ACCEPTS A BOW AS TRIBUTE.' }
    ],
    ambience: [{ type: 'smoke', x: 611, y: 480 }, { type: 'lantern', x: 205, y: 580 }, { type: 'palm', x: 1000, y: 450 }, { type: 'banner', x: 1100, y: 390 }]
  },
  {
    slug: 'j18-plunder-outpost', grid: 'J-18', saveId: 'plunder',
    calib: { w: 1229, h: 691 },
    name: 'PLUNDER OUTPOST (J-18)', water: '#123c53',
    hotspots: [
      { id: 'shipwright', icon: 'anchor', name: 'WESTERN HARBOR SHIPWRIGHT', sub: 'WESTERN HARBOR PIER', x: 282, y: 348, action: 'shop', cat: 0, blurb: 'THE LONG WEST PIER AND ITS SHIPWRIGHT SHACK. THE SLOOP MOORS HERE.', lines: ['THE WEST PIER TAKES YOUR HULL.', 'THE SWITCHBACK IS DRY. MOSTLY.'] },
      { id: 'tavern', icon: 'tankards', name: 'THE DROWNED RAT', sub: 'LOWER-MID TERRACE', x: 499, y: 335, action: 'tavern', blurb: 'THE DROWNED RAT POURS THE BEST GROG IN THE ISLES, LOW ON THE TERRACE.', lines: ['MIND THE RATS. THEY BITE THE DECKBOARDS.', 'THE GROG IS GOOD. THE BEDS ARE BETTER.'] },
      { id: 'trading', icon: 'crate', name: 'TRADING COMPANY', sub: 'MARKET TERRACE', x: 281, y: 162, action: 'shop', cat: 2, blurb: 'SUPPLIES AND CARGO ON THE UPPER MARKET TERRACE.', lines: ['THE COMPANY BUYS ANYTHING THAT FLOATS.'] },
      { id: 'weapons', icon: 'cutlass', name: 'WEAPONSMITH', sub: 'MARKET TERRACE', x: 464, y: 170, action: 'shop', cat: 0, blurb: 'EDGE, POWDER AND A GRINDSTONE THAT NEVER COOLS.', lines: ['A SHARP BLADE IS A GOOD ARGUMENT.'] },
      { id: 'hoarder', icon: 'chest', name: 'GOLD HOARDER', sub: 'MARKET TERRACE', x: 474, y: 226, action: 'guild', blurb: 'THE HOARDER COUNTS CHESTS ON THE MARKET TERRACE.', lines: ['GOLD IN, GOLD OUT. THAT IS THE TRADE.'] },
      { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'MARKET TERRACE', x: 520, y: 190, action: 'emissary', blurb: 'A BANNER TABLE ABOVE THE SWITCHBACK.', lines: ['FLY A FLAG. THE ISLES WILL KNOW IT.'] },
      { id: 'switchback', icon: 'quest', name: 'SWITCHBACK CLIFFS', sub: 'CLIFF PATH', x: 680, y: 120, action: 'dig', blurb: 'THE OLD CLIFF STAIR UP TO THE HIGH PIER. THE PLANKS ARE NARROW AND THE DROP IS LONG.', lines: ['WATCH THE PLANKS. THE CLIFF DOES NOT FORGIVE.'] }
    ],
    secrets: [
      { id: 'glint', cue: 'glint', name: 'GLINT ON THE HIGH PIER', x: 800, y: 90, reward: 40, text: 'A SILVER COIN IS NAILED TO THE PIER POST. A SAILOR LEFT IT FOR LUCK.' },
      { id: 'bottle', cue: 'bottle', name: 'BOTTLE IN THE SOUTH SURF', x: 900, y: 540, reward: 40, text: 'A BLUE BOTTLE TUMBLES IN THE SOUTH SURF. THE NOTE INSIDE NAMES A BURIED RUM CASK.' },
      { id: 'rune', cue: 'rune', name: 'RUNE ON THE CLIFF PATH', x: 735, y: 150, reward: 70, text: 'A RUNE IS CUT INTO THE CLIFF FACE. THE OLD MINERS MARKED THE SAFE LEDGE.' },
      { id: 'crab', cue: 'crab', name: 'CRAB OF THE WEST BEACH', x: 150, y: 400, reward: 60, text: 'A CRAB WEARS A BOTTLE CAP LIKE A CROWN. IT RULES A SMALL AND HAPPY KINGDOM.' }
    ],
    ambience: [{ type: 'smoke', x: 499, y: 320 }, { type: 'lantern', x: 282, y: 338 }, { type: 'palm', x: 350, y: 450 }, { type: 'banner', x: 600, y: 200 }]
  },
  {
    slug: 'q17-ancient-spire-outpost', grid: 'Q-17', saveId: 'spire',
    calib: { w: 2496, h: 1664 },
    name: 'ANCIENT SPIRE OUTPOST (Q-17)', water: '#0b2e40',
    hotspots: [
      { id: 'shipwright', icon: 'anchor', name: 'DOCK PIER SHIPWRIGHT', sub: 'LOWER DOCK', x: 960, y: 285, action: 'shop', cat: 0, blurb: 'THE LOWER DOCK AND ITS SHIPWRIGHT SHACK, UNDER THE GREAT SPIRE.', lines: ['THE DOCK IS DEEP ENOUGH FOR A HULL.', 'THE SPIRE KEEPS ITS OWN WEATHER.'] },
      { id: 'tavern', icon: 'tankards', name: 'THE UNICORN TAVERN', sub: 'MID-SPIRE LEDGE', x: 970, y: 540, action: 'tavern', blurb: 'THE UNICORN PERCHES ON A MID-SPIRE LEDGE WITH A VIEW OF THE WHOLE OUTPOST.', lines: ['THE UNICORN POURS ABOVE THE CLOUDS.', 'FROM UP HERE, EVERY SHIP LOOKS SMALL.'] },
      { id: 'trade', icon: 'crate', name: 'MERCHANT ALLIANCE', sub: 'EAST T-PIER', x: 2120, y: 670, action: 'guild', blurb: 'THE ALLIANCE STALL AT THE EAST T-PIER. CARGO IN, COIN OUT.', lines: ['THE EAST PIER NEVER SLEEPS.'] },
      { id: 'treasure', icon: 'chest', name: 'GOLD HOARDERS', sub: 'SOUTH BEACH', x: 1455, y: 1060, action: 'guild', blurb: 'THE GOLD HOARDERS WORK UNDER A GREEN AWNING ON THE SOUTH BEACH.', lines: ['BRING A CHEST. WE WILL MAKE IT WORTH THE CLIMB.'] },
      { id: 'skull', icon: 'skull', name: 'ORDER OF SOULS', sub: 'SOUTH BEACH', x: 1705, y: 1095, action: 'guild', blurb: 'THE ORDER KEEPS A DARK FORGE BESIDE THE BEACH.', lines: ['THE SPIRE REMEMBERS EVERY OATH.'] },
      { id: 'weapons', icon: 'cutlass', name: 'WEAPONSMITH', sub: 'SOUTH-EAST STALLS', x: 1880, y: 1230, action: 'shop', cat: 0, blurb: 'EDGE AND POWDER IN THE SOUTH-EAST CLUSTER.', lines: ['A GOOD EDGE OUTLIVES A BAD CAPTAIN.'] },
      { id: 'outfitter', icon: 'crate', name: 'EQUIPMENT OUTFITTER', sub: 'SOUTH BEACH', x: 1880, y: 980, action: 'shop', cat: 2, blurb: 'ROPE, LANTERNS AND CLIMBING GEAR FOR THE SPIRE PATHS.', lines: ['THE SPIRE EATS ROPE. I SELL IT.'] },
      { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'TAVERN TERRACE', x: 1100, y: 690, action: 'emissary', blurb: 'A WHITE-AWNING TERRACE BESIDE THE UNICORN.', lines: ['RAISE A BANNER OVER THE SPIRE.'] },
      { id: 'gate', icon: 'quest', name: 'STONE GATE', sub: 'MID-SPIRE PATH', x: 1370, y: 760, action: 'dig', blurb: 'A GREY STONE DOOR ON THE CENTRAL PATH. THE OLD SPIRE BUILDERS LEFT IT SHUT.', lines: ['THE DOOR HAS NO HANDLE. IT HAS A RIDDLE.'] }
    ],
    secrets: [
      { id: 'glint', cue: 'glint', name: 'GLINT BY THE EAST STREAM', x: 1650, y: 790, reward: 40, text: 'A FISH-SCALE LENS GLINTS IN THE STREAM. IT MAKES THE WHOLE OUTPOST LOOK CLOSER.' },
      { id: 'bottle', cue: 'bottle', name: 'BOTTLE ON THE SOUTH-EAST TIDE', x: 2100, y: 1300, reward: 40, text: 'A BOTTLE LIES AT THE TIDE LINE. THE NOTE INSIDE IS A MAP OF THE SPIRE\'S OLD STAIRS.' },
      { id: 'rune', cue: 'rune', name: 'RUNE IN THE NW CREVICE', x: 560, y: 600, reward: 70, text: 'A VIOLET RUNE FLICKERS IN A CREVICE. THE SPIRE BUILDERS CUT IT TO MARK THE FOUNDATION.' },
      { id: 'crab', cue: 'crab', name: 'CRAB ON THE NW LEDGE', x: 360, y: 600, reward: 60, text: 'A CRAB SITS ON A LEDGE ABOVE THE DEEP. IT HAS CLAIMED THE BEST VIEW IN THE ISLES.' }
    ],
    ambience: [{ type: 'smoke', x: 970, y: 520 }, { type: 'lantern', x: 960, y: 280 }, { type: 'palm', x: 1700, y: 900 }, { type: 'banner', x: 2120, y: 650 }]
  }
];

/* the calibration points were drawn on an earlier preview; move them onto the
 * native ground.png so a rebuilt raster never shifts the pins */
function fitPoint(p, sx, sy) {
  if (!p || typeof p.x !== 'number') return p;
  return Object.assign({}, p, { x: Math.round(p.x * sx), y: Math.round(p.y * sy) });
}

(async () => {
  for (const isl of ISLANDS) {
    const dir = path.join(__dirname, '..', 'maps', isl.slug);
    const meta = await sharp(path.join(dir, 'ground.png')).metadata();
    const c = isl.calib || { w: meta.width, h: meta.height };
    const sx = meta.width / c.w, sy = meta.height / c.h;
    const out = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name, saveId: isl.saveId,
      art: 'ground.png', w: meta.width, h: meta.height, water: isl.water,
      spawn: { x: Math.round(meta.width / 2), y: Math.round(meta.height / 2) },
      hotspots: isl.hotspots.map(function (h) { return fitPoint(h, sx, sy); }),
      secrets: isl.secrets.map(function (s) { return fitPoint(s, sx, sy); }),
      ambience: isl.ambience.map(function (a) { return fitPoint(a, sx, sy); })
    };
    fs.writeFileSync(path.join(dir, 'island.json'), JSON.stringify(out, null, 2) + '\n');
    console.log(isl.grid, isl.slug, meta.width + 'x' + meta.height, isl.hotspots.length + ' hotspots', isl.secrets.length + ' secrets');
  }
})().catch(e => { console.error(e); process.exit(1); });
