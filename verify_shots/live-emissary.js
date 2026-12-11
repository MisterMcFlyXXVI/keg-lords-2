/* Keg Lords — live headless Chromium check for the Emissary Tables (v85).
   Serves the game over http://127.0.0.1 and drives a real browser.
   Run:  python3 -m http.server 3000 --bind 127.0.0.1 &
         LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/live-emissary.js
   Writes verify_shots/2xx-*.png and prints an overlap report. */
const fs = require('fs');
const path = require('path');
const PW = process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core';
const { chromium } = require(PW);
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';
const URL = process.env.KL_URL || 'http://127.0.0.1:3000/';
const OUT = __dirname;
const shots = [];

async function main() {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks && World.landmarks.length > 0, null, { timeout: 45000 });

  async function frames(n) {
    await page.evaluate(n => new Promise(res => { let i = 0; const step = () => { if (++i >= n) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }), n || 8);
  }
  async function write(name, data) {
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data.split(',')[1], 'base64'));
    shots.push(name);
  }
  async function shot(name) { await write(name, await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))); }
  /* nearest-neighbour zoom of the middle of the frame, so the 1:1 pixels are readable */
  async function crop(name, w, h, scale) {
    w = w || 150; h = h || 104; scale = scale || 3;
    await write(name, await page.evaluate(([w, h, s]) => {
      const c = document.getElementById('screen');
      const off = document.createElement('canvas');
      off.width = w * s; off.height = h * s;
      const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(c, 240 - w / 2, 160 - h / 2, w, h, 0, 0, off.width, off.height);
      return off.toDataURL('image/png');
    }, [w, h, scale]));
  }
  async function cropAt(name, sx, sy, w, h, scale) {
    await write(name, await page.evaluate(([sx, sy, w, h, s]) => {
      const c = document.getElementById('screen');
      const off = document.createElement('canvas');
      off.width = w * s; off.height = h * s;
      const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(c, sx, sy, w, h, 0, 0, off.width, off.height);
      return off.toDataURL('image/png');
    }, [sx, sy, w, h, scale]));
  }
  /* stand the captain just under a table and lock the camera on it, so the crop is centred */
  async function focus(expr, dx, dy) {
    return page.evaluate(([expr, dx, dy]) => {
      const g = Game.g; g.state = 'play'; g.mode = 'foot';
      const t = EmissaryTable.spots().filter(new Function('s', 'return ' + expr))[0];
      if (!t) return null;
      const p = World.findWalkable(t.x + (dx || 0), t.y + (dy || 26), 60);
      g.player.x = p.x; g.player.y = p.y; g.player.dir = 'up';
      g.camLock = { x: t.x, y: t.y - 6 }; g.cam.x = g.camLock.x; g.cam.y = g.camLock.y;
      return t;
    }, [expr, dx, dy]);
  }
  function unlock() { return page.evaluate(() => { Game.g.camLock = null; }); }

  const info = await page.evaluate(() => {
    const g = window.Game.g;
    g.state = 'play'; g.mode = 'foot';
    const tables = window.EmissaryTable ? EmissaryTable.spots() : [];
    return {
      hasModule: !!window.EmissaryTable,
      tables: tables.length,
      tents: World.landmarks.filter(l => /^tent_/.test(l.type)).length,
      islands: World.landmarks.filter(l => /^tent_/.test(l.type)).map(l => l.island).filter((v, i, a) => a.indexOf(v) === i)
    };
  });
  console.log('module:', info.hasModule, 'tables:', info.tables, 'guild tents:', info.tents, 'outposts:', info.islands.join(','));

  /* ---- overlap audit: every table against every building body ---- */
  const audit = await page.evaluate(() => {
    if (window.Crew && Crew.S) { Crew.S.kit = Crew.S.kit || {}; Crew.S.kit.r2 = 1; Crew.S.kit.s_envoy = 1; }
    if (window.EmissaryTable) EmissaryTable.refresh();
    const out = [];
    const tables = EmissaryTable.spots();
    const lms = World.landmarks;
    tables.forEach(t => {
      let worst = 1e9, which = '';
      lms.forEach(l => {
        const bar = l.type === 'grogbarrel';
        const hw = bar ? 14 : 34, hh = bar ? 12 : 22;
        const dx = Math.abs(t.x - l.x) - (18 + hw), dy = Math.abs(t.y - (l.y - (bar ? 6 : 22))) - (13 + hh);
        const gap = Math.max(dx, dy);
        if (gap < worst) { worst = gap; which = l.type + '@' + l.island; }
      });
      out.push({ kind: t.kind, faction: t.faction, island: t.island, gapToNearestBuilding: worst, nearest: which, walkable: World.isWalkable(t.x, t.y), onWater: (function () { const ty = World.at(t.x, t.y); return ty === World.T.SHALLOW || ty === World.T.DEEP || ty === World.T.SANDBAR; })(), deskDistance: t.desk ? Math.round(Math.hypot(t.x - t.desk.x, t.y - t.desk.y)) : null });
    });
    return out;
  });
  let bad = 0;
  audit.forEach(a => {
    const ok = a.walkable && !a.onWater && a.gapToNearestBuilding >= 1 && (a.deskDistance === null || a.deskDistance < 70);
    if (!ok) bad++;
    console.log((ok ? 'OK  ' : 'FAIL') + ' ' + a.kind.padEnd(6) + ' ' + a.faction.padEnd(8) + ' ' + String(a.island).padEnd(10) + ' gap ' + a.gapToNearestBuilding.toFixed(1) + 'px  nearest ' + a.nearest + (a.deskDistance !== null ? '  desk ' + a.deskDistance + 'px' : ''));
  });
  console.log('overlap failures:', bad);

  /* ---- 1. the guild tables beside their own tents ---- */
  await focus("s.faction === 'hoarders'", -16, 28); await frames(18);
  await shot('200-table-treasure.png'); await crop('200z-table-treasure.png');
  await focus("s.faction === 'souls'", 16, 28); await frames(16);
  await shot('201-table-skull.png'); await crop('201z-table-skull.png');
  await focus("s.faction === 'merchant'", -16, 28); await frames(16);
  await shot('202-table-trade.png'); await crop('202z-table-trade.png');

  /* ---- 2. the angler table at the water line and the reaper altar on the headland ---- */
  const ang = await focus("s.faction === 'anglers'", -18, 26); await frames(16);
  await shot('203-table-angler-pier.png'); await crop('203z-table-angler-pier.png');
  const reaper = await focus("s.kind === 'reaper'", -18, 26); await frames(16);
  await shot('204-table-reaper-headland.png'); await crop('204z-table-reaper-headland.png');
  console.log('angler table:', JSON.stringify(ang), '\nreaper altar:', JSON.stringify(reaper));

  /* ---- 3. the K-11 Master Voting Table beside the Guild Envoy Desk ---- */
  const k11 = await focus("s.kind === 'master'", 0, 30); await frames(18);
  await shot('205-table-k11-envoy.png'); await crop('205z-table-k11-envoy.png');
  console.log('k11 master table:', JSON.stringify(k11));

  /* ---- 4. the [A] prompt right at a table ---- */
  const prompt = await page.evaluate(() => {
    const t = EmissaryTable.spots().filter(s => s.faction === 'hoarders')[0];
    const g = Game.g;
    const p = World.findWalkable(t.x, t.y + 20, 40);
    g.player.x = p.x; g.player.y = p.y; g.player.dir = 'up';
    g.camLock = { x: t.x, y: t.y - 6 };
    const a = Extras.fieldAction();
    return a ? a.label : null;
  });
  await frames(12);
  await shot('206-table-prompt.png'); await crop('206z-table-prompt.png');
  console.log('prompt at the treasure table:', prompt);

  /* ---- 4b. the [A] prompt and the [E] key, driven with real keyboard events ---- */
  const keyPress = await page.evaluate(() => (window.Emissary ? Emissary.isOpen() : null));
  await page.keyboard.press('KeyE');
  await frames(8);
  const openedByKey = await page.evaluate(() => (window.Emissary ? Emissary.isOpen() : null));
  await shot('212-key-e-opens-table.png');
  await page.keyboard.press('KeyB');
  await frames(6);
  const closedByKey = await page.evaluate(() => (window.Emissary ? Emissary.isOpen() : null));
  console.log('[E] open:', keyPress, '->', openedByKey, '  [B] close ->', closedByKey);
  await unlock();

  /* ---- 5. the Emissary Table screen with a live flag at grade III ---- */
  await page.evaluate(() => {
    const e = Emissary.state();
    e.faction = null; e.grade = 1; e.meter = 0;
    Emissary.raise('hoarders');
    e.faction = 'hoarders'; e.grade = 3; e.meter = 0.45;
    Emissary.open();
  });
  await frames(14);
  await shot('207-emissary-screen.png');
  await cropAt('207z-emissary-right.png', 306, 40, 168, 232, 3);
  await cropAt('207y-emissary-rows.png', 10, 40, 330, 200, 2);

  const screenAudit = await page.evaluate(() => {
    /* read the drawn pixels: no glyph ink may touch the frame edge */
    const c = document.getElementById('screen'), x = c.getContext('2d');
    const d = x.getImageData(0, 0, 480, 320).data;
    let inked = 0, edgeInk = [];
    for (let y = 0; y < 320; y++) for (let px = 0; px < 480; px++) {
      const i = (y * 480 + px) * 4;
      if (!(d[i] > 210 && d[i + 1] > 200 && d[i + 2] > 170)) continue;
      inked++;
      if (px < 3 || px > 476 || y < 2 || y > 317) edgeInk.push([px, y]);
    }
    return { inked, edgeInk: edgeInk.slice(0, 8) };
  });
  console.log('screen glyph pixels:', screenAudit.inked, 'at the frame edge:', screenAudit.edgeInk.length, JSON.stringify(screenAudit.edgeInk));

  /* ---- 6. the deck view masthead pennant ---- */
  await page.evaluate(() => {
    Emissary.close();
    const g = Game.g;
    const isl = (World.islands && World.islands[0] && World.islands[0].id) || 'plunder';
    try { Crew.startVoyage(isl, 'hoarders'); } catch (e) { }
    g.state = 'deck';
  });
  await frames(20);
  await shot('208-deck-pennant.png');

  /* ---- 6b. the ship's chart chip ---- */
  await page.evaluate(() => { Game.g.state = 'map'; });
  await frames(10);
  await shot('211-chart-chip.png');

  /* ---- 7. the corner grade badge while walking the outpost ---- */
  await focus("s.faction === 'hoarders'", -46, 34); await frames(16);
  await shot('209-hud-badge.png');

  /* ---- 8. the voting table inside the K-11 Grand Tavern ---- */
  const room = await page.evaluate(() => { Game.g.camLock = null; Game.g.state = 'tavernroom'; return window.EmissaryTable ? EmissaryTable.room : null; });
  await frames(14);
  await shot('210-tavern-room-table.png');
  console.log('room table:', JSON.stringify(room));

  fs.writeFileSync(path.join(OUT, 'live-emissary-report.json'), JSON.stringify({ info, audit, prompt, screen: screenAudit, shots, errors }, null, 2));
  console.log('page errors:', errors.length, errors.slice(0, 6).join(' | '));
  console.log('wrote', shots.length, 'screenshots');
  await browser.close();
}
main().catch(e => { console.error('FAILED', e.message); process.exit(1); });
