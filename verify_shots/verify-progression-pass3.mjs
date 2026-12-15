/* Keg Lords — Pass 3 progression, economy pacing, guild milestones and NPC menus.
 * Run with the local server on :3005 and headless Chromium:
 *   node verify_shots/verify-progression-pass3.mjs
 */
import { chromium } from 'playwright';

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 512, height: 384 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block'
});
const page = await context.newPage();
const bad = [], errors = [], logs = [];
page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', r => bad.push('FAILED ' + r.url()));
page.on('pageerror', e => errors.push(String((e && e.message) || e)));
page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });

const results = [];
function ck(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? null : detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
}

await page.goto(TARGET, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.Extras && window.Town && window.Portraits && window.Crew && window.Cosmetics && window.Emissary && window.IslandDiorama && window.SailMotif, null, { timeout: 120000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.Extras && window.Town && window.Portraits && window.Crew && window.Cosmetics && window.Emissary && window.IslandDiorama && window.SailMotif, null, { timeout: 120000 });
await page.waitForTimeout(500);

const rect = await page.evaluate(() => {
  const r = document.getElementById('screen').getBoundingClientRect();
  return { left: r.left, top: r.top, w: r.width, h: r.height };
});
function css(px, py) { return [rect.left + (px / 480) * rect.w, rect.top + (py / 320) * rect.h]; }
async function tap(px, py) { const p = css(px, py); await page.mouse.click(p[0], p[1], { delay: 20 }); await page.waitForTimeout(100); }

/* ---- fresh run + starter maps ---- */
const start = await page.evaluate(() => {
  Game.newGame();
  return { state: Game.state, mode: Game.g.mode, maps: Game.g.maps.length, fresh: Game.g.maps.filter(m => !m.dug).length };
});
ck('new game starts at sea with two fresh starter maps', start.state === 'play' && start.mode === 'sail' && start.maps === 2 && start.fresh === 2, start);

/* ---- shipwright shop UI: class tab, rank lock, refit purchase ---- */
await page.evaluate(() => {
  Extras.close();
  Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 0;
  Crew.S.personal = 12000; Crew.save();
  Town.open('ship');
});
await page.waitForTimeout(200);
ck('shipwright shop opens in portrait/diorama overlay', await page.evaluate(() => Extras.active() && Extras.overWorld() && Extras.util.M.opt.store === 'ship'));
const shipTabs = await page.evaluate(() => {
  const s = Town.STORES.ship.tabs;
  return {
    tabs: s.map(t => t.id),
    classes: s.find(t => t.id === 'class').items.map(i => ({ id: i.id, req: i.req, price: i.price })),
    motifs: s.find(t => t.id === 'motif').items.map(i => i.id),
    sets: s.find(t => t.id === 'set').items.map(i => ({ id: i.id, req: i.req }))
  };
});
ck('shipwright has CLASS and MOTIFS tabs with rank gates', shipTabs.tabs.includes('class') && shipTabs.tabs.includes('motif') && shipTabs.classes.length === 3 && shipTabs.classes[1].req === 2 && shipTabs.classes[2].req === 3, shipTabs.classes);
ck('motif tab holds standard and guild milestone motifs', shipTabs.motifs.includes('mo_none') && shipTabs.motifs.includes('mo_vault') && shipTabs.motifs.includes('mo_hoard10'), shipTabs.motifs.length);

/* click the CLASS tab (index 2 of 12 tabs) */
await tap(110, 41);
/* row 2 is the brigantine refit at rank 0 -> locked */
await tap(120, 88);
await tap(402, 222);
const lock1 = await page.evaluate(() => ({ owned: !!Cosmetics.cos().owned.klass_brigantine, klass: Cosmetics.cos().ship.klass, rep: Game.g.rep }));
ck('brigantine refit is locked for a SWAB', lock1.owned === false && lock1.klass === 'sloop', lock1);
/* promote to BOSUN and buy through the shop button */
await page.evaluate(() => { Game.g.rep = 1200; Game.save(); });
await tap(402, 222);
const buy1 = await page.evaluate(() => ({ owned: !!Cosmetics.cos().owned.klass_brigantine, klass: Cosmetics.cos().ship.klass, crew: Crew.S.me.ship.klass, speed: Cosmetics.shipClass('brigantine').speed, hull: Cosmetics.shipClass('brigantine').hull }));
ck('BOSUN buys and equips the brigantine refit', buy1.owned && buy1.klass === 'brigantine' && buy1.crew === 'brigantine' && buy1.speed > 1 && buy1.hull > 1, buy1);
/* row 3 is the galleon refit: locked at BOSUN, opens at MASTER MARINER */
await tap(120, 110);
await tap(402, 222);
const lock2 = await page.evaluate(() => ({ owned: !!Cosmetics.cos().owned.klass_galleon, klass: Cosmetics.cos().ship.klass }));
ck('galleon refit is locked at BOSUN', lock2.owned === false && lock2.klass === 'brigantine', lock2);
await page.evaluate(() => { Game.g.rep = 3000; Game.save(); });
await tap(402, 222);
const buy2 = await page.evaluate(() => ({ owned: !!Cosmetics.cos().owned.klass_galleon, klass: Cosmetics.cos().ship.klass, crew: Crew.S.me.ship.klass, speed: Cosmetics.shipClass('galleon').speed, hull: Cosmetics.shipClass('galleon').hull }));
ck('MASTER MARINER buys and equips the galleon refit', buy2.owned && buy2.klass === 'galleon' && buy2.crew === 'galleon' && buy2.speed < 1 && buy2.hull > 1.4, buy2);
await page.evaluate(() => { Extras.close(); Cosmetics.equip('klass_sloop'); Game.g.state = 'play'; });
await page.waitForTimeout(100);

/* ---- shop / cosmetic rank tiers across price thresholds ---- */
const shopGates = await page.evaluate(() => {
  const out = {};
  function setRank(rep) { Game.g.rep = rep; Game.save(); }
  function wallet() { Crew.S.personal = 50000; Crew.save(); }
  wallet();
  setRank(0);
  out.hull0 = Cosmetics.buy('hull_3');
  setRank(400);
  out.hull1 = Cosmetics.buy('hull_3');
  const sets = Town.STORES.ship.tabs.find(t => t.id === 'set').items;
  function setBuy(id, rep) { setRank(rep); wallet(); return sets.find(i => i.id === id).buy(); }
  out.bilge1 = setBuy('set_bilge', 400);
  out.bilge2 = setBuy('set_bilge', 1200);
  out.admiral2 = setBuy('set_admiral2', 1200);
  out.admiral3 = setBuy('set_admiral2', 3000);
  Extras.S().legend.unlocked = false;
  out.legend1 = setBuy('set_legend', 6500);
  Extras.S().legend.unlocked = true;
  out.legend2 = setBuy('set_legend', 6500);
  out.legendShip = { klass: Cosmetics.cos().ship.klass, motif: Cosmetics.cos().ship.motif, title: Cosmetics.cos().ship.emblem };
  Extras.S().legend.unlocked = false;
  out.rankNames = [0, 400, 1200, 3000, 6500].map(r => UI.rankName(r));
  Extras.S().legend.unlocked = true;
  out.legendRank = UI.rankIdx(0);
  out.legendName = UI.rankName(0);
  Extras.S().legend.unlocked = false;
  out.reqTiers = [Cosmetics.reqRank({ price: 0 }), Cosmetics.reqRank({ price: 1200 }), Cosmetics.reqRank({ price: 3200 }), Cosmetics.reqRank({ price: 6500 }), Cosmetics.reqRank({ price: 10000 }), Cosmetics.reqRank({ price: 12500 })];
  return out;
});
ck('hull_3 (1200G) needs DECKHAND', shopGates.hull0.ok === false && /DECKHAND/.test(shopGates.hull0.msg) && shopGates.hull1.ok === true, [shopGates.hull0, shopGates.hull1]);
ck('set_bilge (3200G) needs BOSUN', shopGates.bilge1.ok === false && /BOSUN/.test(shopGates.bilge1.msg) && shopGates.bilge2.ok === true, [shopGates.bilge1, shopGates.bilge2]);
ck('set_admiral2 galleon set needs MASTER MARINER', shopGates.admiral2.ok === false && /MASTER MARINER/.test(shopGates.admiral2.msg) && shopGates.admiral3.ok === true, [shopGates.admiral2, shopGates.admiral3]);
ck('set_legend needs PIRATE LEGEND and fits the top hull', shopGates.legend1.ok === false && /PIRATE LEGEND/.test(shopGates.legend1.msg) && shopGates.legend2.ok === true && shopGates.legendShip.klass === 'galleon' && shopGates.legendShip.motif === 'spectral', [shopGates.legend1, shopGates.legend2, shopGates.legendShip]);
ck('cosmetic price thresholds map to six rank gates', JSON.stringify(shopGates.reqTiers) === '[0,1,2,3,4,5]', shopGates.reqTiers);
ck('Pirate Legend overrides rank name and index', shopGates.rankNames.join(',') === 'SWAB,DECKHAND,BOSUN,MASTER MARINER,PIRATE LORD' && shopGates.legendRank === 5 && shopGates.legendName === 'PIRATE LEGEND', { names: shopGates.rankNames, legendRank: shopGates.legendRank, legendName: shopGates.legendName });

/* ---- restore default ship + cosmetic completeness for legacy/high-tier sets ---- */
const setCheck = await page.evaluate(() => {
  Cosmetics.cos().ship.klass = 'sloop'; Cosmetics.equip('hull_0'); Cosmetics.equip('klass_sloop'); Cosmetics.equip('mo_none');
  const all = Town.SETS.map(s => {
    const hat = Cosmetics.find('ha_' + s.hat);
    const motif = Cosmetics.find('mo_' + s.motif);
    const wrap = Town.STORES.ship.tabs.find(t => t.id === 'set').items.find(i => i.id === s.id);
    let equipOk = false, specOk = false;
    try {
      wrap.equip();
      const spec = Cosmetics.shipSpec();
      specOk = spec.motif === s.motif && spec.klass === s.klass;
      equipOk = Cosmetics.cos().ship.motif === s.motif && !!Cosmetics.cos().owned['ha_' + s.hat] && !!Cosmetics.cos().owned['mo_' + s.motif] && Cosmetics.cos().pirate.hat === s.hat;
      Art.bakeSloop(s.hull, spec);
    } catch (e) { equipOk = false; }
    return { id: s.id, hat: !!hat, motif: !!motif, wrapper: !!wrap, equipOk, specOk, klass: s.klass };
  });
  const guildSets = all.filter(s => ['set_vault13', 'set_angelshare', 'set_legend', 'set_kraken'].includes(s.id));
  const missing = all.filter(s => !s.hat || !s.motif || !s.wrapper || !s.equipOk || !s.specOk);
  Cosmetics.cos().ship.klass = 'sloop'; Cosmetics.cos().ship.motif = 'none'; Crew.S.me.ship.motif = 'none';
  Cosmetics.equip('hull_0'); Cosmetics.equip('klass_sloop'); Cosmetics.equip('mo_none'); Cosmetics.equip('ha_tricorn');
  return { count: all.length, total: Town.SETS.length, missing, guildSets };
});
ck('all 18 ship sets (4 collector + 14 catalogue) have real hat + motif support and equip cleanly', setCheck.count === 18 && setCheck.count === setCheck.total && setCheck.missing.length === 0, { count: setCheck.count, missing: setCheck.missing });
ck('legacy/high-tier sets (vault13, angelshare, legend, kraken) resolve hats, motifs and wrappers', setCheck.guildSets.every(s => s.hat && s.motif && s.wrapper && s.equipOk && s.specOk), setCheck.guildSets);

/* ---- guild milestone coats and hats are listed once in both clothier catalogues and stay earned-only ---- */
const clothCheck = await page.evaluate(() => {
  Extras.close();
  if (!Town.STORES.ship) Town.open('ship');
  const tabs = Town.STORES.cloth.tabs;
  const coats = tabs.find(t => t.id === 'coat').items;
  const hats = tabs.find(t => t.id === 'hat').items;
  const coatIds = coats.map(i => i.id), hatIds = hats.map(i => i.id);
  const reCoat = /^co_(hoard|soul|merch|fish)(10|25|50)$/, reHat = /^ha_(hoard|soul|merch|fish)(10|25|50)$/;
  const coat = coats.find(i => i.id === 'co_hoard10'), hat = hats.find(i => i.id === 'ha_merch50');
  const cos = Cosmetics.cos().owned;
  delete cos.co_hoard10; delete cos.ha_merch50;
  const buyAttempt = coat.buy();
  const unownedEquip = Cosmetics.equip('co_hoard10');
  cos.co_hoard10 = 1; cos.ha_merch50 = 1;
  const eq1 = coat.equip(), eq2 = hat.equip();
  const out = {
    coats: coatIds.filter(x => reCoat.test(x)).length, hats: hatIds.filter(x => reHat.test(x)).length,
    coatDup: coatIds.filter(x => x === 'co_hoard10').length, hatDup: hatIds.filter(x => x === 'ha_hoard10').length,
    buyAttempt, unownedEquip, eq1, eq2,
    equipped: { coat: Cosmetics.cos().pirate.coat, hat: Cosmetics.cos().pirate.hat }
  };
  Extras.close(); Cosmetics.equip('co_crimson'); Cosmetics.equip('ha_tricorn'); Game.g.state = 'play';
  return out;
});
ck('guild milestone coats and hats show once in the clothier and cannot be bought before earning', clothCheck.coats === 12 && clothCheck.hats === 12 && clothCheck.coatDup === 1 && clothCheck.hatDup === 1 && clothCheck.buyAttempt.ok === false && /EARN IT FROM THE GUILD/.test(clothCheck.buyAttempt.msg) && clothCheck.unownedEquip === false && clothCheck.eq1 !== false && clothCheck.eq2 !== false && clothCheck.equipped.coat === 'hoard10' && clothCheck.equipped.hat === 'merch50', clothCheck);

/* ---- sail motif completeness across every style + guild milestones ---- */
const motifCheck = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 96; c.height = 96; const ctx = c.getContext('2d');
  const vals = ['none', 'bone', 'kraken', 'ember', 'spectral', 'gilded', 'parrot', 'compass', 'still', 'vault', 'hoard', 'souls', 'merchant', 'anglers', 'hoard10', 'soul25', 'merch50', 'fish10'];
  const bad = [];
  vals.forEach(m => {
    try { SailMotif.draw(ctx, 48, 8, 80, 36, { motif: m }, { sail: '#fdf6e3', shade: '#d8c8a8', edge: '#8a7448' }); }
    catch (e) { bad.push(m + ':' + e.message); }
  });
  const need = ['bone', 'kraken', 'ember', 'spectral', 'gilded', 'hoard', 'souls', 'merchant', 'anglers', 'vault', 'still'];
  return { bad, kinds: SailMotif.KIND, missing: need.filter(k => SailMotif.KIND.indexOf(k) < 0) };
});
ck('all standard, set and guild motif styles draw cleanly', motifCheck.bad.length === 0 && motifCheck.missing.length === 0, motifCheck);

/* ---- hoard tiers: costs, payouts, upgrade purchase ---- */
const hoardCheck = await page.evaluate(() => {
  Extras.close();
  Extras.reset();
  Crew.S.voyage = null; Crew.S.kit = {}; Crew.S.hoardBase = 0; Crew.S.hoard = 0; Crew.S.hoardTier = 1;
  const costs = Crew.TIERS.map(t => t.cost);
  const kits = Crew.KIT.map(t => t.cost);
  Crew.addHoard(6000);
  const beforeT2 = Crew.hoard();
  const t2 = Crew.unlockNextTier();
  const afterT2 = { tier: Crew.S.hoardTier, hoard: Crew.hoard() };
  Crew.addHoard(14000);
  const t3 = Crew.unlockNextTier();
  const afterT3 = { tier: Crew.S.hoardTier, hoard: Crew.hoard() };
  function payAt(tier) {
    Crew.S.hoardTier = tier; Crew.S.personal = 0; Crew.S.hoardBase = 0; Crew.S.hoard = 0;
    const o = Crew.turnIn(1000, 3, 0);
    return { total: o.total, personal: o.personal, hoard: o.hoard };
  }
  const p2 = payAt(2), p3 = payAt(3);
  Crew.S.hoardTier = 3;
  return { costs, kits, beforeT2, t2, afterT2, t3, afterT3, p2, p3 };
});
ck('hoard tier costs are paced at 6,000 and 14,000 (kit 1,600-5,200)', JSON.stringify(hoardCheck.costs) === '[0,6000,14000]' && hoardCheck.kits.join(',') === '1600,2800,3600,5200', { costs: hoardCheck.costs, kits: hoardCheck.kits });
ck('tier 2 and tier 3 unlock by funding the crew hoard', hoardCheck.t2.ok && hoardCheck.afterT2.tier === 2 && hoardCheck.afterT2.hoard === 0 && hoardCheck.t3.ok && hoardCheck.afterT3.tier === 3 && hoardCheck.afterT3.hoard === 0, hoardCheck);
ck('tier 3 pays +15% crew hoard over tier 2', hoardCheck.p3.total === hoardCheck.p2.total && hoardCheck.p3.hoard > hoardCheck.p2.hoard && Math.abs(hoardCheck.p3.hoard / hoardCheck.p2.hoard - 1.15) < 0.02, { p2: hoardCheck.p2, p3: hoardCheck.p3 });

/* ---- auto leads: starter map completion, voyage stage completion, landfall sync, cap ---- */
const leadCheck = await page.evaluate(async () => {
  Extras.close();
  Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.sloop.chests = [];
  Game.g.upgrades.shovel = 1;
  /* starter map dug to completion through the real [A] action */
  const m = Game.randomMap();
  Game.g.mode = 'foot'; Game.g.carry = null; Game.g.groundChest = null;
  Game.g.maps = [m]; Game.g.digCooldown = 0;
  Game.g.player.x = m.x; Game.g.player.y = m.y;
  Game.pressA(); Game.g.digCooldown = 0; Game.pressA();
  Game.g.mode = 'sail';
  const afterDig = { dug: !!m.dug, count: Game.g.maps.length, fresh: Game.g.maps.filter(x => !x.dug).length };
  /* voyage stage completion */
  Game.g.maps = [];
  Game.stageComplete({ faction: 'hoarders', stageDone: true, chests: [], bonusChests: 0 });
  const afterStage = { count: Game.g.maps.length, fresh: Game.g.maps.filter(x => !x.dug).length };
  /* landfall cargo stow via live update loop */
  Game.g.maps = [];
  Crew.S.voyage = { id: 'verify-voyage', status: 'landfall', cargo: [{ tier: 1, ashen: false }], stowed: false, faction: 'hoarders', toName: 'TEST', fromName: 'TEST', from: 'merrick', to: 'crook', arrivalAt: Date.now(), remainingMs: 0 };
  Crew.save();
  await new Promise(r => setTimeout(r, 900));
  const afterVoyage = { count: Game.g.maps.length, fresh: Game.g.maps.filter(x => !x.dug).length, status: Crew.S.voyage && Crew.S.voyage.status, cargoMoved: Game.g.sloop.chests.length };
  /* claim deduped fresh leads cap */
  Game.g.maps = [];
  let added = 0;
  for (let i = 0; i < 7; i++) if (Game.ensureLead('TEST LEAD')) added++;
  const cap = { added, count: Game.g.maps.length, fresh: Game.g.maps.filter(x => !x.dug).length };
  Crew.S.voyage = null; Crew.save();
  return { afterDig, afterStage, afterVoyage, cap };
});
ck('digging the starter map spawns a fresh Bottled Lead automatically', leadCheck.afterDig.dug && leadCheck.afterDig.count === 2 && leadCheck.afterDig.fresh === 1, leadCheck.afterDig);
ck('completing a voyage stage spawns a fresh Tavern Rumor', leadCheck.afterStage.count === 1 && leadCheck.afterStage.fresh === 1, leadCheck.afterStage);
ck('landfall cargo sync spawns a fresh Tavern Rumor', leadCheck.afterVoyage.status === 'done' && leadCheck.afterVoyage.cargoMoved === 1 && leadCheck.afterVoyage.count >= 1 && leadCheck.afterVoyage.fresh >= 1, leadCheck.afterVoyage);
ck('fresh leads cap at five so the satchel never floods', leadCheck.cap.added === 5 && leadCheck.cap.count === 5 && leadCheck.cap.fresh === 5, leadCheck.cap);

/* ---- dedicated Trade Syndicate keeper + cargo flow through TALK ---- */
await page.evaluate(() => { Extras.close(); Extras.reset(); Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 0; Crew.S.personal = 1000; Crew.S.bag = []; Crew.save(); Game.save(); Portraits.talkSyndicate(); });
await page.waitForTimeout(120);
const syn = await page.evaluate(() => {
  const M = Extras.util.M;
  const labels = M.opt.menu().map(m => m.label);
  const info = { key: M.opt.key, title: Portraits.INFO.syndicate && Portraits.INFO.syndicate.name, bust: !!Portraits.BUST.syndicate, sp: !!Portraits.SP.syndic, labels, lines: M.opt.lines };
  const before = { personal: Crew.personal(), xp: Extras.S().xp.merchant | 0 };
  M.opt.menu()[0].fn();             /* cargo desk */
  Extras.pressA(); Extras.pressA();  /* take the first cargo (rum) */
  info.contractTaken = Extras.S().contract && Extras.S().contract.kind;
  Extras.pressA(); Extras.pressA();  /* deliver the cargo */
  info.contractDone = Extras.S().contract;
  info.pay = { personal: Crew.personal() - before.personal, xp: (Extras.S().xp.merchant | 0) - before.xp };
  return info;
});
ck('Trade Syndicate has its own keeper portrait key and bust', syn.key === 'syndicate' && syn.title === 'TRADE SYNDICATE KEEPER' && syn.bust && syn.sp, syn);
ck('Trade Syndicate menu runs cargo desk, standing and leave (no Larinna/Bounty fallback)', syn.labels.some(l => /CARGO DESK/.test(l)) && syn.labels.some(l => /SYNDICATE STANDING/.test(l)) && syn.labels.includes('LEAVE') && !syn.labels.some(l => /BOUNTY|LARINNA/i.test(l)) && !/LARINNA/i.test(syn.lines.join(' ')), syn.labels);
ck('Trade Syndicate cargo contract can be taken and delivered for gold + guild XP', syn.contractTaken === 'rum' && syn.contractDone === null && syn.pay.personal > 0 && syn.pay.xp >= 200, syn.pay);
ck('talkGuild(merchant) and legacy talkVance both open the Syndicate desk', await page.evaluate(() => {
  Extras.close(); Portraits.talkGuild('merchant'); const a = Extras.util.M.opt.key; Extras.close();
  Portraits.talkVance(); const b = Extras.util.M.opt.key; Extras.close(); return a === 'syndicate' && b === 'syndicate';
}));

/* ---- portrait TALK menus for generic outposts ---- */
const outpost = await page.evaluate(() => {
  const out = {};
  function menuOf(M) { return typeof M.opt.menu === 'function' ? M.opt.menu() : M.opt.menu; }
  function open(kind) { Extras.close(); Game.g.state = 'play'; Portraits.talkOutpost(kind, { island: 'merrick', region: 'shore' }); return Extras.util.M; }
  for (const kind of ['tavern', 'seadog', 'wright', 'hoarder', 'hunter', 'outfitter', 'weapons', 'trader', 'guild']) {
    const M = open(kind);
    out[kind] = { key: M.opt.key, labels: menuOf(M).map(m => m.label), lines: M.opt.lines };
    Extras.close();
  }
  /* varied in-character lines: three opens of the tavern rotate the opener */
  const opens = [];
  for (let i = 0; i < 4; i++) { const M = open('tavern'); opens.push(M.opt.lines[0]); Extras.close(); }
  out.tavernVariants = new Set(opens).size;
  /* tavern rumor action */
  Game.g.maps = [];
  let M = open('tavern');
  menuOf(M)[0].fn();
  out.rumor = { count: Game.g.maps.length };
  Extras.close();
  /* shipwright patch hull action */
  Game.g.hullWear = 5; Crew.S.personal = 500; Crew.save();
  M = open('wright');
  menuOf(M)[1].fn();
  out.patch = { hullWear: Game.g.hullWear, personal: Crew.personal() };
  Extras.close();
  /* hoarder sealed chart action */
  Game.g.maps = []; Crew.S.personal = 500; Crew.save();
  M = open('hoarder');
  menuOf(M)[0].fn();
  out.sealed = { count: Game.g.maps.length, personal: Crew.personal() };
  Extras.close();
  /* hunter sell fish action */
  const fishId = Object.keys(Fishing.BY)[0];
  Extras.S().bag = [{ kind: 'fish', id: fishId, val: 80, cook: 0, tr: true }];
  Crew.S.personal = 500; Crew.save();
  M = open('hunter');
  const beforeFish = Crew.personal();
  menuOf(M)[0].fn();
  out.fish = { bagFish: Extras.S().bag.filter(e => e.kind === 'fish').length, gained: Crew.personal() - beforeFish };
  Extras.close();
  /* misrouted legacy kinds sanitize cleanly */
  Portraits.talkOutpost('guild:merchant', {}); out.merchantAlias = Extras.util.M.opt.key; Extras.close();
  Portraits.talkOutpost('guild:souls', {}); out.soulsAlias = Extras.util.M.opt.key; Extras.close();
  Portraits.talkOutpost('unknown-npc', {}); out.fallback = Extras.util.M.opt.key; Extras.close();
  /* shop-keeper TALK action opens the outpost market with the hotspot's own category */
  Game.g.state = 'play'; Game.g.mode = 'sail';
  Portraits.talkOutpost('outfitter', { cat: 2 }); menuOf(Extras.util.M)[0].fn();
  out.openShop = { state: Game.g.state, cat: Game.g.shopCat, sel: Game.g.shopSel };
  Extras.close(); Game.g.state = 'play';
  /* guild envoy milestone summary action populates the reply without throwing */
  Portraits.talkOutpost('guild', {}); menuOf(Extras.util.M)[1].fn();
  Extras.pressA && Extras.close(); out.guildSummary = true;
  return out;
});
ck('every generic outpost NPC opens the portrait TALK system with clear actions', outpost.tavern.key === 'tavern' && outpost.seadog.key === 'seadog' && outpost.wright.key === 'wright' && outpost.hoarder.key === 'hoarder' && outpost.hunter.key === 'hunter' && outpost.outfitter.key === 'outfitter' && outpost.weapons.key === 'weapons' && outpost.trader.key === 'trader' && outpost.guild.key === 'guild' && outpost.tavern.labels.includes('ASK FOR A TAVERN RUMOR') && outpost.tavern.labels.includes('LEAVE') && outpost.seadog.labels.includes('HEAR THE LOCAL GOSSIP') && outpost.wright.labels.includes('OPEN THE SHIPWRIGHT SHOP') && outpost.wright.labels.some(l => /PATCH MY HULL/.test(l)) && outpost.hoarder.labels.some(l => /BUY A SEALED CHART/.test(l)) && outpost.hunter.labels.some(l => /SELL ALL FISH/.test(l)) && outpost.hunter.labels.some(l => /MILESTONES/.test(l)) && outpost.outfitter.labels.includes('OPEN THE SHOP') && outpost.weapons.labels.includes('OPEN THE SHOP') && outpost.trader.labels.includes('OPEN THE SHOP') && outpost.guild.labels.includes('OPEN THE GUILD LEDGER') && outpost.guild.labels.some(l => /GUILD MILESTONES/.test(l)), Object.fromEntries(Object.entries(outpost).filter(([k]) => ['tavern','seadog','wright','hoarder','hunter','outfitter','weapons','trader','guild'].includes(k))));
ck('outpost keepers have varied in-character lines', outpost.tavernVariants >= 2 && outpost.tavern.lines[1].length > 30 && outpost.wright.lines.join(' ').match(/BRIGANTINE|GALLEON|HULL/), { variants: outpost.tavernVariants, wright: outpost.wright.lines.slice(0, 2) });
ck('tavern rumor, hull patch, sealed chart, fish selling and shop-desk actions work', outpost.rumor.count === 1 && outpost.patch.hullWear === 0 && outpost.patch.personal === 380 && outpost.sealed.count === 1 && outpost.sealed.personal === 350 && outpost.fish.bagFish === 0 && outpost.fish.gained > 0 && outpost.openShop.state === 'shop' && outpost.openShop.cat === 2 && outpost.guildSummary, { rumor: outpost.rumor.count, patch: outpost.patch, sealed: outpost.sealed, fish: outpost.fish, openShop: outpost.openShop });
ck('legacy merchant/souls/unknown outpost kinds route to Syndicate / Olivia / tavern', outpost.merchantAlias === 'syndicate' && outpost.soulsAlias === 'olivia' && outpost.fallback === 'tavern', { m: outpost.merchantAlias, s: outpost.soulsAlias, f: outpost.fallback });

/* ---- diorama route pins + overworld actors ---- */
const route = await page.evaluate(async () => {
  const res = {};
  function call(name, h, ctx) { Extras.close(); const ok = Portraits.talkDiorama(h, ctx || { islandId: 'merrick', region: 'shore' }); res[name] = { ok, key: ok ? Extras.util.M.opt.key : null }; Extras.close(); return ok; }
  call('tavern', { id: 'tavern', action: 'tavern' });
  call('seadog', { id: 'tavern', action: 'tavern' }, { islandId: 'seadog', slug: 'g13-glorious-sea-dog', region: 'shore' });
  call('trade', { id: 'trading', action: 'shop', name: 'NW TRADING COMPANY', cat: 2 });
  call('sanctuaryTrade', { id: 'trade', action: 'guild', name: 'SANCTUARY TRADE' });
  call('skull', { id: 'skull', action: 'guild', name: 'GOLDEN SANDS SKULL' });
  call('treasure', { id: 'treasure', action: 'guild', name: 'GOLDEN SANDS TREASURE' });
  call('shipwright', { id: 'shipwright', action: 'shop', name: 'LARINNA\'S SHIPWRIGHT', cat: 0 });
  call('outfitter', { id: 'outfitter', action: 'shop', name: 'SANCTUARY OUTFITTER', cat: 2 });
  call('weapons', { id: 'weapons', action: 'shop', name: 'PLUNDER WEAPONS', cat: 0 });
  call('trader', { id: 'trader', action: 'shop', name: 'FROSTBOUND TRADER', cat: 2 });
  call('rimeholdGuild', { id: 'guild', action: 'guild', name: 'RIMEHOLD HOARDER TENT' });
  call('genericGuild', { id: 'guild', action: 'guild', name: 'DAGGER TOOTH GUILD' });
  const pier = Portraits.talkDiorama({ id: 'eastpier', action: 'shop', name: 'EAST T-PIER' }, { islandId: 'merrick' });
  const lore = Portraits.talkDiorama({ id: 'mooring', action: 'talk', name: 'SALTY SANDS MOORING' }, { islandId: 'merrick' });
  Extras.close();
  Game.g.state = 'play'; Game.g.mode = 'sail';
  return { res, pier, lore };
});
ck('diorama pins route taverns, guild tents, shops and shipwrights to portrait TALK', route.res.tavern.key === 'tavern' && route.res.seadog.key === 'seadog' && route.res.trade.key === 'syndicate' && route.res.sanctuaryTrade.key === 'syndicate' && route.res.skull.key === 'olivia' && route.res.treasure.key === 'hoarder' && route.res.shipwright.key === 'wright' && route.res.outfitter.key === 'outfitter' && route.res.weapons.key === 'weapons' && route.res.trader.key === 'trader' && route.res.rimeholdGuild.key === 'hoarder' && route.res.genericGuild.key === 'guild' && route.pier === false && route.lore === false, route.res);

/* ---- guild milestones at 10 / 25 / 50: coat + hat + motif per guild + perks ---- */
const guild = await page.evaluate(() => {
  Extras.close();
  Extras.reset();
  const cos = Cosmetics.cos().owned;
  const gids = ['hoarders', 'souls', 'merchant', 'anglers'];
  gids.forEach(g => [10, 25, 50].forEach(L => {
    Extras.milestoneRewards(g, L).forEach(id => { delete cos[id]; });
  }));
  delete cos.co_royal;
  const rows = [];
  for (const gid of gids) {
    Extras.S().xp[gid] = 0;
    for (const L of [10, 25, 50]) {
      const target = Extras.need(L);
      const cur = Extras.S().xp[gid] | 0;
      Extras.guildXp(gid, target - cur);
      const ids = Extras.milestoneRewards(gid, L);
      const hat = Cosmetics.find(ids[1]);
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const ctx = c.getContext('2d');
      let draw = true; try { SailMotif.draw(ctx, 32, 5, 55, 30, { motif: Cosmetics.find(ids[2]).val }, { sail: '#fff', shade: '#ddd', edge: '#000' }); } catch (e) { draw = false; }
      rows.push({
        gid, L, level: Extras.levelOf(gid), ids, owned: ids.map(id => !!cos[id]), found: ids.map(id => !!Cosmetics.find(id)),
        perk: Extras.guildPerk(gid), hatPal: !!(hat && Cosmetics.HAT[hat.val] && Cosmetics.HAT[hat.val].name), draw,
        prefixOk: ids[0].indexOf('co_') === 0 && ids[1].indexOf('ha_') === 0 && ids[2].indexOf('mo_') === 0
      });
    }
  }
  return {
    rows, maxed: Extras.maxedGuilds(), legend: Extras.legendUnlocked(), royal: !!cos.co_royal,
    nextAfter: gids.map(g => Extras.nextMilestone(g)), rankIdx: UI.rankIdx(0), rankName: UI.rankName(0)
  };
});
const badMilestones = guild.rows.filter(r => !r.owned.every(Boolean) || !r.found.every(Boolean) || !r.prefixOk || !r.draw || !r.hatPal || r.level < r.L);
ck('every guild at 10/25/50 grants its coat, hat and sail motif', badMilestones.length === 0 && guild.rows.length === 12, badMilestones);
ck('guild perk scales +5% at 25 and +10% at 50', guild.rows.filter(r => r.L === 10).every(r => r.perk === 1) && guild.rows.filter(r => r.L === 25).every(r => r.perk === 1.05) && guild.rows.filter(r => r.L === 50).every(r => r.perk === 1.10), guild.rows.map(r => [r.gid, r.L, r.perk]));
ck('three maxed guilds crown Pirate Legend and grant the Royal Coat', guild.maxed === 4 && guild.legend && guild.royal && guild.rankIdx === 5 && guild.rankName === 'PIRATE LEGEND', { maxed: guild.maxed, legend: guild.legend, royal: guild.royal, rankIdx: guild.rankIdx, name: guild.rankName });
ck('all milestone checklists complete (nextMilestone returns 0)', guild.nextAfter.every(n => n === 0), guild.nextAfter);

/* ---- guild hub render + milestone detail navigation through real canvas taps ---- */
await page.evaluate(() => { Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail'; Extras.openHub(3); });
await page.waitForTimeout(180);
await tap(393, 82);   /* first guild REWARDS button */
const hubDetail = await page.evaluate(() => ({ tab: Extras.util.M.tab, mguild: Extras.util.M.mguild }));
ck('guild hub opens a milestone detail view from the rewards button', hubDetail.tab === 3 && hubDetail.mguild === 'hoarders', hubDetail);
await tap(396, 259);  /* BACK */
const hubBack = await page.evaluate(() => ({ mguild: Extras.util.M.mguild, active: Extras.active() }));
ck('guild milestone detail returns to the guild list', hubBack.mguild === null && hubBack.active, hubBack);
await page.evaluate(() => Extras.close());

/* ---- faction tiers scale with rank, base unlocks unchanged ---- */
const emissary = await page.evaluate(() => {
  Extras.close();
  const out = {};
  const base = () => Emissary.unlocked('hoarders') && Emissary.unlocked('souls') && Emissary.unlocked('merchant') && Emissary.unlocked('anglers');
  for (const rep of [0, 400, 1200, 3000, 6500]) {
    Game.g.rep = rep; Extras.S().legend.unlocked = false;
    out['r' + rep] = { tier: Emissary.factionTier(), mul: Emissary.tierMul(), reaper: Emissary.unlocked('reaper'), baseOpen: base() };
  }
  Extras.S().legend.unlocked = true; Game.g.rep = 0;
  out.legend = { tier: Emissary.factionTier(), mul: Emissary.tierMul(), baseOpen: base(), reaper: Emissary.unlocked('reaper') };
  Extras.S().legend.unlocked = false;
  return out;
});
ck('base factions stay open at every rank and Reaper unlocks at BOSUN', emissary.r0.baseOpen && emissary.r1200.baseOpen && !emissary.r0.reaper && emissary.r400.reaper === false && emissary.r1200.reaper === true, emissary);
ck('emissary tiers rise II at MASTER MARINER, III at PIRATE LORD, LEGEND at Pirate Legend', emissary.r0.tier === 'I' && emissary.r0.mul === 1 && emissary.r1200.tier === 'I' && emissary.r3000.tier === 'II' && emissary.r3000.mul === 1.10 && emissary.r6500.tier === 'III' && emissary.r6500.mul === 1.20 && emissary.legend.tier === 'LEGEND' && emissary.legend.mul === 1.25 && emissary.legend.baseOpen, emissary);

/* ---- final frames render cleanly ---- */
await page.evaluate(() => { Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 1200; });
await page.waitForTimeout(400);

ck('zero console errors during headless Chromium run', logs.length === 0, logs);
ck('zero page errors during headless Chromium run', errors.length === 0, errors);
ck('zero failed/4xx network requests during headless Chromium run', bad.length === 0, bad);

await browser.close();
const failed = results.filter(r => !r.ok);
console.log('\n' + (results.length - failed.length) + ' passed, ' + failed.length + ' failed');
if (failed.length) process.exitCode = 1;
