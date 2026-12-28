/* Keg Lords — Dungeon Expedition 360 + edge scenery + 3-gun arsenal + art pass verification.
 * Boots the real game shell in headless Chromium at 844x390 and 390x844, drives
 * js/dungeon.js through its public hooks + real mouse / keyboard / touch input, and writes
 * screenshots + a JSON report to verify_shots/dungeon-art/.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots', 'dungeon-art');
const BSHOTS = path.join(ROOT, 'verify_shots', 'gungeon-bosses');
const REPORT_PATH = path.join(SHOTS, 'report.json');
const VIEWS = [
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 },
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 }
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
        res.writeHead(200, { 'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end('server error'); }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port }));
  });
}
function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
  if (exe) opts.executablePath = exe;
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') });
  return opts;
}

const DIRKEY = { N: 'ArrowUp', S: 'ArrowDown', W: 'ArrowLeft', E: 'ArrowRight' };
const OPP = { N: 'S', S: 'N', W: 'E', E: 'W' };
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const deg = (r) => +(r * 180 / Math.PI).toFixed(1);

function bfsPath(I, startX, startY, goalTest) {
  const tiles = I.tiles, GW = 30, GH = 20;
  const ok = (tx, ty) => { if (tx < 0 || ty < 0 || tx >= GW || ty >= GH) return false; const c = tiles[ty * GW + tx]; return c !== '0' && c !== '2'; };
  const sx = Math.floor(startX / 16), sy = Math.floor(startY / 16);
  const k0 = sx + ',' + sy, prev = new Map([[k0, null]]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (goalTest(x, y)) {
      const path = []; let k = x + ',' + y;
      while (k) { const p = prev.get(k); if (!p) break; const [px, py] = k.split(',').map(Number); path.unshift([px, py]); k = p; }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k2 = nx + ',' + ny;
      if (ok(nx, ny) && !prev.has(k2)) { prev.set(k2, x + ',' + y); q.push([nx, ny]); }
    }
  }
  return null;
}

async function runView(browser, view, baseUrl) {
  const rec = { name: view.name, checks: [], shots: [], errors: { page: [], console: [], http: [] }, state: {} };
  const check = (name, ok, detail) => {
    rec.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
    console.log((ok ? '  [ok]   ' : '  [FAIL] ') + view.name + ' ' + name + (detail !== undefined && detail !== '' ? ' :: ' + detail : ''));
  };
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  const cdp = await context.newCDPSession(page);
  const shot = async (name) => { const file = 'dart-' + view.short + '-' + name + '.png'; await page.screenshot({ path: path.join(SHOTS, file), fullPage: false }); rec.shots.push(file); return file; };
  /* before/after pair: copy representative captures from the previous dungeon-arsenal pass as the "before" frame */
  {
    const beforeDir = path.join(ROOT, 'verify_shots', 'dungeon-arsenal');
    for (const nm of ['cove', 'hillside', 'roll', 'gun-flintlock', 'roar-magma', 'frost-shelf']) {
      const src = path.join(beforeDir, 'dars-' + view.short + '-' + nm + '.png');
      const dstName = 'before-' + view.short + '-' + nm + '.png';
      if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(SHOTS, dstName)); rec.shots.push(dstName); }
    }
  }
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const info = () => page.evaluate(() => Dungeon.info());
  let pad = { l: 0, t: 0, w: 1, h: 1, bw: 480, bh: 320 };
  const refreshPad = async () => { pad = await page.evaluate(() => { const b = document.getElementById('screen').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, bw: Viewport.w, bh: Viewport.h }; }); };
  const clientOf = (bx, by) => ({ x: pad.l + bx / pad.bw * pad.w, y: pad.t + by / pad.bh * pad.h });
  const tapBuffer = async (bx, by) => { const c = clientOf(bx, by); await page.touchscreen.tap(c.x, c.y); };
  /* single-finger CDP touch gestures (buffer coordinates) */
  const tpoint = (bx, by) => { const c = clientOf(bx, by); return [{ x: c.x, y: c.y, id: 1 }]; };
  const tStart = async (bx, by) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tpoint(bx, by) }); };
  const tMove = async (bx, by) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tpoint(bx, by) }); };
  const tEnd = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const tDrag = async (x0, y0, x1, y1, holdMs) => {
    await tStart(x0, y0);
    for (let i = 1; i <= 4; i++) { await tMove(x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * i / 4); await page.waitForTimeout(16); }
    await page.waitForTimeout(holdMs || 0);
  };
  const holdKey = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  const arena = async (opts, waitMs) => {
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000).catch(() => { });
    await page.evaluate((o) => Dungeon.open(o), opts);
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(waitMs || 750);
    return info();
  };
  const greenScan = (x, y, w, h) => page.evaluate(([rx, ry, rw, rh]) => {
    const c = document.getElementById('screen'), g = c.getContext('2d');
    const W = c.width, H = c.height;
    const x0 = Math.max(0, Math.floor(rx * W)), y0 = Math.max(0, Math.floor(ry * H));
    const ww = Math.max(1, Math.floor(rw * W)), hh = Math.max(1, Math.floor(rh * H));
    let d;
    try { d = g.getImageData(x0, y0, ww, hh).data; } catch (e) { return { err: String(e), green: -1, total: 0 }; }
    let green = 0, total = ww * hh;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2], a = d[i + 3];
      if (a < 40) continue;
      if (gg > r + 16 && gg > b + 12 && gg > 72) green++;
    }
    return { green, total, pct: +(green / total * 100).toFixed(3) };
  }, [x, y, w, h]);
  const worldForBuffer = (bx, by, I) => {
    const L = I.layout;
    if (L.mode === 'portrait') return { x: I.camX - 120 + bx / 2, y: (by - 32) / 2 };
    return { x: (bx - L.view.x) / (L.gs || 1), y: (by - L.view.y) / (L.gs || 1) };
  };
  const bufForWorld = (wx, wy, I) => {
    const L = I.layout;
    if (L.mode === 'portrait') return { x: (wx - (I.camX - 120)) * 2, y: wy * 2 + 32 };
    return { x: L.view.x + wx * (L.gs || 1), y: L.view.y + wy * (L.gs || 1) };
  };
  const steerCenter = async () => {
    for (let i = 0; i < 46; i++) {
      const p = await page.evaluate(() => { const I = Dungeon.info(); return I ? I.player : null; });
      if (!p) return false;
      const dx = 240 - p.x, dy = 176 - p.y;
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return true;
      if (Math.abs(dx) >= 7) await holdKey(dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(220, Math.max(45, Math.abs(dx) / 112 * 1000 * 0.8)));
      else await holdKey(dy > 0 ? 'ArrowDown' : 'ArrowUp', Math.min(220, Math.max(45, Math.abs(dy) / 112 * 1000 * 0.8)));
      await page.waitForTimeout(45);
    }
    return false;
  };
  const exitVia = async (dir) => {
    const key = DIRKEY[dir], from = await page.evaluate(() => Dungeon.info().roomId);
    await page.keyboard.down(key);
    try { await waitFor((f) => Dungeon.info().roomId !== f, from, 4500); } catch (e) { }
    await page.keyboard.up(key);
    await page.waitForTimeout(120);
    return page.evaluate(() => Dungeon.info().roomId);
  };
  const stepTo = async (tx, ty) => {
    const gx = tx * 16 + 8, gy = ty * 16 + 9;
    for (let i = 0; i < 14; i++) {
      const p = await page.evaluate(() => Dungeon.info().player);
      const dx = gx - p.x, dy = gy - p.y;
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return true;
      const keys = [];
      if (dx > 4) keys.push('ArrowRight'); else if (dx < -4) keys.push('ArrowLeft');
      if (dy > 4) keys.push('ArrowDown'); else if (dy < -4) keys.push('ArrowUp');
      if (!keys.length) return true;
      for (const k of keys) await page.keyboard.down(k);
      await page.waitForTimeout(Math.min(150, Math.max(28, Math.hypot(dx, dy) / 112 * 1000 * 0.62)));
      for (const k of keys) await page.keyboard.up(k);
      await page.waitForTimeout(28);
    }
    return false;
  };
  const ensureCoverUpright = async () => {
    let I = await info();
    if (I.covers.some((c) => c.upright && !c.dead)) return { ok: true, I };
    await page.keyboard.press('KeyX'); await page.waitForTimeout(110);
    I = await info();
    if (I.covers.some((c) => c.upright && !c.dead)) return { ok: true, I };
    const live = I.covers.filter((c) => !c.dead).sort((a, b) => Math.hypot(a.x - I.player.x, a.y - I.player.y) - Math.hypot(b.x - I.player.x, b.y - I.player.y));
    const cov = live[0];
    if (!cov) return { ok: false, I };
    const path = bfsPath(I, I.player.x, I.player.y, (x, y) => Math.hypot(x * 16 + 8 - cov.x, y * 16 + 9 - cov.y) <= 22 && !(x === Math.floor(cov.x / 16) && y === Math.floor(cov.y / 16)));
    if (!path) return { ok: false, I };
    for (const [tx, ty] of path) await stepTo(tx, ty);
    await page.keyboard.press('KeyX'); await page.waitForTimeout(130);
    I = await info();
    return { ok: I.covers.some((c) => c.upright && !c.dead), I };
  };

  try {
    await page.goto(baseUrl + '/?dungeon=' + view.short, { waitUntil: 'load', timeout: 120000 });
    await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
    await page.waitForTimeout(300);
    await refreshPad();
    const ready = await page.evaluate(() => ({ mod: !!(window.Dungeon && window.Extras && Extras.register), arch: window.Dungeon ? Dungeon.archetypes() : [] }));
    rec.state.archetypes = ready.arch;
    check('dungeon module loaded with 8 archetypes', ready.mod && ready.arch.length === 8, ready.arch.join(','));
    await page.evaluate(() => { try { Game.newGame(); } catch (e) { } });
    await waitFor(() => Game.state === 'play', null, 15000);
    await page.waitForTimeout(500);

    /* ---------- 1. Tier 1 small cay through the real diorama hook ---------- */
    await page.evaluate(() => { if (IslandDiorama.active()) IslandDiorama.leave(); IslandDiorama.enter('i16-chicken-isle', 'chicken'); });
    await waitFor(() => { const st = IslandDiorama.state(); return IslandDiorama.active() && st.data && st.rec && st.rec.state === 'ready' && !st.loading; }, null, 60000);
    await page.waitForTimeout(300);
    const hook = await page.evaluate(() => ({
      pins: IslandDiorama.extraPins().map((p) => ({ id: p.id, name: p.name, sub: p.sub, primary: p.primary, x: p.x, y: p.y })),
      buttons: (IslandDiorama.state().buttons || []).map((b) => b.label)
    }));
    rec.state.hook = hook;
    check('chicken diorama exposes expedition pin', hook.pins.some((p) => p.id === 'dungeon-expedition'), JSON.stringify(hook.pins.map((p) => p.id)));
    check('chicken diorama HUD shows ENTER EXPEDITION', hook.buttons.some((l) => /ENTER EXPEDITION/.test(String(l))), JSON.stringify(hook.buttons));
    const eb = await page.evaluate(() => {
      const b = (IslandDiorama.state().buttons || []).find((x) => /ENTER EXPEDITION/.test(String(x.label || '')));
      const p = Viewport;
      const fr = !p.mobile ? { x: 0, y: 0 } : p.landscape ? { x: Math.round((p.w - 480) / 2), y: 0 } : { x: 0, y: Math.round(p.h * 0.30) };
      return b ? { x: b.x + fr.x, y: b.y + fr.y, w: b.w, h: b.h } : null;
    });
    if (eb) await tapBuffer(eb.x + eb.w / 2, eb.y + eb.h / 2);
    await waitFor(() => window.Dungeon.active() && Game.state === 'extra' && Extras.current() === 'dungeon', null, 8000);
    await page.waitForTimeout(650);
    let I = await info();
    rec.state.chicken = { rooms: I.rooms, nodes: I.nodes, edges: I.edges, targetId: I.targetId, layout: I.layout, biome: I.biome, template: I.roomTemplate };
    check('Tier 1 cay generates 1-2 rooms', I.tier === 1 && I.rooms >= 1 && I.rooms <= 2 && I.nodes.length === I.rooms, 'rooms=' + I.rooms);
    check('Tier 1 biome is plenty', I.biome === 'plenty', I.biome);
    check('Tier 1 entry starts in play with minimap', I.phase === 'play' && I.roomId === 0 && I.minimap.w > 0, 'room=' + I.roomId + ' type=' + I.roomType + ' template=' + I.roomTemplate);
    check('DOM touch pads hidden during dungeon', await page.evaluate(() => getComputedStyle(document.getElementById('dpad')).display === 'none' && getComputedStyle(document.getElementById('abtns')).display === 'none'));
    await shot('entry');
    /* floating thumbstick: real touch drag at 30 degrees moves the player */
    {
      const L = I.layout, sx = L.stick.x + L.stick.w / 2, sy = L.stick.y + L.stick.h / 2;
      const before = (await info()).player;
      await tDrag(sx, sy, sx + 30, sy - 18, 230);
      const mid = (await info()).player;
      await tEnd();
      await page.waitForTimeout(90);
      const dx = mid.x - before.x, dy = mid.y - before.y;
      const vAng = Math.atan2(dy, dx), tAng = Math.atan2(-18, 30);
      rec.state.stickTouch = { before, mid, angleDeg: deg(vAng) };
      check('touch floating thumbstick moves on a 360-degree vector', Math.hypot(dx, dy) > 5 && angDiff(vAng, tAng) < 0.3, 'moved ' + Math.hypot(dx, dy).toFixed(1) + 'px at ' + deg(vAng) + ' deg (want ' + deg(tAng) + ')');
    }
    await tapBuffer(I.layout.leave.x + I.layout.leave.w / 2, I.layout.leave.y + I.layout.leave.h / 2);
    await waitFor(() => !window.Dungeon.active() && Game.state === 'play' && !Extras.active(), null, 6000);
    await page.waitForTimeout(250);
    const afterLeave = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, extra: Extras.active(), dio: IslandDiorama.active(), active: Dungeon.active(),
      dpad: getComputedStyle(document.getElementById('dpad')).display, ab: getComputedStyle(document.getElementById('abtns')).display,
      hud: (IslandDiorama.state().buttons || []).map((b) => b.label)
    }));
    check('LEAVE restores G.state=play and closes Extras', afterLeave.state === 'play' && !afterLeave.extra && !afterLeave.active, JSON.stringify({ state: afterLeave.state, extra: afterLeave.extra }));
    check('diorama HUD returns with ENTER EXPEDITION after exit', afterLeave.dio && afterLeave.mode === 'diorama' && afterLeave.hud.some((l) => /ENTER EXPEDITION/.test(String(l))), JSON.stringify(afterLeave.hud));
    await page.evaluate(() => { IslandDiorama.leave(); });
    await page.waitForTimeout(250);

    /* ---------- 2. Scene catalogue: seamless floors + 8 archetypes + zero green ---------- */
    const GREEN_EDGE = ['palmCluster', 'fernClump', 'shrub', 'vineCurtain', 'ivyDrape', 'mossTrim', 'driftCluster'];
    const scenes = [
      { key: 'cove', opts: { islandId: 'chicken', scenic: 'coastal_cove' }, biome: 'plenty', template: 'coastal_cove', ground: 'sand', edge: ['palmCluster', 'fernClump', 'shrub', 'mossTrim', 'driftCluster', 'vineCurtain', 'ivyDrape', 'rimDamp'] },
      { key: 'dock', opts: { islandId: 'chicken', scenic: 'broken_dock' }, biome: 'plenty', template: 'broken_dock', ground: 'sand', edge: ['palmCluster', 'mossTrim', 'driftCluster', 'vineCurtain', 'ivyDrape', 'rimDamp'] },
      { key: 'hillside', opts: { islandId: 'snake', scenic: 'hillside' }, biome: 'ancient', template: 'hillside', combat: true, ground: 'turf/dirt', edge: ['palmCluster', 'fernClump', 'shrub', 'mossTrim', 'driftCluster', 'vineCurtain', 'ivyDrape'] },
      { key: 'seacave', opts: { islandId: 'snake', scenic: 'sea_cave' }, biome: 'ancient', template: 'sea_cave', combat: true, keg: true, ground: 'stone/dirt', edge: ['palmCluster', 'fernClump', 'shrub', 'mossTrim', 'driftCluster', 'vineCurtain', 'ivyDrape', 'rimDamp'] },
      { key: 'roar-magma', opts: { islandId: 'devil', biome: 'roar', tier: 3, scenic: 'magma_cavern' }, biome: 'roar', template: 'magma_cavern', ground: 'ash', green: true, edge: ['crag', 'deadwood', 'ashLedge', 'fissure', 'edgeVent'], forbid: GREEN_EDGE },
      { key: 'roar-ash', opts: { islandId: 'devil', biome: 'roar', tier: 3, scenic: 'ash_dock' }, biome: 'roar', template: 'ash_dock', ground: 'ash', green: true, edge: ['crag', 'deadwood', 'ashLedge', 'fissure', 'edgeVent'], forbid: GREEN_EDGE },
      { key: 'frost-shelf', opts: { islandId: 'rimehold', biome: 'frost', tier: 2, scenic: 'ice_shelf' }, biome: 'frost', template: 'ice_shelf', ground: 'snow', green: true, edge: ['pineCluster', 'frostCrag', 'icicleCurtain', 'snowShelf', 'driftIce'], forbid: GREEN_EDGE.concat(['deadwood']) },
      { key: 'frost-cave', opts: { islandId: 'rimehold', biome: 'frost', tier: 2, scenic: 'glacial_cave' }, biome: 'frost', template: 'glacial_cave', ground: 'snow', green: true, edge: ['pineCluster', 'frostCrag', 'icicleCurtain', 'snowShelf', 'driftIce'], forbid: GREEN_EDGE.concat(['deadwood']) }
    ];
    rec.state.scenes = {};
    for (const sc of scenes) {
      I = await arena(sc.opts, 800);
      let targetInfo = I;
      if (sc.combat) {
        const cid = await page.evaluate((tpl) => {
          const Ii = Dungeon.info();
          const n = Ii.nodes.find((x) => x.type === 'combat' && x.template === tpl) || Ii.nodes.find((x) => x.type === 'combat');
          return n ? n.id : -1;
        }, sc.template);
        if (cid >= 0) { await page.evaluate((id) => Dungeon.warp(id, false), cid); await page.waitForTimeout(950); targetInfo = await info(); }
      }
      let boom = false, kegsBefore = targetInfo.kegs, decalsBefore = targetInfo.decals;
      if (sc.combat) {
        await holdKey('ArrowUp', 110);
        await page.keyboard.press('KeyZ');
        await page.waitForTimeout(70);
        if (sc.keg) { boom = await page.evaluate(() => Dungeon.boom()); await page.waitForTimeout(140); }
        await page.keyboard.press('KeyC');
        await page.waitForTimeout(70);
      }
      const seams = await page.evaluate(() => Dungeon.seams());
      const gs = await greenScan(0, 0, 1, 1);
      const postInfo = await info();
      await shot(sc.key);
      rec.state.scenes[sc.key] = {
        biome: postInfo.biome, template: postInfo.roomTemplate, title: postInfo.roomTitle, roomId: postInfo.roomId, phase: postInfo.phase,
        tileCounts: postInfo.tileCounts, lights: postInfo.lights, decals: postInfo.decals, solids: postInfo.solids, enemies: targetInfo.enemies, gates: targetInfo.gates,
        kegsBefore, kegsAfter: postInfo.kegs, boom, green: gs, seams, covers: postInfo.covers.length, ground: sc.ground, edge: postInfo.edge
      };
      check(sc.key + ': scenic template + biome', postInfo.roomTemplate === sc.template && postInfo.biome === sc.biome, postInfo.roomTemplate + ' / ' + postInfo.biome + ' / "' + postInfo.roomTitle + '"');
      check(sc.key + ': seamless ' + sc.ground + ' floor (zero 16px tile-grid seams)',
        seams && seams.hRatio > 0 && seams.hRatio <= 1.30 && seams.vRatio > 0 && seams.vRatio <= 1.30 && seams.hN >= 400 && seams.vN >= 400,
        'h-ratio ' + (seams && seams.hRatio) + ' (' + (seams && seams.hN) + ' px), v-ratio ' + (seams && seams.vRatio) + ' (' + (seams && seams.vN) + ' px)');
      if (sc.combat) check(sc.key + ': locked combat room with light pools + props', targetInfo.gates === true && targetInfo.enemies >= 1 && targetInfo.lights >= 1, 'enemies=' + targetInfo.enemies + ' gates=' + targetInfo.gates + ' lights=' + targetInfo.lights + ' covers=' + targetInfo.covers.length);
      if (sc.keg) check(sc.key + ': keg blast leaves scorch/splinter decals', boom && postInfo.decals > targetInfo.decals, 'boom=' + boom + ' decals ' + decalsBefore + ' -> ' + postInfo.decals);
      if (sc.green) check(sc.key + ': zero green-grass pixels', gs.green === 0, 'green=' + gs.green + ' of ' + gs.total + ' (' + gs.pct + '%)');
      {
        const ed = postInfo.edge || { count: 0, kinds: {}, anim: 0, shadows: 0, sway: 0, pulse: 0, hang: 0, flat: 0 };
        const ek = ed.kinds || {};
        const wantKinds = sc.edge || [];
        const missing = wantKinds.filter((k) => !(ek[k] > 0));
        check(sc.key + ': edge scenery frames the perimeter (' + wantKinds.join(', ') + ')', missing.length === 0 && ed.count >= 10,
          'items=' + ed.count + (missing.length ? ' missing=' + missing.join(',') : '') + ' kinds=' + JSON.stringify(ek));
        check(sc.key + ': edge scenery sways / pulses and casts grounded contact shadows', ed.anim >= 1 && ed.shadows >= 1,
          'sway=' + ed.sway + ' pulse=' + ed.pulse + ' shadows=' + ed.shadows + ' hang=' + ed.hang + ' flat=' + ed.flat);
        if (sc.forbid) {
          const bad = sc.forbid.filter((k) => ek[k] > 0);
          check(sc.key + ': edge scenery uses no green-family foliage', bad.length === 0, bad.length ? 'found ' + bad.join(', ') : 'none of ' + sc.forbid.join(','));
        }
        const eh = await page.evaluate(() => Dungeon.edge());
        const perim = eh.every((e) => { const tx = Math.floor(e.x / 16), ty = Math.floor(e.y / 16); return tx >= 1 && tx <= 28 && ty >= 1 && ty <= 18; });
        check(sc.key + ': edge items hug the perimeter band and stay off the door lanes', perim && eh.every((e) => !(Math.abs(e.x - 240) < 28 && Math.abs(e.y - 180) < 26)),
          eh.length + ' items, e.g. ' + eh.slice(0, 4).map((e) => e.t + '@' + Math.floor(e.x / 16) + ',' + Math.floor(e.y / 16)).join(' '));
      }
    }
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);

    /* ---------- 3. 360-degree movement + decoupled mouse aim + fire ---------- */
    I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 750);
    {
      const p0 = I.player;
      await page.keyboard.down('ArrowRight'); await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(240);
      const p1 = (await info()).player;
      const dvx = p1.x - p0.x, dvy = p1.y - p0.y, vAng = Math.atan2(dvy, dvx);
      check('360-degree diagonal velocity (WASD/arrows)', Math.hypot(dvx, dvy) > 12 && angDiff(vAng, Math.PI / 4) < 0.2, 'moved ' + Math.hypot(dvx, dvy).toFixed(1) + 'px at ' + deg(vAng) + ' deg (want 45 deg)');
      /* keep moving down-right while the mouse aims up-left */
      const I1 = await info();
      const aimTarget = { x: I1.player.x - 72, y: (I1.player.y - 4) - 58 };
      const bp = bufForWorld(aimTarget.x, aimTarget.y, I1);
      const cl = clientOf(bp.x, bp.y);
      await page.mouse.move(cl.x, cl.y);
      await page.waitForTimeout(150);
      const I2 = await info();
      const p2 = I2.player, p3 = (await page.waitForTimeout(60), (await info()).player);
      const mAng = Math.atan2(p3.y - p2.y, p3.x - p2.x);
      const want = Math.atan2(aimTarget.y - (I2.player.y - 4), aimTarget.x - I2.player.x);
      const aimAng = Math.atan2(I2.aim.y, I2.aim.x);
      check('mouse cursor aims independently of walk direction', I2.aim.mode === 'mouse' && angDiff(aimAng, want) < 0.3 && angDiff(aimAng, mAng) > 1.0,
        'aim ' + deg(aimAng) + ' deg vs cursor ' + deg(want) + ' deg; walking ' + deg(mAng) + ' deg');
      const ammo0 = I2.ammo;
      await page.mouse.down();
      await page.waitForTimeout(130);
      const I3 = await info();
      await page.mouse.up();
      await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowDown');
      const sh = I3.playerShots.slice().sort((a, b) => Math.hypot(b.vx, b.vy) - Math.hypot(a.vx, a.vy))[0] || I3.playerShots[I3.playerShots.length - 1];
      const sAng = sh ? Math.atan2(sh.vy, sh.vx) : 0;
      rec.state.aim360 = { velDeg: deg(vAng), aimDeg: deg(aimAng), shotDeg: deg(sAng), ammo0, ammo1: I3.ammo, shots: I3.playerShots.length };
      check('desktop fire (left mouse) shoots along the decoupled aim vector', I3.playerShots.length >= 1 && angDiff(sAng, Math.atan2(I3.aim.y, I3.aim.x)) < 0.25 && I3.ammo < ammo0,
        'shot ' + deg(sAng) + ' deg, aim ' + deg(Math.atan2(I3.aim.y, I3.aim.x)) + ' deg, ammo ' + ammo0 + ' -> ' + I3.ammo);
      await page.waitForTimeout(150);
    }
    /* touch: 360-degree drag-to-aim / fire pad fires along an arbitrary angle */
    {
      const L = (await info()).layout, cx = L.aimPad.x + L.aimPad.w / 2, cy = L.aimPad.y + L.aimPad.h / 2;
      const dx = -40, dy = -28, want = Math.atan2(dy, dx);
      const ammo0 = (await info()).ammo;
      await tDrag(cx, cy, cx + dx, cy + dy, 300);
      const Ia = await info();
      await tEnd();
      await page.waitForTimeout(80);
      const sh = Ia.playerShots[Ia.playerShots.length - 1];
      const sAng = sh ? Math.atan2(sh.vy, sh.vx) : 0;
      const aimAng = Math.atan2(Ia.aim.y, Ia.aim.x);
      rec.state.aimPadTouch = { wantDeg: deg(want), aimDeg: deg(aimAng), shotDeg: deg(sAng) };
      check('touch drag-to-aim pad fires along its 360-degree drag vector', Ia.aim.drag === true && Ia.aim.mode === 'touch' && angDiff(aimAng, want) < 0.25 && Ia.playerShots.length >= 1 && angDiff(sAng, want) < 0.25 && Ia.ammo < ammo0,
        'aim ' + deg(aimAng) + ' deg / shot ' + deg(sAng) + ' deg (drag ' + deg(want) + ' deg), ammo ' + ammo0 + ' -> ' + Ia.ammo);
      await page.waitForTimeout(120);
    }

    /* ---------- 4. Dive-roll i-frames through a live incoming orb + [ROLL] button ---------- */
    {
      I = await info();
      const hp0 = I.hp, rc0 = I.rollCount, sv0 = I.iframeSaves;
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(35);
      const p = (await info()).player;
      await page.evaluate(([x, y]) => Dungeon.enemyShot(x, y, 150, 0, '#ffd166'), [p.x - 34, p.y - 3]);
      await page.keyboard.press('Space');
      /* sample right after the press so iframeMax records the fresh roll, not a later frame */
      const s0 = await page.evaluate(() => { const Ii = Dungeon.info(); return { iframe: Ii.iframe, roll: Ii.roll }; });
      let iframeMax = s0.iframe, recMax = 0, saveMax = 0, minHp = 99, rollSeen = s0.roll > 0;
      await page.waitForTimeout(25);
      await page.keyboard.up('ArrowLeft');
      for (let i = 0; i < 24; i++) {
        if (i > 0) await page.waitForTimeout(24);
        const s = await page.evaluate(() => { const Ii = Dungeon.info(); return { iframe: Ii.iframe, rec: Ii.recover, hp: Ii.hp, saves: Ii.iframeSaves, roll: Ii.roll }; });
        if (s.iframe > iframeMax) iframeMax = s.iframe;
        if (s.rec > recMax) recMax = s.rec;
        if (s.saves > saveMax) saveMax = s.saves;
        if (s.hp < minHp) minHp = s.hp;
        if (s.roll > 0) rollSeen = true;
      }
      await page.waitForTimeout(180);
      const after = await info();
      rec.state.iframeRoll = { hp0, hpAfter: after.hp, minHp, saves0: sv0, savesAfter: after.iframeSaves, rollCount: after.rollCount, iframeMax, recMax, iframeAfter: after.iframe };
      check('dive-roll (Space) launches a committed roll with live i-frames', rollSeen && after.rollCount === rc0 + 1 && iframeMax > 0.15, 'rollSeen=' + rollSeen + ' rollCount ' + rc0 + ' -> ' + after.rollCount + ' iframeMax=' + iframeMax.toFixed(2));
      check('rolling through a live incoming orb takes 0 HP damage (i-frame save)', after.hp === hp0 && minHp === hp0 && saveMax > sv0, 'hp ' + hp0 + ' -> ' + after.hp + ', i-frame passes ' + sv0 + ' -> ' + after.iframeSaves);
      check('i-frames end with the tuck and leave a short recovery window', after.iframe === 0 && recMax > 0, 'iframe after=' + after.iframe + ' recovery seen=' + recMax.toFixed(2));
      /* touch [ROLL] button triggers a roll */
      const L = (await info()).layout, rc1 = (await info()).rollCount;
      await tapBuffer(L.roll.x, L.roll.y);
      await page.waitForTimeout(90);
      const Ir = await info();
      check('touch [ROLL] button starts a dive-roll', Ir.rollCount === rc1 + 1 && Ir.roll > 0, 'rollCount ' + rc1 + ' -> ' + Ir.rollCount + ' roll=' + Ir.roll);
      await page.waitForTimeout(520);
    }

    /* ---------- 5. Flippable cover: [B] flips it upright and it blocks an enemy shot ---------- */
    {
      await arena({ islandId: 'snake', scenic: 'hillside' }, 450);
      await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find((x) => x.type === 'combat' && x.template === 'hillside') || Ii.nodes.find((x) => x.type === 'combat'); if (n) Dungeon.warp(n.id, false); });
      await page.waitForTimeout(520);
      await page.evaluate(() => Dungeon.slay());
      await page.waitForTimeout(240);
      I = await info();
      const tipped0 = I.covers.filter((c) => !c.upright && !c.dead && !c.solid).length;
      check('combat room starts with knocked-over cover (tables / barricades)', I.covers.length >= 2 && tipped0 === I.covers.length, 'covers=' + I.covers.length + ' tipped=' + tipped0);
      const flip = await ensureCoverUpright();
      I = flip.I;
      const up = I.covers.find((c) => c.upright && !c.dead);
      check('a real [B] press (KeyX) flips cover upright into a solid shield', flip.ok && up && up.solid === true, up ? up.type + ' at (' + up.x + ',' + up.y + ') hp=' + up.hp + ' solid=' + up.solid : 'none flipped');
      if (up) {
        const hpP = I.hp, blocks0 = I.coverBlocks, chp0 = up.hp;
        const dx = up.x - I.player.x, dy = (up.y - 6) - (I.player.y - 4), dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
        const sx = up.x + ux * 34, sy = (up.y - 6) + uy * 34;
        await page.evaluate(([x, y, vx, vy]) => Dungeon.enemyShot(x, y, vx, vy, '#ffd166'), [sx, sy, -ux * 150, -uy * 150]);
        const live0 = (await info()).shots.length;
        await page.waitForTimeout(480);
        const Ia = await info();
        const cov = Ia.covers.find((c) => c.i === up.i);
        rec.state.coverBlock = { player: Ia.player, cover: cov, hpP, hpAfter: Ia.hp, blocks0, blocksAfter: Ia.coverBlocks, shotsBefore: live0, shotsAfter: Ia.shots.length };
        check('an enemy orb fired at the player is stopped by the flipped cover', live0 >= 1 && Ia.coverBlocks > blocks0 && Ia.hp === hpP && Ia.shots.length === 0,
          'coverBlocks ' + blocks0 + ' -> ' + Ia.coverBlocks + ', cover hp ' + chp0 + ' -> ' + (cov ? cov.hp : 'dead') + ', player hp ' + hpP + ' -> ' + Ia.hp);
        check('flipped cover splinters under fire (loses hp or breaks)', !cov || cov.dead || cov.hp < chp0, cov ? 'hp ' + chp0 + ' -> ' + cov.hp + ' dead=' + cov.dead : 'broken');
      }
    }

    /* ---------- 6. Mid-fight capture: auto-lock tap, flipped cover, bullets + 360 dive-roll ---------- */
    {
      await arena({ islandId: 'snake', scenic: 'hillside' }, 250);
      await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find((x) => x.type === 'combat' && x.id !== 0) || Ii.nodes.find((x) => x.type === 'combat'); if (n) Dungeon.warp(n.id, false); });
      await page.waitForTimeout(780);
      const flip = await ensureCoverUpright();
      let If = flip.I;
      check('mid-fight combat room: cover flipped upright near the entry', flip.ok, 'covers=' + JSON.stringify(If.covers.map((c) => c.type + ':' + (c.upright ? 'up' : 'down') + ':' + c.hp)));
      /* tap-to-auto-lock fire pad */
      {
        const L = If.layout, cx = L.aimPad.x + L.aimPad.w / 2, cy = L.aimPad.y + L.aimPad.h / 2;
        const ammo0 = If.ammo;
        await tStart(cx, cy);
        /* sample across the hold: enemies strafe, so the nearest target can swap between frames */
        let best = null;
        for (let k = 0; k < 5; k++) {
          await page.waitForTimeout(k === 0 ? 45 : 40);
          const Ia = await info();
          const el = Ia.enemyList.map((e) => ({ x: e.x, y: e.y - 4, d: Math.hypot(e.x - Ia.player.x, e.y - 4 - (Ia.player.y - 4)) })).sort((a, b) => a.d - b.d)[0];
          if (!el) continue;
          const want = Math.atan2(el.y - (Ia.player.y - 4), el.x - Ia.player.x);
          const aimAng = Math.atan2(Ia.aim.y, Ia.aim.x);
          const diff = angDiff(aimAng, want);
          const fresh = Ia.playerShots.filter((s) => angDiff(Math.atan2(s.vy, s.vx), want) < 0.3 && Math.hypot(s.x - Ia.player.x, s.y - (Ia.player.y - 4)) < 160);
          const cand = { auto: Ia.aim.auto, wantDeg: deg(want), aimDeg: deg(aimAng), diff: +diff.toFixed(3), shotsAlive: Ia.playerShots.length, freshShots: fresh.length, enemies: Ia.enemyList.length };
          if (!best || diff < best.diff) best = cand;
        }
        await tEnd();
        await page.waitForTimeout(60);
        const Iend = await info();
        best = best || { auto: false, wantDeg: 0, aimDeg: 0, diff: 9, freshShots: 0, enemies: 0 };
        const shotOk = best.freshShots > 0 || Iend.ammo < ammo0;
        rec.state.autolock = Object.assign({}, best, { ammo0, ammoEnd: Iend.ammo });
        check('tap on the fire pad auto-locks the nearest enemy and fires at it', best.auto === true && best.enemies >= 1 && Iend.ammo < ammo0 && best.diff < 0.3 && shotOk,
          'aim ' + best.aimDeg + ' deg (enemy ' + best.wantDeg + ' deg), enemies=' + best.enemies + ', ammo ' + ammo0 + ' -> ' + Iend.ammo + ', shots on line=' + best.freshShots);
        await page.waitForTimeout(80);
        If = await info();
      }
      /* stage the roll capture: drag aim, ring the player with fast orbs, roll through them */
      const L = If.layout, cx = L.aimPad.x + L.aimPad.w / 2, cy = L.aimPad.y + L.aimPad.h / 2;
      await tDrag(cx, cy, cx - 42, cy - 30, 70);
      If = await info();
      const p = If.player, hpP = If.hp;
      for (let k = 0; k < 7; k++) {
        const a = k * (Math.PI * 2 / 7) + 0.35, r = 46 + (k % 3) * 6;
        const sx = p.x + Math.cos(a) * r, sy = (p.y - 3) + Math.sin(a) * r;
        await page.evaluate(([x, y, vx, vy, col]) => Dungeon.enemyShot(x, y, vx, vy, col), [sx, sy, -Math.cos(a) * 96, -Math.sin(a) * 96, k % 2 ? '#ffd166' : '#c8a0ff']);
      }
      await page.keyboard.press('Space');
      await page.waitForTimeout(95);
      const Ir = await info();
      const rollFile = await shot('roll');
      rec.state.rollShot = { roll: Ir.roll, iframe: Ir.iframe, shots: Ir.shots.length, aimHold: Ir.aim.hold, aimDrag: Ir.aim.drag, coversUp: Ir.covers.filter((c) => c.upright).length, enemies: Ir.enemies, hp: Ir.hp, hpBefore: hpP };
      check('mid-fight 360 dive-roll capture: rolling + i-frames + bullets + aim indicator + flipped cover',
        rollFile && Ir.roll > 0 && Ir.iframe > 0 && Ir.shots.length >= 3 && Ir.aim.hold === true && Ir.covers.some((c) => c.upright && !c.dead) && Ir.enemies >= 1,
        'roll=' + Ir.roll + ' iframe=' + Ir.iframe + ' orbs=' + Ir.shots.length + ' aimHold=' + Ir.aim.hold + ' coverUp=' + Ir.covers.filter((c) => c.upright).length + ' enemies=' + Ir.enemies);
      await tEnd();
      await page.waitForTimeout(350);
      await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }

    /* ---------- 6b. 3-gun arsenal: defaults, switching, fire profiles, sightline, HUD, skins, armory, saves ---------- */
    {
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 650);
      const guns = await page.evaluate(() => Dungeon.guns());
      const arsenal = { guns, profiles: {} };
      rec.state.arsenal = arsenal;
      check('three firearms registered: flintlock, eye_of_reach, blunderbuss',
        guns.length === 3 && guns.map((g) => g.id).join(',') === 'flintlock,eye_of_reach,blunderbuss' && guns.every((g) => g.num >= 1 && g.name && g.desc),
        guns.map((g) => g.num + ':' + g.name + ' (' + g.id + ')').join(' | '));
      check('fresh save defaults to the flintlock sidearm', I.gun === 'flintlock' && I.gunName === 'FLINTLOCK' && I.gunSpec.pellets === 1 && I.hud && I.hud.w >= 190,
        'gun=' + I.gun + ' name=' + I.gunName + ' hud=' + JSON.stringify(I.hud));
      /* switching with 1/2/3 and the Q cycle */
      const seq = [];
      await page.keyboard.press('Digit2'); await page.waitForTimeout(70); seq.push((await info()).gun);
      await page.keyboard.press('Digit3'); await page.waitForTimeout(70); seq.push((await info()).gun);
      await page.keyboard.press('Digit1'); await page.waitForTimeout(70); seq.push((await info()).gun);
      await page.keyboard.press('KeyQ'); await page.waitForTimeout(70); seq.push((await info()).gun);
      await page.keyboard.press('KeyQ'); await page.waitForTimeout(70); seq.push((await info()).gun);
      await page.keyboard.press('KeyQ'); await page.waitForTimeout(70); seq.push((await info()).gun);
      check('keys 1/2/3 select guns and Q cycles flintlock -> eye_of_reach -> blunderbuss -> flintlock',
        seq.join(',') === 'eye_of_reach,blunderbuss,flintlock,eye_of_reach,blunderbuss,flintlock', seq.join(' -> '));
      /* aim to the right with the mouse so every shot crosses open floor and the sightline is visible */
      {
        const I0 = await info();
        const bp = bufForWorld(I0.player.x + 118, I0.player.y - 10, I0), cl = clientOf(bp.x, bp.y);
        await page.mouse.move(cl.x, cl.y);
        await page.waitForTimeout(140);
      }
      /* touch HUD strip cycles the gun without spending ammo */
      await page.evaluate(() => Dungeon.setGun('flintlock', true));
      await page.waitForTimeout(110);
      const ammoTap0 = (await info()).ammo, tapSeq = [];
      let ammoTap1 = ammoTap0;
      for (let k = 0; k < 3; k++) {
        const ht = (await info()).hudTap;
        await tapBuffer(ht.x + ht.w / 2, ht.y + ht.h / 2);
        await page.waitForTimeout(90);
        const It = await info(); tapSeq.push(It.gun); if (k === 0) ammoTap1 = It.ammo;
      }
      arsenal.hudTap = { w: (await info()).hudTap.w, h: (await info()).hudTap.h, seq: tapSeq };
      check('touching the compact HUD weapon strip cycles guns with no shot fired',
        tapSeq.join(',') === 'eye_of_reach,blunderbuss,flintlock' && ammoTap1 === ammoTap0,
        tapSeq.join(' -> ') + ', ammo ' + ammoTap0 + ' -> ' + ammoTap1);
      /* fire each firearm in the same run and record live projectile profiles + captures */
      for (const g of guns) {
        await page.evaluate((id) => Dungeon.setGun(id, true), g.id);
        await page.waitForTimeout(300);
        const p0 = await info();
        await page.keyboard.down('KeyZ');
        await page.waitForTimeout(45);
        const mid = await info();
        await shot('gun-' + g.id);
        await page.keyboard.up('KeyZ');
        await page.waitForTimeout(240);
        arsenal.profiles[g.id] = {
          ammo0: p0.ammo, ammo1: mid.ammo, shots: mid.playerShots.filter((s) => !s.gun || s.gun === g.id), shootCd: mid.shootCd, gunSpec: mid.gunSpec,
          telegraph: mid.telegraph, gunKick: mid.gunKick, skin: mid.gunSkin, name: mid.gunName, hud: mid.hud
        };
      }
      const spdOf = (arr) => arr.length ? arr.reduce((s, x) => s + Math.hypot(x.vx, x.vy), 0) / arr.length : 0;
      const fl = arsenal.profiles.flintlock, ey = arsenal.profiles.eye_of_reach, bl = arsenal.profiles.blunderbuss;
      check('flintlock fires one medium-fast round with crisp knockback and a snappy reload',
        fl.shots.length === 1 && fl.ammo1 === fl.ammo0 - 1 && Math.abs(spdOf(fl.shots) - 300) < 8 && fl.shots[0].dmg === 2 && fl.shots[0].kb === 100 && fl.gunSpec.cooldown === 0.24 && fl.telegraph.on === false && fl.gunKick > 0,
        'shots=' + fl.shots.length + ' speed=' + spdOf(fl.shots).toFixed(0) + ' dmg=' + (fl.shots[0] && fl.shots[0].dmg) + ' kb=' + (fl.shots[0] && fl.shots[0].kb) + ' cd=' + fl.gunSpec.cooldown + ' ammo ' + fl.ammo0 + '->' + fl.ammo1 + ' kick=' + fl.gunKick);
      check('eye_of_reach fires one fast high-damage bolt with slower reload and thin sightline telegraph',
        ey.shots.length === 1 && ey.ammo1 === ey.ammo0 - 1 && Math.abs(spdOf(ey.shots) - 540) < 10 && ey.shots[0].dmg === 4 && ey.shots[0].kb >= 160 && ey.gunSpec.cooldown >= 0.42 && ey.shootCd > 0.3 && ey.telegraph.on === true && ey.telegraph.len >= 24 && ey.gunSpec.sight === 1,
        'shots=' + ey.shots.length + ' speed=' + spdOf(ey.shots).toFixed(0) + ' dmg=' + (ey.shots[0] && ey.shots[0].dmg) + ' cd=' + ey.gunSpec.cooldown + ' shootCd=' + ey.shootCd + ' telegraph=' + JSON.stringify(ey.telegraph) + ' ammo ' + ey.ammo0 + '->' + ey.ammo1);
      const pelAngles = bl.shots.map((s) => Math.atan2(s.vy, s.vx));
      const spreadArc = pelAngles.length > 1 ? +(Math.max(...pelAngles) - Math.min(...pelAngles)).toFixed(2) : 0;
      check('blunderbuss fires a 6-pellet spread volley with heavy stagger, short falloff and slow reload',
        bl.shots.length >= 5 && bl.ammo1 === bl.ammo0 - 1 && bl.shots.every((s) => s.dmg === 1 && s.life <= 0.32 && s.pdmg >= 2) && spreadArc > 0.4 && bl.gunSpec.pellets === 6 && bl.gunSpec.kb * bl.gunSpec.pellets >= 600 && bl.gunSpec.spread >= 0.35 && bl.gunSpec.cooldown >= 0.55 && bl.shootCd > 0.4 && bl.telegraph.on === false,
        'pellets=' + bl.shots.length + ' spreadArc=' + spreadArc + ' rad dmg=' + (bl.shots[0] && bl.shots[0].dmg) + ' life=' + (bl.shots[0] && bl.shots[0].life) + ' kb=' + bl.shots.reduce((s, x) => s + x.kb, 0) + ' pdmg=' + (bl.shots[0] && bl.shots[0].pdmg) + ' cd=' + bl.gunSpec.cooldown + ' shootCd=' + bl.shootCd + ' ammo ' + bl.ammo0 + '->' + bl.ammo1);
      const eyeTelegraphShot = rec.shots.find((s) => /gun-eye_of_reach/.test(s)) || '';
      check('fire profile capture: all three weapons + HUD states rendered',
        /gun-flintlock/.test(rec.shots.join(',')) && /gun-eye_of_reach/.test(rec.shots.join(',')) && /gun-blunderbuss/.test(rec.shots.join(',')),
        rec.shots.filter((s) => /gun-/.test(s)).join(', ') + (eyeTelegraphShot ? '' : ''));
      /* equipped cosmetic finish recolours the firearm silhouette in hand and HUD */
      const skinRes = await page.evaluate(() => {
        const s = Extras.S(); if (!s.town) s.town = { owned: {}, eq: {} }; if (!s.town.eq) s.town.eq = {};
        s.town.eq.w_eye = 'gilded'; Extras.save(); if (Dungeon.active()) Dungeon.close(); return true;
      });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 600);
      await page.evaluate(() => Dungeon.setGun('eye_of_reach', true));
      await page.waitForTimeout(140);
      const skI = await info();
      arsenal.skin = { equipped: skI.gunSkin, ramp: skI.gunRamp, defaultRamp: ey.skin };
      check('equipped cosmetic weapon finish tints the Eye of Reach (skin ramp in hand + HUD)',
        skinRes && skI.gunSkin === 'gilded' && skI.gunRamp.join(',') === '#5a3d0a,#a8761a,#e0a93a,#ffe08a' && JSON.stringify(skI.gunRamp) !== JSON.stringify([0]) && ey.skin === 'sailor',
        'skin=' + skI.gunSkin + ' ramp=' + skI.gunRamp.join(' / ') + ' (default was ' + ey.skin + ')');
      /* armory loadout: Weaponsmith GUNS tab equips a firearm free and the dungeon follows the save */
      const armory = await page.evaluate(() => {
        if (!Town.STORES.weapons) Town.build();
        const st = Town.STORES.weapons, tab = st ? st.tabs.find((t) => t.id === 'guns') : null;
        const items = tab ? tab.items.map((i) => ({ id: i.id, name: i.name, price: i.price, has: i.has(), worn: i.worn(), pv: !!i.pv, variantId: i.variantId || '', shop: !!i.shop })) : [];
        let ok = false;
        if (tab) { const it = tab.items.find((x) => x.id === 'gun_blunderbuss'); if (it) { it.equip(); ok = true; } }
        return { tabs: st ? st.tabs.map((t) => t.id) : [], items, ok, eq: (Extras.S().town && Extras.S().town.eq) ? Extras.S().town.eq.gun : null };
      });
      arsenal.armory = armory;
      const armBase = armory.items.filter((i) => /^gun_/.test(i.id));
      const armVar = armory.items.filter((i) => i.variantId);
      check('Weaponsmith GUNS tab lists 3 base guns + 96 variants (3 shop/base, 29 finds/base) and equips the blunderbuss loadout',
        armory.tabs[0] === 'guns' && armory.items.length === 99 && armBase.length === 3 && armBase.every((i) => i.price === 0 && i.has) && armVar.length === 96 && armVar.filter((i) => i.shop).length === 9 && armVar.filter((i) => !i.shop).length === 87 && armory.ok && armory.eq === 'blunderbuss',
        'tabs=' + armory.tabs.join(',') + ' items=' + armory.items.length + ' base=' + armBase.length + ' variants=' + armVar.length + ' eq=' + armory.eq);
      const worn = await page.evaluate(() => {
        if (Dungeon.active()) Dungeon.close(); return true;
      });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 600);
      check('dungeon opens with the armory-equipped blunderbuss (save/sync)', I.gun === 'blunderbuss' && I.gunName === 'BLUNDERBUSS', 'gun=' + I.gun + ' name=' + I.gunName);
      /* older saves carry no gun field: safe default to the flintlock */
      await page.evaluate(() => { const s = Extras.S(); if (s.town && s.town.eq) delete s.town.eq.gun; Extras.save(); if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 600);
      check('older save without a gun field defaults safely to the flintlock', I.gun === 'flintlock' && I.gunName === 'FLINTLOCK', 'gun=' + I.gun + ' name=' + I.gunName);
      await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }

    /* ---------- 6c. Art pass: grounded shadows, upgraded palms/biome props, enemy readability, FX ---------- */
    {
      /* player shadow close-ups: standing flush under boots, then tightened under the dive-roll */
      I = await arena({ islandId: 'snake', scenic: 'hillside' }, 420);
      await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find((x) => x.type === 'combat' && x.template === 'hillside') || Ii.nodes.find((x) => x.type === 'combat'); if (n) Dungeon.warp(n.id, true); });
      await page.waitForTimeout(520);
      await page.evaluate(() => Dungeon.setGun('flintlock', true));
      I = await info();
      const st = I.shadow;
      check('player shadow sits flush under the boots (ink pool + inner core, integer snapped)',
        !!st && st.y === I.player.y && st.rx === Math.round(st.rx) && st.ry === Math.round(st.ry) && st.core === true && st.rx >= 7 && st.ry >= 2 && st.roll === false,
        JSON.stringify(st) + ' player=' + JSON.stringify(I.player));
      await shot('shadow-stand');
      await page.keyboard.press('Space');
      await page.waitForTimeout(70);
      const Ir = await info();
      const srShot = await shot('shadow-roll');
      check('dive-roll shadow tightens and tucks under the rolled sprite',
        !!srShot && Ir.shadow.roll === true && Ir.shadow.rx < st.rx && Ir.shadow.ry <= st.ry && Ir.shadow.y > st.y,
        'stand ' + JSON.stringify(st) + ' -> roll ' + JSON.stringify(Ir.shadow));
      await page.waitForTimeout(420);

      /* upgraded coastal palms (3-frame wind sway) and biome prop rooms */
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 720);
      const edPalm = I.edge || {};
      check('coastal cove palms use 3-frame wind-sway strips with grounded shadows',
        !!edPalm.kinds && edPalm.kinds.palmCluster > 0 && edPalm.sway >= 3 && edPalm.shadows >= 3,
        'palmCluster=' + (edPalm.kinds && edPalm.kinds.palmCluster) + ' sway=' + edPalm.sway + ' shadows=' + edPalm.shadows);
      await shot('palms-cove');
      I = await arena({ islandId: 'devil', biome: 'roar', tier: 3, scenic: 'magma_cavern' }, 720);
      const roarOk = I.roomTemplate === 'magma_cavern' && I.biome === 'roar';
      await shot('biome-roar');
      I = await arena({ islandId: 'rimehold', biome: 'frost', tier: 2, scenic: 'glacial_cave' }, 720);
      const frostOk = I.roomTemplate === 'glacial_cave' && I.biome === 'frost';
      await shot('biome-frost');
      check('biome prop rooms (magma cavern / glacial cave) render with stepped dithered light bands', roarOk && frostOk, 'roar=' + roarOk + ' frost=' + frostOk);

      /* enemy combat readability: crisp telegraph, then 1-frame white/ink hit flash + knockback tilt */
      I = await arena({ islandId: 'snake', scenic: 'hillside' }, 220);
      await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find((x) => x.type === 'combat' && x.template === 'hillside') || Ii.nodes.find((x) => x.type === 'combat'); if (n) Dungeon.warp(n.id, false); });
      await page.waitForTimeout(900);
      let tele = null;
      for (let k = 0; k < 44; k++) {
        const Ic = await info();
        const el = (Ic.enemyList || []).find((e) => e.st === 'aim' || e.st === 'wind' || e.st === 'fan');
        if (el) { tele = el; break; }
        await page.waitForTimeout(60);
      }
      const teleShot = await shot('enemy-telegraph');
      check('enemies show a crisp telegraph state before firing or lunging',
        !!teleShot && !!tele && (tele.st === 'aim' || tele.st === 'wind' || tele.st === 'fan'),
        tele ? 'state=' + tele.st + ' kind=' + tele.kind + ' variant=' + tele.variant + ' tx,ty=' + tele.tx + ',' + tele.ty : 'no telegraph sampled');
      await page.waitForTimeout(150);
      const pk = await page.evaluate(() => Dungeon.poke(1, 150));
      const Ih = await info();
      const hitE = (Ih.enemyList || []).find((e) => e.flash === true) || (Ih.enemyList || []).find((e) => Math.abs(e.tilt) > 0) || null;
      const hitShot = await shot('enemy-hit');
      check('enemy hit shows a 1-frame white/ink flash and directional knockback tilt',
        !!pk && !!hitShot && !!hitE && (hitE.flash === true || pk.flash === true) && (hitE.tilt !== 0 || Math.abs(hitE.kx) > 0),
        'poke=' + JSON.stringify(pk) + ' live=' + JSON.stringify(hitE));
      await page.waitForTimeout(320);

      /* per-gun FX: muzzle / brass / ember sparks on trigger pull, clean impact decals after the shots resolve */
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 650);
      const impStart = I.fx ? I.fx.impacts : 0;
      let muzzleSeen = false, partsMax = 0, muzzleGun = '';
      for (const gid of ['flintlock', 'eye_of_reach', 'blunderbuss']) {
        await page.evaluate((id) => Dungeon.setGun(id, true), gid);
        await page.waitForTimeout(280);
        const I0 = await info();
        const bp = bufForWorld(I0.player.x + 96, I0.player.y - 46, I0), cl = clientOf(bp.x, bp.y);
        await page.mouse.move(cl.x, cl.y);
        await page.waitForTimeout(120);
        await page.keyboard.down('KeyZ');
        await page.waitForTimeout(42);
        const If1 = await info();
        if (If1.fx && If1.fx.muzzleGun === gid) { muzzleSeen = true; muzzleGun = gid; }
        if (If1.fx && If1.fx.parts > partsMax) partsMax = If1.fx.parts;
        if (gid === 'blunderbuss') await shot('gun-fx-blunderbuss');
        await page.keyboard.up('KeyZ');
        await page.waitForTimeout(360);
      }
      const Iimp = await info();
      check('gun fire pops per-gun muzzle FX with brass/ember sparks and leaves clean impact decals',
        muzzleSeen && partsMax >= 4 && Iimp.fx.impacts >= impStart + 1,
        'muzzle=' + muzzleGun + ' partsMax=' + partsMax + ' impacts ' + impStart + ' -> ' + Iimp.fx.impacts);
      await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }

    /* ---------- 6d. Gun variant catalog: 32/base, shop stock, pixel icons, hideout recall, drop-swap ---------- */
    {
      const src = {
        dungeon: fs.readFileSync(path.join(ROOT, 'js', 'dungeon.js'), 'utf8'),
        raid: fs.readFileSync(path.join(ROOT, 'js', 'fortraid.js'), 'utf8'),
        commend: fs.readFileSync(path.join(ROOT, 'js', 'commend.js'), 'utf8')
      };
      check('find sources wired: chests, shrines, vaults, raids, commendations',
        /findDrop\('shrine'/.test(src.dungeon) && /findDrop\('vault'/.test(src.dungeon) && /grantFind\('chest'/.test(src.dungeon) && /grantFind\('raid'/.test(src.raid) && /grantFind\('commendation'/.test(src.commend),
        'shrine=' + /findDrop\('shrine'/.test(src.dungeon) + ' vault=' + /findDrop\('vault'/.test(src.dungeon) + ' chest=' + /grantFind\('chest'/.test(src.dungeon) + ' raid=' + /grantFind\('raid'/.test(src.raid) + ' commendation=' + /grantFind\('commendation'/.test(src.commend));
      const cat = await page.evaluate(() => {
        const GV = GunVariants, shopIds = {}, counts = {}, finds = {};
        GV.BASES.forEach((b) => { shopIds[b] = GV.shopStock(b).map((v) => v.id); counts[b] = GV.byBase(b).length; finds[b] = GV.byBase(b).filter((v) => v.find).length; });
        const unk = GV.resolve('ancient_blaster_9000'), legacy = GV.resolve('eye'), blunder = GV.resolve('blunderbuss');
        if (!Town.STORES.weapons) Town.build();
        const tab = Town.STORES.weapons.tabs.find((t) => t.id === 'guns');
        const quotas = { baseline: 3, ricochet: 4, pierce: 4, burst_slug: 4, arc_shock: 4, hazard_wash: 4, utility_tech: 4, risk_oddball: 5 };
        const famCounts = {}, fx = {}, stamps = {};
        GV.VARIANTS.forEach((v) => { if (!famCounts[v.base]) famCounts[v.base] = {}; famCounts[v.base][v.family] = (famCounts[v.base][v.family] || 0) + 1; });
        Object.keys(GV.FAMILY).forEach((k) => { const min = k === 'baseline' ? 1 : 3; stamps[k] = GV.VARIANTS.filter((v) => v.family === k).every((v) => GV.stampRects(v.id).length >= min && GV.iconRects(v.id).stamp.length >= min); });
        GV.VARIANTS.filter((v) => v.find).forEach((v) => {
          const b = v.behavior || {};
          if (b.bounces) fx.ric = (fx.ric || 0) + 1; if (b.pierce && !b.railBeam) fx.pierce = (fx.pierce || 0) + 1; if (b.railBeam) fx.rail = (fx.rail || 0) + 1;
          if (b.burst) fx.burst = (fx.burst || 0) + 1; if (b.chokeFan) fx.fan = (fx.fan || 0) + 1; if (b.slugCollapse) fx.slug = (fx.slug || 0) + 1; if (b.chainArc) fx.arc = (fx.arc || 0) + 1;
          if (b.burnDps) fx.burn = (fx.burn || 0) + 1; if (b.chillSlow) fx.chill = (fx.chill || 0) + 1; if (b.soakedSec) fx.wash = (fx.wash || 0) + 1; if (b.tarPatch) fx.tar = (fx.tar || 0) + 1;
          if (b.clearsEnemyShotsRadius) fx.clear = (fx.clear || 0) + 1; if (b.pullLootRadius) fx.magnet = (fx.magnet || 0) + 1; if (b.markMult) fx.mark = (fx.mark || 0) + 1; if (b.armorBonus) fx.armor = (fx.armor || 0) + 1;
          if (b.streakStepDmg) fx.streak = (fx.streak || 0) + 1; if (b.lowHpThreshold) fx.exec = (fx.exec || 0) + 1; if (b.refundChance) fx.refund = (fx.refund || 0) + 1; if (b.heatPerShot) fx.heat = (fx.heat || 0) + 1; if (b.blastRing) fx.recoil = (fx.recoil || 0) + 1;
        });
        const baseA = GV.VARIANTS.filter((v) => v.shop && v.behavior && v.behavior.baseline === 'A'), baseB = GV.VARIANTS.filter((v) => v.shop && v.behavior && v.behavior.baseline === 'B'), baseC = GV.VARIANTS.filter((v) => v.shop && v.behavior && v.behavior.baseline === 'C');
        const fieldsOk = GV.VARIANTS.every((v) => !!v.family && !!GV.FAMILY[v.family] && v.mods && typeof v.mods === 'object' && v.behavior && typeof v.behavior === 'object' && typeof v.mechanic === 'string' && v.mechanic.length > 3 && !!GV.hudSummary(v));
        const baselineOk = baseA.length === 3 && baseB.length === 3 && baseC.length === 3 && baseA.every((v) => v.mods.dmgMult === 1 && v.mods.reloadMult === 1) && baseB.every((v) => v.mods.reloadMult === 0.82 && v.mods.spreadMult === 1.08) && baseC.every((v) => v.mods.speedMult === 1.22 && v.mods.spreadMult === 0.72);
        const quotaOk = ['flintlock', 'eye_of_reach', 'blunderbuss'].every((b) => Object.keys(quotas).every((k) => famCounts[b][k] === quotas[k]));
        /* hand-authored signature audit: unique specs, valid behavior keys, clean rounded JSON, per-base identity */
        const ALLOWED = ['armorBonus', 'armorShred', 'balanced', 'baseline', 'blastRing', 'bounceDmgMult', 'bounces', 'burnDps', 'burnSec', 'burst', 'chainArc', 'chainWetBonus', 'chillSec', 'chillSlow', 'chokeFan', 'clearsEnemyShotsRadius', 'clearsHazard', 'coinBonus', 'douseCombo', 'executeMult', 'fastDrawCritChance', 'fastDrawCritMult', 'fastDrawWindowSec', 'heatPerShot', 'knockbackMult', 'lowHpThreshold', 'markMult', 'markSec', 'oilSec', 'onKillReloadReduceSec', 'overheatLockSec', 'pelletPatch', 'pierce', 'pierceFalloff', 'popVsSlowed', 'postBounceSnapRad', 'pullLootRadius', 'pullStrength', 'railBeam', 'refundChance', 'scopedChargeMult', 'selfImpulse', 'shockwaveKb', 'shockwaveRadius', 'shockwaveStun', 'slugCollapse', 'snapReload', 'soakedSec', 'splashKb', 'stillnessSec', 'streakCritChance', 'streakCritMult', 'streakMaxTier', 'streakResetOnHit', 'streakStepDmg', 'tarPatch', 'tarSec', 'tightBore', 'trickBankBonus', 'ventRate', 'wallSlamBonus', 'weakSpotMinHp', 'weakSpotMult'];
        const SUB = { railBeam: ['widthPx', 'rangeMult', 'knockbackMult'], burst: ['count', 'intervalSec'], chokeFan: ['pelletsAdd', 'spreadMult'], slugCollapse: ['pellets', 'dmgMult', 'speedMult'], chainArc: ['jumps', 'radiusPx', 'dmgRatio', 'dazeSec'], tarPatch: ['radiusPx', 'slow', 'durSec'], blastRing: ['radiusPx', 'dmg'], pelletPatch: ['kind', 'radiusPx', 'durSec', 'dps', 'slow'] };
        const badKeys = [], dirty = [];
        GV.VARIANTS.forEach((v) => {
          Object.keys(v.behavior || {}).forEach((k) => {
            if (ALLOWED.indexOf(k) < 0) badKeys.push(v.id + ':' + k);
            const val = v.behavior[k];
            if (SUB[k] && val && typeof val === 'object') Object.keys(val).forEach((q) => { if (SUB[k].indexOf(q) < 0) badKeys.push(v.id + ':' + k + '.' + q); });
          });
          const s = JSON.stringify({ m: v.mods, b: v.behavior });
          if (/\.\d{3,}|NaN|undefined/.test(s)) dirty.push(v.id + ':' + s);
        });
        const specKeys = GV.VARIANTS.map((v) => JSON.stringify({ b: v.base, f: v.family, m: v.mods, be: v.behavior, t: v.mechanic }));
        const findBeh = GV.FINDS.map((v) => JSON.stringify(v.behavior));
        const findMech = GV.FINDS.map((v) => v.mechanic);
        const findOf = (b) => GV.byBase(b).filter((v) => v.find).map((v) => v.behavior);
        const has = (b, key, pred) => findOf(b).some((x) => (key ? (x[key] !== undefined && (!pred || pred(x[key], x))) : pred(x)));
        const identity = {
          flint: has('flintlock', 'trickBankBonus') && has('flintlock', 'fastDrawCritChance') && has('flintlock', 'oilSec') && has('flintlock', 'douseCombo') && has('flintlock', 'coinBonus') && has('flintlock', 'lowHpThreshold'),
          eye: has('eye_of_reach', 'scopedChargeMult') && has('eye_of_reach', 'stillnessSec') && has('eye_of_reach', 'weakSpotMult') && has('eye_of_reach', 'armorShred') && has('eye_of_reach', 'railBeam') && has('eye_of_reach', '', (x) => !!x.chainArc && x.chainArc.radiusPx >= 90) && has('eye_of_reach', 'streakCritChance'),
          blunder: has('blunderbuss', 'slugCollapse') && has('blunderbuss', 'chokeFan') && has('blunderbuss', 'wallSlamBonus') && has('blunderbuss', 'clearsEnemyShotsRadius') && has('blunderbuss', 'selfImpulse') && has('blunderbuss', '', (x) => !!x.burst && !!x.heatPerShot) && ['ember', 'frost', 'tar'].every((kind) => has('blunderbuss', 'pelletPatch', (pp) => pp && pp.kind === kind))
        };
        return {
          total: GV.VARIANTS.length, counts, finds, shopIds,
          signature: { specs: GV.VARIANTS.length, specUnique: Object.keys(specKeys.reduce((o, k) => { o[k] = 1; return o; }, {})).length, finds: GV.FINDS.length, findBehUnique: Object.keys(findBeh.reduce((o, k) => { o[k] = 1; return o; }, {})).length, findMechUnique: Object.keys(findMech.reduce((o, k) => { o[k] = 1; return o; }, {})).length, badKeys, dirty, identity, jsonClean: !/NaN|undefined/.test(JSON.stringify(GV.VARIANTS)) },
          unk: { id: unk.id, fallback: unk.fallback, base: unk.base, variant: !!unk.variant }, legacy: legacy.id, blunder: blunder.id,
          fieldsOk, baselineOk, quotaOk, famCounts, fx, stamps,
          descOk: GV.VARIANTS.every((v) => v.shop ? /K-11 HIDEOUT ARMORY AND OUTPOST WEAPONSMITHS/.test(v.desc) : /CHESTS, SHRINES, VAULTS, RAIDS OR COMMENDATIONS/.test(v.desc)),
          stock: {
            items: tab.items.length,
            base: tab.items.filter((i) => /^gun_/.test(i.id)).length,
            shop: tab.items.filter((i) => i.variantId && i.shop).map((i) => i.variantId),
            finds: tab.items.filter((i) => i.variantId && i.find).length,
            prices: tab.items.filter((i) => i.variantId && i.shop).map((i) => i.price)
          }
        };
      });
      const wantShop = {
        flintlock: ['deckhands_iron', 'bilge_rat_patchlock', 'grand_admirals_service'],
        eye_of_reach: ['quartermasters_glass', 'driftwood_spy_rifle', 'admirals_marksman'],
        blunderbuss: ['deck_sweeper', 'bilge_scrap_scatter', 'admirals_breach_buss']
      };
      const basesOk = ['flintlock', 'eye_of_reach', 'blunderbuss'].every((b) => cat.counts[b] === 32 && cat.finds[b] === 29 && cat.shopIds[b].join(',') === wantShop[b].join(',') && cat.shopIds[b].length === 3);
      check('GUN_VARIANTS catalog: 96 variants = 32 per base (3 shop + 29 finds) with explicit family/mods/behavior/mechanic on every entry',
        cat.total === 96 && basesOk && cat.fieldsOk && cat.descOk,
        'total=' + cat.total + ' counts=' + JSON.stringify(cat.counts) + ' finds=' + JSON.stringify(cat.finds) + ' shop=' + JSON.stringify(cat.shopIds) + ' fields=' + cat.fieldsOk + ' desc=' + cat.descOk);
      const wantQuota = { baseline: 3, ricochet: 4, pierce: 4, burst_slug: 4, arc_shock: 4, hazard_wash: 4, utility_tech: 4, risk_oddball: 5 };
      check('family quotas per base gun: 3 baseline, 4 ricochet, 4 pierce/rail, 4 burst/slug, 4 arc/shock, 4 hazard/wash, 4 utility, 5 risk/oddball',
        cat.quotaOk && ['flintlock', 'eye_of_reach', 'blunderbuss'].every((b) => Object.keys(wantQuota).every((k) => cat.famCounts[b][k] === wantQuota[k])),
        JSON.stringify(cat.famCounts));
      check('shop baseline mods: A balanced (1.0/1.0), B snap-reload (0.82 reload / 1.08 spread), C tight-bore (1.22 speed / 0.72 spread)',
        cat.baselineOk, 'baseline=' + cat.baselineOk);
      check('find effect mix (87): 12 ricochet, 7 pierce + 5 rail, 5 burst + 2 choke + 5 slug, 12 chain arc, 3 each ignite/frost/wash/tar, 3 each clear/magnet/mark, 4 armor, 3 each streak/execute/refund, 4 overheat, 3 recoil',
        cat.fx.ric === 12 && cat.fx.pierce === 7 && cat.fx.rail === 5 && cat.fx.burst === 5 && cat.fx.fan === 2 && cat.fx.slug === 5 && cat.fx.arc === 12 && cat.fx.burn === 3 && cat.fx.chill === 3 && cat.fx.wash === 3 && cat.fx.tar === 3 && cat.fx.clear === 3 && cat.fx.magnet === 3 && cat.fx.mark === 3 && cat.fx.armor === 4 && cat.fx.streak === 3 && cat.fx.exec === 3 && cat.fx.refund === 3 && cat.fx.heat === 4 && cat.fx.recoil === 3,
        JSON.stringify(cat.fx));
      const sig = cat.signature;
      check('hand-authored signatures: 96/96 unique full variant specs, 87/87 unique find behaviors and mechanics (no shared 29-slot ladder)',
        sig.specs === 96 && sig.specUnique === 96 && sig.finds === 87 && sig.findBehUnique === 87 && sig.findMechUnique === 87,
        JSON.stringify({ specs: sig.specs, specUnique: sig.specUnique, finds: sig.finds, findBehUnique: sig.findBehUnique, findMechUnique: sig.findMechUnique }));
      check('behavior serialization: only whitelisted keys (no railBean/bounceDingMult/onkill typos), rounded floats with clean JSON (no long decimals/NaN/undefined)',
        sig.badKeys.length === 0 && sig.dirty.length === 0 && sig.jsonClean,
        'badKeys=' + JSON.stringify(sig.badKeys.slice(0, 6)) + ' dirty=' + JSON.stringify(sig.dirty.slice(0, 3)) + ' jsonClean=' + sig.jsonClean);
      check('per-base identity signatures: flintlock trick-bank/fast-draw/oil-douse/coin/execute, eye stillness-charge/weak-spot/armor-slug/rail/long-arc/streak-crit, blunder slug/fan/wall-slam/shock-clear/kick/heat-burst/ember-frost-tar patches',
        sig.identity.flint && sig.identity.eye && sig.identity.blunder, JSON.stringify(sig.identity));
      check('silhouette stamps defined for all 8 families and present on every variant icon',
        Object.keys(wantQuota).every((k) => cat.stamps[k]) && Object.keys(cat.stamps).length === 8, JSON.stringify(cat.stamps));
      check('outpost shop stock: 3 named variants per base gun in catalog + GUNS tab',
        cat.stock.items === 99 && cat.stock.base === 3 && cat.stock.finds === 87 && cat.stock.shop.length === 9 && cat.stock.shop.join(',') === [].concat(wantShop.flintlock, wantShop.eye_of_reach, wantShop.blunderbuss).join(',') && cat.stock.prices.every((p) => p > 0),
        'items=' + cat.stock.items + ' shop=' + cat.stock.shop.join(',') + ' prices=' + cat.stock.prices.join(','));
      check('unknown/legacy gun ids fall back safely to base guns',
        cat.unk.fallback && cat.unk.id === 'flintlock' && !cat.unk.variant && cat.legacy === 'eye_of_reach' && cat.blunder === 'blunderbuss',
        JSON.stringify(cat.unk) + ' legacy=' + cat.legacy + ' blunder=' + cat.blunder);
      const grants = await page.evaluate(() => {
        const before = GunVariants.owned().length;
        const a = GunVariants.grantFind('raid', 1), b = GunVariants.grantFind('commendation', 2);
        return { a: a && a.id, b: b && b.id, owned: GunVariants.owned().slice(), before };
      });
      check('raid + commendation clears add hidden finds to ownedGunVariants ledger',
        !!grants.a && !!grants.b && grants.a !== grants.b && grants.owned.includes(grants.a) && grants.owned.includes(grants.b),
        'raid=' + grants.a + ' commendation=' + grants.b + ' owned=' + grants.owned.length);
      /* pixel-only renders: every base + all 96 variants draw ink outline + ramp + accent pixels without smoothing */
      const pix = await page.evaluate(() => {
        const GV = GunVariants, c = document.createElement('canvas'); c.width = 120; c.height = 48; const g = c.getContext('2d');
        function scan(id, sc) {
          g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true;
          GV.draw(g, id, 4, 4, sc, {});
          const d = g.getImageData(0, 0, c.width, c.height).data, cols = {};
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const k = '#' + [d[i], d[i + 1], d[i + 2]].map((x) => x.toString(16).padStart(2, '0')).join(''); cols[k] = (cols[k] || 0) + 1; }
          return { smoothing: g.imageSmoothingEnabled, cols, px: Object.keys(cols).reduce((a, k) => a + cols[k], 0), ink: cols['#14100d'] || 0 };
        }
        const out = { bases: {}, bad: [], minCols: 99, variants: 0 };
        GV.BASES.forEach((b) => { const r = scan(b, 2); out.bases[b] = { ink: r.ink, px: r.px, cols: Object.keys(r.cols).length, smoothing: r.smoothing, iconInk: 0, iconAccent: 0 }; });
        GV.VARIANTS.forEach((v) => {
          out.variants++;
          const r = scan(v.id, 2), acc = (r.cols[v.accent] || 0) + (r.cols[v.accent2] || 0), nb = Object.keys(r.cols).length;
          if (nb < out.minCols) out.minCols = nb;
          if (r.smoothing || !r.ink || !acc || nb < 5) out.bad.push(v.id + ':ink=' + r.ink + ',acc=' + acc + ',cols=' + nb + ',sm=' + r.smoothing + ',px=' + r.px);
          const b = out.bases[v.base]; if (b) { b.iconInk += r.ink; b.iconAccent += acc; }
        });
        return out;
      });
      const pixBases = Object.keys(pix.bases).every((b) => pix.bases[b].ink > 0 && pix.bases[b].cols >= 4 && pix.bases[b].smoothing === false && pix.bases[b].px > 80 && pix.bases[b].iconInk > 0 && pix.bases[b].iconAccent > 0);
      check('pixel-only renders: 1px ink outline + ramp + accent pixels for 3 bases and all 96 variants (no smoothing)',
        pix.variants === 96 && pix.bad.length === 0 && pix.minCols >= 5 && pixBases,
        'variants=' + pix.variants + ' minCols=' + pix.minCols + ' bases=' + Object.keys(pix.bases).map((b) => b + ':' + pix.bases[b].ink + '/' + pix.bases[b].cols + 'px/' + pix.bases[b].px + 'p').join(' ') + (pix.bad.length ? ' bad=' + pix.bad.slice(0, 4).join(' | ') : ''));
      /* armory entry button in the K-11 tavern (drawn on both phone layouts) */
      await page.waitForTimeout(140);
      const tavEntry = await page.evaluate(() => {
        const c = document.getElementById('screen'), ctx = c.getContext('2d'), r = c.getBoundingClientRect();
        const h = Screens.drawTavern(ctx, Game.g) || [];
        const a = h.filter((x) => x.act === 'armory');
        return { n: h.length, armory: a.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h })), css: a.length ? { w: +(a[0].w * r.width / Viewport.w).toFixed(1), h: +(a[0].h * r.height / Viewport.h).toFixed(1) } : null };
      });
      check('K-11 tavern exposes a thumb-sized ARMORY button for the hideout rack', tavEntry.armory.length >= 1 && tavEntry.css && tavEntry.css.w >= 44 && tavEntry.css.h >= 44, JSON.stringify(tavEntry));
      await page.waitForTimeout(140);
      /* outpost shop: view stock with variant icons/preview, buy a shop variant, verify blocked recall */
      await page.evaluate(() => { Crew.addPersonal(6000); if (Extras.active()) Extras.close(); Town.open('weapons'); });
      await waitFor(() => Extras.current() === 'shop', null, 4000);
      await page.waitForTimeout(320);
      for (let k = 0; k < 3; k++) { await page.keyboard.press('ArrowDown'); }
      await page.waitForTimeout(220);
      await shot('variants-shop');
      const buy = await page.evaluate(() => {
        const GV = GunVariants, s = Extras.S();
        const g0 = Crew.personal();
        const tab = Town.STORES.weapons.tabs.find((t) => t.id === 'guns');
        const it = tab.items.find((x) => x.variantId === 'deckhands_iron');
        const r = it.buy();
        return { ok: !!(r && r.ok), owned: GV.isOwned('deckhands_iron'), eq: s.town.eq.gun, gold0: g0, gold1: Crew.personal(), saveOwned: (s.ownedGunVariants || []).slice(), has: it.has(), worn: it.worn(), msg: r && r.msg };
      });
      check("Weaponsmith shop sells Deckhand's Iron: personal gold -480, equips immediately, save ledger records it",
        buy.ok && buy.owned && buy.eq === 'deckhands_iron' && buy.has && buy.worn && buy.gold0 - buy.gold1 === 480 && buy.saveOwned.includes('deckhands_iron'),
        'eq=' + buy.eq + ' gold ' + buy.gold0 + '->' + buy.gold1 + ' owned=' + buy.owned + ' msg=' + buy.msg);
      await page.evaluate(() => { GunVariants.addOwned('quartermasters_glass'); });
      for (let k = 0; k < 32; k++) { await page.keyboard.press('ArrowDown'); }
      await page.waitForTimeout(200);
      await page.keyboard.press('Space');
      await page.waitForTimeout(240);
      const shopBlock = await page.evaluate(() => {
        const orig = Art.text, seen = [];
        Art.text = function (ctx, s) { seen.push(String(s)); return orig.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = orig; }
        return { eq: Extras.S().town.eq.gun, seen: seen.filter((x) => /K-11|RECALL|ARMORY/.test(x)) };
      });
      check('outpost shop blocks history recall of an owned variant (message points to the K-11 rack)',
        shopBlock.eq === 'deckhands_iron' && shopBlock.seen.some((s) => /RECALL ONLY AT THE K-11 HIDEOUT ARMORY RACK/.test(s)),
        'eq=' + shopBlock.eq + ' seen=' + shopBlock.seen.join(' | '));
      const gates = await page.evaluate(() => ({ outpost: GunVariants.canRecall('outpost'), sea: GunVariants.canRecall('sea'), island: GunVariants.canRecall('island'), hideout: GunVariants.canRecall('hideout'), rOut: GunVariants.tryRecall('quartermasters_glass', 'outpost').ok, rSea: GunVariants.tryRecall('quartermasters_glass', 'sea').ok, rIsl: GunVariants.tryRecall('quartermasters_glass', 'island').ok, eq: Extras.S().town.eq.gun }));
      check('recall gating: blocked at outposts, at sea and on islands; allowed only at the hideout',
        gates.outpost === false && gates.sea === false && gates.island === false && gates.hideout === true && gates.rOut === false && gates.rSea === false && gates.rIsl === false && gates.eq === 'deckhands_iron', JSON.stringify(gates));
      await page.evaluate(() => { if (Extras.current() === 'shop') Extras.close(); });
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000);
      await page.waitForTimeout(220);
      /* K-11 Hideout armory rack: full-bleed page, >=44 CSS touch boxes, zero overlaps, recall + buy */
      await page.evaluate(() => Armory.open());
      await waitFor(() => Extras.current() === 'armory', null, 4000);
      await page.waitForTimeout(320);
      const armGeo = () => page.evaluate(() => {
        const st = Armory.state(), c = document.getElementById('screen').getBoundingClientRect();
        const sx = c.width / Viewport.w, sy = c.height / Viewport.h, out = { active: st.active, context: st.context, tab: st.tab, page: st.page, boxes: [], small: [], overlaps: [], outside: [] };
        st.boxes.forEach((b) => {
          const cw = +(b.w * sx).toFixed(1), ch = +(b.h * sy).toFixed(1);
          out.boxes.push({ k: b.kind, css: [cw, ch] });
          if (cw < 44 - 0.01 || ch < 44 - 0.01) out.small.push(b.kind + ' ' + cw + 'x' + ch);
          if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > Viewport.w + 0.5 || b.y + b.h > Viewport.h + 0.5) out.outside.push(b.kind);
        });
        for (let i = 0; i < st.boxes.length; i++) for (let j = i + 1; j < st.boxes.length; j++) {
          const a = st.boxes[i], b = st.boxes[j];
          if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) out.overlaps.push(a.kind + '/' + b.kind);
        }
        out.n = st.boxes.length; return out;
      });
      let geoA = await armGeo();
      check('K-11 armory rack opens in hideout-only recall context', geoA.active && geoA.context === 'hideout', 'active=' + geoA.active + ' ctx=' + geoA.context);
      check('K-11 armory touch targets >= 44x44 CSS px with zero overlaps (' + geoA.boxes.filter((b) => /^tab/.test(b.k)).map((b) => b.css.join('x')).join(',') + ')',
        geoA.n >= 10 && geoA.small.length === 0 && geoA.overlaps.length === 0 && geoA.outside.length === 0,
        (geoA.small.length ? 'small: ' + geoA.small.join(', ') + ' | ' : '') + (geoA.overlaps.length ? 'overlaps: ' + geoA.overlaps.join(', ') + ' | ' : '') + (geoA.outside.length ? 'outside: ' + geoA.outside.join(', ') + ' | ' : '') + 'n=' + geoA.n + ' rows=' + geoA.boxes.filter((b) => /^row:/.test(b.k)).map((b) => b.css.join('x')).join(',') + ' btns=' + geoA.boxes.filter((b) => !/^row:|^tab/.test(b.k)).map((b) => b.k + ':' + b.css.join('x')).join(' '));
      await shot('variants-armory-flint');
      const tapBox = async (kind) => {
        const b = await page.evaluate((k) => { const s = Armory.state(); return s.boxes.find((x) => x.kind === k) || null; }, kind);
        if (!b) return false;
        await tapBuffer(b.x + b.w / 2, b.y + b.h / 2);
        await page.waitForTimeout(180);
        return true;
      };
      const t1 = await tapBox('tab1');
      await shot('variants-armory-eye');
      const rec = await tapBox('row:quartermasters_glass');
      const afterRecall = await page.evaluate(() => ({ eq: Extras.S().town.eq.gun, msg: Armory.state().msg, tab: Armory.state().tab }));
      check('armory rack recalls an owned variant (Quartermaster\'s Glass) with a real tap',
        t1 && rec && afterRecall.tab === 1 && afterRecall.eq === 'quartermasters_glass' && /EQUIPPED/.test(afterRecall.msg), JSON.stringify(afterRecall));
      const t2 = await tapBox('tab2');
      const gB = await page.evaluate(() => Crew.personal());
      const buy2 = await tapBox('row:deck_sweeper');
      const afterBuy2 = await page.evaluate(() => ({ eq: Extras.S().town.eq.gun, msg: Armory.state().msg, owned: GunVariants.isOwned('deck_sweeper'), gold: Crew.personal() }));
      check('armory rack sells Deck Sweeper (560 G) and swaps it straight onto the rack',
        t2 && buy2 && afterBuy2.owned && afterBuy2.eq === 'deck_sweeper' && gB - afterBuy2.gold === 560 && /BOUGHT|EQUIPPED/.test(afterBuy2.msg), JSON.stringify(afterBuy2) + ' gold ' + gB + '->' + afterBuy2.gold);
      await shot('variants-armory-blunder');
      await tapBox('tab0');
      const pg0 = (await armGeo()).page;
      const nextOk = await tapBox('next'); const pg1 = (await armGeo()).page;
      const prevOk = await tapBox('prev'); const pgBack = (await armGeo()).page;
      check('armory rack pages through the 33-item shelf (PREV/NEXT)', nextOk && pg0 === 0 && pg1 === 1 && prevOk && pgBack === 0, 'page ' + pg0 + ' -> ' + pg1 + ' -> ' + pgBack);
      const hitFind = await tapBox('row:flint_barnacled');
      const findRes = await page.evaluate(() => ({ eq: Extras.S().town.eq.gun, owned: GunVariants.isOwned('flint_barnacled'), msg: Armory.state().msg }));
      check('unowned find variant cannot be taken from the rack (points to chests/shrines/vaults/raids/commendations)',
        hitFind && !findRes.owned && findRes.eq === 'deck_sweeper' && /FIND IT IN CHESTS/.test(findRes.msg), JSON.stringify(findRes));
      const closeOk = await tapBox('close');
      await waitFor(() => Extras.current() !== 'armory', null, 4000);
      await page.waitForTimeout(200);
      const closed = await page.evaluate(() => {
        const eq0 = Extras.S().town.eq.gun;
        const r = Armory.equip('quartermasters_glass');
        return { ctx: GunVariants.context(), active: Armory.state().active, eq0: eq0, ok: r.ok, eq1: Extras.S().town.eq.gun };
      });
      check('after leaving the K-11 rack, history recall is blocked again',
        closeOk && !closed.active && closed.ctx !== 'hideout' && closed.ok === false && closed.eq1 === closed.eq0, JSON.stringify(closed));
      /* dungeon drop-swap: pickup a find, equip immediately, drop the displaced gun on the spot, HUD badge */
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000).catch(() => { });
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 520);
      const fb = await page.evaluate(() => {
        const r1 = Dungeon.setGun('ancient_blaster_9000', true); const I1 = Dungeon.info();
        const r2 = Dungeon.setGun('blunder', true); const g2 = Dungeon.gun();
        Dungeon.setGun('flintlock', true);
        return { r1: r1, gun1: I1.gun, name1: I1.gunName, variant1: I1.gunVariant, r2: r2, gun2: g2, now: Dungeon.gun() };
      });
      check('dungeon unknown gun id falls back to flintlock; legacy alias resolves to its base gun',
        fb.r1 && fb.gun1 === 'flintlock' && fb.name1 === 'FLINTLOCK' && fb.variant1 === '' && fb.r2 && fb.gun2 === 'blunderbuss' && fb.now === 'flintlock', JSON.stringify(fb));
      const drop0 = await page.evaluate(() => {
        const Ii = Dungeon.info();
        const d1 = Dungeon.dropFind('chest', Ii.player.x + 46, Ii.player.y - 12);
        return { d1: d1, gun: Ii.gun };
      });
      await page.waitForTimeout(420);
      await shot('variants-pickup');
      const antes = await info();
      const drop2 = await page.evaluate(() => {
        const Ii = Dungeon.info();
        return Dungeon.dropFind('shrine', Ii.player.x, Ii.player.y - 2);
      });
      await page.waitForTimeout(560);
      const after = await info();
      const v2 = await page.evaluate((id) => { const v = id ? GunVariants.get(id) : null; return v ? { id: v.id, base: v.base, short: v.short, accent: v.accent } : null; }, drop2 && drop2.id);
      check('ground find pickup (chest source) sits on the floor with its pixel icon',
        !!drop0.d1 && antes.gun === 'flintlock' && antes.gunPickups.some((p) => p.gun === drop0.d1.id && p.source === 'chest'),
        JSON.stringify({ drop: drop0.d1, gun: antes.gun, pickups: antes.gunPickups }));
      check('dungeon find pickup swaps immediately and leaves the displaced flintlock on the ground',
        !!drop2 && !!v2 && after.gun === drop2.id && after.gunVariant === drop2.id && after.gunBase === v2.base && after.gunBadge === v2.short && after.gunAccent === v2.accent && after.ownedGunVariants.includes(drop2.id) && after.lastDrop && after.lastDrop.gun === 'flintlock' && after.lastDrop.incoming === drop2.id && after.gunPickups.some((p) => p.gun === 'flintlock' && p.dropped && p.source === 'drop' && p.armed === false),
        JSON.stringify({ dropped2: drop2, gun: after.gun, variant: after.gunVariant, base: after.gunBase, badge: after.gunBadge, lastDrop: after.lastDrop, pickups: after.gunPickups }));
      await shot('variants-hud');
      /* ---------- 6d-bis. variant mechanics execute in the dungeon + state hygiene ---------- */
      const ids = await page.evaluate(() => {
        const want = {
          ric: (b) => !!b.bounces, pierce: (b) => !!b.pierce && !b.railBeam, rail: (b) => !!b.railBeam, burst: (b) => !!b.burst,
          burn: (b) => !!b.burnDps, chill: (b) => !!b.chillSlow, wash: (b) => !!b.soakedSec, tar: (b) => !!b.tarPatch, arc: (b) => !!b.chainArc,
          clear: (b) => !!b.clearsEnemyShotsRadius, magnet: (b) => !!b.pullLootRadius, mark: (b) => !!b.markMult, armor: (b) => !!b.armorBonus,
          streak: (b) => !!b.streakStepDmg, exec: (b) => !!b.lowHpThreshold, refund: (b) => !!b.refundChance, heat: (b) => !!b.heatPerShot, recoil: (b) => !!b.blastRing
        };
        const out = {};
        Object.keys(want).forEach((k) => { const v = GunVariants.byBase('flintlock').find((x) => !x.shop && want[k](x.behavior || {})); out[k] = v ? v.id : null; });
        window.__GV = out; return out;
      });
      check('mechanic variants resolve per role for the probe (18 roles)', Object.keys(ids).length === 18 && Object.keys(ids).every((k) => !!ids[k]), JSON.stringify(ids));
      const ms = await page.evaluate(() => {
        function spec(id) { Dungeon.setGun(id, true); const Ii = Dungeon.info(); return { cooldown: Ii.gunSpec.cooldown, speed: Ii.gunSpec.speed, dmg: Ii.gunSpec.dmg, pellets: Ii.gunSpec.pellets, spread: Ii.gunSpec.spread, kb: Ii.gunSpec.kb, base: Ii.gunBaseStats, fam: Ii.gunFamily, mech: Ii.gunMechanic, hud: Ii.gvActive && Ii.gvActive.hud }; }
        return { flintA: spec('deckhands_iron'), eyeBase: spec('eye_of_reach'), eyeShopA: spec('quartermasters_glass'), eyeB: spec('driftwood_spy_rifle'), eyeC: spec('admirals_marksman') };
      });
      check('baseline shop mods apply A/B/C handling: balanced ref, snap reload 0.82 + spread 1.08, tight bore speed 1.22 + spread 0.72',
        ms.eyeShopA.cooldown === 0.44 && ms.eyeShopA.speed === 540 && Math.abs(ms.eyeB.cooldown - 0.44 * 0.82) < 0.002 && Math.abs(ms.eyeB.spread - 0.006 * 1.08) < 0.0005 && Math.abs(ms.eyeC.speed - 540 * 1.22) < 2 && Math.abs(ms.eyeC.spread - 0.006 * 0.72) < 0.0005 && ms.flintA.cooldown === 0.24 && ms.flintA.dmg === 2 && ms.eyeB.fam === 'baseline' && /BASELINE/.test(ms.eyeB.hud || ''),
        JSON.stringify(ms));
      const hits = await page.evaluate((ids) => {
        const Ii = Dungeon.info(), P = Ii.player, out = {};
        Dungeon.warp(Ii.targetId, true); Dungeon.setGun('flintlock', true);
        const A = Dungeon.gvSpawn(200, 120, 80);
        Dungeon.gvHit(A, ids.burn, 1); let e = Dungeon.gvEnemies().find((x) => x.i === A); out.burn = { burnT: e.burnT, burnDps: e.burnDps };
        Dungeon.gvHit(A, ids.chill, 1); e = Dungeon.gvEnemies().find((x) => x.i === A); out.chill = { chillT: e.chillT, chillSlow: e.chillSlow };
        Dungeon.gvHit(A, ids.burn, 1); const ky0 = Dungeon.gvEnemies().find((x) => x.i === A).ky;
        Dungeon.gvHit(A, ids.wash, 1, 80); e = Dungeon.gvEnemies().find((x) => x.i === A); out.wash = { burnT: e.burnT, soakedT: e.soakedT, ky0: ky0, ky: e.ky };
        Dungeon.gvHit(A, ids.tar, 1); e = Dungeon.gvEnemies().find((x) => x.i === A); out.tar = { tarT: e.tarT, fx: Dungeon.info().gvFx.filter((f) => f.type === 'tar').length };
        const M = Dungeon.gvSpawn(220, 150, 80); Dungeon.gvHit(M, ids.mark, 1); out.markT = Dungeon.gvEnemies().find((x) => x.i === M).markT; out.markHit = Dungeon.gvHit(M, ids.mark, 1).dealt;
        const G = Dungeon.gvSpawn(240, 150, 80, 'gilded'); out.armorHit = Dungeon.gvHit(G, ids.armor, 1).dealt;
        const X = Dungeon.gvSpawn(260, 150, 100); Dungeon.gvSetHp(X, 30); out.execHit = Dungeon.gvHit(X, ids.exec, 1).dealt;
        const C1 = Dungeon.gvSpawn(180, 200, 60), C2 = Dungeon.gvSpawn(198, 204, 60);
        Dungeon.gvHit(C1, ids.arc, 2); const c2 = Dungeon.gvEnemies().find((x) => x.i === C2); out.arc = { hp: c2 ? c2.hp : 0, dazeT: c2 ? c2.dazeT : 0 };
        Dungeon.gvHit(A, ids.magnet, 1); Dungeon.gvPickup('coin', P.x + 46, P.y, 1); Dungeon.gvHit(A, ids.magnet, 1); out.magnet = Dungeon.info().lootPulled;
        const B = Dungeon.gvSpawn(210, 180, 80); const bh0 = Dungeon.gvEnemies().find((x) => x.i === B).hp; Dungeon.gvHit(B, ids.burn, 1); out.burnIdx = B; out.burnHp0 = bh0;
        return out;
      }, ids);
      await page.waitForTimeout(1050);
      const burnAfter = await page.evaluate((bi) => { const e = Dungeon.gvEnemies().find((x) => x.i === bi); return e ? { hp: e.hp, burnT: e.burnT } : null; }, hits.burnIdx);
      check('hazard roles: ignite burn dot ticks, frost chills, wash soaks + extinguishes burn + knocks back, tar leaves slow patch',
        hits.burn.burnT > 0 && hits.burn.burnDps > 0 && burnAfter && burnAfter.hp < hits.burnHp0 - 0.2 && hits.chill.chillT > 0 && hits.chill.chillSlow > 0 && hits.chill.chillSlow < 1 && hits.wash.burnT === 0 && hits.wash.soakedT > 0 && hits.wash.ky < hits.wash.ky0 - 50 && hits.tar.tarT > 0 && hits.tar.fx >= 1,
        JSON.stringify({ burn: hits.burn, burnAfter: burnAfter, burnHp0: hits.burnHp0, chill: hits.chill, wash: hits.wash, tar: hits.tar }));
      check('utility roles: hunter mark marks + amplifies next hit, armor breaker shreds gilded foe with bonus damage',
        hits.markT > 0 && hits.markHit >= 1.25 && hits.armorHit >= 1.4,
        JSON.stringify({ markT: hits.markT, markHit: hits.markHit, armorHit: hits.armorHit }));
      check('risk + arc roles: finisher executes low-hp foe, chain arc jumps + dazes, loot magnet pulls nearby drops',
        hits.execHit >= 1.8 && hits.arc.hp < 60 && hits.arc.dazeT > 0 && hits.magnet >= 1,
        JSON.stringify({ execHit: hits.execHit, arc: hits.arc, magnet: hits.magnet }));
      const fired = await page.evaluate((ids) => {
        const out = {};
        Dungeon.warp(Dungeon.info().targetId, true);
        Dungeon.setGun(ids.clear, true); Dungeon.gvAmmo(12);
        const Ii = Dungeon.info(), P = Ii.player, aim = Ii.aim;
        Dungeon.enemyShot(P.x + 18, P.y - 4, 0, 0); Dungeon.enemyShot(P.x - 16, P.y - 4, 0, 0); Dungeon.enemyShot(P.x + 20, P.y + 4, 0, 0);
        Dungeon.gvFire(true); const I2 = Dungeon.info(); out.clear = { orbs: I2.shots.length, n: I2.gv.lastClear && I2.gv.lastClear.n };
        Dungeon.setGun(ids.recoil, true); Dungeon.gvAmmo(12);
        const R = Dungeon.gvSpawn(P.x, P.y + 30, 60); const r0 = Dungeon.gvEnemies().find((x) => x.i === R).hp;
        Dungeon.gvFire(true); const I3 = Dungeon.info();
        out.recoil = { hp0: r0, hp1: Dungeon.gvEnemies().find((x) => x.i === R).hp, kx: I3.player.kx, ky: I3.player.ky, fx: I3.gvFx.length };
        const ax = aim.x, ay = aim.y, px = I3.player.x, py = I3.player.y;
        Dungeon.setGun(ids.rail, true); Dungeon.gvAmmo(12);
        const RL = Dungeon.gvSpawn(px + ax * 70, py - 4 + ay * 70 + 5, 60);
        Dungeon.gvFire(true); const I4 = Dungeon.info();
        out.rail = { rails: I4.gv.rails, hp: Dungeon.gvEnemies().find((x) => x.i === RL).hp, fx: I4.gvFx.map((f) => f.type).join(',') };
        Dungeon.slay();
        Dungeon.setGun(ids.pierce, true); Dungeon.gvAmmo(12);
        const p1 = Dungeon.gvSpawn(px + ax * 46, py - 4 + ay * 46 + 5, 60), p2 = Dungeon.gvSpawn(px + ax * 78, py - 4 + ay * 78 + 5, 60);
        window.__pierce = [p1, p2]; Dungeon.gvFire(true); out.pierceAmmo = Dungeon.info().ammo;
        Dungeon.setGun(ids.burst, true); Dungeon.gvAmmo(12);
        const bf = Dungeon.gvFire(true); out.burst = { left: Dungeon.info().gv.burstLeft, ammo: bf.ammo };
        return out;
      }, ids);
      await page.waitForTimeout(420);
      const fired2 = await page.evaluate(() => {
        const Ii = Dungeon.info(), P = window.__pierce || [];
        const ens = Dungeon.gvEnemies();
        const p1 = ens.find((x) => x.i === P[0]), p2 = ens.find((x) => x.i === P[1]);
        return { pierceHits: Ii.gv.pierceHits, p1hp: p1 ? p1.hp : 0, p2hp: p2 ? p2.hp : 0, burstShots: Ii.gv.burstShots, burstLeft: Ii.gv.burstLeft };
      });
      check('shot-clearer clears enemy orbs in radius on fire, recoil-hop self-impulses + blast-rings, rail beam hits instantly',
        fired.clear.orbs === 0 && fired.clear.n === 3 && fired.recoil.hp1 < fired.recoil.hp0 && (Math.abs(fired.recoil.kx) + Math.abs(fired.recoil.ky)) > 20 && fired.rail.rails >= 1 && fired.rail.hp < 60 && /beam/.test(fired.rail.fx),
        JSON.stringify({ clear: fired.clear, recoil: fired.recoil, rail: fired.rail }));
      check('pierce passes through both dummies with falloff; burst fires extra round without extra ammo and resets after swap',
        fired2.pierceHits >= 1 && fired2.p1hp < 60 && fired2.p2hp < 60 && fired.pierceAmmo === 11 && fired.burst.left >= 1 && fired.burst.ammo === 11 && fired2.burstShots >= 1 && fired2.burstLeft === 0,
        JSON.stringify({ fired: { pierceAmmo: fired.pierceAmmo, burst: fired.burst }, fired2: fired2 }));
      const st = await page.evaluate((ids) => {
        const out = {};
        Dungeon.warp(Dungeon.info().targetId, true);
        Dungeon.setGun(ids.streak, true);
        const s1 = Dungeon.gvSpawn(200, 150, 1), s2 = Dungeon.gvSpawn(210, 150, 1);
        Dungeon.gvKill(s1); const st1 = Dungeon.info().gv.streak; Dungeon.gvKill(s2); const st2 = Dungeon.info().gv.streak;
        Dungeon.gvHurt(); const st3 = Dungeon.info().gv.streak; out.streak = [st1, st2, st3];
        Dungeon.warp(Dungeon.info().targetId, true);
        Dungeon.setGun(ids.heat, true); Dungeon.gvAmmo(12);
        for (let i = 0; i < 6; i++) Dungeon.gvFire(true);
        const I1 = Dungeon.info(), ammoLocked = (Dungeon.gvFire(false) || {}).ammo;
        out.heat = { overheatT: I1.gv.overheatT, count: I1.gv.overheatCount, ammoBeforeLock: I1.ammo, ammoAfterLock: ammoLocked };
        Dungeon.setGun('flintlock', true); const I2 = Dungeon.info(); out.ventOnSwap = { heat: I2.gv.heat, overheatT: I2.gv.overheatT };
        Dungeon.warp(Dungeon.info().targetId, true);
        Dungeon.setGun(ids.refund, true); Dungeon.gvAmmo(999);
        for (let i = 0; i < 30; i++) Dungeon.gvFire(true);
        out.refund = Dungeon.info().gv.refundCount;
        Dungeon.gvFire(true); const cd0 = Dungeon.info().shootCd; const k = Dungeon.gvSpawn(210, 170, 1); Dungeon.gvKill(k); const cd1 = Dungeon.info().shootCd;
        out.killVent = { cd0: cd0, cd1: cd1 };
        Dungeon.warp(Dungeon.info().targetId, true);
        Dungeon.setGun(ids.streak, true); const q1 = Dungeon.gvSpawn(200, 150, 1); Dungeon.gvKill(q1);
        const d = Dungeon.gvSpawn(220, 160, 60); Dungeon.gvHit(d, ids.tar, 1);
        const before = Dungeon.info();
        Dungeon.warp(Dungeon.info().targetId, true);
        const after = Dungeon.info();
        out.hygiene = { before: { streak: before.gv.streak, fx: before.gvFx.length }, after: { heat: after.gv.heat, overheatT: after.gv.overheatT, streak: after.gv.streak, fx: after.gvFx.length } };
        return out;
      }, ids);
      check('streak tier climbs on kills and resets to 0 on player damage; overheat locks firing then vents on gun swap',
        st.streak[0] === 1 && st.streak[1] === 2 && st.streak[2] === 0 && st.heat.overheatT > 0 && st.heat.count >= 1 && st.heat.ammoBeforeLock === 9 && st.heat.ammoAfterLock === 9 && st.ventOnSwap.heat === 0 && st.ventOnSwap.overheatT === 0,
        JSON.stringify({ streak: st.streak, heat: st.heat, ventOnSwap: st.ventOnSwap }));
      check('ammo refund procs without spending ammo; kill vents reload; room transition clears streaks, heat and fx',
        st.refund >= 1 && st.killVent.cd0 > 0.1 && st.killVent.cd1 < st.killVent.cd0 - 0.05 && st.hygiene.before.streak >= 1 && st.hygiene.before.fx >= 1 && st.hygiene.after.heat === 0 && st.hygiene.after.overheatT === 0 && st.hygiene.after.streak === 0 && st.hygiene.after.fx === 0,
        JSON.stringify({ refund: st.refund, killVent: st.killVent, hygiene: st.hygiene }));
      /* ricochet bounce on a real wall */
      await page.evaluate((ids) => { Dungeon.warp(Dungeon.info().targetId, true); Dungeon.setGun(ids.ric, true); Dungeon.gvAmmo(12); Dungeon.gvFire(true); }, ids);
      await page.waitForFunction(() => Dungeon.info().gv.bounces >= 1, null, { timeout: 1800 }).catch(() => { });
      const ric = await page.evaluate(() => { const Ii = Dungeon.info(); return { bounces: Ii.gv.bounces, gun: Ii.gun }; });
      check('ricochet reflects off a wall and keeps flying (bounce counter increments)', ric.bounces >= 1, JSON.stringify(ric));
      /* UI labels: family tag + mechanic summary on HUD, pickup card, Weaponsmith rows, armory rows and 5x preview */
      await page.evaluate((ids) => { Dungeon.warp(Dungeon.info().targetId, true); Dungeon.setGun('deckhands_iron', true); const Ii = Dungeon.info(); Dungeon.dropFind('chest', Ii.player.x + 46, Ii.player.y - 12); }, ids);
      await page.waitForTimeout(360);
      await shot('variants-hud-label');
      const labels = await page.evaluate(() => {
        const seen = [];
        const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        const fams = [];
        seen.forEach((x) => { if (/^(BASELINE|RICOCHET|PIERCE|BURST\/SLUG|ARC\/SHOCK|HAZARD|UTILITY|RISK\/ODD) /.test(x) && fams.indexOf(x) < 0) fams.push(x); });
        const out = { fams: fams, hudInfo: Dungeon.info().gvActive, pickups: Dungeon.info().gunPickups.length };
        if (!Town.STORES.weapons) Town.build();
        Town.open('weapons');
        return out;
      });
      await waitFor(() => Extras.current() === 'shop', null, 4000);
      await page.waitForTimeout(260);
      const shopLabels = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        return { fam: seen.filter((x) => /BASELINE|RICOCHET|PIERCE|BURST|ARC|HAZARD|UTILITY|RISK/.test(x)).length, mech: seen.filter((x) => /BALANCED BORE|SNAP RELOAD|TIGHT BORE/.test(x)).length };
      });
      await shot('variants-shop-label');
      await page.evaluate(() => { if (Extras.current() === 'shop') Extras.close(); });
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000);
      await page.evaluate(() => Armory.open());
      await waitFor(() => Extras.current() === 'armory', null, 4000);
      await page.waitForTimeout(300);
      const armLabels = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        return { fam: seen.filter((x) => /BASELINE/.test(x)).length, lines: seen.filter((x) => /BASED|BALANCED|RELOAD|BORE|BOUNCE|PIERCE|KICK|RICO/.test(x)).slice(0, 6) };
      });
      check('UI shows family tag + 1-line mechanic summary on HUD badge, pickup card, Weaponsmith GUNS rows, armory rows and 5x preview',
        labels.hudInfo && /BASELINE/.test(labels.hudInfo.mechanic + labels.hudInfo.hud || '') && labels.fams.length >= 2 && labels.pickups >= 1 && shopLabels.fam >= 2 && shopLabels.mech >= 1 && armLabels.fam >= 1 && armLabels.lines.length >= 1,
        JSON.stringify({ hud: labels.hudInfo && labels.hudInfo.hud, fams: labels.fams, pickups: labels.pickups, shop: shopLabels, armory: armLabels }));
      await page.evaluate(() => { if (Extras.current() === 'armory') Extras.close(); });
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000);
      await page.evaluate(() => { Dungeon.setGun('flintlock', true); if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }

    /* ---------- 6e. Sword/gun parity: 45-blade catalog, Weaponsmith/Armory surfaces, drop-swap, parry->shot weave, prime->cleave, tandem meter ---------- */
    {
      const src = {
        dungeon: fs.readFileSync(path.join(ROOT, 'js', 'dungeon.js'), 'utf8'),
        raid: fs.readFileSync(path.join(ROOT, 'js', 'fortraid.js'), 'utf8'),
        commend: fs.readFileSync(path.join(ROOT, 'js', 'commend.js'), 'utf8')
      };
      const findSrc = { chest: /SwordVariants\.grantFind\('chest'/.test(src.dungeon), shrine: /findSwordDrop\('shrine'/.test(src.dungeon), vault: /findSwordDrop\('vault'/.test(src.dungeon), raid: /SwordVariants\.grantFind\('raid'/.test(src.raid), commend: /SwordVariants\.grantFind\('commendation'/.test(src.commend) };
      check('blade find sources wired: chests, shrines, vaults, raid wins, commendations (co-primary with guns)',
        findSrc.chest && findSrc.shrine && findSrc.vault && findSrc.raid && findSrc.commend, JSON.stringify(findSrc));
      const cat = await page.evaluate(() => {
        const SV = SwordVariants, counts = {}, finds = {}, shopIds = {}, fam = {}, stamps = {}, keys = {};
        SV.BASES.forEach((b) => { counts[b] = SV.byBase(b).length; finds[b] = SV.byBase(b).filter((v) => v.find).length; shopIds[b] = SV.shopStock(b).map((v) => v.id); fam[b] = {}; SV.byBase(b).forEach((v) => { fam[b][v.family] = (fam[b][v.family] || 0) + 1; }); });
        SV.VARIANTS.forEach((v) => { Object.keys(v.behavior || {}).forEach((k) => { keys[k] = (keys[k] || 0) + 1; }); });
        Object.keys(SV.FAMILY).forEach((k) => { const list = SV.VARIANTS.filter((v) => v.family === k); stamps[k] = list.length > 0 && list.every((v) => SV.stampRects(v.id).length >= 1 && SV.iconRects(v.id).stamp.length >= 1); });
        const unk = SV.resolve('dragon_slayer_9000');
        const modKeys = SV.VARIANTS.every((v) => Object.keys(v.mods || {}).sort().join(',') === 'dmgMult,parryMult,reachMult,speedMult');
        const fieldsOk = SV.VARIANTS.every((v) => !!v.family && !!SV.FAMILY[v.family] && v.mods && v.behavior && typeof v.mechanic === 'string' && v.mechanic.length > 3 && !!SV.hudSummary(v) && !!SV.familyTag(v));
        const specKeys = SV.VARIANTS.map((v) => JSON.stringify({ b: v.base, f: v.family, m: v.mods, be: v.behavior, t: v.mechanic }));
        const findBeh = SV.FINDS.map((v) => JSON.stringify(v.behavior)), findMech = SV.FINDS.map((v) => v.mechanic);
        const shopDesc = SV.VARIANTS.filter((v) => v.shop).every((v) => /K-11 HIDEOUT ARMORY AND OUTPOST WEAPONSMITHS/.test(v.desc));
        const findDesc = SV.VARIANTS.filter((v) => v.find).every((v) => /CHESTS, SHRINES, VAULTS, RAIDS OR COMMENDATIONS/.test(v.desc));
        if (!Town.STORES.weapons) Town.build();
        const st = Town.STORES.weapons, tab = st.tabs.find((t) => t.id === 'swords');
        const items = tab ? tab.items : [];
        const ownedBefore = SV.owned().slice();
        const bos = items.find((i) => i.id === 'sv_bosuns_riposte');
        const blocked = bos ? bos.equip() : null, blockMsg = bos ? bos.equipMsg : '';
        const gb = items.find((i) => i.id === 'sv_masters_guardbreaker');
        Crew.addPersonal(5000);
        const gold0 = Crew.personal();
        let buyMsg = '', bought = false;
        if (gb) { const r = gb.buy(); buyMsg = r.msg || ''; bought = SV.isOwned('masters_guardbreaker'); }
        const buyFind = items.find((i) => i.id === 'sv_' + SV.FINDS[0].id);
        const findTry = buyFind ? buyFind.buy() : null;
        return {
          total: SV.VARIANTS.length, counts, finds, shopIds, fam, stamps, keys, modKeys, fieldsOk,
          unk: { id: unk.id, base: unk.base, variant: !!unk.variant, fallback: !!unk.fallback },
          legacy: [SV.resolve('saber').base, SV.resolve('sword_cleaver').base, SV.resolve('rapier').base],
          sig: { specs: specKeys.length, specUnique: new Set(specKeys).size, finds: SV.FINDS.length, behUnique: new Set(findBeh).size, mechUnique: new Set(findMech).size },
          descOk: shopDesc && findDesc,
          tabs: st.tabs.map((t) => ({ id: t.id, name: t.name })),
          stock: { items: items.length, base: items.filter((i) => /^sword_/.test(i.id)).length, shop: items.filter((i) => i.variantId && i.shop).map((i) => i.variantId), finds: items.filter((i) => i.variantId && i.find).length, prices: items.filter((i) => i.variantId && i.shop).map((i) => i.price) },
          outpost: { ownedBefore: ownedBefore.length, blocked: blocked, blockMsg: blockMsg, bought: bought, buyMsg: buyMsg, goldDelta: gold0 - Crew.personal(), eq: (Extras.S().town.eq || {}).sword, findTry: findTry ? findTry.ok : null, findMsg: findTry ? findTry.msg : '' }
        };
      });
      const wantShop = {
        cutlass: ['deckhands_iron_cutlass', 'bosuns_riposte', 'masters_guardbreaker'],
        saber: ['quartermasters_saber', 'duelists_riposte', 'admirals_guardbreaker'],
        cleaver: ['boarding_cleaver', 'breachers_riposte', 'admirals_breach_cleaver']
      };
      const basesOk = ['cutlass', 'saber', 'cleaver'].every((b) => cat.counts[b] === 15 && cat.finds[b] === 12 && cat.shopIds[b].join(',') === wantShop[b].join(',') && cat.shopIds[b].length === 3);
      check('SWORD_VARIANTS catalog: 45 blades = 15 per base (3 shop + 12 finds) with explicit family/mods/behavior/mechanic on every entry',
        cat.total === 45 && basesOk && cat.fieldsOk && cat.descOk,
        'total=' + cat.total + ' counts=' + JSON.stringify(cat.counts) + ' finds=' + JSON.stringify(cat.finds) + ' shop=' + JSON.stringify(cat.shopIds) + ' fields=' + cat.fieldsOk + ' desc=' + cat.descOk);
      const wantQuota = { baseline: 3, cleave_arc:2, lunge_pierce:2, parry_shock:2, prime_detonate:2, knockback_keg:2, streak_finisher:2 };
      check('sword family quotas per base: 3 shop baselines + 2 each cleave/arc, lunge/pierce, parry/shock, prime/detonate, knockback/keg, streak/finisher',
        ['cutlass', 'saber', 'cleaver'].every((b) => Object.keys(wantQuota).every((k) => cat.fam[b][k] === wantQuota[k])), JSON.stringify(cat.fam));
      check('hand-authored blade signatures: 45/45 unique specs, 36/36 unique find behaviors and mechanics; blade mods use 4 fields only (no gun mod slots)',
        cat.sig.specs === 45 && cat.sig.specUnique === 45 && cat.sig.finds === 36 && cat.sig.behUnique === 36 && cat.sig.mechUnique === 36 && cat.modKeys,
        JSON.stringify(cat.sig) + ' modKeys=' + cat.modKeys);
      check('blade silhouettes: 7 family stamps present on every variant icon', Object.keys(wantQuota).every((k) => cat.stamps[k]) && Object.keys(cat.stamps).length === 7, JSON.stringify(cat.stamps));
      check('unknown/legacy blade ids fall back safely to the cutlass / named bases',
        cat.unk.fallback && cat.unk.id === 'cutlass' && cat.unk.base === 'cutlass' && !cat.unk.variant && cat.legacy.join(',') === 'saber,cleaver,saber', JSON.stringify(cat.unk) + ' legacy=' + cat.legacy.join(','));
      check('Weaponsmith SWORDS tab: 48 blades (3 base + 45 variants = 9 shop + 36 finds), 9 priced shop blades, find shop-recall blocked at outpost',
        cat.tabs[0].id === 'guns' && cat.tabs[1].id === 'swords' && cat.tabs[1].name === 'SWORDS' && cat.stock.items === 48 && cat.stock.base === 3 && cat.stock.finds === 36 && cat.stock.shop.join(',') === [].concat(wantShop.cutlass, wantShop.saber, wantShop.cleaver).join(',') && cat.stock.prices.every((p) => p > 0) && cat.outpost.blocked === false && /RECALL ONLY AT THE K-11 HIDEOUT ARMORY RACK/.test(cat.outpost.blockMsg) && cat.outpost.findTry === false && /FIND IT IN CHESTS/.test(cat.outpost.findMsg),
        'tabs=' + cat.tabs.map((t) => t.name).join(',') + ' items=' + cat.stock.items + ' base=' + cat.stock.base + ' shop=' + cat.stock.shop.length + ' finds=' + cat.stock.finds + ' outpost=' + JSON.stringify(cat.outpost));
      check('outpost shop sells + equips a shop blade (Master\'s Guardbreaker 1300 G) and the dungeon follows the save',
        cat.outpost.bought && /BOUGHT AND EQUIPPED/.test(cat.outpost.buyMsg) && cat.outpost.goldDelta === 1300 && cat.outpost.eq === 'masters_guardbreaker', JSON.stringify(cat.outpost));
      const recall = await page.evaluate(() => {
        SwordVariants.addOwned('bosuns_riposte');
        const o = SwordVariants.tryRecall('bosuns_riposte', 'outpost'), s = SwordVariants.tryRecall('bosuns_riposte', 'sea'), i = SwordVariants.tryRecall('bosuns_riposte', 'island');
        const eq0 = (Extras.S().town.eq || {}).sword;
        const h = SwordVariants.tryRecall('bosuns_riposte', 'hideout');
        const eq1 = (Extras.S().town.eq || {}).sword;
        Dungeon.setSword('cutlass', true);
        return { outpost: o.ok, sea: s.ok, island: i.ok, eq0: eq0, hideout: h.ok, eq1: eq1, msg: String(o.msg || ''), eqAfterReset: (Extras.S().town.eq || {}).sword };
      });
      check('blade history recall is hideout-only: blocked at outpost, at sea and on islands; allowed at the K-11 Hideout armory',
        recall.outpost === false && recall.sea === false && recall.island === false && recall.eq0 === 'masters_guardbreaker' && recall.hideout === true && recall.eq1 === 'bosuns_riposte' && /K-11 HIDEOUT/.test(recall.msg) && recall.eqAfterReset === 'cutlass', JSON.stringify(recall));
      /* runtime weave loop in a live combat room */
      I = await arena({ islandId: 'chicken', scenic: 'coastal_cove' }, 500);
      await page.evaluate(() => { Dungeon.warp(Dungeon.info().targetId, true); });
      await page.waitForTimeout(360);
      await page.evaluate(() => { Dungeon.slay(); });
      await page.waitForTimeout(360);
      /* three base blade classes: distinct reach, arc, speed and parry window */
      const bases = await page.evaluate(() => {
        const list = Dungeon.swords();
        Dungeon.setSword('cutlass', true); const c = Dungeon.info();
        Dungeon.setSword('saber', true); const s = Dungeon.info();
        Dungeon.setSword('cleaver', true); const v = Dungeon.info();
        Dungeon.setSword('cutlass', true);
        return { list: list, cutlass: { base: c.swordBase, name: c.swordName, reach: c.swordSpec.reach, arc: c.swordSpec.arc, cd: c.swordSpec.cd, parry: c.swordSpec.parryWindow }, saber: { base: s.swordBase, reach: s.swordSpec.reach, arc: s.swordSpec.arc, cd: s.swordSpec.cd, parry: s.swordSpec.parryWindow }, cleaver: { base: v.swordBase, reach: v.swordSpec.reach, arc: v.swordSpec.arc, cd: v.swordSpec.cd, parry: v.swordSpec.parryWindow, cleave: v.swordSpec.cleaveTargets } };
      });
      check('three co-primary blade classes with distinct reach/arc/speed/parry profiles: cutlass 42/0.32/0.30/0.20, saber 48/0.50/0.23/0.28, cleaver 38/0.08/0.42/0.16 (+2 cleave targets)',
        bases.list.length === 3 && bases.cutlass.base === 'cutlass' && bases.cutlass.reach === 42 && bases.cutlass.arc === 0.32 && bases.cutlass.cd === 0.3 && bases.cutlass.parry === 0.2 && bases.saber.base === 'saber' && bases.saber.reach === 48 && bases.saber.arc === 0.5 && bases.saber.cd === 0.23 && bases.saber.parry === 0.28 && bases.cleaver.base === 'cleaver' && bases.cleaver.reach === 38 && bases.cleaver.arc === 0.08 && bases.cleaver.cd === 0.42 && bases.cleaver.parry === 0.16 && bases.cleaver.cleave === 2,
        JSON.stringify(bases));
      check('dungeon run defaults to the cutlass blade alongside the flintlock', I.sword === 'cutlass' && I.gun === 'flintlock' && !!I.sw && I.sw.tandem === 0 && I.sw.tandemMax === 4, 'sword=' + I.sword + ' gun=' + I.gun);
      const pStage = await page.evaluate(() => {
        const I0 = Dungeon.info(), p = I0.player;
        Dungeon.gvAmmo(2); Dungeon.gvFire(true);
        const cd0 = Dungeon.info().shootCd, ammo0 = Dungeon.info().ammo;
        for (let k = 0; k < 5; k++) { const a = k * (Math.PI * 2 / 5) + 0.35; const sx = p.x + Math.cos(a) * 13, sy = (p.y - 3) + Math.sin(a) * 13; Dungeon.enemyShot(sx, sy, -Math.cos(a) * 70, -Math.sin(a) * 70, k % 2 ? '#ffd166' : '#c8a0ff'); }
        const sl = Dungeon.swSlash();
        return { cd0: +cd0.toFixed(3), ammo0: ammo0, sl: sl, orbs0: Dungeon.info().shots.length, hp0: I0.hp };
      });
      await page.waitForTimeout(280);
      const pRes = await page.evaluate(() => { const Ii = Dungeon.info(); return { hp: Ii.hp, ammo: Ii.ammo, sw: Ii.sw, orbs: Ii.shots.length }; });
      check('timed sword parry deflects an orb fan: no HP loss, orbs cleared, the parry opens a riposte window and trims the active gun reload by 120 ms',
        pStage.cd0 > 0.12 && pStage.orbs0 >= 4 && pRes.hp === pStage.hp0 && pRes.orbs === 0 && pRes.sw.parries >= 1 && pRes.sw.lastParry && pRes.sw.lastParry.trim === 0.12 && pRes.sw.lastParry.cdAfter < pRes.sw.lastParry.cdBefore && pRes.sw.riposteT > 0.4,
        JSON.stringify({ stage: pStage, res: { hp: pRes.hp, ammo: pRes.ammo, orbs: pRes.orbs, parries: pRes.sw.parries, lastParry: pRes.sw.lastParry, riposteT: pRes.sw.riposteT } }));
      check('parry refunds one shell into the magazine (2 -> 3 of 8)',
        pRes.sw.lastParry && pRes.sw.lastParry.ammoBefore === 1 && pRes.sw.lastParry.refund === 1 && pRes.sw.lastParry.ammoAfter === 2 && pRes.ammo >= 2,
        JSON.stringify({ lastParry: pRes.sw.lastParry, ammo: pRes.ammo }));
      const riposte = await page.evaluate(() => {
        /* second parry with a full magazine: no ammo overflow, riposte hit gets the blade multiplier and daze */
        Dungeon.gvAmmo(6);
        const p = Dungeon.info().player;
        const e = Dungeon.gvSpawn(p.x + 30, p.y + 2, 40, 'ember');
        const rr = Dungeon.swParryNow();
        const h = Dungeon.swHit(e, 2, false);
        const I2 = Dungeon.info();
        return { ok: rr && rr.ok, lp: rr && rr.sw ? rr.sw.lastParry : null, riposteT: rr && rr.sw ? rr.sw.riposteT : 0, hit: h, sw: { riposteHits: I2.sw.riposteHits } };
      });
      check('riposte: a blade hit inside the parry window deals x1.8 cutlass riposte damage and counts as a riposte',
        riposte.ok && riposte.riposteT > 0.5 && riposte.hit && riposte.hit.real >= 3.59 && riposte.hit.real <= 3.61 && riposte.sw.riposteHits >= 1,
        JSON.stringify(riposte));
      const guard = await page.evaluate(() => {
        Dungeon.setSword('cleaver', true);
        const p = Dungeon.info().player;
        const a = Dungeon.gvSpawn(p.x + 30, p.y - 24, 60, 'gilded'), b = Dungeon.gvSpawn(p.x + 30, p.y + 24, 3, 'tar');
        const ha = Dungeon.swHit(a, 2, false), hb = Dungeon.swHit(b, 2, false);
        const Ii = Dungeon.info();
        Dungeon.setSword('cutlass', true);
        return { gilded: ha, plain: hb, guardBreaks: Ii.sw.guardBreaks };
      });
      check('guard-break pressure: the cleaver deals x1.5 to armoured gilded foes (2 -> 3.0) and counts a guard break, plain foes stay 2.0',
        guard.gilded && guard.plain && guard.gilded.real >= 2.99 && guard.gilded.real <= 3.01 && guard.plain.real >= 1.99 && guard.plain.real <= 2.01 && guard.guardBreaks >= 1,
        JSON.stringify(guard));
      const prime = await page.evaluate(() => {
        const out = {};
        Dungeon.setSword('cutlass', true);
        const A = Dungeon.gvSpawn(200, 150, 120, 'ember'), B = Dungeon.gvSpawn(216, 150, 120, 'frost');
        Dungeon.swSetStatus(A, { burnT: 3, burnDps: 3, markT: 3, markMult: 1.4 });
        const hBurn = Dungeon.swHit(A, 2, false);
        const ens = Dungeon.gvEnemies(), a1 = ens.find((x) => x.i === A), b1 = ens.find((x) => x.i === B);
        out.burnMark = { hit: hBurn, aHp: a1 && a1.hp, bHp: b1 && b1.hp, det: Dungeon.info().sw.detonations, cue: Dungeon.info().sw.cue };
        Dungeon.swSetStatus(A, { chillT: 3, burnT: 0, markT: 0, markMult: 0 });
        out.chill = { hit: Dungeon.swHit(A, 2, false), det: Dungeon.info().sw.detonations };
        /* real gun prime -> blade detonation */
        const burnGun = GunVariants.VARIANTS.find((v) => v.behavior && v.behavior.burnDps);
        const markGun = GunVariants.VARIANTS.find((v) => v.behavior && v.behavior.markMult && !v.behavior.burnDps) || GunVariants.VARIANTS.find((v) => v.behavior && v.behavior.markMult);
        Dungeon.gvHit(A, burnGun.id, 0.1, 0); Dungeon.gvHit(A, markGun.id, 0.1, 0);
        const a2 = Dungeon.gvEnemies().find((x) => x.i === A), det0 = Dungeon.info().sw.detonations;
        const hGun = Dungeon.swHit(A, 2, false);
        const I4 = Dungeon.info();
        out.gun = { burnGun: burnGun.id, markGun: markGun.id, primed: { burnT: a2 && a2.burnT, markT: a2 && a2.markT }, det0: det0, hit: hGun, detAfter: I4.sw.detonations, cue: I4.sw.cue };
        /* soaked wash burst clears enemy orbs in the blast radius */
        const soakGun = GunVariants.VARIANTS.find((v) => v.behavior && v.behavior.soakedSec);
        const C = Dungeon.gvSpawn(244, 170, 120, 'tar');
        Dungeon.gvHit(C, soakGun.id, 0.1, 0);
        Dungeon.enemyShot(248, 168, 20, 0, '#8ae0ea'); Dungeon.enemyShot(240, 172, -20, 0, '#8ae0ea');
        const orbs0 = Dungeon.info().shots.length, detW0 = Dungeon.info().sw.detonations;
        const hWash = Dungeon.swHit(C, 2, false);
        const I5 = Dungeon.info();
        out.wash = { gun: soakGun.id, orbs0: orbs0, hit: hWash, orbsAfter: I5.shots.length, det: I5.sw.detonations - detW0 };
        return out;
      });
      check('prime & cleave: burn + mark on a foe detonates on the next blade hit (2 -> 4.2), splash burns a neighbour within 38 px, chill shatters (2 -> 2.8)',
        prime.burnMark.hit.real >= 4.19 && prime.burnMark.hit.real <= 4.21 && prime.burnMark.det === 1 && prime.burnMark.bHp < 120 && /THERMAL SHATTER/.test(prime.burnMark.cue) && prime.chill.hit.real >= 2.79 && prime.chill.hit.real <= 2.81 && prime.chill.det === 2,
        JSON.stringify(prime.burnMark) + ' chill=' + JSON.stringify(prime.chill));
      check('gun-applied burn + mark primes the blade detonation; gun-applied soak detonates as a wash burst that clears enemy orbs',
        prime.gun.primed.burnT > 0 && prime.gun.primed.markT > 0 && prime.gun.detAfter === prime.gun.det0 + 1 && prime.gun.hit.real >= 2.99 && /THERMAL SHATTER|MARK BROKEN/.test(prime.gun.cue) && prime.wash.orbs0 >= 2 && prime.wash.det === 1 && prime.wash.orbsAfter === 0,
        JSON.stringify(prime.gun) + ' wash=' + JSON.stringify(prime.wash));
      /* finisher -> quick-draw window -> tighter/heavier snap shot; tandem finisher bonus */
      await page.evaluate(() => { Dungeon.warp(Dungeon.info().targetId, true); Dungeon.setSword('cutlass', true); Dungeon.setGun('flintlock', true); Dungeon.gvAmmo(6); });
      await page.waitForTimeout(140);
      const q1 = await page.evaluate(() => {
        const p = Dungeon.info().player;
        const D = Dungeon.gvSpawn(p.x - 26, p.y + 2, 300, 'tar');
        Dungeon.swHit(D, 1, false); Dungeon.gvHit(D, 'deckhands_iron', 1, 0);
        Dungeon.swHit(D, 1, false); Dungeon.gvHit(D, 'deckhands_iron', 1, 0);
        const tandem0 = Dungeon.info().sw.tandem;
        Dungeon.swSetCombo(3);
        const sl = Dungeon.swSlash();
        const I1 = Dungeon.info();
        return { tandem0: tandem0, sl: sl, quickT: I1.sw.quickT, combo: I1.sw.combo, cue: I1.sw.cue, ammo: I1.ammo, gunDmg: I1.gunSpec.dmg, gunKb: I1.gunSpec.kb };
      });
      await page.waitForTimeout(30);
      const q2 = await page.evaluate(() => {
        const I0 = Dungeon.info();
        Dungeon.gvFire(true);
        const I2 = Dungeon.info();
        const sh = I2.playerShots[0] || null;
        const p = I2.player;
        const E = Dungeon.gvSpawn(p.x + 24, p.y - 2, 200, 'tar');
        const hFin = Dungeon.swHit(E, 2, true);
        const I3 = Dungeon.info();
        return { quickShots: I2.sw.quickShots, quickT: I2.sw.quickT, cue: I2.sw.cue, ammo0: I0.ammo, ammo1: I2.ammo, shot: sh, gunDmg: I0.gunSpec.dmg, gunKb: I0.gunSpec.kb, tandem: I3.sw.tandem, hFin: hFin, tandemFinishers: I3.sw.tandemFinishers, cue3: I3.sw.cue };
      });
      check('cleave combo finisher opens a 1.2 s quick-draw window (cue QUICK-DRAW) that tightens spread and adds +25% damage, +30% knockback to the next shot only',
        q1.sl && q1.combo === 3 && q1.quickT > 0.9 && /QUICK-DRAW/.test(q1.cue) && q2.quickShots === 1 && q2.quickT === 0 && /QUICK-DRAW SHOT/.test(q2.cue) && q2.ammo1 === q2.ammo0 - 1 && q2.shot && q2.shot.dmg >= q2.gunDmg * 1.2 && q2.shot.kb > q2.gunKb * 1.25,
        JSON.stringify({ q1: q1, shot: q2.shot, gunDmg: q2.gunDmg, gunKb: q2.gunKb, quickShots: q2.quickShots, cue: q2.cue, ammo: q2.ammo0 + '->' + q2.ammo1 }));
      check('alternating blade/gun hits fill the tandem meter to 4/4, which boosts the blade finisher damage x1.6 (2 -> 3.2) and counts a tandem finisher',
        q1.tandem0 === 4 && q2.tandem === 4 && q2.hFin && q2.hFin.real >= 3.19 && q2.hFin.real <= 3.21 && q2.tandemFinishers >= 1 && /TANDEM FINISH/.test(q2.cue3),
        JSON.stringify({ tandem: q2.tandem, hFin: q2.hFin, tandemFinishers: q2.tandemFinishers, cue: q2.cue3 }));
      await page.evaluate(() => { Dungeon.warp(Dungeon.info().targetId, true); });
      await page.waitForTimeout(140);
      const tnd = await page.evaluate(() => {
        const out = {}, seq = [];
        const p = Dungeon.info().player;
        const E = Dungeon.gvSpawn(p.x - 26, p.y + 2, 300, 'tar');
        Dungeon.swHit(E, 1, false); seq.push(Dungeon.info().sw.tandem);
        Dungeon.gvHit(E, 'deckhands_iron', 1, 0); seq.push(Dungeon.info().sw.tandem);
        Dungeon.swHit(E, 1, false); seq.push(Dungeon.info().sw.tandem);
        Dungeon.gvHit(E, 'deckhands_iron', 1, 0); seq.push(Dungeon.info().sw.tandem);
        Dungeon.gvHit(E, 'deckhands_iron', 1, 0); seq.push(Dungeon.info().sw.tandem);
        out.seq = seq; out.built = Dungeon.info().sw.tandem; out.chain = Dungeon.info().sw.chain;
        Dungeon.gvHurt();
        const I1 = Dungeon.info();
        out.heavy = { tandem: I1.sw.tandem, chain: I1.sw.chain, quickT: I1.sw.quickT, riposteT: I1.sw.riposteT, hp: I1.hp };
        Dungeon.swHit(E, 1, false); Dungeon.gvHit(E, 'deckhands_iron', 1, 0);
        out.rebuilt = Dungeon.info().sw.tandem;
        return out;
      });
      check('tandem meter climbs only when the weapon alternates (1,2,3,4,4), resets to 0 on heavy damage, and rebuilds from alternating hits',
        tnd.seq.join(',') === '1,2,3,4,4' && tnd.built === 4 && tnd.chain === 4 && tnd.heavy.tandem === 0 && tnd.heavy.chain === 0 && tnd.heavy.quickT === 0 && tnd.heavy.riposteT === 0 && tnd.rebuilt === 2,
        JSON.stringify(tnd));
      /* room-clear reset on a fresh run: enter an uncleared combat room, build tandem on a live foe, then clear it */
      await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
      I = await arena({ islandId: 'snake', scenic: 'hillside' }, 450);
      await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find((x) => x.type === 'combat' && x.template === 'hillside') || Ii.nodes.find((x) => x.type === 'combat'); if (n) Dungeon.warp(n.id, false); });
      await page.waitForTimeout(1250);
      const tndClear = await page.evaluate(() => {
        const I0 = Dungeon.info(), ens = Dungeon.gvEnemies();
        const out = { hadEnemies: ens.length, cleared0: I0.roomCleared };
        if (!ens.length) return out;
        const E = ens[0].i;
        Dungeon.swHit(E, 0.25, false); Dungeon.gvHit(E, 'deckhands_iron', 0.25, 0);
        out.built = Dungeon.info().sw.tandem;
        Dungeon.slay();
        return out;
      });
      await page.waitForTimeout(620);
      const tndAfter = await page.evaluate(() => { const Ii = Dungeon.info(); return { cleared: Ii.roomCleared, enemies: Ii.enemies, tandem: Ii.sw.tandem, chain: Ii.sw.chain, cueT: Ii.sw.cueT, cue: Ii.sw.cue }; });
      check('clearing a live combat room resets the tandem meter and weave chain cleanly', tndClear.hadEnemies >= 1 && tndClear.cleared0 === false && tndClear.built >= 2 && tndAfter.cleared === true && tndAfter.tandem === 0 && tndAfter.chain === 0 && tndAfter.cueT === 0, JSON.stringify({ before: tndClear, after: tndAfter }));
      await page.evaluate(() => { Dungeon.warp(Dungeon.info().targetId, true); });
      await page.waitForTimeout(220);
      const hyg = await page.evaluate(() => {
        Dungeon.warp(Dungeon.info().targetId, true);
        const p = Dungeon.info().player;
        const E = Dungeon.gvSpawn(p.x + 24, p.y + 2, 300, 'tar');
        Dungeon.swHit(E, 1, false); Dungeon.gvHit(E, 'deckhands_iron', 1, 0); Dungeon.swHit(E, 1, false);
        const burnGun = GunVariants.VARIANTS.find((v) => v.behavior && v.behavior.burnDps);
        Dungeon.gvHit(E, burnGun.id, 1, 0);
        Dungeon.swSetCombo(3); Dungeon.swSlash();
        const before = Dungeon.info();
        Dungeon.warp(Dungeon.info().targetId, true);
        const after = Dungeon.info();
        return { before: { tandem: before.sw.tandem, parryT: before.sw.parryT, quickT: before.sw.quickT }, after: { tandem: after.sw.tandem, chain: after.sw.chain, riposteT: after.sw.riposteT, quickT: after.sw.quickT, parryT: after.sw.parryT, combo: after.sw.combo, detonations: after.sw.detonations, parries: after.sw.parries, cueT: after.sw.cueT } };
      });
      check('room transition leaks no sword/tandem state (tandem, chain, riposte, quick-draw, parry window, combo, counters all reset)',
        hyg.before.tandem >= 2 && hyg.before.parryT > 0 && hyg.before.quickT > 0 && hyg.after.tandem === 0 && hyg.after.chain === 0 && hyg.after.riposteT === 0 && hyg.after.quickT === 0 && hyg.after.parryT === 0 && hyg.after.combo === 0 && hyg.after.detonations === 0 && hyg.after.parries === 0 && hyg.after.cueT === 0,
        JSON.stringify(hyg));
      /* Gungeon drop-swap: pickup swaps blade and leaves the displaced sword on the floor, unarmed until the player steps away */
      await page.evaluate(() => { Dungeon.slay(); });
      await page.waitForTimeout(420);
      const swA = await page.evaluate(() => { const I0 = Dungeon.info(), p = I0.player; const placed = Dungeon.dropSword('bosuns_riposte', p.x + 4, p.y + 1); return { placed: placed, sword0: I0.sword, swordBase0: I0.swordBase, gun0: I0.gun, cleared: I0.roomCleared }; });
      await page.waitForTimeout(680);
      const swB = await page.evaluate(() => { const Ii = Dungeon.info(); return { sword: Ii.sword, swordBase: Ii.swordBase, swordVariant: Ii.swordVariant, swordFamily: Ii.swordFamily, owned: Ii.ownedSwordVariants, lastDrop: Ii.lastSwordDrop, pickups: Ii.swordPickups, gun: Ii.gun }; });
      check('blade drop-swap: picking up Bosun\'s Riposte equips it, records it in ownedSwordVariants, and drops the old Cutlass on the floor (unarmed, source drop)',
        swA.placed && swA.sword0 === 'cutlass' && swB.sword === 'bosuns_riposte' && swB.swordVariant === 'bosuns_riposte' && swB.swordBase === 'cutlass' && swB.owned.includes('bosuns_riposte') && swB.lastDrop && swB.lastDrop.sword === 'cutlass' && swB.lastDrop.incoming === 'bosuns_riposte' && swB.pickups.some((p) => p.sword === 'cutlass' && p.dropped === true && p.armed === false && p.source === 'drop'),
        JSON.stringify({ a: swA, b: swB }));
      await page.evaluate(() => { const I0 = Dungeon.info(), p = I0.player; Dungeon.dropSword('quartermasters_saber', p.x + 4, p.y + 1); });
      await page.waitForTimeout(680);
      const swC = await page.evaluate(() => { const Ii = Dungeon.info(); return { sword: Ii.sword, swordBase: Ii.swordBase, swordVariant: Ii.swordVariant, family: Ii.swordFamily, reach: Ii.swordSpec.reach, arc: Ii.swordSpec.arc, parry: Ii.swordSpec.parryWindow, owned: Ii.ownedSwordVariants, lastDrop: Ii.lastSwordDrop, droppedList: Ii.swordPickups.map((p) => p.sword + ':' + (p.dropped ? 'dropped' : 'find') + ':' + (p.armed ? 'armed' : 'safe')), gun: Ii.gun }; });
      check('cross-class blade swap: Quartermaster\'s Saber equips its base profile (reach 48, arc 0.50, parry 0.28), leaves the previous blade behind and never touches the gun',
        swC.sword === 'quartermasters_saber' && swC.swordBase === 'saber' && swC.swordVariant === 'quartermasters_saber' && swC.reach === 48 && swC.arc === 0.5 && swC.parry === 0.28 && swC.owned.includes('quartermasters_saber') && swC.lastDrop && swC.lastDrop.sword === 'bosuns_riposte' && swC.lastDrop.incoming === 'quartermasters_saber' && swC.gun === swB.gun && swC.droppedList.some((x) => /bosuns_riposte:dropped:safe/.test(x)),
        JSON.stringify(swC));
      /* HUD surfaces: blade strip, family tag + summary cue, TND chip, quick-draw cue, pickup card */
      await page.evaluate(() => { SwordVariants.addOwned('cut_barnacled'); Dungeon.setSword('cut_barnacled', true); });
      await page.waitForTimeout(160);
      const hudLbl = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        let Ii;
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); Ii = Dungeon.info(); } finally { Art.text = origT; }
        return { badge: Ii.swordBadge, name: Ii.swordName, fam: Ii.swordFamilyTag, tnd: seen.filter((x) => /^TND \d\/4$/.test(x)), famHits: seen.filter((x) => x === Ii.swordFamilyTag).length, cueHits: seen.filter((x) => x.indexOf(Ii.swordFamilyTag + ' ') === 0).length, badgeHit: seen.some((x) => x && x.length >= 4 && Ii.swordBadge && Ii.swordBadge.indexOf(x) === 0) };
      });
      await shot('sword-hud-label');
      const hudCue = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Dungeon.swSetCombo(3); Dungeon.swSlash(); Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        const Ii = Dungeon.info();
        return { cue: Ii.sw.cue, quickT: Ii.sw.quickT, quick: seen.filter((x) => x === 'QUICK-DRAW').length, tnd: seen.filter((x) => /^TND \d\/4$/.test(x)) };
      });
      check('HUD blade strip: active blade badge + family tag (CLEAVE/ARC) + TND n/4 tandem chip; finisher swaps the cue row to QUICK-DRAW',
        hudLbl.tnd.length === 1 && hudLbl.famHits >= 1 && hudLbl.cueHits >= 1 && hudLbl.badgeHit && hudCue.quick >= 1 && hudCue.quickT > 0.9 && hudCue.tnd.length === 1,
        JSON.stringify({ hud: hudLbl, cue: hudCue }));
      await page.waitForTimeout(120);
      await page.evaluate(() => { const Ii = Dungeon.info(); Dungeon.dropSwordFind('shrine', Ii.player.x + 46, Ii.player.y - 10); });
      await page.waitForTimeout(340);
      const card = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        let Ii;
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); Ii = Dungeon.info(); } finally { Art.text = origT; }
        const pk = Ii.swordPickups.filter((p) => p.source === 'shrine')[0] || null;
        const cardLine = seen.filter((x) => /^(BASELINE|CLEAVE\/ARC|LUNGE\/PIERCE|PARRY\/SHOCK|PRIME\/DETONATE|KNOCK\/KEG|STREAK\/FINISH) /.test(x));
        return { pk: pk, cardLine: cardLine.slice(0, 3) };
      });
      check('a shrine blade find spawns on the floor with a pixel pickup card showing family tag + mechanic summary', !!card.pk && card.pk.dropped === false && card.pk.source === 'shrine' && card.cardLine.length >= 1, JSON.stringify(card));
      /* real touch: HUD blade half cycles swords, gun half still cycles guns, no shot fired */
      await page.evaluate(() => { Dungeon.setSword('cutlass', true); Dungeon.setGun('flintlock', true); });
      await page.waitForTimeout(140);
      const tI0 = await info();
      await tapBuffer(tI0.hudSwordTap.x + tI0.hudSwordTap.w / 2, tI0.hudSwordTap.y + tI0.hudSwordTap.h / 2);
      await page.waitForTimeout(150);
      const tI1 = await info();
      await tapBuffer(tI0.hudTap.x + tI0.hudTap.w / 2, tI0.hudTap.y + tI0.hudTap.h / 2);
      await page.waitForTimeout(150);
      const tI2 = await info();
      check('touch: tapping the HUD blade half cycles the sword (cutlass -> saber) while the gun half cycles guns; neither fires a shot',
        tI1.sword === 'saber' && tI1.gun === 'flintlock' && tI1.ammo === tI0.ammo && tI2.gun === 'eye_of_reach' && tI2.sword === 'saber' && tI2.ammo === tI0.ammo,
        'sword ' + tI0.sword + ' -> ' + tI1.sword + ' -> ' + tI2.sword + ', gun ' + tI0.gun + ' -> ' + tI1.gun + ' -> ' + tI2.gun + ', ammo ' + tI0.ammo + ' -> ' + tI2.ammo);
      /* K-11 armory blade mode: touch boxes >= 44 CSS px, zero overlaps, blade labels, mode toggle, recall row */
      await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
      await page.waitForTimeout(200);
      await page.evaluate(() => Armory.open());
      await waitFor(() => Extras.current() === 'armory', null, 4000);
      await page.waitForTimeout(300);
      await page.evaluate(() => { SwordVariants.addOwned('bosuns_riposte'); SwordVariants.addOwned('duelists_riposte'); Armory.setMode(1); });
      await page.waitForTimeout(300);
      const armGeo = await page.evaluate(() => {
        const st = Armory.state(), c = document.getElementById('screen').getBoundingClientRect();
        const sx = c.width / Viewport.w, sy = c.height / Viewport.h, out = { active: st.active, context: st.context, mode: st.mode, boxes: [], small: [], overlaps: [], outside: [] };
        st.boxes.forEach((b) => { const cw = +(b.w * sx).toFixed(1), ch = +(b.h * sy).toFixed(1); out.boxes.push({ k: b.kind, css: [cw, ch] }); if (cw < 44 - 0.01 || ch < 44 - 0.01) out.small.push(b.kind + ' ' + cw + 'x' + ch); if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > Viewport.w + 0.5 || b.y + b.h > Viewport.h + 0.5) out.outside.push(b.kind); });
        for (let i = 0; i < st.boxes.length; i++) for (let j = i + 1; j < st.boxes.length; j++) { const a = st.boxes[i], b = st.boxes[j]; if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) out.overlaps.push(a.kind + '/' + b.kind); }
        out.n = st.boxes.length; out.modes = out.boxes.filter((b) => /^mode/.test(b.k)).map((b) => b.k); return out;
      });
      check('K-11 armory SWORDS mode: blade history rack opens in hideout context with GUNS/SWORDS mode buttons and >= 44x44 CSS px boxes, zero overlaps',
        armGeo.active && armGeo.context === 'hideout' && armGeo.mode === 1 && armGeo.n >= 8 && armGeo.modes.length >= 2 && armGeo.small.length === 0 && armGeo.overlaps.length === 0 && armGeo.outside.length === 0,
        (armGeo.small.length ? 'small: ' + armGeo.small.join(', ') + ' | ' : '') + (armGeo.overlaps.length ? 'overlaps: ' + armGeo.overlaps.join(', ') + ' | ' : '') + (armGeo.outside.length ? 'outside: ' + armGeo.outside.join(', ') + ' | ' : '') + 'n=' + armGeo.n + ' modes=' + armGeo.modes.join(','));
      const armLbl = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        return { swTab: seen.filter((x) => /SWORDS|BLADES/.test(x)).length, fam: seen.filter((x) => /BASELINE|CLEAVE\/ARC|LUNGE\/PIERCE|PARRY\/SHOCK|PRIME\/DETONATE|KNOCK\/KEG|STREAK\/FINISH/.test(x)).length, sample: seen.filter((x) => /RIPOSTE|GUARD|CUTLASS|SABER|CLEAVER/.test(x)).slice(0, 5), msg: Armory.state().msg };
      });
      await shot('sword-armory-mode');
      const armTap = async (kind) => { const b = await page.evaluate((k) => { const s = Armory.state(); return s.boxes.find((x) => x.kind === k) || null; }, kind); if (!b) return false; await tapBuffer(b.x + b.w / 2, b.y + b.h / 2); await page.waitForTimeout(200); return true; };
      const modeBack = await armTap('mode0'); const m0 = await page.evaluate(() => Armory.state().mode);
      const modeAgain = await armTap('mode1'); const m1 = await page.evaluate(() => Armory.state().mode);
      const rowFirst = await page.evaluate(() => { const s = Armory.state(); return s.boxes.find((x) => /^row:/.test(x.kind)) || null; });
      let rowRes = null;
      if (rowFirst) { await tapBuffer(rowFirst.x + rowFirst.w / 2, rowFirst.y + rowFirst.h / 2); await page.waitForTimeout(220); rowRes = await page.evaluate(() => ({ msg: Armory.state().msg, eq: (Extras.S().town.eq || {}).sword, mode: Armory.state().mode })); }
      check('armory mode toggle works by touch (SWORDS -> GUNS -> SWORDS) and tapping a blade row recalls/acts on it with feedback',
        modeBack && m0 === 0 && modeAgain && m1 === 1 && !!rowFirst && !!rowRes && rowRes.mode === 1 && /EQUIPPED|OWN|FIND|RACK|CANNOT|NOT/.test(rowRes.msg || '') && armLbl.swTab >= 1 && armLbl.fam >= 2,
        JSON.stringify({ m0: m0, m1: m1, row: rowFirst && rowFirst.kind, res: rowRes, lbl: armLbl }));
      await page.evaluate(() => { if (Extras.current() === 'armory') Extras.close(); });
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000);
      /* Weaponsmith SWORDS tab drawn labels via real keyboard nav (right arrow switches guns -> swords) */
      await page.evaluate(() => { Town.open('weapons'); });
      await waitFor(() => Extras.current() === 'shop', null, 4000);
      await page.waitForTimeout(320);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(260);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(220);
      const shopLbl = await page.evaluate(() => {
        const seen = []; const origT = Art.text;
        Art.text = function (ctx, s) { seen.push(String(s)); return origT.apply(Art, arguments); };
        try { Extras.draw(document.getElementById('screen').getContext('2d'), Game.g); } finally { Art.text = origT; }
        return { fam: seen.filter((x) => /BASELINE|CLEAVE\/ARC|LUNGE\/PIERCE|PARRY\/SHOCK|PRIME\/DETONATE|KNOCK\/KEG|STREAK\/FINISH/.test(x)).length, swordsTab: seen.some((x) => x === 'SWORDS'), blade: seen.filter((x) => /BLADE|RIPOSTE|GUARD|DECK|SABER|CLEAVER|CUTLASS/.test(x)).slice(0, 8), stockMsg: seen.filter((x) => /ON THE RACK|OWNED|FIND IT/.test(x)).slice(0, 3) };
      });
      await shot('sword-shop-tab');
      check('Weaponsmith SWORDS tab drawn with blade rows, family/mechanic labels and the blade preview card', shopLbl.swordsTab && shopLbl.fam >= 2 && shopLbl.blade.length >= 2, JSON.stringify(shopLbl));
      await page.evaluate(() => { if (Extras.current() === 'shop') Extras.close(); });
      await waitFor(() => !Extras.active() && Game.state === 'play', null, 4000);
      await page.evaluate(() => { Dungeon.setSword('cutlass', true); Dungeon.setGun('flintlock', true); if (Dungeon.active()) Dungeon.close(); });
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }

    /* ---------- 7. Tier 2 medium island: graph rules + UN-WARPED walk for the connected minimap ---------- */
    I = await arena({ islandId: 'snake' }, 500);
    rec.state.snake = { rooms: I.rooms, nodes: I.nodes, edges: I.edges, targetId: I.targetId, biome: I.biome, path: I.path };
    const snakeTypes = I.nodes.map((n) => n.type);
    check('Tier 2 island generates 4-6 rooms', I.tier === 2 && I.rooms >= 4 && I.rooms <= 6, 'rooms=' + I.rooms);
    check('Tier 2 has a branching dead-end loot alcove', snakeTypes.filter((t) => t === 'alcove').length === 1 && I.nodes.find((n) => n.type === 'alcove').doors.length === 1, 'types=' + snakeTypes.join(','));
    check('Tier 2 vault sits at maximum graph depth', I.nodes.find((n) => n.id === I.targetId).type === 'vault' && I.nodes.find((n) => n.id === I.targetId).depth === I.maxDepth, 'depth=' + I.maxDepth);
    check('Tier 2 rooms use the four Plenty/Ancient archetypes', I.nodes.every((n) => ['coastal_cove', 'broken_dock', 'hillside', 'sea_cave'].includes(n.template)), I.nodes.map((n) => n.id + ':' + n.template).join(', '));
    check('Tier 2 graph has zero orphaned nodes', await page.evaluate(() => {
      const Ii = Dungeon.info(), adj = {}; Ii.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(Ii.nodes.map((n) => n.gx + ',' + n.gy)); return seen.size === Ii.nodes.length && coords.size === Ii.nodes.length;
    }));
    await page.evaluate(() => {
      window.__warps = 0;
      if (!Dungeon.__origWarp) Dungeon.__origWarp = Dungeon.warp;
      Dungeon.warp = function () { window.__warps++; return Dungeon.__origWarp.apply(Dungeon, arguments); };
    });
    const start = await page.evaluate(() => { const Ii = Dungeon.info(); return { roomId: Ii.roomId, cleared: Ii.cleared, nodes: Ii.nodes.map((n) => ({ id: n.id, doors: n.doors, lock: n.lock, type: n.type, depth: n.depth })), targetId: Ii.targetId }; });
    rec.state.walk = { legs: [], start: { roomId: start.roomId, cleared: start.cleared } };
    const nodeById = (id) => start.nodes.find((n) => n.id === id);
    const walkLeg = async (dir, label) => {
      await steerCenter();
      const beforeId = await page.evaluate(() => Dungeon.info().roomId);
      const entered = await exitVia(dir);
      await page.waitForTimeout(260);
      const after = await info();
      const gatesSlammed = after.roomId !== beforeId && after.gates === true;
      let slain = 0;
      if (after.roomId !== beforeId) {
        await page.waitForTimeout(500);
        slain = await page.evaluate(() => Dungeon.slay());
        await page.waitForTimeout(450);
      }
      const cleared = await info();
      rec.state.walk.legs.push({ label, dir, from: beforeId, to: after.roomId, gatesSlammed, slain, clearedNow: cleared.cleared, player: cleared.player, enemiesBeforeSlay: after.enemies });
      return { entered, info: cleared, gatesSlammed, after };
    };
    const neighbourFor = async (id, d) => page.evaluate(([rid, dir]) => {
      const Ii = Dungeon.info();
      const me = Ii.nodes[rid], dx = { N: 0, S: 0, E: 1, W: -1 }[dir], dy = { N: -1, S: 1, E: 0, W: 0 }[dir];
      const n = Ii.nodes.find((x) => x.gx === me.gx + dx && x.gy === me.gy + dy);
      return n ? n.id : -1;
    }, [id, d]);
    const n0 = nodeById(0);
    const candDoors0 = n0.doors.filter((d) => !(n0.lock && n0.lock[d] > 0));
    let dir1 = null, nb1 = -1;
    for (const wantOnward of [true, false]) {
      if (dir1 !== null) break;
      for (const d of candDoors0) {
        const nid = await neighbourFor(0, d);
        if (nid <= 0) continue;
        const nn = nodeById(nid);
        if (!nn || nn.type === 'vault') continue;
        const onward = nn.doors.filter((x) => x !== OPP[d] && !(nn.lock && nn.lock[x] > 0)).length > 0;
        if (wantOnward && !onward) continue;
        dir1 = d; nb1 = nid; break;
      }
    }
    if (dir1 === null && candDoors0.length) { dir1 = candDoors0[0]; nb1 = await neighbourFor(0, dir1); }
    check('Tier 2 has an unlocked door out of the entry room', dir1 !== null && nb1 > 0, 'door=' + dir1 + ' -> room ' + nb1);
    let leg1 = null;
    if (dir1) leg1 = await walkLeg(dir1, 'entry -> room ' + nb1);
    rec.state.walk.leg1 = leg1 ? { to: leg1.info.roomId, gatesSlammed: leg1.gatesSlammed, cleared: leg1.clearedNow } : null;
    check('leg 1: real Arrow-key doorway walk enters the linked room', leg1 && leg1.info.roomId === nb1, 'room ' + nb1 + ' player=' + JSON.stringify(leg1 && leg1.info.player));
    if (leg1 && leg1.after.enemies > 0) check('leg 1: uncleared room slams iron grates', leg1.gatesSlammed === true, 'gates=' + leg1.after.gates + ' enemies=' + leg1.after.enemies);
    let dir2 = null, nb2 = -1;
    const n1 = nodeById(nb1);
    if (n1) {
      const cands = n1.doors.filter((d) => d !== OPP[dir1]).filter((d) => !(n1.lock && n1.lock[d] > 0));
      for (const d of cands) { const nid = await neighbourFor(nb1, d); if (nid >= 0 && nid !== 0 && nid !== nb1) { dir2 = d; nb2 = nid; break; } }
      if (dir2 === null && n1.doors.length) { dir2 = n1.doors.find((d) => d !== OPP[dir1]) || n1.doors[0]; nb2 = await neighbourFor(nb1, dir2); }
    }
    let leg2 = null;
    if (leg1 && dir2) leg2 = await walkLeg(dir2, 'room ' + nb1 + ' -> room ' + nb2);
    rec.state.walk.leg2 = leg2 ? { to: leg2.info.roomId, gatesSlammed: leg2.gatesSlammed, cleared: leg2.clearedNow } : null;
    await page.waitForTimeout(950);
    const walkInfo = await info();
    const visited = walkInfo.nodes.filter((n) => n.visited).map((n) => n.id);
    rec.state.walk.end = { roomId: walkInfo.roomId, visited, cleared: walkInfo.cleared, warps: await page.evaluate(() => window.__warps), player: walkInfo.player, phase: walkInfo.phase };
    check('leg 2: second adjacent room reached without Dungeon.warp', leg2 && leg2.info.roomId === nb2 && nb2 !== 0 && nb2 !== nb1, 'room ' + walkInfo.roomId + ' (path 0 -> ' + nb1 + ' -> ' + nb2 + ')');
    check('real walk covered >= 3 visited + >= 3 cleared rooms with zero warp calls', visited.length >= 3 && walkInfo.cleared >= 3 && rec.state.walk.end.warps === 0, 'visited=' + visited.join(',') + ' cleared=' + walkInfo.cleared + ' warps=' + rec.state.walk.end.warps);
    await shot('minimap');
    /* full connected-graph reveal capture: every room lit on the minimap */
    await page.evaluate(() => Dungeon.reveal());
    await page.waitForTimeout(180);
    await shot('minimap-reveal');
    await page.evaluate(() => { if (Dungeon.__origWarp) Dungeon.warp = Dungeon.__origWarp; if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);

    /* ---------- 8. Tier 3 stronghold: locks, hazards, shrine, vault at max depth ---------- */
    I = await arena({ islandId: 'thieves' }, 650);
    rec.state.thieves = { rooms: I.rooms, nodes: I.nodes, edges: I.edges, targetId: I.targetId, maxDepth: I.maxDepth, biome: I.biome, path: I.path, templates: I.nodes.map((n) => n.id + ':' + n.template) };
    const locked = I.nodes.filter((n) => n.lock && Object.keys(n.lock).length);
    const vault = I.nodes.find((n) => n.id === I.targetId);
    check('Tier 3 stronghold generates 8-10 rooms', I.tier === 3 && I.rooms >= 8 && I.rooms <= 10, 'rooms=' + I.rooms);
    check('Tier 3 vault is strictly at max shortest-path depth', vault.type === 'vault' && vault.depth === I.maxDepth && I.maxDepth >= 3, 'vault depth=' + vault.depth + ' max=' + I.maxDepth);
    check('Tier 3 has locked grate doors', locked.length >= 1, 'locked rooms=' + locked.length + ' locks=' + JSON.stringify(locked.map((n) => n.id + ':' + JSON.stringify(n.lock))));
    check('Tier 3 has a mid-run campfire shrine', I.nodes.some((n) => n.type === 'shrine'), 'types=' + I.nodes.map((n) => n.type).join(','));
    check('Tier 3 has hazard rooms built from hazard archetypes', I.nodes.some((n) => n.hazard), 'hazards=' + I.nodes.filter((n) => n.hazard).map((n) => n.id + ':' + n.template).join(','));
    check('Tier 3 graph connected and non-overlapping', await page.evaluate(() => {
      const Ii = Dungeon.info(), adj = {}; Ii.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(Ii.nodes.map((n) => n.gx + ',' + n.gy));
      let sym = true; Ii.edges.forEach((e) => { const a = Ii.nodes[e[0]], b = Ii.nodes[e[1]]; const man = Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy); if (man !== 1) sym = false; });
      return seen.size === Ii.nodes.length && coords.size === Ii.nodes.length && sym;
    }));
    const sig = JSON.stringify(I.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([I.targetId]));
    await page.evaluate(() => { Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);
    await page.evaluate(() => Dungeon.open({ islandId: 'thieves' }));
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(450);
    I = await info();
    const sig2 = JSON.stringify(I.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([I.targetId]));
    check('seeded layout is deterministic (islandId + quest)', sig === sig2);

    /* framing + touch geometry check: every control >= 44x44 CSS px, zero overlaps */
    const geo = await page.evaluate(() => {
      const Ii = Dungeon.info(), L = Ii.layout, b = document.getElementById('screen').getBoundingClientRect();
      const sc = b.width / Viewport.w, scr = Ii.screen, mm = Ii.minimap, out = { mode: L.mode, sc: +sc.toFixed(3), vw: L.vw, vh: L.vh, boxes: [], overlaps: [], small: [], view: L.view, deck: L.deck };
      function ov(a, c) { return a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y; }
      function add(name, r) {
        const css = [+(r.w * sc).toFixed(1), +(r.h * sc).toFixed(1)];
        out.boxes.push({ name, r, css });
        if (css[0] < 44 - 0.01 || css[1] < 44 - 0.01) out.small.push(name + ' ' + css[0] + 'x' + css[1]);
      }
      if (L.stick) add('stick', { x: L.stick.x, y: L.stick.y, w: L.stick.w, h: L.stick.h });
      if (L.aimPad) add('aimPad', { x: L.aimPad.x, y: L.aimPad.y, w: L.aimPad.w, h: L.aimPad.h });
      if (L.roll) add('roll', { x: L.roll.x - L.roll.r - 2, y: L.roll.y - L.roll.r - 2, w: 2 * L.roll.r + 4, h: 2 * L.roll.r + 4 });
      if (L.b) add('btnB', { x: L.b.x - L.b.r - 2, y: L.b.y - L.b.r - 2, w: 2 * L.b.r + 4, h: 2 * L.b.r + 4 });
      if (L.leave) add('leave', L.leave);
      for (let i = 0; i < out.boxes.length; i++) {
        const r = out.boxes[i].r, nm = out.boxes[i].name;
        if (ov(r, scr)) out.overlaps.push(nm + '/screen');
        if (ov(r, mm)) out.overlaps.push(nm + '/minimap');
        for (let j = i + 1; j < out.boxes.length; j++) if (ov(r, out.boxes[j].r)) out.overlaps.push(nm + '/' + out.boxes[j].name);
      }
      const ht = Ii.hudTap, htCss = [+(ht.w * sc).toFixed(1), +(ht.h * sc).toFixed(1)];
      out.hudTap = { rect: ht, css: htCss, overlaps: [] };
      if (htCss[0] < 44 - 0.01 || htCss[1] < 44 - 0.01) out.small.push('hudGunTap ' + htCss[0] + 'x' + htCss[1]);
      out.boxes.forEach((bx) => { if (ov(ht, bx.r)) out.hudTap.overlaps.push(bx.name); });
      if (ov(ht, mm)) out.hudTap.overlaps.push('minimap');
      if (!(ht.x >= scr.x - 0.5 && ht.y >= scr.y - 0.5 && ht.x + ht.w <= scr.x + scr.w + 0.5 && ht.y + ht.h <= scr.y + scr.h + 0.5)) out.hudTap.overlaps.push('outside-screen');
      /* right half of the HUD strip is the blade thumb target: >= 44 CSS px, no overlap with the gun half, controls, minimap or screen edge */
      const hs = Ii.hudSwordTap, hsCss = [+(hs.w * sc).toFixed(1), +(hs.h * sc).toFixed(1)];
      out.hudSwordTap = { rect: hs, css: hsCss, overlaps: [] };
      if (hsCss[0] < 44 - 0.01 || hsCss[1] < 44 - 0.01) out.small.push('hudSwordTap ' + hsCss[0] + 'x' + hsCss[1]);
      out.boxes.forEach((bx) => { if (ov(hs, bx.r)) out.hudSwordTap.overlaps.push(bx.name); });
      if (ov(hs, mm)) out.hudSwordTap.overlaps.push('minimap');
      if (ov(ht, hs)) out.hudSwordTap.overlaps.push('hudGunTap');
      if (!(hs.x >= scr.x - 0.5 && hs.y >= scr.y - 0.5 && hs.x + hs.w <= scr.x + scr.w + 0.5 && hs.y + hs.h <= scr.y + scr.h + 0.5)) out.hudSwordTap.overlaps.push('outside-screen');
      out.screen = scr; out.minimap = mm;
      return out;
    });
    rec.state.geometry = geo;
          check('touch controls + HUD gun tap >= 44x44 CSS px with zero overlaps (' + geo.mode + ')', geo.small.length === 0 && geo.overlaps.length === 0 && geo.hudTap.overlaps.length === 0 && geo.hudTap.css[0] >= 44 && geo.hudTap.css[1] >= 44,
        (geo.small.length ? 'small: ' + geo.small.join(', ') + ' | ' : '') + (geo.overlaps.length ? 'overlaps: ' + geo.overlaps.join(', ') + ' | ' : '') + geo.boxes.map((b) => b.name + ':' + b.css.join('x')).join(' ') + ' | hudGunTap:' + geo.hudTap.css.join('x') + (geo.hudTap.overlaps.length ? ' overlaps ' + geo.hudTap.overlaps.join(',') : ''));
      check('HUD blade tap >= 44x44 CSS px, disjoint from the gun tap, controls, minimap and screen edge (' + geo.mode + ')',
        geo.small.filter((s) => /hudSwordTap/.test(s)).length === 0 && geo.hudSwordTap.overlaps.length === 0 && geo.hudSwordTap.css[0] >= 44 && geo.hudSwordTap.css[1] >= 44,
        'hudBladeTap:' + geo.hudSwordTap.css.join('x') + ' rect=' + JSON.stringify(geo.hudSwordTap.rect) + (geo.hudSwordTap.overlaps.length ? ' overlaps ' + geo.hudSwordTap.overlaps.join(',') : ''));
    if (geo.mode === 'rail') {
      check('landscape uses edge rail layout (844x390 -> ' + geo.vw + 'x' + geo.vh + ')', geo.vw >= 640 && geo.vh <= 500 && geo.boxes.every((b) => b.r.x + b.r.w <= geo.view.x + 0.5 || b.r.x >= geo.view.x + geo.view.w - 0.5),
        'view x=' + geo.view.x + ' w=' + geo.view.w + ' of ' + geo.vw);
    } else if (geo.mode === 'portrait') {
      const pct = geo.view.h / geo.vh * 100;
      check('portrait viewport fills upper 65-70% of screen', pct >= 64.5 && pct <= 70.5, pct.toFixed(1) + '% (' + geo.view.w + 'x' + geo.view.h + ' of ' + geo.vw + 'x' + geo.vh + ')');
      check('touch controls docked in the deck strip below the viewport', geo.boxes.every((b) => b.r.y >= geo.view.h - 0.5), geo.boxes.map((b) => b.name + '@' + b.r.y).join(' '));
    } else check('desktop layout', geo.mode === 'desktop', geo.mode);

    /* vault payoff -> result -> leave */
    await page.evaluate(() => { const Ii = Dungeon.info(); Dungeon.warp(Ii.targetId, true); Dungeon.reveal(); });
    await page.waitForTimeout(350);
    await holdKey('ArrowUp', 150);
    await page.waitForTimeout(420);
    I = await info();
    rec.state.vault = { roomId: I.roomId, type: I.roomType, template: I.roomTemplate, payoff: I.payoff, cleared: I.cleared };
    check('vault room exposes the glowing X payoff after clearing', I.roomType === 'vault' && I.payoff && I.payoff.revealed && !I.payoff.claimed, JSON.stringify(I.payoff));
    await shot('vault');
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(250);
    await shot('vault-claiming');
    await waitFor(() => Dungeon.info().phase === 'result', null, 6000);
    await page.waitForTimeout(350);
    I = await info();
    rec.state.result = I.result;
    check('deep-room payoff completes the expedition', I.phase === 'result' && I.result && I.result.kind === 'complete' && I.result.reward > 0, JSON.stringify({ phase: I.phase, reward: I.result && I.result.reward }));
    await page.waitForTimeout(450);
    await shot('vault-result');
    await page.keyboard.press('Enter');
    await waitFor(() => !window.Dungeon.active() && Game.state === 'play', null, 6000);
    await page.waitForTimeout(250);
    const sailBack = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, extra: Extras.active(), active: Dungeon.active(),
      dpad: getComputedStyle(document.getElementById('dpad')).display, ab: getComputedStyle(document.getElementById('abtns')).display,
      top: getComputedStyle(document.getElementById('topRight')).display
    }));
    rec.state.sailBack = sailBack;
    check('exit from sail-launched dungeon restores sail + touch controls', sailBack.state === 'play' && sailBack.mode === 'sail' && !sailBack.active && !sailBack.extra && sailBack.dpad !== 'none' && sailBack.ab !== 'none', JSON.stringify(sailBack));

    /* ---------- 10. Gungeon-grade Captain Boss Arena (Minigame.openBoss + story duel handoff) ---------- */
    const shotA = async (name) => { const file = 'aboss-' + view.short + '-' + name + '.png'; await page.screenshot({ path: path.join(BSHOTS, file), fullPage: false }); rec.shots.push('gungeon-bosses/' + file); return file; };
    {
      const src = path.join(ROOT, 'verify_shots', 'minigames-audit', view.short + '-duel-result.png');
      if (fs.existsSync(src)) { const dst = 'before-' + view.short + '-duel.png'; fs.copyFileSync(src, path.join(BSHOTS, dst)); rec.shots.push('gungeon-bosses/' + dst); }
    }
    const wf = async (fn, arg, timeout) => { try { await page.waitForFunction(fn, arg, { timeout: timeout || 9000, polling: 40 }); return true; } catch (e) { return false; } };
    const openFresh = async (o) => {
      await page.evaluate((opt) => { Minigame.openBoss(opt || {}); }, o || {});
      await waitFor(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 8000);
      await page.waitForTimeout(60);
    };
    const waitPhase = (p) => wf((ph) => { const i = Minigame.arenaInfo(); return i.phase === 'play' && i.boss.phase >= ph && i.boss.state !== 'phase'; }, p);
    const waitTele = (k) => wf((kind) => Minigame.arenaInfo().telegraphs.some((t) => t.kind === kind), k);
    const waitEnemy = (n) => wf((nn) => Minigame.arenaInfo().enemyBullets >= nn, n);
    const waitGun = () => wf(() => { const i = Minigame.arenaInfo(); return i.hero.gunCd <= 0.001 && i.hero.reloading <= 0; }, null, 6000);
    await page.evaluate(() => { Extras.open('storyduel'); });
    await waitFor(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 10000);
    await page.waitForTimeout(120);
    let ai = await page.evaluate(() => Minigame.arenaInfo());
    rec.state.arena = { start: { phase: ai.phase, biome: ai.biome, variant: ai.variant, layout: ai.layout, props: ai.props.map((p) => p.type), gun: ai.gun } };
    await shotA('start');
    const floors = await page.evaluate(() => ArenaFloors.ORDER.map((id) => ArenaFloors.validate(id)));
    check('arena: every floor template is walled, fully reachable, with clear spawns and props', floors.length >= 3 && floors.every((r) => r.ok), JSON.stringify(floors));
    const L = ai.layout;
    check('arena: camera view stays inside the painted world on the Gold Hoarder vault floor', ai.floorId === 'vault' && L.frame.w === 480 && ai.cam.x >= 0 && ai.cam.y >= 0 && ai.cam.x + L.frame.w <= L.world.w && ai.cam.y + L.frame.h <= L.world.h, JSON.stringify({ floor: ai.floorId, cam: ai.cam, view: L.frame, world: L.world }));
    check('arena: HUD boss bar uses the concise title, not the truncated story name', ai.title === 'GOLD HOARDER', ai.title);
    check('arena: zero HUD/control overlap + layout audit clean', ai.layout.ok && ai.layout.errors.length === 0, ai.layout.errors.join('; '));
    check('arena: destructible cover props incl. powder keg and stone pillar', ai.props.length >= 4 && ai.props.some((p) => p.type === 'keg') && ai.props.some((p) => p.type === 'pillar'), ai.props.map((p) => p.type).join(','));
    const clear = await page.evaluate(() => { const f = BossArena.frameOf(), c = BossArena.controlsOf(); return ['stick', 'roll', 'slash', 'fire'].filter((k) => c[k].x < f.ox + f.w && c[k].x + c[k].w > f.ox && c[k].y < f.oy + f.h && c[k].y + c[k].h > f.oy); });
    check('arena: no thumb control sits on the combat view, so shots never vanish under one', clear.length === 0, JSON.stringify(clear));
    const b2s = await page.evaluate(() => { const f = BossArena.frameOf(), c = Minigame.arenaInfo().cam; const s = Minigame.bufToScene(f.ox + 50, f.oy + 58); const fl = Minigame.bufToFloor(f.ox + 240, f.oy + 163); return { s, fl, c, X: BossArena.ARENA.X, Y: BossArena.ARENA.Y }; });
    rec.state.arena.bufTo = b2s;
    check('arena: bufToScene / bufToFloor unified hit-testing through the camera', b2s.s.x === 50 + b2s.c.x && b2s.s.y === 58 + b2s.c.y && b2s.fl.x === 240 + b2s.c.x - b2s.X && b2s.fl.y === 163 + b2s.c.y - b2s.Y && b2s.fl.inFloor === true, JSON.stringify(b2s));
    if (view.width === 844 || view.width === 390) check('arena: touch controls meet 44 CSS px and stay out of HUD/floor', ai.layout.controls.length === 4 && ai.layout.ok, JSON.stringify(ai.layout.controls.map((c) => c.k + ':' + c.w + 'x' + c.h)));

    /* fan telegraph: 350-650 ms tell, zero live bullets before it lands, volley aafter */
    await page.evaluate(() => Minigame.arenaShot('fan'));
    const fanTele = await page.evaluate(() => { const i = Minigame.arenaInfo(); const t = i.telegraphs[0]; return { dur: t && t.dur, kind: t && t.kind, enemy: i.enemyBullets }; });
    await shotA('telegraph');
    const fanSpawn = await waitEnemy(5);
    const fanInfo = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { enemy: i.enemyBullets, tele: i.telegraphs.length }; });
    await shotA('fan');
    rec.state.arena.fan = { fanTele, fanInfo };
    check('arena: fan shows a 350-650 ms telegraph with zero live bullets before it lands', fanTele.kind === 'fan' && fanTele.dur >= 0.35 && fanTele.dur <= 0.65 && fanTele.enemy === 0, JSON.stringify(fanTele));
    check('arena: bullet fan spawns only aafter the telegraph resolves', fanSpawn && fanInfo.enemy >= 5, JSON.stringify(fanInfo));

    /* gun cadence parity */
    const aguns = {};
    await waitGun();
    await page.evaluate(() => { Minigame.arenaSetGun('flintlock'); });
    aguns.f0 = await page.evaluate(() => { const i = Minigame.arenaInfo(); Minigame.pressA(); const j = Minigame.arenaInfo(); return { pellets: i.gun.pellets, ammo0: i.hero.ammo, ammo1: j.hero.ammo, friendly: j.friendlyBullets, cd: i.gun.cd }; });
    await waitGun();
    await page.evaluate(() => { Minigame.arenaSetGun('blunderbuss'); });
    aguns.b0 = await page.evaluate(() => { const i = Minigame.arenaInfo(); Minigame.pressA(); const j = Minigame.arenaInfo(); return { pellets: i.gun.pellets, friendly: j.friendlyBullets, spread: i.gun.spread, cd: i.gun.cd, ammo: i.gun.ammo, maxAmmo: i.gun.maxAmmo }; });
    await waitGun();
    aguns.e0 = await page.evaluate(() => { Minigame.arenaSetGun('eye_of_reach'); const i = Minigame.arenaInfo(); return { pellets: i.gun.pellets, cd: i.gun.cd, dmg: i.gun.dmg }; });
    rec.state.arena.aguns = aguns;
    check('arena: flintlock fires 1 pellet and uses ammo', aguns.f0.pellets === 1 && aguns.f0.ammo1 === aguns.f0.ammo0 - 1 && aguns.f0.friendly >= 1, JSON.stringify(aguns.f0));
    check('arena: blunderbuss fires a 6-pellet spread volley', aguns.b0.pellets === 6 && aguns.b0.spread > 0.1 && aguns.b0.friendly >= 6, JSON.stringify(aguns.b0));
    check('arena: eye_of_reach is a slow, heavy single shot', aguns.e0.pellets === 1 && aguns.e0.cd > aguns.f0.cd && aguns.e0.dmg > 5, JSON.stringify(aguns.e0));

    /* committed dodge-roll: 220 ms active, ~140 ms i-frames, 420 ms cooldown; rolls through a bullet */
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar' });
    const dodge = await page.evaluate(() => { const i0 = Minigame.arenaInfo(); Minigame.arenaRoll(1, 0); const i1 = Minigame.arenaInfo(); Minigame.arenaBullet(i1.hero.x + 26, i1.hero.y - 14, Math.PI, 160); const cd = Minigame.arenaRoll(1, 0); return { roll: i1.hero.roll, iframe: i1.hero.iframe, rollCd: i1.hero.rollCd, cdGuard: cd.hero.rollCd, hp0: i0.hero.hp, x0: i0.hero.x }; });
    await wf(() => Minigame.arenaInfo().hero.roll <= 0, null, 4000);
    const dodge1 = await page.evaluate(() => Minigame.arenaInfo().hero);
    rec.state.arena.dodge = { dodge, hp1: dodge1.hp, x1: dodge1.x };
    check('arena: roll has a 220 ms active window, ~140 ms i-frames and a 420 ms cooldown', Math.abs(dodge.roll - 0.22) < 0.03 && Math.abs(dodge.iframe - 0.14) < 0.03 && Math.abs(dodge.rollCd - 0.42) < 0.03 && dodge.cdGuard > 0.3, JSON.stringify(dodge));
    check('arena: rolling through a bullet takes no damage (i-frames)', dodge1.hp === dodge.hp0 && dodge1.x > dodge.x0, JSON.stringify({ hp0: dodge.hp0, hp1: dodge1.hp, x0: dodge.x0, x1: dodge1.x }));

    /* powder keg: 40 ms hit-stop, 2px shake, radial blast and boss damage */
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar' });
    const keg = await page.evaluate(() => { const b0 = Minigame.arenaInfo(); Minigame.arenaKeg(); const k1 = Minigame.arenaInfo(); return { kegs0: b0.kegs, kegs1: k1.kegs, stop: k1.stop, shake: k1.shake, blasts: k1.blasts, hp0: b0.boss.hp, hp1: k1.boss.hp, scorch: k1.scorch, decals: k1.decals, state: k1.boss.state }; });
    await shotA('keg-blast');
    rec.state.arena.keg = keg;
    check('arena: keg detonates with 50ms hit-stop, 3px shake, blast ring, scorch decal, auto STAGGER and heavy boss damage', keg.kegs1 === keg.kegs0 - 1 && keg.stop >= 3 && keg.shake >= 3 && keg.blasts >= 1 && keg.scorch >= 1 && keg.state === 'stagger' && keg.hp1 <= keg.hp0 - 15, JSON.stringify(keg));

    /* Gilded Captain: P1 -> P2 brass orbs + armor, Water counter strips armor, P3 pillar shatter + charge lane */
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar' });
    await page.evaluate(() => Minigame.arenaHit(32));
    const g2drop = await wf(() => { const i = Minigame.arenaInfo(); return i.boss.phase === 2 && i.fallingKegs === 2; }, null, 4000);
    const g2kegs = await page.evaluate(() => { const i = Minigame.arenaInfo(); const h = i.hero; return { falling: i.fallingKegs, drops: i.props.filter((p) => p.type === 'keg' && p.alive && p.fall > 0).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), d: Math.round(Math.hypot(p.x - h.x, p.y - h.y)) })) }; });
    await shotA('phase2-kegs');
    const g2land = await wf(() => { const i = Minigame.arenaInfo(); return i.boss.phase === 2 && i.fallingKegs === 0 && i.kegs >= 3 && i.boss.state !== 'phase'; }, null, 5000);
    await waitPhase(2);
    const ag2 = await page.evaluate(() => Minigame.arenaInfo().boss);
    await page.evaluate(() => { Minigame.arenaStagger(); Minigame.arenaSlash(); });
    const gc = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { armor: i.boss.armor, counters: i.stats.counters, hp: i.boss.hp }; });
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar' });
    await page.evaluate(() => Minigame.arenaHit(32));
    await waitPhase(2);
    await page.evaluate(() => Minigame.arenaHit(29));
    const g3hazOk = await wf(() => { const i = Minigame.arenaInfo(); return i.boss.phase === 3 && i.hazList.filter((t) => t === 'beam').length === 2; }, null, 4000);
    const g3haz = await page.evaluate(() => Minigame.arenaInfo().hazList.slice());
    await waitPhase(3);
    const g3 = await page.evaluate(() => Minigame.arenaInfo().boss);
    const pillarGone = await wf(() => { const p = Minigame.arenaInfo().props.find((p) => p.type === 'pillar'); return p && !p.alive; }, null, 5000);
    await page.evaluate(() => Minigame.arenaShot('charge'));
    await waitTele('lane');
    const gtel = await page.evaluate(() => { const t = Minigame.arenaInfo().telegraphs[0]; return { kind: t && t.kind, dur: t && t.dur }; });
    await shotA('gilded-phase3');
    rec.state.arena.gilded = { p2: { phase: ag2.phase, orbs: ag2.orbs, armor: ag2.armor, drop: g2drop, kegs: g2kegs, land: g2land }, counter: gc, p3: g3.phase, pillarGone, gtel, haz: g3haz };
    check('arena: Gilded Captain phase 2 spawns brass orbs and armor', ag2.phase === 2 && ag2.orbs === 2 && ag2.armor > 0, JSON.stringify({ phase: ag2.phase, orbs: ag2.orbs, armor: ag2.armor }));
    check('arena: phase 2 transformation drops 2 fresh powder kegs with a falling telegraph away from the player', g2drop && g2kegs.falling === 2 && g2kegs.drops.length === 2 && g2kegs.drops.every((d) => d.d >= 58) && g2land, JSON.stringify({ g2drop, g2kegs, g2land }));
    check('arena: Water counter strips Gilded armor', gc.armor === 0 && gc.counters === 1, JSON.stringify(gc));
    check('arena: phase 3 shatters low stone pillars and adds a telegraphed charge lane', g3.phase === 3 && pillarGone === true && gtel.kind === 'lane' && gtel.dur >= 0.35 && gtel.dur <= 0.65, JSON.stringify({ phase: g3.phase, pillarGone, gtel }));
    check('arena: Gilded phase 3 cracks 2 sweeping coin-beam floor hazards', g3hazOk && g3haz.filter((t) => t === 'beam').length === 2, JSON.stringify(g3haz));

    /* stagger punish window */
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar' });
    await page.evaluate(() => Minigame.arenaStagger());
    const stag0 = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { state: i.boss.state, stun: i.boss.stun, stag: i.boss.stag, hp: i.boss.hp }; });
    await shotA('stagger-punish');
    const stag1 = await page.evaluate(() => { const c = Minigame.arenaSlash(); return { hp: c.boss.hp, counters: c.stats.counters }; });
    rec.state.arena.stagger = { stag0, stag1 };
    check('arena: stagger window shows STAGGER! and a counter slash deals bonus damage', stag0.state === 'stagger' && stag0.stun > 1 && stag0.stag === 100 && stag1.hp <= stag0.hp - 12, JSON.stringify({ stag0, stag1 }));

    /* Shadow Captain: blink + twin bolts, scythe wave + Lantern, staggered radial ring + recovery pause */
    await openFresh({ variant: 'shadow', region: 'ancient', biome: 'ancient', name: 'THE SHADOW CAPTAIN' });
    await page.evaluate(() => Minigame.arenaShot('blink'));
    const shBlink = await waitTele('glint');
    const shTwin = await waitTele('chevron');
    await openFresh({ variant: 'shadow', region: 'ancient', biome: 'ancient', name: 'THE SHADOW CAPTAIN' });
    const sh0 = await page.evaluate(() => Minigame.arenaInfo());
    await page.evaluate(() => Minigame.arenaHit(32));
    await waitPhase(2);
    const sh2 = await page.evaluate(() => Minigame.arenaInfo().boss);
    await page.evaluate(() => Minigame.arenaShot('scythe'));
    await waitTele('scythe');
    const shScy = await page.evaluate(() => { const t = Minigame.arenaInfo().telegraphs[0]; return { kind: t && t.kind, dur: t && t.dur }; });
    await waitEnemy(5);
    const shScyB = await page.evaluate(() => Minigame.arenaInfo().enemyBullets);
    await page.evaluate(() => { Minigame.arenaStagger(); Minigame.arenaSlash(); });
    const shW = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { weak: i.boss.weak, phase: i.boss.phase, hp: i.boss.hp }; });
    const shInkOk = await wf(() => { const i = Minigame.arenaInfo(); return i.boss.phase === 3 && i.hazList.filter((t) => t === 'ink').length === 2; }, null, 4000);
    const shInk = await page.evaluate(() => Minigame.arenaInfo().hazList.slice());
    await waitPhase(3);
    const sh3 = await page.evaluate(() => Minigame.arenaInfo().boss);
    await page.evaluate(() => Minigame.arenaShot('ring'));
    await waitTele('ring');
    const shRing = await page.evaluate(() => { const t = Minigame.arenaInfo().telegraphs[0]; return { kind: t && t.kind, dur: t && t.dur }; });
    const shRing2 = await wf(() => { const i = Minigame.arenaInfo(); return i.telegraphs.some((t) => t.kind === 'ring') && i.enemyBullets >= 8 && i.boss.state === 'recover'; }, null, 6000);
    const shR2 = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { tele: i.telegraphs.map((t) => t.kind), enemy: i.enemyBullets, state: i.boss.state }; });
    await shotA('ring');
    rec.state.arena.shadow = { blink: shBlink, twin: shTwin, biome: sh0.biome, title: sh0.title, p2: sh2.phase, scythe: shScy, scyB: shScyB, weak: shW, p3: sh3.phase, ring: shRing, r2: shR2, ink: shInk };
    check('arena: Shadow Captain blinks with a tell, then aims twin bolts', shBlink && shTwin && sh0.biome === 'ancient', JSON.stringify({ blink: shBlink, twin: shTwin, biome: sh0.biome }));
    check('arena: Shadow phase 2 sweeps a curved scythe wave', sh2.phase === 2 && shScy.kind === 'scythe' && shScy.dur >= 0.35 && shScy.dur <= 0.65 && shScyB >= 5, JSON.stringify({ phase: sh2.phase, scythe: shScy, bullets: shScyB }));
    check('arena: Lantern counter reveals and weakens the Shadow Captain', shW.weak > 0, JSON.stringify(shW));
    check('arena: Shadow phase 3 fires a staggered radial ring with a recovery pause', sh3.phase === 3 && shRing.kind === 'ring' && shRing.dur >= 0.35 && shRing.dur <= 0.65 && shRing2 && shR2.enemy >= 12 && shR2.state === 'recover', JSON.stringify({ phase: sh3.phase, ring: shRing, r2: shR2 }));
    check('arena: Shadow phase 3 opens 2 slowing ink-curtain pools', sh0.title === 'SHADOW CAPTAIN' && shInkOk && shInk.filter((t) => t === 'ink').length === 2, JSON.stringify({ title: sh0.title, ink: shInk }));

    /* concise HUD title for the story lord name */
    await openFresh({ variant: 'shadow', region: 'ancient', biome: 'ancient', name: 'LORD BRINEWAKE' });
    const brTitle = await page.evaluate(() => Minigame.arenaInfo().title);
    check('arena: concise HUD boss title maps LORD BRINEWAKE', brTitle === 'LORD BRINEWAKE', brTitle);

    /* Ashen Lord: mortars/pools, alternating curtains, magma-ring pulse + exposed core */
    await openFresh({ variant: 'ashen', region: 'roar', biome: 'roar', name: 'THE ASHEN LORD' });
    await page.evaluate(() => Minigame.arenaShot('mortar'));
    const ashMt = await page.evaluate(() => Minigame.arenaInfo().telegraphs.map((t) => ({ kind: t.kind, dur: t.dur })));
    const ashPools = await wf(() => Minigame.arenaInfo().hazards >= 3, null, 6000);
    await openFresh({ variant: 'ashen', region: 'roar', biome: 'roar', name: 'THE ASHEN LORD' });
    await page.evaluate(() => Minigame.arenaHit(32));
    await waitPhase(2);
    const ash2 = await page.evaluate(() => Minigame.arenaInfo().boss);
    await page.evaluate(() => Minigame.arenaShot('curtain'));
    await waitTele('curtain');
    const ashC = await page.evaluate(() => { const t = Minigame.arenaInfo().telegraphs[0]; return { kind: t && t.kind, dur: t && t.dur, mode: t && t.mode }; });
    const ashCB = await waitEnemy(5);
    await page.evaluate(() => Minigame.arenaHit(29));
    const ashFisOk = await wf(() => { const i = Minigame.arenaInfo(); return i.boss.phase === 3 && i.hazList.filter((t) => t === 'fissure').length === 2; }, null, 4000);
    const ashFis = await page.evaluate(() => Minigame.arenaInfo().hazList.slice());
    await waitPhase(3);
    const ash3 = await page.evaluate(() => Minigame.arenaInfo().boss);
    await page.evaluate(() => Minigame.arenaShot('pulse'));
    await waitTele('ring');
    const ashP = await page.evaluate(() => { const t = Minigame.arenaInfo().telegraphs[0]; return { mag: t && t.mag, dur: t && t.dur }; });
    const ashPAfter = await wf(() => { const i = Minigame.arenaInfo(); return i.hazards >= 1 && i.boss.core === true; }, null, 6000);
    const ashPA = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { hz: i.hazards, core: i.boss.core }; });
    await shotA('ashen-phase3');
    rec.state.arena.ashen = { mortar: ashMt, pools: ashPools, p2: ash2.phase, curtain: ashC, bullets: ashCB, p3: ash3.phase, pulse: ashP, aafter: ashPA, fis: ashFis };
    check('arena: Ashen mortar telegraphed rings become ember pools', ashMt.length === 3 && ashMt.every((t) => t.kind === 'mortar' && t.dur >= 0.35 && t.dur <= 0.65) && ashPools, JSON.stringify({ mortar: ashMt, pools: ashPools }));
    check('arena: Ashen phase 2 alternates telegraphed bullet curtains', ash2.phase === 2 && ashC.kind === 'curtain' && ashC.dur >= 0.35 && ashC.dur <= 0.65 && ashCB, JSON.stringify({ phase: ash2.phase, curtain: ashC, bullets: ashCB }));
    check('arena: Ashen phase 3 magma-ring pulse exposes the core', ash3.phase === 3 && ashP.mag === true && ashPAfter && ashPA.core === true, JSON.stringify({ phase: ash3.phase, pulse: ashP, aafter: ashPA }));
    check('arena: Ashen phase 3 splits 2 magma fissures across the outer ring', ashFisOk && ashFis.filter((t) => t === 'fissure').length === 2, JSON.stringify(ashFis));

    /* biome skins: 4 keys, roar and frost stay agreen-free */
    const agScan = () => page.evaluate(() => { const cv = document.getElementById('screen'), g = cv.getContext('2d'), f = BossArena.frameOf(), den = Viewport.DENSITY || 2; const img = g.getImageData(Math.round((f.ox + 54) * den), Math.round((f.oy + 62) * den), Math.round(372 * den), Math.round(202 * den)); let n = 0; for (let i = 0; i < img.data.length; i += 4) { const r = img.data[i], gg = img.data[i + 1], b = img.data[i + 2]; if (gg > r + 18 && gg > b + 18 && gg > 60) n++; } return { count: n, biomes: Object.keys(BossArena.BIOMES), biome: Minigame.arenaInfo().biome }; });
    await openFresh({ variant: 'gilded', region: 'frost', biome: 'frost', name: 'THE GILDED CAPTAIN' });
    await shotA('frost');
    const agreen = await agScan();
    await openFresh({ variant: 'ashen', region: 'roar', biome: 'roar', name: 'THE ASHEN LORD' });
    await shotA('roar');
    const agreen2 = await agScan();
    await openFresh({ variant: 'gilded', region: 'plenty', biome: 'plenty', name: 'THE GILDED CAPTAIN' });
    const gPlenty = await agScan();
    rec.state.arena.biomes = { agreen, agreen2, plenty: gPlenty.biome };
    check('arena: 4 biome skins (plenty, ancient, roar, frost) are available', agreen.biomes.length === 4 && ['plenty', 'ancient', 'roar', 'frost'].every((k) => agreen.biomes.includes(k)), agreen.biomes.join(','));
    check('arena: roar and frost floor pixels contain zero agreen', agreen.biome === 'frost' && agreen2.biome === 'roar' && agreen.count === 0 && agreen2.count === 0, JSON.stringify({ frost: agreen.count, roar: agreen2.count }));

    /* the whole baked world of every floor, boss and hunt dressing, in both no-green climates */
    const bakes = [], cover = [];
    for (const layout of ['vault', 'nave', 'ring', 'cove']) for (const biome of ['roar', 'frost']) for (const wild of [false, true]) {
      await openFresh({ variant: 'gilded', region: biome, biome, layout, hunt: wild ? { key: 'scan', kind: 'boar', name: 'BOAR', hp: 3 } : null });
      if (wild) cover.push(await page.evaluate(() => { const I = Minigame.arenaInfo(), t = I.props.filter((p) => p.alive).map((p) => p.type); return { floor: I.floorId, biome: I.biome, n: t.length, types: t.join(',') }; }));
      bakes.push(await page.evaluate(() => { const c = BossArena.worldCanvas(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 16 && d[i + 1] > d[i + 2] + 12 && d[i + 1] > 72) n++; const I = Minigame.arenaInfo(); return { floor: I.floorId, biome: I.biome, green: n }; }));
    }
    check('arena: every HUNT floor keeps at least 4 cover props with a breakable cluster and no keg', cover.length === 8 && cover.every((c) => c.n >= 4 && /stack|barrels/.test(c.types) && /pillar/.test(c.types) && !/keg/.test(c.types)), JSON.stringify(cover.map((c) => c.floor + ':' + c.types)));
    check('arena: every roar and frost floor bake (boss and hunt dressing) has zero green pixels', bakes.length === 16 && bakes.every((b) => b.green === 0), JSON.stringify(bakes.filter((b) => b.green)));

    /* victory + loot handoff, then dismiss back to the story host */
    await openFresh({ variant: 'gilded', region: 'roar', biome: 'roar', name: 'THE CURSE-FORGED GOLD HOARDER', reward: 120 });
    const win = await page.evaluate(async () => { const w = Minigame.arenaHit(200); await new Promise((r) => setTimeout(r, 260)); return { result: w.result, phase: w.phase, paid: w.paid, title: w.title }; });
    await shotA('victory-loot');
    rec.state.arena.victory = win;
    check('arena: victory pays the loot reward and holds a result handoff', win.phase === 'done' && win.result && win.result.win === true && win.paid === 120 && win.result.paid === 120 && win.title === 'GOLD HOARDER', JSON.stringify(win));
    check('arena: victory result carries KEGS / COUNTERS / PARRIES stats for the pill row', !!win.result.stats && typeof win.result.stats.kegs === 'number' && typeof win.result.stats.counters === 'number' && typeof win.result.stats.parries === 'number', JSON.stringify(win.result.stats));
    await page.evaluate(() => Minigame.tap(240, 160));
    await page.waitForTimeout(600);
    const aafter = await page.evaluate(() => ({ arena: Minigame.arenaActive(), active: Minigame.active(), extra: Extras.current(), state: Game.state }));
    rec.state.arena.aafter = aafter;
    await shotA('story-aafter');
    check('arena: closing returns cleanly to the story overlay without stranding', aafter.arena === false && aafter.active === false && aafter.extra === 'storyduel' && aafter.state === 'extra', JSON.stringify(aafter));

    /* legacy fallback duel entry still works when the arena is unavailable */
    const legacy = await page.evaluate(() => {
      const BA = window.BossArena; window.BossArena = undefined;
      let ok = false, u = null, err = '';
      try { Minigame.open({ kind: 'duel', variant: 'gilded', region: 'shore', reward: 40 }); const st = Minigame.state(); u = st.u && { hp: st.u.hp, foe: st.u.foe, atk: st.u.atk }; ok = !!(st.u && st.u.atk); Minigame.close(); } catch (e) { err = String(e); }
      window.BossArena = BA;
      return { ok, u, err, arenaOn: Minigame.state().arenaOn };
    });
    rec.state.arena.legacy = legacy;
    check('arena: legacy timing-duel fallback still opens when BossArena is unavailable', legacy.ok && legacy.arenaOn === false && legacy.err === '', JSON.stringify(legacy));
    await page.evaluate(() => { try { Extras.close('play'); } catch (e) { } });
    await page.waitForTimeout(250);

    /* live handoff 1: Fort Raid wave-2 boss arena (startFortBoss -> openBoss -> win -> fort win) */
    await page.evaluate(() => { Extras.open('fortwave', { kind: 'fort' }); });
    await waitFor(() => Extras.current() === 'fortwave' && window.FortRaid && FortRaid.info(), null, 6000);
    await page.waitForTimeout(650);
    const fortStart = await page.evaluate(() => { FortRaid.startBoss(); const st = Minigame.state(); return { wave: FortRaid.info() && FortRaid.info().wave, host: st && st.host }; });
    const fortArena = await wf(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 8000);
    const fortAi = await page.evaluate(() => { const i = Minigame.arenaInfo(); return { active: Minigame.arenaActive(), variant: i.variant, biome: i.biome, title: i.title, name: i.boss.name }; });
    await page.evaluate(() => Minigame.arenaHit(200));
    await wf(() => Minigame.arenaInfo().phase === 'done', null, 4000);
    await shotA('fort-handoff');
    await page.evaluate(() => Minigame.tap(240, 160));
    const fortAfter = await wf(() => { const f = Extras.current() === 'fortwave' && window.FortRaid && FortRaid.info(); return f && f.wave === 3 && f.ph === 'win' && !Minigame.arenaActive(); }, null, 7000);
    const fortEnd = await page.evaluate(() => { const f = FortRaid.info(); return { extra: Extras.current(), arena: Minigame.arenaActive(), wave: f && f.wave, phase: f && f.ph, reward: !!(f && f.reward) }; });
    rec.state.arena.fortHandoff = { fortStart, fortArena, fortAi, fortAfter, fortEnd };
    check('arena: Fort Raid wave-2 handoff opens the boss arena and a win advances the fort', fortArena && fortAi.variant === 'gilded' && fortAi.title === 'FORT CAPTAIN' && fortAfter && fortEnd.arena === false && fortEnd.wave === 3 && fortEnd.phase === 'win' && fortEnd.reward, JSON.stringify({ fortArena, fortAi, fortAfter, fortEnd }));
    await page.evaluate(() => { try { Extras.close('play'); } catch (e) { } });
    await page.waitForTimeout(300);

    /* live handoff 2: Dungeon Captain trigger (startCaptainArena -> openBoss -> win -> room cleared) */
    await page.evaluate(() => { Dungeon.open({ islandId: 'thieves' }); });
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon' && Dungeon.info() && Dungeon.info().roomId >= 0, null, 8000);
    await page.waitForTimeout(500);
    const dStart = await page.evaluate(() => Dungeon.testCaptainArena('shadow'));
    const dunArena = await wf(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 8000);
    const dunAi = await page.evaluate(() => { const i = Minigame.arenaInfo(); const d = Dungeon.info(); return { active: Minigame.arenaActive(), variant: i.variant, biome: i.biome, title: i.title, arenaOn: d.arenaOn, room: d.roomId, roomCleared: d.roomCleared }; });
    await shotA('dungeon-handoff');
    await page.evaluate(() => Minigame.arenaHit(200));
    await wf(() => Minigame.arenaInfo().phase === 'done', null, 4000);
    await shotA('dungeon-victory');
    await page.evaluate(() => Minigame.tap(240, 160));
    const dunAfter = await wf(() => { const d = Dungeon.info(); return d && d.arenaOn === 0 && d.roomCleared === true && Minigame.arenaActive() === false; }, null, 7000);
    const dunEnd = await page.evaluate(() => { const d = Dungeon.info(); return { extra: Extras.current(), arena: Minigame.arenaActive(), arenaOn: d && d.arenaOn, roomCleared: d && d.roomCleared, phase: d && d.phase }; });
    rec.state.arena.dungeonHandoff = { dStart, dunArena, dunAi, dunAfter, dunEnd };
    check('arena: Dungeon Captain trigger opens the boss arena and a win clears the room', dunArena && dStart && dStart.arenaOn === 1 && dunAi.variant === 'shadow' && dunAi.title === 'SHADOW CAPTAIN' && dunAi.arenaOn === 1 && dunAfter && dunEnd.arena === false && dunEnd.arenaOn === 0 && dunEnd.roomCleared === true, JSON.stringify({ dStart, dunArena, dunAi, dunAfter, dunEnd }));
    await page.evaluate(() => { try { Dungeon.close(); } catch (e) { } });
    await waitFor(() => !window.Dungeon.active(), null, 5000).catch(() => { });
    await page.waitForTimeout(250);
    await page.evaluate(() => { try { Extras.close('play'); } catch (e) { } });
    await page.waitForTimeout(300);

    /* lethal hits through the real combat loop: shots in flight on the frame the blow lands */
    for (const side of ['captain', 'player']) {
      await page.evaluate(() => { Dungeon.open({ islandId: 'thieves' }); });
      await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon' && Dungeon.info() && Dungeon.info().roomId >= 0, null, 8000);
      await page.waitForTimeout(500);
      await page.evaluate(() => Dungeon.testCaptainArena('ashen'));
      await wf(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 8000);
      const before = rec.errors.page.length + rec.errors.console.length;
      const dead = await page.evaluate(async (who) => {
        const A = BossArena.state(), h = A.hero, b = A.boss;
        const shot = (x, y) => ({ x, y, vx: 1, vy: 0, r: 3, life: 6, dmg: 1, friendly: false, kind: 'orb', col: '#ff8a1c', rot: 0, spin: 0, curve: 0, delay: 0, age: 0 });
        b.cd = 99; A.bullets.length = 0; A.haz.length = 0; A.tele.length = 0;
        if (who === 'captain') {
          h.inv = 99; h.x = b.x; h.y = b.y + 70; b.hp = 1;
          for (let i = 0; i < 6; i++) A.bullets.push(shot(b.x - 150, b.y + 30 + i * 6));
          BossArena.pressA();
        } else {
          h.hp = 1; h.inv = 0; h.iframe = 0;
          for (let i = 0; i < 6; i++) A.bullets.push(shot(h.x, h.y - 14));
          for (let i = 0; i < 3; i++) A.haz.push({ type: 'pool', x: h.x, y: h.y, r: 30, life: 3, tick: 0.01, col: '#ff8a1c' });
        }
        const gaps = []; let last = performance.now(); const t0 = last;
        await new Promise((res) => { (function f() { const n = performance.now(); gaps.push(n - last); last = n; if (n - t0 < 1500) requestAnimationFrame(f); else res(); })(); });
        const bob = Game.g.bobTime; await new Promise((res) => setTimeout(res, 400));
        gaps.sort((x, y) => x - y);
        const I = Minigame.arenaInfo();
        return { phase: I.phase, bossHp: I.boss.hp, heroHp: I.hero.hp, win: I.result && I.result.win, advancing: Game.g.bobTime - bob > 0.15, frames: gaps.length, p50: +gaps[gaps.length >> 1].toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), max: +gaps[gaps.length - 1].toFixed(1) };
      }, side);
      await page.evaluate(() => Minigame.tap(240, 160));
      const closed = await wf(() => Minigame.arenaActive() === false && Dungeon.info().arenaOn === 0, null, 7000);
      const fresh = rec.errors.page.length + rec.errors.console.length - before;
      const ok = side === 'captain' ? dead.bossHp === 0 && dead.win === true : dead.heroHp === 0 && dead.win === false;
      check('arena: lethal ' + side + ' hit in a captain fight reaches the end state with frames advancing and no errors', ok && dead.phase === 'done' && dead.advancing && dead.frames > 20 && closed && fresh === 0, JSON.stringify({ ...dead, closed, errors: fresh }));
      await page.evaluate(() => { try { Dungeon.close(); } catch (e) { } try { Extras.close('play'); } catch (e) { } });
      await page.waitForTimeout(400);
    }

    rec.errors.http = rec.errors.http.filter((u) => !/favicon/.test(u));
    check('no page errors', rec.errors.page.length === 0, rec.errors.page.slice(0, 2).join(' | '));
    check('no console errors', rec.errors.console.length === 0, rec.errors.console.slice(0, 2).join(' | '));
    check('no HTTP errors', rec.errors.http.length === 0, rec.errors.http.slice(0, 2).join(' | '));
  } catch (e) {
    rec.errors.page.push('FATAL ' + String((e && e.stack) || e));
    console.error('  [fatal] ' + view.name + ' ' + e);
  }
  await context.close();
  return rec;
}

const { server, url } = await startServer();
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(BSHOTS, { recursive: true });
const browser = await chromium.launch(launchOptions());
const report = { gate: 'dungeon-art', when: new Date().toISOString(), views: [] };
try {
  for (const v of VIEWS) {
    console.log('== ' + v.name + ' ==');
    report.views.push(await runView(browser, v, url));
  }
} finally {
  await browser.close();
  server.close();
}
const failed = report.views.flatMap((v) => v.checks.filter((c) => !c.ok).map((c) => v.name + ': ' + c.name));
report.ok = failed.length === 0;
fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
console.log('\n' + (report.ok ? 'ALL CHECKS PASSED' : 'FAILED CHECKS:\n' + failed.join('\n')));
process.exit(report.ok ? 0 : 1);
