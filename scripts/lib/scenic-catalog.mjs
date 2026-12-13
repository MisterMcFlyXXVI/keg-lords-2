/* Keg Lords — scenic diorama catalog for the Shores of Plenty sweep.
 *
 * One row per painted island / fort / seapost. `slug` is the folder under
 * maps/ (and the upload file name), `grid` is the canonical chart square,
 * `id` is the live world island id in js/world.js.
 *
 * Two uploads carry a grid token that differs from the canonical Sea of
 * Thieves square (h12-wanderers-refuge, s9-three-paces-east-seapost). The
 * folder keeps the uploaded name; the chart registration stays canonical.
 */

export const SCENIC = [
  { slug: 'f3-smugglers-bay', grid: 'F-3', id: 'smugglers', name: "SMUGGLERS' BAY", kind: 'large', region: 'shore', note: 'A cliff-ringed bay with a hidden inner lagoon.' },
  { slug: 'h12-wanderers-refuge', grid: 'F-12', id: 'wanderers', name: "WANDERER'S REFUGE", kind: 'large', region: 'shore', note: 'Twin green headlands joined over a narrow channel.' },
  { slug: 'g10-cannon-cove', grid: 'G-10', id: 'cannoncove', name: 'CANNON COVE', kind: 'large', region: 'shore', note: 'A wide pale beach under old cannon rocks.' },
  { slug: 'b9-crescent-isle', grid: 'B-9', id: 'crescent', name: 'CRESCENT ISLE', kind: 'large', region: 'shore', note: 'A crescent of sand around a calm blue bay.' },
  { slug: 'b13-mermaids-hideaway', grid: 'B-13', id: 'mermaids', name: "MERMAID'S HIDEAWAY", kind: 'large', region: 'shore', note: 'A green refuge behind a broken reef.' },
  { slug: 'h6-lone-cove', grid: 'H-6', id: 'lonecove', name: 'LONE COVE', kind: 'large', region: 'shore', note: 'A quiet cove with one long landing.' },
  { slug: 'c4-sailors-bounty', grid: 'C-4', id: 'sailorsbounty', name: "SAILOR'S BOUNTY", kind: 'large', region: 'shore', note: 'Palm groves and a generous beach.' },
  { slug: 'd12-lagoon-of-whispers', grid: 'D-12', id: 'whispers', name: 'LAGOON OF WHISPERS', kind: 'small', region: 'shore', note: 'A still lagoon that carries every sound.' },
  { slug: 'd8-rapier-cay', grid: 'D-8', id: 'rapier', name: 'RAPIER CAY', kind: 'small', region: 'shore', note: 'A thin cay with a sharp reef edge.' },
  { slug: 'g5-boulder-cay', grid: 'G-5', id: 'bouldercay', name: 'BOULDER CAY', kind: 'small', region: 'shore', note: 'Round boulders stacked over a small beach.' },
  { slug: 'g8-lonely-isle', grid: 'G-8', id: 'lonelyisle', name: 'LONELY ISLE', kind: 'small', region: 'shore', note: 'One palm, one fire, and open water all around.' },
  { slug: 'd5-sandy-shallows', grid: 'D-5', id: 'sandyshallows', name: 'SANDY SHALLOWS', kind: 'small', region: 'shore', note: 'A low sandbar that the tide almost takes.' },
  { slug: 'h9-rum-runner-isle', grid: 'H-9', id: 'rumrunner', name: 'RUM RUNNER ISLE', kind: 'small', region: 'shore', note: 'A smuggler stop with a sheltered landing.' },
  { slug: 'h11-twin-groves', grid: 'H-11', id: 'twingroves', name: 'TWIN GROVES', kind: 'small', region: 'shore', note: 'Two groves on one narrow cay.' },
  { slug: 'i12-reapers-hideout', grid: 'I-12', id: 'reapers', name: "THE REAPER'S HIDEOUT", kind: 'large', region: 'sea', note: 'A dark lair behind the Reaper veil.' },

  { slug: 'i8-hidden-spring-keep', grid: 'I-8', id: 'hiddenkeep', name: 'HIDDEN SPRING KEEP', kind: 'fort', region: 'shore', note: 'A timber keep over a freshwater spring.' },
  { slug: 'e14-sailors-knot-stronghold', grid: 'E-14', id: 'sailorsknot', name: "SAILOR'S KNOT STRONGHOLD", kind: 'fort', region: 'shore', note: 'A stockade fort on a knotted rock.' },
  { slug: 'c6-keel-haul-fort', grid: 'C-6', id: 'keelhaul', name: 'KEEL HAUL FORT', kind: 'fort', region: 'shore', note: 'A low fort with a long southern dock.' },
  { slug: 'h17-lost-gold-fort', grid: 'H-17', id: 'lostgold', name: 'LOST GOLD FORT', kind: 'fort', region: 'ancient', note: 'A gold-hungry garrison on an old shore.' },
  { slug: 'o17-crows-nest-fortress', grid: 'O-17', id: 'crowsnest', name: "THE CROW'S NEST FORTRESS", kind: 'fort', region: 'ancient', note: 'A tall fortress that watches every approach.' },
  { slug: 'l14-fort-of-the-damned', grid: 'L-14', id: 'damned', name: 'FORT OF THE DAMNED', kind: 'fort', region: 'ancient', note: 'A cursed keep with a cold green light.' },
  { slug: 'p9-skull-keep', grid: 'P-9', id: 'skullkeep', name: 'SKULL KEEP', kind: 'fort', region: 'wilds', note: 'A skull-crowned keep in the wilds.' },
  { slug: 'l6-kraken-watchtower', grid: 'L-6', id: 'krakenwatch', name: 'KRAKEN WATCHTOWER', kind: 'fort', region: 'wilds', note: 'A watchtower above a black reef.' },
  { slug: 'p5-shark-fin-camp', grid: 'P-5', id: 'sharkfin', name: 'SHARK FIN CAMP', kind: 'fort', region: 'wilds', note: 'A raider camp on a fin-shaped rock.' },
  { slug: 'z11-molten-sands-fortress', grid: 'Z-11', id: 'molten', name: 'MOLTEN SANDS FORTRESS', kind: 'fort', region: 'roar', note: 'A black fort on burning sand.' }
];

export const OUTPOSTS = [
  { slug: 'm8-dagger-tooth-outpost', grid: 'M-8', id: 'dagger', name: 'DAGGER TOOTH OUTPOST', kind: 'outpost', region: 'wilds', note: 'A rough outpost under a jagged tooth of rock.' },
  { slug: 'r8-galleons-grave-outpost', grid: 'R-8', id: 'galleon', name: "GALLEON'S GRAVE OUTPOST", kind: 'outpost', region: 'wilds', note: 'An outpost built around a broken galleon.' },
  { slug: 'v17-morrows-peak-outpost', grid: 'V-17', id: 'morrow', name: "MORROW'S PEAK OUTPOST", kind: 'outpost', region: 'roar', note: 'A hot outpost beneath the peak.' }
];

export const SEAPOSTS = [
  { slug: 'b7-spoils-of-plenty-store', grid: 'B-7', id: 'spoils', name: 'THE SPOILS OF PLENTY STORE', region: 'shore' },
  { slug: 'h10-north-star-seapost', grid: 'H-10', id: 'northstar', name: 'THE NORTH STAR SEAPOST', region: 'shore' },
  { slug: 'f17-finest-trading-post', grid: 'F-17', id: 'finest', name: 'THE FINEST TRADING POST', region: 'ancient' },
  { slug: 'l15-stephens-spoils', grid: 'L-15', id: 'stephens', name: "STEPHEN'S SPOILS", region: 'ancient' },
  { slug: 'o4-wild-treasures-store', grid: 'O-4', id: 'wildstore', name: 'THE WILD TREASURES STORE', region: 'wilds' },
  { slug: 's9-three-paces-east-seapost', grid: 'S-10', id: 'paceseast', name: 'THREE PACES EAST SEAPOST', region: 'wilds' },
  { slug: 'y12-brians-bazaar', grid: 'Y-12', id: 'brians', name: "BRIAN'S BAZAAR", region: 'roar' },
  { slug: 'u20-roaring-traders', grid: 'U-20', id: 'roaringtraders', name: 'ROARING TRADERS', region: 'roar' }
];

export const TEMPLATE = {
  slug: 'seapost-template', grid: '', id: '', name: 'SEAPOST TEMPLATE', region: 'shore',
  note: 'The shared seapost painting: trader stall, long pier and reef shelf.'
};

export const ALL_SHOTS = SCENIC.concat(OUTPOSTS, SEAPOSTS, [TEMPLATE]).map(function (e) { return e.slug; });
