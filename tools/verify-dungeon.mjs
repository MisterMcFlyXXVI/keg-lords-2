/* Keg Lords — Dungeon Expedition rework verification.
 * Boots the real game shell in headless Chromium at 844x390 and 390x844, drives
 * js/dungeon.js through its public hooks + real taps/keyboard, and writes
 * screenshots + a JSON report to verify_shots/dungeon-rework/.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots', 'dungeon-rework');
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
  const shot = async (name) => { const file = 'dun-' + view.short + '-' + name + '.png'; await page.screenshot({ path: path.join(SHOTS, file), fullPage: false }); rec.shots.push(file); return file; };
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const tapBuffer = async (bx, by) => {
    const r = await page.evaluate(() => { const c = document.getElementById('screen'), b = c.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, bw: Viewport.w, bh: Viewport.h }; });
    await page.touchscreen.tap(r.l + (bx / r.bw) * r.w, r.t + (by / r.bh) * r.h);
  };
  const tapControl = async (ctrl) => {
    const L = await page.evaluate(() => Dungeon.info().layout);
    let p = null;
    if (ctrl === 'leave') p = { x: L.leave.x + L.leave.w / 2, y: L.leave.y + L.leave.h / 2 };
    else if (ctrl === 'a') p = { x: L.a.x, y: L.a.y };
    else if (ctrl === 'b') p = { x: L.b.x, y: L.b.y };
    else if (L.dpad) { const c = L.dpad.cell, col = { up: 1, down: 1, left: 0, right: 2 }[ctrl], row = { up: 0, down: 2, left: 1, right: 1 }[ctrl]; p = { x: L.dpad.x + col * c + c / 2, y: L.dpad.y + row * c + c / 2 }; }
    if (p) await tapBuffer(p.x, p.y);
  };
  const holdKey = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  const arena = async (opts, waitMs) => {
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000).catch(() => { });
    await page.evaluate((o) => Dungeon.open(o), opts);
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(waitMs || 750);
    return page.evaluate(() => Dungeon.info());
  };
  /* count "grass green" pixels on the live outer canvas (roar/frost must be zero) */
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
  const steerCenter = async () => {
    for (let i = 0; i < 46; i++) {
      const p = await page.evaluate(() => { const I = Dungeon.info(); return I ? I.player : null; });
      if (!p) return false;
      const dx = 240 - p.x, dy = 176 - p.y;
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return true;
      if (Math.abs(dx) >= 7) await holdKey(dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(220, Math.max(45, Math.abs(dx) / 108 * 1000 * 0.82)));
      else await holdKey(dy > 0 ? 'ArrowDown' : 'ArrowUp', Math.min(220, Math.max(45, Math.abs(dy) / 108 * 1000 * 0.82)));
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

  try {
    await page.goto(baseUrl + '/?dungeon=' + view.short, { waitUntil: 'load', timeout: 120000 });
    await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
    await page.waitForTimeout(300);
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
    let info = await page.evaluate(() => Dungeon.info());
    rec.state.chicken = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, layout: info.layout, biome: info.biome, template: info.roomTemplate };
    check('Tier 1 cay generates 1-2 rooms', info.tier === 1 && info.rooms >= 1 && info.rooms <= 2 && info.nodes.length === info.rooms, 'rooms=' + info.rooms);
    check('Tier 1 biome is plenty', info.biome === 'plenty', info.biome);
    check('Tier 1 entry starts in play with minimap', info.phase === 'play' && info.roomId === 0 && info.minimap.w > 0, 'room=' + info.roomId + ' type=' + info.roomType + ' template=' + info.roomTemplate);
    check('DOM touch pads hidden during dungeon', await page.evaluate(() => getComputedStyle(document.getElementById('dpad')).display === 'none' && getComputedStyle(document.getElementById('abtns')).display === 'none'));
    await shot('entry');
    /* real touch D-pad: hold right arm through a real touch press */
    if (info.layout.dpad) {
      const L = info.layout, c = L.dpad.cell, px = L.dpad.x + 2 * c + c / 2, py = L.dpad.y + c + c / 2;
      const before = (await page.evaluate(() => Dungeon.info().player));
      const r = await page.evaluate(() => { const b = document.getElementById('screen').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, bw: Viewport.w, bh: Viewport.h }; });
      const cx = r.l + px / r.bw * r.w, cy = r.t + py / r.bh * r.h;
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
      await page.waitForTimeout(260);
      const mid = await page.evaluate(() => Dungeon.info().player);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(120);
      rec.state.dpadTouch = { before, mid };
      check('touch D-pad moves the player', mid.x !== before.x, before.x + ' -> ' + mid.x);
    }
    await tapControl('leave');
    await waitFor(() => !window.Dungeon.active() && Game.state === 'play' && !Extras.active(), null, 6000);
    await page.waitForTimeout(250);
    const afterLeave = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, extra: Extras.active(), dio: IslandDiorama.active(), active: Dungeon.active(),
      dpad: getComputedStyle(document.getElementById('dpad')).display, ab: getComputedStyle(document.getElementById('abtns')).display,
      hud: (IslandDiorama.state().buttons || []).map((b) => b.label)
    }));
    rec.state.afterLeave = afterLeave;
    check('LEAVE restores G.state=play and closes Extras', afterLeave.state === 'play' && !afterLeave.extra && !afterLeave.active, JSON.stringify({ state: afterLeave.state, extra: afterLeave.extra }));
    check('diorama HUD returns with ENTER EXPEDITION after exit', afterLeave.dio && afterLeave.mode === 'diorama' && afterLeave.hud.some((l) => /ENTER EXPEDITION/.test(String(l))), JSON.stringify(afterLeave.hud));
    await page.evaluate(() => { IslandDiorama.leave(); });
    await page.waitForTimeout(250);

    /* ---------- 2. Scene catalogue: eight distinct chamber archetypes ---------- */
    const scenes = [
      { key: 'cove', opts: { islandId: 'chicken', scenic: 'coastal_cove' }, biome: 'plenty', template: 'coastal_cove' },
      { key: 'dock', opts: { islandId: 'chicken', scenic: 'broken_dock' }, biome: 'plenty', template: 'broken_dock' },
      { key: 'hillside', opts: { islandId: 'snake', scenic: 'hillside' }, biome: 'ancient', template: 'hillside', combat: true },
      { key: 'seacave', opts: { islandId: 'snake', scenic: 'sea_cave' }, biome: 'ancient', template: 'sea_cave', combat: true, keg: true },
      { key: 'roar-magma', opts: { islandId: 'devil', biome: 'roar', tier: 3, scenic: 'magma_cavern' }, biome: 'roar', template: 'magma_cavern', green: true },
      { key: 'roar-ash', opts: { islandId: 'devil', biome: 'roar', tier: 3, scenic: 'ash_dock' }, biome: 'roar', template: 'ash_dock', green: true },
      { key: 'frost-shelf', opts: { islandId: 'rimehold', biome: 'frost', tier: 2, scenic: 'ice_shelf' }, biome: 'frost', template: 'ice_shelf', green: true },
      { key: 'frost-cave', opts: { islandId: 'rimehold', biome: 'frost', tier: 2, scenic: 'glacial_cave' }, biome: 'frost', template: 'glacial_cave', green: true }
    ];
    rec.state.scenes = {};
    for (const sc of scenes) {
      info = await arena(sc.opts, 800);
      let targetInfo = info;
      if (sc.combat) {
        const cid = await page.evaluate((tpl) => {
          const I = Dungeon.info();
          const n = I.nodes.find((x) => x.type === 'combat' && x.template === tpl) || I.nodes.find((x) => x.type === 'combat');
          return n ? n.id : -1;
        }, sc.template);
        if (cid >= 0) { await page.evaluate((id) => Dungeon.warp(id, false), cid); await page.waitForTimeout(950); targetInfo = await page.evaluate(() => Dungeon.info()); }
      }
      const preBoom = targetInfo;
      let boom = false, kegsBefore = targetInfo.kegs, decalsBefore = targetInfo.decals;
      if (sc.combat) {
        await holdKey('ArrowLeft', 140);
        await page.keyboard.press('KeyZ');
        await page.waitForTimeout(70);
        if (sc.keg) {
          boom = await page.evaluate(() => Dungeon.boom());
          await page.waitForTimeout(140);
        }
        await page.keyboard.press('KeyX');
        await page.waitForTimeout(70);
      }
      const postInfo = await page.evaluate(() => Dungeon.info());
      await shot(sc.key);
      const gs = await greenScan(0, 0, 1, 1);
      rec.state.scenes[sc.key] = {
        biome: preBoom.biome, template: postInfo.roomTemplate, title: postInfo.roomTitle, roomId: postInfo.roomId, phase: postInfo.phase,
        tileCounts: postInfo.tileCounts, lights: postInfo.lights, decals: postInfo.decals, solids: postInfo.solids, enemies: preBoom.enemies, gates: preBoom.gates,
        kegsBefore, kegsAfter: postInfo.kegs, boom, green: gs
      };
      check(sc.key + ': scenic template + biome', postInfo.roomTemplate === sc.template && postInfo.biome === sc.biome, postInfo.roomTemplate + ' / ' + postInfo.biome + ' / "' + postInfo.roomTitle + '"');
      if (sc.combat) check(sc.key + ': locked combat room with light pools + props', targetInfo.gates === true && targetInfo.enemies >= 1 && targetInfo.lights >= 1, 'enemies=' + targetInfo.enemies + ' gates=' + targetInfo.gates + ' lights=' + targetInfo.lights + ' decals=' + targetInfo.decals);
      if (sc.keg) check(sc.key + ': keg blast leaves scorch/splinter decals', boom && postInfo.decals > targetInfo.decals, 'boom=' + boom + ' decals ' + decalsBefore + ' -> ' + postInfo.decals);
      if (sc.green) check(sc.key + ': zero green-grass pixels', gs.green === 0, 'green=' + gs.green + ' of ' + gs.total + ' (' + gs.pct + '%)');
    }
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);

    /* ---------- 3. Tier 2 medium island: graph rules + UN-WARPED walk for the real connected minimap ---------- */
    info = await arena({ islandId: 'snake' }, 500);
    rec.state.snake = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, biome: info.biome, path: info.path };
    const snakeTypes = info.nodes.map((n) => n.type);
    check('Tier 2 island generates 4-6 rooms', info.tier === 2 && info.rooms >= 4 && info.rooms <= 6, 'rooms=' + info.rooms);
    check('Tier 2 has a branching dead-end loot alcove', snakeTypes.filter((t) => t === 'alcove').length === 1 && info.nodes.find((n) => n.type === 'alcove').doors.length === 1, 'types=' + snakeTypes.join(','));
    check('Tier 2 vault sits at maximum graph depth', info.nodes.find((n) => n.id === info.targetId).type === 'vault' && info.nodes.find((n) => n.id === info.targetId).depth === info.maxDepth, 'depth=' + info.maxDepth);
    check('Tier 2 rooms use the four Plenty/Ancient archetypes', info.nodes.every((n) => ['coastal_cove', 'broken_dock', 'hillside', 'sea_cave'].includes(n.template)), info.nodes.map((n) => n.id + ':' + n.template).join(', '));
    check('Tier 2 graph has zero orphaned nodes', await page.evaluate(() => {
      const I = Dungeon.info(), adj = {}; I.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(I.nodes.map((n) => n.gx + ',' + n.gy)); return seen.size === I.nodes.length && coords.size === I.nodes.length;
    }));

    /* real walk: entry -> neighbour -> second neighbour with Arrow keys only (Dungeon.warp is wrapped to count calls) */
    await page.evaluate(() => {
      window.__warps = 0;
      if (!Dungeon.__origWarp) Dungeon.__origWarp = Dungeon.warp;
      Dungeon.warp = function () { window.__warps++; return Dungeon.__origWarp.apply(Dungeon, arguments); };
    });
    const start = await page.evaluate(() => { const I = Dungeon.info(); return { roomId: I.roomId, cleared: I.cleared, nodes: I.nodes.map((n) => ({ id: n.id, doors: n.doors, lock: n.lock, type: n.type, depth: n.depth })), targetId: I.targetId }; });
    rec.state.walk = { legs: [], start: { roomId: start.roomId, cleared: start.cleared } };
    const nodeById = (id) => start.nodes.find((n) => n.id === id);
    const walkLeg = async (dir, label) => {
      await steerCenter();
      const beforeId = await page.evaluate(() => Dungeon.info().roomId);
      const entered = await exitVia(dir);
      await page.waitForTimeout(260);
      const after = await page.evaluate(() => Dungeon.info());
      const gatesSlammed = after.roomId !== beforeId && after.gates === true;
      let slain = 0;
      if (after.roomId !== beforeId) {
        await page.waitForTimeout(500);
        slain = await page.evaluate(() => Dungeon.slay());
        await page.waitForTimeout(450);
      }
      const cleared = await page.evaluate(() => Dungeon.info());
      rec.state.walk.legs.push({ label, dir, from: beforeId, to: after.roomId, gatesSlammed, slain, clearedNow: cleared.cleared, player: cleared.player, enemiesBeforeSlay: after.enemies });
      return { entered, info: cleared, gatesSlammed, after };
    };
    /* leg 1: pick an unlocked door from the entry room */
    const edges = info.edges;
    const neighbourFor = async (id, d) => page.evaluate(([rid, dir]) => {
      const I = Dungeon.info();
      /* doors are symmetric: the neighbour is the node that has the opposite door one grid step away */
      const me = I.nodes[rid], dx = { N: 0, S: 0, E: 1, W: -1 }[dir], dy = { N: -1, S: 1, E: 0, W: 0 }[dir];
      const n = I.nodes.find((x) => x.gx === me.gx + dx && x.gy === me.gy + dy);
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
    /* leg 2: from room nb1 through a different doorway (not back to entry) to a third room */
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
    const walkInfo = await page.evaluate(() => Dungeon.info());
    const visited = walkInfo.nodes.filter((n) => n.visited).map((n) => n.id);
    rec.state.walk.end = { roomId: walkInfo.roomId, visited, cleared: walkInfo.cleared, warps: await page.evaluate(() => window.__warps), player: walkInfo.player, phase: walkInfo.phase };
    check('leg 2: second adjacent room reached without Dungeon.warp', leg2 && leg2.info.roomId === nb2 && nb2 !== 0 && nb2 !== nb1, 'room ' + walkInfo.roomId + ' (path 0 -> ' + nb1 + ' -> ' + nb2 + ')');
    check('real walk covered >= 3 visited + >= 3 cleared rooms with zero warp calls', visited.length >= 3 && walkInfo.cleared >= 3 && rec.state.walk.end.warps === 0, 'visited=' + visited.join(',') + ' cleared=' + walkInfo.cleared + ' warps=' + rec.state.walk.end.warps);
    await shot('minimap');

    await page.evaluate(() => { if (Dungeon.__origWarp) Dungeon.warp = Dungeon.__origWarp; if (Dungeon.active()) Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);

    /* ---------- 4. Tier 3 stronghold: locks, hazards, shrine, vault at max depth ---------- */
    info = await arena({ islandId: 'thieves' }, 650);
    rec.state.thieves = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, maxDepth: info.maxDepth, biome: info.biome, path: info.path, templates: info.nodes.map((n) => n.id + ':' + n.template) };
    const locked = info.nodes.filter((n) => n.lock && Object.keys(n.lock).length);
    const vault = info.nodes.find((n) => n.id === info.targetId);
    const depths = info.nodes.map((n) => n.depth);
    check('Tier 3 stronghold generates 8-10 rooms', info.tier === 3 && info.rooms >= 8 && info.rooms <= 10, 'rooms=' + info.rooms);
    check('Tier 3 vault is strictly at max shortest-path depth', vault.type === 'vault' && vault.depth === info.maxDepth && info.maxDepth >= 3, 'vault depth=' + vault.depth + ' max=' + info.maxDepth + ' all=' + depths.join(','));
    check('Tier 3 has locked grate doors', locked.length >= 1, 'locked rooms=' + locked.length + ' locks=' + JSON.stringify(locked.map((n) => n.id + ':' + JSON.stringify(n.lock))));
    check('Tier 3 has a mid-run campfire shrine', info.nodes.some((n) => n.type === 'shrine'), 'types=' + info.nodes.map((n) => n.type).join(','));
    check('Tier 3 has hazard rooms built from hazard archetypes', info.nodes.some((n) => n.hazard), 'hazards=' + info.nodes.filter((n) => n.hazard).map((n) => n.id + ':' + n.template).join(','));
    check('Tier 3 graph connected and non-overlapping', await page.evaluate(() => {
      const I = Dungeon.info(), adj = {}; I.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(I.nodes.map((n) => n.gx + ',' + n.gy));
      let sym = true; I.edges.forEach((e) => { const a = I.nodes[e[0]], b = I.nodes[e[1]]; const man = Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy); if (man !== 1) sym = false; });
      return seen.size === I.nodes.length && coords.size === I.nodes.length && sym;
    }));
    /* determinism: reopen same config and compare */
    const sig = JSON.stringify(info.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([info.targetId]));
    await page.evaluate(() => { Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);
    await page.evaluate(() => Dungeon.open({ islandId: 'thieves' }));
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(450);
    info = await page.evaluate(() => Dungeon.info());
    const sig2 = JSON.stringify(info.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([info.targetId]));
    check('seeded layout is deterministic (islandId + quest)', sig === sig2);

    /* framing + touch geometry check */
    const geo = await page.evaluate(() => {
      const I = Dungeon.info(), L = I.layout, b = document.getElementById('screen').getBoundingClientRect();
      const sc = b.width / Viewport.w, scr = I.screen, mm = I.minimap, out = { mode: L.mode, sc: +sc.toFixed(3), vw: L.vw, vh: L.vh, boxes: [], overlaps: [], small: [], view: L.view, deck: L.deck };
      function rectHit2(a, c) { return a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y; }
      function add(name, r, cssW, cssH) {
        out.boxes.push({ name, r, css: [+cssW.toFixed(1), +cssH.toFixed(1)] });
        if (cssW < 44 - 0.01 || cssH < 44 - 0.01) out.small.push(name + ' ' + cssW.toFixed(1) + 'x' + cssH.toFixed(1));
        if ((name !== 'minimap' && name !== 'screen') && (rectHit2(r, scr) || rectHit2(r, mm))) out.overlaps.push(name);
      }
      if (L.dpad) {
        const c = L.dpad.cell;
        [['dpad-up', 1, 0], ['dpad-down', 1, 2], ['dpad-left', 0, 1], ['dpad-right', 2, 1]].forEach((d) => { const r = { x: L.dpad.x + d[1] * c, y: L.dpad.y + d[2] * c, w: c, h: c }; add(d[0], r, c * sc, c * sc); });
      }
      if (L.a) add('btnA', { x: L.a.x - L.a.r - 2, y: L.a.y - L.a.r - 2, w: 2 * L.a.r + 4, h: 2 * L.a.r + 4 }, (2 * L.a.r + 4) * sc, (2 * L.a.r + 4) * sc);
      if (L.b) add('btnB', { x: L.b.x - L.b.r - 2, y: L.b.y - L.b.r - 2, w: 2 * L.b.r + 4, h: 2 * L.b.r + 4 }, (2 * L.b.r + 4) * sc, (2 * L.b.r + 4) * sc);
      if (L.leave) add('leave', { x: L.leave.x, y: L.leave.y, w: L.leave.w, h: L.leave.h }, L.leave.w * sc, L.leave.h * sc);
      out.screen = scr; out.minimap = mm;
      return out;
    });
    rec.state.geometry = geo;
    if (geo.mode === 'rail') {
      check('landscape uses edge rail layout (844x390 -> ' + geo.vw + 'x' + geo.vh + ')', geo.vw >= 640 && geo.vh <= 500, 'ox=' + JSON.stringify(geo.view));
      check('touch targets >= 44 CSS px (' + geo.mode + ')', geo.small.length === 0, geo.small.join(', ') || geo.boxes.map((b) => b.name + ':' + b.css.join('x')).join(' '));
      check('touch controls never overlap playfield or minimap', geo.overlaps.length === 0, geo.overlaps.join(','));
    } else if (geo.mode === 'portrait') {
      const pct = geo.view.h / geo.vh * 100;
      check('portrait viewport fills upper 65-70% of screen', pct >= 64.5 && pct <= 70.5, pct.toFixed(1) + '% (' + geo.view.w + 'x' + geo.view.h + ' of ' + geo.vw + 'x' + geo.vh + ')');
      check('touch targets >= 44 CSS px (' + geo.mode + ')', geo.small.length === 0, geo.small.join(', ') || geo.boxes.map((b) => b.name + ':' + b.css.join('x')).join(' '));
      check('touch controls docked in the deck strip below the viewport', geo.boxes.every((b) => b.r.y >= geo.view.h - 0.5), geo.boxes.map((b) => b.name + '@' + b.r.y).join(' '));
      check('touch controls never overlap playfield or minimap', geo.overlaps.length === 0, geo.overlaps.join(','));
    } else check('desktop layout', geo.mode === 'desktop', geo.mode);

    /* vault payoff -> result -> leave */
    await page.evaluate(() => { const I = Dungeon.info(); Dungeon.warp(I.targetId, true); Dungeon.reveal(); });
    await page.waitForTimeout(350);
    await holdKey('ArrowUp', 150);
    await page.waitForTimeout(450);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.vault = { roomId: info.roomId, type: info.roomType, template: info.roomTemplate, payoff: info.payoff, cleared: info.cleared };
    check('vault room exposes the glowing X payoff after clearing', info.roomType === 'vault' && info.payoff && info.payoff.revealed && !info.payoff.claimed, JSON.stringify(info.payoff));
    await shot('vault');
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(250);
    await shot('vault-claiming');
    await waitFor(() => Dungeon.info().phase === 'result', null, 6000);
    await page.waitForTimeout(350);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.result = info.result;
    check('deep-room payoff completes the expedition', info.phase === 'result' && info.result && info.result.kind === 'complete' && info.result.reward > 0, JSON.stringify({ phase: info.phase, reward: info.result && info.result.reward }));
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
const browser = await chromium.launch(launchOptions());
const report = { gate: 'dungeon-rework', when: new Date().toISOString(), views: [] };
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
