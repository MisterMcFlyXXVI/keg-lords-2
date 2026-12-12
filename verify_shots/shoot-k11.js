const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 960, height: 640 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.World && window.Game && World.islands.length > 0, null, { timeout: 120000 });
  await page.evaluate(() => {
    Game.newGame();
    const g = Game.g;
    g.state = 'play'; g.mode = 'foot'; g.sloop.sail = 0; g.toasts = []; g.weather = []; g.atmoW = [0, 0, 0, 0, 0];
    g.dialog = null; g.currentIsland = 'seadog'; g.targetName = 'THE GLORIOUS SEA DOG TAVERN (K-11)';
    if (window.Crew) {
      Crew.S.hoard = 30000; Crew.S.hoardTier = 3;
      Crew.S.kit = { r2: 1, r3: 1, r4: 1, s_ship: 1, s_tailor: 1, s_galley: 1, s_envoy: 1, d_pets: 1, d_gold: 1, d_bones: 1, d_jaw: 1, d_kraken: 1 };
    }
    try {
      const E = Extras.S();
      E.restore = { stage: 4, shops: { ship: 1, tailor: 1, galley: 1, envoy: 1 }, decor: { pets: 1, gold: 1, bones: 1, jaw: 1, kraken: 1 } };
      E.unseen = 0; E.recap = []; Extras.save(); Extras.close('play');
    } catch (e) { }
    const is = World.islandById('seadog');
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    is.parts.forEach(p => { x0 = Math.min(x0, p.x - p.rx); x1 = Math.max(x1, p.x + p.rx); y0 = Math.min(y0, p.y - p.ry); y1 = Math.max(y1, p.y + p.ry); });
    is.docks.forEach(d => { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x + d.w); });
    const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
    g.player.x = tx; g.player.y = ty; g.cam.x = tx; g.cam.y = ty; g.camLock = { x: tx, y: ty };
    g.camZoomFx = Math.min(0.04, 450 / (x1 - x0 + 300), 300 / (y1 - y0 + 400));
    window.__k11Bounds = { x0: x0, x1: x1, y0: y0, y1: y1, zoom: g.camZoomFx };
    window.__shotHud = { draw: UI.drawHUD, spots: Extras.hudSpots };
    UI.drawHUD = function () { };
    Extras.hudSpots = function () { return []; };
    if (window.Life && Life.forceNight) Life.forceNight(false);
  });
  await page.waitForTimeout(1800);
  await page.evaluate(() => { Game.g.toasts = []; Game.g.dialog = null; });
  await page.waitForTimeout(200);
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  fs.writeFileSync(path.join(__dirname, 'k11-sea-dog-tavern-overview.png'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(await page.evaluate(() => ({
    name: World.islandById('seadog').name,
    parts: World.islandById('seadog').parts.length,
    docks: World.islandById('seadog').docks.length,
    stage: window.Restoration && Restoration.stage(),
    zoom: Game.g.camZoomFx,
    bounds: window.__k11Bounds
  })));
  await browser.close();
})();
