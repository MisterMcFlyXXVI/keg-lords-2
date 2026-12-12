/* Keg Lords art-pass verification: duels, riddles, stages, naval HUD, landmarks, portraits and UI. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const URL = 'http://127.0.0.1:3000/';
const OUT = __dirname;
const R = { shots: [], errors: [], notes: {} };
function shot(page, name) {
  return page.evaluate(() => document.getElementById('screen').toDataURL('image/png')).then(b64 => {
    fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64'));
    R.shots.push(name);
  });
}
const wait = (page, ms) => page.waitForTimeout(ms);
async function main() {
  const look = { name: 'SALT VANE', skin: ['#6b4a3a', '#8a6248', '#c99a72', '#e8c09a'], hair: ['#2b1a10', '#3a2318', '#5a3a24', '#7a5234'], rag: ['#3a1f5a', '#a4161a', '#e8c13a', '#fff2b0'], hat: ['#1b263b', '#2a3a52', '#3a4e6a', '#f9c74f'], p: { hat: 0, beard: 2, patch: 1, scar: 1 } };
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
  page.on('pageerror', e => R.errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/manifest/.test(m.text())) R.errors.push('CONSOLE ' + m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(l => { localStorage.setItem('keg_lords.look', JSON.stringify(l)); localStorage.removeItem('keg_lords.save'); }, look);
  await page.reload({ waitUntil: 'networkidle' });
  await wait(page, 900);
  await page.evaluate(() => { Game.newGame(); });
  await wait(page, 500);
  R.notes.look = await page.evaluate(() => Pirate.look());
  R.notes.voyage = await page.evaluate(() => {
    try { return { sv: Crew.S && Crew.S.voyage && Crew.S.voyage.id, fn: typeof Crew.voyage, active: Crew.S && Crew.S.activeVoyageId, keys: ['voyage', 'voyageById', 'bossFor', 'joinBattle'].map(k => [k, typeof Crew[k]]) }; } catch (e) { return String(e); }
  });
  /* duel */
  await page.evaluate(() => Extras.open('storyduel'));
  await wait(page, 450); await shot(page, 'art-01-duel-idle.png');
  await wait(page, 2050); await shot(page, 'art-02-duel-telegraph.png');
  await wait(page, 520); await shot(page, 'art-03-duel-strike.png');
  await page.evaluate(() => Extras.close());
  /* riddle */
  await page.evaluate(() => Extras.open('storypuzzle', { k: 'grave' }));
  await wait(page, 450); await shot(page, 'art-04-riddle.png');
  await page.evaluate(() => Extras.close());
  /* story log */
  await page.evaluate(() => Extras.openHub(6));
  await wait(page, 450); await shot(page, 'art-05-story-log.png');
  await page.evaluate(() => Extras.close());
  /* portraits */
  await page.evaluate(() => { try { Portraits.say('larinna', ['THE TIDE BRINGS TALES, CAPTAIN. AND A BOTTLE OR TWO.'], null, {}); } catch (e) { window.__pe = e.message; } });
  await wait(page, 700); await shot(page, 'art-06-portrait-larinna.png');
  await page.evaluate(() => { Extras.close(); Portraits.say('humphrey', ['GOLD IS A LANGUAGE, CAPTAIN. SPEAK IT LOUDLY.'], null, {}); });
  await wait(page, 700); await shot(page, 'art-06b-portrait-humphrey.png');
  await page.evaluate(() => { Extras.close(); Portraits.say('flameheart', ['THE FLAME REMEMBERS EVERY HULL THAT RAN.'], null, {}); });
  await wait(page, 700); await shot(page, 'art-06c-portrait-flameheart.png');
  await page.evaluate(() => Extras.close());
  /* stage encounters */
  await page.evaluate(() => { Game.g.state = 'stage'; Stages.open('hoarders'); });
  await wait(page, 900); await shot(page, 'art-07-stage-hoarders.png');
  await page.evaluate(() => { Stages.close(); Game.g.state = 'stage'; Stages.open('merchant'); });
  await wait(page, 900); await shot(page, 'art-08-stage-snakes.png');
  await page.evaluate(() => { Stages.close(); Game.g.state = 'play'; });
  /* screens */
  await page.evaluate(() => { Game.g.state = 'shop'; Game.g.shopCat = 0; });
  await wait(page, 400); await shot(page, 'art-09-shop-ui.png');
  await page.evaluate(() => { Game.g.state = 'crew'; });
  await wait(page, 400); await shot(page, 'art-10-crew-ui.png');
  await page.evaluate(() => { Game.g.state = 'play'; });
  /* landmarks: teleport the live player next to each */
  const spots = [
    ['art-11-galleon-wreck.png', 'gal_hull', 0, 100, 0.7],
    ['art-12-sanctuary-arch.png', 'sanct_arch', 0, 80, 0.7],
    ['art-13-golden-palms.png', 'gold_palm', 100, 90, 0.8],
    ['art-14-k11-spires.png', 'kl_spire', 100, 100, 0.45]
  ];
  for (const s of spots) {
    const pos = await page.evaluate(([name, dx, dy, z]) => {
      const lm = name === 'gal_hull' ? World.props.find(p => p.art === 'gal_tavern' || p.art === 'gal_hull') : World.props.find(p => p.type === name); if (!lm) return null;
      const x = lm.x - dx, y = lm.y + dy;
      Game.g.state = 'play'; Game.g.camZoomFx = z; Game.g.player.x = x; Game.g.player.y = y; Game.g.lastSafe = { x: x, y: y }; Game.g.cam.x = x; Game.g.cam.y = y; Game.g.toasts = [];
      return [Math.round(lm.x), Math.round(lm.y)];
    }, [s[1], s[2], s[3], s[4]]);
    R.notes[s[0]] = pos;
    await wait(page, 750); await shot(page, s[0]);
  }
  await page.evaluate(() => { Game.g.camZoomFx = null; Game.g.toasts = []; });
  /* tavern close-up: stained glass and carved beams */
  await page.evaluate(() => { Game.g.player.x = 3296; Game.g.player.y = 3406; Game.g.lastSafe = { x: 3296, y: 3406 }; Game.g.state = 'play'; Game.g.toasts = []; });
  await wait(page, 600); await shot(page, 'art-14b-sea-dog-tavern.png');
  /* battle: try the live voyage, skip cleanly if none */
  const b = await page.evaluate(() => {
    try {
      const v = Crew.startVoyage('merrick', 'hoarders');
      if (!v) return 'no voyage';
      Game.g.state = 'battle';
      return Battle.open(v.id) ? 'open ' + v.id : 'no voyage by id';
    } catch (e) { return 'ERR ' + e.message; }
  });
  R.notes.battle = b;
  if (b.indexOf('open') === 0) { await wait(page, 5200); await shot(page, 'art-15-naval-hud.png'); await page.evaluate(() => { Battle.close(); Game.g.state = 'play'; }); }
  R.errors.push(...await page.evaluate(() => window.__errors || []));
  fs.writeFileSync(path.join(OUT, 'art-report.json'), JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 2));
  await browser.close();
}
main().catch(e => { console.error('FATAL', e); process.exit(1); });
