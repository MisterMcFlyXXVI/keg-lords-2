const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.World && World.islands.length > 0 && window.Expedition, null, { timeout: 120000 });

  const reports = await page.evaluate(() => {
    const out = { steps: [], tiers: [], culling: null, timings: {} };
    Game.newGame();
    const g = Game.g;
    out.steps.push({ name: 'newgame', state: g.state, mode: g.mode, player: { x: Math.round(g.player.x), y: Math.round(g.player.y) }, sloop: { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y) } });
    const dist = Math.hypot(g.player.x - g.sloop.x, g.player.y - g.sloop.y);
    out.playerToSloop = Math.round(dist);
    /* a neighbouring course, then a cross-sea course for the ETA table */
    const from = World.islandAt(g.sloop.x, g.sloop.y) || World.islandById('merrick');
    out.from = from.id;
    out.eta = {
      sanctuary: Math.round(Crew.durationFor(from, World.islandById('sanctuary')) / 60000),
      thieves: Math.round(Crew.durationFor(from, World.islandById('thieves')) / 60000),
      ashen: Math.round(Crew.durationFor(from, World.islandById('ashenreaches')) / 60000)
    };
    Expedition.startCourse('sanctuary');
    const v = Crew.voyage();
    out.steps.push({ name: 'course', to: v.toName, minutes: Math.round((v.arrivalAt - v.startedAt) / 60000), path: v.worldPath.length, routeLen: Math.round(v.routeLen), status: v.status });
    Expedition.tick(0);
    out.sloopAfterTick = { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y) };
    /* offline jump: 40% of the ETA passed */
    v.startedAt = Date.now() - v.durationMs * 0.4; v.arrivalAt = v.startedAt + v.durationMs;
    Expedition.tick(0);
    out.offline = { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), eta: Expedition.fmt(Expedition.remaining(v)) };
    /* culling and a short frame sample while underway */
    const z = 1, x0 = g.cam.x - 240, y0 = g.cam.y - 160;
    out.culling = { visible: World.islandsInView(x0, y0, x0 + 480, y0 + 320).length, total: World.islands.filter(i => !i.decor).length };
    /* tier sizes and walkable tiles */
    ['rapier', 'sanctuary', 'thieves', 'seadog'].forEach(id => {
      const is = World.islandById(id); if (!is) return;
      const b = is.bounds, w = (b.x1 - b.x0 + 1) * 16, h = (b.y1 - b.y0 + 1) * 16;
      let walk = 0, solid = 0, samples = 0;
      for (let ty = b.y0; ty <= b.y1; ty += 3) for (let tx = b.x0; tx <= b.x1; tx += 3) {
        samples++;
        if (World.isWalkable(tx * 16 + 8, ty * 16 + 8)) walk++;
        if (World.blocked(tx * 16 + 8, ty * 16 + 8)) solid++;
      }
      out.tiers.push({ id: id, name: is.name, tier: is.tier, tierName: is.tierName, label: is.label, w: w, h: h, walkPct: Math.round(walk / samples * 100), blockedPct: Math.round(solid / samples * 100), docks: (is.docks || []).length, treasure: (is.treasure || []).length });
    });
    /* force arrival for the log */
    v.startedAt = Date.now() - v.durationMs - 2000; v.arrivalAt = v.startedAt + v.durationMs;
    Crew.tickVoyage(); Expedition.tick(0);
    const v2 = Crew.voyage();
    out.arrived = { status: v2.status, logged: !!v2.arrivedLogged, state: g.state, sloop: { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), sail: g.sloop.sail }, log: v2.arrivalLog || null };
    /* simulated wall-clock offsets: half of a 20-minute neighbour hop and half of a 95-minute cross-sea leg */
    function sim(id, mins, frac) {
      Crew.S.voyage = null; Crew.save();
      Expedition.startCourse(id);
      var sv = Crew.voyage(), now = Date.now();
      sv.durationMs = mins * 60000;
      sv.startedAt = now - sv.durationMs * frac;
      sv.arrivalAt = sv.startedAt + sv.durationMs;
      sv.status = 'sailing'; sv.arrivedLogged = false;
      Expedition.tick(0);
      return { to: sv.toName, minutes: mins, elapsed: Math.round(sv.durationMs * frac / 60000), x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), eta: Expedition.fmt(Expedition.remaining(sv)), status: sv.status };
    }
    out.sim = { neighbor20: sim('sanctuary', 20, 0.5), cross95: sim('thieves', 95, 0.5) };
    Crew.S.voyage = v2; Crew.save(); Expedition.begin(v2); Expedition.tick(0);
    return out;
  });

  async function shot(name) {
    await page.waitForTimeout(180);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(data.split(',')[1], 'base64'));
    return name;
  }

  const shots = [];
  /* Voyage Log (arrival state) */
  await page.evaluate(() => { Game.g.state = 'voyagelog'; });
  shots.push(await shot('exp-01-voyage-log.png'));
  /* Ship's chart with the plotted course */
  await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; });
  shots.push(await shot('exp-02-sea-chart.png'));
  /* Cinematic view: use the real state and the shipped renderer */
  await page.evaluate(() => {
    const v = Crew.voyage();
    v.status = 'sailing'; v.arrivedLogged = false; v.startedAt = Date.now() - v.durationMs * 0.5; v.arrivalAt = v.startedAt + v.durationMs;
    Expedition.tick(0);
    Game.g.state = 'cinematic';
  });
  shots.push(await shot('exp-03-cinematic.png'));
  /* world sailing view (leave cinematic) */
  await page.evaluate(() => {
    if (Expedition.eventPrompt()) Expedition.passEvent();
    try {
      var E = Extras.S(); E.unseen = 0; E.recap = [];
      var v = Crew.voyage();
      if (v) E.ev[v.id] = { done: { 0: 1, 1: 1, 2: 1 }, at: Date.now() };
      Extras.save(); Extras.close('play');
    } catch (e) { }
    if (v) { v.eventDone = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 }; Crew.save(); }
    Game.g.state = 'play'; Game.g.camZoomFx = 0.65;
    Game.g.cam.x = Game.g.sloop.x; Game.g.cam.y = Game.g.sloop.y;
    Game.g.camLock = { x: Game.g.sloop.x, y: Game.g.sloop.y };
  });
  await page.waitForTimeout(450);
  shots.push(await shot('exp-04-sail-world.png'));
  /* tier views: stop the voyage, close the log/recap, lock the camera on the landmark */
  await page.evaluate(() => {
    Crew.S.voyage = null; Crew.save();
    try { Extras.close('play'); } catch (e) { }
    Extras.S().unseen = 0; Extras.save();
    Game.g.state = 'play'; Game.g.toasts = []; Game.g.camZoomFx = 0.55;
  });
  for (const [id, file, zoom] of [['rapier', 'exp-05-tier1-rapier.png', 0.12], ['sanctuary', 'exp-06-tier2-sanctuary.png', 0.045], ['thieves', 'exp-07-tier3-thieves-haven.png', 0.022], ['seadog', 'exp-08-k11-hideout.png', 0.3]]) {
    await page.evaluate(({ id, zoom }) => {
      const is = World.islandById(id); const g = Game.g;
      let tx = is.parts[0].x, ty = is.parts[0].y;
      if (id === 'sanctuary' || id === 'seadog') {
        const a = (is.landmarks || []).filter(l => l.type === 'tavern' || l.type === 'unicorn')[0];
        if (a) { tx = a.x; ty = a.y; }
      }
      g.state = 'play'; g.mode = 'foot'; g.sloop.sail = 0; g.toasts = []; g.atmoW = [0, 0, 0, 0, 0]; g.weather = [];
      g.player.x = tx; g.player.y = ty;
      g.cam.x = tx; g.cam.y = ty; g.camLock = { x: tx, y: ty }; g.camZoomFx = zoom;
    }, { id, zoom });
    await page.waitForTimeout(500);
    shots.push(await shot(file));
  }
  /* frame timing sample: 90 frames in play */
  const fps = await page.evaluate(() => new Promise(res => {
    Game.g.state = 'play'; Game.g.camZoomFx = null;
    let n = 0, start = performance.now();
    function f() { n++; if (n < 90) requestAnimationFrame(f); else res({ ms: Math.round(performance.now() - start), fps: Math.round(n / ((performance.now() - start) / 1000)) }); }
    requestAnimationFrame(f);
  }));

  const report = { ...reports, shots, fps, errors };
  fs.writeFileSync(path.join(__dirname, 'expedition-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})().catch(e => { console.error('PROBE_FAIL', e); process.exit(1); });
