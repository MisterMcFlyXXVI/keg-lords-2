/* Pass 1 verification harness: serves a static Keg Lords build root (KL_ROOT) and captures
   headless Chromium shots at 844x390 and 390x844 into verify_shots/pass1/<KL_OUT>/.
   Run: LD_LIBRARY_PATH=/tmp/sysroot/usr/lib/x86_64-linux-gnu KL_ROOT=... KL_OUT=before KL_PREFIX=before- node verify_shots/pass1/_run.mjs */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.KL_ROOT || path.join(HERE, '..', '..'));
const OUT = path.resolve(HERE, process.env.KL_OUT || 'after');
const PREFIX = process.env.KL_PREFIX || '';
const ONLY = (process.env.KL_ONLY || '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
      const abs = path.resolve(ROOT, '.' + rel);
      if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) { res.writeHead(403); res.end(); return; }
      fs.stat(abs, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404); res.end('nf'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end(); }
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port })); });
}

const errors = [];
async function makePage(browser, view, base) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage(); page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(view.name + ' pageerror ' + String((e && e.message) || e).slice(0, 240)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(view.name + ' console ' + m.text().slice(0, 200)); });
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const sleep = (ms) => page.waitForTimeout(ms);
  const shot = async (name, ms) => {
    await sleep(ms === undefined ? 140 : ms);
    const file = PREFIX + view.short + '-' + name + '.png';
    await page.screenshot({ path: path.join(OUT, file), fullPage: false });
    console.log('SHOT ' + file);
  };
  const want = (tag) => !ONLY.length || ONLY.includes(tag);
  await page.goto(base + '/', { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
  await sleep(550);
  return { context, page, waitFor, sleep, shot, want };
}

async function landscape(browser, base, view) {
  if (ONLY.length) return;
  const H = await makePage(browser, view, base);
  const { page, sleep, shot, waitFor } = H;
  /* 1. landscape deck with active world-event clouds (fort / fleet / ember) */
  await page.evaluate(() => {
    try { localStorage.setItem('kl_arc_v1', JSON.stringify({ bottle: true, sloop: true, seadog: true, maiden: true, crew: true, xmap: true })); } catch (e) { }
    const g = Game.g; g.mode = 'sail'; g.state = 'play';
    if (window.Crew && (!Crew.S.voyage || Crew.S.voyage.status === 'done')) { try { Crew.startVoyage('merrick', 'hoarders'); } catch (e) { } }
    if (window.Arc && Arc.addKeg) { try { Arc.addKeg(2); } catch (e) { } }
    Extras.S().we = { v: 2, kind: 'fort', x: Math.round(g.sloop.x + 1500), y: Math.round(g.sloop.y), fort: null, anchor: null, born: Date.now(), until: Date.now() + 1800000 };
    g.sloop.angle = 0;
    Game.openDeck();
  });
  await sleep(900);
  await shot('horizon-fort', 0);
  await page.evaluate(() => { if (Extras.S().we) Extras.S().we.kind = 'fleet'; });
  await shot('horizon-fleet', 550);
  await page.evaluate(() => { if (Extras.S().we) Extras.S().we.kind = 'ember'; });
  await shot('horizon-ember', 550);
  console.log('INFO horizon ' + JSON.stringify(await page.evaluate(() => ({ vw: Viewport.w, vh: Viewport.h, we: Extras.S().we && Extras.S().we.kind, state: Game.state }))));
  /* 2. landscape tavern ledger (next tier priced, wrapped names, six-plate footer) */
  await page.evaluate(() => {
    try { if (window.Extras && Extras.S) Extras.S().we = null; } catch (e) { }
    const g = Game.g; g.dialog = null; g.modal = null; g.mode = 'sail'; g.state = 'play';
    if (window.Crew) { try { Crew.S.hoardTier = 1; } catch (e) { } }
    g.state = 'tavern'; g.tavernScroll = 0;
  });
  await sleep(600);
  await shot('tavern', 0);
  console.log('INFO tavern ' + JSON.stringify(await page.evaluate(() => ({ state: Game.state, founder: !!(window.Crew && Crew.isFounder && Crew.isFounder()), tier: Crew.S.hoardTier, hot: (Game.g.hotspots || []).length, vw: Viewport.w, vh: Viewport.h }))));
  await H.context.close();
}

async function portrait(browser, base, view) {
  const H = await makePage(browser, view, base);
  const { page, sleep, shot, waitFor } = H;
  if (!ONLY.length || ONLY.includes('battle')) {
    await page.evaluate(() => {
      const g = Game.g; g.mode = 'sail'; g.state = 'play';
      Battle._debug.start('skelly_sloop', { bossPhase: 'fuse', station: 'starboard', aim: 2, ammo: 'chain' });
      Battle._debug.freeze(true);
      Battle._debug.pose({ bossPhase: 'fuse', bossT: 0.4, fuse: 0.4, volleyLane: 2, station: 'starboard', aim: 2, ammo: 'chain', clearTimers: true });
      Battle._debug.step(2);
    });
    await sleep(260);
    await shot('battle-sloop', 0);
    console.log('INFO battle ' + JSON.stringify(await page.evaluate(() => {
      const i = Battle.info(), B = Battle.B;
      return { phase: i.phase, ox: B.ox, oy: B.oy, vw: Viewport.w, vh: Viewport.h, hud: B.hudRects, hits: (i.barHits || []).map((h) => ({ act: h.act, x: h.x, y: h.y, w: h.w, h: h.h })) };
    })));
    await page.evaluate(() => { try { Battle.close(); } catch (e) { } const g = Game.g; g.mode = 'sail'; g.state = 'play'; });
    await sleep(250);
  }
  for (const variant of ['gilded', 'shadow']) {
    if (ONLY.length && !ONLY.includes('arena') && !ONLY.includes(variant)) continue;
    const inStory = await page.evaluate(() => !!(window.Extras && Extras.active && Extras.active() && Extras.current() === 'storyduel'));
    if (!inStory) {
      await page.evaluate(() => { const g = Game.g; g.mode = 'sail'; g.state = 'play'; Extras.open('storyduel'); });
      await waitFor(() => window.Extras && Extras.active() && Extras.current() === 'storyduel', null, 5000);
      await sleep(250);
    }
    await page.evaluate((v) => { Minigame.openBoss({ variant: v, region: v === 'shadow' ? 'ancient' : 'plenty' }); }, variant);
    await waitFor(() => window.BossArena && Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 9000);
    await sleep(320);
    await shot('arena-' + variant, 0);
    console.log('INFO arena-' + variant + ' ' + JSON.stringify(await page.evaluate(() => {
      const f = BossArena.frameOf(), ct = BossArena.controlsOf(), lay = BossArena.layoutAudit();
      return { vw: Viewport.w, vh: Viewport.h, frame: f, stick: ct.stick, roll: ct.roll, slash: ct.slash, fire: ct.fire, layoutOk: lay.ok, errors: lay.errors, hud: lay.hud, floor: lay.floor };
    })));
    await page.evaluate(() => { try { if (Minigame.active()) Minigame.close(); } catch (e) { } });
    await sleep(250);
  }
  await H.context.close();
}

const { server, url } = await startServer();
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] });
const LAND = { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 };
const PORT = { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 };
try {
  console.log('ROOT ' + ROOT + ' OUT ' + OUT);
  await landscape(browser, url, LAND);
  await portrait(browser, url, PORT);
} catch (e) {
  errors.push('HARNESS ' + String((e && e.stack) || e));
} finally {
  await browser.close(); server.close();
}
console.log('ERRORS ' + JSON.stringify(errors));
if (errors.length) process.exitCode = 1;
