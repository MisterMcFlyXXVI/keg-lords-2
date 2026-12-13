/* F-7 raster map proof: four screenshots and the walk/cast/water audit. */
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
    g.dialog = null; g.currentIsland = 'sanctuary'; g.targetName = 'SANCTUARY OUTPOST (F-7)';
    g.player.px = g.player.x; g.player.py = g.player.y;
    UI.drawHUD = function () { };
    if (window.Extras) Extras.hudSpots = function () { return []; };
    if (window.Life && Life.forceNight) Life.forceNight(false);
    const m = RasterIsland.bounds().filter(r => r.slug === 'f7-sanctuary-outpost')[0];
    if (!m) return { error: 'map not bound', ready: RasterIsland.ready(), stats: RasterIsland.stats() };
    const is = World.islandById('sanctuary');
    const w = (ix, iy) => ({ x: m.ox + ix, y: m.oy + iy });
    window.__f7 = { m, w };
    const col = m.col;
    const cv = document.createElement('canvas'); cv.width = m.mw; cv.height = m.mh;
    const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(m.ground, 0, 0);
    const d = c2.getImageData(0, 0, m.mw, m.mh).data;
    const water = (ix, iy) => {
      ix = Math.round(ix); iy = Math.round(iy);
      const i = (iy * m.mw + ix) * 4;
      if (d[i + 3] < 40) return 'keyed';
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      if (b > 120 && gg > 140 && b > r + 20) return 'reef';
      return null;
    };
    const inPoly = (pts, x, y) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    };
    const cliffs = is.cliffPolys || [];
    let walkOk = 0, walkBad = [], wet = 0, wetBad = [], cliff = 0, cliffBad = [], bridgeW = 1e9;
    (col.walk || []).forEach(s => {
      const len = Math.hypot(s.x2 - s.x, s.y2 - s.y);
      if (s.name === 'nw bridge') bridgeW = Math.min(bridgeW, s.w);
      for (let t = 0; t <= len; t += Math.max(1, len / 6)) {
        const x = s.x + (s.x2 - s.x) * (t / len), y = s.y + (s.y2 - s.y) * (t / len);
        const q = w(x, y);
        if (World.isWalkable(q.x, q.y)) walkOk++;
        else if (walkBad.length < 8) walkBad.push(`${s.name}@${Math.round(x)},${Math.round(y)}`);
        const wt = water(x, y);
        if (wt) { wet++; if (wetBad.length < 10) wetBad.push(`${s.name}@${Math.round(x)},${Math.round(y)}=${wt}`); }
        for (let i = 0; i < cliffs.length; i++) {
          if (inPoly(cliffs[i].pts, q.x, q.y)) { cliff++; if (cliffBad.length < 8) cliffBad.push(`${s.name}@${Math.round(x)},${Math.round(y)}`); break; }
        }
      }
    });
    const cast = (col.crew || []).map(c => {
      const q = w(c.x, c.y);
      const prop = World.props.filter(p => p.type === 'npc' && p.npc === c.npc && p.x >= m.hx && p.x <= m.hx1 && p.y >= m.hy && p.y <= m.hy1)[0] || null;
      const ix = prop ? prop.x - m.ox : c.x, iy = prop ? prop.y - m.oy : c.y;
      return {
        npc: c.npc, map: [c.x, c.y], solid: RasterIsland.blocks(q.x, q.y, false),
        prop: prop ? [Math.round(prop.x), Math.round(prop.y)] : null,
        water: water(ix, iy), walkable: prop ? World.isWalkable(prop.x, prop.y) : null
      };
    });
    const sp = w(col.spawn.x, col.spawn.y);
    const inside = World.props.filter(p => p.type !== 'npc' && p.x >= m.hx && p.x <= m.hx1 && p.y >= m.hy && p.y <= m.hy1 && !p.rasterHide && !p.rasterCast && !p.keep).length;
    const interacts = (World.interacts || []).filter(q => q.island === 'sanctuary').map(q => ({ kind: q.kind, name: q.name, npc: q.npc || null, at: [Math.round(q.x - m.ox), Math.round(q.y - m.oy)] }));
    return {
      map: { slug: m.slug, w: m.w, h: m.h, ox: m.ox, oy: m.oy, chunks: Object.keys(m.chunks).length, bands: (col.foregroundBands || []).length },
      anchor: col.transform.anchor, origin: is.rasterOrigin, startPoint: is.startPoint, spawn: col.spawn,
      walkOk, walkBad, wet, wetBad, cliff, cliffBad, bridgeW,
      cast, spawnWalkable: World.isWalkable(sp.x, sp.y), spawnSolid: RasterIsland.blocks(sp.x, sp.y, false),
      spawnWater: water(col.spawn.x, col.spawn.y), insideProps: inside, interacts,
      stage: window.Restoration && Restoration.stage()
    };
  });
  console.log('AUDIT', JSON.stringify(audit));

  async function shot(name, ix, iy, zoom, px, py) {
    await page.evaluate(({ ix, iy, zoom, px, py }) => {
      const g = Game.g, k = window.__f7, q = k.w(ix, iy);
      g.player.x = k.w(px, py).x; g.player.y = k.w(px, py).y;
      g.player.px = g.player.x; g.player.py = g.player.y;
      g.cam.x = q.x; g.cam.y = q.y; g.camLock = { x: q.x, y: q.y };
      g.camZoomFx = zoom; g.shake = 0; g.toasts = []; g.dialog = null;
    }, { ix, iy, zoom, px, py });
    await page.waitForTimeout(700);
    await page.locator('#screen').screenshot({ path: path.join(OUT, name) });
    console.log('shot', name);
  }

  await shot('f7-raster-overview.png', 614, 410, 0.36, 355, 660);
  await shot('f7-raster-ingame-1.png', 355, 600, 2, 355, 660);
  await shot('f7-raster-ingame-2.png', 614, 434, 2, 598, 446);
  await shot('f7-raster-ingame-3.png', 1122, 330, 2, 1140, 342);

  const stats = await page.evaluate(() => window.RasterIsland.stats());
  console.log('STATS', JSON.stringify(stats));
  await browser.close();
})();
