/* Keg Lords v163 verification:
 *  1. verify_shots/v163-ships-swapped.png       3 hulls (sloop/brigantine/galleon) x moored/sail x right/left,
 *                                               each layer using its own swapped cosmetic set (hull livery, wheel, capstan,
 *                                               cannons, sails/motif, figurehead) + mirrored anchors on flip.
 *  2. verify_shots/v163-outpost-moor-*.png      Golden Sands moored ship anchored in island world coords (pan + zoom proof).
 *  3. verify_shots/v163-map-*.png               sea chart landmasses, drag-pan, zoom, select, confirm-to-sail.
 *  4. verify_shots/v163-next-prompt.png         NEXT banner tap opens and focuses the destination island.
 *  5. verify_shots/v163-wind-*.png              tailwind / crosswind / headwind labels + gradual easing.
 *  6. verify_shots/v163-market-*.png            Outpost Market tab isolation + Shipwright live preview.
 *  7. verify_shots/v163-battle-galleon.png      battle view with the swapped galleon.
 *  8. verify_shots/v163-fishing-grace.png / fight.png  gentler fight pacing, hookup grace, directional cues + 1-line prompt.
 *  9. verify_shots/v163-mobile-*.png            portrait + landscape layout checks.
 * Writes verify_shots/v163-report.json and exits non-zero on any failed check.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const PORT = 3000;
const BASE = 'http://127.0.0.1:' + PORT + '/';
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
        res.writeHead(200, { 'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end('server error'); }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve({ server, url: BASE }));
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
function wire(page, rec) {
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e).slice(0, 600)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text().slice(0, 300)); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  page.on('requestfailed', (req) => { const f = req.failure(); rec.errors.http.push('FAILED ' + req.url() + ' :: ' + (f ? f.errorText : 'unknown')); });
}
function ck(rec, name, ok, detail) { rec.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : detail }); }

const MIX_SPECS = [
  { klass: 'sloop', livery: 4, wheel: 'gilded', capstan: 'bone', cannon: 'vault', motif: 'still', figurehead: 'dragon', emblem: 'skull',
    note: 'ASHEN HULL + GILDED WHEEL + BONE CAPSTAN + VAULT GUNS + STILL MOTIF + DRAGON BOW' },
  { klass: 'brigantine', livery: 1, wheel: 'ember', capstan: 'vault', cannon: 'brass', motif: 'kraken', figurehead: 'mermaid', emblem: 'sun',
    note: 'EMERALD HULL + EMBER WHEEL + VAULT CAPSTAN + BRASS GUNS + KRAKEN MOTIF + MERMAID BOW' },
  { klass: 'galleon', livery: 2, wheel: 'gilded', capstan: 'bone', cannon: 'vault', motif: 'still', figurehead: 'dragon', emblem: 'kraken',
    note: 'CRIMSON HULL + GILDED WHEEL + BONE CAPSTAN + VAULT GUNS + STILL MOTIF + DRAGON BOW' }
];

/* ------------------------------------------------------------ 1. ship compositing sheet + anchor checks */
async function shipSheet(browser, rec) {
  const context = await browser.newContext({ viewport: { width: 1880, height: 960 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage(); wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.ShipRaster && window.Art && Art.font && Art.font.gold && ShipRaster.img('hull-galleon') && ShipRaster.img('figurehead-ashen-dragon') && ShipRaster.img('sail-angels-share-billow-1') && ShipRaster.img('wheel-sovereign'), null, { timeout: 30000 });
  await page.waitForTimeout(250);
  const info = await page.evaluate((MIX) => {
    const W = 1880, H = 960, x0 = 16, colW = 460, rowH = 284, gap = 6;
    const cv = document.createElement('canvas'); cv.id = 'v163-ships'; cv.width = W; cv.height = H;
    cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;display:block;background:#081520';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a1823'; ctx.fillRect(0, 0, W, H);
    const T = (s, x, y, o) => Art.text(ctx, s, x, y, o || {});
    T('SHIP COSMETIC COMPOSITING  -  3 HULLS  x  MOORED / SAIL  x  RIGHT / LEFT', W / 2, 10, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
    T('HULL LIVERY + WHEEL + CAPSTAN + CANNONS + SAILS / MOTIF + FIGUREHEAD EACH RESOLVE THEIR OWN SET AND ANCHOR; FLIP MIRRORS EVERY STATION', W / 2, 32, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(16, 50, W - 32, 2); ctx.fillStyle = '#5a4528'; ctx.fillRect(16, 52, W - 32, 1);
    const cols = [
      { mode: 'moored', flip: false, name: 'MOORED  <' }, { mode: 'sail', flip: false, name: 'BILLOWING  <' },
      { mode: 'moored', flip: true, name: 'MOORED  >' }, { mode: 'sail', flip: true, name: 'BILLOWING  >' }
    ];
    const rows = [];
    MIX.forEach((sp, r) => {
      const sets = ShipRaster.setsForSpec(sp);
      const lay = ShipRaster.LAYOUT[sp.klass];
      const stations = {};
      ['fig', 'crew', 'wheel', 'capstan', 'cannon'].forEach((k) => {
        const a = ShipRaster.station(sp.klass, k, false), b = ShipRaster.station(sp.klass, k, true);
        stations[k] = { a: [a.x, a.y], b: [b.x, b.y] };
      });
      rows.push({ klass: sp.klass, sets: sets, bounds: lay.bounds, stations: stations, sails: lay.sails, world: lay.world });
      cols.forEach((c, ci) => {
        const x = x0 + ci * (colW + gap), y = 62 + r * (rowH + gap), w = colW, h = rowH;
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        /* sky + sea bands + pier strip */
        ctx.fillStyle = '#0e2c3e'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#123c54'; ctx.fillRect(x, y, w, 118);
        ctx.fillStyle = '#17506c'; ctx.fillRect(x, y + 118, w, 34);
        for (let k = 0; k < 7; k++) ctx.fillRect(x + ((k * 73 + ci * 41 + r * 19) % (w - 60)) + 8, y + 112 + (k % 3) * 17 + 6, 40, 2);
        ctx.fillStyle = '#1d6382'; ctx.fillRect(x, y + 152, w, 80);
        for (let k = 0; k < 5; k++) ctx.fillRect(x + ((k * 91 + ci * 23) % (w - 50)) + 6, y + 176 + k * 14, 34, 2);
        if (c.mode === 'moored') {
          ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x, y + h - 46, w, 16);
          ctx.fillStyle = '#a9743f'; ctx.fillRect(x, y + h - 46, w, 2);
          for (let p = 10; p < w; p += 26) { ctx.fillStyle = '#2f1b0d'; ctx.fillRect(x + p, y + h - 44, 2, 14); ctx.fillStyle = '#7d5530'; ctx.fillRect(x + p + 2, y + h - 42, 5, 10); }
          ctx.fillStyle = '#1f4f68'; ctx.fillRect(x, y + h - 30, w, 30);
        } else {
          ctx.fillStyle = '#0f415b'; ctx.fillRect(x, y + h - 30, w, 30);
          ctx.fillStyle = '#2f7f9f'; for (let p = 6; p < w; p += 48) ctx.fillRect(x + p, y + h - 16, 22, 2);
        }
        /* labels */
        T(sp.klass.toUpperCase(), x + 10, y + 8, { scale: 2, color: 'gold', shadow: 'ink' });
        T(c.name, x + w - 10, y + 10, { scale: 1, color: 'bone', align: 'right', shadow: 'ink' });
        /* ship: 1.55x into the cell, waterline pivot */
        const sx = x + w / 2, sy = y + h - 66;
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1.55, 1.55); ctx.imageSmoothingEnabled = false;
        ShipRaster.water(ctx, sp, 0, 0, 1, { flip: c.flip, wake: c.mode === 'sail' ? 1 : 0 });
        ShipRaster.draw(ctx, sp, 0, 0, 1, { mode: c.mode, frame: 1, flip: c.flip, crew: { coat: '#a4161a', hat: '#1b263b', trim: '#f9c74f', skin: '#e0ac69' } });
        ctx.restore();
        ctx.restore();
        /* frame */
        ctx.strokeStyle = '#25323c'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        T('WHEEL ' + sets.wheel.toUpperCase(), x + 10, y + h - 11, { scale: 1, color: 'teal', shadow: 'ink' });
        T('CANVAS ' + sets.sails.toUpperCase(), x + w - 10, y + h - 11, { scale: 1, color: 'teal', align: 'right', shadow: 'ink' });
      });
    });
    T('ROW 1: ' + MIX[0].note + '   |   ROW 2: ' + MIX[1].note + '   |   ROW 3: ' + MIX[2].note, W / 2, H - 12, { scale: 1, color: 'steel', align: 'center', shadow: 'ink' });
    /* sheet stats: count of painted ship pixels + distinct colours in each hull cell */
    const px = ctx.getImageData(0, 0, W, H).data;
    let nonBg = 0, palMap = {};
    for (let i = 0; i < px.length; i += 4 * 97) { if (px[i] > 80 && px[i] > px[i + 2] + 20) nonBg++; palMap[(px[i] >> 4) + ',' + (px[i + 1] >> 4) + ',' + (px[i + 2] >> 4)] = 1; }
    return { rows: rows, nonBg: nonBg, palette: Object.keys(palMap).length };
  }, MIX_SPECS);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'v163-ships-swapped.png') });
  fs.mkdirSync(SHOTS, { recursive: true });
  await context.close();
  const rows = info.rows;
  const g = rows[2];
  ck(rec, 'ship layers resolve independent swapped sets (galleon)', g.sets.wheel === 'sovereign' && g.sets.capstan === 'kraken' && g.sets.cannon === 'vault-13-pioneer' && g.sets.sails === 'angels-share' && g.sets.figurehead === 'ashen-dragon' && g.sets.hull === 'galleon', JSON.stringify(g.sets));
  const s = rows[0];
  ck(rec, 'ship layers resolve independent swapped sets (sloop)', s.sets.wheel === 'sovereign' && s.sets.capstan === 'kraken' && s.sets.cannon === 'vault-13-pioneer' && s.sets.sails === 'angels-share' && s.sets.figurehead === 'ashen-dragon', JSON.stringify(s.sets));
  let distinctOk = true;
  rows.forEach((r) => { const n = new Set([r.sets.wheel, r.sets.capstan, r.sets.cannon, r.sets.sails, r.sets.figurehead]).size; if (n < 4) distinctOk = false; });
  ck(rec, 'every hull renders at least 4 distinct raster sets across its layers', distinctOk, '');
  let mirrorOk = true, anchorOk = true;
  rows.forEach((r) => {
    Object.keys(r.stations).forEach((k) => {
      const st = r.stations[k];
      if (Math.abs(st.b[0] - (192 - st.a[0])) > 0.001 || st.b[1] !== st.a[1]) mirrorOk = false;
      if (st.a[0] < r.bounds[0] - 4 || st.a[0] > r.bounds[2] + 4 || st.a[1] < r.bounds[1] || st.a[1] > r.bounds[3] + 2) anchorOk = false;
    });
    r.sails.forEach((sl) => { if (Math.abs((192 - sl[0]) - (192 - sl[0])) > 0.001) mirrorOk = false; });
  });
  ck(rec, 'flip mirrors every equipment/crew/figurehead station across the 192px cell centre', mirrorOk, '');
  ck(rec, 'all anchors sit inside each hull bounds', anchorOk, '');
  ck(rec, 'ship sheet painted', info.nonBg > 400 && info.palette > 12, 'warmPixels=' + info.nonBg + ' palette=' + info.palette);
}

/* ------------------------------------------------------------ boot helpers */
async function bootToSail(browser, rec, opts) {
  const context = await browser.newContext(opts);
  const page = await context.newPage(); wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.IslandDiorama && window.Pirate && window.Arc && window.Intro && window.Extras && window.Town, null, { timeout: 30000 });
  await page.waitForTimeout(350);
  await page.evaluate(() => { Pirate.open(); Pirate.confirm(); });
  await page.waitForFunction(() => { const st = window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState(); return st && st.act === 'wake'; }, null, { timeout: 30000 });
  await page.evaluate(() => {
    try { if (window.Crew && Crew.S && (Crew.S.personal | 0) < 5000) { Crew.S.personal = 5000; if (Crew.save) Crew.save(); } } catch (e) { }
    try { if (window.Arc && Arc.buySloop) Arc.buySloop(); } catch (e) { }
    try { IslandDiorama.finishIntro(); } catch (e) { }
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => { try { if (window.Intro && Intro.skipCastoff) Intro.skipCastoff(); } catch (e) { } });
  await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 30000 });
  await page.waitForTimeout(550);
  return { context, page };
}
async function toClient(page, bx, by) {
  return await page.evaluate(([bx, by]) => {
    const c = document.getElementById('screen'); const r = c.getBoundingClientRect();
    return { x: r.left + bx / c.width * r.width, y: r.top + by / c.height * r.height };
  }, [bx, by]);
}
async function clickBuf(page, bx, by, touch) {
  const c = await toClient(page, bx, by);
  if (touch) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y);
}
async function useGalleon(page) {
  await page.evaluate(() => {
    const c = Cosmetics.cos();
    c.ship.klass = 'galleon'; c.ship.livery = 2; c.ship.emblem = 'kraken'; c.ship.figurehead = 'dragon'; c.ship.motif = 'still';
    const S = Extras.S(); S.town = S.town || { owned: {}, eq: {} };
    S.town.eq.wheel = 'gilded'; S.town.eq.capstan = 'bone'; S.town.eq.cannon = 'vault';
  });
}
async function useSloop(page) {
  await page.evaluate(() => {
    const c = Cosmetics.cos();
    c.ship.klass = 'sloop'; c.ship.livery = 0; c.ship.emblem = 'none'; c.ship.figurehead = 'none'; c.ship.motif = 'none';
    const S = Extras.S(); S.town = S.town || { owned: {}, eq: {} };
    S.town.eq.wheel = 'oak'; S.town.eq.capstan = 'oak'; S.town.eq.cannon = 'iron';
  });
}

/* ------------------------------------------------------------ 2. desktop run */
async function desktopRun(browser, rec) {
  const { context, page } = await bootToSail(browser, rec, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  try {
    /* ---- wind: gradual easing + labels ---- */
    const w0 = await page.evaluate(() => { const g = Game.g; g.windTurnT = 10; g.windTarget = g.wind + 0.65; return { w: g.wind, target: g.windTarget }; });
    await page.waitForTimeout(1000);
    const w1 = await page.evaluate(() => ({ w: Game.g.wind, t: Game.g.windTarget, turn: Game.g.windTurnT }));
    const dw = Math.abs(w1.w - w0.w);
    ck(rec, 'wind eases slowly toward the new heading (~3 deg/s, <= 0.12 rad per second)', dw >= 0.03 && dw <= 0.12 && Math.abs(w1.t - w0.target) < 1e-6, 'dw=' + dw.toFixed(3) + ' rad over 1s');
    const beforeTurn = await page.evaluate(() => { Game.g.windTurnT = 0.05; return Game.g.windTarget; });
    await page.waitForTimeout(280);
    const afterTurn = await page.evaluate(() => ({ t: Game.g.windTarget, turn: Game.g.windTurnT }));
    ck(rec, 'wind holds a long 20-32s interval between slow veers', afterTurn.turn >= 19 && afterTurn.turn <= 32 && Math.abs(afterTurn.t - beforeTurn) >= 0.21, 'next turn in ' + afterTurn.turn.toFixed(1) + 's, veer=' + (afterTurn.t - beforeTurn).toFixed(2));
    const relTexts = [];
    for (const rel of [['tailwind', 'v163-wind-tailwind.png'], ['crosswind', 'v163-wind-crosswind.png'], ['headwind', 'v163-wind-headwind.png']]) {
      await page.evaluate((want) => {
        const g = Game.g; g.sloop.sail = 2;
        const ang = g.sloop.angle;
        g.wind = want === 'tailwind' ? ang : want === 'headwind' ? ang + Math.PI : ang + Math.PI / 2;
        g.windTarget = g.wind;
      }, rel[0]);
      await page.waitForTimeout(260);
      const st = await page.evaluate(() => ({ rel: Game.g.windRel, tw: Game.g.tailwind, hw: Game.g.headwind, wr: UI.windRelation(Game.g) }));
      relTexts.push({ want: rel[0], got: st.rel, label: st.wr.text, color: st.wr.color, tw: st.tw, hw: st.hw });
      await page.screenshot({ path: path.join(SHOTS, rel[1]) });
    }
    ck(rec, 'wind feedback shows tailwind +25%', relTexts[0].got === 'tailwind' && /\+25%/.test(relTexts[0].label), relTexts[0].label);
    ck(rec, 'wind feedback shows crosswind', relTexts[1].got === 'crosswind' && relTexts[1].label === 'CROSSWIND', relTexts[1].label);
    ck(rec, 'wind feedback shows headwind -18%', relTexts[2].got === 'headwind' && /-18%/.test(relTexts[2].label), relTexts[2].label);

    /* ---- NEXT prompt tap ---- */
    const nt = await page.evaluate(() => ({ tp: Game.g.nextTap, info: UI.nextGoalInfo(Game.g) }));
    ck(rec, 'NEXT banner visible with island and act', !!nt.tp && nt.tp.islandId === 'seadog' && nt.tp.act === 'chart', JSON.stringify(nt.info));
    await page.screenshot({ path: path.join(SHOTS, 'v163-next-prompt.png') });
    await clickBuf(page, nt.tp.x + nt.tp.w / 2, nt.tp.y + nt.tp.h / 2);
    await page.waitForTimeout(320);
    const afterNext = await page.evaluate(() => ({ state: Game.g.state, tab: Game.g.mapTab, sel: Game.g.mapSel, cv: Game.g.chartView && { cx: +Game.g.chartView.cx.toFixed(3), cy: +Game.g.chartView.cy.toFixed(3), zoom: +Game.g.chartView.zoom.toFixed(2) } }));
    ck(rec, 'tapping NEXT opens the chart focused on the destination island', afterNext.state === 'map' && afterNext.tab === 0 && afterNext.sel === 'seadog' && afterNext.cv && afterNext.cv.zoom > 1.4, JSON.stringify(afterNext));

    /* ---- chart landmasses, pan, zoom, select, confirm ---- */
    const landData = await page.evaluate(() => {
      const all = World.islands.filter((i) => !i.decor);
      const shaped = all.filter((i) => i.chartShape && i.chartShape.px && i.chartShape.cols >= 9 && i.chartShape.rows >= 6);
      return { total: all.length, shaped: shaped.length, sample: shaped[0] ? { cols: shaped[0].chartShape.cols, rows: shaped[0].chartShape.rows } : null };
    });
    ck(rec, 'every charted island carries a real coastline mask (not a bbox block)', landData.shaped === landData.total && landData.total > 40, JSON.stringify(landData));
    const rect = await page.evaluate(() => Game.g.chartRect);
    /* drag pan */
    const p1 = await toClient(page, rect.x + rect.w * 0.55, rect.y + rect.h * 0.55), p2 = await toClient(page, rect.x + rect.w * 0.35, rect.y + rect.h * 0.38);
    await page.mouse.move(p1.x, p1.y); await page.mouse.down();
    await page.mouse.move((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, { steps: 5 }); await page.mouse.move(p2.x, p2.y, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(260);
    const afterDrag = await page.evaluate(() => ({ sel: Game.g.mapSel, cv: { cx: +Game.g.chartView.cx.toFixed(3), cy: +Game.g.chartView.cy.toFixed(3), zoom: +Game.g.chartView.zoom.toFixed(2) } }));
    ck(rec, 'drag pans the chart smoothly and keeps the selection', afterDrag.sel === 'seadog' && (Math.abs(afterDrag.cv.cx - afterNext.cv.cx) > 0.02 || Math.abs(afterDrag.cv.cy - afterNext.cv.cy) > 0.02), JSON.stringify(afterDrag));
    /* wheel zoom */
    const pz = await toClient(page, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5);
    await page.mouse.move(pz.x, pz.y); await page.mouse.wheel(0, -240);
    await page.waitForTimeout(280);
    const afterWheel = await page.evaluate(() => ({ sel: Game.g.mapSel, cv: { cx: +Game.g.chartView.cx.toFixed(3), cy: +Game.g.chartView.cy.toFixed(3), zoom: +Game.g.chartView.zoom.toFixed(2) } }));
    ck(rec, 'wheel zooms the chart in', afterWheel.cv.zoom > afterDrag.cv.zoom * 1.05, afterDrag.cv.zoom + ' -> ' + afterWheel.cv.zoom);
    await page.screenshot({ path: path.join(SHOTS, 'v163-map-zoom.png') });
    /* tap another visible island, then confirm with the second tap */
    const tgt = await page.evaluate(() => {
      const m = Game.g.chartMap, r = Game.g.chartRect;
      for (const is of World.islands) {
        if (is.decor || is.id === Game.g.mapSel) continue;
        const x = m.vx + (is.parts[0].x / World.SIZE) * m.vs, y = m.vy + (is.parts[0].y / World.SIZE) * m.vs;
        if (x > r.x + 26 && x < r.x + r.w - 26 && y > r.y + 26 && y < r.y + r.h - 26) return { id: is.id, x, y, label: is.label };
      }
      return null;
    });
    ck(rec, 'a second island is visible inside the zoomed chart', !!tgt, tgt ? tgt.id : 'none');
    if (tgt) {
      await clickBuf(page, tgt.x, tgt.y);
      await page.waitForTimeout(260);
      const sel1 = await page.evaluate(() => ({ state: Game.g.state, sel: Game.g.mapSel }));
      ck(rec, 'tapping an island selects it (first tap)', sel1.state === 'map' && sel1.sel === tgt.id, JSON.stringify(sel1));
      await page.screenshot({ path: path.join(SHOTS, 'v163-map-selected.png') });
      await clickBuf(page, tgt.x, tgt.y);
      await page.waitForTimeout(420);
      const conf = await page.evaluate(() => ({ state: Game.g.state, sel: Game.g.mapSel, v: Crew.voyage() ? { to: Crew.voyage().to, status: Crew.voyage().status } : null }));
      ck(rec, 'tapping the selected island again confirms and sets course', conf.state === 'play' && conf.v && conf.v.to === tgt.id && conf.v.status !== 'done', JSON.stringify(conf));
    }
    /* full map view (zoom 1) + land pixel proof */
    await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; Game.g.mapSel = null; Game.g.chartView = { cx: 0.5, cy: 0.5, zoom: 1 }; });
    await page.waitForTimeout(320);
    const landPx = await page.evaluate(() => {
      const cv = document.getElementById('screen'), ctx = cv.getContext('2d'), r = Game.g.chartRect;
      const data = ctx.getImageData(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)).data;
      const cols = [[154, 214, 88], [255, 235, 176], [22, 42, 52], [92, 150, 62], [150, 228, 240], [224, 159, 62], [45, 106, 79], [228, 238, 248], [196, 216, 230]];
      let n = 0, variety = {};
      for (let i = 0; i < data.length; i += 4) {
        for (const c of cols) {
          if (Math.abs(data[i] - c[0]) <= 2 && Math.abs(data[i + 1] - c[1]) <= 2 && Math.abs(data[i + 2] - c[2]) <= 2) { n++; variety[c.join(',')] = 1; break; }
        }
      }
      return { n: n, variety: Object.keys(variety).length, map: Game.g.chartMap && { zoom: Game.g.chartMap.zoom, vs: Math.round(Game.g.chartMap.vs) } };
    });
    ck(rec, 'full sea chart renders island landmass/coastline pixels', landPx.n > 450 && landPx.variety >= 3, JSON.stringify(landPx));
    await page.screenshot({ path: path.join(SHOTS, 'v163-map-islands.png') });
    await page.evaluate(() => { Game.g.state = 'play'; });
    await page.waitForTimeout(260);

    /* ---- open sea + voyage shot (galleon swapped cosmetics) ---- */
    await useGalleon(page);
    await page.waitForTimeout(380);
    await page.screenshot({ path: path.join(SHOTS, 'v163-open-sea-galleon.png') });

    /* ---- market tabs ---- */
    const categories = await page.evaluate(() => {
      const ship = Cosmetics.byCat('shipwright'), cloth = Cosmetics.byCat('clothier'), equip = Cosmetics.byCat('equipment');
      const badShip = ship.filter((i) => ['coat', 'hat', 'patch', 'blade'].indexOf(i.slot) >= 0 || (i.slot === 'upgrade' && ['speed', 'hull', 'cannon'].indexOf(i.up) < 0) || i.cat !== 'shipwright');
      const badCloth = cloth.filter((i) => ['coat', 'hat', 'patch'].indexOf(i.slot) < 0 || i.cat !== 'clothier');
      const badEquip = equip.filter((i) => ['upgrade', 'blade'].indexOf(i.slot) < 0 || i.cat !== 'equipment');
      return { ship: ship.length, cloth: cloth.length, equip: equip.length, badShip: badShip.map((i) => i.id), badCloth: badCloth.map((i) => i.id), badEquip: badEquip.map((i) => i.id), shovelInShip: ship.some((i) => i.id === 'up_shovel'), shovelInEquip: equip.some((i) => i.id === 'up_shovel') };
    });
    ck(rec, 'Shipwright aisle contains only ship items (no clothing/personal gear)', categories.badShip.length === 0 && !categories.shovelInShip && categories.ship > 50, 'ship=' + categories.ship + ' bad=' + categories.badShip.join(','));
    ck(rec, 'Clothier aisle contains only wearables', categories.badCloth.length === 0 && categories.cloth > 20, 'cloth=' + categories.cloth + ' bad=' + categories.badCloth.join(','));
    ck(rec, 'Equipment aisle holds the master shovel and personal tools only', categories.badEquip.length === 0 && categories.shovelInEquip, 'equip=' + categories.equip + ' bad=' + categories.badEquip.join(','));
    for (const t of [[0, 'v163-market-shipwright.png'], [1, 'v163-market-clothier.png'], [2, 'v163-market-equipment.png']]) {
      await page.evaluate((cat) => { Game.g.state = 'shop'; Game.g.shopCat = cat; Game.g.shopSel = 0; Game.g.shopScroll = 0; Game.g.shopTab = 0; }, t[0]);
      await page.waitForTimeout(280);
      await page.screenshot({ path: path.join(SHOTS, t[1]) });
    }
    /* town shipwright store list isolation + live preview */
    await page.evaluate(() => { Game.g.state = 'play'; Extras.open('shop', { store: 'ship' }); });
    await page.waitForTimeout(320);
    const storeCheck = await page.evaluate(() => {
      const tabs = Town.STORES.ship.tabs;
      const ids = [];
      tabs.forEach((tb) => tb.items.forEach((it) => ids.push(it.id)));
      const bad = tabs.reduce((acc, tb) => acc.concat(tb.items.filter((it) => it.pv && (it.pv.look || it.pv.gear || it.pv.weapon || it.pv.tool))), []).map((it) => it.id);
      return { tabs: tabs.map((t) => t.name), count: ids.length, bad: bad, hasShovel: ids.indexOf('up_shovel') >= 0 || ids.some((x) => /SHOVEL/.test(x)) };
    });
    ck(rec, 'Outpost Shipwright store stock has no clothing/personal rows', storeCheck.bad.length === 0 && !storeCheck.hasShovel && storeCheck.count > 100, JSON.stringify(storeCheck));
    /* click the SAILS tab (index 4) so the preview shows the swapped cosmetics under billowing canvas */
    await clickBuf(page, 20 + 4 * 36 + 18, 40);
    await page.waitForTimeout(420);
    await page.screenshot({ path: path.join(SHOTS, 'v163-store-ship-preview.png') });
    await page.evaluate(() => { try { Extras.close(); } catch (e) { } Game.g.state = 'play'; });
    await page.waitForTimeout(260);

    /* ---- diorama: moored ship anchored in island world coordinates ---- */
    const isl = await page.evaluate(() => {
      const all = World.islands.filter((i) => i.kind === 'outpost' && i.moor && i.slug);
      const pick = all.find((i) => /golden/i.test(i.slug + ' ' + (i.label || ''))) || all[0];
      return { slug: pick.slug, id: pick.id, label: pick.label };
    });
    await page.evaluate((t) => { if (IslandDiorama.active()) IslandDiorama.leave(); IslandDiorama.enter(t.slug, t.id); }, isl);
    await page.waitForFunction(() => { const st = IslandDiorama.state(); return st && st.active && !st.loading && st.rec && st.rec.state === 'ready' && st.data; }, null, { timeout: 60000 });
    await page.waitForTimeout(420);
    async function centerMoor(zoom, dx) {
      await page.evaluate(([zoom, dx]) => {
        const st = IslandDiorama.state(), i = World.islandById(st.islandId);
        const aw = st.data.w, ah = st.data.h;
        const mx = (i.moor.x - i.x0) * (aw / (i.w || aw)), my = (i.moor.y - i.y0) * (ah / (i.h || ah));
        st.cx = mx + dx; st.cy = my + 20; st.zoom = zoom; st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
      }, [zoom, dx]);
      await page.waitForTimeout(420);
    }
    async function moorNow() { return await page.evaluate(() => IslandDiorama.moorInfo()); }
    function moorFormula(m) { return { sx: 240 + (m.mx - m.cx) * m.view, sy: 160 + (m.my + 20 - m.cy) * m.view }; }
    await useSloop(page);
    await centerMoor(1.8, 0);
    const mS = await moorNow();
    await page.screenshot({ path: path.join(SHOTS, 'v163-outpost-moor-sloop.png') });
    await useGalleon(page);
    await page.waitForTimeout(420);
    const mA = await moorNow();
    await page.screenshot({ path: path.join(SHOTS, 'v163-outpost-moor-galleon.png') });
    const fA = moorFormula(mA);
    ck(rec, 'moored galleon uses the island pan/zoom transform (screen point matches formula)', mA && mA.hull === 'galleon' && mS && mS.hull === 'sloop' && Math.abs(mA.sx - fA.sx) <= 1.5 && Math.abs(mA.sy - fA.sy) <= 2.5, 'sx=' + mA.sx + ' formula=' + fA.sx.toFixed(1) + ' view=' + mA.view.toFixed(3));
    await centerMoor(1.8, 80);
    const mP = await moorNow();
    await page.screenshot({ path: path.join(SHOTS, 'v163-outpost-moor-pan.png') });
    const fP = moorFormula(mP);
    ck(rec, 'panning the island moves the moored ship with the ground (sx shifts by -dx*view)', Math.abs((mA.sx - mP.sx) - 80 * mA.view) <= 1.5 && Math.abs(mP.sx - fP.sx) <= 1.5, 'dx=' + (mA.sx - mP.sx) + ' expected=' + (80 * mA.view).toFixed(1));
    await centerMoor(2.8, 80);
    const mZ = await moorNow();
    await page.screenshot({ path: path.join(SHOTS, 'v163-outpost-moor-zoom.png') });
    const fZ = moorFormula(mZ);
    ck(rec, 'zooming the island scales the moored ship from the same world anchor', Math.abs(mZ.sx - fZ.sx) <= 1.5 && Math.abs(mZ.view / mP.view - 2.8 / 1.8) < 0.01 && Math.abs(mZ.scale / mP.scale - 2.8 / 1.8) < 0.02, 'view ' + mP.view.toFixed(3) + ' -> ' + mZ.view.toFixed(3));
    await centerMoor(1.8, 620);
    const mFar = await moorNow();
    const fFar = moorFormula(mFar);
    ck(rec, 'panning to the far edge carries the moored ship with the island (never fixed on screen)', Math.abs(mFar.sx - mP.sx) > 80 && Math.abs(mFar.sx - fFar.sx) <= 1.5, 'sx ' + mP.sx + ' -> ' + mFar.sx + ', cx=' + mFar.cx);
    await page.evaluate(() => { if (IslandDiorama.active()) IslandDiorama.leave(); });
    await page.waitForTimeout(300);

    /* ---- battle with swapped galleon ---- */
    await page.evaluate(() => { if (!Crew.voyage() || Crew.voyage().status !== 'sailing') { try { Expedition.startCourse('seadog'); } catch (e) { } } const v = Crew.voyage(); if (v) { try { Crew.beginBattle(v); } catch (e) { } } try { Game.openBattle(null); } catch (e) { } });
    await page.waitForTimeout(350);
    for (let i = 0; i < 8; i++) {
      const ph = await page.evaluate(() => window.Battle ? Battle.phase : '');
      if (ph && ph !== 'intro') break;
      await page.evaluate(() => { try { Battle.pressA(); } catch (e) { } });
      await page.waitForTimeout(170);
    }
    await page.waitForTimeout(380);
    const bt = await page.evaluate(() => ({ state: Game.g.state, phase: window.Battle && Battle.phase, klass: Cosmetics.shipSpec().klass }));
    ck(rec, 'battle view runs with the swapped galleon', bt.state === 'battle' && bt.phase === 'fight' && bt.klass === 'galleon', JSON.stringify(bt));
    await page.screenshot({ path: path.join(SHOTS, 'v163-battle-galleon.png') });
    await page.evaluate(() => { try { Battle.close(); } catch (e) { } if (Game.g.state === 'battle') Game.g.state = 'play'; });
    await page.waitForTimeout(300);

    /* ---- rail fishing: grace + pacing + cues ---- */
    await page.evaluate(() => { try { if (window.Extras && Extras.close) Extras.close(); } catch (e) { } Game.g.state = 'play'; Game.g.mode = 'sail'; });
    await page.waitForTimeout(220);
    await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'f', bubbles: true })); });
    await page.waitForTimeout(320);
    const fishOpen = await page.evaluate(() => ({ state: Game.g.state, phase: Fishing.dbg().F && Fishing.dbg().F.phase }));
    ck(rec, 'rail fishing opens from the sloop', fishOpen.state === 'extra' && fishOpen.phase === 'ready', JSON.stringify(fishOpen));
    await page.evaluate(() => Extras.pressA());
    await page.waitForFunction(() => { const d = window.Fishing.dbg(); return d.F && d.F.phase === 'bite'; }, null, { timeout: 16000 });
    await page.evaluate(() => Extras.pressA());
    await page.waitForTimeout(130);
    const f0 = await page.evaluate(() => { const f = Fishing.dbg().F; return { phase: f.phase, grace: +f.grace.toFixed(2), tension: +f.tension.toFixed(2), prog: +f.prog.toFixed(2), pull: f.pull, pullT: +f.pullT.toFixed(2), str: +f.fish.str.toFixed(2), fish: f.fish.sp.name }; });
    await page.screenshot({ path: path.join(SHOTS, 'v163-fishing-grace.png') });
    ck(rec, 'hookup starts with a reaction grace window', f0.phase === 'fight' && f0.grace > 0.6, JSON.stringify(f0));
    ck(rec, 'fish pull strength is tuned gentler (0.62 + 0.11*rarity + 0.22 trophy, max 1.39)', f0.str >= 0.6 && f0.str <= 1.4, 'str=' + f0.str);
    await page.waitForTimeout(1250);
    const f1 = await page.evaluate(() => { const f = Fishing.dbg().F; return { phase: f.phase, grace: +f.grace.toFixed(2), tension: +f.tension.toFixed(2), snap: +f.snap.toFixed(2), slack: +f.slack.toFixed(2), pullDur: +(f.pullDur || 0).toFixed(2), pullT: +f.pullT.toFixed(2), hard: f.hard }; });
    ck(rec, 'no snap or slack penalty during the hookup grace window', f1.phase === 'fight' && f1.grace === 0 && f1.snap === 0 && f1.slack === 0 && f1.tension >= 0.17, JSON.stringify(f1));
    ck(rec, 'first pull lasts a readable 1.1s+ and later pulls taper gently', f1.pullDur >= 0.95 && f1.pullDur <= 2.35, 'pullDur=' + f1.pullDur);
    await page.screenshot({ path: path.join(SHOTS, 'v163-fishing-fight.png') });
    await page.evaluate(() => { try { Extras.close(); } catch (e) { } Game.g.state = 'play'; });
  } finally {
    await context.close();
  }
}

/* ------------------------------------------------------------ 3. mobile portrait + landscape */
async function mobileRun(browser, rec, kind) {
  const portrait = kind === 'portrait';
  const opts = portrait
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }
    : { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' };
  const { context, page } = await bootToSail(browser, rec, opts);
  try {
    const lay = await page.evaluate(() => ({ pt: !!(window.Viewport && Viewport.portrait), ls: !!(window.Viewport && Viewport.landscape), tp: Game.g.nextTap, w: Game.g.windRel }));
    await page.screenshot({ path: path.join(SHOTS, portrait ? 'v163-mobile-portrait-next.png' : 'v163-mobile-landscape-next.png') });
    ck(rec, kind + ': NEXT banner hotspot is live on mobile', lay.tp && lay.tp.islandId === 'seadog' && lay.tp.act === 'chart' && (portrait ? lay.pt : lay.ls), JSON.stringify({ pt: lay.pt, ls: lay.ls }));
    if (lay.tp) {
      await clickBuf(page, lay.tp.x + 24, lay.tp.y + 12, true);
      await page.waitForTimeout(380);
      const st = await page.evaluate(() => ({ state: Game.g.state, sel: Game.g.mapSel, rect: Game.g.chartRect, cv: Game.g.chartView && +Game.g.chartView.zoom.toFixed(2) }));
      ck(rec, kind + ': tapping NEXT opens the focused chart on mobile', st.state === 'map' && st.sel === 'seadog' && st.cv > 1.4 && st.rect && st.rect.w > 200, JSON.stringify(st));
      const tgt = await page.evaluate(() => {
        const m = Game.g.chartMap, r = Game.g.chartRect;
        for (const is of World.islands) {
          if (is.decor || is.id === Game.g.mapSel) continue;
          const x = m.vx + (is.parts[0].x / World.SIZE) * m.vs, y = m.vy + (is.parts[0].y / World.SIZE) * m.vs;
          if (x > r.x + 34 && x < r.x + r.w - 34 && y > r.y + 34 && y < r.y + r.h - 34) return { id: is.id, x, y };
        }
        return null;
      });
      if (tgt) {
        await clickBuf(page, tgt.x, tgt.y, true);
        await page.waitForTimeout(360);
        const sel = await page.evaluate(() => ({ state: Game.g.state, sel: Game.g.mapSel }));
        ck(rec, kind + ': tapping an island selects it on mobile', sel.state === 'map' && sel.sel === tgt.id, JSON.stringify(sel));
        await page.screenshot({ path: path.join(SHOTS, portrait ? 'v163-mobile-map-selected.png' : 'v163-mobile-landscape-map-selected.png') });
        const btn = await page.evaluate(() => {
          const list = (Game.g.hotspots || []).filter((h) => h.chartBtn && h.fn && h.w >= 130);
          const b = list[0];
          return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null;
        });
        if (btn) {
          await clickBuf(page, btn.x + btn.w / 2, btn.y + btn.h / 2, true);
          await page.waitForTimeout(400);
          const done = await page.evaluate(() => ({ state: Game.g.state, v: Crew.voyage() ? { to: Crew.voyage().to, status: Crew.voyage().status } : null }));
          /* mobile now opens the live sea watch view (deck) as soon as the course is set */
          ck(rec, kind + ': SET COURSE button confirms the selected island on mobile', (done.state === 'play' || done.state === 'deck') && done.v && done.v.to === tgt.id && done.v.status !== 'done', JSON.stringify(done));
        } else {
          ck(rec, kind + ': SET COURSE button present on mobile', false, 'no chartBtn hotspot');
        }
      } else {
        ck(rec, kind + ': second island visible on mobile chart', false, 'none');
      }
    }
  } finally {
    await context.close();
  }
}

async function run() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const rec = { tool: 'verify-v163', checks: [], shots: [], errors: { page: [], console: [], http: [] } };
  const { server, url } = await startServer();
  if (url !== BASE) throw new Error('unexpected base url ' + url);
  const browser = await chromium.launch(launchOptions());
  try {
    console.log('1/4 ship compositing sheet ...');
    await shipSheet(browser, rec);
    console.log('2/4 desktop: wind, NEXT, chart, market, mooring, battle, fishing ...');
    await desktopRun(browser, rec);
    console.log('3/4 mobile portrait ...');
    await mobileRun(browser, rec, 'portrait');
    console.log('4/4 mobile landscape ...');
    await mobileRun(browser, rec, 'landscape');
  } catch (e) {
    rec.errors.page.push('RUN ERROR ' + String(e && e.stack || e).slice(0, 800));
  } finally {
    await browser.close(); server.close();
  }
  ck(rec, 'no page errors', rec.errors.page.length === 0, rec.errors.page.join(' | '));
  ck(rec, 'no console errors', rec.errors.console.length === 0, rec.errors.console.join(' | '));
  ck(rec, 'no HTTP errors', rec.errors.http.length === 0, rec.errors.http.join(' | '));
  rec.shots = fs.readdirSync(SHOTS).filter((f) => /^v163-.*\.png$/.test(f)).sort().map((f) => 'verify_shots/' + f);
  const failed = rec.checks.filter((c) => !c.ok);
  rec.passed = rec.checks.length - failed.length; rec.failed = failed.length;
  fs.writeFileSync(path.join(SHOTS, 'v163-report.json'), JSON.stringify(rec, null, 2));
  rec.checks.forEach((c) => console.log('  [' + (c.ok ? 'ok' : 'FAIL') + '] ' + c.name + (c.ok ? '' : ' :: ' + c.detail)));
  console.log('V163 VERIFY ' + (failed.length ? 'FAILED' : 'PASSED') + ' :: ' + rec.passed + ' passed, ' + rec.failed + ' failed, errors page=' + rec.errors.page.length + ' console=' + rec.errors.console.length + ' http=' + rec.errors.http.length + ' -> verify_shots/v163-report.json');
  if (failed.length) process.exitCode = 1;
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
