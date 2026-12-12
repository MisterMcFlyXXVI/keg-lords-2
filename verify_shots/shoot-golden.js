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
    if (window.Crew) { Crew.S.voyage = null; Crew.save(); }
    try { var E = Extras.S(); E.unseen = 0; E.recap = []; Extras.save(); Extras.close('play'); } catch (e) { }
    const g = Game.g;
    g.state = 'play'; g.mode = 'foot'; g.sloop.sail = 0; g.toasts = []; g.weather = []; g.atmoW = [0, 0, 0, 0, 0];
    g.dialog = null; g.currentIsland = 'merrick'; g.targetName = 'GOLDEN SANDS OUTPOST';
    window.__iso = World.islandById('merrick');
  });
  async function shot(file, fn) {
    await page.evaluate(fn);
    await page.waitForTimeout(1600);
    await page.evaluate(() => { Game.g.toasts = []; Game.g.dialog = null; });
    await page.waitForTimeout(150);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    fs.writeFileSync(path.join(__dirname, file), Buffer.from(data.split(',')[1], 'base64'));
  }
  await shot('island-01-golden-sands-overview.png', () => {
    const is = __iso, g = Game.g, c = is.parts[0];
    const tx = c.x, ty = (is.wb.y0 + is.wb.y1) / 2;
    g.player.x = tx; g.player.y = ty; g.cam.x = tx; g.cam.y = ty;
    g.camLock = { x: tx, y: ty }; g.camZoomFx = 0.036; g.state = 'play'; g.mode = 'foot';
  });
  await shot('island-01-golden-sands-harbor.png', () => {
    const is = __iso, g = Game.g, c = is.parts[0], d = is.docks[0];
    const tv = is.landmarks.filter(l => l.type === 'tavern')[0];
    const tx = c.x, ty = (tv.y + d.y) / 2;
    g.player.x = d.x + d.w / 2; g.player.y = d.y - 40; g.cam.x = tx; g.cam.y = ty;
    g.camLock = { x: tx, y: ty }; g.camZoomFx = 0.10; g.state = 'play'; g.mode = 'foot';
  });
  await shot('island-01-golden-sands-bridges.png', () => {
    const is = __iso, g = Game.g, c = is.parts[0], gx = c.rx;
    const tx = c.x + gx * 0.18, ty = c.y + gx * 0.83;
    g.player.x = tx; g.player.y = ty; g.cam.x = tx; g.cam.y = ty;
    g.camLock = { x: tx, y: ty }; g.camZoomFx = 0.10; g.state = 'play'; g.mode = 'foot';
  });
  await shot('island-01-golden-sands-night.png', () => {
    const is = __iso, g = Game.g, c = is.parts[0], gx = c.rx;
    const tx = is.docks[0].x + is.docks[0].w / 2, ty = is.docks[0].y - 800;
    g.player.x = tx; g.player.y = ty; g.cam.x = tx; g.cam.y = ty;
    g.camLock = { x: tx, y: ty }; g.camZoomFx = 0.16; g.state = 'play'; g.mode = 'foot';
    if (window.Life && Life.forceNight) Life.forceNight(true);
  });
  console.log(await page.evaluate(() => ({ night: window.Life && Life.night(), state: Game.g.state, fx: Game.g.camZoomFx, tavern: World.islandById('merrick').landmarks.filter(l => l.type === 'tavern')[0] })));
  await browser.close();
})();
