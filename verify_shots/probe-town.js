/* Keg Lords — probe one outpost's town geometry: every building box and the loft berth.
   LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/probe-town.js dagger */
const PW = process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core';
const { chromium } = require(PW);
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';
const ID = process.argv[2] || 'dagger';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.World && World.landmarks && World.landmarks.length > 0, null, { timeout: 45000 });
  const out = await page.evaluate((id) => {
    const FOOT = World.TOWN_FOOT;
    const is = World.islands.filter(i => i.id === id)[0];
    const lms = World.landmarks.filter(l => l.island === id && FOOT[l.type]);
    return {
      id, harbour: is.harbour, centre: is.parts[0], bounds: is.bounds,
      rows: lms.map(l => {
        const f = FOOT[l.type], w = Math.round(f * 0.9), h = Math.round(f * 0.52), hh = Math.round(f * 0.26);
        return { t: l.type, x: l.x, y: l.y, bx: l.x, by: l.y - hh, w, h };
      }).sort((a, b) => a.by - b.by)
    };
  }, ID);
  console.log('island', out.id, 'centre', JSON.stringify(out.centre), 'harbour', JSON.stringify(out.harbour));
  out.rows.forEach(r => console.log(
    r.t.padEnd(14), 'x ' + String(r.x).padStart(5), 'y ' + String(r.y).padStart(5),
    'box x0 ' + (r.bx - Math.round(r.w / 2)).toString().padStart(5),
    'x1 ' + (r.bx + Math.round(r.w / 2)).toString().padStart(5),
    'y0 ' + (r.by - Math.round(r.h / 2)).toString().padStart(5),
    'y1 ' + (r.by + Math.round(r.h / 2)).toString().padStart(5)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
