/* Keg Lords v177 verification: K-11 Glorious Sea Dog stronghold and tavern flow
   carry no Sea Dog Arena / fighting-pit framing.
   Runs headless Chromium at 390x844 and 844x390, opens the K-11 diorama, the Sea Dog
   keeper talk sheet, the tavern hoard screen, the restoration screen and the tavern
   room, and checks for zero page/console/HTTP errors and no arena fight prompts.
   Run: KL_CHROME=/path/to/chrome node tools/verify-v177.mjs */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const VIEWS = [
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 },
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 }
];
const BAD_TEXT = /ARENA|BRAWL|FIGHT|RING BELL|WAVE CHALLENGE|FIGHTING RING|ENTER THE RING|OLD RING/i;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.JPG': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};
fs.mkdirSync(SHOTS, { recursive: true });
const rec = {
  gate: 'keg-lords-v202', generatedAt: new Date().toISOString(),
  shots: [], checks: [], errors: { page: [], console: [], http: [] }, viewports: {}
};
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
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => fs.existsSync(p));
  if (exe) opts.executablePath = exe;
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') });
  return opts;
}
function wire(page, errors) {
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) errors.http.push(res.status() + ' ' + res.url()); });
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name) });
  rec.shots.push(name);
  console.log('shot ' + name);
}
/* Capture every string Art.text draws over a short window so we can prove no arena prompt is painted. */
async function captureText(page, ms) {
  return await page.evaluate(async (ms) => {
    const seen = [];
    const orig = Art.text;
    Art.text = function (ctx, s) { seen.push(String(s)); return orig.apply(this, arguments); };
    await new Promise((r) => setTimeout(r, ms));
    Art.text = orig;
    return Array.from(new Set(seen));
  }, ms);
}
function bad(list) { return list.filter((s) => BAD_TEXT.test(s)); }

async function runView(browser, view, url) {
  const errors = { page: [], console: [], http: [] };
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr,
    isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  const page = await context.newPage();
  wire(page, errors);
  const prefix = view.name + ' ';
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && Game.g && Game.state === 'title', null, { timeout: 30000 });
  await page.waitForTimeout(500);

  check(prefix + 'SeaDogArena global removed', await page.evaluate(() => typeof window.SeaDogArena === 'undefined'));

  /* 1. K-11 Glorious Sea Dog diorama */
  const island = await page.evaluate(() => {
    if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave();
    const isl = World.islands.find((i) => i.id === 'seadog');
    if (!isl) return null;
    IslandDiorama.enter(isl.slug, isl.id);
    return { slug: isl.slug, id: isl.id, name: isl.name || '' };
  });
  check(prefix + 'K-11 island entry exists', !!island, JSON.stringify(island));
  await page.waitForFunction(() => {
    const st = IslandDiorama.state && IslandDiorama.state();
    return st && st.active && !st.loading && st.rec && st.rec.state === 'ready' && st.data;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(600);
  const k11 = await page.evaluate(() => {
    const st = IslandDiorama.state();
    const hs = (st.data && st.data.hotspots) || [];
    return {
      ids: hs.map((h) => h.id),
      labels: hs.map((h) => [h.name, h.sub, h.blurb, h.primary].concat(h.lines || []).filter(Boolean).join(' ')),
      buttons: (st.buttons || []).map((b) => String(b.label || ''))
    };
  });
  check(prefix + 'K-11 hotspots carry no arena pin or prompt',
    !k11.ids.includes('arena') && bad(k11.labels).length === 0 && bad(k11.buttons).length === 0,
    JSON.stringify({ ids: k11.ids, bad: bad(k11.labels).concat(bad(k11.buttons)).slice(0, 3) }));
  const need = ['tavern', 'crew', 'journal', 'grotto', 'emissary', 'shipwright'];
  check(prefix + 'K-11 stronghold pins intact (tavern, hoard hall, journal, grotto, emissary, shipwright)',
    need.every((id) => k11.ids.includes(id)), k11.ids.join(','));
  const k11Text = await captureText(page, 500);
  check(prefix + 'K-11 diorama paints no arena prompt', k11Text.length > 0 && bad(k11Text).length === 0, bad(k11Text).slice(0, 3).join(' | '));
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: window.innerWidth }));
  check(prefix + 'no horizontal overflow', ov.sw <= ov.iw + 1 && ov.bw <= ov.iw + 1, JSON.stringify(ov));
  await shot(page, 'v177-k11-' + view.short + '.png');

  /* 2. Sea Dog keeper talk sheet */
  const menu = await page.evaluate(() => {
    const it = { region: 'sea', island: 'seadog', id: 'tavern', name: 'THE GLORIOUS SEA DOG' };
    const m = Portraits.outpostMenu('seadog', it).map((x) => String(x.label || ''));
    Portraits.talkOutpost('seadog', it);
    return { menu: m, current: window.Extras && Extras.current ? Extras.current() : null };
  });
  check(prefix + 'Sea Dog keeper opens talk with no arena choice',
    menu.current === 'talk' && menu.menu.length > 0 && bad(menu.menu).length === 0 && menu.menu.some((s) => /TAVERN RUMOR/i.test(s)),
    JSON.stringify(menu));
  const kt = await captureText(page, 500);
  check(prefix + 'Sea Dog keeper paints no arena prompt', kt.length > 0 && bad(kt).length === 0, bad(kt).slice(0, 3).join(' | '));
  await shot(page, 'v177-k11-keeper-' + view.short + '.png');

  /* 3. Tavern hoard screen, restoration screen, tavern room */
  await page.evaluate(() => { Extras.close(); if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave(); Game.g.state = 'play'; });
  await page.waitForTimeout(350);
  await page.evaluate(() => { Game.g.state = 'tavern'; });
  await page.waitForTimeout(400);
  const tt = await captureText(page, 500);
  check(prefix + 'tavern screen paints no arena prompt', tt.length > 0 && bad(tt).length === 0, bad(tt).slice(0, 3).join(' | '));
  check(prefix + 'tavern screen shows The Glorious Sea Dog', tt.some((s) => /GLORIOUS SEA DOG/i.test(s)), tt.slice(0, 4).join(' | '));
  await shot(page, 'v177-tavern-' + view.short + '.png');

  await page.evaluate(() => { Game.g.state = 'restore'; });
  await page.waitForTimeout(400);
  const rt = await captureText(page, 500);
  check(prefix + 'restoration screen paints no arena prompt', rt.length > 0 && bad(rt).length === 0, bad(rt).slice(0, 3).join(' | '));
  check(prefix + 'restoration screen shows K-11 restoration', rt.some((s) => /K-11 RESTORATION/i.test(s)), rt.slice(0, 4).join(' | '));
  await shot(page, 'v177-restore-' + view.short + '.png');

  await page.evaluate(() => { Restoration.openRoom(); });
  await page.waitForTimeout(400);
  check(prefix + 'tavern room state active', await page.evaluate(() => Game.state === 'tavernroom'));
  const rm = await captureText(page, 500);
  check(prefix + 'tavern room paints no arena prompt', rm.length > 0 && bad(rm).length === 0, bad(rm).slice(0, 3).join(' | '));
  await shot(page, 'v177-tavernroom-' + view.short + '.png');

  const errCount = errors.page.length + errors.console.length + errors.http.length;
  check(prefix + 'zero page/console/HTTP errors', errCount === 0,
    JSON.stringify({ p: errors.page.slice(0, 2), c: errors.console.slice(0, 2), h: errors.http.slice(0, 2) }));
  rec.viewports[view.name] = { errors, shots: rec.shots.filter((s) => s.endsWith('-' + view.short + '.png')) };
  rec.errors.page.push(...errors.page); rec.errors.console.push(...errors.console); rec.errors.http.push(...errors.http);
  await context.close();
}

async function main() {
  /* Static checks before the browser run */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVer = +((/var CACHE = 'keg-lords-v(\d+)'/.exec(sw) || [0, 0])[1]);
  check('sw.js cache is v202 or newer', swVer >= 202, 'cache=v' + swVer);
  check('sw.js ASSETS no longer lists seadog-arena.js', !/seadog-arena\.js/.test(sw));
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  check('index.html no longer loads seadog-arena.js', !/seadog-arena\.js/.test(html));
  check('js/seadog-arena.js removed', !fs.existsSync(path.join(ROOT, 'js/seadog-arena.js')));
  const k11Raw = fs.readFileSync(path.join(ROOT, 'maps/k11-sea-dog-tavern/island.json'), 'utf8');
  const k11Json = JSON.parse(k11Raw);
  const k11Hot = JSON.stringify(k11Json.hotspots || []);
  check('K-11 island.json hotspots carry no arena entry or prompt',
    !(k11Json.hotspots || []).some((h) => h.id === 'arena') && !BAD_TEXT.test(k11Hot));

  const { server, url } = await startServer();
  const browser = await chromium.launch(launchOptions());
  try {
    for (const view of VIEWS) {
      console.log('view ' + view.name + ' ...');
      await runView(browser, view, url);
    }
  } finally {
    await browser.close(); server.close();
  }
  const failed = rec.checks.filter((c) => !c.ok);
  fs.writeFileSync(path.join(SHOTS, 'v177-report.json'), JSON.stringify(rec, null, 2));
  console.log('\n==== v177 ' + (failed.length ? 'FAIL' : 'PASS') + ' (' + (rec.checks.length - failed.length) + '/' + rec.checks.length + ') ====');
  if (failed.length) process.exit(1);
}
main().catch((e) => { console.error(e); try { fs.writeFileSync(path.join(SHOTS, 'v177-report.json'), JSON.stringify({ ok: false, error: String(e && e.stack || e), rec }, null, 2)); } catch (x) { } process.exit(1); });
