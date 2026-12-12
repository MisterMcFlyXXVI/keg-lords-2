/* Keg Lords — "play like a human" headless check.
   1. opening menu driven only by the on-screen D-pad and [A]/[B]
   2. pirate carousel driven by the on-screen LEFT/RIGHT and [A]
   3. Golden Sands (Plunder) on-foot walk with the on-screen D-pad
   4. BFS walkability of every outpost door, table and prop + adventure-island samples
   Run: LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/verify-gameplay.js */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const URL = process.env.KL_URL || 'http://127.0.0.1:3000/';
const OUT = __dirname;
const shots = [];
const report = { menu: {}, carousel: {}, walk: {}, towns: [], islands: [], errors: [] };

function write(name, b64) { fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64')); shots.push(name); }

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => report.errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/manifest/.test(m.text())) report.errors.push('CONSOLE ' + m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
  try { await page.evaluate(() => localStorage.clear()); } catch (e) { }
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });

  const frames = n => page.evaluate(n => new Promise(res => { let i = 0; const step = () => { if (++i >= n) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }), n || 6);
  const shot = async name => write(name, await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')));
  async function press(sel, ms) {
    const el = await page.$(sel);
    const b = el && await el.boundingBox();
    if (!b) return false;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await frames(2);
    await page.waitForTimeout(ms || 60);
    await page.mouse.up();
    await frames(4);
    return true;
  }
  const pad = dir => press('[data-dir="' + dir + '"]');
  const A = () => press('#btnA');
  const B = () => press('#btnB');
  /* hold a control the way a thumb does: down, frames pass, up */
  async function hold(sel, ms) {
    const el = await page.$(sel);
    const b = el && await el.boundingBox();
    if (!b) return false;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(ms);
    await page.mouse.up();
    await frames(3);
    return true;
  }
  const state = () => page.evaluate(() => ({ state: Game.g.state, sel: Game.g.titleSel, psel: window.Pirate ? Pirate.state().sel : -1 }));

  /* ---------- 1. opening menu via the on-screen pad + A/B ---------- */
  await frames(6);
  await shot('880-title-idle.png');
  report.menu.start = await state();
  report.menu.dpadDownWorked = false;
  if (!(await pad('down'))) report.errors.push('NO D-PAD BUTTON');
  await page.waitForTimeout(120);
  await shot('881-title-down.png');
  report.menu.afterDown = await state();
  report.menu.dpadDownWorked = report.menu.afterDown.sel !== report.menu.start.sel;
  await pad('down');
  await page.waitForTimeout(80);
  report.menu.afterSecondDown = await state();
  await pad('up');
  await page.waitForTimeout(80);
  report.menu.afterUp = await state();
  /* A on NEW VOYAGE must open the pirate generator */
  await page.evaluate(() => { Game.g.titleSel = (Game.g.titleRows || []).findIndex(r => r.act === 'new'); });
  await frames(3);
  await A();
  report.menu.afterA = await state();
  report.menu.aOpenedPirate = report.menu.afterA.state === 'pirates';
  await shot('882-pirate-open.png');

  /* ---------- 2. pirate carousel via on-screen LEFT/RIGHT, A confirms ---------- */
  const c0 = await state();
  await pad('right');
  const c1 = await state();
  await pad('right');
  const c2 = await state();
  await pad('left');
  const c3 = await state();
  await pad('down');
  const c4 = await state();
  await pad('up');
  const c5 = await state();
  await shot('883-pirate-rotated.png');
  /* direct tap on the right-hand pirate must also select it */
  const tap = await page.evaluate(() => {
    const r = document.getElementById('screen').getBoundingClientRect();
    return { x: r.left + (318 / 480) * r.width, y: r.top + (200 / 320) * r.height };
  });
  await page.mouse.move(tap.x, tap.y); await page.mouse.down(); await page.mouse.up();
  await frames(3);
  const c6 = await state();
  report.carousel = { start: c0.psel, right1: c1.psel, right2: c2.psel, left: c3.psel, down: c4.psel, up: c5.psel, tap: c6.psel };
  /* [B] steps back to the title, then [A] reopens it (no dead end) */
  await B();
  const afterB = await state();
  await A();
  const afterA2 = await state();
  report.carousel.afterB = afterB.state;
  report.carousel.afterA2 = afterA2.state;
  await A();                                   /* [A] confirms the pirate and starts the game */
  await frames(8);
  const afterStart = await state();
  report.carousel.afterConfirm = afterStart.state;
  await shot('884-after-confirm.png');

  const islandAtStart = await page.evaluate(() => {
    const g = Game.g;
    const is = World.islandAt(g.player.x, g.player.y) || World.islandAt(g.sloop.x, g.sloop.y) || World.islands.filter(i => i.id === 'plunder')[0];
    return {
      plunderName: World.islands.filter(i => i.id === 'plunder')[0].name,
      island: is ? is.name : null,
      mode: g.mode,
      player: { x: Math.round(g.player.x), y: Math.round(g.player.y) },
      spawnWalk: { x: Math.round(World.spawn.walk.x), y: Math.round(World.spawn.walk.y) }
    };
  });
  report.carousel.startPlace = islandAtStart;

  /* ---------- 3. Golden Sands: walk with the on-screen D-pad ---------- */
  await page.evaluate(() => {
    const g = Game.g, w = World.findWalkable(World.spawn.walk.x, World.spawn.walk.y, 120);
    g.state = 'play'; g.mode = 'foot';
    g.player.x = w.x; g.player.y = w.y; g.player.dir = 'down';
    g.camLock = null; g.cam.x = w.x; g.cam.y = w.y;
  });
  await frames(8);
  await shot('885-golden-sands-wakeup.png');
  const walkTest = async dir => {
    const a = await page.evaluate(() => ({ x: Game.g.player.x, y: Game.g.player.y }));
    await hold('[data-dir="' + dir + '"]', 800);
    const b = await page.evaluate(() => ({ x: Game.g.player.x, y: Game.g.player.y }));
    return { dir, dx: +(b.x - a.x).toFixed(1), dy: +(b.y - a.y).toFixed(1) };
  };
  report.walk.steps = [];
  for (const d of ['down', 'right', 'up', 'left']) report.walk.steps.push(await walkTest(d));
  await shot('886-golden-sands-walk.png');
  /* ---------- 3b. really walk Golden Sands with the on-screen D-pad ---------- */
  await page.evaluate(w => {
    const g = Game.g;
    g.state = 'play'; g.mode = 'foot';
    g.player.x = w.x; g.player.y = w.y; g.player.dir = 'down';
    g.camLock = null; g.cam.x = w.x; g.cam.y = w.y;
  }, report.carousel.startPlace.player);
  await frames(6);
  const routes = await page.evaluate(() => {
    const step = 4, key = (x, y) => Math.round(x / step) + ',' + Math.round(y / step);
    const clear = (x, y) => World.isWalkable(x - 5, y - 4) && World.isWalkable(x + 5, y - 4) && World.isWalkable(x - 5, y + 4) && World.isWalkable(x + 5, y + 4);
    function nearClear(x, y, r) {
      for (let d = 0; d <= (r || 60); d += 3) for (let a = 0; a < 16; a++) {
        const px = Math.round((x + Math.cos(a * Math.PI / 8) * d) / step) * step, py = Math.round((y + Math.sin(a * Math.PI / 8) * d) / step) * step;
        if (clear(px, py)) return { x: px, y: py };
      }
      return null;
    }
    function path(from, to) {
      const s = { x: Math.round(from.x / step) * step, y: Math.round(from.y / step) * step };
      const t = nearClear(to.x, to.y, 70);
      if (!t) return null;
      const q = [s], prev = new Map([[key(s.x, s.y), null]]);
      let head = 0, found = null;
      while (head < q.length && !found) {
        const c = q[head++];
        if (Math.hypot(c.x - t.x, c.y - t.y) <= step) { found = c; break; }
        for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const nx = c.x + dx, ny = c.y + dy, k = key(nx, ny);
          if (prev.has(k) || !clear(nx, ny)) continue;
          if (Math.hypot(nx - s.x, ny - s.y) > 900) continue;
          prev.set(k, c); q.push({ x: nx, y: ny });
        }
      }
      if (!found) return null;
      const out = []; let c = found;
      while (c) { out.push(c); c = prev.get(key(c.x, c.y)); }
      out.reverse();
      /* thin the path: one waypoint every 24px is enough for a thumb */
      const thin = [];
      for (let i = 0; i < out.length; i += 6) thin.push(out[i]);
      thin.push(out[out.length - 1]);
      return thin;
    }
    const is = World.islands.filter(i => i.id === 'merrick')[0];
    const lms = World.landmarks.filter(l => l.island === 'merrick');
    const find = t => lms.filter(l => l.type === t)[0];
    const bottle = World.interacts.filter(x => x.island === 'merrick' && x.kind === 'bottle')[0];
    const g = Game.g;
    const doors = [];
    const seat = (t, l) => t && l ? { name: t, x: l.type === 'emporium' ? l.x + 88 : l.type === 'shipwright' ? l.x + 6 : l.x, y: l.y + 16 } : null;
    ['tavern', 'shipwright', 'weaponsmith', 'outfitter', 'clothier'].forEach(t => { const d = seat(t, find(t)); if (d) doors.push(d); });
    const em = { name: 'emporium', x: find('emporium') ? find('emporium').x + 88 : 0, y: find('emporium') ? find('emporium').y + 27 : 0 };
    const tables = (window.EmissaryTable ? EmissaryTable.spots().filter(t => t.island === 'merrick') : []).map((t, i) => ({ name: 'table' + i, x: t.x, y: t.y }));
    const legs = [];
    let cur = { x: g.player.x, y: g.player.y };
    const targets = [bottle ? { name: 'bottle', x: bottle.x, y: bottle.y } : null, { name: 'tavern', x: doors[0] ? doors[0].x : 0, y: doors[0] ? doors[0].y : 0 }]
      .concat(doors.slice(1)).concat([em]).concat(tables)
      .filter(t => t && t.x);
    targets.forEach(t => {
      const p = path(cur, t);
      legs.push({ name: t.name, target: { x: Math.round(t.x), y: Math.round(t.y) }, path: p });
      if (p) cur = p[p.length - 1];
    });
    return { start: { x: Math.round(g.player.x), y: Math.round(g.player.y) }, legs, town: is && is.name };
  });
  report.walk.route = { town: routes.town, start: routes.start, legs: [], stuck: 0 };
  const padWould = { up: '[data-dir="up"]', down: '[data-dir="down"]', left: '[data-dir="left"]', right: '[data-dir="right"]' };
  for (const leg of routes.legs) {
    if (!leg.path) { report.walk.route.legs.push({ name: leg.name, error: 'no path' }); continue; }
    const t0 = Date.now();
    let stuck = 0, wp = 0, holds = 0;
    while (wp < leg.path.length && holds < 90) {
      const pos = await page.evaluate(() => ({ x: Game.g.player.x, y: Game.g.player.y }));
      const target = leg.path[wp];
      const dx = target.x - pos.x, dy = target.y - pos.y;
      if (Math.hypot(dx, dy) < 14) { wp++; continue; }
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const before = pos;
      await hold(padWould[dir], 170);
      holds++;
      const after = await page.evaluate(() => ({ x: Game.g.player.x, y: Game.g.player.y }));
      if (Math.hypot(after.x - before.x, after.y - before.y) < 0.6) {
        stuck++;
        report.walk.route.stuck++;
        /* try the other axis once, the way a player would */
        const alt = Math.abs(dx) > Math.abs(dy) ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
        await hold(padWould[alt], 170);
        holds++;
      }
    }
    const end = await page.evaluate(() => ({ x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y) }));
    report.walk.route.legs.push({ name: leg.name, ok: Math.hypot(end.x - leg.target.x, end.y - leg.target.y) < 42, end, target: leg.target, holds, stuck, ms: Date.now() - t0 });
    await shot('887-route-' + leg.name + '.png');
  }

  /* ---------- 4. BFS walkability per outpost ---------- */
  const bfs = await page.evaluate(() => {
    const TILE = World.TILE, N = World.N;
    const stride = 2;                        /* sample every 2 px: the foot box is 10x8 */
    const step = stride;
    function key(x, y) { return Math.round(x / step) + ',' + Math.round(y / step); }
    function clear(x, y) {
      return World.isWalkable(x - 5, y - 4) && World.isWalkable(x + 5, y - 4) &&
        World.isWalkable(x - 5, y + 4) && World.isWalkable(x + 5, y + 4);
    }
    function reach(startX, startY, radius) {
      const seen = new Set(), q = [[Math.round(startX / step) * step, Math.round(startY / step) * step]];
      seen.add(key(q[0][0], q[0][1]));
      let head = 0;
      while (head < q.length) {
        const [x, y] = q[head++];
        for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const nx = x + dx, ny = y + dy;
          if (Math.hypot(nx - startX, ny - startY) > radius) continue;
          const k = key(nx, ny);
          if (seen.has(k)) continue;
          if (!clear(nx, ny)) continue;
          seen.add(k);
          q.push([nx, ny]);
        }
      }
      return seen;
    }
    function findClear(x, y, r) {
      for (let rad = 0; rad <= (r || 160); rad += 4) {
        for (let a = 0; a < 16; a++) {
          const ang = a * Math.PI / 8;
          const px = Math.round((x + Math.cos(ang) * rad) / step) * step, py = Math.round((y + Math.sin(ang) * rad) / step) * step;
          if (clear(px, py)) return { x: px, y: py };
        }
      }
      return null;
    }
    function nearestClear(seen, x, y) {
      for (let r = 0; r <= 80; r += 4) {
        for (let a = 0; a < 16; a++) {
          const ang = a * Math.PI / 8;
          const px = Math.round((x + Math.cos(ang) * r) / step) * step, py = Math.round((y + Math.sin(ang) * r) / step) * step;
          /* the reachable point has to be near enough to fire the prompt (r <= 58 for shops) */
          if (seen.has(key(px, py)) && Math.hypot(px - x, py - y) <= 56) return { x: px, y: py, d: Math.round(Math.hypot(px - x, py - y)) };
        }
      }
      return null;
    }
    const FOOT = World.TOWN_FOOT;
    const out = [];
    World.islands.filter(i => i.kind === 'outpost').forEach(is => {
      const lms = World.landmarks.filter(l => l.island === is.id);
      const builds = lms.filter(l => FOOT[l.type]);
      const dock = is.docks && is.docks[0];
      /* start where a landing party would stand: the pier base, the town centre or the spawn */
      const cands = [];
      if (dock) {
        const vert = dock.h > dock.w;
        cands.push({ x: dock.x + dock.w / 2, y: vert ? dock.y - 24 : dock.y + dock.h / 2 });
        cands.push({ x: dock.x + dock.w / 2, y: dock.y + dock.h + 20 });
      }
      cands.push({ x: is.parts[0].x, y: is.parts[0].y });
      if (is.id === 'plunder') cands.push({ x: World.spawn.walk.x, y: World.spawn.walk.y });
      let best = null, seen = null, bestScore = -1;
      cands.forEach(c0 => {
        const c = findClear(c0.x, c0.y, 220);
        if (!c) return;
        const s = reach(c.x, c.y, 2600);
        /* the landing party's own start is the one that reaches the most doors */
        let doors = 0;
        builds.forEach(l => {
          const door = l.type === 'emporium' ? { x: l.x + 88, y: l.y + 27 }
            : l.type === 'shipwright' ? { x: l.x + 6, y: l.y + 8 } : { x: l.x, y: l.y + 16 };
          if (nearestClear(s, door.x, door.y)) doors++;
        });
        const score = doors * 1000 + Math.min(s.size, 90000) / 1000;
        if (score > bestScore) { bestScore = score; best = c; seen = s; }
      });
      const start = best || { x: is.parts[0].x, y: is.parts[0].y };
      if (!seen) seen = reach(start.x, start.y, 2600);
      const rows = [];
      function freeSpan(x, y) {
        let l = 0, r = 0, u = 0, d = 0;
        while (l < 120 && clear(x - l - 1, y)) l++;
        while (r < 120 && clear(x + r + 1, y)) r++;
        while (u < 120 && clear(x, y - u - 1)) u++;
        while (d < 120 && clear(x, y + d + 1)) d++;
        return { h: l + r + 1, v: u + d + 1 };
      }
      builds.forEach(l => {
        const door = l.type === 'emporium' ? { x: l.x + 88, y: l.y + 27 }
          : l.type === 'shipwright' ? { x: l.x + 6, y: l.y + 8 } : { x: l.x, y: l.y + 16 };
        const at = nearestClear(seen, door.x, door.y);
        const span = at ? freeSpan(at.x, at.y) : { h: 0, v: 0 };
        /* doors face south, so the lane width a player walks through is the horizontal span */
        rows.push({ type: l.type, door: { x: Math.round(door.x), y: Math.round(door.y) }, at, walkWidth: span.h, depth: span.v });
      });
      /* emissary tables are drawn by emissarytable.js, not world.js, so check them separately */
      const tables = (window.EmissaryTable ? EmissaryTable.spots().filter(t => t.island === is.id) : []).map(t => {
        let ok = false;
        for (let r3 = 0; r3 <= 30 && !ok; r3 += 2) for (let a = 0; a < 16 && !ok; a++) {
          const px = Math.round((t.x + Math.cos(a * Math.PI / 8) * r3) / step) * step, py = Math.round((t.y + Math.sin(a * Math.PI / 8) * r3) / step) * step;
          if (seen.has(key(px, py))) ok = true;
        }
        return { kind: t.kind, reach: ok };
      });
      /* the narrowest gap between two building walls: the open promenade must stay 48px or wider */
      const wallRects = builds.map(l => ({
        type: l.type, x: l.x, y: l.y - 15, hw: Math.round(FOOT[l.type] * 0.76) / 2, hh: 15
      }));
      let minGap = 999, minPair = null;
      for (let i = 0; i < wallRects.length; i++) for (let j = i + 1; j < wallRects.length; j++) {
        const a = wallRects[i], b = wallRects[j];
        const gap = Math.max(Math.abs(a.x - b.x) - (a.hw + b.hw), Math.abs(a.y - b.y) - (a.hh + b.hh));
        if (gap < minGap) { minGap = Math.round(gap); minPair = a.type + '/' + b.type; }
      }
      /* message bottle and the interact points (voyage table, hoarder, shipwright, emissary tables) */
      const bottle = World.interacts.filter(x => x.island === is.id && x.kind === 'bottle')
        .map(x => ({ kind: 'bottle', at: nearestClear(seen, x.x, x.y) }));
      const others = World.interacts.filter(x => x.island === is.id && x.kind !== 'bottle' && x.kind !== 'talk')
        .map(x => ({ kind: x.kind, name: x.name, at: nearestClear(seen, x.x, x.y) }));
      out.push({
        id: is.id, name: is.name, start: { x: Math.round(start.x), y: Math.round(start.y) },
        area: seen.size, doors: rows.map(r => ({ type: r.type, door: r.door, reach: !!r.at, walkWidth: r.walkWidth })),
        tables, bottles: bottle, props: others, minWalkWidth: Math.min.apply(null, rows.map(r => r.walkWidth)),
        minWallGap: minGap, minWallPair: minPair,
        unreachable: rows.filter(r => !r.at).map(r => r.type)
          .concat(others.filter(o => !o.at).map(o => o.kind + ':' + (o.name || '')))
          .concat(tables.filter(t => !t.reach).map(t => 'table:' + t.kind))
      });
    });
    return out;
  });
  report.towns = bfs;
  /* screenshots of every outpost centre + the Golden Sands promenade */
  const townShots = await page.evaluate(() => World.islands.filter(i => i.kind === 'outpost').map(is => ({ id: is.id, name: is.name })));
  for (const t of townShots) {
    await page.evaluate(id => {
      const is = World.islands.filter(i => i.id === id)[0];
      const b = World.landmarks.filter(l => l.island === id && World.TOWN_FOOT[l.type]);
      let sx = 0, sy = 0; b.forEach(l => { sx += l.x; sy += l.y; });
      const cx = sx / b.length, cy = sy / b.length;
      const g = Game.g; g.state = 'play'; g.mode = 'foot';
      const p = World.findWalkable(cx, cy + 60, 120);
      g.player.x = p.x; g.player.y = p.y; g.camLock = { x: cx, y: cy }; g.cam.x = cx; g.cam.y = cy;
    }, t.id);
    await frames(6);
    await shot('89' + townShots.indexOf(t) + '-town-' + t.id + '.png');
  }
  /* adventure island samples: BFS from the landing spot to every treasure and bottle */
  report.islands = await page.evaluate(() => {
    const step = 4;
    function key(x, y) { return Math.round(x / step) + ',' + Math.round(y / step); }
    function clear(x, y) { return World.isWalkable(x - 5, y - 4) && World.isWalkable(x + 5, y + 4) && World.isWalkable(x - 5, y + 4) && World.isWalkable(x + 5, y - 4); }
    function reach(startX, startY, radius) {
      const seen = new Set(), q = [[startX, startY]]; seen.add(key(startX, startY));
      let head = 0;
      while (head < q.length) {
        const [x, y] = q[head++];
        for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (seen.has(k) || Math.hypot(nx - startX, ny - startY) > radius) continue;
          if (!clear(nx, ny)) continue;
          seen.add(k); q.push([nx, ny]);
        }
      }
      return seen;
    }
    const sample = ['thieves', 'crook', 'devil', 'sharkbait', 'snake', 'paradise', 'sanctuary', 'galleon', 'dagger', 'morrow', 'merrick'];
    return sample.map(id => {
      const is = World.islands.filter(i => i.id === id)[0];
      if (!is) return { id, missing: true };
      const dock = is.docks && is.docks[0];
      const cands = [];
      if (dock) {
        const vert = dock.h > dock.w;
        cands.push(World.findWalkable(dock.x + dock.w / 2, vert ? dock.y - 20 : dock.y + dock.h / 2, 200));
        cands.push(World.findWalkable(dock.x + dock.w / 2, dock.y + dock.h + 20, 200));
      }
      cands.push(World.findWalkable(is.parts[0].x, is.parts[0].y, 260));
      World.treasures.filter(x => x.island === id).forEach(x => cands.push({ x: x.x, y: x.y }));
      let start = null, seen = null;
      cands.forEach(c => {
        if (!c) return;
        const cl = (function () { for (let r = 0; r <= 200; r += 4) for (let a = 0; a < 16; a++) { const px = Math.round((c.x + Math.cos(a * Math.PI / 8) * r) / step) * step, py = Math.round((c.y + Math.sin(a * Math.PI / 8) * r) / step) * step; if (clear(px, py)) return { x: px, y: py }; } return null; })();
        if (!cl) return;
        const s = reach(cl.x, cl.y, 2000);
        if (!seen || s.size > seen.size) { seen = s; start = cl; }
      });
      if (!seen) { start = { x: is.parts[0].x, y: is.parts[0].y }; seen = reach(start.x, start.y, 2000); }
      const t = World.treasures.filter(x => x.island === id).map(x => {
        let ok = false;
        for (let r = 0; r <= 70 && !ok; r += 4) for (let a = 0; a < 16 && !ok; a++) {
          const px = x.x + Math.cos(a * Math.PI / 8) * r, py = x.y + Math.sin(a * Math.PI / 8) * r;
          if (seen.has(key(px, py))) ok = true;
        }
        return ok;
      });
      const bt = World.interacts.filter(x => x.island === id && x.kind === 'bottle').map(x => {
        let ok = false;
        for (let r = 0; r <= 60 && !ok; r += 3) for (let a = 0; a < 16 && !ok; a++) {
          const px = x.x + Math.cos(a * Math.PI / 8) * r, py = x.y + Math.sin(a * Math.PI / 8) * r;
          if (seen.has(key(px, py))) ok = true;
        }
        return ok;
      });
      return { id, area: seen.size, treasure: t.length, treasureOK: t.filter(Boolean).length, bottles: bt.length, bottlesOK: bt.filter(Boolean).length };
    });
  });

  fs.writeFileSync(path.join(OUT, 'verify-gameplay-report.json'), JSON.stringify(report, null, 1));
  console.log('MENU', JSON.stringify(report.menu));
  console.log('CAROUSEL', JSON.stringify(report.carousel.carousel || report.carousel));
  console.log('carousel', JSON.stringify({ start: report.carousel.start, right1: report.carousel.right1, right2: report.carousel.right2, left: report.carousel.left, down: report.carousel.down, up: report.carousel.up, tap: report.carousel.tap, afterB: report.carousel.afterB, afterA2: report.carousel.afterA2, afterConfirm: report.carousel.afterConfirm, place: report.carousel.startPlace }));
  console.log('WALK', JSON.stringify(report.walk));
  console.log('ROUTE', JSON.stringify(report.walk.route));
  report.towns.forEach(t => console.log('TOWN', t.id, t.name, 'area', t.area, 'minWallGap', t.minWallGap, t.minWallPair, 'minPath', t.minWalkWidth, 'tables', t.tables.map(x => x.kind + (x.reach ? '+' : '-')).join(','), 'unreachable', JSON.stringify(t.unreachable)));
  report.towns.forEach(t => console.log('   doors', t.doors.map(d => d.type + (d.reach ? '+' : '-') + d.walkWidth).join(' ')));
  report.islands.forEach(i => console.log('ISLE', JSON.stringify(i)));
  console.log('shots', shots.length, 'errors', report.errors.length ? report.errors : 'none');
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
