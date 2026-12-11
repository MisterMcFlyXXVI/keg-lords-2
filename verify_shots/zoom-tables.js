/* Tight zoom on each Emissary Table, for pixel review. Same setup as live-emissary.js. */
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core');
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';
const OUT = __dirname;
(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.goto(process.env.KL_URL || 'http://127.0.0.1:3000/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const s = () => { if (++i >= n) return r(); requestAnimationFrame(s); }; requestAnimationFrame(s); }), n);
  async function zoom(name, expr, settle) {
    await page.evaluate(([expr, settle]) => {
      if (window.Crew && Crew.S) { Crew.S.kit = Crew.S.kit || {}; Crew.S.kit.r2 = 1; Crew.S.kit.s_envoy = 1; }
      EmissaryTable.refresh();
      const g = Game.g; g.state = 'play'; g.mode = 'foot';
      const t = EmissaryTable.spots().filter(new Function('s', 'return ' + expr))[0];
      if (!t) return;
      if (settle) { const e = Emissary.state(); e.faction = settle; e.grade = 3; e.meter = 0.5; }
      const p = World.findWalkable(t.x - 12, t.y + 30, 80);
      g.player.x = p.x; g.player.y = p.y; g.player.dir = 'up';
      g.camLock = { x: t.x, y: t.y - 10 }; g.cam.x = g.camLock.x; g.cam.y = g.camLock.y;
    }, [expr, settle || null]);
    await frames(14);
    const data = await page.evaluate(() => {
      const c = document.getElementById('screen');
      const off = document.createElement('canvas'); off.width = 108 * 6; off.height = 76 * 6;
      const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(c, 240 - 54, 168 - 46, 108, 76, 0, 0, off.width, off.height);
      return off.toDataURL('image/png');
    });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data.split(',')[1], 'base64'));
    console.log('wrote', name);
  }
  await zoom('220-zoom-treasure.png', "s.faction === 'hoarders'", 'hoarders');
  await zoom('221-zoom-skull.png', "s.faction === 'souls'");
  await zoom('222-zoom-trade.png', "s.faction === 'merchant'");
  await zoom('223-zoom-angler.png', "s.faction === 'anglers'", 'anglers');
  await zoom('224-zoom-reaper.png', "s.kind === 'reaper'", 'reaper');
  await zoom('225-zoom-master.png', "s.kind === 'master'", null);
  await browser.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
