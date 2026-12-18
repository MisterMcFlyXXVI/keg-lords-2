/* Keg Lords v167 verification: 18 themed ship cosmetic sets (126 sh_* items) sliced from assets/ships,
   registered with prices / rank / guild / commendation locks, rendered live and persisted.
   Run: KL_CHROME=... node tools/verify-v167.mjs */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const PORT = 3017, BASE = 'http://127.0.0.1:' + PORT + '/';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.JPG': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};
const SET_KEYS = [
  'castaway-bilge-rat', 'grand-admiral', 'trade-syndicate', 'anglers-guild', 'ruffian-sea-dog', 'crimson-sea-dog',
  'treasure-guild', 'skull-order', 'ocean-crawler', 'parrot', 'wailing-barnacle', 'forsaken-ashes',
  'bone-crusher', 'reapers-bones', 'dark-adventurer', 'gilded-phoenix', 'pirate-legend', 'sunken-sorrow'
];
const TAB_NAMES = ['HULLS', 'SAILS', 'FIGUREHEADS', 'WHEEL', 'CAPSTAN', 'CANNONS', 'FULL SETS', 'MOTIFS', 'LIGHTS', 'CLASS', 'UPGRADE', 'NAME'];

fs.mkdirSync(SHOTS, { recursive: true });
const rec = { checks: [], shots: [], errors: { page: [], console: [], http: [] }, static: null, locks: {}, ui: {}, persist: null };
function check(name, ok, detail) {
  rec.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : ''));
}
function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
      const abs = path.resolve(ROOT, '.' + rel);
      if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) { res.writeHead(403); res.end('forbidden'); return; }
      fs.stat(abs, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end('server error'); }
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(PORT, '127.0.0.1', () => resolve({ server, url: BASE })); });
}
function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => fs.existsSync(p));
  if (exe) opts.executablePath = exe;
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') });
  return opts;
}
function wire(page) {
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  page.on('requestfailed', (req) => { const f = req.failure(); rec.errors.http.push('FAILED ' + req.url() + ' :: ' + (f ? f.errorText : 'unknown')); });
}

/* ------------------------------------------------------------ 1. static PNG audit */
async function auditPngs() {
  let files = 0, bad = [], magenta = 0, opaqueMin = Infinity;
  for (const key of SET_KEYS) {
    const list = [
      ['hull-' + key + '-sloop.png', 192, 144], ['hull-' + key + '-brigantine.png', 192, 144], ['hull-' + key + '-galleon.png', 192, 144],
      ['wheel-' + key + '.png', 28, 28], ['capstan-' + key + '.png', 28, 28], ['cannon-' + key + '.png', 28, 28],
      ['figurehead-' + key + '.png', null, null], ['sail-' + key + '-furled.png', 52, 24],
      ['sail-' + key + '-billow-0.png', 52, 60], ['sail-' + key + '-billow-1.png', 52, 60], ['sail-' + key + '-billow-2.png', 52, 60]
    ];
    for (const [name, ew, eh] of list) {
      const abs = path.join(ROOT, 'assets/ships', name);
      if (!fs.existsSync(abs)) { bad.push('missing ' + name); continue; }
      files++;
      const img = sharp(abs);
      const meta = await img.metadata();
      if (ew && (meta.width !== ew || meta.height !== eh)) bad.push(name + ' size ' + meta.width + 'x' + meta.height);
      const raw = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = raw.data; let op = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue; op++;
        if (d[i] > 190 && d[i + 2] > 190 && d[i + 1] < 110) magenta++;
      }
      if (op < 16) bad.push(name + ' nearly empty (' + op + ')');
      opaqueMin = Math.min(opaqueMin, op);
    }
  }
  // every new PNG is listed in sw.js v167 asset runtime block source
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVer = +((/var CACHE = 'keg-lords-v(\d+)'/.exec(sw) || [0, 0])[1]);
  const swOk = swVer >= 203 && SET_KEYS.every((k) => sw.indexOf("'" + k + "'") >= 0);
  rec.static = { files, magenta, opaqueMin, bad, swOk, swVer };
  check('198 new ship PNGs exist with expected dimensions', files === 198 && bad.length === 0, JSON.stringify({ files, bad: bad.slice(0, 6) }));
  check('zero magenta / #ff00ff residue pixels in new ship PNGs', magenta === 0, 'magenta=' + magenta);
  check('sw.js cache is v203 or newer and lists all 18 sets', swOk, 'cache=v' + swVer);
}

/* ------------------------------------------------------------ 2. browser */
async function bootToSail(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  /* fresh profile on first load only: keep localStorage across the persistence reload */
  await context.addInitScript(() => { try { if (!sessionStorage.getItem('__kl_v167_booted')) { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('__kl_v167_booted', '1'); } } catch (e) { } });
  const page = await context.newPage(); wire(page);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.Catalog && window.ShipRaster && window.ShipName && window.Cmd && window.Town && window.Extras && Costume.ready(), null, { timeout: 45000 });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    window.__toastLog = [];
    var orig = Game.toast;
    Game.toast = function (m, c) { try { window.__toastLog.push(String(m)); } catch (e) { } return orig.apply(Game, arguments); };
    Pirate.open(); Pirate.confirm();
  });
  await page.waitForFunction(() => { const st = window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState(); return st && st.act === 'wake'; }, null, { timeout: 40000 });
  await page.evaluate(() => {
    try { if (window.Crew && Crew.S && (Crew.S.personal | 0) < 5000) { Crew.S.personal = 5000; if (Crew.save) Crew.save(); } } catch (e) { }
    try { if (window.Arc && Arc.buySloop) Arc.buySloop(); } catch (e) { }
    try { IslandDiorama.finishIntro(); } catch (e) { }
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => { try { if (window.Intro && Intro.skipCastoff) Intro.skipCastoff(); } catch (e) { } });
  await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 40000 });
  await page.evaluate(() => { Date.prototype.getHours = function () { return 12; }; Date.prototype.getMinutes = function () { return 0; }; });
  await page.waitForTimeout(650);
  return { context, page };
}
async function installShopHelpers(page) {
  await page.evaluate(() => {
    window.__shop = {
      drawRaw() { const cv = document.getElementById('screen'); const ctx = cv.getContext('2d'); return Extras.draw(ctx, Game.g) || []; },
      drawTexts() {
        const orig = Art.text, seen = [];
        Art.text = function (ctx, s, x, y, o) { seen.push(String(s)); return orig.apply(Art, arguments); };
        let hot;
        try { hot = Extras.draw(document.getElementById('screen').getContext('2d'), Game.g) || []; } finally { Art.text = orig; }
        return { seen, hot: hot.length };
      },
      tabs() { return this.drawRaw().filter((h) => h.h === 12 && h.y >= 34 && h.y < 92); },
      tabNames() { return Town.STORES.ship.tabs.map((t) => t.name); },
      clickTab(i) { const h = this.tabs()[i]; if (!h) throw new Error('no tab ' + i); h.fn(); },
      rows() { return this.drawRaw().filter((h) => h.w === 300 && h.h === 20); },
      clickRow(i) { const r = this.rows()[i]; if (!r) throw new Error('no row ' + i); r.fn(); },
      curItems() { const st = Town.STORES.ship; const tab = st.tabs[0]; return null; }
    };
  });
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name) });
  rec.shots.push(name);
}

async function main() {
  await auditPngs();
  const { server } = await startServer();
  const browser = await chromium.launch(launchOptions());
  let context, page;
  try {
    ({ context, page } = await bootToSail(browser));
    check('booted to sea chart with v167 modules loaded', true, '');

    /* ---- registry + lock metadata ---- */
    const reg = await page.evaluate((keys) => {
      const ITEMS = Cosmetics.ITEMS;
      const ids = ITEMS.map((i) => i.id);
      const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
      const sh = ITEMS.filter((i) => /^sh_/.test(i.id));
      const missing = [];
      keys.forEach((k) => {
        ['hull', 'sail', 'fig', 'wheel', 'cap', 'cannon'].forEach((p) => { if (!Cosmetics.find('sh_' + p + '_' + k)) missing.push('sh_' + p + '_' + k); });
        if (!Cosmetics.find('sh_set_' + k)) missing.push('sh_set_' + k);
      });
      const metaKeys = Object.keys(Cosmetics.SHIP_META || {});
      const cat = window.Catalog || {};
      const parts = cat.shipParts ? Object.keys(cat.shipParts).map((k) => k + ':' + cat.shipParts[k].length).join(',') : 'none';
      const sets = cat.shipSets ? cat.shipSets.length : -1;
      const prices = keys.map((k) => { const it = Cosmetics.find('sh_set_' + k); return it ? it.price : -1; });
      return { total: ITEMS.length, sh: sh.length, dup, missing, metaKeys: metaKeys.length, parts, sets, prices, metaHasAll: keys.every((k) => !!Cosmetics.SHIP_META[k]) };
    }, SET_KEYS);
    rec.locks.registry = reg;
    check('126 sh_* ship items registered (18 sets x 7)', reg.sh === 126, 'sh=' + reg.sh + ' total=' + reg.total);
    check('zero duplicate cosmetic IDs', reg.dup.length === 0, reg.dup.join(','));
    check('every expected set key has 6 parts + full set', reg.missing.length === 0 && reg.metaHasAll, reg.missing.join(','));
    check('Catalog shipParts (6x18) + shipSets (18) populated', reg.sets === 18 && /hullset:18,sailset:18,figset:18,wheelset:18,capset:18,cannonset:18/.test(reg.parts), reg.parts);
    check('set price ladder spans early 420 -> prestige 35000', reg.prices[0] === 420 && reg.prices[17] === 32000 && reg.prices[16] === 35000, reg.prices.join(','));

    /* ---- fresh-profile locks ---- */
    const fresh = await page.evaluate(() => {
      const info = (id) => Cosmetics.lockInfo(Cosmetics.find(id));
      const g0 = Crew.personal();
      const b1 = Cosmetics.buy('sh_set_grand-admiral');
      const g1 = Crew.personal();
      return {
        adm: info('sh_set_grand-admiral'), ruff: info('sh_set_ruffian-sea-dog'), bilge: info('sh_set_castaway-bilge-rat'),
        trade: info('sh_set_trade-syndicate'), bone: info('sh_set_bone-crusher'),
        buyBlocked: b1, goldSame: g0 === g1, rank: window.UI ? UI.rankIdx(Game.g.rep || 0) : -1
      };
    });
    rec.locks.fresh = fresh;
    check('rank lock: Grand Admiral shows REQUIRES BOSUN RANK', fresh.adm && fresh.adm.tag === 'REQUIRES BOSUN RANK' && /EARN 320 REPUTATION/.test(fresh.adm.how), JSON.stringify(fresh.adm));
    check('rank lock: Ruffian Sea Dog shows REQUIRES DECKHAND RANK', fresh.ruff && fresh.ruff.tag === 'REQUIRES DECKHAND RANK', JSON.stringify(fresh.ruff));
    check('early set (Bilge Rat) is unlocked at fresh rank', fresh.bilge === null, JSON.stringify(fresh.bilge));
    check('guild lock precedes commendation lock on Trade Syndicate', fresh.trade && fresh.trade.kind === 'guild' && fresh.trade.tag === 'REQUIRES GUILD LV. 10', JSON.stringify(fresh.trade));
    check('locked purchase rejected without spending gold', fresh.buyBlocked && fresh.buyBlocked.ok === false && /REQUIRES BOSUN RANK/.test(fresh.buyBlocked.msg) && fresh.goldSame, JSON.stringify(fresh.buyBlocked));

    /* ---- open shipwright shop, fresh locked view ---- */
    const tabInfo = await page.evaluate(() => {
      Crew.S.personal = 50000; if (Crew.save) Crew.save();
      Town.open('ship');
      return { state: Game.state, names: Town.STORES.ship.tabs.map((t) => t.name), counts: Town.STORES.ship.tabs.map((t) => t.items.length) };
    });
    rec.ui.tabs = tabInfo;
    check('Shipwright catalog opens with requested shelves', TAB_NAMES.every((n, i) => tabInfo.names[i] === n), tabInfo.names.join(' | '));
    check('shelf item counts: HULLS/SAILS/FIGUREHEADS/WHEEL/CAPSTAN/CANNONS/FULL SETS', tabInfo.counts[0] >= 18 + 9 && tabInfo.counts[1] >= 18 + 5 && tabInfo.counts[2] >= 18 + 4 && tabInfo.counts[3] >= 18 + 7 && tabInfo.counts[4] >= 18 + 6 && tabInfo.counts[5] >= 18 + 7 && tabInfo.counts[6] >= 18 + 3, tabInfo.counts.join(','));
    await installShopHelpers(page);
    const tabHot = await page.evaluate(() => window.__shop.tabs().length);
    check('flowing tab bar renders all 12 shelf tabs as clickable plaques', tabHot === 12, 'hot=' + tabHot);
    await page.evaluate(() => { window.__shop.clickTab(6); });
    await page.waitForTimeout(120);
    const lockedDraw = await page.evaluate(() => {
      const d = window.__shop.drawTexts();
      return { seen: d.seen, first: Town.STORES.ship.tabs[6].items[0].name };
    });
    check('FULL SETS shelf renders new sets with lock badges', lockedDraw.seen.includes('FULL SETS') && lockedDraw.seen.some((s) => /CASTAWAY BILGE RAT/.test(s)) && lockedDraw.seen.includes('REQUIRES BOSUN RANK') && lockedDraw.seen.some((s) => /REQUIRES GUILD LV\. 10|REQUIRES DECKHAND RANK/.test(s)), lockedDraw.seen.filter((s) => /REQUIRES|LOCKED/.test(s)).join(' | '));
    await shot(page, 'v167-shipwright-locked.png');

    /* ---- seed rank 4 + gold; guild still 0; bone-crusher is commend-locked ---- */
    const mid = await page.evaluate(() => {
      Game.g.rep = 2000; Crew.S.personal = 60000; if (Crew.save) Crew.save();
      const info = (id) => Cosmetics.lockInfo(Cosmetics.find(id));
      const g0 = Crew.personal();
      Extras.save();
      return { trade: info('sh_set_trade-syndicate'), bone: info('sh_set_bone-crusher'), admiralHull: info('sh_hull_grand-admiral'), adm: info('sh_set_grand-admiral'), gold: g0 };
    });
    rec.locks.mid = mid;
    check('guild lock: Trade Syndicate shows REQUIRES GUILD LV. 10 + MERCHANT ALLIANCE', mid.trade && mid.trade.kind === 'guild' && mid.trade.tag === 'REQUIRES GUILD LV. 10' && /MERCHANT ALLIANCE/.test(mid.trade.msg) && /0\/10/.test(mid.trade.how), JSON.stringify(mid.trade));
    check('commendation lock: Bone Crusher requires Skeleton Captain commendation', mid.bone && mid.bone.kind === 'commend' && mid.bone.tag === 'COMMENDATION LOCKED' && /BONE CRUSHER/.test(mid.bone.msg) && /0\/3/.test(mid.bone.how), JSON.stringify(mid.bone));
    check('rank-4 captain now passes Bosun/Admiral rank gate', mid.admiralHull === null && mid.adm === null, '');
    await page.waitForTimeout(80);
    const guildDraw = await page.evaluate(() => {
      window.__shop.clickTab(6);
      window.__shop.clickRow(2);
      return window.__shop.drawTexts().seen.filter((s) => /REQUIRES|LOCKED|TRADE SYNDICATE/.test(s));
    });
    check('Trade Syndicate row + detail panel show guild lock badge', guildDraw.some((s) => /REQUIRES GUILD LV\. 10/.test(s)) && guildDraw.some((s) => /TRADE SYNDICATE/.test(s)), guildDraw.join(' | '));
    await shot(page, 'v167-shipwright-guild-lock.png');

    /* select Bone Crusher (row 12) via keyboard nav; check commendation lock badge + blocked purchase */
    const boneLocked = await page.evaluate(() => {
      for (let i = 0; i < 10; i++) Extras.nav('down');   /* sel 2 (Trade Syndicate) -> 12 (Bone Crusher) */
      const d = window.__shop.drawTexts();
      const g0 = Crew.personal();
      window.__toastLog.length = 0;
      Extras.pressA();
      return { seen: d.seen.filter((s) => /BONE CRUSHER|COMMENDATION|SKELETON CAPTAIN/.test(s)), bought: !!Cosmetics.cos().owned['sh_set_bone-crusher'], goldSame: Crew.personal() === g0, toasts: window.__toastLog.slice() };
    });
    rec.ui.boneLocked = boneLocked;
    check('Bone Crusher card shows COMMENDATION LOCKED + skeleton captain requirement', boneLocked.seen.some((s) => /COMMENDATION LOCKED/.test(s)) && boneLocked.seen.some((s) => /BONE CRUSHER/.test(s)) && boneLocked.seen.some((s) => /0\/3|SKELETON/.test(s)), boneLocked.seen.join(' | '));
    check('clicking locked Bone Crusher refuses purchase and reports why', !boneLocked.bought && boneLocked.goldSame && boneLocked.toasts.some((t) => /COMMENDATION LOCKED/.test(t)), boneLocked.toasts.join(' | '));
    await shot(page, 'v167-shipwright-commend-lock.png');

    /* ---- earn Bone Crusher commendation -> toast -> unlock -> buy via UI ---- */
    const earned = await page.evaluate(() => {
      window.__toastLog.length = 0;
      Cmd.bump('skellycap', 3);
      return { has: Cmd.has('bonecrusher'), toasts: window.__toastLog.slice(), lock: Cosmetics.lockInfo(Cosmetics.find('sh_set_bone-crusher')) };
    });
    check('Skeleton Captain commendation earned with toast and unlocks Bone Crusher', earned.has && earned.toasts.some((t) => /COMMENDATION: BONE CRUSHER/.test(t)) && earned.lock === null, JSON.stringify({ has: earned.has, toasts: earned.toasts }));
    const boneBuy = await page.evaluate(() => {
      const g0 = Crew.personal();
      Extras.pressA();
      const spec = Cosmetics.shipSpec();
      return { goldSpent: g0 - Crew.personal(), owned: !!Cosmetics.cos().owned['sh_set_bone-crusher'], spec, me: Crew.S.me.ship, crest: ShipName.crest() };
    });
    rec.ui.boneBuy = boneBuy;
    check('buying Bone Crusher Full Set via UI spends 15,000g and equips all six layers + crest', boneBuy.goldSpent === 15000 && boneBuy.owned && ['hullSet', 'sailSet', 'figSet', 'wheelSet', 'capSet', 'cannonSet'].every((k) => boneBuy.spec[k] === 'bone-crusher') && boneBuy.spec.crest === 'bone-crusher', JSON.stringify({ spent: boneBuy.goldSpent, spec: boneBuy.spec }));
    check('me.ship mirror + ShipName crest follow the equipped set', boneBuy.me && boneBuy.me.hullSet === 'bone-crusher' && boneBuy.me.crest === 'bone-crusher' && boneBuy.crest && boneBuy.crest.name === 'BONE CRUSHER', JSON.stringify(boneBuy.crest));
    await page.waitForTimeout(450);
    await shot(page, 'v167-shipwright-equipped.png');

    /* ---- mixed individual parts via UI: HULLS then CANNONS ---- */
    const mix = await page.evaluate(() => {
      window.__shop.clickTab(0);
      const hullItems = Town.STORES.ship.tabs[0].items.map((m) => m.id);
      window.__shop.clickRow(1); window.__shop.clickRow(1); /* selects + buys Grand Admiral hull */
      const afterHull = Cosmetics.shipSpec();
      window.__shop.clickTab(5);
      const cannonItems = Town.STORES.ship.tabs[5].items.map((m) => m.id);
      window.__shop.clickRow(1); window.__shop.clickRow(1); /* buys Grand Admiral cannons */
      const afterCannon = Cosmetics.shipSpec();
      return {
        hullItems: hullItems.slice(0, 3), cannonItems: cannonItems.slice(0, 3),
        afterHull: { hullSet: afterHull.hullSet, sailSet: afterHull.sailSet }, afterCannon: { hullSet: afterCannon.hullSet, cannonSet: afterCannon.cannonSet, sailSet: afterCannon.sailSet },
        ownedHull: !!Cosmetics.cos().owned['sh_hull_grand-admiral'], ownedCannon: !!Cosmetics.cos().owned['sh_cannon_grand-admiral']
      };
    });
    rec.ui.mix = mix;
    check('HULLS shelf lists new hull parts first', mix.hullItems[0] === 'sh_hull_castaway-bilge-rat' && mix.hullItems[1] === 'sh_hull_grand-admiral', mix.hullItems.join(','));
    check('buying Grand Admiral hull equips hull layer only (sails stay Bone Crusher)', mix.afterHull.hullSet === 'grand-admiral' && mix.afterHull.sailSet === 'bone-crusher' && mix.ownedHull, JSON.stringify(mix.afterHull));
    check('CANNONS shelf lists new cannon parts and equips Grand Admiral guns', mix.cannonItems[1] === 'sh_cannon_grand-admiral' && mix.afterCannon.cannonSet === 'grand-admiral' && mix.afterCannon.hullSet === 'grand-admiral' && mix.ownedCannon, JSON.stringify(mix.afterCannon));

    /* re-equip Bone Crusher full set via UI */
    const reEq = await page.evaluate(() => {
      window.__shop.clickTab(6);
      for (let i = 0; i < 12; i++) Extras.nav('down');
      Extras.pressA();
      const s = Cosmetics.shipSpec();
      return { s, equipped: Cosmetics.equipped(Cosmetics.find('sh_set_bone-crusher')) };
    });
    check('re-equipping owned full set restores all six Bone Crusher layers', reEq.equipped && reEq.s.hullSet === 'bone-crusher' && reEq.s.cannonSet === 'bone-crusher' && reEq.s.crest === 'bone-crusher', JSON.stringify(reEq.s));

    /* ---- seed guild 50 + legend + remaining counters -> all locks clear, all new commendations earned ---- */
    const allEarned = await page.evaluate(() => {
      window.__toastLog.length = 0;
      const S = Extras.S();
      Extras.GUILDS.forEach((g) => { S.xp[g.id] = Math.max(S.xp[g.id] | 0, Extras.need(50) + 20); });
      S.legend.unlocked = true;
      Extras.save();
      Cmd.bump('naval', 5); Cmd.bump('hazard', 5); Cmd.bump('roar', 3); Cmd.bump('voyage', 10); Cmd.bump('wreck', 10);
      Cmd.check();
      const ids = ['bonecrusher', 'reaper', 'barnacle', 'devils_roar', 'goldhoard', 'guild50', 'legend', 'voyage10', 'wrecks'];
      const locksLeft = Cosmetics.ITEMS.filter((i) => /^sh_/.test(i.id)).filter((i) => Cosmetics.lockInfo(i));
      const spec = Cosmetics.shipSpec();
      return { has: ids.map((id) => [id, Cmd.has(id)]), toasts: window.__toastLog.slice(), locksLeft: locksLeft.map((i) => i.id), rank: UI.rankIdx(Game.g.rep || 0) };
    });
    rec.locks.allEarned = allEarned;
    check('all 7 new + 2 reused ship commendations earned with toasts', allEarned.has.every((p) => p[1]) && allEarned.toasts.filter((t) => /COMMENDATION:/.test(t)).length >= 6, JSON.stringify({ has: allEarned.has, toasts: allEarned.toasts.filter((t) => /COMMENDATION/.test(t)).slice(0, 12) }));
    check('every one of the 126 sh_* items reports unlocked for a maxed Legend', allEarned.locksLeft.length === 0 && allEarned.rank === 5, allEarned.locksLeft.slice(0, 5).join(','));

    /* preview Sunken Sorrow in the catalog (all layers) */
    const sunken = await page.evaluate(() => {
      window.__shop.clickTab(6);
      for (let i = 0; i < 17; i++) Extras.nav('down');
      const d = window.__shop.drawTexts();
      return { seen: d.seen.filter((s) => /SUNKEN SORROW|32000/.test(s)), rows: window.__shop.rows().length };
    });
    check('Sunken Sorrow full set renders unlocked in FULL SETS catalog preview', sunken.seen.some((s) => /SUNKEN SORROW/.test(s)), sunken.seen.join(' | '));
    await page.waitForTimeout(200);
    await shot(page, 'v167-shipwright-sunken-sorrow.png');

    /* ---- close shop; raster load check for bone-crusher ---- */
    const rasters = await page.evaluate(async () => {
      Extras.close(); if (Game.g) Game.g.state = 'play';
      const spec = Cosmetics.shipSpec();
      ShipRaster.preloadSpec(spec);
      const needed = [];
      ['sloop', 'brigantine', 'galleon'].forEach((c) => needed.push('hull-bone-crusher-' + c));
      ['wheel', 'capstan', 'cannon', 'figurehead'].forEach((g) => needed.push(g + '-bone-crusher'));
      needed.push('sail-bone-crusher-furled', 'sail-bone-crusher-billow-0', 'sail-bone-crusher-billow-1', 'sail-bone-crusher-billow-2');
      const t0 = Date.now();
      while (Date.now() - t0 < 4000) {
        const ok = needed.every((k) => { const im = ShipRaster.img(k); return im && im.complete && im.naturalWidth > 0; });
        if (ok) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      const loaded = needed.map((k) => { const im = ShipRaster.img(k); return { k, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      let sets = null;
      try { sets = ShipRaster.setsForSpec(spec); } catch (e) { sets = { error: String(e) }; }
      return { loaded, setsHullSet: sets && sets.hullSet, setsKeys: sets ? Object.keys(sets) : [], spec };
    });
    rec.ui.rasters = { loaded: rasters.loaded, setsHullSet: rasters.setsHullSet, setsKeys: rasters.setsKeys };
    check('all 11 Bone Crusher rasters (3 hulls, gear, figurehead, 4 sails) load in ShipRaster', rasters.loaded.every((r) => r.ok), rasters.loaded.filter((r) => !r.ok).map((r) => r.k).join(','));
    check('ShipRaster.setsForSpec resolves the new bone-crusher layer set', rasters.setsHullSet === 'bone-crusher', rasters.setsHullSet + ' / ' + rasters.setsKeys.join(','));

    /* ---- live scenes ---- */
    await page.waitForTimeout(500);
    const chartState = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, spec: Cosmetics.shipSpec().hullSet }));
    check('sea chart / open-ocean view active with equipped Bone Crusher hull', chartState.state === 'play' && chartState.spec === 'bone-crusher', JSON.stringify(chartState));
    await shot(page, 'v167-chart-marker.png');

    const signed = await page.evaluate(() => {
      try {
        Game.g.state = 'play';
        const v = Crew.voyage() || Crew.startVoyage(World.spawn.island, 'hoarders');
        return v ? { id: v.id, to: v.toName } : null;
      } catch (e) { return { error: String(e) }; }
    });
    check('crew voyage signed for watch/battle checks', !!(signed && signed.id), JSON.stringify(signed));
    await page.evaluate(() => { Game.openDeck(); });
    await page.waitForFunction(() => Game.state === 'deck', null, { timeout: 15000 });
    await page.waitForTimeout(650);
    const deckState = await page.evaluate(() => ({ state: Game.state, hasVoyage: !!Crew.voyage(), hullSet: Cosmetics.shipSpec().hullSet }));
    check('Watch Voyage / helm deck view renders with Bone Crusher ship', deckState.state === 'deck' && deckState.hasVoyage && deckState.hullSet === 'bone-crusher', JSON.stringify(deckState));
    await shot(page, 'v167-watch-voyage.png');
    await page.evaluate(() => { Game.g.state = 'play'; });
    await page.waitForTimeout(200);

    const battleOpened = await page.evaluate(() => {
      try {
        const v = Crew.voyage();
        if (!v || !window.Battle) return false;
        if (!v.boss) Crew.beginBattle(v);
        if (!v.boss) return false;
        if (!Battle.open(v.id)) return false;
        Game.g.state = 'battle';
        return true;
      } catch (e) { return String(e); }
    });
    if (battleOpened === true) {
      await page.waitForTimeout(350);
      await page.evaluate(() => { try { if (Game.state === 'battle') Battle.pressA(); } catch (e) { } });
      await page.waitForTimeout(600);
      await page.evaluate(() => { try { if (Game.state === 'battle') Battle.pressA(); } catch (e) { } });
      await page.waitForTimeout(500);
      const bs = await page.evaluate(() => ({ state: Game.state, open: Battle.isOpen(), hullSet: Cosmetics.shipSpec().hullSet }));
      check('Naval battle view renders with Bone Crusher ship', bs.state === 'battle' && bs.open && bs.hullSet === 'bone-crusher', JSON.stringify(bs));
      await shot(page, 'v167-battle.png');
      await page.evaluate(() => { try { Battle.close(); } catch (e) { } if (Game && Game.g) Game.g.state = 'play'; });
      await page.waitForTimeout(250);
    } else {
      check('Naval battle view renders with Bone Crusher ship', false, 'Battle.open failed: ' + JSON.stringify(battleOpened));
    }

    /* moored ship at Golden Sands Outpost + K-11 */
    async function enterIsland(slug, camFn) {
      await page.evaluate(() => { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); });
      await page.waitForTimeout(200);
      const target = await page.evaluate((slug) => { const isl = World.islands.find((i) => i.slug === slug); return isl ? { slug: isl.slug, id: isl.id, name: isl.name || isl.slug } : null; }, slug);
      if (!target) throw new Error('island not found: ' + slug);
      await page.evaluate((t) => IslandDiorama.enter(t.slug, t.id), target);
      await page.waitForFunction(() => { const st = IslandDiorama.state && IslandDiorama.state(); return st && st.active && !st.loading && st.rec && st.rec.state === 'ready' && st.data; }, null, { timeout: 45000 });
      await page.waitForTimeout(400);
      const cam = camFn ? await page.evaluate(camFn) : null;
      if (cam) {
        await page.evaluate((c) => { const st = IslandDiorama.state(); st.cx = c.cx; st.cy = c.cy; st.zoom = c.zoom; st.focus = null; st.sel = null; st.dlg = null; st.modal = null; }, cam);
      }
      await page.waitForTimeout(700);
      return target;
    }
    async function centerMoor(wantView) {
      const info = await page.evaluate((wv) => {
        const st = IslandDiorama.state();
        const m0 = IslandDiorama.moorInfo(); if (!m0) return null;
        const fit = m0.view / (st.zoom || 1);
        st.zoom = Math.max(1, Math.min(8, wv / fit));
        st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
        const m = IslandDiorama.moorInfo();
        st.cx = m.mx; st.cy = m.my + 20 / m.view;
        return IslandDiorama.moorInfo();
      }, wantView);
      await page.waitForTimeout(550);
      const settled = await page.evaluate(() => IslandDiorama.moorInfo());
      return { info, settled };
    }
    const outpost = await enterIsland('d10-golden-sands-outpost', null);
    const outMoor = await centerMoor(0.95);
    await shot(page, 'v167-outpost-moored.png');
    check('moored ship placed on screen at Golden Sands Outpost pier', !!outpost && outMoor.settled && outMoor.settled.kind === 'outpost' && outMoor.settled.sx > 100 && outMoor.settled.sx < 380 && outMoor.settled.sy > 70 && outMoor.settled.sy < 250 && outMoor.settled.hull === 'sloop', JSON.stringify(outMoor.settled));

    await page.evaluate(() => { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); });
    await page.waitForTimeout(250);
    const seadogSlug = await page.evaluate(() => { const isl = World.islands.find((i) => i.id === 'seadog'); return isl ? isl.slug : null; });
    check('K-11 island entry exists in world data', !!seadogSlug, String(seadogSlug));
    const k11 = await enterIsland(seadogSlug, null);
    const k11Moor = await centerMoor(0.95);
    const k11Check = await page.evaluate(() => { const isl = World.islandById('seadog'); return { id: isl.id, kind: isl.kind, moor: isl.moor, state: Game.state, mode: Game.g.mode }; });
    await shot(page, 'v167-k11-moored.png');
    check('moored ship placed on screen at K-11 (Glorious Sea Dog) pier', !!k11 && k11Check.kind === 'hideout' && !!k11Check.moor && k11Moor.settled && k11Moor.settled.kind === 'hideout' && k11Moor.settled.sx > 100 && k11Moor.settled.sx < 380 && k11Moor.settled.sy > 70 && k11Moor.settled.sy < 250 && k11Moor.settled.hull === 'sloop', JSON.stringify({ k11Check, moor: k11Moor.settled }));

    /* commendations ledger screen */
    await page.evaluate(() => { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); });
    await page.waitForTimeout(200);
    await page.evaluate(() => { Game.g.state = 'play'; Cmd.open(); });
    await page.waitForTimeout(350);
    const cmdScreen = await page.evaluate(() => {
      const txt = [];
      const orig = Art.text;
      Art.text = function (ctx, s, x, y, o) { txt.push(String(s)); return orig.apply(Art, arguments); };
      try { if (window.Cmd && Cmd.draw) Cmd.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = orig; }
      return { state: Game.state, hasCount: /\/\d+ EARNED/.test(txt.join(' ')), sample: txt.filter((s) => /COMMENDATION|EARNED/.test(s)).slice(0, 4) };
    });
    rec.ui.cmdScreen = cmdScreen;
    check('Commendations ledger renders with its tracked entry count', cmdScreen.state === 'commend' && cmdScreen.hasCount, JSON.stringify(cmdScreen));
    await shot(page, 'v167-commend-screen.png');
    await page.evaluate(() => { Game.g.state = 'play'; });
    await page.waitForTimeout(200);

    /* ---- persistence: save, reload, check restored spec / owned / commendations on disk ---- */
    const beforeReload = await page.evaluate(() => {
      if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave();
      Game.save(); Crew.save(); Extras.save();
      return { spec: Cosmetics.shipSpec(), owned: Object.keys(Cosmetics.cos().owned).filter((k) => /^sh_/.test(k)).length, wallet: Crew.exportWallet() };
    });
    rec.persist = { before: { spec: beforeReload.spec, ownedSh: beforeReload.owned, walletShip: beforeReload.wallet.ship, walletCosShip: beforeReload.wallet.cos && beforeReload.wallet.cos.ship } };
    check('never double-count sh_* owned keys after mixed part purchases', beforeReload.owned >= 9 && beforeReload.owned <= 9, 'ownedSh=' + beforeReload.owned);
    await page.reload({ waitUntil: 'load' });
    /* the load handler runs Crew.init() + Game.init() after scripts parse: wait for Crew.S.me.id (set by Crew.init) */
    await page.waitForFunction(() => document.readyState === 'complete' && window.Crew && Crew.S && Crew.S.me && Crew.S.me.id && window.Game && Game.g && window.Cosmetics && window.Costume && Costume.ready() && window.Cmd, null, { timeout: 45000 });
    await page.waitForTimeout(700);
    const afterReload = await page.evaluate(() => {
      const w = Crew.exportWallet();
      return {
        spec: Cosmetics.shipSpec(), owned: Object.keys(Cosmetics.cos().owned || {}).filter((k) => /^sh_/.test(k)),
        saved: { set: !!Cosmetics.cos().owned['sh_set_bone-crusher'], hull: !!Cosmetics.cos().owned['sh_hull_grand-admiral'], cannon: !!Cosmetics.cos().owned['sh_cannon_grand-admiral'] },
        walletShip: w.ship, walletCosShip: w.cos && w.cos.ship, personal: Crew.personal(),
        cmd: ['bonecrusher', 'reaper', 'barnacle', 'devils_roar', 'goldhoard', 'guild50', 'legend'].map((id) => [id, Cmd.has(id)]),
        crestName: ShipName.crest().name,
        debug: (function () {
          var raw = null; try { raw = JSON.parse(localStorage.getItem('keg_lords.extras.v1')); } catch (e) { raw = String(e); }
          var s = Extras.S();
          return { lsCmd: raw && raw.cmd ? Object.keys(raw.cmd) : null, lsCd: raw ? raw.cd : null, lsLegend: raw ? raw.legend : null, nowCmd: Object.keys(s.cmd || {}), nowLegend: s.legend, keys: Object.keys(localStorage) };
        })()
      };
    });
    rec.persist.after = afterReload;
    check('reload restores equipped Bone Crusher set from localStorage', afterReload.spec.hullSet === 'bone-crusher' && afterReload.spec.sailSet === 'bone-crusher' && afterReload.spec.cannonSet === 'bone-crusher' && afterReload.spec.crest === 'bone-crusher', JSON.stringify(afterReload.spec));
    check('reload restores ownership of bought parts and full set', afterReload.saved.set && afterReload.saved.hull && afterReload.saved.cannon && afterReload.owned.length >= 9, JSON.stringify(afterReload.saved));
    check('cloud wallet export carries ship layers + owned cosmetics for Supabase sync', afterReload.walletShip && afterReload.walletShip.hullSet === 'bone-crusher' && afterReload.walletCosShip && afterReload.walletCosShip.hullSet === 'bone-crusher' && /^sh_/.test(afterReload.owned[0] || ''), JSON.stringify(afterReload.walletShip));
    check('commendations persist across reload and keep sets unlocked', afterReload.cmd.every((p) => p[1]) && afterReload.crestName === 'BONE CRUSHER', JSON.stringify(afterReload.cmd));

    /* errors */
    const pageErrors = rec.errors.page.length, conErrors = rec.errors.console.length;
    const httpErrors = rec.errors.http.filter((e) => !/supabase|favicon/i.test(e));
    check('zero uncaught page errors', pageErrors === 0, rec.errors.page.slice(0, 3).join(' || '));
    check('zero console errors', conErrors === 0, rec.errors.console.slice(0, 3).join(' || '));
    check('zero failed local HTTP requests', httpErrors.length === 0, httpErrors.slice(0, 3).join(' || '));
  } catch (e) {
    rec.fatal = String((e && e.stack) || e);
    check('verification completed without fatal error', false, rec.fatal);
  } finally {
    try { if (context) await context.close(); } catch (e) { }
    try { await browser.close(); } catch (e) { }
    server.close();
  }
  const failed = rec.checks.filter((c) => !c.ok);
  rec.ok = failed.length === 0;
  fs.writeFileSync(path.join(SHOTS, 'v167-report.json'), JSON.stringify(rec, null, 2));
  console.log('\n==== v167 ' + (rec.ok ? 'PASS' : 'FAIL') + ' (' + (rec.checks.length - failed.length) + '/' + rec.checks.length + ' checks) ====');
  if (rec.errors.http.length) console.log('http log (unfiltered): ' + rec.errors.http.slice(0, 6).join(' | '));
  process.exit(rec.ok ? 0 : 1);
}
main();
