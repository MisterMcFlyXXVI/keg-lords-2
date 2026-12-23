/* Gamer audit capture harness (read-only): drives the live Keg Lords build and saves fresh captures. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

export const ROOT = '/workspace/chats/07fea185ea872451dad10f01';
export const OUT = path.join(ROOT, 'verify_shots', 'gamer-audit');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
export function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1'); let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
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
export function launch() { return chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] }); }

export async function makeView(browser, view, baseUrl, rec, ONLY) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage(); page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => rec.errors.page.push(view.short + ' ' + String((e && e.message) || e).slice(0, 240)));
  page.on('console', (m) => { if (m.type() === 'error') rec.errors.console.push(view.short + ' ' + m.text().slice(0, 200)); });
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const sleep = (ms) => page.waitForTimeout(ms);
  const P = view.short;
  const snap = async (id, meta, ms) => {
    if (ms === undefined) ms = 90; await sleep(ms);
    if (ONLY && !ONLY.some(x => id === x || id.startsWith(x + '-') || (x.endsWith('*') && id.startsWith(x.slice(0, -1))))) return null;
    const file = P + '-' + id + '.png';
    await page.screenshot({ path: path.join(OUT, file), fullPage: false });
    rec.caps[id] = Object.assign({ id, view: view.name, file }, meta || {});
    return file;
  };
  const mark = (id, info) => { rec.info[id + '@' + P] = info; console.log('[' + P + '] ' + id + ' :: ' + JSON.stringify(info).slice(0, 200)); };
  const bufTap = async (bx, by) => {
    const r = await page.evaluate(() => { const b = document.getElementById('screen').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, bw: Viewport.w, bh: Viewport.h }; });
    await page.touchscreen.tap(r.l + bx / r.bw * r.w, r.t + by / r.bh * r.h);
  };
  const sceneTap = async (lx, ly) => {
    const f = await page.evaluate(() => {
      const p = window.Viewport;
      if (!p.mobile) return { x: 0, y: 0 };
      if (p.landscape) return { x: Math.round((p.w - 480) / 2), y: 0 };
      return { x: 0, y: Math.round(p.h * 0.30) };
    });
    await bufTap(lx + f.x, ly + f.y);
  };
  const resetBase = async () => {
    await page.evaluate(() => {
      try { if (window.Minigame && Minigame.active && Minigame.active()) Minigame.close(); } catch (e) { }
      try { if (window.Battle && Battle.isOpen && Battle.isOpen()) Battle.close(); } catch (e) { }
      try { if (window.Extras && Extras.active && Extras.active()) Extras.close(); } catch (e) { }
      try { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); } catch (e) { }
      try { if (window.Account && Account.isOpen && Account.isOpen()) Account.close(); } catch (e) { }
      if (Game.g) { Game.g.dialog = null; Game.g.modal = null; Game.g.mode = 'sail'; Game.g.state = 'play'; }
    });
    await sleep(90);
  };
  const enterIsland = async (slug, id) => {
    await page.evaluate(([slug, id]) => { if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave(); IslandDiorama.enter(slug, id); }, [slug, id]);
    await waitFor(() => { const st = IslandDiorama.state(); return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading && !st.intro; }, null, 90000);
    await sleep(350);
  };
  return { context, page, waitFor, sleep, snap, mark, bufTap, sceneTap, resetBase, enterIsland, P, view, base: baseUrl, ONLY };
}

/* title -> pirates -> confirm -> cutscene -> wake -> bottle -> larinna -> offer -> naming -> walk -> castoff -> sail */
export async function newVoyageToSail(H, opts) {
  const { page, waitFor, sleep, bufTap, sceneTap, resetBase } = H;
  opts = opts || {};
  await page.goto(H.base + '/?gamer=' + H.view.short, { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title' && Game.g.hotspots && Game.g.hotspots.length > 0, null, 120000);
  await sleep(450);
  if (opts.titleSnap) await H.snap('S-01', { label: 'Title & boot', note: 'fresh boot, clean save' });
  const nh = await page.evaluate(() => { const h = Game.g.hotspots.find(x => x.act === 'new'); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; });
  await bufTap(nh.x, nh.y);
  await waitFor(() => Game.state === 'pirates' && !!Pirate.current(), null, 8000);
  await sleep(300);
  if (opts.pirateSnap) {
    await H.snap('S-02', { label: 'Infinite Pirate Generator', note: 'fresh roster' });
    await page.evaluate(() => { Pirate.nav(1); }); await sleep(200);
    await H.snap('S-02b', { label: 'Pirate Generator - next base + outfit carousel', note: 'after next arrow' });
    await page.evaluate(() => { Pirate.nav(-1); }); await sleep(120);
  }
  const ch = await page.evaluate(() => { const h = Game.g.hotspots.find(x => x.act === 'pirateconfirm'); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; });
  await bufTap(ch.x, ch.y);
  await waitFor(() => window.Intro && Intro.cutsceneActive && Intro.cutsceneActive(), null, 10000).catch(() => { });
  if (opts.wantCut) { await sleep(700); await H.snap('S-03-cut', { label: 'Opening cutscene' }); }
  await page.evaluate(() => { if (window.Intro && Intro.skip) Intro.skip(); });
  await waitFor(() => window.IslandDiorama && IslandDiorama.active() && IslandDiorama.introState() && IslandDiorama.introState().act === 'wake', null, 90000);
  await sleep(450);
  await H.snap('S-03a', { label: 'Golden Sands wake-up (D-10)', note: 'opening wake' });
  let pts = await page.evaluate(() => IslandDiorama.introPoints());
  await sceneTap(pts.bottle.x, pts.bottle.y);
  await waitFor(() => IslandDiorama.introState().act === 'note', null, 5000).catch(() => { });
  await sleep(220);
  if (opts.introAll) await H.snap('S-03b', { label: 'Bottle note', note: 'message in a bottle' });
  await sceneTap(240, 160);
  await waitFor(() => IslandDiorama.introState().act === 'larinna', null, 9000);
  await sleep(350);
  pts = await page.evaluate(() => IslandDiorama.introPoints());
  await sceneTap(pts.larinna.x, pts.larinna.y);
  await waitFor(() => IslandDiorama.introState().act === 'offer', null, 5000);
  await sleep(280);
  await H.snap('S-03', { label: 'Golden Sands: Larinna sloop offer', note: 'opening offer panel' });
  const buy = await page.evaluate(() => { const b = (IslandDiorama.state().buttons || []).find(x => /BUY SLOOP|NEED 2,000/i.test(String(x.label || ''))); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null; });
  if (buy) {
    await sceneTap(buy.x, buy.y);
    await page.waitForFunction(() => { const m = document.getElementById('shipmodal'); return m && m.classList.contains('on'); }, null, { timeout: 5000 });
    await sleep(250);
    await page.click('#shipNameInput');
    await page.keyboard.type('AUDIT CUTTER');
    await page.waitForFunction(() => { const i = document.getElementById('shipNameInput'); return !!i && i.value === 'AUDIT CUTTER'; }, null, { timeout: 4000 }).catch(() => { });
    await H.snap('S-03c', { label: 'Sloop naming modal (DOM)', note: 'christen your ship' });
  }
  await page.evaluate(() => { const inp = document.getElementById('shipNameInput'); if (inp) { inp.value = 'AUDIT CUTTER'; inp.dispatchEvent(new Event('input', { bubbles: true })); } });
  await page.click('#shipNameSave').catch(() => { });
  await waitFor(() => IslandDiorama.introState() && IslandDiorama.introState().act === 'walk', null, 4000).catch(() => { });
  await waitFor(() => window.Intro && Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 9000).catch(() => { });
  await sleep(900);
  await H.snap('S-03d', { label: 'Cast-off live camera', note: '24s cast-off timeline' });
  await page.evaluate(() => { if (window.Intro && Intro.skip) Intro.skip(); });
  await waitFor(() => !Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 6000).catch(() => { });
  await sleep(450);
  await resetBase();
}
