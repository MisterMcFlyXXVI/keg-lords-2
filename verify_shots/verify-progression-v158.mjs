/* Keg Lords — v158 progression, NPC, bounty, sailing and Sea Dog Arena smoke test.
 * Run with a local static server and headless Chromium:
 *   node verify_shots/verify-progression-v158.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TARGET = process.env.KL_URL || 'http://127.0.0.1:3006/';
const SHOTS = path.join(ROOT, 'verify_shots');
const CHROME_SHELL = '/workspace/homes/c6bc0d73ca0719bc669c1bee/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const CHROME = '/workspace/homes/c6bc0d73ca0719bc669c1bee/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const launch = { headless: true };
if (fs.existsSync(CHROME_SHELL)) launch.executablePath = CHROME_SHELL;
else if (fs.existsSync(CHROME)) launch.executablePath = CHROME;
const SYSROOT_LIBS = '/tmp/sysroot/usr/lib/x86_64-linux-gnu';
if (fs.existsSync(SYSROOT_LIBS)) launch.env = { ...process.env, LD_LIBRARY_PATH: SYSROOT_LIBS + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') };

const results = [];
function ck(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? null : detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
}

/* ---- static repo checks ---- */
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sqlRestore = fs.readFileSync(path.join(ROOT, 'supabase/restore_spend.sql'), 'utf8');
const sqlSchema = fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8');
const k11 = JSON.parse(fs.readFileSync(path.join(ROOT, 'maps/k11-sea-dog-tavern/island.json'), 'utf8'));
const arenaHot = (k11.hotspots || []).find(h => h.id === 'arena');
ck('sw.js cache is keg-lords-v158 and pre-caches the arena module',
  /var CACHE = 'keg-lords-v158';/.test(sw) && /'js\/seadog-arena\.js'/.test(sw) && /js\/seadog-arena\.js/.test(indexHtml), null);
ck('SQL hoard Tier 3 price is 20,000 in both schema and RPC',
  /when 1 then 6000 else 20000 end/.test(sqlRestore) && /when 1 then 6000 else 20000 end/.test(sqlSchema) && !/14000|35000/.test(sqlRestore + sqlSchema), null);
ck('K-11 island map has a reachable arena hotspot',
  !!arenaHot && arenaHot.icon === 'cutlass' && arenaHot.action === 'talk' && arenaHot.talk === 'arena' && arenaHot.primary === 'ENTER THE ARENA' && arenaHot.x > 0 && arenaHot.x < k11.w && arenaHot.y > 0 && arenaHot.y < k11.h, arenaHot || null);

const browser = await chromium.launch(launch);
const context = await browser.newContext({
  viewport: { width: 512, height: 384 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block'
});
await context.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
const page = await context.newPage();
const bad = [], errors = [], logs = [];
page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', r => bad.push('FAILED ' + r.url()));
page.on('pageerror', e => errors.push(String((e && e.message) || e)));
page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });

await page.goto(TARGET + '?nc=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.Extras && window.Town && window.Portraits && window.Crew && window.Cosmetics && window.Emissary && window.IslandDiorama && window.SailMotif && window.Fishing && window.LegendArena && window.SeaDogArena && window.Art && Art.pirate, null, { timeout: 120000 });
await page.waitForTimeout(350);

/* ---- 1. rank thresholds, rank gates, emissary privileges ---- */
const rankInfo = await page.evaluate(() => {
  Extras.close(); Extras.reset(); Game.newGame();
  Game.g.rep = 0; Crew.S.personal = 90000; Crew.save(); Extras.S().legend.unlocked = false;
  const out = { rankXp: UI.RANKS.map(r => r.xp), steps: [] };
  [0, 119, 120, 319, 320, 699, 700, 1399, 1400].forEach(rep => {
    Game.g.rep = rep;
    out.steps.push({ rep, idx: UI.rankIdx(rep), name: UI.rankName(rep) });
  });
  const owned = Cosmetics.cos().owned;
  ['klass_brigantine', 'klass_galleon', 'hull_3'].forEach(id => { delete owned[id]; });
  Cosmetics.equip('klass_sloop'); Cosmetics.equip('hull_0');
  out.brigReq = Cosmetics.reqRank(Cosmetics.find('klass_brigantine'));
  out.galReq = Cosmetics.reqRank(Cosmetics.find('klass_galleon'));
  out.hull3Req = Cosmetics.reqRank(Cosmetics.find('hull_3'));

  Game.g.rep = 319; out.brigLow = Cosmetics.buy('klass_brigantine');
  Game.g.rep = 320; out.brigOk = Cosmetics.buy('klass_brigantine');
  out.brigClass = Cosmetics.cos().ship.klass;
  out.brigSpec = Cosmetics.shipClass('brigantine');
  Game.g.rep = 699; out.galLow = Cosmetics.buy('klass_galleon');
  Game.g.rep = 700; out.galOk = Cosmetics.buy('klass_galleon');
  out.galClass = Cosmetics.cos().ship.klass;
  out.galSpec = Cosmetics.shipClass('galleon');
  out.sloopSpec = Cosmetics.shipClass('sloop');

  Game.g.rep = 0; out.hull3Low = Cosmetics.buy('hull_3');
  Game.g.rep = 119; out.hull3Low2 = Cosmetics.buy('hull_3');
  Game.g.rep = 120; out.hull3Ok = Cosmetics.buy('hull_3');

  Town.open('ship');
  const shipSets = Town.STORES.ship.tabs.find(t => t.id === 'set').items;
  const admiral = shipSets.find(i => i.id === 'set_admiral2');
  const legendSet = shipSets.find(i => i.id === 'set_legend');
  Crew.S.personal = 90000; Crew.save();
  Game.g.rep = 699; out.admiralLow = admiral.buy();
  Game.g.rep = 700; out.admiralOk = admiral.buy();
  Extras.S().legend.unlocked = false;
  Game.g.rep = 1399; out.legendSetLow = legendSet.buy();
  Extras.S().legend.unlocked = true; Game.g.rep = 0;
  out.legendSetOk = legendSet.buy();
  out.legendName = UI.rankName(0); out.legendIdx = UI.rankIdx(0);
  out.legendTier = { tier: Emissary.factionTier(), mul: Emissary.tierMul() };
  Extras.S().legend.unlocked = false;
  Extras.close();

  out.em = {};
  [0, 119, 120, 319, 320, 699, 700, 1399, 1400].forEach(rep => {
    Game.g.rep = rep;
    out.em['r' + rep] = {
      base: Emissary.unlocked('hoarders') && Emissary.unlocked('souls') && Emissary.unlocked('merchant') && Emissary.unlocked('anglers'),
      reaper: Emissary.unlocked('reaper'), tier: Emissary.factionTier(), mul: Emissary.tierMul()
    };
  });
  Game.g.rep = 0;
  Cosmetics.equip('klass_sloop'); Cosmetics.equip('hull_0');
  Game.g.state = 'play'; Game.g.mode = 'sail';
  return out;
});
ck('Pirate Rank thresholds are exactly 0 / 120 / 320 / 700 / 1400 XP',
  JSON.stringify(rankInfo.rankXp) === '[0,120,320,700,1400]', rankInfo.rankXp);
ck('rank names change exactly at 120 / 320 / 700 / 1400',
  rankInfo.steps.map(s => s.name).join(',') === 'SWAB,SWAB,DECKHAND,DECKHAND,BOSUN,BOSUN,MASTER MARINER,MASTER MARINER,PIRATE LORD' &&
  rankInfo.steps.map(s => s.idx).join(',') === '0,0,1,1,2,2,3,3,4', rankInfo.steps.map(s => s.rep + ':' + s.name));
ck('Brigantine refit requires rank 2 (BOSUN) and changes handling/speed/hull',
  rankInfo.brigReq === 2 && rankInfo.brigLow.ok === false && /BOSUN/.test(rankInfo.brigLow.msg) &&
  rankInfo.brigOk.ok === true && rankInfo.brigClass === 'brigantine' &&
  rankInfo.brigSpec.speed > rankInfo.sloopSpec.speed && rankInfo.brigSpec.hull > rankInfo.sloopSpec.hull,
  { req: rankInfo.brigReq, low: rankInfo.brigLow, ok: rankInfo.brigOk, cls: rankInfo.brigClass, spec: rankInfo.brigSpec });
ck('Galleon refit requires rank 3 (MASTER MARINER) and changes handling/speed/hull',
  rankInfo.galReq === 3 && rankInfo.galLow.ok === false && /MASTER MARINER/.test(rankInfo.galLow.msg) &&
  rankInfo.galOk.ok === true && rankInfo.galClass === 'galleon' &&
  rankInfo.galSpec.speed < rankInfo.sloopSpec.speed && rankInfo.galSpec.hull > 1.4,
  { req: rankInfo.galReq, low: rankInfo.galLow, ok: rankInfo.galOk, cls: rankInfo.galClass, spec: rankInfo.galSpec });
ck('higher-tier shop shelves unlock at the new rank thresholds',
  rankInfo.hull3Req === 1 && rankInfo.hull3Low.ok === false && /DECKHAND/.test(rankInfo.hull3Low.msg) &&
  rankInfo.hull3Low2.ok === false && rankInfo.hull3Ok.ok === true &&
  rankInfo.admiralLow.ok === false && /MASTER MARINER/.test(rankInfo.admiralLow.msg) && rankInfo.admiralOk.ok === true &&
  rankInfo.legendSetLow.ok === false && /PIRATE LEGEND/.test(rankInfo.legendSetLow.msg) && rankInfo.legendSetOk.ok === true &&
  rankInfo.legendName === 'PIRATE LEGEND' && rankInfo.legendIdx === 5,
  { hull3: rankInfo.hull3Low, admiral: rankInfo.admiralLow, legend: rankInfo.legendSetLow });
ck('emissary privileges follow rank: Reaper at 320, Tier II at 700, Tier III at 1400, Legend overrides',
  rankInfo.em.r0.base && rankInfo.em.r1400.base && !rankInfo.em.r0.reaper && !rankInfo.em.r119.reaper &&
  !rankInfo.em.r120.reaper && !rankInfo.em.r319.reaper && rankInfo.em.r320.reaper === true && rankInfo.em.r1400.reaper === true &&
  rankInfo.em.r0.tier === 'I' && rankInfo.em.r320.tier === 'I' && rankInfo.em.r699.tier === 'I' &&
  rankInfo.em.r700.tier === 'II' && Math.abs(rankInfo.em.r700.mul - 1.10) < 1e-9 &&
  rankInfo.em.r1399.tier === 'II' && rankInfo.em.r1400.tier === 'III' && Math.abs(rankInfo.em.r1400.mul - 1.20) < 1e-9 &&
  rankInfo.legendTier.tier === 'LEGEND' && Math.abs(rankInfo.legendTier.mul - 1.25) < 1e-9,
  { r0: rankInfo.em.r0, r120: rankInfo.em.r120, r320: rankInfo.em.r320, r700: rankInfo.em.r700, r1400: rankInfo.em.r1400, legend: rankInfo.legendTier });

/* ---- 2. guild milestones at 10 / 25 / 50 for all four guilds ---- */
const guildInfo = await page.evaluate(() => {
  Extras.close(); Extras.reset();
  const cosOwned = Cosmetics.cos().owned;
  Object.keys(cosOwned).forEach(k => { if (/^(co|ha|mo)_(hoard|soul|merch|fish)(10|25|50)$/.test(k)) delete cosOwned[k]; });
  const out = { rewards: [], problems: [], guilds: [], levelsMeta: Extras.GUILDS.map(g => ({ id: g.id, m: Extras.MILESTONE[g.id] })) };
  Extras.GUILDS.forEach(g => {
    Extras.S().xp[g.id] = 0;
    [10, 25, 50].forEach(L => {
      const need = Extras.need(L), cur = Extras.S().xp[g.id] | 0;
      Extras.guildXp(g.id, Math.max(0, need - cur));
      const lv = Extras.levelOf(g.id);
      const rw = Extras.milestoneRewards(g.id, L);
      const owned = rw.map(id => !!cosOwned[id]);
      const exists = rw.map(id => !!Cosmetics.find(id));
      out.rewards.push({ guild: g.id, L, lv, rw, owned, exists });
      if (lv !== L || rw.length !== 3 || owned.some(x => !x) || exists.some(x => !x)) out.problems.push({ guild: g.id, L, lv, rw, owned, exists });
      if (L === 10) {
        const later = Extras.milestoneRewards(g.id, 25).concat(Extras.milestoneRewards(g.id, 50));
        if (later.some(id => cosOwned[id])) out.problems.push({ leaked: g.id, at: 10 });
      }
    });
    out.guilds.push({ id: g.id, level: Extras.levelOf(g.id), perk: Extras.guildPerk(g.id), next: Extras.nextMilestone(g.id) });
  });
  return out;
});
ck('all 4 guilds have milestones at 10 / 25 / 50, each rewarding a coat, hat and sail motif',
  guildInfo.rewards.length === 12 && guildInfo.problems.length === 0 &&
  guildInfo.rewards.every(r => r.lv === r.L && r.rw.length === 3 && r.owned.every(Boolean) && r.exists.every(Boolean)) &&
  guildInfo.guilds.every(g => g.level === 50 && g.next === 0 && Math.abs(g.perk - 1.10) < 1e-9) &&
  guildInfo.levelsMeta.every(x => x.m && x.m[10] && x.m[25] && x.m[50]),
  { problems: guildInfo.problems, guilds: guildInfo.guilds, rewards: guildInfo.rewards.length });

/* ---- Letter of Recommendation raises a full level and fires the milestone rewards through real TALK UI ---- */
await page.evaluate(() => {
  Extras.close(); Extras.reset();
  const cosOwned = Cosmetics.cos().owned;
  ['co_merch10', 'ha_merch10', 'mo_merch10'].forEach(k => delete cosOwned[k]);
  Extras.S().xp.merchant = Extras.need(10) - 1;
  Extras.S().letters = 1;
  Game.g.state = 'play'; Game.g.mode = 'sail';
  Portraits.talkLarinna();
  const M = Extras.util.M, nl = M.opt.lines.length;
  for (let i = 0; i < nl; i++) { Extras.pressA(); if (i < nl - 1) Extras.pressA(); }
});
await page.waitForTimeout(140);
const letterStep1 = await page.evaluate(() => {
  const M = Extras.util.M;
  const labels = M.opt.menu().map(m => m.label);
  const idx = labels.findIndex(l => /REDEEM LETTER OF RECOMMENDATION/.test(l));
  if (idx >= 0 && M.hot[idx]) M.hot[idx].fn();
  // redeem reply is prefixed with LARINNA_OPEN: complete line 1, advance, complete line 2
  if (idx >= 0 && M.opt.lines) { Extras.pressA(); Extras.pressA(); Extras.pressA(); }
  return { key: M.opt.key, labels, idx, hotLen: M.hot.length };
});
await page.waitForTimeout(140);
const letterStep2 = await page.evaluate(() => {
  const M = Extras.util.M;
  const before = { lv: Extras.levelOf('merchant'), letters: Extras.S().letters, hotLen: M.hot.length };
  if (M.hot.length >= 3) M.hot[2].fn();  // hoarders, souls, merchant, anglers, back
  const owned = Cosmetics.cos().owned;
  const res = {
    before, lv: Extras.levelOf('merchant'), letters: Extras.S().letters,
    owned: ['co_merch10', 'ha_merch10', 'mo_merch10'].map(k => !!owned[k]),
    xp: Extras.S().xp.merchant | 0
  };
  Extras.close(); Game.g.state = 'play';
  return res;
});
ck('Letter of Recommendation level-up grants the guild milestone rewards (fixed zero-delta path)',
  letterStep1.key === 'larinna' && letterStep1.idx >= 0 &&
  letterStep2.before.lv === 9 && letterStep2.before.letters === 1 && letterStep2.before.hotLen >= 5 &&
  letterStep2.lv === 10 && letterStep2.letters === 0 && letterStep2.owned.every(Boolean),
  { step1: letterStep1, step2: letterStep2 });

/* ---- 3. Crew Hoard Tier 3 cost 20,000 ---- */
const hoardInfo = await page.evaluate(() => {
  Extras.close();
  Crew.S.voyage = null; Crew.S.kit = {}; Crew.S.hoardBase = 0; Crew.S.hoard = 0; Crew.S.hoardTier = 1;
  const costs = Crew.TIERS.map(t => t.cost), kits = Crew.KIT.map(k => k.cost);
  Crew.addHoard(6000); const t2 = Crew.unlockNextTier();
  const after2 = { tier: Crew.S.hoardTier, hoard: Crew.hoard() };
  Crew.addHoard(19999); const t3short = Crew.unlockNextTier();
  const afterShort = { tier: Crew.S.hoardTier, hoard: Crew.hoard() };
  Crew.addHoard(1); const t3 = Crew.unlockNextTier();
  const after3 = { tier: Crew.S.hoardTier, hoard: Crew.hoard() };
  Game.g.state = 'play'; Game.g.mode = 'sail';
  return { costs, kits, t2, after2, t3short, afterShort, t3, after3 };
});
ck('Crew Hoard Tier 3 costs 20,000 (Tier 2 is 6,000) and unlocks exactly at 20,000',
  JSON.stringify(hoardInfo.costs) === '[0,6000,20000]' && hoardInfo.kits.join(',') === '1600,2800,3600,5200' &&
  hoardInfo.t2.ok === true && hoardInfo.after2.tier === 2 && hoardInfo.after2.hoard === 0 &&
  hoardInfo.t3short.ok === false && hoardInfo.afterShort.tier === 2 && hoardInfo.afterShort.hoard === 19999 &&
  hoardInfo.t3.ok === true && hoardInfo.after3.tier === 3 && hoardInfo.after3.hoard === 0,
  hoardInfo);

/* ---- 4. legacy sets class + hat fields ---- */
const setInfo = await page.evaluate(() => {
  Extras.close(); Extras.reset();
  if (!Town.STORES.ship) { Town.open('ship'); Extras.close(); }
  const storeSets = Town.STORES.ship.tabs.find(t => t.id === 'set').items;
  const legacy = ['set_kraken', 'set_ember', 'set_admiral', 'set_spectre'].map(id => {
    const s = Town.SETS.find(x => x.id === id);
    const wrapper = storeSets.find(i => i.id === id);
    const hatItem = s && s.hat ? Cosmetics.find('ha_' + s.hat) : null;
    let equipOk = false, specOk = false, thrown = null;
    try {
      wrapper.equip();
      const spec = Cosmetics.shipSpec();
      specOk = spec.klass === s['class'] && spec.klass === s.klass && spec.motif === s.motif;
      const cos = Cosmetics.cos();
      equipOk = cos.ship.klass === s['class'] && cos.ship.motif === s.motif && cos.pirate.hat === s.hat;
    } catch (e) { thrown = String(e && e.message || e); }
    return {
      id, cls: s && s['class'], klass: s && s.klass, hat: s && s.hat, motif: s && s.motif,
      hatOk: !!hatItem, wrapper: !!wrapper, equipOk, specOk, thrown
    };
  });
  Cosmetics.equip('klass_sloop'); Cosmetics.equip('hull_0'); Cosmetics.equip('mo_none'); Cosmetics.equip('ha_tricorn');
  Game.g.state = 'play'; Game.g.mode = 'sail';
  return { total: Town.SETS.length, legacy, itemCount: Cosmetics.ITEMS.length };
});
ck('four legacy sets carry explicit class + hat fields and equip their class and hat',
  setInfo.total === 18 &&
  setInfo.legacy.length === 4 && setInfo.legacy.every(s => !!s.cls && s.cls === s.klass && !!s.hat && s.hatOk && s.wrapper && s.equipOk && s.specOk && !s.thrown),
  { total: setInfo.total, itemCount: setInfo.itemCount, legacy: setInfo.legacy });

/* ---- 5. Trade Syndicate keeper + unified outpost TALK ---- */
await page.evaluate(() => {
  Extras.close(); Extras.reset(); Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 0;
  Crew.S.personal = 1000; Crew.S.bag = []; Crew.save(); Game.save();
  Portraits.talkSyndicate();
});
await page.waitForTimeout(120);
const syn = await page.evaluate(() => {
  const M = Extras.util.M, labels = M.opt.menu().map(m => m.label);
  const info = {
    key: M.opt.key, mode: M.mode,
    title: Portraits.INFO.syndicate && Portraits.INFO.syndicate.name,
    bust: !!Portraits.BUST.syndicate, sp: !!Portraits.SP.syndic,
    labels, lines: M.opt.lines
  };
  const before = { personal: Crew.personal(), xp: Extras.S().xp.merchant | 0 };
  M.opt.menu()[0].fn();
  Extras.pressA(); Extras.pressA();
  info.contractTaken = Extras.S().contract && Extras.S().contract.kind;
  Extras.pressA(); Extras.pressA();
  info.contractDone = Extras.S().contract;
  info.pay = { personal: Crew.personal() - before.personal, xp: (Extras.S().xp.merchant | 0) - before.xp };
  Extras.close();
  Portraits.talkGuild('merchant'); const a = Extras.util.M.opt.key; const aMode = Extras.util.M.mode; Extras.close();
  Portraits.talkVance(); const b = Extras.util.M.opt.key; Extras.close();
  info.aliases = { a, aMode, b };
  Game.g.state = 'play'; Game.g.mode = 'sail';
  return info;
});
ck('Trade Syndicate has its own keeper portrait, dedicated dialog and cargo/bounty menu (not Larinna)',
  syn.key === 'syndicate' && syn.mode === 'talk' && syn.title === 'TRADE SYNDICATE KEEPER' && syn.bust && syn.sp &&
  syn.labels.some(l => /CARGO DESK/.test(l)) && syn.labels.some(l => /SYNDICATE STANDING/.test(l)) && syn.labels.includes('LEAVE') &&
  !syn.labels.some(l => /LARINNA|REDEEM LETTER|REROLL BOUNTIES/i.test(l)) && !/LARINNA/i.test(syn.lines.join(' ')) &&
  syn.contractTaken === 'rum' && syn.contractDone === null && syn.pay.personal > 0 && syn.pay.xp >= 200 &&
  syn.aliases.a === 'syndicate' && syn.aliases.aMode === 'talk' && syn.aliases.b === 'syndicate',
  { key: syn.key, labels: syn.labels, lines: syn.lines, contract: syn.contractTaken, pay: syn.pay, aliases: syn.aliases });

const outpost = await page.evaluate(() => {
  const out = { kinds: {}, route: {} };
  function menuOf(M) { return typeof M.opt.menu === 'function' ? M.opt.menu() : M.opt.menu; }
  function open(kind) { Extras.close(); Game.g.state = 'play'; Portraits.talkOutpost(kind, { island: 'merrick', region: 'shore' }); return Extras.util.M; }
  ['tavern', 'seadog', 'wright', 'hoarder', 'hunter', 'outfitter', 'weapons', 'trader', 'guild'].forEach(kind => {
    const M = open(kind);
    out.kinds[kind] = { key: M.opt.key, mode: M.mode, labels: menuOf(M).map(m => m.label), lineCount: (M.opt.lines || []).length };
    Extras.close();
  });
  function rd(name, h, ctx) {
    Extras.close();
    const ok = Portraits.talkDiorama(h, ctx || { islandId: 'merrick', region: 'shore' });
    out.route[name] = { ok, key: ok ? (Extras.util.M.opt.key || null) : null, mode: ok ? Extras.util.M.mode : null };
    Extras.close();
  }
  rd('tavern', { id: 'tavern', action: 'tavern' });
  rd('seadog', { id: 'tavern', action: 'tavern' }, { islandId: 'seadog', slug: 'k11-sea-dog-tavern', region: 'shore' });
  rd('trade', { id: 'trading', action: 'shop', name: 'NW TRADING COMPANY', cat: 2 });
  rd('skull', { id: 'skull', action: 'guild', name: 'GOLDEN SANDS SKULL' });
  rd('treasure', { id: 'treasure', action: 'guild', name: 'GOLDEN SANDS TREASURE' });
  rd('shipwright', { id: 'shipwright', action: 'shop', name: 'SHIPWRIGHT', cat: 0 });
  rd('arena', { id: 'arena', icon: 'cutlass', name: 'GLORIOUS SEA DOG ARENA', action: 'talk', talk: 'arena', primary: 'ENTER THE ARENA' }, { islandId: 'seadog', slug: 'k11-sea-dog-tavern', region: 'shore' });
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
  return out;
});
ck('outpost NPCs all use the unified portrait TALK dialog with contextual menus',
  ['tavern', 'seadog', 'wright', 'hoarder', 'hunter', 'outfitter', 'weapons', 'trader', 'guild'].every(k =>
    outpost.kinds[k].key === k && outpost.kinds[k].mode === 'talk' && outpost.kinds[k].lineCount > 0 &&
    outpost.kinds[k].labels.includes('LEAVE') &&
    outpost.kinds[k].labels.some(l => /TALK|ASK|HEAR|OPEN|SELL|BUY|PATCH|ENTER|LEDGER|MILESTONE/.test(l))) &&
  outpost.kinds.tavern.labels.includes('ASK FOR A TAVERN RUMOR') &&
  outpost.kinds.seadog.labels.includes('HEAR THE LOCAL GOSSIP') &&
  outpost.kinds.seadog.labels.includes('ENTER THE GLORIOUS SEA DOG ARENA') &&
  outpost.kinds.wright.labels.includes('OPEN THE SHIPWRIGHT SHOP') && outpost.kinds.wright.labels.some(l => /PATCH MY HULL/.test(l)) &&
  outpost.kinds.hoarder.labels.some(l => /BUY A SEALED CHART/.test(l)) &&
  outpost.kinds.hunter.labels.some(l => /SELL ALL FISH/.test(l)) && outpost.kinds.hunter.labels.some(l => /MILESTONES/.test(l)) &&
  outpost.kinds.outfitter.labels.includes('OPEN THE SHOP') && outpost.kinds.weapons.labels.includes('OPEN THE SHOP') &&
  outpost.kinds.trader.labels.includes('OPEN THE SHOP') &&
  outpost.kinds.guild.labels.includes('OPEN THE GUILD LEDGER') && outpost.kinds.guild.labels.some(l => /GUILD MILESTONES/.test(l)),
  outpost.kinds);
ck('diorama pins route to TALK and the K-11 arena hotspot opens the arena',
  outpost.route.tavern.key === 'tavern' && outpost.route.seadog.key === 'seadog' &&
  outpost.route.trade.key === 'syndicate' && outpost.route.skull.key === 'olivia' &&
  outpost.route.treasure.key === 'hoarder' && outpost.route.shipwright.key === 'wright' &&
  outpost.route.arena.ok === true && outpost.route.arena.mode === 'seadog_arena',
  outpost.route);

/* ---- 6. daily bounty filter for new players ---- */
const bountyInfo = await page.evaluate(() => {
  Extras.close(); Arc.resetOpening(); Extras.reset(); Game.newGame(); Game.g.rep = 0;
  Extras.S().flags = {}; Extras.S().daily.ids = null; Extras.S().daily.prog = {}; Extras.S().daily.claimed = {};
  const out = { preSloop: [], preSloopRow: {}, preIds: {}, early: [], earlyBad: [], afterIds: {}, late: [], lateSeen: {}, lateBad: [] };
  // pre-sloop: only basic shore work is offered
  const pre = Portraits.bounties();
  out.preSloop = pre.map(b => b.id);
  out.preSloopRow = pre.map(b => ({ id: b.id, n: b.n, done: b.done, i: b.i }));
  ['cook', 'clue', 'event', 'chest', 'fish', 'forage', 'hunt', 'journal'].forEach(id => { out.preIds[id] = Portraits.bountyEligible({ id }); });
  // buy the sloop (the normal opening), still no voyage/deck/galley experience
  const bought = Arc.buySloop();
  out.bought = bought;
  ['cook', 'clue', 'event', 'chest', 'fish', 'forage', 'hunt', 'journal'].forEach(id => { out.preIds['sloop_' + id] = Portraits.bountyEligible({ id }); });
  const S = Extras.S();
  for (let seed = 0; seed < 30; seed++) {
    S.daily.seed = seed; S.daily.ids = null; S.daily.prog = {}; S.daily.claimed = {};
    const bs = Portraits.bounties();
    const ids = bs.map(b => b.id);
    out.early.push(ids);
    if (ids.length !== 3 || new Set(ids).size !== 3) out.earlyBad.push({ seed, ids, reason: 'count' });
    ids.forEach(id => { if (['cook', 'clue', 'event'].includes(id)) out.earlyBad.push({ seed, ids, reason: 'locked' }); });
    bs.forEach(b => { if (!(b.n >= b.p.n[0] && b.n <= b.p.n[1])) out.earlyBad.push({ seed, ids, reason: 'range' }); });
  }
  // sheet stability: once rolled, unlocking a voyage mid-day must not replace today's three bounties
  S.daily.seed = 7; S.daily.ids = null; S.daily.prog = {}; S.daily.claimed = {};
  const stable1 = Portraits.bounties().map(b => ({ id: b.id, n: b.n }));
  Extras.flag('voyage');
  const stable2 = Portraits.bounties().map(b => ({ id: b.id, n: b.n }));
  out.stable = { same: JSON.stringify(stable1) === JSON.stringify(stable2), stable1, stable2 };
  ['cook', 'clue', 'event', 'chest', 'fish', 'forage', 'hunt', 'journal'].forEach(id => { out.afterIds[id] = Portraits.bountyEligible({ id }); });
  for (let seed = 0; seed < 60; seed++) {
    S.daily.seed = seed; S.daily.ids = null; S.daily.prog = {}; S.daily.claimed = {};
    const bs = Portraits.bounties();
    const ids = bs.map(b => b.id);
    out.late.push(ids);
    if (ids.length !== 3 || new Set(ids).size !== 3) out.lateBad.push({ seed, ids, reason: 'count' });
    ids.forEach(id => { out.lateSeen[id] = (out.lateSeen[id] || 0) + 1; });
  }
  // chest needs a chart or a chest in the hold
  const holdMaps = Game.g.maps;
  Game.g.maps = []; Game.g.sloop.chests = [];
  out.chestNoChart = Portraits.bountyEligible({ id: 'chest' });
  const m = Game.randomMap(); if (m) Game.g.maps.push(m);
  out.chestWithChart = Portraits.bountyEligible({ id: 'chest' });
  Game.g.maps = holdMaps;
  // cleanup
  Extras.close(); Extras.reset(); Game.g.state = 'play'; Game.g.mode = 'sail';
  return out;
});
ck('pre-sloop new player gets only the three basic shore bounties',
  bountyInfo.preSloop.length === 3 && bountyInfo.preSloop.every(id => ['forage', 'hunt', 'journal'].includes(id)) &&
  !bountyInfo.preIds.cook && !bountyInfo.preIds.clue && !bountyInfo.preIds.event &&
  !bountyInfo.preIds.chest && !bountyInfo.preIds.fish && bountyInfo.bought === true,
  { preSloop: bountyInfo.preSloop, preIds: bountyInfo.preIds, bought: bountyInfo.bought });
ck('new player with a sloop is never offered locked cook / clue / event bounties',
  bountyInfo.earlyBad.length === 0 && bountyInfo.preIds['sloop_cook'] === false && bountyInfo.preIds['sloop_clue'] === false &&
  bountyInfo.preIds['sloop_event'] === false && bountyInfo.preIds['sloop_fish'] === true &&
  bountyInfo.preIds['sloop_forage'] === true && bountyInfo.preIds['sloop_hunt'] === true && bountyInfo.preIds['sloop_journal'] === true,
  { earlyBad: bountyInfo.earlyBad.slice(0, 5), preIds: bountyInfo.preIds, sample: bountyInfo.early.slice(0, 5) });
ck('bounty sheets stay stable mid-day and unlock deeper work after the first voyage',
  bountyInfo.stable.same === true && bountyInfo.afterIds.cook === true && bountyInfo.afterIds.clue === true &&
  bountyInfo.afterIds.event === true && bountyInfo.afterIds.chest === true &&
  (bountyInfo.lateSeen.cook || 0) > 0 && (bountyInfo.lateSeen.clue || 0) > 0 && (bountyInfo.lateSeen.event || 0) > 0 &&
  bountyInfo.lateBad.length === 0,
  { stable: bountyInfo.stable, afterIds: bountyInfo.afterIds, seen: bountyInfo.lateSeen, bad: bountyInfo.lateBad.slice(0, 3) });
ck('chest bounty requires a chart or a chest in the hold',
  bountyInfo.chestNoChart === false && bountyInfo.chestWithChart === true, { noChart: bountyInfo.chestNoChart, withChart: bountyInfo.chestWithChart });

/* ---- 7. sailing hazards: tailwind, currents, shoals, steering ---- */
await page.evaluate(() => {
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 0;
  Crew.S.voyage = null; Game.g.upgrades.speed = 0;
  Cosmetics.equip('klass_sloop'); Cosmetics.equip('hull_0');
  Game.g.sloop.sail = 0; Game.g.sloop.speed = 0;
  Game.g.sloop.chests = [];
});
await page.waitForTimeout(120);
const found = await page.evaluate(() => {
  const T = World.T;
  // open deep-water cell for trim/steer tests
  let open = null;
  for (let c = 0; c < 26 && !open; c++) for (let r = 0; r < 26 && !open; r++) {
    const x = c * 50000 + 25000, y = r * 50000 + 25000;
    let ok = true;
    for (let i = 0; i < 16 && ok; i++) {
      const a = i / 16 * Math.PI * 2;
      for (const rad of [40, 120, 220, 320]) {
        if (World.at(x + Math.cos(a) * rad, y + Math.sin(a) * rad) !== T.DEEP) { ok = false; break; }
      }
    }
    if (ok) open = { x, y };
  }
  // deep spot with a strong current
  let flow = null;
  if (open) {
    for (let dx = -6000; dx <= 6000 && !flow; dx += 180) for (let dy = -6000; dy <= 6000 && !flow; dy += 180) {
      const x = open.x + dx, y = open.y + dy;
      if (World.at(x, y) !== T.DEEP) continue;
      const cur = World.currentAt(x, y);
      if (cur.m < 0.62) continue;
      let ok = true;
      for (const d of [90, 180, 280]) {
        if (World.at(x + Math.cos(cur.a) * d, y + Math.sin(cur.a) * d) !== T.DEEP ||
          World.at(x - Math.cos(cur.a) * d, y - Math.sin(cur.a) * d) !== T.DEEP) { ok = false; break; }
      }
      if (ok) flow = { x, y, cur };
    }
  }
  // shallow shelf beside an island
  let shallow = null;
  for (const is of World.islands) {
    if (shallow || is.decor || !is.parts || !is.parts[0]) continue;
    const p = is.parts[0];
    for (let rad = 24; rad < 520 && !shallow; rad += 10) for (let a = 0; a < 36 && !shallow; a++) {
      const x = Math.round(p.x + Math.cos(a / 36 * Math.PI * 2) * rad), y = Math.round(p.y + Math.sin(a / 36 * Math.PI * 2) * rad);
      if (World.at(x, y) === T.SHALLOW) shallow = { x, y };
    }
  }
  // a deep-water approach point with a shoal 46px ahead (heading inward from the island)
  let approach = null;
  for (const is of World.islands) {
    if (approach) break;
    if (is.decor || !is.parts || !is.parts[0]) continue;
    const p = is.parts[0];
    for (let a = 0; a < 72 && !approach; a++) {
      const ang = a / 72 * Math.PI * 2;
      for (let rad = 24; rad < 1000 && !approach; rad += 4) {
        const x = Math.round(p.x + Math.cos(ang) * rad), y = Math.round(p.y + Math.sin(ang) * rad);
        if (World.at(x, y) !== T.DEEP) continue;
        const hx = Math.round(x - Math.cos(ang) * 46), hy = Math.round(y - Math.sin(ang) * 46);
        if (World.at(hx, hy) !== T.SHALLOW) continue;
        approach = { x, y, ang: ang + Math.PI };
      }
    }
  }
  return { open, flow, shallow, approach };
});
ck('found open deep sea, strong current and shoal test locations', !!found.open && !!found.flow && !!found.shallow && !!found.approach, found);

async function setSailAt(x, y, angle, sail, speed, wind, extra) {
  await page.evaluate(o => {
    Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
    const s = Game.g.sloop;
    s.x = o.x; s.y = o.y; s.angle = o.angle; s.sail = o.sail; s.speed = o.speed;
    Game.g.sloop.chests = [];
    if (o.wind !== undefined) Game.g.wind = o.wind;
    Object.assign(Game.g, o.extra || {});
  }, { x, y, angle, sail, speed, wind, extra: extra || {} });
  await page.waitForTimeout(100);
}
const f = found.flow, o = found.open, sh = found.shallow, ap = found.approach;

// wind trim: no-tailwind baseline vs tailwind surge
await setSailAt(o.x, o.y, 0, 2, 120, Math.PI / 2, { wind: Math.PI / 2 });
const warmNo = await page.evaluate(() => ({ tail: Game.g.tailwind, slip: Game.g.slipstream, head: Game.g.headcurrent }));
const noTailInfo = await page.evaluate(() => {
  const s = Game.g.sloop, CL = Cosmetics.shipClass();
  const base = 170 * CL.speed * (1 + (Game.g.upgrades.speed ? 0.25 : 0)) * (Game.g.slipstream ? 1.15 : 1) * (Game.g.headcurrent ? 0.88 : 1);
  s.speed = base * 1.06;
  return { base, tail: Game.g.tailwind, slip: Game.g.slipstream, head: Game.g.headcurrent };
});
await page.waitForTimeout(300);
const noTailSpeed = await page.evaluate(() => Game.g.sloop.speed);
await setSailAt(o.x, o.y, 0, 2, noTailInfo.base * 1.06, 0, { wind: 0 });
const targetInfo = await page.evaluate(() => {
  const s = Game.g.sloop, CL = Cosmetics.shipClass();
  const base = 170 * CL.speed * (1 + (Game.g.upgrades.speed ? 0.25 : 0)) * (Game.g.slipstream ? 1.15 : 1) * (Game.g.headcurrent ? 0.88 : 1);
  s.speed = base * 1.06;
  return { base, tail: Game.g.tailwind, slip: Game.g.slipstream, head: Game.g.headcurrent, tailwindTarget: base * 1.25 };
});
await page.waitForTimeout(300);
const tailRes = await page.evaluate(() => ({ speed: Game.g.sloop.speed, tail: Game.g.tailwind, head: Game.g.headcurrent, slip: Game.g.slipstream }));
await page.evaluate(() => { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; });
ck('wind trim: tailwind flag and measured speed beat a non-tailwind heading',
  warmNo.tail === false && targetInfo.tail === true && tailRes.tail === true && tailRes.speed > noTailSpeed + 8,
  { warmNo, targetInfo, noTailSpeed, tailRes });

// currents: slipstream with the flow vs head-current against it
const cur = f.cur;
const slipRun = async (angle) => {
  await setSailAt(f.x, f.y, angle, 1, 84, 0, { wind: angle + Math.PI / 2 });
  const a = await page.evaluate(() => ({ slip: Game.g.slipstream, head: Game.g.headcurrent, cur: Game.g.current }));
  await page.waitForTimeout(260);
  const b = await page.evaluate(() => ({ speed: Game.g.sloop.speed, slip: Game.g.slipstream, head: Game.g.headcurrent, cur: Game.g.current }));
  return { a, b };
};
const slip = await slipRun(cur.a);
const head = await slipRun(cur.a + Math.PI);
ck('currents: aligned trim gives a slipstream, opposing trim gives head-current drag',
  slip.a.slip === true && slip.a.head === false && slip.b.slip === true &&
  head.a.slip === false && head.a.head === true && head.b.speed < slip.b.speed - 4 &&
  Math.abs(slip.a.cur.m - cur.m) < 0.2 && Math.abs(head.a.cur.withFlow + 1) < 0.15,
  { cur, slip: { a: slip.a, speed: slip.b.speed }, head: { a: head.a, speed: head.b.speed } });

// shoal ahead warning at full sail
if (ap) {
  await setSailAt(ap.x, ap.y, ap.ang, 2, 100, Math.PI / 2, { wind: Math.PI / 2, shoalWarnCd: 0, scrapeCd: 0 });
  const shoalAhead = await page.evaluate(() => ({
    ahead: Game.g.shoalAhead, toast: Game.g.toasts.some(t => /SHOAL AHEAD/.test(t.text)),
    tile: World.at(Game.g.sloop.x, Game.g.sloop.y)
  }));
  ck('shoals: full sail into shallow water raises a SHOAL AHEAD warning',
    shoalAhead.toast === true && (shoalAhead.ahead === true || shoalAhead.tile === 1), shoalAhead);
}
// shoal scrape
await page.evaluate(o => {
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
  const s = Game.g.sloop;
  s.x = o.x; s.y = o.y; s.angle = o.ang; s.sail = 2; s.speed = 175;
  Game.g.wind = o.ang + Math.PI / 2; Game.g.scrapeCd = 0; Game.g.scrapeCd2 = 0; Game.g.hullWear = 0; Game.g.toasts = [];
}, { x: sh.x, y: sh.y, ang: (ap && ap.ang) || 0 });
await page.waitForTimeout(110);
const scrape = await page.evaluate(() => ({
  hullWear: Game.g.hullWear, scrapeCd: Game.g.scrapeCd,
  toast: Game.g.toasts.some(t => /SHOAL! HULL SCRAPED/.test(t.text)), tile: World.at(Game.g.sloop.x, Game.g.sloop.y)
}));
ck('shoals: full-sail scraping in shallow water costs 5 hull and triggers a crunch toast',
  scrape.hullWear >= 5 && scrape.scrapeCd > 0 && scrape.toast === true, scrape);
await page.evaluate(() => { Game.g.hullWear = 0; Game.g.scrapeCd = 0; Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; });

// steering answers the helm
await setSailAt(o.x, o.y, 0, 1, 100, Math.PI / 2, { wind: Math.PI / 2 });
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(240);
await page.keyboard.up('ArrowRight');
const steer = await page.evaluate(() => ({ angle: Game.g.sloop.angle, x: Game.g.sloop.x, y: Game.g.sloop.y, state: Game.g.state, mode: Game.g.mode, keys: Game.held() }));
ck('steering answers the helm while under way (arrow key turns the sloop)',
  steer.state === 'play' && steer.mode === 'sail' && Math.abs(steer.angle) > 0.08, steer);
await page.evaluate(() => { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; Game.g.sloop.angle = 0; });

/* ---- 8. Glorious Sea Dog Arena at K-11 ---- */
await page.evaluate(() => {
  Extras.close(); Extras.reset(); Game.g.state = 'play'; Game.g.mode = 'sail';
  Portraits.talkOutpost('seadog');
});
const arenaEntry = await page.evaluate(() => {
  const M = Extras.util.M, raw = M.opt.menu, list = typeof raw === 'function' ? raw() : raw, labels = list.map(m => m.label);
  const key = M.opt.key;
  const item = list.find(m => /ENTER THE GLORIOUS SEA DOG ARENA/.test(m.label));
  if (item) item.fn();
  return { key, labels, modeAfter: Extras.util.M.mode, stateAfter: Game.g.state, stage: SeaDogArena.dbg() && SeaDogArena.dbg().stage };
});
ck('Sea Dog keeper menu opens the Glorious Sea Dog Arena',
  arenaEntry.key === 'seadog' && arenaEntry.labels.includes('ENTER THE GLORIOUS SEA DOG ARENA') &&
  arenaEntry.modeAfter === 'seadog_arena' && arenaEntry.stateAfter === 'extra' && arenaEntry.stage === 'hub' && arenaEntry.labels.includes('HEAR THE LOCAL GOSSIP'),
  { key: arenaEntry.key, labels: arenaEntry.labels, modeAfter: arenaEntry.modeAfter, stage: arenaEntry.stage });
await page.waitForTimeout(220);
await page.screenshot({ path: path.join(SHOTS, 'seadog-arena-hub.png') });

const arena = await page.evaluate(() => {
  const mod = Extras.util.M.mods.seadog_arena;
  const cdNow = () => ((Extras.S().cd || {}).arena | 0);
  const hasCmdNow = () => !!(Extras.S().cmd && Extras.S().cmd.seadog);
  const out = { before: { personal: Crew.personal(), sd: Object.assign({}, Extras.seadog()), cd: cdNow(), prog: (Extras.S().daily.prog || {}).arena | 0, hasCmd: hasCmdNow() } };
  function driveOneWave() {
    mod.A();
    const a = SeaDogArena.dbg();
    let guard = 0;
    while (a.stage === 'fight' && guard++ < 8000) {
      if (a.warn && a.warn.length) {
        const hit = a.warn.map(w => w.lane);
        const safe = [0, 1, 2].find(l => hit.indexOf(l) < 0);
        if (safe !== undefined && safe !== a.lane) {
          while (a.lane > safe) mod.nav('up');
          while (a.lane < safe) mod.nav('down');
        }
      }
      mod.update(0.05);
      if (a.stage !== 'fight') break;
      if (a.state === 'stunned' && a.stun > 0.12) { a.swing = 0; mod.A(); }
    }
    return {
      stage: a.stage, wave: a.wave, hp: a.hp, guard,
      personal: Crew.personal(), sd: Object.assign({}, Extras.seadog()),
      cd: cdNow(), prog: (Extras.S().daily.prog || {}).arena | 0,
      hasCmd: hasCmdNow()
    };
  }
  out.waves = [driveOneWave(), driveOneWave(), driveOneWave(), driveOneWave(), driveOneWave()];
  mod.back();
  out.hubAfter = SeaDogArena.dbg().stage;
  // repeatable: start a second run and clear wave 1
  mod.A();
  const a2 = SeaDogArena.dbg();
  out.run2Start = { stage: a2.stage, wave: a2.wave, runs: Extras.seadog().runs };
  let g2 = 0;
  while (a2.stage === 'fight' && g2++ < 4000) {
    if (a2.warn && a2.warn.length) {
      const hit = a2.warn.map(w => w.lane);
      const safe = [0, 1, 2].find(l => hit.indexOf(l) < 0);
      if (safe !== undefined && safe !== a2.lane) {
        while (a2.lane > safe) mod.nav('up');
        while (a2.lane < safe) mod.nav('down');
      }
    }
    mod.update(0.05);
    if (a2.stage !== 'fight') break;
    if (a2.state === 'stunned' && a2.stun > 0.12) { a2.swing = 0; mod.A(); }
  }
  out.repeat = { stage: a2.stage, wave: a2.wave, personal: Crew.personal(), sd: Object.assign({}, Extras.seadog()) };
  mod.back();
  // defeat path keeps cleared-wave rewards
  mod.A();
  const a3 = SeaDogArena.dbg();
  const beforeBust = Crew.personal();
  a3.hp = 1; a3.lane = 0; a3.inv = 0; a3.state = 'warn'; a3.warn = [{ lane: 0, t: 0.01 }];
  mod.update(0.1);
  out.bust = { stage: a3.stage, personal: Crew.personal(), beforeBust };
  mod.back();
  out.endHub = SeaDogArena.dbg().stage;
  out.cmdSeadog = Cmd.list().some(c => c.id === 'seadog');
  out.rewardSeadog = Rewards.name('seadog');
  out.cmdCount = Cmd.list().length;
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
  return out;
});
const w = arena.waves;
ck('Sea Dog Arena wave 1 clears and pays gold, Sea Dog prestige, arena commendation progress and a commendation token path',
  w[0].stage === 'wave_clear' && w[0].wave === 1 && w[0].sd.best === 1 && w[0].sd.wave === 1 && w[0].sd.runs === 1 &&
  w[0].sd.gold > 0 && w[0].sd.prestige > 0 && w[0].personal > arena.before.personal &&
  w[0].cd === 1 && w[0].prog === 1 && w[0].hasCmd === false,
  { before: arena.before, w1: w[0] });
ck('Sea Dog Arena escalates through five waves, awards a Sea Dog commendation token every 3rd wave and unlocks the arena commendation at wave 5',
  w.every(x => x.stage === 'wave_clear') && w[4].wave === 5 && w[4].sd.best === 5 && w[4].sd.wave === 5 &&
  w[2].sd.commend >= 1 && w[4].sd.prestige > w[2].sd.prestige && w[4].personal > w[2].personal &&
  w[4].cd === 5 && w[4].prog === 5 && w[4].hasCmd === true &&
  arena.cmdSeadog && arena.rewardSeadog === 'SEA DOG CHAMPION CREST' && arena.cmdCount === 25,
  { w3: w[2], w5: w[4], cmdSeadog: arena.cmdSeadog, reward: arena.rewardSeadog, cmdCount: arena.cmdCount });
ck('Sea Dog Arena is repeatable, resets on a new run and keeps cleared rewards on a knockout',
  arena.hubAfter === 'hub' && arena.run2Start.stage === 'fight' && arena.run2Start.wave === 1 && arena.run2Start.runs === 2 &&
  arena.repeat.stage === 'wave_clear' && arena.repeat.wave === 1 && arena.repeat.sd.wave === 6 && arena.repeat.personal > w[4].personal &&
  arena.bust.stage === 'bust' && arena.bust.personal === arena.repeat.personal && arena.endHub === 'hub',
  { hubAfter: arena.hubAfter, run2Start: arena.run2Start, repeat: arena.repeat, bust: arena.bust, endHub: arena.endHub });

// fight frame screenshot
await page.evaluate(() => {
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
  SeaDogArena.open();
  const mod = Extras.util.M.mods.seadog_arena;
  mod.A();
  const a = SeaDogArena.dbg();
  a.state = 'stunned'; a.stun = 1.3; a.swing = 0; a.warn = [];
});
await page.waitForTimeout(90);
await page.screenshot({ path: path.join(SHOTS, 'seadog-arena-fight.png') });
const arenaPinEntry = await page.evaluate(() => {
  Extras.close();
  const ok = Portraits.talkDiorama({ id: 'arena', icon: 'cutlass', name: 'GLORIOUS SEA DOG ARENA', action: 'talk', talk: 'arena', primary: 'ENTER THE ARENA' }, { islandId: 'seadog', slug: 'k11-sea-dog-tavern', region: 'shore' });
  const res = { ok, mode: Extras.util.M.mode, stage: SeaDogArena.dbg() && SeaDogArena.dbg().stage };
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail';
  return res;
});
ck('K-11 arena map pin opens the arena overlay through the unified TALK router',
  arenaPinEntry.ok === true && arenaPinEntry.mode === 'seadog_arena' && arenaPinEntry.stage === 'hub', arenaPinEntry);

/* ---- final clean frame + error gates ---- */
await page.evaluate(() => {
  Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail'; Game.g.rep = 0;
  Game.g.sloop.sail = 0; Game.g.sloop.speed = 0;
});
await page.waitForTimeout(350);
ck('zero console errors during headless Chromium run', logs.length === 0, logs);
ck('zero page errors during headless Chromium run', errors.length === 0, errors);
ck('zero failed/4xx network requests during headless Chromium run', bad.length === 0, bad);

await browser.close();
const failed = results.filter(r => !r.ok);
console.log('\n' + (results.length - failed.length) + ' passed, ' + failed.length + ' failed');
if (failed.length) process.exitCode = 1;
