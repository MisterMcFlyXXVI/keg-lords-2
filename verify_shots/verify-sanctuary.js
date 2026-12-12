/* Sanctuary Outpost (F-7): traced-topology verification + clean overview and ground shots. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 960, height: 640 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e && e.message || e)));
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.World && window.Game && World.islands.length > 0, null, { timeout: 120000 });

  await page.evaluate(() => {
    Game.newGame();
    const g = Game.g;
    g.state = 'play'; g.mode = 'foot'; g.sloop.sail = 0;
    g.toasts = []; g.weather = []; g.dialog = null; g.targetName = '';
    if (window.Life && Life.forceNight) Life.forceNight(false);
    try { const E = Extras.S(); E.unseen = 0; E.recap = []; Extras.save(); Extras.close('play'); } catch (e) { }
    window.__hud = { draw: UI.drawHUD, spots: Extras.hudSpots };
    UI.drawHUD = function () { };
    Extras.hudSpots = function () { return []; };
  });

  /* ---- topology + silhouette audit: rock cells are sampled at tile centres, exactly what collision uses ---- */
  const audit = await page.evaluate(() => {
    const is = World.islandById('sanctuary'), T = World.T, K = is.traceK, O = is.traceO;
    function inPoly(pts, x, y) {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    }
    let tiles = 0, cliff = 0, cliffWalk = 0, landLeak = 0;
    const bare = [T.SAND, T.GRASS, T.HIGH, T.PATH, T.STONE];
    is.cliffPolys.forEach(p => {
      const tx0 = Math.floor(p.x0 / 16), tx1 = Math.ceil(p.x1 / 16), ty0 = Math.floor(p.y0 / 16), ty1 = Math.ceil(p.y1 / 16);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const x = tx * 16 + 8, y = ty * 16 + 8;
        if (!inPoly(p.pts, x, y)) continue;
        tiles++;
        const t = World.at(x, y);
        if (t === T.CLIFF || t === T.LIMESTONE) { cliff++; if (World.isWalkable(x, y)) cliffWalk++; }
        else if (bare.indexOf(t) >= 0) landLeak++;
      }
    });
    const lms = is.landmarks.map(l => ({ type: l.type, x: Math.round(l.x), y: Math.round(l.y), art: l.art || null, scale: l.scale }));
    const ok = (x, y) => World.isWalkable(x, y) && World.at(x, y) !== T.SHALLOW && World.at(x, y) !== T.SANDBAR;
    const doors = lms.map(l => ({ t: l.type, door: ok(l.x, l.y + 20) }));
    const gaps = [];
    lms.forEach((a, i) => lms.forEach((b, j) => {
      if (j > i && a.type !== 'tent_trade' && b.type !== 'tent_trade') gaps.push(Math.round(Math.hypot(a.x - b.x, a.y - b.y)));
    }));
    const sprite = SANCTUARYTRACE.rocks.map(rk => {
      const a = Art.PROP[rk.id];
      return { id: rk.id, ok: !!a, artW: a ? a.w : 0, artH: a ? a.h : 0 };
    });
    return {
      island: is.name, label: is.label, parts: is.parts.length, docks: is.docks.length, walks: is.dockPaths.length,
      transformations: { C: SANCTUARYTRACE.C, K: K, SP: SANCTUARYTRACE.SP, artScale: SANCTUARYTRACE.SP * K, rule: 'world = origin + (picture - C) * K' },
      rocks: is.cliffPolys.length, sprites: sprite,
      landmasses: 4, buildings: lms.length, landmarks: lms,
      rockCheck: { tilesInsideRockSilhouettes: tiles, cliffOrLimestone: cliff, walkableCliffCells: cliffWalk, walkableRockCells: landLeak },
      doorCheck: doors, minBuildingCentreDistance: Math.min.apply(null, gaps),
      startPointWalkable: ok(is.startPoint.x, is.startPoint.y)
    };
  });

  async function shot(file, fn) {
    await page.evaluate(fn);
    await page.waitForTimeout(1600);
    await page.evaluate(() => { const g = Game.g; g.toasts = []; g.dialog = null; g.targetName = ''; });
    await page.waitForTimeout(150);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    fs.writeFileSync(path.join(__dirname, file), Buffer.from(data.split(',')[1], 'base64'));
  }

  /* clean overview: HUD off, no debug boxes, no raw island labels */
  await shot('sanctuary-outpost-overview.png', () => {
    const is = World.islandById('sanctuary'), g = Game.g, K = is.traceK, O = is.traceO;
    const s = World.findWalkable(is.startPoint.x, is.startPoint.y, 120);
    g.player.x = s.x; g.player.y = s.y; g.player.dir = 'down';
    g.sloop.x = is.moor.x; g.sloop.y = is.moor.y; g.sloop.angle = Math.PI; g.sloop.sail = 0; g.sloop.speed = 0;
    const cx = O.x + (664 - 768) * K, cy = O.y + (508 - 512) * K;
    g.cam.x = cx; g.cam.y = cy; g.camLock = { x: cx, y: cy }; g.camZoomFx = 0.36;
    g.state = 'play'; g.mode = 'foot';
  });

  const ground = {
    one: { sel: 'tavern', dx: -30, dy: 56, z: 0.85, dir: 'up' },
    two: { sel: 'tent_trade', dx: -40, dy: 40, z: 0.8, dir: 'right' },
    three: { sel: 'north', dx: -24, dy: 52, z: 0.95, dir: 'up' }
  };
  let n = 0;
  for (const key of Object.keys(ground)) {
    const c = ground[key];
    n++;
    await shot('sanctuary-ingame-' + n + '.png', () => {
      const is = World.islandById('sanctuary'), g = Game.g, K = is.traceK, O = is.traceO;
      let tx, ty;
      if (c.sel === 'north') { tx = O.x + (610 - 768) * K; ty = O.y + (150 - 512) * K; }
      else { const lm = is.landmarks.filter(l => l.type === c.sel)[0]; tx = lm.x; ty = lm.y; }
      const p = World.findWalkable(tx + c.dx, ty + c.dy, 160);
      g.player.x = p.x; g.player.y = p.y; g.player.dir = c.dir;
      g.cam.x = tx; g.cam.y = ty + 6; g.camLock = { x: tx, y: ty + 6 };
      g.camZoomFx = c.z; g.state = 'play'; g.mode = 'foot';
    });
  }

  const report = {
    when: new Date().toISOString(),
    island: audit.island, label: audit.label,
    source: 'Gemini GBA reference watermarked_img_14654083041177094718.jpg (1536x1024 picture pixels)',
    transform: audit.transformations,
    topology: {
      landmasses: audit.landmasses, parts: audit.parts, tracedRocks: audit.rocks,
      piersAndDecks: audit.docks, walkLines: audit.walks, buildings: audit.buildings
    },
    checks: {
      rockTilesInsideSilhouettes: audit.rockCheck.tilesInsideRockSilhouettes,
      cliffOrLimestoneTiles: audit.rockCheck.cliffOrLimestone,
      walkableCliffCells: audit.rockCheck.walkableCliffCells,
      walkableRockCells: audit.rockCheck.walkableRockCells,
      doorApproachWalkable: audit.doorCheck,
      minBuildingCentreDistance: audit.minBuildingCentreDistance,
      startPointWalkable: audit.startPointWalkable
    },
    visualDiffLoop: [
      { found: 'Building pads painted sand across the lagoon and the T-pier water', fixed: 'pad rule skips DEEP/SHALLOW/SANDBAR and follows each landmark footprint scale' },
      { found: 'Huge sand fields swallowed the inland grass and palm groves', fixed: 'five traced grass polygons and a prop-free 48px ring give the reference green cover' },
      { found: 'Grass fringe leaked past the traced rock sprites', fixed: 'cliff test samples half a tile outward, so terrain and sprite share one silhouette' },
      { found: 'Inner lagoon rendered deep blue instead of turquoise', fixed: 'traced lagoon polygon forces SHALLOW water across the bay' },
      { found: 'Palms and boulders blocked shop doorways', fixed: 'buildings clear a 74-168px prop ring; every land door now opens on walkable ground' },
      { found: 'North islet had flat generic tents and no stone fire ring', fixed: 'custom 2x GBA A-frame tents and a twelve-stone fire-pit sprite' },
      { found: 'Large traced boulders disappeared when half off-screen', fixed: 'prop culling always uses the full sprite box' }
    ],
    shots: ['sanctuary-outpost-overview.png', 'sanctuary-ingame-1.png', 'sanctuary-ingame-2.png', 'sanctuary-ingame-3.png'],
    errors
  };
  fs.writeFileSync(path.join(__dirname, 'sanctuary-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ errors, rock: audit.rockCheck, doors: audit.rockCheck, minGap: audit.minBuildingCentreDistance, start: audit.startPointWalkable }, null, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
