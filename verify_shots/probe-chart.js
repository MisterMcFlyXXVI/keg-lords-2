/* Keg Lords — chart label probe: boxes, overlaps, missing ports.
   LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/probe-chart.js */
const fs = require('fs');
const PW = process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core';
const { chromium } = require(PW);
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';

(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('http://127.0.0.1:3000/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.World && World.landmarks && World.landmarks.length > 0, null, { timeout: 45000 });
  await p.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; });
  await p.evaluate(() => new Promise(r => { let i = 0; const s = () => (++i >= 8 ? r() : requestAnimationFrame(s)); requestAnimationFrame(s); }));
  const out = await p.evaluate(() => {
    const L = window.__chartLabels || [];
    const hit = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], c = L[j];
      if (a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y) hit.push(a.name + ' x ' + c.name);
    }
    return { labels: L, missing: window.__chartMissing, hit };
  });
  out.labels.forEach(l => console.log(String(l.id).padEnd(10), (l.name || '').padEnd(16), 'x' + l.x, 'y' + l.y, 'w' + l.w, 'h' + l.h, l.forced ? 'FORCED' : ''));
  console.log('missing', JSON.stringify(out.missing));
  console.log('overlaps', out.hit.length, out.hit.join(' | '));
  fs.writeFileSync(__dirname + '/310z-chart.png', Buffer.from((await p.evaluate(() => {
    const c = document.getElementById('screen'), off = document.createElement('canvas');
    off.width = 440 * 2; off.height = 280 * 2;
    const x = off.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(c, 20, 20, 440, 280, 0, 0, off.width, off.height);
    return off.toDataURL('image/png');
  })).split(',')[1], 'base64'));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
