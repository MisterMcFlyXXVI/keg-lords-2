/* Sword/gun parity + tandem weave capture runner.
   Usage: LD_LIBRARY_PATH=... node verify_shots/sword-gun-tandem/capture.mjs [844|390|all] */
import { startServer, launch } from '../gamer-audit/_lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/chats/07fea185ea872451dad10f01';
const OUT = path.join(ROOT, 'verify_shots', 'sword-gun-tandem');
const VIEWS = {
  '844': { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 },
  '390': { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 }
};
const pickArg = process.argv[2] || 'all';
const list = pickArg === 'all' ? ['844', '390'] : [pickArg];
fs.mkdirSync(OUT, { recursive: true });
const repFile = path.join(OUT, 'capture.json');
const report = fs.existsSync(repFile) ? JSON.parse(fs.readFileSync(repFile, 'utf8')) : { views: {} };

const srv = await startServer();
const browser = await launch();

async function runView(view) {
  const rec = report.views[view.short] = { name: view.name, shots: [], info: {}, errors: { page: [], console: [] } };
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.message) || e).slice(0, 240)));
  page.on('console', (m) => { if (m.type() === 'error') rec.errors.console.push(m.text().slice(0, 200)); });
  const sleep = (ms) => page.waitForTimeout(ms);
  const P = view.short;
  const snap = async (name) => { const file = `sh-${P}-${name}.png`; await page.screenshot({ path: path.join(OUT, file), fullPage: false }); rec.shots.push(file); return file; };
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 20000 });
  const step = async (name, fn) => { try { await fn(); } catch (e) { rec.info['err_' + name] = String(e.message || e).slice(0, 220); console.log('ERR ' + P + ' ' + name + ' :: ' + String(e.message || e).slice(0, 160)); } };

  await page.goto(srv.url + '/?tandem=' + P, { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title' && Game.g.hotspots && Game.g.hotspots.length > 0, null, 120000);
  await sleep(400);

  /* 1. Weaponsmith SWORDS tab: tab row, rack rows, blade preview card */
  await step('sword-shop', async () => {
    await page.evaluate(() => { Game.g.state = 'play'; Game.g.mode = 'sail'; Town.open('weapons'); });
    await sleep(600);
    await page.keyboard.press('ArrowRight'); await sleep(350);
    await page.keyboard.press('ArrowDown'); await sleep(120);
    await page.keyboard.press('ArrowDown'); await sleep(120);
    await page.keyboard.press('ArrowDown'); await sleep(320);
    await snap('01-sword-shop');
    rec.info.shop = await page.evaluate(() => {
      const st = Town.STORES.weapons; const t = st.tabs[1];
      return { cur: Extras.current(), tabs: st.tabs.map((x) => x.name), bladeTab: t && t.name, bladeItems: t ? t.items.length : 0, sample: t ? t.items.slice(0, 4).map((i) => i.name || i.label || i.id) : [] };
    });
  });

  /* 2. K-11 Hideout Armory SWORDS mode (blade history rack) */
  await step('sword-armory', async () => {
    await page.evaluate(() => { Extras.close && Extras.current && Extras.current() === 'shop' && Extras.close(); });
    await sleep(250);
    await page.evaluate(() => {
      const owned = ['bosuns_riposte', 'masters_guardbreaker', 'duelists_riposte', 'breachers_riposte', 'admirals_breach_cleaver'];
      owned.forEach((id) => { try { SwordVariants.addOwned(id); } catch (e) { } });
      Armory.open(); Armory.setMode(1);
    });
    await sleep(550);
    await snap('02-sword-armory');
    rec.info.armory = await page.evaluate(() => { const s = Armory.state(); return { context: s.context, mode: s.mode, tab: s.tab, boxes: s.boxes.length, msg: s.msg }; });
    await page.evaluate(() => { Armory.setTab(1); }); await sleep(350);
    await snap('02b-sword-armory-finds');
    await page.evaluate(() => { Armory.close(); if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
    await sleep(250);
  });

  let info0 = null;
  /* 3. Dungeon HUD with blade strip + tandem chip */
  await step('hud', async () => {
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await sleep(200);
    await page.evaluate(() => Dungeon.open({ islandId: 'thieves' }));
    await waitFor(() => Dungeon.active() && Extras.current() === 'dungeon', null, 8000);
    await sleep(500);
    await page.evaluate(() => { const I = Dungeon.info(); const n = I.nodes.find((x) => x.type === 'combat') || I.nodes[0]; if (n) Dungeon.warp(n.id, true); });
    await sleep(900);
    await page.evaluate(() => { Dungeon.slay(); });
    await sleep(350);
    await snap('03-hud-blade');
    const I = await page.evaluate(() => Dungeon.info());
    info0 = I;
    rec.info.hud = { hud: I.hud, hudTap: I.hudTap, hudSwordTap: I.hudSwordTap, sword: I.sword, swordName: I.swordName, swordFamily: I.swordFamily, sw: I.sw, layout: I.layout.mode };
  });

  /* 4. Drop-swap: a displaced blade rests on the floor with its card; pickup swaps and leaves the old one behind */
  await step('drop-swap', async () => {
    const r1 = await page.evaluate(() => { const I = Dungeon.info(); const p = Dungeon.dropSword('bosuns_riposte', I.player.x + 44, I.player.y + 2); return p; });
    await sleep(450);
    await snap('04-drop-swap');
    const mid = await page.evaluate(() => { const I = Dungeon.info(); return { pickups: I.swordPickups, gun: I.gun, sword: I.sword }; });
    await page.evaluate(() => { const I = Dungeon.info(); Dungeon.dropSword('bosuns_riposte', I.player.x + 8, I.player.y + 1); });
    await sleep(900);
    const after = await page.evaluate(() => { const I = Dungeon.info(); return { sword: I.sword, swordVariant: I.swordVariant, swordName: I.swordName, lastDrop: I.lastSwordDrop, pickups: I.swordPickups, owned: I.ownedSwordVariants }; });
    rec.info.dropSwap = { placed: r1, mid, after };
  });

  /* 5. Parry -> riposte -> snap shot weave: orbs ring the player, slash parries, gun fires with trim + refund */
  await step('parry-shot', async () => {
    await page.evaluate(() => {
      const I = Dungeon.info(), p = I.player;
      Dungeon.gvAmmo(2);
      for (let k = 0; k < 5; k++) { const a = k * (Math.PI * 2 / 5) + 0.3; const sx = p.x + Math.cos(a) * 13, sy = (p.y - 3) + Math.sin(a) * 13; Dungeon.enemyShot(sx, sy, -Math.cos(a) * 70, -Math.sin(a) * 70, k % 2 ? '#ffd166' : '#c8a0ff'); }
      Dungeon.swSlash();
    });
    await sleep(40);
    await snap('05-parry');
    await sleep(150);
    const parry = await page.evaluate(() => { const I = Dungeon.info(); return { hp: I.hp, sw: I.sw, orbs: I.shots.length }; });
    await page.evaluate(() => { Dungeon.gvFire(true); });
    await sleep(90);
    await snap('06-parry-shot');
    const shot = await page.evaluate(() => { const I = Dungeon.info(); return { hp: I.hp, ammo: I.ammo, sw: I.sw, playerShots: I.playerShots.length }; });
    rec.info.parryShot = { parry, shot };
  });

  /* 6. Prime -> cleave detonation: stage a primed ring of foes and slash one; the detonation splashes neighbours */
  await step('prime-cleave', async () => {
    await page.evaluate(() => { Dungeon.warp(Dungeon.info().targetId, true); });
    await sleep(260);
    const staged = await page.evaluate(() => {
      const I = Dungeon.info(), p = I.player;
      const a = Dungeon.gvSpawn(p.x + 34, p.y - 6, 40, 'ember'), b = Dungeon.gvSpawn(p.x + 34, p.y + 22, 40, 'frost');
      const st = { burnT: 4, burnDps: 3, chillT: 4, chillSlow: 0.4, soakedT: 4, tarT: 4, markT: 4, markMult: 1.4 };
      Dungeon.swSetStatus(a, st); Dungeon.swSetStatus(b, st);
      return { a, b, before: Dungeon.gvEnemies().filter((e) => e.i === a || e.i === b) };
    });
    await sleep(450);
    await snap('07-prime-cleave-ready');
    const hit = await page.evaluate(([a, b]) => {
      const h = Dungeon.swHit(a, 4, true);
      const I = Dungeon.info();
      return { hit: h, after: I.sw, foes: Dungeon.gvEnemies().filter((e) => e.i === a || e.i === b), hp: I.hp };
    }, [staged.a, staged.b]);
    await sleep(70);
    await snap('08-prime-cleave-detonation');
    rec.info.primeCleave = { staged, hit };
  });

  /* 7. Tandem meter + quick-draw: alternate blade and shot hits to fill the weave meter, finisher opens quick-draw */
  await step('tandem', async () => {
    const build = await page.evaluate(() => {
      const I = Dungeon.info(), p = I.player;
      const out = { steps: [] };
      const i = Dungeon.gvSpawn(p.x - 36, p.y + 2, 80, 'tar');
      Dungeon.gvAmmo(8);
      Dungeon.swHit(i, 1, false); out.steps.push({ after: 'blade', t: Dungeon.info().sw.tandem, chain: Dungeon.info().sw.chain });
      Dungeon.gvHit(i, 'deckhands_iron', 1, 0); out.steps.push({ after: 'gun', t: Dungeon.info().sw.tandem, chain: Dungeon.info().sw.chain });
      Dungeon.swHit(i, 1, false); out.steps.push({ after: 'blade', t: Dungeon.info().sw.tandem, chain: Dungeon.info().sw.chain });
      Dungeon.gvHit(i, 'deckhands_iron', 1, 0); out.steps.push({ after: 'gun', t: Dungeon.info().sw.tandem, chain: Dungeon.info().sw.chain });
      Dungeon.swSetCombo(3); Dungeon.swSlash();
      const I2 = Dungeon.info();
      out.quickT = I2.sw.quickT;
      Dungeon.gvFire(true);
      const I3 = Dungeon.info();
      out.quickShots = I3.sw.quickShots; out.tandemFinishers = I3.sw.tandemFinishers; out.cue = I3.sw.cue; out.tandem = I3.sw.tandem;
      return out;
    });
    await sleep(90);
    await snap('09-hud-tandem-quickdraw');
    rec.info.tandem = build;
  });

  await context.close();
}

try {
  for (const s of list) { console.log('== ' + s + ' =='); await runView(VIEWS[s]); }
} finally {
  await browser.close(); srv.server.close();
}
fs.writeFileSync(repFile, JSON.stringify(report, null, 2));
console.log('done');
process.exit(0);
