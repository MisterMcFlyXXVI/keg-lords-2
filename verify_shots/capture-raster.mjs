/* Keg Lords — raster open-sea verification.
 *
 *   node verify_shots/capture-raster.mjs
 *
 * Proves the open-sea world renderer draws every island from its committed
 * maps/<slug>/ground.png at 1:1 (no procedural tilemap after the Golden Sands
 * intro) and captures sailing shots at D-10, F-7, R-8, V-17 and C-21.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const OUT = path.dirname(new URL(import.meta.url).pathname);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 960, height: 640 }, deviceScaleFactor: 1, serviceWorkers: 'block'
});
const page = await context.newPage();
const errors = [], bad = [];
page.on('pageerror', e => errors.push(String((e && e.message) || e)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', r => bad.push('FAILED ' + r.url()));

await page.goto(TARGET, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.World && window.IslandDiorama, null, { timeout: 120000 });
await page.evaluate(() => localStorage.clear());

const checks = [];
function ck(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail });
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
}
async function shot(name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file });
  console.log('shot ' + name + '  ' + fs.statSync(file).size + 'B');
}
async function waitArt(id) {
  await page.waitForFunction(function (id) {
    var is = World.islandById(id);
    return !!(is && is.img && is.img.complete && is.img.naturalWidth);
  }, id, { timeout: 30000 });
}

/* 1. golden path: intro beach wake-up on D-10, then cast off into the open sea */
await page.evaluate(() => {
  Game.newGame();
  IslandDiorama.beginIntro();
});
await page.waitForFunction(() => {
  const s = IslandDiorama.state();
  return s.active && s.rec && s.rec.state === 'ready' && s.data;
}, null, { timeout: 60000 });
const introInfo = await page.evaluate(() => {
  const s = IslandDiorama.state();
  return { slug: s.slug, active: s.active, art: s.data && s.data.art, w: s.rec.img && s.rec.img.naturalWidth };
});
ck('D-10 intro uses committed raster', introInfo.slug === 'd10-golden-sands-outpost' && introInfo.w === 2496, introInfo);
await shot('raster-d10-intro-beach.png');

/* skipping via leave() runs finishIntro() exactly like casting off */
await page.evaluate(() => IslandDiorama.leave());
await waitArt('merrick');
await page.waitForTimeout(400);
const castoff = await page.evaluate(() => {
  const g = Game.g, m = World.islandById('merrick');
  return {
    mode: g.mode, state: g.state, island: g.targetName,
    prompt: g.prompt || null,
    sloop: { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y) },
    moor: { x: m.sx, y: m.sy },
    atMoor: Math.hypot(g.sloop.x - m.sx, g.sloop.y - m.sy) < 30,
    img: m.img && m.img.naturalWidth, artUrl: m.artUrl
  };
});
ck('cast off stays on D-10 raster at SW pier mooring', castoff.mode === 'sail' && castoff.state === 'play' && castoff.atMoor && castoff.img === 2496, castoff);
ck('D-10 survey trigger at painted SW pier', /SURVEY ISLAND \(DROP ANCHOR\)/.test(castoff.prompt || ''), castoff.prompt);
ck('D-10 target label', /GOLDEN SANDS OUTPOST/.test(castoff.island || ''), castoff.island);
await shot('raster-d10-castoff.png');

/* 2. sailing away from Golden Sands: open water off the SW harbor, island on screen */
await page.evaluate(() => {
  const g = Game.g, m = World.islandById('merrick');
  g.state = 'play'; g.mode = 'sail';
  g.sloop.x = m.x0 + 260; g.sloop.y = m.y0 + 1505;
  g.sloop.angle = Math.PI / 2; g.sloop.sail = 2; g.sloop.speed = 46;   /* south, away from the SW harbor */
  g.camLock = { x: m.x0 + 370, y: m.y0 + 1460 };
  g.cam.x = g.camLock.x; g.cam.y = g.camLock.y;
});
await page.waitForTimeout(700);
const away = await page.evaluate(() => {
  const g = Game.g, m = World.islandById('merrick');
  return {
    label: g.targetName, prompt: g.prompt || null,
    sloop: { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y) },
    artLoaded: !!(m.img && m.img.complete && m.img.naturalWidth === 2496),
    mode: g.mode
  };
});
ck('sailing away label NEAR GOLDEN SANDS OUTPOST', /^NEAR GOLDEN SANDS OUTPOST/.test(away.label || ''), away.label);
ck('sailing away still renders D-10 raster', away.artLoaded && away.mode === 'sail', away);
const calm = await page.evaluate(() => {
  const x = Extras.S();
  return { calm: !!(window.Arc && Arc.introCalm && Arc.introCalm()), cloud: x.we || null, nextMin: Math.round(((x.weNext || 0) - Date.now()) / 60000) };
});
ck('no horizon cloud during the calm Golden Sands -> K-11 intro sail', calm.calm && calm.cloud === null && calm.nextMin > 30, calm);
await shot('raster-d10-sailing-away.png');

/* 3. sail past the other regions: F-7, R-8, V-17, C-21 */
const ISLES = [
  ['sanctuary', 'raster-f7-sanctuary-outpost.png', 2496, 1664],
  ['galleon', 'raster-r8-galleons-grave-outpost.png', 2496, 1664],
  ['morrow', 'raster-v17-morrows-peak-outpost.png', 2688, 1512],
  ['rimehold', 'raster-c21-rimehold-outpost.png', 2688, 1512]
];
for (const [id, file, w, h] of ISLES) {
  await page.evaluate(function (id) {
    const g = Game.g, is = World.islandById(id);
    g.state = 'play'; g.mode = 'sail';
    g.sloop.x = is.sx; g.sloop.y = is.sy; g.sloop.sail = 0; g.sloop.speed = 0;
    const toC = Math.atan2(is.cy - is.sy, is.cx - is.sx);
    g.sloop.angle = World.openHeading ? World.openHeading(is.sx, is.sy, toC) : toC;
    g.camLock = { x: is.sx + (is.cx - is.sx) * 0.42, y: is.sy + (is.cy - is.sy) * 0.42 };
    g.cam.x = g.camLock.x; g.cam.y = g.camLock.y;
  }, id);
  await waitArt(id);
  await page.waitForTimeout(450);
  const st = await page.evaluate(function (id) {
    const g = Game.g, is = World.islandById(id);
    return {
      id: is.id, slug: is.slug, label: is.label, name: is.name,
      target: g.targetName, prompt: g.prompt || null,
      img: is.img && is.img.naturalWidth + 'x' + is.img.naturalHeight,
      url: is.artUrl, moorClear: !World.blocked(is.sx, is.sy, true),
      nearLand: !!World.nearestLand(is.sx, is.sy, 150)
    };
  }, id);
  const artOnDisk = fs.existsSync(path.join(process.cwd(), st.url || ''));
  ck(isleCheck(id), st.img === w + 'x' + h && artOnDisk && st.moorClear && st.nearLand && (st.target || '').length > 0, st);
  await shot(file);
}

function isleCheck(id) { return id + ' raster loaded, mooring aligned, target label'; }

/* 4. reaching The Glorious Sea Dog (K-11) ends the calm intro sail */
await page.evaluate(function () {
  const g = Game.g, is = World.islandById('seadog');
  g.state = 'play'; g.mode = 'sail'; g.camLock = null; g.dialog = null;
  g.sloop.x = is.sx; g.sloop.y = is.sy; g.sloop.sail = 0; g.sloop.speed = 0;
});
await page.waitForTimeout(500);
const calmEnd = await page.evaluate(function () {
  const a = JSON.parse(localStorage.getItem('kl_arc_v1') || '{}');
  return { calm: !!(window.Arc && Arc.introCalm && Arc.introCalm()), seadog: !!a.seadog, maiden: !!a.maiden };
});
ck('intro calm sail ends on reaching K-11', !calmEnd.calm && calmEnd.seadog && calmEnd.maiden, calmEnd);

ck('no page errors', errors.length === 0, errors.slice(0, 8));
ck('no failed requests', bad.length === 0, bad.slice(0, 8));
const report = { when: new Date().toISOString(), checks, errors, bad };
fs.writeFileSync(path.join(OUT, 'raster-report.json'), JSON.stringify(report, null, 2));
const fails = checks.filter(c => !c.ok);
console.log('RASTER CHECK ' + (checks.length - fails.length) + '/' + checks.length + ' passed');
await browser.close();
process.exit(fails.length || errors.length || bad.length ? 1 : 0);
