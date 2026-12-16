/* Keg Lords v176 verification: Pass 1 holdout graphics revamp screenshots.
   Renders the K-11 tavern room, Sea Dog Arena, Legend Spectral Run, galley + 4-stage cooking,
   fishing (wait + bite) and the crow's nest kegs into verify_shots/.
   Run: KL_CHROME=/tmp/pwb/chromium-1148/chrome-linux/chrome node tools/verify-v176.mjs */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.JPG': 'image/jpeg', '.svg': 'image/svg+xml'
};
fs.mkdirSync(SHOTS, { recursive: true });
const rec = { shots: [], errors: { page: [], console: [], http: [] }, checks: [] };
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
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/' })); });
}
function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, '/tmp/pwb/chromium-1148/chrome-linux/chrome'].filter(Boolean).find((p) => fs.existsSync(p));
  if (exe) opts.executablePath = exe;
  const lib = '/tmp/sysroot/usr/lib/x86_64-linux-gnu';
  if (exe && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib });
  return opts;
}
function wire(page) {
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
}

async function shot(page, name) {
  await page.locator('#screen').screenshot({ path: path.join(SHOTS, name) });
  rec.shots.push(name);
  console.log('shot ' + name);
}

async function main() {
  const { server, url } = await startServer();
  const browser = await chromium.launch(launchOptions());
  try {
    const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const page = await context.newPage(); wire(page);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.Game && Game.g && Game.state === 'title', null, { timeout: 30000 });
    await page.waitForTimeout(400);

    /* 1. K-11 tavern room */
    await page.evaluate(() => Restoration.openRoom());
    await page.waitForTimeout(500);
    check('tavern room state', await page.evaluate(() => Game.state === 'tavernroom'));
    await shot(page, 'v176-tavern-room.png');

    /* 2. Sea Dog Arena hub + fight */
    await page.evaluate(() => { Game.g.state = 'play'; Extras.open('seadog_arena'); });
    await page.waitForTimeout(400);
    await shot(page, 'v176-arena-hub.png');
    await page.evaluate(() => Extras.pressA());
    await page.waitForTimeout(1100);
    await page.evaluate(() => Extras.pressA());   /* swing */
    await page.waitForTimeout(120);
    await shot(page, 'v176-arena-fight.png');

    /* 3. Legend Spectral Run stages */
    await page.evaluate(() => Extras.open('legend'));
    await page.waitForTimeout(350);
    await shot(page, 'v176-legend-hub.png');
    await page.evaluate(() => {
      var z = Legend.dbg(); z.stage = 'dig'; z.t = 0; z.digs = 9; z.found = 0; z.cells = [];
      for (var i = 0; i < 24; i++) z.cells.push({ shard: i === 5 || i === 14 || i === 22, dug: i % 4 === 0, n: i % 4 === 0 ? (i === 5 ? 0 : (i === 14 ? 0 : 2)) : undefined });
      z.msg = 'DIG FOR 3 RELIC SHARDS.';
    });
    await page.waitForTimeout(300);
    await shot(page, 'v176-legend-dig.png');
    await page.evaluate(() => { var z = Legend.dbg(); z.stage = 'arena'; LegendArena.init(z, { hp: 3, bhp: 6 }); z.st = 0.2; });
    await page.waitForTimeout(500);
    await shot(page, 'v176-legend-arena.png');
    await page.evaluate(() => { var z = Legend.dbg(); z.stage = 'run'; z.t = 0; z.lane = 1; z.hp = 3; z.inv = 0; z.obs = [{ kind: 'rock', lane: 1, y: 150, v: 40 }, { kind: 'fire', lane: 0, y: 90, v: 40 }]; z.spawn = 0.5; z.dist = 6; z.limit = 22; z.coins = 3; z.runT = 0; });
    await page.waitForTimeout(500);
    await shot(page, 'v176-legend-run.png');

    /* 4. Galley (desktop 480x320) empty + cooking gold-straw */
    await page.evaluate(() => {
      Extras.close(); Game.g.state = 'play';
      var S = Extras.S(); S.bag = [];
      var sp = Fishing.SPECIES.slice(0, 3);
      S.bag.push({ kind: 'fish', id: sp[0].id, tr: 0, size: 30, val: 20, cook: 0 });
      S.bag.push({ kind: 'fruit', id: 'fruit', tr: 0, size: 10, val: 8, cook: 0 });
      S.bag.push({ kind: 'meat', id: 'meat', tr: 0, size: 10, val: 8, cook: 0 });
      S.bag.push({ kind: 'steak', id: 'steakK', tr: 1, size: 10, val: 80, cook: 0 });
      Extras.open('galley');
    });
    await page.waitForTimeout(400);
    await shot(page, 'v176-galley-desktop.png');
    await page.evaluate(() => Extras.pressA());
    await page.waitForTimeout(4500);
    await shot(page, 'v176-galley-cooking.png');
    /* selector: move to fruit and place */
    await page.evaluate(() => Extras.pressB());
    await page.waitForTimeout(150);
    await page.evaluate(() => { Extras.nav('right'); });
    await page.waitForTimeout(200);
    await shot(page, 'v176-galley-picker-fruit.png');

    /* 5. Fishing wait + bite */
    await page.evaluate(() => { Extras.close(); Game.g.state = 'play'; Extras.open('fish'); });
    await page.waitForTimeout(400);
    await shot(page, 'v176-fishing-ready.png');
    await page.evaluate(() => Extras.pressA());
    await page.waitForTimeout(800);
    await shot(page, 'v176-fishing-wait.png');
    await page.evaluate(() => { var F = Fishing.dbg().F; if (F) { F.phase = 'bite'; F.bite = 0.6; } });
    await page.waitForTimeout(120);
    await shot(page, 'v176-fishing-bite.png');

    /* 6. Crow's nest kegs via Arc.deck on a test canvas */
    const nest = await page.evaluate(() => {
      try {
        Extras.close(); Game.g.state = 'play';
        var S = Arc.state(); S.kegs = 3;
        var cv = document.createElement('canvas'); cv.width = 480; cv.height = 320;
        var ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
        for (var y = 0; y < 320; y++) { ctx.fillStyle = y < 150 ? '#3d5a8c' : '#1d6784'; ctx.fillRect(0, y, 480, 1); }
        if (window.Game && Game.g) { Game.g.sloop = Game.g.sloop || {}; Game.g.sloop.sail = 3; Game.g.sloop.x = 120; }
        Arc.deck(ctx, Game.g);
        return cv.toDataURL('image/png');
      } catch (e) { return 'ERR:' + String(e && e.stack || e); }
    });
    if (nest.startsWith('data:image/png')) {
      fs.writeFileSync(path.join(SHOTS, 'v176-crows-nest.png'), Buffer.from(nest.split(',')[1], 'base64'));
      rec.shots.push('v176-crows-nest.png'); console.log('shot v176-crows-nest.png');
    } else check('crow nest deck render', false, nest.slice(0, 300));

    await context.close();

    /* 7. Mobile galley portrait */
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const mp = await mctx.newPage(); wire(mp);
    await mp.goto(url, { waitUntil: 'load' });
    await mp.waitForFunction(() => window.Game && Game.g && Game.state === 'title', null, { timeout: 30000 });
    await mp.evaluate(() => {
      var S = Extras.S(); S.bag = [];
      var sp = Fishing.SPECIES.slice(0, 3);
      S.bag.push({ kind: 'fish', id: sp[1].id, tr: 0, size: 30, val: 20, cook: 0 });
      S.bag.push({ kind: 'fruit', id: 'fruit', tr: 0, size: 10, val: 8, cook: 0 });
      S.bag.push({ kind: 'meat', id: 'meat', tr: 0, size: 10, val: 8, cook: 0 });
      Extras.open('galley');
    });
    await mp.waitForTimeout(500);
    await mp.evaluate(() => Extras.pressA());
    await mp.waitForTimeout(4400);
    await mp.screenshot({ path: path.join(SHOTS, 'v176-galley-mobile.png') });
    rec.shots.push('v176-galley-mobile.png'); console.log('shot v176-galley-mobile.png');
    await mctx.close();

    const errs = rec.errors.page.length + rec.errors.console.length + rec.errors.http.length;
    check('zero page / console / HTTP errors', errs === 0, JSON.stringify({ p: rec.errors.page.slice(0, 3), c: rec.errors.console.slice(0, 3), h: rec.errors.http.slice(0, 3) }));
  } finally {
    await browser.close(); server.close();
  }
  const failed = rec.checks.filter((c) => !c.ok);
  fs.writeFileSync(path.join(SHOTS, 'v176-report.json'), JSON.stringify(rec, null, 2));
  console.log('\n==== v176 ' + (failed.length ? 'FAIL' : 'PASS') + ' (' + (rec.checks.length - failed.length) + '/' + rec.checks.length + ') ====');
  if (failed.length) process.exit(1);
}
main().catch((e) => { console.error(e); try { fs.writeFileSync(path.join(SHOTS, 'v176-report.json'), JSON.stringify({ ok: false, error: String(e && e.stack || e), rec }, null, 2)); } catch (x) { } process.exit(1); });
