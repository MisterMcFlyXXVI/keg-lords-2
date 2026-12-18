/* Keg Lords v168 verification: ship equipment placement.
   The 3-layer ship renderer now seats its 28x28 station pieces on the deck:
   - one deck gun per gun station painted on the hull (two per sloop/brigantine/galleon, not one floating cannon)
   - capstan on the main deck (brigantine: forecastle, where the deck is clear)
   - helm wheel on the aft quarterdeck behind the stairs
   Run: KL_CHROME=... node tools/verify-v168.mjs */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const PORT = 3018, BASE = 'http://127.0.0.1:' + PORT + '/';
const CLASSES = ['sloop', 'brigantine', 'galleon'];
const ALL_HULLS = ['sloop', 'brigantine', 'galleon', 'skeleton-sloop', 'skeleton-galleon', 'ghost'];
const SETS = ['bone-crusher', 'ruffian-sea-dog', 'sunken-sorrow'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.JPG': 'image/jpeg', '.svg': 'image/svg+xml'
};
fs.mkdirSync(SHOTS, { recursive: true });
const rec = { checks: [], shots: [], errors: { page: [], console: [], http: [] }, layout: null, draws: null };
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

async function main() {
  /* 1. static: cache bump + gate label */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const gate = fs.readFileSync(path.join(ROOT, 'tools', 'gate.mjs'), 'utf8');
  const cacheVer = +((/var CACHE = 'keg-lords-v(\d+)'/.exec(sw) || [0, 0])[1]);
  const gateVer = +((/gate: 'keg-lords-v(\d+)'/.exec(gate) || [0, 0])[1]);
  check('sw.js cache is v201 or newer', cacheVer >= 201, 'cache=v' + cacheVer);
  check('gate.mjs report label matches the current cache version', gateVer > 0 && gateVer === cacheVer, 'gate=v' + gateVer + ' cache=v' + cacheVer);

  const { server } = await startServer();
  const browser = await chromium.launch(launchOptions());
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage(); wire(page);
  try {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.ShipRaster && window.Art && window.Cosmetics && window.Costume, null, { timeout: 30000 });
    await page.waitForTimeout(400);

    /* 2. layout audit: every hull seats 2 deck guns, capstan amidships/forecastle, wheel aft on the quarterdeck */
    const layout = await page.evaluate(({ classes, allHulls }) => {
      const out = {};
      for (const k of allHulls) {
        const l = ShipRaster.LAYOUT[k];
        out[k] = l ? {
          bounds: l.bounds, scale: l.scale, wheel: l.wheel, capstan: l.capstan,
          cannon: l.cannon, cannons: l.cannons || null
        } : null;
      }
      const newKeys = ShipRaster.NEW_SET_KEYS.slice();
      const sets = {};
      for (const cls of classes) {
        const sp = { livery: 0, klass: cls, hullSet: 'bone-crusher', sailSet: 'bone-crusher', figSet: 'bone-crusher', wheelSet: 'bone-crusher', capSet: 'bone-crusher', cannonSet: 'bone-crusher' };
        sets[cls] = ShipRaster.setsForSpec(sp);
      }
      return { out, newKeys, sets };
    }, { classes: CLASSES, allHulls: ALL_HULLS });
    rec.layout = layout;
    const layoutOk = ALL_HULLS.every((k) => {
      const l = layout.out[k]; if (!l) return false;
      if (!Array.isArray(l.cannons) || l.cannons.length < 2) return false;
      if (l.cannon[0] !== l.cannons[0][0] || l.cannon[1] !== l.cannons[0][1]) return false;
      const gear = l.scale && l.scale.gear, gun = l.scale && l.scale.cannon;
      if (!(gear >= 0.55 && gear <= 0.75) || !(gun >= 0.55 && gun <= 0.7)) return false;
      const [x0, , x1] = l.bounds;
      const inDeck = (a) => a[0] > x0 && a[0] < x1 && a[1] >= 95 && a[1] <= 126;
      if (!l.cannons.every(inDeck) || !inDeck(l.wheel) || !inDeck(l.capstan)) return false;
      /* marine order: helm wheel is the aft-most fitting; deck guns sit forward of it */
      if (!(l.wheel[0] > l.cannons[0][0] && l.wheel[0] > l.cannons[l.cannons.length - 1][0])) return false;
      /* two deck guns are spaced along the deck, not stacked on one point */
      const dx = Math.abs(l.cannons[1][0] - l.cannons[0][0]), dy = Math.abs(l.cannons[1][1] - l.cannons[0][1]);
      if (dx + dy < 6) return false;
      /* wheel + capstan must be at deck height, not floating above the yards (old anchors sat 12-16px high) */
      if (l.wheel[1] < 96 || l.capstan[1] < 108) return false;
      return true;
    });
    check('all 6 hull layouts seat 2 deck guns + capstan + aft helm wheel inside the deck band', layoutOk, JSON.stringify(CLASSES.map((k) => ({ k, w: layout.out[k].wheel, c: layout.out[k].capstan, guns: layout.out[k].cannons }))));
    const scaleOk = ALL_HULLS.every((k) => layout.out[k].scale.gear === 0.68 && layout.out[k].scale.cannon === 0.62);
    check('station pieces draw at deck scale (gear 0.68, deck guns 0.62)', scaleOk, JSON.stringify(layout.out.sloop.scale));
    const setsOk = CLASSES.every((k) => layout.sets[k].cannon === 'bone-crusher' && layout.sets[k].wheel === 'bone-crusher' && layout.sets[k].capstan === 'bone-crusher');
    check('setsForSpec resolves the equipped themed set for cannon, capstan and wheel', setsOk, JSON.stringify(layout.sets));

    /* 3. live draw instrumentation: count every station stamp + its seated position in the 192x144 master cell */
    const draws = await page.evaluate(async ({ sets }) => {
      const names = [];
      for (const set of sets) {
        for (const k of ['sloop', 'brigantine', 'galleon']) names.push('hull-' + set + '-' + k);
        ['wheel', 'capstan', 'cannon', 'figurehead', 'sail'].forEach((p) => { if (p === 'sail') { names.push('sail-' + set + '-furled'); for (let f = 0; f < 3; f++) names.push('sail-' + set + '-billow-' + f); } else names.push(p + '-' + set); });
      }
      names.forEach((n) => ShipRaster.img(n));
      await new Promise((res) => { const tick = () => { if (names.every((n) => ShipRaster.img(n))) res(); else setTimeout(tick, 70); }; tick(); });
      const cv = document.createElement('canvas'); cv.width = 192 * 3; cv.height = 144 * 3;
      const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      const log = [];
      let capturing = false;
      CanvasRenderingContext2D.prototype.drawImage = function (im) {
        if (capturing && im && typeof im.src === 'string') {
          const m = /assets\/ships\/(cannon|capstan|wheel)-([a-z0-9-]+)\.png/.exec(im.src);
          if (m) {
            const a = arguments.length >= 9 ? [arguments[5], arguments[6], arguments[7], arguments[8]] : [arguments[1], arguments[2], arguments[3], arguments[4]];
            log.push({ part: m[1], set: m[2], dx: a[0], dy: a[1], dw: a[2], dh: a[3] });
          }
        }
        return orig.apply(this, arguments);
      };
      const out = {};
      try {
        for (const set of sets) {
          out[set] = {};
          for (const klass of ['sloop', 'brigantine', 'galleon']) {
            const spec = { livery: 0, klass, hullSet: set, sailSet: set, figSet: set, wheelSet: set, capSet: set, cannonSet: set, emblem: 'none', figurehead: 'none', motif: 'none', wheel: 'oak', capstan: 'oak', cannon: 'iron' };
            ctx.save(); ctx.setTransform(3, 0, 0, 3, 0, 0); ctx.clearRect(0, 0, 192, 144);
            log.length = 0; capturing = true;
            ShipRaster.draw(ctx, spec, 96, 130, 1, { mode: 'moored', flip: false });
            capturing = false; ctx.restore();
            /* translate canvas-pivot coordinates back into the 0..192 / 0..144 master cell */
            out[set][klass] = log.map((e) => ({ part: e.part, set: e.set, x: e.dx + 96, y: e.dy + 130, w: e.dw, h: e.dh, cx: e.dx + 96 + e.dw / 2, bottom: e.dy + 130 + e.dh }));
          }
        }
      } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
      return out;
    }, { sets: SETS });
    rec.draws = draws;
    const gunCountOk = SETS.every((s) => CLASSES.every((k) => draws[s][k].filter((e) => e.part === 'cannon').length === 2));
    check('cannon layer draws twice per ship, once per hull gun station (sloop/brigantine/galleon)', gunCountOk, JSON.stringify(CLASSES.map((k) => draws['bone-crusher'][k].filter((e) => e.part === 'cannon').map((e) => [e.cx, e.bottom]))));
    const fittingsOk = SETS.every((s) => CLASSES.every((k) => draws[s][k].filter((e) => e.part === 'capstan').length === 1 && draws[s][k].filter((e) => e.part === 'wheel').length === 1));
    check('exactly one capstan and one helm wheel stamp per ship', fittingsOk, '');
    const anchoredOk = SETS.every((s) => CLASSES.every((k) => {
      const L = layout.out[k];
      const guns = draws[s][k].filter((e) => e.part === 'cannon');
      const R = Math.round, g = L.scale.gear, gc = L.scale.cannon;
      const seat = (a, sc) => ({ cx: R(a[0] - 14 * sc - 96) + 96 + R(28 * sc) / 2, bottom: R(a[1] - 25 * sc - 130) + 130 + R(28 * sc) });
      return guns.every((e, i) => { const w = seat(L.cannons[i], gc); return e.cx === w.cx && e.bottom === w.bottom; })
        && draws[s][k].filter((e) => e.part === 'capstan').every((e) => { const w = seat(L.capstan, g); return e.cx === w.cx && e.bottom === w.bottom; })
        && draws[s][k].filter((e) => e.part === 'wheel').every((e) => { const w = seat(L.wheel, g); return e.cx === w.cx && e.bottom === w.bottom; })
        && draws[s][k].every((e) => e.set === s);
    }));
    check('deck guns land on both layout anchors and every fitting uses the equipped set art', anchoredOk, '');
    const lowOk = CLASSES.every((k) => {
      const d = draws['bone-crusher'][k];
      return d.filter((e) => e.part === 'cannon').every((e) => e.y >= 90 && e.bottom <= 124)
        && d.filter((e) => e.part === 'capstan').every((e) => e.y >= 90 && e.bottom <= 124)
        && d.filter((e) => e.part === 'wheel').every((e) => e.y >= 78 && e.bottom <= 106);
    });
    check('no fitting floats above the deck band (old cannon top sat at y=78, 20px above the foredeck)', lowOk, '');
    const distinctOk = CLASSES.every((k) => {
      const g = draws['bone-crusher'][k].filter((e) => e.part === 'cannon');
      const dx = Math.abs(g[0].cx - g[1].cx), dy = Math.abs(g[0].bottom - g[1].bottom);
      return dx + dy >= 6 && (dx > 4 || dy > 4);
    });
    check('the two deck guns sit at distinct fore and midship stations', distinctOk, JSON.stringify(draws['bone-crusher'].sloop.filter((e) => e.part === 'cannon')));

    /* 4. render proof sheet: 3 classes x (moored, sail + helmsman) in ruffian / bone / sunken liveries */
    const sheet = await page.evaluate(async (sets) => {
      const W = 1500, H = 1000, cols = 3, rows = 3, cw = 500, ch = 333;
      const cv = document.createElement('canvas'); cv.id = 'v168-sheet'; cv.width = W; cv.height = H;
      cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;display:block;background:#0a1823';
      document.body.appendChild(cv);
      const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0a1823'; ctx.fillRect(0, 0, W, H);
      const classes = ['sloop', 'brigantine', 'galleon'];
      const crew = { coat: '#a4161a', hat: '#1b263b', trim: '#f9c74f', skin: '#e0ac69' };
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const set = sets[r], klass = classes[c], x = c * cw, y = r * ch;
        ctx.fillStyle = '#123c54'; ctx.fillRect(x, y, cw, ch);
        ctx.fillStyle = '#1d6784'; ctx.fillRect(x, y + ch * 0.62, cw, ch * 0.38);
        ctx.fillStyle = '#0c1c28'; ctx.fillRect(x, y + ch * 0.62, cw, 1);
        const spec = { livery: 0, klass, hullSet: set, sailSet: set, figSet: set, wheelSet: set, capSet: set, cannonSet: set, crest: set, emblem: 'none', figurehead: 'none', motif: 'none', wheel: 'oak', capstan: 'oak', cannon: 'iron' };
        ctx.save(); ctx.translate(x + cw / 2, y + ch - 42); ctx.scale(2, 2); ctx.imageSmoothingEnabled = false;
        ShipRaster.water(ctx, spec, 0, 0, 1, { flip: false, wake: 1 });
        ShipRaster.draw(ctx, spec, 0, 0, 1, { mode: c === 1 ? 'moored' : 'sail', frame: 1, flip: false, crew: c === 2 ? crew : null });
        ctx.restore();
        ctx.fillStyle = '#d4a84f'; ctx.font = 'bold 15px monospace';
        ctx.fillText(set.toUpperCase() + ' - ' + klass.toUpperCase() + (c === 1 ? ' MOORED' : c === 2 ? ' SAIL + HELM' : ' SAIL'), x + 10, y + 22);
      }
      return { w: W, h: H };
    }, SETS);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SHOTS, 'v168-gear-sheet.png') });
    rec.shots.push('v168-gear-sheet.png');
    check('rendered equipment proof sheet (3 hull classes x 3 themed sets)', sheet.w === 1500 && sheet.h === 1000, JSON.stringify(sheet));

    /* 5. flipped draw stays inside the hull cell (ctx mirror about the waterline pivot) */
    const flipInfo = await page.evaluate(() => {
      const cv = document.createElement('canvas'); cv.width = 192 * 3; cv.height = 144 * 3;
      const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
      const spec = { livery: 0, klass: 'sloop', hullSet: 'bone-crusher', sailSet: 'bone-crusher', figSet: 'bone-crusher', wheelSet: 'bone-crusher', capSet: 'bone-crusher', cannonSet: 'bone-crusher' };
      const orig = CanvasRenderingContext2D.prototype.drawImage; const log = [];
      CanvasRenderingContext2D.prototype.drawImage = function (im) {
        if (im && typeof im.src === 'string' && /assets\/ships\/(cannon|capstan|wheel)-/.test(im.src)) log.push({ dx: arguments[1], dy: arguments[2] });
        return orig.apply(this, arguments);
      };
      try { ShipRaster.draw(ctx, spec, 96, 130, 1, { mode: 'sail', frame: 1, flip: true }); }
      finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
      const st = ['wheel', 'capstan', 'cannon'];
      return { n: log.length, stations: st.map((k, i) => { const a = ShipRaster.station('sloop', k, false), b = ShipRaster.station('sloop', k, true); return { k, ax: a.x, bx: b.x, sum: a.x + b.x, ay: a.y, by: b.y }; }) };
    });
    check('flipped draw mirrors every station about the 192px cell centre', flipInfo.n === 4 && flipInfo.stations.every((s) => s.sum === 192 && s.ay === s.by), JSON.stringify(flipInfo));

    const errs = rec.errors.page.length + rec.errors.console.length + rec.errors.http.length;
    check('zero page, console and HTTP errors during the gear run', errs === 0, JSON.stringify(rec.errors));
  } finally {
    await context.close(); await browser.close(); server.close();
  }
  const failed = rec.checks.filter((c) => !c.ok);
  rec.ok = failed.length === 0;
  fs.writeFileSync(path.join(SHOTS, 'v168-report.json'), JSON.stringify(rec, null, 2));
  console.log('\n==== v168 ' + (rec.ok ? 'PASS' : 'FAIL') + ' (' + (rec.checks.length - failed.length) + '/' + rec.checks.length + ' checks) ====');
  if (!rec.ok) process.exit(1);
}
main().catch((e) => { console.error(e); try { fs.writeFileSync(path.join(SHOTS, 'v168-report.json'), JSON.stringify({ ok: false, error: String(e && e.stack || e), rec }, null, 2)); } catch (x) { } process.exit(1); });
