/* Keg Lords — seamless opening verification at phone size (390x844).
 *
 * Drives the real UI from title -> Pirate Select -> Golden Sands wake-up (fade from
 * black) -> bottle -> Larinna pan -> compact parchment offer -> BUY SLOOP ->
 * live mode='sail' modular 3-layer cast-off -> open water, then checks the
 * post-intro HUD/objective lock and the ?debug=1 toggle gate.
 *
 *   node verify_shots/verify-intro-seamless.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const OUT = path.dirname(new URL(import.meta.url).pathname);
const SHOT = 'intro-seamless-castoff.png';
const browser = await chromium.launch({ headless: true });
const report = { when: new Date().toISOString(), url: TARGET, viewport: '390x844', checks: [], errors: [], http: [] };
const checks = report.checks;
function ck(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail: detail === undefined ? null : detail });
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
}

const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
  hasTouch: true, isMobile: true, serviceWorkers: 'block'
});
await context.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
const page = await context.newPage();
page.on('pageerror', e => report.errors.push('PAGEERROR ' + String((e && e.message) || e)));
page.on('console', m => { if (m.type() === 'error') report.errors.push('CONSOLE ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) report.http.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', r => report.http.push('FAILED ' + r.url()));

try {
  await page.goto(TARGET + '?nc=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.Game && window.World && window.IslandDiorama && window.Intro && window.Art && Art.sloop.layers && Art.sloop.layers.length === 16, null, { timeout: 120000 });
  const box = await page.evaluate(() => {
    const r = document.getElementById('screen').getBoundingClientRect();
    return { left: r.left, top: r.top, w: r.width, h: r.height };
  });
  const css = (x, y) => [box.left + (x / 480) * box.w, box.top + (y / 320) * box.h];
  async function tap(x, y) {
    const q = css(x, y);
    await page.touchscreen.tap(q[0], q[1]);
  }
  const wait = ms => page.waitForTimeout(ms);
  const evalText = async (ms) => {
    await page.evaluate(() => { window.__textSpy = { on: true, out: [] }; });
    await wait(ms || 140);
    return page.evaluate(() => { window.__textSpy.on = false; return [...new Set(window.__textSpy.out)]; });
  };

  await wait(350);
  const boot = await page.evaluate(() => ({
    state: Game.g.state,
    debug: !!(window.Extras && Extras.debugQuery && Extras.debugQuery()),
    layers: Art.sloop.layers.length,
    layerShape: Art.sloop.layers.every(a => a.length === 3 && a.every(f => f.hull && f.equipment && f.sails)),
    layerDims: Art.sloop.layers.every(a => a.every(f => f.hull.width > 0 && f.equipment.width > 0 && f.sails.width > 0)),
    hasDrawLayers: typeof Art.drawSloopLayers === 'function',
    hasCastoffCanvas: document.documentElement.innerHTML.indexOf('drawIntroCastoff') >= 0
  }));
  ck('boot: title state, normal debug flag off, 3-layer modular sloop baked',
    boot.state === 'title' && boot.debug === false && boot.layers === 16 && boot.layerShape && boot.layerDims && boot.hasDrawLayers,
    boot);
  await page.evaluate(() => {
    window.__textSpy = { on: false, out: [] };
    window.__textOrig = Art.text;
    Art.text = function (ctx, s, o) {
      if (window.__textSpy && window.__textSpy.on) window.__textSpy.out.push(String(s));
      return window.__textOrig.apply(this, arguments);
    };
  });

  /* 1. title -> Pirate Select -> confirm captain; start fade sampling before the tap */
  await tap(240, 252);                         /* NEW VOYAGE */
  await page.waitForFunction(() => Game.g.state === 'pirates', null, { timeout: 5000 });
  await wait(220);
  const fadePromise = page.evaluate(() => new Promise(resolve => {
    const samples = [];
    const t0 = performance.now();
    const iv = setInterval(() => {
      const s = Intro.state();
      const d = IslandDiorama.state();
      const placed = !!(d.intro && d.intro.placed);
      if (placed) samples.push({ t: +((performance.now() - t0) / 1000).toFixed(3), fade: s.fade, alpha: s.fadeAlpha, phase: s.phase });
      if (placed && s.fade <= 0 && samples.length > 1) { clearInterval(iv); resolve(samples); }
      if (performance.now() - t0 > 9000) { clearInterval(iv); resolve(samples); }
    }, 20);
  }));
  await tap(240, 306);                         /* start voyage / confirm captain */
  const fadeSamples = await fadePromise;
  const fFirst = fadeSamples[0], fLast = fadeSamples[fadeSamples.length - 1];
  const fadeDur = fLast ? +(fLast.t - fFirst.t + (fFirst.fade / 0.5) * 0.02).toFixed(2) : -1;
  ck('confirm captain fades from black over ~0.5 s into wake-up',
    fadeSamples.length >= 6 && fFirst.alpha >= 0.80 && fLast.fade === 0 && fadeDur >= 0.35 && fadeDur <= 0.8 && fFirst.phase === 'wake',
    { first: fFirst, last: fLast, span: fadeDur, samples: fadeSamples.length });
  await wait(120);
  const wake = await page.evaluate(() => ({
    state: Game.g.state, mode: Game.g.mode, phase: Intro.state().phase,
    act: IslandDiorama.introState().act,
    points: IslandDiorama.introPoints()
  }));
  ck('wake-up shows TAP THE BOTTLE on Golden Sands diorama',
    wake.state === 'play' && wake.mode === 'diorama' && wake.phase === 'wake' && wake.act === 'wake' && wake.points && wake.points.bottle.x > 100 && wake.points.bottle.y > 40,
    { state: wake.state, mode: wake.mode, phase: wake.phase, bottle: wake.points && wake.points.bottle });

  /* 2. bottle -> glint -> note -> pan to Larinna */
  await tap(wake.points.bottle.x, wake.points.bottle.y);
  await page.waitForFunction(() => Intro.state().phase === 'note', null, { timeout: 5000 });
  await wait(100);
  await tap(240, 160);                         /* close McFly note */
  await page.waitForFunction(() => Intro.state().phase === 'pan', null, { timeout: 3000 });
  await wait(420);
  const midPan = await page.evaluate(() => ({ act: IslandDiorama.introState().act, cx: IslandDiorama.state().cx, cy: IslandDiorama.state().cy, zoom: IslandDiorama.state().zoom }));
  await page.waitForFunction(() => Intro.state().phase === 'larinna', null, { timeout: 8000 });
  await wait(180);
  const harbor = await page.evaluate(() => ({
    act: IslandDiorama.introState().act, cx: IslandDiorama.state().cx, cy: IslandDiorama.state().cy, zoom: IslandDiorama.state().zoom,
    points: IslandDiorama.introPoints(),
    furledFrame: !!(Art.sloop.sets[2] && Art.sloop.sets[2][0]),
    captain: IslandDiorama.introState().harborCaptain, moor: IslandDiorama.introState().moor
  }));
  ck('camera pans smoothly from the beach to SW Harbor Pier (Larinna)',
    midPan.act === 'pan' && harbor.act === 'larinna' && Math.abs(harbor.cx - 343) < 2 && Math.abs(harbor.cy - 1338) < 2 && Math.abs(harbor.zoom - 4.55) < 0.02,
    { midPan, harbor: { cx: harbor.cx, cy: harbor.cy, zoom: harbor.zoom } });
  ck('harbor keeps captain sprite on the pier plus the moored sloop furled frame',
    harbor.furledFrame && harbor.points && harbor.points.larinna.x > 0 && harbor.points.larinna.y > 20,
    { larinna: harbor.points && harbor.points.larinna, captain: harbor.captain, moor: harbor.moor });

  /* sample scene luminance before/after the offer for the compact dialogue check */
  async function luma(y0, y1, id) {
    return page.evaluate(([a, b, elId]) => {
      const c = document.getElementById(elId);            /* scenic holds the painted pier; screen holds the GBA HUD/offer */
      const ctx = c.getContext('2d');
      const sx = c.width / 480, sy = c.height / 320;
      const y = Math.min(c.height - 1, Math.round(a * sy));
      const h = Math.max(1, Math.min(c.height - y, Math.round((b - a) * sy)));
      const img = ctx.getImageData(0, y, c.width, h).data;
      let sum = 0, n = 0;
      for (let i = 0; i < img.length; i += 4 * 13) { sum += img[i] * 0.299 + img[i + 1] * 0.587 + img[i + 2] * 0.114; n++; }
      return n ? +(sum / n).toFixed(1) : 0;
    }, [y0, y1, id || 'screen']);
  }
  const harborSceneLuma = await luma(100, 218, 'scenic');

  /* 3. tap Larinna -> compact bottom parchment offer, no NOT YET */
  await tap(harbor.points.larinna.x, harbor.points.larinna.y);
  await page.waitForFunction(() => Intro.state().phase === 'offer', null, { timeout: 5000 });
  await wait(180);
  const offerSceneLuma = await luma(100, 218, 'scenic');
  const offerPanelLuma = await luma(228, 310, 'screen');
  const offer = await page.evaluate(() => ({
    act: IslandDiorama.introState().act,
    points: IslandDiorama.introPoints(),
    gold: Arc ? Crew.S.personal : null,
    bottomH: 320 - 224
  }));
  const offerTexts = await evalText(140);
  const buyBtn = offer.points.buttons.filter(b => b.w > 140)[0];
  ck('Larinna offer is a compact bottom-aligned parchment box with live scene above',
    offer.act === 'offer' && buyBtn && buyBtn.y >= 250 && buyBtn.y + buyBtn.h <= 320 &&
    offerPanelLuma > 80 && harborSceneLuma > 35 && Math.abs(offerSceneLuma - harborSceneLuma) < 30,
    { buyBtn, panelLuma: offerPanelLuma, sceneLumaBefore: harborSceneLuma, sceneLumaOffer: offerSceneLuma, buttons: offer.points.buttons });
  ck('offer text shows BUY SLOOP - 2,000 G and no dead-end NOT YET',
    offerTexts.some(t => /BUY SLOOP\s*-\s*2,000 G/.test(t)) && offerTexts.some(t => /STARTER SLOOP/.test(t)) &&
    !offerTexts.some(t => /NOT YET/i.test(t)) && offerTexts.some(t => /BOARD/i.test(t)),
    offerTexts.filter(t => /SLOOP|NOT YET|BOARD|2,000/.test(t)));

  /* 4. BUY SLOOP -> immediate live sail mode; sample the 24s departure timeline */
  const castPromise = page.evaluate(() => new Promise(resolve => {
    const samples = [];
    const t0 = performance.now();
    const iv = setInterval(() => {
      const s = Intro.state();
      const g = Game.g;
      samples.push({
        t: +((performance.now() - t0) / 1000).toFixed(2), step: s.castStep, castoff: s.castoff,
        sail: s.sail, zoom: s.zoom, speed: Math.round(g.sloop.speed), hud: s.hudAlpha,
        mode: g.mode, state: g.state, phase: s.phase,
        x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), prompt: g.prompt || ''
      });
      if (s.phase === 'done' && !s.castoff && samples.length > 3) { clearInterval(iv); resolve(samples); }
      if (performance.now() - t0 > 28000) { clearInterval(iv); resolve(samples); }
    }, 25);
  }));
  await tap(buyBtn.x + buyBtn.w / 2, buyBtn.y + buyBtn.h / 2);
  await page.waitForFunction(() => Game.g.mode === 'sail' && Game.g.state === 'play' && Intro.state().castoff, null, { timeout: 4000 });
  await page.waitForFunction(() => { const s = Intro.state(); return s.castoff && s.hudAlpha >= 1 && s.castStep >= 16; }, null, { timeout: 25000 });
  const shotState = await page.evaluate(() => {
    const s = Intro.state(), g = Game.g;
    return {
      phase: s.phase, castoff: s.castoff, step: s.castStep, dur: s.castDur, sail: s.sail, zoom: s.zoom,
      mode: g.mode, state: g.state, smooth: g.camZoomFx !== 1,
      imgSmooth: document.getElementById('screen').getContext('2d').imageSmoothingEnabled,
      layers: !!(Art.sloop.layers && Art.sloop.layers.length === 16)
    };
  });
  await page.screenshot({ path: path.join(OUT, SHOT) });
  const castTexts = await evalText(120);
  const castSamples = await castPromise;
  const during = castSamples.filter(x => x.castoff);
  const atStep = step => during.reduce((best, x) => (x.step !== null && (!best || Math.abs(x.step - step) < Math.abs(best.step - step))) ? x : best, null) || {};
  const span16 = during.filter(x => x.step >= 16 && x.step < 23.9);
  const cast = {
    n: castSamples.length,
    firstSailing: castSamples.filter(x => x.mode === 'sail' && x.state === 'play')[0],
    sailsSeen: [...new Set(during.map(x => x.sail))],
    sailSteps: [0, 1, 2].map(v => { const f = during.find(x => x.sail === v); return f ? f.step : null; }),
    zoomStops: [],
    hudEarlyMax: Math.max(0, ...during.filter(x => x.step < 9).map(x => x.hud)),
    speed16to24: { min: Math.min(...span16.map(x => x.speed)), max: Math.max(...span16.map(x => x.speed)) },
    statesDuring: [...new Set(during.map(x => x.state + '/' + x.mode))],
    last: castSamples[castSamples.length - 1],
    promptDuringCastoff: during.map(x => x.prompt).filter(Boolean).slice(0, 3)
  };
  [0.5, 1.5, 2.2, 5, 9, 12.5, 16, 23.8].forEach(step => {
    const c = atStep(step);
    if (c.step !== undefined) cast.zoomStops.push({ step: c.step, zoom: c.zoom, sail: c.sail, hud: c.hud, speed: c.speed });
  });
  const endState = await page.evaluate(() => {
    const g = Game.g, m = World.islandById('merrick');
    return {
      intro: Intro.state(), mode: g.mode, state: g.state, sail: g.sloop.sail, speed: Math.round(g.sloop.speed),
      x: Math.round(g.sloop.x), y: Math.round(g.sloop.y),
      moved: Math.round(Math.hypot(g.sloop.x - m.sx, g.sloop.y - m.sy)),
      blocked: World.blocked(g.sloop.x, g.sloop.y, true),
      camLock: g.camLock, camZoomFx: g.camZoomFx, smooth: document.getElementById('screen').getContext('2d').imageSmoothingEnabled,
      calm: Arc.introCalm(), atSeadog: Arc.atSeadog(g)
    };
  });
  ck('BUY boards the captain directly into live mode=sail with the furled sloop at the pier',
    cast.firstSailing && cast.firstSailing.mode === 'sail' && cast.firstSailing.state === 'play' && cast.firstSailing.sail === 0 &&
    shotState.mode === 'sail' && shotState.state === 'play' && shotState.castoff && shotState.imgSmooth === false && shotState.layers,
    { firstSailing: cast.firstSailing, shotState });
  ck('live cast-off unfurls the 3-layer sloop sail 0 -> 1 -> 2 across 0.8-2.2s',
    cast.sailsSeen.join(',') === '0,1,2' && cast.sailSteps[0] < 0.8 && cast.sailSteps[1] > 0.75 && cast.sailSteps[1] < 2.2 && cast.sailSteps[2] > 0.75 && cast.sailSteps[2] <= 2.25,
    { sailsSeen: cast.sailsSeen, sailSteps: cast.sailSteps, n: cast.n });
  ck('camera pulls smoothly off the pier from close-up to normal open-sea zoom',
    atStep(0.5).zoom > 1.55 && atStep(1.5).zoom > 1.15 && atStep(1.5).zoom < 1.62 && atStep(2.2).zoom <= 1.16 &&
    atStep(9).zoom <= 1.01 && atStep(16).zoom <= 1.01 &&
    endState.camLock === null && (endState.camZoomFx === null || endState.camZoomFx === 1),
    { zooms: cast.zoomStops, end: { camLock: endState.camLock, camZoomFx: endState.camZoomFx } });
  ck('cast-off HUD fades in across 9-16s with zoom 1.0 and speed >= 110',
    cast.hudEarlyMax === 0 && atStep(12.5).hud > 0.2 && atStep(12.5).hud < 0.8 && atStep(16).hud >= 0.99 &&
    cast.speed16to24.min >= 110 && cast.statesDuring.join(',') === 'play/sail',
    { hudEarlyMax: cast.hudEarlyMax, hud125: atStep(12.5).hud, hud16: atStep(16).hud, speed16to24: cast.speed16to24, states: cast.statesDuring });
  ck('sloop glides into open water after cast-off ends',
    endState.intro.phase === 'done' && !endState.intro.castoff && endState.mode === 'sail' && endState.sail === 2 &&
    endState.moved > 120 && endState.blocked === false && endState.speed > 0,
    { moved: endState.moved, blocked: endState.blocked, sail: endState.sail, speed: endState.speed, pos: [endState.x, endState.y] });
  ck('cast-off HUD stays clean: locked K-11 objective, no debug toggles or shoal scrape clutter',
    castTexts.some(t => t === 'NEXT: SAIL TO K-11 (THE GLORIOUS SEA DOG TAVERN)') &&
    !castTexts.some(t => /SHARK BAIT COVE|\[LAUNCH\]|\[COAST LINES\]|SHOAL! HULL SCRAPED|SLOOP BOUGHT|SURVEY ISLAND|NOT YET/i.test(t)) && !cast.promptDuringCastoff.length,
    castTexts.filter(t => /NEXT:|LAUNCH|COAST|SHOAL|SLOOP|SURVEY|NOT YET|CAST OFF/.test(t)));
  await wait(160);
  const postTexts = await evalText(140);
  ck('post-intro HUD keeps the K-11 objective locked until Sea Dog is reached',
    endState.calm === true && endState.atSeadog === false &&
    postTexts.some(t => t === 'NEXT: SAIL TO K-11 (THE GLORIOUS SEA DOG TAVERN)') &&
    !postTexts.some(t => /SHARK BAIT COVE|\[LAUNCH\]|\[COAST LINES\]/i.test(t)),
    postTexts.filter(t => /NEXT:|LAUNCH|COAST|SHARK|SURVEY/.test(t)));
  ck('imageSmoothingEnabled stays false in the live 480x320 render buffer', endState.smooth === false, endState.smooth);

  /* 5. reaching K-11 lifts the opening calm/lock */
  const lock = await page.evaluate(async () => {
    const is = World.islandById('seadog');
    Game.g.sloop.x = is.sx; Game.g.sloop.y = is.sy; Game.g.sloop.speed = 0; Game.g.sloop.sail = 0;
    await new Promise(r => setTimeout(r, 300));
    const g = Game.g;
    return { calm: Arc.introCalm(), atSeadog: Arc.atSeadog(g), x: Math.round(g.sloop.x), y: Math.round(g.sloop.y) };
  });
  const k11Texts = await evalText(140);
  ck('reaching K-11 lifts calm opening and unlocks the next objective',
    lock.calm === false && lock.atSeadog === true && k11Texts.some(t => /^NEXT: /.test(t)) && !k11Texts.some(t => t === 'NEXT: SAIL TO K-11 (THE GLORIOUS SEA DOG TAVERN)'),
    { lock, objective: k11Texts.filter(t => /^NEXT: /.test(t)) });

  /* save separate key-frame artifacts for review */
  fs.writeFileSync(path.join(OUT, 'intro-seamless-report.json'), JSON.stringify(report, null, 2) + '\n');

  /* 6. ?debug=1 gating in a clean context */
  const dctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const dp = await dctx.newPage();
  dp.on('pageerror', e => report.errors.push('DEBUG PAGEERROR ' + String((e && e.message) || e)));
  await dp.goto(TARGET + '?debug=1&nc=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
  await dp.waitForFunction(() => window.Game && window.World && window.Extras && window.Art, null, { timeout: 120000 });
  await dp.evaluate(() => {
    Game.g.state = 'play'; Game.g.mode = 'sail';
    const m = World.islandById('merrick');
    Game.g.sloop.x = m.sx; Game.g.sloop.y = m.sy; Game.g.sloop.sail = 2; Game.g.sloop.speed = 0;
    window.__dbgTexts = [];
    const orig = Art.text;
    Art.text = function (ctx, s, o) { window.__dbgTexts.push(String(s)); return orig.apply(this, arguments); };
  });
  await dp.waitForTimeout(260);
  const dbg = await dp.evaluate(() => ({
    query: Extras.debugQuery(),
    texts: [...new Set(window.__dbgTexts)],
    hasLaunch: window.__dbgTexts.some(t => /\[LAUNCH\]/.test(t)),
    hasCoast: window.__dbgTexts.some(t => /\[COAST LINES\]/.test(t))
  }));
  ck('debug toggles stay hidden normally and reappear with explicit ?debug=1',
    dbg.query === true && dbg.hasLaunch === true && boot.debug === false && !castTexts.some(t => /\[LAUNCH\]/.test(t)) && !postTexts.some(t => /\[LAUNCH\]/.test(t)),
    { debugQuery: dbg.query, hasLaunch: dbg.hasLaunch, hasCoastLines: dbg.hasCoast, normalHudLaunch: castTexts.filter(t => /LAUNCH/.test(t)) });
  await dctx.close();
} catch (e) {
  ck('flow ran without throwing', false, String((e && e.stack) || e));
}

await context.close();
await browser.close();

const fails = checks.filter(c => !c.ok);
report.summary = { passed: checks.length - fails.length, failed: fails.length, fails: fails.map(f => f.name) };
report.shot = SHOT;
fs.writeFileSync(path.join(OUT, 'intro-seamless-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('[DONE] passed ' + report.summary.passed + ' failed ' + fails.length + ' pageErrors ' + report.errors.length + ' httpErrors ' + report.http.length);
if (report.errors.length) console.log('PAGE ' + JSON.stringify(report.errors, null, 1));
if (report.http.length) console.log('HTTP ' + JSON.stringify(report.http, null, 1));
process.exitCode = (fails.length || report.errors.length || report.http.length) ? 1 : 0;
