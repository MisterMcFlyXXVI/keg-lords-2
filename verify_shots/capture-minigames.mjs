/* Keg Lords — live proof for the Pass 1 Island & Loot minigame suite.
 *
 *   node verify_shots/capture-minigames.mjs
 *
 * Boots the game in headless Chromium at 512x384 @4x (the 480x320 GBA buffer),
 * enters a scenic chart, opens one hotspot of each action and drives the real
 * canvas with mouse taps and swipes until the shell reports a paid win.
 * Writes minigame-*.png and minigame-report.json. Fails on a console error,
 * a 404, a missing atlas or a challenge that does not reach a paid win.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.KL_URL || 'http://127.0.0.1:3005/';
const OUT = path.dirname(new URL(import.meta.url).pathname);
const SLUG = 'g16-plunder-valley', ID = 'plunder';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 512, height: 384 }, deviceScaleFactor: 4,
  serviceWorkers: 'block', hasTouch: true
});
const page = await context.newPage();
const bad = [], errors = [], logs = [];
page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', r => bad.push('FAILED ' + r.url()));
page.on('pageerror', e => errors.push(String((e && e.message) || e)));
page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });

await page.goto(TARGET, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Game && window.IslandDiorama && window.Minigame, null, { timeout: 120000 });
await page.evaluate(() => localStorage.clear());
await page.waitForFunction(() => window.Minigame && Minigame.atlasReady(), null, { timeout: 30000 });

const rect = await page.evaluate(() => {
  const r = document.getElementById('screen').getBoundingClientRect();
  return { left: r.left, top: r.top, w: r.width, h: r.height };
});
function css(px, py) { return [rect.left + (px / 480) * rect.w, rect.top + (py / 320) * rect.h]; }
async function tap(px, py) { const [x, y] = css(px, py); await page.mouse.click(x, y, { delay: 18 }); }
async function swipe(px, py, dx) {
  const [x, y] = css(px, py);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 5 }); await page.mouse.up();
}
const state = () => page.evaluate(() => {
  const s = Minigame.state();
  return {
    kind: s.kind, phase: s.phase, hit: s.hit, paid: s.paid, misses: s.misses,
    atlas: Minigame.atlasReady(),
    d: s.d ? { marker: s.d.marker, zone: s.d.zone, center: s.d.center, depth: s.d.depth, strikes: s.d.strikes } : null,
    v: s.v ? { rings: s.v.rings.map(r => ({ step: r.step, r: r.r })), time: s.v.time, solved: s.v.solved } : null,
    l: s.l ? {
      stage: s.l.stage, picks: s.l.picks,
      pin: s.l.pins[s.l.active] ? { lift: s.l.pins[s.l.active].lift, target: s.l.pins[s.l.active].target } : null,
      notes: s.l.shanty ? s.l.shanty.notes.map(n => ({ lane: n.lane, y: n.y })) : [],
      calm: s.l.calm, hitNotes: s.l.shanty ? s.l.shanty.hit : 0
    } : null,
    u: s.u ? { phase: s.u.phase, atk: s.u.atk, foe: s.u.foe, hp: s.u.hp, t: s.u.t } : null
  };
});

const report = [];
async function enterChart() {
  await page.evaluate(a => { Game.newGame(); IslandDiorama.enter(a[0], a[1]); }, [SLUG, ID]);
  await page.waitForFunction(() => {
    const s = IslandDiorama.state();
    return s.rec && s.rec.state === 'ready' && s.data && s.rec.img;
  }, null, { timeout: 120000 });
  await page.waitForTimeout(350);
}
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
  return id;
}
async function shot(name) { await page.screenshot({ path: path.join(OUT, name) }); }
async function settle() {
  let st = await state();
  for (let g = 0; g < 300 && st.phase !== 'done'; g++) { await page.waitForTimeout(30); st = await state(); }
  return st;
}
async function closeResult() {
  await tap(240, 160);
  await page.waitForTimeout(450);
}

/* ---------------------------------------------------------------- dig */
await enterChart();
let id = await start('dig');
let st = await state();
let digShot = false;
for (let guard = 0; guard < 1200 && st.phase !== 'done'; guard++) {
  if (st.phase === 'play' && st.d && Math.abs(st.d.marker - st.d.center) < st.d.zone * 0.8) await tap(240, 170);
  if (!digShot && st.d && st.d.depth >= 1) { digShot = true; await page.waitForTimeout(180); await shot('minigame-dig.png'); }
  await page.waitForTimeout(14);
  st = await state();
}
if (!digShot) await shot('minigame-dig.png');
report.push({ kind: 'dig', shellKind: st.kind, hotspot: id, phase: st.phase, hit: st.hit, paid: st.paid, misses: st.misses });
await closeResult();

/* ---------------------------------------------------------------- vault (clean lock in the Ancient Isles) */
await enterChart();
id = await start('lock');
st = await state();
const vaultKind = st.kind;
await page.waitForTimeout(200);
await shot('minigame-vault.png');
for (let i = 0; st.v && i < st.v.rings.length; i++) {
  for (let n = 0; n < 14 && st.v.rings[i].step !== 0; n++) {
    await tap(240 + st.v.rings[i].r - 4, 150);
    await page.waitForTimeout(80);
    st = await state();
  }
}
st = await settle();
report.push({ kind: 'vault', shellKind: vaultKind, hotspot: id, phase: st.phase, hit: st.hit, paid: st.paid, misses: st.misses });
await closeResult();

/* ---------------------------------------------------------------- cursed lock + shanty */
await enterChart();
id = await start('lock', true);
st = await state();
const lockKind = st.kind;
let shanty = false, pickShot = false;
await page.waitForTimeout(220);
await shot('minigame-lock-pick.png');
pickShot = true;
for (let guard = 0; guard < 2400 && st.phase !== 'done'; guard++) {
  if (st.l && st.l.stage === 'pick' && st.l.pin) {
    if (Math.abs(st.l.pin.lift - st.l.pin.target) < 0.055) await tap(320, 150);
  } else if (st.l && st.l.stage === 'shanty') {
    if (!shanty) { shanty = true; await shot('minigame-lock-shanty.png'); }
    for (let i = 0; i < st.l.notes.length; i++) {
      const n = st.l.notes[i];
      if (Math.abs(n.y - 168) <= 12) { await tap(170 + n.lane * 118, 200); break; }
    }
  }
  await page.waitForTimeout(12);
  st = await state();
}
await shot('minigame-lock.png');
report.push({
  kind: 'lock', shellKind: lockKind, hotspot: id, phase: st.phase, hit: st.hit, paid: st.paid,
  misses: st.misses, shantyReached: shanty, notes: st.l && st.l.hitNotes, calm: st.l && st.l.calm
});
await closeResult();

/* ---------------------------------------------------------------- duel */
await enterChart();
id = await start('duel');
st = await state();
await shot('minigame-duel.png');
let parried = 0, swiped = 0, staggerShot = false, windShot = false, armed = true;
for (let guard = 0; guard < 4000 && st.phase !== 'done'; guard++) {
  if (st.u && st.u.phase === 'windup' && !windShot) { windShot = true; await shot('minigame-duel-windup.png'); }
  if (st.u && st.u.phase === 'idle') armed = true;
  if (st.u && st.u.atk === 'overhead' && st.u.phase === 'windup' && armed) {
    armed = false; await swipe(330, 170, -70); swiped++;
    await page.waitForTimeout(60);
  } else if (st.u && st.u.phase === 'window' && st.u.atk !== 'overhead') {
    await tap(330, 170); parried++;
    await page.waitForTimeout(80);
  } else if (st.u && st.u.phase === 'stagger') {
    if (!staggerShot) { await shot('minigame-duel-stagger.png'); staggerShot = true; }
    await tap(330, 150);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(14);
  st = await state();
}
if (!windShot) await shot('minigame-duel-windup.png');
await page.waitForTimeout(250);
await shot('minigame-duel-result.png');
report.push({ kind: 'duel', shellKind: st.kind, hotspot: id, phase: st.phase, hit: st.hit, paid: st.paid, misses: st.misses, parried, swiped });

/* ---------------------------------------------------------------- result */
const win = report.filter(r => r.phase === 'done' && r.hit === true);
const out = {
  when: new Date().toISOString(), url: TARGET, viewport: '512x384 @4x (480x320 GBA buffer)',
  runs: report, wins: win.length, httpErrors: bad, pageErrors: errors, consoleErrors: logs
};
fs.writeFileSync(path.join(OUT, 'minigame-report.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 1));
await browser.close();
process.exitCode = (win.length === 4 && !bad.length && !errors.length && !logs.length) ? 0 : 1;
