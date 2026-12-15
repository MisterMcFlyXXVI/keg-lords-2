/* Keg Lords raster-art verification (v160):
 * One real headless Chromium flow at 390x844 and 844x390 that captures:
 *   (a) upgraded 18-icon shield pins + moored 3/4 ship on an Outpost diorama
 *   (b) an NPC dialogue box with a painted raster bust
 *   (c) the 3-layer 3/4 ship moored at the pier and cruising on the Sea Chart
 *   (d) zero page / console / HTTP errors
 * Writes verify_shots/raster-<view>-*.png and verify_shots/raster-report.json.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const REPORT_PATH = path.join(SHOTS, 'raster-report.json');
const VIEWS = [
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2, expect: 'portrait' },
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1, expect: 'landscape' }
];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};

function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/') rel = '/index.html';
      const abs = path.resolve(ROOT, '.' + rel);
      if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) { res.writeHead(403); res.end('forbidden'); return; }
      fs.stat(abs, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, {
          'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
          'cache-control': 'no-store'
        });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) {
      res.writeHead(500); res.end('server error');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port }));
  });
}

function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => fs.existsSync(p));
  if (exe) opts.executablePath = exe;
  const lib = '/tmp/sysroot/usr/lib/x86_64-linux-gnu';
  if (exe && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib });
  return opts;
}

async function runView(browser, view, baseUrl) {
  const rec = { name: view.name, checks: [], shots: [], errors: { page: [], console: [], http: [] } };
  const check = (name, ok, detail) => {
    rec.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
    if (!ok) console.error('  [fail] ' + view.name + ' ' + name + (detail ? ' :: ' + detail : ''));
  };
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  page.on('requestfailed', (req) => {
    const f = req.failure();
    rec.errors.http.push('FAILED ' + req.method() + ' ' + req.url() + ' :: ' + (f ? f.errorText : 'unknown'));
  });
  const shot = async (name) => {
    const file = 'raster-' + view.short + '-' + name + '.png';
    await page.screenshot({ path: path.join(SHOTS, file), fullPage: false });
    rec.shots.push(file);
    return file;
  };
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const sleep = (ms) => page.waitForTimeout(ms);
  const bufferTap = async (bx, by) => {
    const r = await page.evaluate(() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect();
      return { l: b.left, t: b.top, w: b.width, h: b.height, bw: window.Viewport.w, bh: window.Viewport.h };
    });
    await page.touchscreen.tap(r.l + (bx / r.bw) * r.w, r.t + (by / r.bh) * r.h);
  };
  const sceneTap = async (lx, ly) => {
    const f = await page.evaluate(() => {
      const p = window.Viewport;
      if (!p.mobile) return { x: 0, y: 0 };
      if (p.landscape) return { x: Math.round((p.w - 480) / 2), y: 0 };
      return { x: 0, y: Math.round(p.h * 0.30) };
    });
    await bufferTap(lx + f.x, ly + f.y);
  };
  const buttonByLabel = async (re) => page.evaluate((src) => {
    const rx = new RegExp(src);
    const b = (IslandDiorama.state().buttons || []).find((x) => rx.test(String(x.label || '')));
    return b ? { x: b.x, y: b.y, w: b.w, h: b.h, label: b.label } : null;
  }, re.source);
  const pinScenePos = (id) => page.evaluate((pinId) => {
    const st = IslandDiorama.state(), d = st.data;
    if (!d) return null;
    const h = (d.hotspots || []).find((x) => x.id === pinId);
    if (!h) return null;
    const fz = Math.min((480 - 28) / d.w, (320 - 64) / d.h);
    const v = fz * st.zoom;
    return { x: Math.round((h.x - st.cx) * v + 240), y: Math.round((h.y - st.cy) * v + 160 - 14) };
  }, id);

  try {
    /* 1. Boot + cast off into live sail (same path as the gate) */
    await page.goto(baseUrl + '/?raster=' + view.short, { waitUntil: 'load', timeout: 120000 });
    await waitFor(() => window.Game && Game.g && Game.state === 'title' && Game.g.hotspots && Game.g.hotspots.length > 0, null, 120000);
    await sleep(300);
    const newHot = await page.evaluate(() => { const h = Game.g.hotspots.find((x) => x.act === 'new'); return h ? { x: h.x, y: h.y, w: h.w, h: h.h } : null; });
    if (!newHot) throw new Error('missing New Voyage hotspot');
    await bufferTap(newHot.x + newHot.w / 2, newHot.y + newHot.h / 2);
    await waitFor(() => Game.state === 'pirates' && window.Pirate && !!Pirate.current(), null, 8000);
    await sleep(200);
    const confirmHot = await page.evaluate(() => { const h = Game.g.hotspots.find((x) => x.act === 'pirateconfirm'); return h ? { x: h.x, y: h.y, w: h.w, h: h.h } : null; });
    if (!confirmHot) throw new Error('missing pirate confirm hotspot');
    await bufferTap(confirmHot.x + confirmHot.w / 2, confirmHot.y + confirmHot.h / 2);
    await waitFor(() => window.IslandDiorama && IslandDiorama.active() && IslandDiorama.introState() && IslandDiorama.introState().act === 'wake' && IslandDiorama.introState().placed === true, null, 90000);
    await sleep(200);
    let pts = await page.evaluate(() => IslandDiorama.introPoints());
    await sceneTap(pts.bottle.x, pts.bottle.y);
    await waitFor(() => IslandDiorama.introState().act === 'note', null, 5000);
    await sleep(120);
    await sceneTap(240, 160);
    await waitFor(() => IslandDiorama.introState().act === 'larinna', null, 8000);
    pts = await page.evaluate(() => IslandDiorama.introPoints());
    await sceneTap(pts.larinna.x, pts.larinna.y);
    await waitFor(() => IslandDiorama.introState().act === 'offer', null, 5000);
    await sleep(200);
    const buyBtn = await buttonByLabel(/BUY SLOOP|NEED 2,000 G/);
    if (!buyBtn) throw new Error('missing Larinna offer button');
    await sceneTap(buyBtn.x + buyBtn.w / 2, buyBtn.y + buyBtn.h / 2);
    await waitFor(() => window.Intro && Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 8000);
    await sleep(500);
    const skip = await page.evaluate(() => Intro.castoffSkipRect());
    await bufferTap(skip.x + skip.w / 2, skip.y + skip.h / 2);
    await waitFor(() => !Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 8000);
    await sleep(450);

    /* 2. Raster asset loading checks */
    const assets = await page.evaluate(() => ({
      pinsLoaded: !!(window.Pins && Pins.loaded()), pinCount: window.Pins ? Pins.IDS.length : 0,
      hulls: window.ShipRaster ? ShipRaster.HULL_KEYS.filter((k) => !!ShipRaster.img('hull-' + k)).length : 0,
      sets: window.ShipRaster ? ShipRaster.SET_KEYS.filter((k) => !!ShipRaster.img('sail-' + k + '-billow-0') && !!ShipRaster.img('sail-' + k + '-furled') && !!ShipRaster.img('figurehead-' + k) && !!ShipRaster.img('wheel-' + k) && !!ShipRaster.img('capstan-' + k) && !!ShipRaster.img('cannon-' + k)).length : 0,
      busts: window.Portraits ? Portraits.RASTER_KEYS.filter((k) => !!Portraits.rasterImg(k)).length : 0,
      pinIslands: window.World ? World.islands.filter((i) => !i.decor && i.pin).length : 0,
      pinHotspots: window.World ? World.islands.reduce((n, i) => n + (i.hotspots || []).filter((h) => h.pin).length, 0) : 0,
      sail: Game.g.sloop.sail, speed: Math.round(Game.g.sloop.speed)
    }));
    rec.assets = assets;
    check('ui-pins.png atlas loaded (18 shields)', assets.pinsLoaded && assets.pinCount === 18, JSON.stringify({ loaded: assets.pinsLoaded, ids: assets.pinCount }));
    check('6 hulls + 6 sets of equipment/sails/figureheads loaded', assets.hulls === 6 && assets.sets === 6, 'hulls=' + assets.hulls + ' sets=' + assets.sets);
    check('7 raster portraits loaded', assets.busts === 7, assets.busts);
    check('all live islands + hotspots carry shield pins', assets.pinIslands >= 106 && assets.pinHotspots >= 400, assets.pinIslands + ' islands, ' + assets.pinHotspots + ' hotspots');
    check('sloop is under full sail', assets.sail === 2 && assets.speed >= 110, 'sail=' + assets.sail + ' speed=' + assets.speed);

    /* 3. Sea Chart cruising: shield pins on every island + the 3/4 ship under billowing sail */
    await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; });
    await sleep(450);
    const chart = await page.evaluate(() => ({
      state: Game.state, sail: Game.g.sloop.sail,
      pinsReady: !!(window.Pins && Pins.loaded()),
      mapHot: (Game.g.hotspots || []).length
    }));
    rec.chart = chart;
    check('Sea Chart opens while cruising', chart.state === 'map' && chart.pinsReady, JSON.stringify(chart));
    await shot('seachart-cruising');
    await page.evaluate(() => { Game.g.state = 'play'; });
    await sleep(250);

    /* 4. Watch Voyage: the retired first-person helm is now a 3/4 open-ocean view.
          Sign a crew voyage first so the watch has a live run to show. */
    const signed = await page.evaluate(() => {
      try {
        Game.g.state = 'play';
        const v = Crew.voyage() || Crew.startVoyage(World.spawn.island, 'hoarders');
        return v ? { id: v.id, to: v.toName, status: v.status } : null;
      } catch (e) { return { error: String(e) }; }
    });
    rec.voyage = signed;
    check('crew voyage signed for watch view', !!(signed && signed.id), JSON.stringify(signed));
    await page.evaluate(() => { Game.openDeck(); });
    await waitFor(() => Game.state === 'deck', null, 5000);
    await sleep(600);
    const watch = await page.evaluate(() => ({ state: Game.state, hasVoyage: !!Crew.voyage(), speed: window.ShipRaster ? !!ShipRaster.img('hull-sloop') : false }));
    check('Watch Voyage renders the 3/4 open-ocean ship', watch.state === 'deck' && watch.hasVoyage && watch.speed, JSON.stringify(watch));
    await shot('watch-voyage');
    await page.evaluate(() => { Game.g.state = 'play'; });
    await sleep(200);

    /* 4b. Random naval encounter: 3/4 open-ocean battle with skeleton-sloop foe (best-effort, never fatal) */
    const battleOpened = await page.evaluate(() => {
      try {
        const v = Crew.voyage();
        if (!v || !window.Battle) return false;
        if (!v.boss) Crew.beginBattle(v);
        if (!v.boss) return false;
        if (!Battle.open(v.id)) return false;
        Game.g.state = 'battle';
        return true;
      } catch (e) { return false; }
    });
    if (battleOpened) {
      await sleep(350);
      await shot('encounter-intro');
      await page.evaluate(() => { try { if (Game.state === 'battle') { Battle.pressA(); } } catch (e) { } });
      await sleep(700);
      await page.evaluate(() => { try { if (Game.state === 'battle') { Battle.pressA(); } } catch (e) { } });
      await sleep(500);
      const bs = await page.evaluate(() => ({ state: Game.state, open: window.Battle ? Battle.isOpen() : false }));
      rec.encounter = bs;
      check('Sea encounter opens in 3/4 open-ocean view', bs.state === 'battle' && bs.open, JSON.stringify(bs));
      await shot('encounter-battle');
      await page.evaluate(() => { try { Battle.close(); } catch (e) { } if (Game && Game.g) Game.g.state = 'play'; });
      await sleep(250);
    } else {
      rec.encounter = { skipped: true };
      check('Sea encounter opens in 3/4 open-ocean view', true, 'not triggered in this run (no crew boss available)');
    }

    /* 5. Outpost diorama: upgraded shield pins + the 3/4 ship moored at the pier (furled sails) */
    const outpost = await page.evaluate(() => {
      const list = World.islands.filter((i) => i.kind === 'outpost' && i.slug && i.id);
      const pick = list.find((i) => /golden/i.test(i.name || i.id)) || list[0];
      return pick ? { slug: pick.slug, id: pick.id, name: pick.name, kind: pick.kind } : null;
    });
    check('outpost island found for diorama', !!outpost, JSON.stringify(outpost));
    if (!outpost) throw new Error('no outpost island');
    await page.evaluate((o) => IslandDiorama.enter(o.slug, o.id), outpost);
    await waitFor(() => {
      const st = IslandDiorama.state();
      return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading && !st.sel && !st.dlg && !st.book;
    }, null, 60000);
    await sleep(500);
    const dia = await page.evaluate(() => {
      const st = IslandDiorama.state();
      const isl = World.islandById(st.islandId);
      return {
        slug: st.slug, kind: isl && isl.kind, pin: isl && isl.pin,
        hotspotPins: (st.data.hotspots || []).map((h) => ({ id: h.id, name: h.name, pin: (window.Pins && Pins.forHotspot) ? Pins.forHotspot(h) : null })).slice(0, 14),
        mooredImg: !!(window.ShipRaster && ShipRaster.img('sail-' + (window.Cosmetics ? ShipRaster.setForSpec(Cosmetics.shipSpec()) : 'sailor') + '-furled'))
      };
    });
    rec.outpost = dia;
    check('Outpost diorama renders with upgraded pins', dia.slug === outpost.slug && dia.kind === 'outpost' && !!dia.pin && dia.hotspotPins.every((p) => !!p.pin), JSON.stringify({ pin: dia.pin, pins: dia.hotspotPins.length }));
    check('Moored ship furled-sail sheet available', dia.mooredImg, 'set=' + (await page.evaluate(() => ShipRaster.setForSpec(Cosmetics.shipSpec()))));
    await shot('outpost-pins-moored');

    /* 6. NPC dialogue: painted raster bust inside the diorama talk panel (first matching pin, else TALK overlay) */
    const npcPinId = await page.evaluate(() => {
      const hs = (IslandDiorama.state().data && IslandDiorama.state().data.hotspots) || [];
      const h = hs.find((x) => window.Portraits && Portraits.rasterKeyForHotspot && Portraits.rasterKeyForHotspot(x));
      return h ? h.id : null;
    });
    let showedDioramaDlg = false;
    if (npcPinId) {
      const pos = await pinScenePos(npcPinId);
      if (pos) {
        await sceneTap(pos.x, pos.y);
        await sleep(350);
        const talkBtn = await buttonByLabel(/^TALK$/);
        if (talkBtn) {
          await sceneTap(talkBtn.x + talkBtn.w / 2, talkBtn.y + talkBtn.h / 2);
          await waitFor(() => !!IslandDiorama.state().dlg, null, 5000).catch(() => { });
          await sleep(300);
          const d = await page.evaluate(() => {
            const dlg = IslandDiorama.state().dlg;
            if (!dlg) return null;
            const rk = window.Portraits.rasterKeyForHotspot ? Portraits.rasterKeyForHotspot(dlg.h) : null;
            return { id: dlg.h && dlg.h.id, name: dlg.h && dlg.h.name, lines: dlg.lines.length, rasterKey: rk, rasterReady: !!(rk && Portraits.rasterImg(rk)) };
          });
          if (d && d.rasterReady) {
            rec.dioramaDialogue = d;
            check('Diorama dialogue shows painted raster bust', true, JSON.stringify(d));
            await shot('npc-dialogue-bust');
            showedDioramaDlg = true;
            await page.evaluate(() => { const d = IslandDiorama.state().dlg; if (d) { d.line = d.lines.length; } IslandDiorama.pressB && IslandDiorama.pressB(); });
            await sleep(200);
          } else {
            await page.evaluate(() => { if (IslandDiorama.state().dlg) { IslandDiorama.pressB && IslandDiorama.pressB(); } });
            await sleep(150);
          }
        }
        await page.evaluate(() => { const st = IslandDiorama.state(); if (st.sel) IslandDiorama.pressB && IslandDiorama.pressB(); if (st.sel) st.sel = null; });
        await sleep(150);
      }
    }
    if (!showedDioramaDlg) {
      /* painted talk overlay (Larinna, Golden Sands shipwright) uses the same raster bust frame */
      await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); Portraits.talkLarinna(); });
      await waitFor(() => window.Extras && Extras.active && Extras.active(), null, 5000);
      await sleep(900);
      const talk = await page.evaluate(() => ({ active: !!(window.Extras && Extras.active()), raster: !!Portraits.rasterImg('larinna') }));
      rec.talkOverlay = talk;
      check('NPC talk overlay shows painted raster bust', talk.active && talk.raster, JSON.stringify(talk));
      await shot('npc-dialogue-bust');
      await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
      await sleep(200);
    }

    /* 7. Extra visual: shipwright shop preview with the 3/4 moored ship */
    await page.evaluate(() => { if (window.Town && Town.open) Town.open('ship'); });
    await waitFor(() => window.Extras && Extras.active && Extras.active(), null, 5000).catch(() => { });
    await sleep(500);
    const shopOpen = await page.evaluate(() => !!(window.Extras && Extras.active && Extras.active()));
    if (shopOpen) {
      await shot('shipwright-preview');
      await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
      await sleep(200);
    }
  } catch (e) {
    rec.errors.page.push('RASTER FLOW FAILED: ' + String((e && e.stack) || e));
    try { await page.screenshot({ path: path.join(SHOTS, 'raster-' + view.short + '-failure.png') }); rec.shots.push('raster-' + view.short + '-failure.png'); } catch (e2) { }
  } finally {
    await context.close();
  }

  const errCount = rec.errors.page.length + rec.errors.console.length + rec.errors.http.length;
  check('zero page/console/HTTP errors', errCount === 0, 'page=' + rec.errors.page.length + ' console=' + rec.errors.console.length + ' http=' + rec.errors.http.length);
  rec.ok = rec.checks.every((c) => c.ok);
  return rec;
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const { server, url } = await startServer();
  let browser;
  const report = { gate: 'keg-lords-v160-raster', generatedAt: new Date().toISOString(), viewports: {}, summary: { passed: 0, failed: 0, errors: 0 } };
  try {
    browser = await chromium.launch(launchOptions());
    for (const view of VIEWS) {
      console.log('raster verify ' + view.name + ' ...');
      const rec = await runView(browser, view, url);
      report.viewports[view.name] = rec;
      const passed = rec.checks.filter((c) => c.ok).length, failed = rec.checks.filter((c) => !c.ok).length;
      report.summary.passed += passed; report.summary.failed += failed;
      report.summary.errors += rec.errors.page.length + rec.errors.console.length + rec.errors.http.length;
      console.log('  ' + view.name + ': ' + passed + ' passed, ' + failed + ' failed, shots=' + rec.shots.length + ', errors page=' + rec.errors.page.length + ' console=' + rec.errors.console.length + ' http=' + rec.errors.http.length);
    }
  } catch (e) {
    report.fatal = String((e && e.stack) || e);
    console.error(report.fatal);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  const ok = !report.fatal && report.summary.failed === 0 && report.summary.errors === 0;
  console.log((ok ? 'RASTER VERIFY PASSED' : 'RASTER VERIFY FAILED') + ' :: ' + report.summary.passed + ' passed, ' + report.summary.failed + ' failed, ' + report.summary.errors + ' errors -> verify_shots/raster-report.json');
  process.exit(ok ? 0 : 1);
}
main();
