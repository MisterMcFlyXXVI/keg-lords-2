/* K-11 diorama proof at the phone viewport: overview, tavern sheet and secret. */
const { chromium } = require('playwright');
const path = require('path');

const URL = process.env.KL_URL || 'http://127.0.0.1:3003/';
const OUT = __dirname;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', e => console.log('PAGE ERR', String(e)));
  await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.Game && window.IslandDiorama, null, { timeout: 120000 });
  await page.evaluate(() => {
    localStorage.clear();
    Game.newGame();
    IslandDiorama.enter('k11-sea-dog-tavern', 'seadog');
  });
  await page.waitForFunction(() => {
    const s = IslandDiorama.state();
    return s.rec && s.rec.state === 'ready' && s.data;
  }, null, { timeout: 120000 });
  await page.evaluate(() => {
    const s = IslandDiorama.state();
    s.cx = s.data.w / 2; s.cy = s.data.h / 2; s.zoom = 1; s.focus = null;
  });
  await page.waitForTimeout(500);
  await page.locator('#screen').screenshot({ path: path.join(OUT, 'k11-diorama-overview.png') });

  const tavern = await page.evaluate(() => {
    const list = IslandDiorama.state().data.hotspots;
    const h = list.filter(q => q.action === 'tavern')[0] || list[0];
    return h.id;
  });
  await page.evaluate((id) => IslandDiorama.focusHotspot(id), tavern);
  await page.waitForTimeout(500);
  await page.locator('#screen').screenshot({ path: path.join(OUT, 'k11-diorama-sheet.png') });

  const secret = await page.evaluate(() => IslandDiorama.state().data.secrets[0].id);
  await page.evaluate((id) => IslandDiorama.revealSecret(id), secret);
  await page.waitForTimeout(900);
  await page.locator('#screen').screenshot({ path: path.join(OUT, 'k11-diorama-secret.png') });

  console.log('K11', JSON.stringify(await page.evaluate(() => ({
    slug: IslandDiorama.slug(),
    hotspots: IslandDiorama.state().data.hotspots.length,
    secrets: IslandDiorama.state().data.secrets.length,
    journal: IslandDiorama.bookCount(IslandDiorama.slug()),
    cache: IslandDiorama.cacheInfo()
  }))));
  await browser.close();
})();
