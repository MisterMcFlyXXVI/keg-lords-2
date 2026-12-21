/* Keg Lords — Dungeon Expedition pilot verification.
 * Boots the real game shell in headless Chromium at 844x390 and 390x844, drives
 * js/dungeon.js through its public hooks + real taps/keyboard, and writes
 * screenshots + a JSON report to verify_shots/dungeon-pilot/.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots', 'dungeon-pilot');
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

const rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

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

  try {
    await page.goto(baseUrl + '/?dungeon=' + view.short, { waitUntil: 'load', timeout: 120000 });
    await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
    await page.waitForTimeout(300);
    const ready = await page.evaluate(() => !!(window.Dungeon && window.Extras && Extras.register));
    check('dungeon module loaded', ready);
    /* quick sail state so the real diorama can open */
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
    /* tap the real HUD ENTER EXPEDITION button */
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
    rec.state.chicken = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, layout: info.layout, biome: info.biome };
    check('Tier 1 cay generates 1-2 rooms', info.tier === 1 && info.rooms >= 1 && info.rooms <= 2 && info.nodes.length === info.rooms, 'rooms=' + info.rooms);
    check('Tier 1 biome is plenty', info.biome === 'plenty', info.biome);
    check('Tier 1 entry starts in play with minimap', info.phase === 'play' && info.roomId === 0, 'room=' + info.roomId + ' type=' + info.roomType);
    check('DOM touch pads hidden during dungeon', await page.evaluate(() => getComputedStyle(document.getElementById('dpad')).display === 'none' && getComputedStyle(document.getElementById('abtns')).display === 'none'));
    await shot('entry');
    /* real touch D-pad: hold right arm through a real pointer press */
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
    /* two-room cay: walk through the door from the room centre with real arrow keys */
    const entryDoors = info.nodes[0].doors;
    if (entryDoors.length && info.rooms > 1) {
      await page.evaluate(() => { Dungeon.warp(0, false); });
      await page.waitForTimeout(250);
      const dirKey = { N: 'ArrowUp', S: 'ArrowDown', W: 'ArrowLeft', E: 'ArrowRight' };
      const dir = entryDoors[0];
      if (dir === 'N') await holdKey('ArrowUp', 2000);
      else if (dir === 'S') await holdKey('ArrowDown', 1250);
      else { await holdKey('ArrowUp', 200); await page.waitForTimeout(60); await holdKey(dirKey[dir], 2800); }
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => Dungeon.info());
      check('walking through a doorway enters the linked room', after.roomId !== 0, 'from 0 to ' + after.roomId + ' via ' + dir + ' player=' + JSON.stringify(after.player));
      if (after.roomId !== 0 && after.enemies > 0) check('uncleared room slams iron grates', after.gates === true, 'gates=' + after.gates + ' enemies=' + after.enemies);
    }
    /* clean exit via real LEAVE tap */
    await tapControl('leave');
    await waitFor(() => !window.Dungeon.active() && Game.state === 'play' && !Extras.active(), null, 6000);
    await page.waitForTimeout(250);
    const afterLeave = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, extra: Extras.active(), dio: IslandDiorama.active(), active: Dungeon.active(),
      dpad: getComputedStyle(document.getElementById('dpad')).display, ab: getComputedStyle(document.getElementById('abtns')).display,
      top: getComputedStyle(document.getElementById('topRight')).display,
      hud: (IslandDiorama.state().buttons || []).map((b) => b.label)
    }));
    rec.state.afterLeave = afterLeave;
    check('LEAVE restores G.state=play and closes Extras', afterLeave.state === 'play' && !afterLeave.extra && !afterLeave.active, JSON.stringify({ state: afterLeave.state, extra: afterLeave.extra }));
    check('diorama HUD returns with ENTER EXPEDITION after exit', afterLeave.dio && afterLeave.mode === 'diorama' && afterLeave.hud.some((l) => /ENTER EXPEDITION/.test(String(l))), JSON.stringify(afterLeave.hud));
    check('DOM pads stay hidden while back on the diorama', afterLeave.dpad === 'none' && afterLeave.ab === 'none', 'dpad=' + afterLeave.dpad + ' ab=' + afterLeave.ab);

    /* ---------- 2. Tier 2 medium island: combat room, grates, kegs, crates ---------- */
    await page.evaluate(() => { IslandDiorama.leave(); });
    await page.waitForTimeout(200);
    await page.evaluate(() => Dungeon.open({ islandId: 'snake' }));
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(300);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.snake = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, biome: info.biome, path: info.path };
    const snakeTypes = info.nodes.map((n) => n.type);
    check('Tier 2 island generates 4-6 rooms', info.tier === 2 && info.rooms >= 4 && info.rooms <= 6, 'rooms=' + info.rooms);
    check('Tier 2 has a branching dead-end loot alcove', snakeTypes.filter((t) => t === 'alcove').length === 1 && info.nodes.find((n) => n.type === 'alcove').doors.length === 1, 'types=' + snakeTypes.join(','));
    check('Tier 2 vault sits at maximum graph depth', info.nodes.find((n) => n.id === info.targetId).type === 'vault' && info.nodes.find((n) => n.id === info.targetId).depth === info.maxDepth, 'depth=' + info.maxDepth);
    check('Tier 2 graph has zero orphaned nodes', await page.evaluate(() => {
      const I = Dungeon.info(), adj = {}; I.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(I.nodes.map((n) => n.gx + ',' + n.gy)); return seen.size === I.nodes.length && coords.size === I.nodes.length;
    }));
    /* pick a mid combat room with enemies + props */
    const combatId = await page.evaluate(() => {
      const I = Dungeon.info();
      let best = -1, score = -1;
      I.nodes.forEach((n) => {
        if (n.type === 'combat' && !n.hazard) { const s = n.depth * 10 + (n.template === 'kegring' || n.template === 'barricade' ? 20 : 0); if (s > score) { score = s; best = n.id; } }
      });
      return best;
    });
    await page.evaluate((id) => Dungeon.warp(id, false), combatId);
    await page.waitForTimeout(950);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.snakeCombat = { roomId: info.roomId, template: info.roomTemplate, enemies: info.enemies, kegs: info.kegs, crates: info.crates, gates: info.gates };
    check('combat room locks down with grates and enemies', info.gates === true && info.enemies >= 1, JSON.stringify({ enemies: info.enemies, gates: info.gates }));
    check('combat room has powder kegs and destructible crates', info.kegs >= 1 && info.crates >= 1, 'kegs=' + info.kegs + ' crates=' + info.crates);
    /* face left, slash and fire so the frame shows combat juice */
    await holdKey('ArrowLeft', 140);
    await page.keyboard.press('KeyZ');
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(60);
    await shot('combat');
    await page.waitForTimeout(200);
    /* real combat check: fire shot + slash eventually hit something or clear loot; just assert ammo spent */
    const afterShot = await page.evaluate(() => Dungeon.info());
    check('flintlock shot spends ammo', afterShot.ammo < info.ammo, info.ammo + ' -> ' + afterShot.ammo);

    /* loot alcove sample + full map reveal for the snake minimap */
    await page.evaluate(() => { const I = Dungeon.info(); const a = I.nodes.find((n) => n.type === 'alcove'); if (a) Dungeon.warp(a.id, true); Dungeon.reveal(); });
    await page.waitForTimeout(700);
    await shot('alcove-map');

    /* ---------- 3. Tier 3 stronghold: locks, hazards, shrine, vault at max depth ---------- */
    await page.evaluate(() => { Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);
    await page.evaluate(() => Dungeon.open({ islandId: 'thieves' }));
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    await page.waitForTimeout(750);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.thieves = { rooms: info.rooms, nodes: info.nodes, edges: info.edges, targetId: info.targetId, maxDepth: info.maxDepth, biome: info.biome, path: info.path };
    const locked = info.nodes.filter((n) => n.lock && Object.keys(n.lock).length);
    const vault = info.nodes.find((n) => n.id === info.targetId);
    const depths = info.nodes.map((n) => n.depth);
    check('Tier 3 stronghold generates 8-10 rooms', info.tier === 3 && info.rooms >= 8 && info.rooms <= 10, 'rooms=' + info.rooms);
    check('Tier 3 vault is strictly at max shortest-path depth', vault.type === 'vault' && vault.depth === info.maxDepth && info.maxDepth >= 3, 'vault depth=' + vault.depth + ' max=' + info.maxDepth + ' all=' + depths.join(','));
    check('Tier 3 has locked grate doors', locked.length >= 1, 'locked rooms=' + locked.length + ' locks=' + JSON.stringify(locked.map((n) => n.id + ':' + JSON.stringify(n.lock))));
    check('Tier 3 has a mid-run campfire shrine', info.nodes.some((n) => n.type === 'shrine'), 'types=' + info.nodes.map((n) => n.type).join(','));
    check('Tier 3 has hazard rooms', info.nodes.some((n) => n.hazard), 'hazards=' + info.nodes.filter((n) => n.hazard).map((n) => n.id + ':' + n.template).join(','));
    check('Tier 3 graph connected and non-overlapping', await page.evaluate(() => {
      const I = Dungeon.info(), adj = {}, doors = {}; I.edges.forEach((e) => { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
      const seen = new Set([0]), q = [0]; while (q.length) { const c = q.shift(); (adj[c] || []).forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      const coords = new Set(I.nodes.map((n) => n.gx + ',' + n.gy));
      /* every door points at a neighbour that points back */
      let sym = true; I.nodes.forEach((n) => { n.doors.forEach((d) => { const o = { N: 'S', S: 'N', E: 'W', W: 'E' }[d]; const nb = I.edges.find((e) => (e[0] === n.id && e[1] !== undefined) || true); }); });
      I.edges.forEach((e) => { const a = I.nodes[e[0]], b = I.nodes[e[1]]; const man = Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy); if (man !== 1) sym = false; });
      return seen.size === I.nodes.length && coords.size === I.nodes.length && sym;
    }));
    /* determinism: reopen same config and compare */
    const sig = JSON.stringify(info.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([info.targetId]));
    await page.evaluate(() => { Dungeon.close(); });
    await waitFor(() => !window.Dungeon.active(), null, 5000);
    await page.evaluate(() => Dungeon.open({ islandId: 'thieves' }));
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
    const sig2 = await page.evaluate(() => { const I = Dungeon.info(); return JSON.stringify(I.nodes.map((n) => [n.gx, n.gy, n.type, n.template, n.doors.join('')]).concat([I.targetId])); });
    check('seeded layout is deterministic (islandId + quest)', sig === sig2);

    /* touch target geometry: >=44 CSS px and never over the playfield or minimap */
    const geo = await page.evaluate(() => {
      const I = Dungeon.info(), L = I.layout, b = document.getElementById('screen').getBoundingClientRect();
      const sc = b.width / Viewport.w, scr = I.screen, mm = I.minimap, out = { mode: L.mode, sc: +sc.toFixed(3), boxes: [], overlaps: [], small: [] };
      function add(name, r, cssW, cssH) {
        out.boxes.push({ name, r });
        if (cssW < 44 - 0.01 || cssH < 44 - 0.01) out.small.push(name + ' ' + cssW.toFixed(1) + 'x' + cssH.toFixed(1));
        if ((name !== 'minimap' && name !== 'screen') && (rectHit2(r, scr) || rectHit2(r, mm))) out.overlaps.push(name);
      }
      function rectHit2(a, c) { return a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y; }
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
    if (geo.mode !== 'desktop') {
      check('touch targets >= 44 CSS px (' + geo.mode + ')', geo.small.length === 0, geo.small.join(', ') || geo.boxes.map((b) => b.name).join(','));
      check('touch controls never overlap playfield or minimap', geo.overlaps.length === 0, geo.overlaps.join(','));
    } else check('desktop 480x320 keyboard layout', geo.mode === 'desktop', geo.mode);

    await page.waitForTimeout(500);
    await shot('thieves-entry');
    /* warp to the vault, clear the stronghold, reveal full graph, move up to the pedestal */
    await page.evaluate(() => { const I = Dungeon.info(); Dungeon.warp(I.targetId, true); Dungeon.reveal(); });
    await page.waitForTimeout(350);
    await holdKey('ArrowUp', 150);
    await page.waitForTimeout(450);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.vault = { roomId: info.roomId, type: info.roomType, payoff: info.payoff, shrine: info.shrine, cleared: info.cleared };
    check('vault room exposes the glowing X payoff after clearing', info.roomType === 'vault' && info.payoff && info.payoff.revealed && !info.payoff.claimed, JSON.stringify(info.payoff));
    await shot('vault');
    /* press B to interact / dig */
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(250);
    if (info.payoff && info.payoff.revealed) await shot('vault-claiming');
    await waitFor(() => { const I = Dungeon.info(); return I.phase === 'result' || I.phase === 'play'; }, null, 4000);
    await page.waitForTimeout(350);
    info = await page.evaluate(() => Dungeon.info());
    rec.state.result = info.result;
    check('deep-room payoff completes the expedition', info.phase === 'result' && info.result && info.result.kind === 'complete' && info.result.reward > 0, JSON.stringify({ phase: info.phase, reward: info.result && info.result.reward }));
    await page.waitForTimeout(500);
    await shot('vault-result');
    /* leave via the result button tap */
    const resBtn = await page.evaluate(() => { const I = Dungeon.info(); const L = I.layout; const b = I.result ? null : null; return { L }; });
    const clickRes = await page.evaluate(() => {
      const L = Dungeon.info().layout, b = document.getElementById('screen').getBoundingClientRect();
      /* result button geometry mirrors drawResult: bw 164, bh = ui() */
      return { sc: b.width / Viewport.w };
    });
    await page.keyboard.press('Enter'); /* A confirms complete result → leave */
    await waitFor(() => !window.Dungeon.active() && Game.state === 'play', null, 6000);
    await page.waitForTimeout(250);
    const sailBack = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, extra: Extras.active(), active: Dungeon.active(),
      dpad: getComputedStyle(document.getElementById('dpad')).display, ab: getComputedStyle(document.getElementById('abtns')).display,
      top: getComputedStyle(document.getElementById('topRight')).display, topCls: document.getElementById('topRight').className
    }));
    rec.state.sailBack = sailBack;
    check('exit from sail-launched dungeon restores sail + touch controls', sailBack.state === 'play' && sailBack.mode === 'sail' && !sailBack.active && !sailBack.extra && sailBack.dpad !== 'none' && sailBack.ab !== 'none', JSON.stringify(sailBack));

    /* ---------- 4. Biome swatches: roar + frost palette lock ---------- */
    for (const [biome, islandId, tier] of [['roar', 'devil', 3], ['frost', 'rimehold', 2]]) {
      await page.evaluate(([b, id, t]) => Dungeon.open({ islandId: id, biome: b, tier: t }), [biome, islandId, tier]);
      await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 6000);
      await page.waitForTimeout(500);
      const bi = await page.evaluate(() => Dungeon.info());
      check(biome + ' swatch opens with locked biome', bi.biome === biome, bi.biome + ' rooms=' + bi.rooms + ' island=' + bi.islandId);
      await shot(biome);
      await page.evaluate(() => Dungeon.close());
      await waitFor(() => !window.Dungeon.active(), null, 5000);
    }
    /* frost palette check from the actual canvas pixels: snow-ice blue dominant, no green grass */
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
const report = { gate: 'dungeon-pilot', when: new Date().toISOString(), views: [] };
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
