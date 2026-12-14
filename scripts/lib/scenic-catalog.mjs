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

/* The Ancient Isles (south-west) batch: seven great and mid-size islands and
 * nine small cays. The uploaded file name is authority for the folder; the
 * chart keeps the canonical Sea of Thieves square. The one mismatch is
 * j14-castaway-isle: Castaway Isle stands at K-14 on the real chart. */
export const ANCIENT_ISLES = [
  { slug: 'l20-thieves-haven', grid: 'L-20', id: 'thieves', name: "THIEVES' HAVEN", kind: 'large', region: 'ancient', note: 'Twin limestone masses round a hidden inner lagoon, joined by rope bridges.' },
  { slug: 'g16-plunder-valley', grid: 'G-16', id: 'plundervalley', name: 'PLUNDER VALLEY', kind: 'large', region: 'ancient', note: 'A stepped green valley under tall limestone terraces.' },
  { slug: 'p19-devils-ridge', grid: 'P-19', id: 'devil', name: "DEVIL'S RIDGE", kind: 'large', region: 'ancient', note: 'A long red-brown ridge over a dark lagoon.' },
  { slug: 'm16-crooks-hollow', grid: 'M-16', id: 'crook', name: "CROOK'S HOLLOW", kind: 'large', region: 'ancient', note: 'A hollow of palms and ruins inside a broken ring of rock.' },
  { slug: 'h19-shark-bait-cove', grid: 'H-19', id: 'sharkbait', name: 'SHARK BAIT COVE', kind: 'large', region: 'ancient', note: 'A horseshoe cove with a shark-fin rock in its mouth.' },
  { slug: 'k16-snake-island', grid: 'K-16', id: 'snake', name: 'SNAKE ISLAND', kind: 'large', region: 'ancient', note: 'A curled sand snake of an island round a shallow green pool.' },
  { slug: 'e17-discovery-ridge', grid: 'E-17', id: 'discovery', name: 'DISCOVERY RIDGE', kind: 'large', region: 'ancient', note: 'A sharp ridge that rises from the western shallows.' },

  { slug: 'i16-chicken-isle', grid: 'I-16', id: 'chicken', name: 'CHICKEN ISLE', kind: 'small', region: 'ancient', note: 'A round green isle with a sandy ring and a quiet middle.' },
  { slug: 'i14-fools-lagoon', grid: 'I-14', id: 'fools', name: 'FOOLS LAGOON', kind: 'small', region: 'ancient', note: 'A small island round a still, connected lagoon.' },
  { slug: 'j14-castaway-isle', grid: 'K-14', id: 'castaway', name: 'CASTAWAY ISLE', kind: 'small', region: 'ancient', note: 'A long thin jungle isle with clear beaches on both sides.' },
  { slug: 'l17-paradise-spring', grid: 'L-17', id: 'paradise', name: 'PARADISE SPRING', kind: 'small', region: 'ancient', note: 'A green spring island under a low rock crown.' },
  { slug: 'm18-cutlass-cay', grid: 'M-18', id: 'cutlass', name: 'CUTLASS CAY', kind: 'small', region: 'ancient', note: 'A curved cay with a hard reef edge.' },
  { slug: 'n19-mutineer-rock', grid: 'N-19', id: 'mutineer', name: 'MUTINEER ROCK', kind: 'small', region: 'ancient', note: 'A stubborn rock stack with one narrow landing.' },
  { slug: 'i20-lookout-point', grid: 'I-20', id: 'lookout', name: 'LOOKOUT POINT', kind: 'small', region: 'ancient', note: 'A high western bluff over two open beaches.' },
  { slug: 'k20-booty-isle', grid: 'K-20', id: 'booty', name: 'BOOTY ISLE', kind: 'small', region: 'ancient', note: 'A small isle with a split reef and a sheltered south beach.' },
  { slug: 'o15-barnacle-cay', grid: 'O-15', id: 'barnacle', name: 'BARNACLE CAY', kind: 'small', region: 'ancient', note: 'A pale sand ring round a stack of cracked grey rock.' }
];

/* The Wilds (north-east) batch: seven great and mid-size islands and eight
 * small cays. Picaroon Palms (I-4) was uploaded with this batch, but the real
 * chart puts it in the Shores of Plenty; it keeps that region here. */
export const WILDS_ISLES = [
  { slug: 'm4-old-faithful-isle', grid: 'M-4', id: 'oldfaithful', name: 'OLD FAITHFUL ISLE', kind: 'large', region: 'wilds', note: 'A high green isle over a long black-rock shore.' },
  { slug: 'q3-marauders-arch', grid: 'Q-3', id: 'marauders', name: "MARAUDER'S ARCH", kind: 'large', region: 'wilds', note: 'A stone arch and broken camp in the north-east.' },
  { slug: 'r12-krakens-fall', grid: 'R-12', id: 'krakensfall', name: "KRAKEN'S FALL", kind: 'large', region: 'wilds', note: 'A dark isle under the shadow of a kraken rock.' },
  { slug: 'm10-shipwreck-bay', grid: 'M-10', id: 'shipwreckbay', name: 'SHIPWRECK BAY', kind: 'large', region: 'wilds', note: 'A wreck-strewn bay behind a crooked reef.' },
  { slug: 'o11-crooked-masts', grid: 'O-11', id: 'crookedmasts', name: 'THE CROOKED MASTS', kind: 'large', region: 'wilds', note: 'A dead forest of leaning masts and slate cliffs.' },
  { slug: 'p7-sunken-grove', grid: 'P-7', id: 'sunkengrove', name: 'THE SUNKEN GROVE', kind: 'large', region: 'wilds', note: 'A drowned grove ringed by green shallows.' },

  { slug: 'n6-blind-mans-lagoon', grid: 'N-6', id: 'blindmans', name: "BLIND MAN'S LAGOON", kind: 'small', region: 'wilds', note: 'A hidden lagoon behind a blind rock wall.' },
  { slug: 'r5-black-water-enclave', grid: 'R-5', id: 'blackwater', name: 'BLACK WATER ENCLAVE', kind: 'small', region: 'wilds', note: 'A dark cay in a ring of black water.', keyBg: { r: 74, g: 75, b: 68 }, keyTol: 55 },
  { slug: 'o3-black-sand-atoll', grid: 'O-3', id: 'blacksand', name: 'BLACK SAND ATOLL', kind: 'small', region: 'wilds', note: 'A low atoll of black sand and bleached deadwood.' },
  { slug: 'k4-scurvy-isley', grid: 'K-4', id: 'scurvy', name: 'SCURVY ISLEY', kind: 'small', region: 'wilds', note: 'A sour little isle with a hard landing.' },
  { slug: 'o9-isle-of-last-words', grid: 'O-9', id: 'lastwords', name: 'ISLE OF LAST WORDS', kind: 'small', region: 'wilds', note: 'A quiet isle of old graves and leaning markers.' },
  { slug: 'r10-tri-rock-isle', grid: 'R-10', id: 'trirock', name: 'TRI-ROCK ISLE', kind: 'small', region: 'wilds', note: 'Three rock teeth over a narrow sand shelf.' },
  { slug: 's11-liars-backbone', grid: 'S-11', id: 'liarsbackbone', name: "LIAR'S BACKBONE", kind: 'small', region: 'wilds', note: 'A bent spine of rock above the eastern swell.' },
  { slug: 'q11-shiver-retreat', grid: 'Q-11', id: 'shiver', name: 'SHIVER RETREAT', kind: 'small', region: 'wilds', note: 'A cold little retreat behind a grey reef.' },
  { slug: 'i4-picaroon-palms', grid: 'I-4', id: 'picaroon', name: 'PICAROON PALMS', kind: 'small', region: 'shore', note: 'A palm-covered rock in the Shores of Plenty.' }
];

/* The Devil's Roar (south-east) batch: five great and mid-size volcanic
 * islands and seven small cays. The upload grid token is authority for the
 * folder; the chart keeps the canonical square (x19-scorched-pass is X-11). */
export const ROAR_ISLES = [
  { slug: 'v23-ashen-reaches', grid: 'V-23', id: 'ashenreaches', name: 'ASHEN REACHES', kind: 'large', region: 'roar', note: 'A black ridge of ash and lava over a wide dark bay.' },
  { slug: 'v12-fetchers-rest', grid: 'V-12', id: 'fetchers', name: "FETCHER'S REST", kind: 'large', region: 'roar', note: 'A broken volcanic isle with a long southern shelf.' },
  { slug: 'w14-flintlock-peninsula', grid: 'W-14', id: 'flintlock', name: 'FLINTLOCK PENINSULA', kind: 'large', region: 'roar', note: 'A hooked peninsula round a hot inner bay.', keyMode: 'silhouette' },
  { slug: 'y16-rubys-fall', grid: 'Y-16', id: 'rubysfall', name: "RUBY'S FALL", kind: 'large', region: 'roar', note: 'A red lava fall runs to the sea under a black peak.', keyMode: 'silhouette' },
  { slug: 'w21-devils-thirst', grid: 'W-21', id: 'devilsthirst', name: "THE DEVIL'S THIRST", kind: 'large', region: 'roar', note: 'A dry isle of cracked basalt and glowing vents.' },

  { slug: 'x18-brimstone-rock', grid: 'X-18', id: 'brimstone', name: 'BRIMSTONE ROCK', kind: 'small', region: 'roar', note: 'A smoking rock stack ringed by hot shallows.', keyMode: 'silhouette' },
  { slug: 'u14-cinder-islet', grid: 'U-14', id: 'cinder', name: 'CINDER ISLET', kind: 'small', region: 'roar', note: 'A low cinder cay split by a lava channel.' },
  { slug: 'y13-cursewater-shores', grid: 'Y-13', id: 'cursewater', name: 'CURSEWATER SHORES', kind: 'small', region: 'roar', note: 'A black sand shore under a cursed red sky.' },
  { slug: 'u16-forsaken-brink', grid: 'U-16', id: 'brink', name: 'THE FORSAKEN BRINK', kind: 'small', region: 'roar', note: 'A thin brink of rock above the boiling surf.', keyMode: 'silhouette' },
  { slug: 'z18-glowstone-cay', grid: 'Z-18', id: 'glowstone', name: 'GLOWSTONE CAY', kind: 'small', region: 'roar', note: 'A small cay lit by glowing stone.', keyMode: 'silhouette' },
  { slug: 'y20-magmas-tide', grid: 'Y-20', id: 'magmatide', name: "MAGMA'S TIDE", kind: 'small', region: 'roar', note: 'A lava tongue reaches the tide line.' },
  { slug: 'x19-scorched-pass', grid: 'X-11', id: 'scorched', name: 'SCORCHED PASS', kind: 'small', region: 'roar', note: 'A scorched channel between two black rocks.' }
];

/* The Frozen Frontier (south-west) batch: the ice region sweep. Six new live
 * isles join the frost table in js/world.js (A-22, B-19, B-24, C-18, D-25 and
 * the Frostbound Seapost at E-20); Rime Cay, Rimehold and Shatterglass Reach
 * reuse the existing frost ids. Zero green grass: snow, glacier ice, slate and
 * frost-pine only. */
export const FROST_ISLES = [
  { slug: 'c21-rimehold-outpost', grid: 'C-21', id: 'rimehold', name: 'RIMEHOLD GLACIAL OUTPOST', short: 'RIMEHOLD', kind: 'outpost', region: 'frost', note: 'A terraced glacial outpost round a frozen inner harbor.', keyMode: 'silhouette' },
  { slug: 'c18-glaciers-maw-fort', grid: 'C-18', id: 'glaciersmaw', name: "GLACIER'S MAW FORT", short: "GLACIER'S MAW", kind: 'fort', region: 'frost', note: 'A stone fort inside the open mouth of an ice cliff.', keyMode: 'silhouette' },
  { slug: 'e23-shatterglass-reach', grid: 'E-23', id: 'shatterglass', name: 'SHATTERGLASS REACH', kind: 'large', region: 'frost', note: 'A broken field of blue ice over a frozen shelf.', keyMode: 'silhouette' },
  { slug: 'a22-wraithwind-spire', grid: 'A-22', id: 'wraithwind', name: 'WRAITHWIND SPIRE', kind: 'large', region: 'frost', note: 'A needle of dark slate under the wind.', keyMode: 'silhouette' },
  { slug: 'b24-frostfang-caldera', grid: 'B-24', id: 'frostfang', name: 'FROSTFANG CALDERA', kind: 'large', region: 'frost', note: 'A ring of snow-capped rock round a frozen crater.', keyMode: 'silhouette' },
  { slug: 'b19-driftice-islet', grid: 'B-19', id: 'driftice', name: 'DRIFTICE ISLET', kind: 'small', region: 'frost', note: 'A low islet packed round with drift ice.', keyMode: 'silhouette' },
  { slug: 'd25-shivering-shoals', grid: 'D-25', id: 'shivering', name: 'SHIVERING SHOALS', kind: 'small', region: 'frost', note: 'A cold shoal that the swell breaks over.', keyMode: 'silhouette' },
  { slug: 'a16-rime-cay', grid: 'A-16', id: 'rimecay', name: 'RIME CAY', kind: 'small', region: 'frost', note: 'A small cay rimed white on every side.', keyMode: 'silhouette' },
  { slug: 'e20-frostbound-seapost', grid: 'E-20', id: 'frostbound', name: 'FROSTBOUND SEAPOST', short: 'FROSTBOUND', kind: 'seaport', region: 'frost', note: 'A trading post on stilts above the ice water.', keyMode: 'silhouette', keyTopClean: 0.16 }
];

/* The Pass 1 Island & Loot batch: seven small islands and six Sea Forts.
 * Every small island already has live terrain in js/world.js; the six forts
 * join the fort table there. Roar rows carry `grade: 'roar'` (green foliage is
 * graded to ash brown) and the Wilds rows `grade: 'wilds'` (moody desaturation). */
export const PASS1_ISLES = [
  { slug: 'g3-salty-sands', grid: 'G-3', id: 'saltysands', name: 'SALTY SANDS', kind: 'small', region: 'shore', note: 'Two pale sand islets inside one turquoise reef.' },
  { slug: 'c11-sea-dogs-rest', grid: 'C-11', id: 'seadogrest', name: "SEA DOG'S REST", kind: 'small', region: 'shore', note: 'A quiet anchorage south of the Sea Dog tavern.' },
  { slug: 'f18-old-salts-atoll', grid: 'F-18', id: 'oldsalts', name: 'OLD SALTS ATOLL', kind: 'small', region: 'ancient', note: 'A ring of old rock round a shallow green lagoon.' },
  { slug: 'q6-plunderers-plight', grid: 'Q-6', id: 'plight', name: "PLUNDERER'S PLIGHT", kind: 'small', region: 'wilds', grade: 'wilds', note: 'A hard grey cay that has taken more ships than it has saved.' },
  { slug: 'p13-shark-tooth-key', grid: 'P-13', id: 'sharktooth', name: 'SHARK TOOTH KEY', kind: 'small', region: 'wilds', grade: 'wilds', note: 'A tooth of rock over a cold green shelf.' },
  { slug: 'v19-flames-end', grid: 'V-19', id: 'flamesend', name: "FLAME'S END", kind: 'small', region: 'roar', grade: 'roar', note: 'A dead volcano and a long ash bar in the Devil\'s Roar.' },
  { slug: 'u21-roaring-sands', grid: 'U-21', id: 'roaringsands', name: 'ROARING SANDS', kind: 'small', region: 'roar', grade: 'roar', note: 'Black sand and hot vents under the ash cloud.' },

  { slug: 'j6-royal-crest-fortress', grid: 'J-6', id: 'royalcrest', name: 'ROYAL CREST FORTRESS', kind: 'fort', region: 'shore', note: 'A crown-shaped stone fort over a wide blue bay.' },
  { slug: 'b11-imperial-crown-fortress', grid: 'B-11', id: 'imperialcrown', name: 'IMPERIAL CROWN FORTRESS', kind: 'fort', region: 'shore', note: 'A tall keep on a green headland with a long landing.' },
  { slug: 'f19-ancient-gold-fortress', grid: 'F-19', id: 'ancientgold', name: 'ANCIENT GOLD FORTRESS', kind: 'fort', region: 'ancient', note: 'A gold-hung keep on an old limestone shelf.' },
  { slug: 'k21-old-brinestone-fortress', grid: 'K-21', id: 'brinestone', name: 'OLD BRINESTONE FORTRESS', kind: 'fort', region: 'ancient', note: 'A salt-eaten fort on a narrow rock bridge.' },
  { slug: 's6-traitors-fate-fortress', grid: 'S-6', id: 'traitorsfate', name: "TRAITOR'S FATE FORTRESS", kind: 'fort', region: 'wilds', grade: 'wilds', note: 'A dark fort above a wreck-strewn channel.' },
  { slug: 'p14-mercys-end-fortress', grid: 'P-14', id: 'mercysend', name: "MERCY'S END FORTRESS", kind: 'fort', region: 'wilds', grade: 'wilds', note: 'A grim keep at the end of a black reef.' }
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
  { slug: 'y12-brians-bazaar', grid: 'Y-12', id: 'brians', name: "BRIAN'S BAZAAR", region: 'roar', shared: 'roar' },
  { slug: 'u20-roaring-traders', grid: 'U-20', id: 'roaringtraders', name: 'ROARING TRADERS', region: 'roar', shared: 'roar' }
];

/* The Devil's Roar seaposts use their own shared painting: charred basalt, a
 * fire-lit pier and no green anywhere. The shore/ancient/wilds seaposts keep
 * maps/_shared/seapost-ground.png. */
export const ROAR_TEMPLATE = {
  slug: 'roar-seapost-template', grid: '', id: 'roar-seapost-template', name: 'ROAR SEAPOST TEMPLATE', region: 'roar',
  note: 'The shared Devil\'s Roar seapost painting: a fire-lit stall on a basalt rock.'
};

export const TEMPLATE = {
  slug: 'seapost-template', grid: '', id: '', name: 'SEAPOST TEMPLATE', region: 'shore',
  note: 'The shared seapost painting: trader stall, long pier and reef shelf.'
};

export const ALL_SHOTS = SCENIC.concat(OUTPOSTS, SEAPOSTS, [TEMPLATE]).map(function (e) { return e.slug; });
