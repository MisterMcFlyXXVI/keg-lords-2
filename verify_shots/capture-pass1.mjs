/* Keg Lords — live in-game capture for the Pass 1 Island & Loot batch.
 *
 *   node verify_shots/capture-pass1.mjs
 *
 * One shot per chart at the 480x320 GBA buffer, 4x device scale (512x384 CSS).
 * Each shot shows the device-resolution chart over the animated sea, the
 * calibrated 16x16 pins and the diorama HUD. Two close-ups pin the camera at
 * exactly one painting pixel per screen pixel (D.zoom = 1 / fitZoom) so the
 * native 1:1 sharpness can be checked by eye.
 */
import { chromium } from 'playwright';
import { PASS1_ISLES } from '../scripts/lib/scenic-catalog.mjs';
import fs from 'node:fs';
import path from 'node:path';

const LIST = PASS1_ISLES.map(e => [e.slug, e.id]);
const CLOSE = ['j6-royal-crest-fortress', 'v19-flames-end'];

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const OUT = path.dirname(new URL(import.meta.url).pathname);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 512, height: 384 }, deviceScaleFactor: 4, serviceWorkers: 'block'
});
const page = await context.newPage();
const bad = [], errors = [];
page.on('response', function (r) { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', function (r) { bad.push('FAILED ' + r.url()); });
page.on('pageerror', function (e) { errors.push(String((e && e.message) || e)); });

await page.goto(TARGET, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.IslandDiorama, null, { timeout: 120000 });
await page.evaluate(() => localStorage.clear());

const report = [];
for (const [slug, id] of LIST) {
  await page.evaluate(function (a) {
    Game.newGame();
    IslandDiorama.enter(a[0], a[1]);
  }, [slug, id]);
  await page.waitForFunction(() => {
    const s = IslandDiorama.state();
    return s.rec && s.rec.state === 'ready' && s.data && s.rec.img;
  }, null, { timeout: 120000 });

  const info = await page.evaluate(() => {
    const s = IslandDiorama.state();
    const im = s.rec.img;
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    function alpha(x, y) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= c.width || y >= c.height) return 0;
      return d[(y * c.width + x) * 4 + 3];
    }
    function solid(x, y) {
      let n = 0, t = 0;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { t++; if (alpha(x + dx, y + dy) >= 180) n++; }
      return +(n / t).toFixed(2);
    }
    const pins = (s.data.hotspots || []).concat(s.data.secrets || []).map(function (p) {
      return {
        kind: p.action ? 'hotspot' : 'secret', id: p.id, x: p.x, y: p.y,
        inMap: p.x >= 0 && p.y >= 0 && p.x < c.width && p.y < c.height,
        ground: solid(p.x, p.y)
      };
    });
    return {
      slug: s.slug, name: s.data.name, img: im.width + 'x' + im.height,
      art: 'maps/' + s.slug + '/' + (s.data.art || 'ground.png'),
      hotspots: s.data.hotspots.length, secrets: s.data.secrets.length,
      camera: { cx: Math.round(s.cx), cy: Math.round(s.cy), zoom: +s.zoom.toFixed(3) },
      pins: pins
    };
  });

  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, slug + '-ingame.png') });
  info.shot = slug + '-ingame.png';
  report.push(info);
  const weak = info.pins.filter(function (p) { return !p.inMap || p.ground < 0.8; });
  console.log('[SHOT] ' + slug + '  ' + info.name + '  ' + info.img +
    '  pins ' + info.hotspots + '  secrets ' + info.secrets +
    '  zoom ' + info.camera.zoom + (weak.length ? '  WEAK ' + JSON.stringify(weak) : ''));
}

/* native 1:1 close-ups: one painting pixel per screen pixel */
for (const slug of CLOSE) {
  const row = PASS1_ISLES.find(e => e.slug === slug) || {};
  await page.evaluate(function (a) {
    Game.newGame();
    IslandDiorama.enter(a[0], a[1]);
  }, [slug, row.id]);
  await page.waitForFunction(() => {
    const s = IslandDiorama.state();
    return s.rec && s.rec.state === 'ready' && s.data && s.rec.img;
  }, null, { timeout: 120000 });
  const cam = await page.evaluate(() => {
    const s = IslandDiorama.state();
    const fit = Math.min((480 - 28) / s.data.w, (320 - 64) / s.data.h);
    const one = 1 / Math.max(0.0001, fit);
    const hs = s.data.hotspots || [];
    const h = hs[1] || hs[0] || { x: s.data.w / 2, y: s.data.h / 2 };
    s.zoom = one; s.cx = h.x; s.cy = h.y; s.focus = null;
    return { zoom: +one.toFixed(3), x: h.x, y: h.y, fit: +fit.toFixed(4) };
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, slug + '-closeup.png') });
  console.log('[CLOSE] ' + slug + '  zoom ' + cam.zoom + '  at ' + cam.x + ',' + cam.y + '  fit ' + cam.fit);
}

await browser.close();

const failed = report.filter(function (r) { return r.img === '0x0'; });
const weakPins = [];
report.forEach(function (r) {
  r.pins.forEach(function (p) { if (!p.inMap || p.ground < 0.8) weakPins.push(r.slug + '/' + p.id + ' at ' + p.x + ',' + p.y + ' ground ' + p.ground); });
});
const out = {
  when: new Date().toISOString(), url: TARGET, viewport: '512x384 @4x (480x320 GBA buffer)',
  shots: report.length, failedImages: failed.length, weakPins, httpErrors: bad, pageErrors: errors,
  islands: report
};
fs.writeFileSync(path.join(OUT, 'pass1-ingame-report.json'), JSON.stringify(out, null, 2) + '\n');
console.log('[DONE] ' + report.length + ' shots  failed ' + failed.length +
  '  weak pins ' + weakPins.length + '  http errors ' + bad.length + '  page errors ' + errors.length);
if (bad.length) console.log(JSON.stringify(bad, null, 1));
process.exitCode = (failed.length || weakPins.length || bad.length) ? 1 : 0;
