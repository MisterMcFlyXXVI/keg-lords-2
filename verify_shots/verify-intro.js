/* Keg Lords — human play-through of the new opening: title -> carousel -> three cutscene panels ->
   Golden Sands wake-up (prone, kneeling, standing) -> captain portrait monologue -> bottle beacon.
   Also checks [A] advancing, SKIP, and the chosen captain's look carrying into the intro.
   Run: LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/verify-intro.js */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const URL = process.env.KL_URL || 'http://127.0.0.1:3000/';
const OUT = __dirname;
const shots = [];
const report = { panels: [], wake: {}, talk: null, beacon: null, skip: null, look: null, errors: [] };
function write(name, b64) { fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64')); shots.push(name); }

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => report.errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/manifest/.test(m.text())) report.errors.push('CONSOLE ' + m.text()); });
  const frames = n => page.evaluate(n => new Promise(res => { let i = 0; const step = () => { if (++i >= n) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }), n || 4);
  const shot = async name => write(name, await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')));
  async function click(sel) {
    const el = await page.$(sel);
    const b = el && await el.boundingBox();
    if (!b) return false;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down(); await frames(2); await page.mouse.up(); await frames(4);
    return true;
  }
  const A = () => click('#btnA');
  const state = () => page.evaluate(() => ({ state: Game.g.state, phase: window.Intro ? Intro.state().phase : null, panel: window.Intro ? Intro.state().panel : -1 }));
  async function wait(pred, ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 12000)) {
      if (await page.evaluate(pred)) return true;
      await page.waitForTimeout(120);
    }
    return false;
  }

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
  try { await page.evaluate(() => localStorage.clear()); } catch (e) { }
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
  await frames(6);

  /* New Game -> carousel -> confirm */
  await click('[data-dir="down"]');                       /* focus CONTINUE/NEW row */
  const rows = await page.evaluate(() => (Game.g.titleRows || []).map(r => r.act));
  if (rows.indexOf('new') >= 0) await page.evaluate(() => { Game.g.titleSel = Game.g.titleRows.findIndex(r => r.act === 'new'); });
  await frames(3);
  await A();
  const picked = await state();
  await click('[data-dir="right"]'); await click('[data-dir="right"]');
  await page.waitForTimeout(150);
  const chosen = await page.evaluate(() => ({ name: Pirate.current().name, look: Pirate.look(), slot: Pirate.state().sel }));
  await shot('900-carousel-pick.png');
  await A();

  /* panel 1 */
  const inIntro = await wait(() => Game.g.state === 'intro', 8000);
  report.started = { picked, inIntro };
  await page.waitForTimeout(1100);
  await frames(4);
  report.look = await page.evaluate(() => ({ introLook: Intro.state().look, generator: Pirate.look(), bustReady: !!(Portraits.BUST.capgen && Portraits.INFO.capgen) }));
  report.panels.push(await state());
  await shot('901-panel-1-storm.png');
  await A(); await frames(3);           /* finish the typewriter */
  await shot('902-panel-1-typed.png');
  await A();                            /* fade to panel 2 */
  await wait(() => { const s = Intro.state(); return s.phase === 'panel' && s.panel === 1; }, 5000);
  await page.waitForTimeout(500);
  report.panels.push(await state());
  await shot('903-panel-2-bottle.png');
  await A(); await frames(3);
  await A();
  await wait(() => { const s = Intro.state(); return s.phase === 'panel' && s.panel === 2; }, 5000);
  await page.waitForTimeout(500);
  report.panels.push(await state());
  await shot('904-panel-3-dawn.png');
  await A(); await frames(3);
  await A();                            /* fade into the beach */
  const inWake = await wait(() => Game.g.state === 'wake', 6000);
  report.wake.entered = inWake;
  await wait(() => Intro.state().wake > 0.62, 4000);
  await frames(3);
  report.wake.prone = await page.evaluate(() => ({ wake: +Intro.state().wake.toFixed(2), zoom: Game.g.camZoomFx, x: Math.round(Game.g.player.x), y: Math.round(Game.g.player.y), island: (World.islandAt(Game.g.player.x, Game.g.player.y) || {}).name }));
  await shot('905-wake-prone.png');
  await wait(() => Intro.state().wake > 1.35, 4000);
  await frames(3);
  report.wake.kneel = await page.evaluate(() => ({ wake: +Intro.state().wake.toFixed(2), zoom: +(Game.g.camZoomFx || 0).toFixed(2) }));
  await shot('906-wake-kneel.png');
  await wait(() => Intro.state().wake > 2.2, 4000);
  await frames(3);
  report.wake.standing = await page.evaluate(() => ({ wake: +Intro.state().wake.toFixed(2), zoom: +(Game.g.camZoomFx || 0).toFixed(2) }));
  await shot('906b-wake-stand.png');
  const inTalk = await wait(() => Game.g.state === 'extra', 6000);
  report.talk = { opened: inTalk };
  await page.waitForTimeout(600);
  await frames(3);
  report.talk.state = await state();
  report.talk.lines = await page.evaluate(() => { const s = Intro.state(); return { phase: s.phase }; });
  await shot('907-captain-portrait-talk.png');
  /* finish box 1, show box 2, finish box 2, close (extra presses are harmless) */
  for (let i = 0; i < 6; i++) {
    if (await page.evaluate(() => Game.g.state !== 'extra')) break;
    await A(); await page.waitForTimeout(300);
  }
  await frames(6);
  report.talk.after = await page.evaluate(() => ({ state: Game.g.state, phase: Intro.state().phase, bottle: Arc.bottlePos() }));
  await page.waitForTimeout(400);
  await shot('908-bottle-beacon.png');
  /* [A] on the bottle opens McFly's note and clears the beacon */
  const promptText = await page.evaluate(() => { const p = Arc.prompt(); return p ? p.t : null; });
  await A(); await page.waitForTimeout(400);
  report.readState = await page.evaluate(() => Game.g.state);
  report.beacon = await page.evaluate(() => {
    const b = Arc.bottlePos();
    const p = Game.g.player;
    return { bottle: b && { x: Math.round(b.x), y: Math.round(b.y), done: !!b.done }, player: { x: Math.round(p.x), y: Math.round(p.y) }, dist: b ? Math.round(Math.hypot(b.x - p.x, b.y - p.y)) : -1, state: Game.g.state };
  });
  report.beacon.prompt = promptText;
  await shot('910-bottle-note.png');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  report.beacon.afterRead = await page.evaluate(() => ({ state: Game.g.state, done: !!Arc.bottlePos().done }));

  /* SKIP: a fresh run, START must jump cleanly to the beach */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks.length > 0, null, { timeout: 45000 });
  await frames(6);
  await page.evaluate(() => { Game.g.titleSel = (Game.g.titleRows || []).findIndex(r => r.act === 'new'); });
  await frames(3);
  await A();
  await wait(() => Game.g.state === 'pirates', 5000);
  await A();
  await wait(() => Game.g.state === 'intro', 5000);
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  const skipped = await wait(() => Game.g.state === 'wake' || Game.g.state === 'play' || Game.g.state === 'extra', 6000);
  await page.waitForTimeout(300);
  report.skip = { skipped, state: await state() };
  await shot('909-skip-to-beach.png');

  fs.writeFileSync(path.join(OUT, 'verify-intro-report.json'), JSON.stringify(report, null, 1));
  console.log('STARTED', JSON.stringify(report.started));
  console.log('LOOK', JSON.stringify(report.look));
  console.log('PANELS', JSON.stringify(report.panels));
  console.log('WAKE', JSON.stringify(report.wake));
  console.log('TALK', JSON.stringify(report.talk));
  console.log('BEACON', JSON.stringify(report.beacon));
  console.log('SKIP', JSON.stringify(report.skip));
  console.log('shots', shots.length, 'errors', report.errors.length ? report.errors : 'none');
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
