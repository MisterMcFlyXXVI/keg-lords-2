/* K-11 raster map proof: four screenshots and the walk/cast audit. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const URL = 'http://127.0.0.1:3003/';
const OUT = __dirname;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1.5, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR', m.text()); });
  await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.World && window.Game && World.islands.length > 0, null, { timeout: 120000 });
  await page.evaluate(async () => {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.unregister();
      const keys = await caches.keys();
      for (const k of keys) await caches.delete(k);
    } catch (e) { }
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.World && window.Game && window.RasterIsland && RasterIsland.ready() > 0, null, { timeout: 120000 });
  await page.waitForTimeout(1200);

  const audit = await page.evaluate(() => {
    Game.newGame();
    const g = Game.g;
    g.state = 'play'; g.mode = 'foot'; g.sloop.sail = 0; g.toasts = []; g.weather = []; g.atmoW = [0, 0, 0, 0, 0];
    g.dialog = null; g.currentIsland = 'seadog'; g.targetName = 'THE GLORIOUS SEA DOG TAVERN (K-11)';
    g.player.px = g.player.x; g.player.py = g.player.y;
    UI.drawHUD = function () { };
    if (window.Extras) Extras.hudSpots = function () { return []; };
    if (window.Life && Life.forceNight) Life.forceNight(false);
    const m = RasterIsland.bounds()[0];
    const is = World.islandById('seadog');
    const w = (ix, iy) => ({ x: m.ox + ix, y: m.oy + iy });
    window.__k11 = { m, w };
    const col = m.col;
    let walkOk = 0, walkBad = [];
    (col.walk || []).forEach(s => {
      const len = Math.hypot(s.x2 - s.x, s.y2 - s.y);
      for (let t = 0; t <= len; t += Math.max(1, len / 5)) {
        const x = s.x + (s.x2 - s.x) * (t / len), y = s.y + (s.y2 - s.y) * (t / len);
        const q = w(x, y);
        if (World.isWalkable(q.x, q.y)) walkOk++;
        else if (walkBad.length < 8) walkBad.push(`${s.name}@${Math.round(x)},${Math.round(y)}`);
      }
    });
    /* open water inside the map must never be walkable on foot */
    let waterBlocked = 0, waterBad = [];
    for (let i = 0; i < 400 && waterBlocked + waterBad.length < 40; i++) {
      const x = 40 + Math.random() * (m.mw - 80), y = 40 + Math.random() * (m.mh - 80);
      if (m.mask[Math.round(y) * m.mw + Math.round(x)]) continue;
      const q = w(x, y);
      if (!World.isWalkable(q.x, q.y) && World.blocked(q.x, q.y, false)) waterBlocked++;
      else waterBad.push(`${Math.round(x)},${Math.round(y)}`);
    }
    const cast = (col.crew || []).map(c => {
      const q = w(c.x, c.y);
      const prop = World.props.filter(p => p.type === 'npc' && p.npc === c.npc)[0] || null;
      const rp = prop ? { x: prop.x, y: prop.y } : null;
      return {
        npc: c.npc, map: [c.x, c.y], solid: RasterIsland.blocks(q.x, q.y, false),
        prop: rp, onWater: prop ? m.mask[Math.round(prop.y - m.oy) * m.mw + Math.round(prop.x - m.ox)] === 0 : null
      };
    });
    const sp = w(col.spawn.x, col.spawn.y);
    return {
      map: { slug: m.slug, w: m.w, h: m.h, ox: m.ox, oy: m.oy, chunks: Object.keys(m.chunks).length, bands: (col.foregroundBands || []).length },
      anchor: col.transform.anchor, startPoint: is.startPoint, spawn: col.spawn,
      walkOk, walkBad, waterBlocked, waterBad, cast,
      spawnWalkable: World.isWalkable(sp.x, sp.y), spawnSolid: RasterIsland.blocks(sp.x, sp.y, false),
      stage: window.Restoration && Restoration.stage()
    };
  });
  console.log('AUDIT', JSON.stringify(audit));

  async function shot(name, ix, iy, zoom, px, py) {
    await page.evaluate(({ ix, iy, zoom, px, py }) => {
      const g = Game.g, k = window.__k11, q = k.w(ix, iy);
      g.player.x = k.w(px, py).x; g.player.y = k.w(px, py).y;
      g.player.px = g.player.x; g.player.py = g.player.y;
      g.cam.x = q.x; g.cam.y = q.y; g.camLock = { x: q.x, y: q.y };
      g.camZoomFx = zoom; g.shake = 0; g.toasts = []; g.dialog = null;
    }, { ix, iy, zoom, px, py });
    await page.waitForTimeout(700);
    await page.locator('#screen').screenshot({ path: path.join(OUT, name) });
    console.log('shot', name);
  }

  await shot('k11-raster-overview.png', 921, 691, 0.255, 224, 856);
  await shot('k11-raster-ingame-1.png', 330, 1068, 1.7, 224, 856);
  await shot('k11-raster-ingame-2.png', 905, 986, 1.7, 900, 982);
  await shot('k11-raster-ingame-3.png', 806, 1400, 1.7, 812, 1416);

  const stats = await page.evaluate(() => window.RasterIsland.stats());
  console.log('STATS', JSON.stringify(stats));
  await browser.close();
})();
