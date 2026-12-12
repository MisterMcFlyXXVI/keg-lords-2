/* Keg Lords — live headless Chromium shots of the expanded outpost harbours.
   Run:  python3 -m http.server 3000 --bind 127.0.0.1 &
         LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/live-towns.js
   Writes verify_shots/3xx-*.png and verify_shots/live-towns-report.json */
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
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });

  async function frames(n) {
    await page.evaluate(n => new Promise(res => { let i = 0; const step = () => { if (++i >= n) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }), n || 6);
  }
  async function write(name, data) {
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data.split(',')[1], 'base64'));
    shots.push(name);
  }
  async function shot(name) { await write(name, await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))); }
  async function crop(name, sx, sy, w, h, scale) {
    await write(name, await page.evaluate(([sx, sy, w, h, s]) => {
      const c = document.getElementById('screen'), off = document.createElement('canvas');
      off.width = w * s; off.height = h * s;
      const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(c, sx, sy, w, h, 0, 0, off.width, off.height);
      return off.toDataURL('image/png');
    }, [sx, sy, w, h, scale]));
  }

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
        dock: dock ? { x: Math.round(dock.x + dock.w / 2), y: Math.round(dock.y + dock.h / 2) } : null,
        bounds: is.bounds
      };
    });
  });

  /* stand the captain in the town, lock the camera, and shoot the frame */
  async function look(px, py, camx, camy) {
    return page.evaluate(([px, py, camx, camy]) => {
      const g = Game.g;
      g.state = 'play'; g.mode = 'foot';
      const p = World.findWalkable(px, py, 140);
      g.player.x = p.x; g.player.y = p.y;
      g.camLock = { x: camx, y: camy }; g.cam.x = camx; g.cam.y = camy;
      return { x: Math.round(p.x), y: Math.round(p.y) };
    }, [px, py, camx, camy]);
  }

  const info = [];
  const pick = ['merrick', 'plunder', 'galleon'];
  for (let i = 0; i < pick.length; i++) {
    const t = towns.filter(x => x.id === pick[i])[0];
    const tag = pick[i];
    /* west half of the square */
    await look(t.cx - 120, t.cy + 40, t.cx - 110, t.cy - 10); await frames(8);
    await shot('300-town-' + tag + '-west.png');
    await crop('300z-town-' + tag + '-west.png', 150, 90, 200, 140, 2);
    /* east half, towards the pier */
    await look(t.cx + 110, t.cy + 40, t.cx + 120, t.cy - 10); await frames(8);
    await shot('301-town-' + tag + '-east.png');
    await crop('301z-town-' + tag + '-east.png', 150, 90, 200, 140, 2);
    /* the pier */
    if (t.dock) {
      await look(t.dock.x, t.dock.y, t.dock.x, t.dock.y - 30); await frames(8);
      await shot('302-town-' + tag + '-pier.png');
    }
    info.push(t);
  }
  /* the guild row and the emporium stair at Golden Sands */
  const gs = await page.evaluate(() => {
    const out = {};
    World.landmarks.filter(l => l.island === 'merrick' && World.TOWN_FOOT[l.type]).forEach(l => { out[l.type] = { x: l.x, y: l.y }; });
    return out;
  });
  if (gs.emporium) {
    await look(gs.emporium.x + 70, gs.emporium.y + 70, gs.emporium.x + 46, gs.emporium.y + 20); await frames(8);
    await shot('303-town-goldensands-emporium.png');
    await crop('303z-town-goldensands-emporium.png', 140, 80, 200, 140, 2);
  }
  if (gs.tent_treasure) {
    await look(gs.tent_treasure.x - 60, gs.tent_treasure.y + 90, gs.tent_treasure.x - 20, gs.tent_treasure.y + 20); await frames(8);
    await shot('304-town-goldensands-guildrow.png');
  }
  /* the emissary table still offers its prompt on the bigger square */
  const prompt = await page.evaluate(() => {
    const g = Game.g;
    const t = EmissaryTable.spots().filter(s => s.island === 'merrick' && s.kind === 'oak')[0];
    if (!t) return null;
    const p = World.findWalkable(t.x, t.y + 34, 60);
    g.player.x = p.x; g.player.y = p.y; g.player.dir = 'up'; g.camLock = { x: t.x, y: t.y - 4 };
    return { x: t.x, y: t.y };
  });
  await frames(10);
  await shot('305-town-goldensands-table-prompt.png');
  /* the chart: island dots and labels must stay tidy with the wider harbours */
  await page.evaluate(() => { Game.g.camLock = null; Game.g.state = 'map'; Game.g.mapTab = 0; });
  await frames(10);
  await shot('306-chart.png');
  await crop('306z-chart.png', 20, 20, 440, 280, 2);

  const report = { towns: info, prompt, shots, errors };
  fs.writeFileSync(path.join(OUT, 'live-towns-report.json'), JSON.stringify(report, null, 1));
  towns.forEach(t => console.log(t.id.padEnd(10), t.name.padEnd(24), 'buildings ' + t.n, 'centre', t.cx + ',' + t.cy));
  console.log('shots:', shots.length, 'errors:', errors.length ? errors : 'none');
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
