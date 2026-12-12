/* Keg Lords — probe: the Emporium loft offset against its outfitter and the grog barrel offset
   against its tavern, plus the tightest wall gap of each. Run from the repo root:
   LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/probe-gaps.js */
const PW = process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core';
const { chromium } = require(PW);
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.World && World.landmarks && World.landmarks.length > 0, null, { timeout: 45000 });
  const out = await page.evaluate(() => {
    const FOOT = World.TOWN_FOOT;
    const box = l => { const f = FOOT[l.type] || 22; return { x: l.x, y: l.y - f * 0.26, w: Math.round(f * 0.9), h: Math.round(f * 0.52) }; };
    const gap = (a, b) => { const A = box(a), B = box(b); return Math.round(Math.max(Math.abs(A.x - B.x) - (A.w + B.w) / 2, Math.abs(A.y - B.y) - (A.h + B.h) / 2)); };
    return World.islands.filter(i => i.kind === 'outpost').map(is => {
      const lms = World.landmarks.filter(l => l.island === is.id);
      const e = lms.filter(l => l.type === 'emporium')[0], o = lms.filter(l => l.type === 'outfitter')[0];
      const b = lms.filter(l => l.type === 'grogbarrel')[0], t = lms.filter(l => l.type === 'tavern' || l.type === 'unicorn')[0];
      const tight = [];
      lms.filter(l => FOOT[l.type]).forEach((a, i, arr) => arr.forEach((c, j) => {
        if (j <= i) return;
        if ((a.type === 'emporium' && c.type === 'outfitter') || (a.type === 'outfitter' && c.type === 'emporium')) return;
        tight.push({ a: a.type, b: c.type, d: gap(a, c) });
      }));
      tight.sort((p, q) => p.d - q.d);
      return {
        id: is.id,
        loft: e && o ? { dx: e.x - o.x, dy: e.y - o.y, near: tight[0] } : null,
        grog: b && t ? { dx: b.x - t.x, dy: b.y - t.y, gap: gap(b, t), walk: World.isWalkable(b.x, b.y) } : null,
        tight: tight.slice(0, 4)
      };
    });
  });
  out.forEach(o => console.log(JSON.stringify(o)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
