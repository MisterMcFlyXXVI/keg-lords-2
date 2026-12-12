/* Keg Lords — live headless verification of the last four outposts, the Sea Chart labels,
   dusk/night window glow and simulated mobile touch input.
   Run:  python3 -m http.server 3000 --bind 127.0.0.1 &
         LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/live-ports.js
   Writes verify_shots/3xx-*.png and verify_shots/live-ports-report.json */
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
  const report = { towns: [], chart: null, touch: null, night: [], shots, errors: [] };

  async function open(hour) {
    const iphone = { viewport: { width: 420, height: 720 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
    const ctx = await browser.newContext(hour == null ? { viewport: { width: 1000, height: 700 }, hasTouch: true } : Object.assign({}, iphone));
    if (hour != null) {
      await ctx.addInitScript(h => {
        const R = Date, fixed = new R('2026-12-12T' + h + ':05:00').getTime();
        function F() { return arguments.length ? new R(...arguments) : new R(fixed); }
        F.now = function () { return fixed; };
        F.parse = R.parse; F.UTC = R.UTC; F.prototype = R.prototype;
        window.Date = F;
      }, hour);
    }
    const page = await ctx.newPage();
    page.on('pageerror', e => report.errors.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error') report.errors.push('CONSOLE ' + m.text()); });
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
    return page;
  }
  async function frames(page, n) {
    await page.evaluate(n => new Promise(res => { let i = 0; const step = () => { if (++i >= n) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }), n || 8);
  }
  function write(name, b64) { fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64')); shots.push(name); }
  async function shot(page, name) { write(name, await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))); }
  async function crop(page, name, sx, sy, w, h, scale) {
    write(name, await page.evaluate(([sx, sy, w, h, s]) => {
      const c = document.getElementById('screen'), off = document.createElement('canvas');
      off.width = w * s; off.height = h * s;
      const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(c, sx, sy, w, h, 0, 0, off.width, off.height);
      return off.toDataURL('image/png');
    }, [sx, sy, w, h, scale]));
  }
  async function look(page, px, py, camx, camy) {
    return page.evaluate(([px, py, camx, camy]) => {
      const g = Game.g;
      g.state = 'play'; g.mode = 'foot';
      const p = World.findWalkable(px, py, 140);
      g.player.x = p.x; g.player.y = p.y;
      g.camLock = { x: camx, y: camy }; g.cam.x = camx; g.cam.y = camy;
      return { x: Math.round(p.x), y: Math.round(p.y) };
    }, [px, py, camx, camy]);
  }

  /* ---------- 1. the Sea Chart: label boxes, collisions and missing ports ---------- */
  let page = await open();
  const towns = await page.evaluate(() => {
    const FOOT = World.TOWN_FOOT;
    return World.islands.filter(i => i.kind === 'outpost').map(is => {
      const b = World.landmarks.filter(l => l.island === is.id && FOOT[l.type]);
      let sx = 0, sy = 0;
      b.forEach(l => { sx += l.x; sy += l.y; });
      const dock = is.docks && is.docks[0];
      return {
        id: is.id, name: is.name, n: b.length,
        cx: Math.round(sx / b.length), cy: Math.round(sy / b.length),
        dock: dock ? { x: Math.round(dock.x + dock.w / 2), y: Math.round(dock.y + dock.h / 2) } : null
      };
    });
  });
  await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; });
  await frames(page, 8);
  await shot(page, '310-chart.png');
  await crop(page, '310z-chart.png', 20, 20, 440, 280, 2);
  report.chart = await page.evaluate(() => {
    const L = window.__chartLabels || [], missing = window.__chartMissing || [];
    const hit = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j];
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
        hit.push(a.id + '/' + b.id + ' "' + a.name + '" x "' + b.name + '"');
      }
    }
    /* a label must not cover another island's dot either */
    const dots = [];
    World.islands.forEach(is => {
      if (is.decor) return;
      dots.push({ id: is.id, x: 26 + (is.parts[0].x / World.SIZE) * 232, y: 44 + (is.parts[0].y / World.SIZE) * 232 });
    });
    const onDot = [];
    L.forEach(a => dots.forEach(d => {
      if (d.id === a.id) return;
      if (d.x >= a.x - 1 && d.x <= a.x + a.w && d.y >= a.y - 1 && d.y <= a.y + a.h) onDot.push(a.id + ' covers ' + d.id);
    }));
    return { labels: L.length, overlaps: hit, missing, labelsOnDots: onDot, boxes: L };
  });

  /* ---------- 2. the remaining four outposts ---------- */
  const pick = ['sanctuary', 'spire', 'dagger', 'morrow'];
  for (let i = 0; i < pick.length; i++) {
    const t = towns.filter(x => x.id === pick[i])[0];
    const tag = pick[i];
    await look(page, t.cx - 120, t.cy + 40, t.cx - 110, t.cy - 10); await frames(page, 8);
    await shot(page, '32' + i + '-town-' + tag + '-west.png');
    await crop(page, '32' + i + 'z-town-' + tag + '-west.png', 150, 90, 200, 140, 2);
    await look(page, t.cx + 110, t.cy + 40, t.cx + 120, t.cy - 10); await frames(page, 8);
    await shot(page, '32' + i + '-town-' + tag + '-east.png');
    await look(page, t.cx, t.cy, t.cx, t.cy - 50); await frames(page, 8);
    await shot(page, '32' + i + '-town-' + tag + '-square.png');
    if (t.dock) {
      await look(page, t.dock.x, t.dock.y, t.dock.x, t.dock.y - 30); await frames(page, 8);
      await shot(page, '32' + i + '-town-' + tag + '-pier.png');
    }
    report.towns.push({ id: t.id, name: t.name, buildings: t.n, centre: { x: t.cx, y: t.cy } });
  }

  /* ---------- 3. simulated touch: d-pad drag, canvas tap and a full swipe ---------- */
  const gs = towns.filter(t => t.id === 'merrick')[0];
  await look(page, gs.cx - 60, gs.cy + 30, gs.cx - 40, gs.cy - 20);
  await frames(page, 6);
  const canvasBox = await page.evaluate(() => {
    const r = document.getElementById('screen').getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  const before = await page.evaluate(() => ({ x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y), dir: Game.g.player.dir }));
  /* hold the right d-pad button: the captain must walk east */
  const padR = await page.$('[data-dir="right"]');
  const padBox = padR ? await padR.boundingBox() : null;
  if (padBox) {
    await page.mouse.move(padBox.x + padBox.width / 2, padBox.y + padBox.height / 2);
    await page.mouse.down();
    await frames(page, 30);
    await shot(page, '330-touch-dpad-right.png');
    await page.mouse.up();
  }
  await frames(page, 4);
  const afterPad = await page.evaluate(() => ({ x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y), dir: Game.g.player.dir }));
  /* tap the canvas where the captain stands: a touch tap must not break the frame loop */
  const tapAt = await page.evaluate(() => {
    const g = Game.g, r = document.getElementById('screen').getBoundingClientRect();
    return { x: r.left + ((g.player.x - g.cam.x + 240) / 480) * r.width, y: r.top + ((g.player.y - g.cam.y + 160) / 320) * r.height };
  });
  await page.mouse.move(tapAt.x, tapAt.y); await page.mouse.down(); await page.mouse.up();
  await frames(page, 4);
  const afterTap = await page.evaluate(() => ({ state: Game.g.state, x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y) }));
  /* a long drag on the canvas, the way a thumb swipe arrives */
  await page.mouse.move(canvasBox.x + canvasBox.w * 0.5, canvasBox.y + canvasBox.h * 0.6);
  await page.mouse.down();
  for (let s = 1; s <= 6; s++) {
    await page.mouse.move(canvasBox.x + canvasBox.w * (0.5 + s * 0.06), canvasBox.y + canvasBox.h * 0.6);
    await frames(page, 2);
  }
  await page.mouse.up();
  await frames(page, 6);
  const afterDrag = await page.evaluate(() => ({ state: Game.g.state, x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y) }));
  await shot(page, '331-touch-after-swipe.png');
  /* the A button: standing at a shop door it must open the shop */
  const shop = await page.evaluate(() => {
    const g = Game.g;
    const l = World.landmarks.filter(x => x.island === 'merrick' && x.type === 'weaponsmith')[0];
    const p = World.findWalkable(l.x, l.y + 40, 60);
    g.player.x = p.x; g.player.y = p.y; g.state = 'play'; g.mode = 'foot';
    g.camLock = { x: l.x, y: l.y }; g.cam.x = l.x; g.cam.y = l.y;
    return { x: l.x, y: l.y };
  });
  await frames(page, 6);
  const btnA = await page.$('#btnA');
  const btnABox = btnA ? await btnA.boundingBox() : null;
  if (btnABox) {
    await page.mouse.move(btnABox.x + btnABox.width / 2, btnABox.y + btnABox.height / 2);
    await page.mouse.down(); await frames(page, 4); await page.mouse.up();
    await frames(page, 8);
  }
  const afterA = await page.evaluate(() => ({ state: Game.g.state }));
  await shot(page, '332-touch-shop-a.png');
  report.touch = { before, afterPad, afterTap, afterDrag, shop, afterA, canvasBox, pad: !!padBox };
  await page.context().close();

  /* ---------- 4. dusk and night: the outpost windows blaze ---------- */
  for (const cfg of [{ h: '18', tag: 'dusk' }, { h: '21', tag: 'night' }]) {
    page = await open(cfg.h);
    await page.evaluate(() => { if (window.Life && Life.forceNight) Life.forceNight(true); });
    for (const id of ['merrick', 'sanctuary', 'galleon']) {
      const t = towns.filter(x => x.id === id)[0];
      await look(page, t.cx - 40, t.cy + 60, t.cx, t.cy - 30);
      await frames(page, 10);
      await shot(page, '34' + (cfg.tag === 'night' ? 1 : 0) + '-' + cfg.tag + '-' + id + '.png');
    }
    await crop(page, '34' + (cfg.tag === 'night' ? 1 : 0) + 'z-' + cfg.tag + '-windows.png', 120, 70, 240, 160, 2);
    report.night.push({ when: cfg.tag, hour: cfg.h });
    await page.context().close();
  }

  fs.writeFileSync(path.join(OUT, 'live-ports-report.json'), JSON.stringify(report, null, 1));
  console.log('chart labels', report.chart.labels, 'overlaps', report.chart.overlaps.length, 'missing', JSON.stringify(report.chart.missing), 'on dots', report.chart.labelsOnDots.length);
  report.chart.overlaps.forEach(o => console.log('  overlap', o));
  report.chart.labelsOnDots.forEach(o => console.log('  dot', o));
  console.log('touch', JSON.stringify(report.touch));
  console.log('shots', shots.length, 'errors', report.errors.length ? report.errors : 'none');
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
