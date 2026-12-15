/* Keg Lords — Pass & Polish verification at mobile (390x844) and desktop (1440x900).
 *
 *   node verify_shots/capture-pass2.mjs
 *
 * Drives the real 480x320 GBA buffer with touch taps (mobile) and mouse clicks
 * (desktop): first-gesture audio unlock, mute + background resume, HUD and
 * overlay touch target sizes, pin + secret taps, sheet / journal / discovery
 * cards, the shop / tavern / guild hub / map close paths, and all four Pass 1
 * minigames played to a paid win. The 2D context is instrumented so any
 * gradient, shadowBlur or filter blur drawn in the buffer fails the run.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const OUT = path.dirname(new URL(import.meta.url).pathname);
const SLUG = 'g3-salty-sands', ID = 'saltysands';
const MG_SLUG = 'g16-plunder-valley', MG_ID = 'plunder';

const VIEWS = [
  { name: 'mobile', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false }
];

const browser = await chromium.launch({ headless: true });
const bad = [], errors = [], logs = [];
const report = { when: new Date().toISOString(), url: TARGET, viewports: {} };

for (const V of VIEWS) {
  const context = await browser.newContext({
    viewport: V.viewport, deviceScaleFactor: V.deviceScaleFactor,
    hasTouch: V.hasTouch, isMobile: V.isMobile, serviceWorkers: 'block'
  });
  await context.addInitScript(function () {
    window.__px = { grads: 0, blurs: 0, filters: 0 };
    var P = CanvasRenderingContext2D.prototype;
    ['createLinearGradient', 'createRadialGradient', 'createConicGradient'].forEach(function (k) {
      if (typeof P[k] !== 'function') return;
      var orig = P[k];
      P[k] = function () { window.__px.grads++; return orig.apply(this, arguments); };
    });
    var d = Object.getOwnPropertyDescriptor(P, 'shadowBlur');
    if (d && d.set) Object.defineProperty(P, 'shadowBlur', { configurable: true, get: d.get, set: function (v) { if (v) window.__px.blurs++; d.set.call(this, v); } });
    var f = Object.getOwnPropertyDescriptor(P, 'filter');
    if (f && f.set) Object.defineProperty(P, 'filter', { configurable: true, get: f.get, set: function (v) { if (v && v !== 'none') window.__px.filters++; f.set.call(this, v); } });
  });

  const page = await context.newPage();
  page.on('response', r => { if (r.status() >= 400) bad.push(V.name + ' ' + r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => bad.push(V.name + ' FAILED ' + r.url()));
  page.on('pageerror', e => errors.push(V.name + ' ' + String((e && e.message) || e)));
  page.on('console', m => { if (m.type() === 'error') logs.push(V.name + ' ' + m.text()); });

  const out = { checks: [], shots: [] };
  report.viewports[V.name] = out;
  function ck(name, ok, detail) {
    out.checks.push({ name: name, ok: !!ok, detail: detail === undefined ? null : detail });
    console.log('[' + V.name + '] ' + (ok ? 'ok  ' : 'FAIL') + ' ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
  }
  async function shot(name) {
    const f = 'p2-' + V.name + '-' + name + '.png';
    await page.screenshot({ path: path.join(OUT, f) });
    out.shots.push(f);
  }
  let box = null;
  async function measure() {
    box = await page.evaluate(() => {
      const r = document.getElementById('screen').getBoundingClientRect();
      return { left: r.left, top: r.top, w: r.width, h: r.height };
    });
  }
  function css(px, py) { return [box.left + (px / 480) * box.w, box.top + (py / 320) * box.h]; }
  async function tap(px, py) {
    const p = css(px, py);
    if (V.hasTouch) await page.touchscreen.tap(p[0], p[1]);
    else await page.mouse.click(p[0], p[1], { delay: 18 });
  }
  async function swipe(px, py, dx) {
    const p = css(px, py);
    await page.mouse.move(p[0], p[1]); await page.mouse.down();
    await page.mouse.move(p[0] + dx, p[1], { steps: 5 }); await page.mouse.up();
  }
  const pause = ms => page.waitForTimeout(ms);

  try {
    await page.goto(TARGET, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.Game && window.IslandDiorama && window.Minigame, null, { timeout: 120000 });
    await page.waitForFunction(() => window.Minigame && Minigame.atlasReady(), null, { timeout: 30000 });
    await pause(300);
    await measure();

    /* ---- 1. audio unlock on the first gesture, mute, background resume ---- */
    const a0 = await page.evaluate(() => ({ state: Chiptune.state(), on: Chiptune.musicOn() }));
    await tap(12, 308);
    await pause(220);
    const a1 = await page.evaluate(() => ({ state: Chiptune.state(), on: Chiptune.musicOn(), music: Game.g.music }));
    ck('audio unlocks on first gesture', a1.state === 'running' && a1.on === true, { before: a0, after: a1 });

    /* ---- 2. chart HUD ---- */
    async function enterChart(slug, id) {
      await page.evaluate(a => { Game.newGame(); IslandDiorama.enter(a[0], a[1]); }, [slug, id]);
      await page.waitForFunction(() => {
        const s = IslandDiorama.state();
        return s.rec && s.rec.state === 'ready' && s.data && s.rec.img;
      }, null, { timeout: 120000 });
      await pause(450);
      await measure();
    }
    await enterChart(SLUG, ID);
    await shot('chart');

    const chart = await page.evaluate(() => {
      const c = document.getElementById('screen');
      const r = c.getBoundingClientRect();
      const g = c.getContext('2d');
      const s = IslandDiorama.state();
      const k = r.width / 480;
      const tr = document.getElementById('topRight');
      return {
        smooth: g.imageSmoothingEnabled,
        canvas: Math.round(r.width) + 'x' + Math.round(r.height),
        topRight: tr ? tr.style.display : 'missing',
        buttons: s.buttons.map(b => ({ label: b.label || '', w: +(b.w * k).toFixed(1), h: +(b.h * k).toFixed(1), cx: b.x + b.w / 2, cy: b.y + b.h / 2 })),
        hotspots: s.data.hotspots.length, secrets: s.data.secrets.length
      };
    });
    ck('buffer keeps imageSmoothingEnabled=false', chart.smooth === false, chart.canvas);
    ck('chart HUD replaces the DOM top-right cluster', chart.topRight === 'none', chart.topRight);
    const smallHud = chart.buttons.filter(b => b.w < 43.5 || b.h < 43.5);
    ck('every chart HUD button is >= 44 CSS px', chart.buttons.length >= 4 && !smallHud.length, { labels: chart.buttons.map(b => b.label), small: smallHud });

    /* ---- 3. mute + visibilitychange resume ---- */
    await tap(64, 306);
    await pause(160);
    const m1 = await page.evaluate(() => ({ music: Game.g.music, on: Chiptune.musicOn(), label: document.getElementById('musicLabel').textContent }));
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pause(160);
    const hid = await page.evaluate(() => ({ state: Chiptune.state(), on: Chiptune.musicOn() }));
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pause(380);
    const m2 = await page.evaluate(() => ({ state: Chiptune.state(), on: Chiptune.musicOn(), music: Game.g.music }));
    ck('mute holds and audio resumes after background', m1.music === false && m1.on === false && m2.music === false && m2.on === false && m2.state === 'running',
      { muted: m1, hidden: hid, resumed: m2 });
    await tap(64, 306);
    await pause(180);
    const m3 = await page.evaluate(() => ({ music: Game.g.music, on: Chiptune.musicOn(), label: document.getElementById('musicLabel').textContent }));
    ck('music returns on unmute', m3.music === true && m3.on === true, m3);

    /* ---- 4. off-centre pin tap, sheet and CLOSE ---- */
    const pin = await page.evaluate(() => {
      const s = IslandDiorama.state();
      const fit = Math.min((480 - 28) / s.data.w, (320 - 64) / s.data.h);
      const v = fit * s.zoom;
      const list = s.data.hotspots.map(h => ({ id: h.id, sx: (h.x - s.cx) * v + 240, sy: (h.y - s.cy) * v + 160 }))
        .filter(p => p.sx > 60 && p.sx < 420 && p.sy > 96 && p.sy < 270);
      return list[0] || null;
    });
    await tap(pin.sx + 15, pin.sy - 14 + 15);
    await pause(180);
    const sel = await page.evaluate(() => { const s = IslandDiorama.state(); return s.sel ? s.sel.id : null; });
    ck('off-centre pin tap opens the hotspot sheet', sel === pin.id, { want: pin.id, got: sel });
    await shot('sheet');
    const sheet = await page.evaluate(() => {
      const r = document.getElementById('screen').getBoundingClientRect();
      const k = r.width / 480;
      return IslandDiorama.state().buttons.map(b => ({ label: b.label || '', w: +(b.w * k).toFixed(1), h: +(b.h * k).toFixed(1), cx: b.x + b.w / 2, cy: b.y + b.h / 2 }));
    });
    const smallSheet = sheet.filter(b => b.w < 43.5 || b.h < 43.5);
    const closeBtn = sheet.filter(b => b.label === 'CLOSE')[0];
    ck('sheet buttons are >= 44 CSS px and CLOSE exists', !!closeBtn && !smallSheet.length, { labels: sheet.map(b => b.label), small: smallSheet });
    if (closeBtn) {
      await tap(closeBtn.cx, closeBtn.cy);
      await pause(180);
      ck('sheet CLOSE button closes the sheet', await page.evaluate(() => !IslandDiorama.state().sel));
    }

    /* ---- 5. secret tap, discovery card ---- */
    const sec = await page.evaluate(() => {
      const s = IslandDiorama.state();
      const fit = Math.min((480 - 28) / s.data.w, (320 - 64) / s.data.h);
      const v = fit * s.zoom;
      const hp = s.data.hotspots.map(h => ({ x: (h.x - s.cx) * v + 240, y: (h.y - s.cy) * v + 160 - 14 }));
      const list = s.data.secrets.map(q => ({ id: q.id, x: (q.x - s.cx) * v + 240, y: (q.y - s.cy) * v + 160 }))
        .filter(p => p.x > 12 && p.x < 468 && p.y > 30 && p.y < 270)
        .map(p => {
          let d = 1e9;
          hp.forEach(h => { d = Math.min(d, Math.hypot(h.x - p.x, h.y - p.y)); });
          return { id: p.id, x: p.x, y: p.y, d: d };
        })
        .sort((a, b) => b.d - a.d);
      return list[0] || null;
    });
    await tap(sec.x, sec.y);
    await pause(1100);
    const found = await page.evaluate(() => { const s = IslandDiorama.state(); return s.modal ? s.modal.type : null; });
    ck('secret tap opens the discovery card', found === 'found', { secret: sec.id, nearestPin: +sec.d.toFixed(1), modal: found });
    await shot('found');
    await tap(240, 160);
    await pause(180);
    ck('discovery card closes on tap', await page.evaluate(() => !IslandDiorama.state().modal));

    /* ---- 6. field journal open/close ---- */
    await tap(421, 14);
    await pause(200);
    const book1 = await page.evaluate(() => !!IslandDiorama.state().book);
    await shot('journal');
    await tap(240, 160);
    await pause(180);
    const book2 = await page.evaluate(() => !!IslandDiorama.state().book);
    ck('field journal opens and closes on tap', book1 === true && book2 === false, { open: book1, closed: !book2 });

    /* ---- 7. chart MAP button -> ship chart -> map close ---- */
    await tap(416, 306);
    await pause(260);
    const mapState = await page.evaluate(() => Game.state);
    await shot('map');
    await tap(455, 15);
    await pause(240);
    const back = await page.evaluate(() => ({ state: Game.state, active: IslandDiorama.active(), slug: IslandDiorama.slug() }));
    ck('chart MAP opens the ship chart and the map close returns', mapState === 'map' && back.state === 'play' && back.active === true, { opened: mapState, back: back });

    /* ---- 8. shop / tavern / guild hub close paths ---- */
    await page.evaluate(() => { Game.g.state = 'shop'; Game.g.shopCat = 1; });
    await pause(280);
    await shot('shop');
    await tap(430, 303);
    await pause(240);
    const shopBack = await page.evaluate(() => Game.state);
    ck('shop CLOSE plate returns to the chart', shopBack === 'play', shopBack);

    await page.evaluate(() => { Game.g.state = 'tavern'; });
    await pause(280);
    await shot('tavern');
    await tap(48, 309);
    await pause(240);
    const tavBack = await page.evaluate(() => Game.state);
    ck('tavern CLOSE plate returns to the chart', tavBack === 'play', tavBack);

    await page.evaluate(() => { Extras.openHub(3); });
    await pause(280);
    const hubOpen = await page.evaluate(() => Game.state);
    await shot('hub');
    await tap(358, 298);
    await pause(240);
    const hubBack = await page.evaluate(() => ({ state: Game.state, active: IslandDiorama.active() }));
    ck('guild hub CLOSE returns to the chart', hubOpen === 'extra' && hubBack.state === 'play' && hubBack.active === true, { hub: hubOpen, after: hubBack });

    /* ---- 9. SHIP leaves the chart and restores the DOM top bar ---- */
    await tap(37, 14);
    await pause(300);
    const left = await page.evaluate(() => ({ active: IslandDiorama.active(), mode: Game.g.mode, topRight: document.getElementById('topRight').style.display }));
    ck('SHIP leaves the chart and restores the DOM top bar', left.active === false && left.mode === 'sail' && left.topRight === '', left);
    await shot('ship');

    /* ---- 10. minigames: dig, vault, cursed lock + shanty, captain duel ---- */
    const mgState = () => page.evaluate(() => {
      const s = Minigame.state();
      return {
        kind: s.kind, phase: s.phase, hit: s.hit, paid: s.paid, misses: s.misses, flash: s.flash,
        d: s.d ? { marker: s.d.marker, zone: s.d.zone, center: s.d.center, depth: s.d.depth, strikes: s.d.strikes } : null,
        v: s.v ? { rings: s.v.rings.map(r => ({ step: r.step, r: r.r })), time: s.v.time } : null,
        l: s.l ? {
          stage: s.l.stage, picks: s.l.picks,
          pin: s.l.pins[s.l.active] ? { lift: s.l.pins[s.l.active].lift, target: s.l.pins[s.l.active].target } : null,
          notes: s.l.shanty ? s.l.shanty.notes.map(n => ({ lane: n.lane, y: n.y, gone: !!n.gone })) : [],
          calm: s.l.calm, hitNotes: s.l.shanty ? s.l.shanty.hit : 0
        } : null,
        u: s.u ? { phase: s.u.phase, atk: s.u.atk, foe: s.u.foe, hp: s.u.hp } : null
      };
    });
    async function armJuice() {
      await page.evaluate(() => {
        window.__saw = { stop: 0, shake: 0, parts: 0 };
        if (window.__sawT) clearInterval(window.__sawT);
        window.__sawT = setInterval(function () {
          const s = Minigame.state();
          if (s.stop > window.__saw.stop) window.__saw.stop = s.stop;
          if (s.shake > window.__saw.shake) window.__saw.shake = s.shake;
          if (s.parts.length > window.__saw.parts) window.__saw.parts = s.parts.length;
        }, 4);
      });
    }
    const juice = () => page.evaluate(() => { if (window.__sawT) { clearInterval(window.__sawT); window.__sawT = null; } return window.__saw; });
    async function start(action, curse) {
      const id = await page.evaluate(o => {
        const h = (IslandDiorama.state().data.hotspots || []).filter(x => x.action === o.a)[0];
        if (!h) return null;
        if (o.c) Game.g.sloop.chests.push({ tier: 2, ashen: false, curse: 'sorrow' });
        IslandDiorama.focusHotspot(h.id);
        IslandDiorama.pressA();
        return h.id;
      }, { a: action, c: !!curse });
      await page.waitForFunction(() => Minigame.active(), null, { timeout: 8000 });
      await page.waitForFunction(() => Minigame.state().phase === 'play', null, { timeout: 5000 });
      await pause(140);
      return id;
    }
    async function settleMg() {
      let st = await mgState();
      for (let g = 0; g < 400 && st.phase !== 'done'; g++) { await pause(25); st = await mgState(); }
      return st;
    }
    async function closeResult() { await tap(240, 160); await pause(480); }

    /* dig */
    await enterChart(MG_SLUG, MG_ID);
    let mid = await start('dig');
    await armJuice();
    let st = await mgState();
    let digShot = false;
    for (let guard = 0; guard < 700 && st.phase !== 'done'; guard++) {
      if (st.phase === 'play' && st.d && st.d.depth < 3 && Math.abs(st.d.marker - st.d.center) < st.d.zone * 0.8) await tap(240, 170);
      if (!digShot && st.d && st.d.depth >= 1) { digShot = true; await pause(150); await shot('dig'); }
      await pause(14);
      st = await mgState();
    }
    const digJuice = await juice();
    await pause(120);
    await shot('dig-result');
    ck('dig wins with hit-stop, shake and pixel particles',
      st.phase === 'done' && st.hit === true && st.paid > 0 && digJuice.stop > 0 && digJuice.shake > 0 && digJuice.parts > 0,
      { hotspot: mid, paid: st.paid, juice: digJuice });
    await closeResult();
    ck('dig result closes back to the chart', await page.evaluate(() => !Minigame.active() && IslandDiorama.active()));

    /* vault / plain lock */
    await enterChart(MG_SLUG, MG_ID);
    mid = await start('lock');
    st = await mgState();
    const vKind = st.kind;
    await armJuice();
    await pause(150);
    await shot('vault');
    for (let i = 0; st.v && i < st.v.rings.length; i++) {
      for (let n = 0; n < 14 && st.v.rings[i].step !== 0; n++) {
        await tap(240 + st.v.rings[i].r - 4, 150);
        await pause(80);
        st = await mgState();
      }
    }
    st = await settleMg();
    const vJuice = await juice();
    await pause(110);
    await shot('vault-result');
    ck('vault / lock minigame wins', st.phase === 'done' && st.hit === true && st.paid > 0, { shellKind: vKind, paid: st.paid, juice: vJuice });
    await closeResult();

    /* cursed lock + shanty */
    await enterChart(MG_SLUG, MG_ID);
    mid = await start('lock', true);
    st = await mgState();
    const lKind = st.kind;
    await armJuice();
    let shantyShot = false;
    await pause(150);
    await shot('lock-pick');
    for (let guard = 0; guard < 1600 && st.phase !== 'done'; guard++) {
      if (st.l && st.l.stage === 'pick' && st.l.pin) {
        if (Math.abs(st.l.pin.lift - st.l.pin.target) < 0.055) await tap(320, 150);
      } else if (st.l && st.l.stage === 'shanty') {
        if (!shantyShot) { shantyShot = true; await shot('shanty'); }
        for (let i = 0; i < st.l.notes.length; i++) {
          const n = st.l.notes[i];
          if (!n.gone && n.y >= 142 && n.y <= 174) { await tap(170 + n.lane * 118, 200); break; }
        }
      }
      await pause(12);
      st = await mgState();
    }
    const lJuice = await juice();
    await pause(110);
    await shot('shanty-result');
    ck('cursed lock + shanty wins', st.phase === 'done' && st.hit === true && st.paid > 0 && shantyShot === true,
      { shellKind: lKind, paid: st.paid, notes: st.l && st.l.hitNotes, juice: lJuice });
    await closeResult();

    /* captain duel */
    await enterChart(MG_SLUG, MG_ID);
    mid = await start('duel');
    st = await mgState();
    await armJuice();
    await shot('duel');
    let armed = true, windShot = false;
    for (let guard = 0; guard < 2600 && st.phase !== 'done'; guard++) {
      if (st.u && st.u.phase === 'windup' && !windShot) { windShot = true; await shot('duel-windup'); }
      if (st.u && st.u.phase === 'idle') armed = true;
      if (st.u && st.u.atk === 'overhead' && st.u.phase === 'windup' && armed) {
        armed = false; await swipe(330, 170, -70);
        await pause(60);
      } else if (st.u && st.u.phase === 'window' && st.u.atk !== 'overhead') {
        await tap(330, 170);
        await pause(80);
      } else if (st.u && st.u.phase === 'stagger' && st.u.foe > 0) {
        await tap(330, 150);
        await pause(90);
      }
      await pause(14);
      st = await mgState();
    }
    const dJuice = await juice();
    await pause(120);
    await shot('duel-result');
    ck('captain duel wins', st.phase === 'done' && st.hit === true && st.paid > 0, { paid: st.paid, juice: dJuice });

    /* ---- 11. no smooth gradients, shadow blur or filter blur in the buffer ---- */
    const px = await page.evaluate(() => window.__px);
    ck('zero gradients, shadowBlur or filter blur in the buffer', px.grads === 0 && px.blurs === 0 && px.filters === 0, px);
  } catch (e) {
    ck('suite ran without throwing', false, String((e && e.stack) || e));
  }
  await context.close();
}

await browser.close();

const fails = [];
for (const k of Object.keys(report.viewports)) {
  report.viewports[k].checks.forEach(c => { if (!c.ok) fails.push(k + ': ' + c.name); });
}
const passed = Object.keys(report.viewports).reduce((n, k) => n + report.viewports[k].checks.filter(c => c.ok).length, 0);
report.summary = { passed: passed, failed: fails.length, fails: fails };
report.httpErrors = bad; report.pageErrors = errors; report.consoleErrors = logs;
fs.writeFileSync(path.join(OUT, 'pass2-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('[DONE] checks passed ' + passed + '  failed ' + fails.length + '  http errors ' + bad.length + '  page errors ' + errors.length + '  console errors ' + logs.length);
if (bad.length) console.log('HTTP ' + JSON.stringify(bad, null, 1));
if (errors.length) console.log('PAGE ' + JSON.stringify(errors, null, 1));
if (logs.length) console.log('CONSOLE ' + JSON.stringify(logs, null, 1));
process.exitCode = (fails.length || bad.length || errors.length || logs.length) ? 1 : 0;
