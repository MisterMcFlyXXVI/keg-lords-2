/* Keg Lords — tactical naval battle captures + guide checks.
 * Boots the real game shell in headless Chromium at 844x390 and 390x844, drives
 * the live Battle state through window.Battle._debug / Battle.dbg() (deterministic
 * freeze + step), captures real rendered frames into verify_shots/battle-rework/
 * and verify_shots/battle-guides/, and writes a JSON report with touch + anchoring checks.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const REWORK = path.join(SHOTS, 'battle-rework');
const GUIDES = path.join(SHOTS, 'battle-guides');
const REPORT_PATH = path.join(REWORK, 'report.json');
const VIEWS = [
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 },
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 }
];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};
function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/') rel = '/index.html';
      const abs = path.resolve(ROOT, '.' + rel);
      if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) { res.writeHead(403); res.end('forbidden'); return; }
      fs.stat(abs, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end('server error'); }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port }));
  });
}
function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
  if (exe) opts.executablePath = exe;
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') });
  return opts;
}

async function runView(browser, view, baseUrl, rec) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const shot = async (dir, name) => {
    const file = view.name + '-' + name + '.png';
    await page.waitForTimeout(70);   /* let a render frame paint the frozen state */
    await page.screenshot({ path: path.join(dir, file), fullPage: false });
    rec.shots.push(path.relative(ROOT, path.join(dir, file)).replace(/\\/g, '/'));
    return file;
  };
  const dbg = () => page.evaluate(() => Battle.dbg());
  const freeze = () => page.evaluate(() => { Battle._debug.freeze(true); });
  const step = (n, dt) => page.evaluate(([n, dt]) => Battle._debug.step(n, dt), [n, dt === undefined ? 1 / 60 : dt]);

  await page.goto(baseUrl + '/', { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
  await page.waitForTimeout(400);
  rec.views.push({ name: view.name });
  const checkStart = rec.checks.length;

  /* ---------- battle-rework captures ---------- */
  // 1. Megalodon fin-lock telegraph (submerge, 1.5s warning lane)
  await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'submerge', station: 'starboard', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'submerge', bossT: 0.55, megLane: 0, station: 'starboard', aim: 0, ammo: 'iron', clearTimers: true });
    Battle._debug.step(4);
  });
  await shot(REWORK, 'megalodon-telegraph');
  const megTele = await dbg();
  rec.checks.push({ name: 'megalodon submerge telegraph lane + countdown + BRACE cue', ok: megTele.bossPhase === 'submerge' && megTele.megLane === 0 && megTele.telegraph && megTele.telegraph.type === 'meg-submerge' && /BRACE \[B\]|BRACED/.test(megTele.telegraph.cue || ''), detail: JSON.stringify(megTele.telegraph) });

  // 2. Megalodon charge (jaw wide open, aim lane)
  await page.evaluate(() => {
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.22, megLane: 1, aim: 1, ammo: 'iron', station: 'port', clearTimers: true });
    Battle._debug.step(2);
  });
  await shot(REWORK, 'megalodon-charge-jaw');
  const megCharge = await dbg();
  rec.checks.push({ name: 'megalodon breach charge jaw telegraph', ok: megCharge.bossPhase === 'charge' && megCharge.telegraph && megCharge.telegraph.type === 'meg-charge' && /JAW OPEN/.test(megCharge.telegraph.label || ''), detail: JSON.stringify(megCharge.telegraph) });

  // 3. Megalodon jaw-interrupt: Cannon Shot into the open jaw -> hitstop + stagger stun + belly open
  await page.evaluate(() => {
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.18, megLane: 1, aim: 1, ammo: 'iron', station: 'port', clearTimers: true });
    Battle._debug.fire();
  });
  await shot(REWORK, 'megalodon-jaw-interrupt');
  const megHit = await dbg();
  rec.checks.push({
    name: 'Megalodon jaw interrupt staggers, opens belly and sets ~40ms hitstop',
    ok: megHit.bossPhase === 'stunned' && megHit.stun > 0.5 && megHit.bellyT > 0.5 && megHit.hitStopMs >= 35 && megHit.hitStopMs <= 45 && megHit.lastResult && /JAW CRIT|INTERRUPTED/.test(megHit.lastResult.kind || '') && megHit.lastResult.interrupt === true,
    detail: JSON.stringify({ phase: megHit.bossPhase, stun: megHit.stun, bellyT: megHit.bellyT, hitStopMs: megHit.hitStopMs, result: megHit.lastResult })
  });

  // 4. Megalodon miss + Brace counter: unbraced 20, braced 10 (deterministic steps)
  const braceRes = await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'submerge', station: 'port', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'submerge', bossT: 1.49, megLane: 2, aim: 0, braceT: 0, clearTimers: true });
    const before = Battle.dbg().hullHp;
    Battle._debug.step(3);
    Battle._debug.step(75);
    const afterUnbraced = Battle.dbg().hullHp;
    Battle._debug.start('megalodon', { bossPhase: 'submerge', station: 'port', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'submerge', bossT: 1.49, megLane: 2, aim: 0, braceT: 0, clearTimers: true });
    Battle._debug.step(3);
    Battle._debug.step(62);
    const midPhase = Battle.dbg().bossPhase;
    Battle._debug.brace();
    const bracedFlag = Battle.dbg().braceT > 0;
    Battle._debug.step(14);
    const afterBraced = Battle.dbg().hullHp;
    return { before: before, afterUnbraced: afterUnbraced, midPhase: midPhase, bracedFlag: bracedFlag, afterBraced: afterBraced };
  });
  rec.checks.push({
    name: 'Megalodon missed breach: unbraced loses full hull, Brace halves hull damage',
    ok: (braceRes.before - braceRes.afterUnbraced === 20) && braceRes.bracedFlag === true && (braceRes.before - braceRes.afterBraced === 10),
    detail: JSON.stringify(braceRes)
  });

  // 5. Blunderbomb jaw interrupt
  const blunderJaw = await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'charge', station: 'port', aim: 1, ammo: 'blunder' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.15, megLane: 0, aim: 2, ammo: 'blunder', clearTimers: true });
    Battle._debug.step(1);
    Battle._debug.fire();
    return Battle.dbg();
  });
  rec.checks.push({ name: 'Blunderbomb interrupts a Megalodon charge', ok: blunderJaw.bossPhase === 'stunned' && blunderJaw.lastResult && blunderJaw.lastResult.interrupt === true, detail: JSON.stringify(blunderJaw.lastResult) });

  // 6. Kraken tentacle curl telegraph
  await page.evaluate(() => {
    Battle._debug.start('kraken', { bossPhase: 'wrap', station: 'starboard', aim: 2, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'wrap', bossT: 0.4, station: 'starboard', aim: 2, ammo: 'iron', clearTimers: true, tentacles: [{ up: 0.75, slam: false }, { up: 0.92, slam: false }, { up: 0.95, slam: true }] });
    Battle._debug.step(2);
  });
  await shot(REWORK, 'kraken-tentacle-telegraph');
  const krak = await dbg();
  rec.checks.push({ name: 'Kraken curl telegraph shows raised slam tentacle timing ring', ok: krak.bossType === 'kraken' && krak.tentacles && krak.tentacles.some((t) => t.slam && !t.down) && krak.telegraph && krak.telegraph.type === 'kraken-wrap', detail: JSON.stringify(krak.telegraph) });

  // 7. Kraken sever stun with cannon
  const krakCut = await page.evaluate(() => {
    Battle._debug.pose({ bossPhase: 'wrap', bossT: 0.3, aim: 2, ammo: 'iron', clearTimers: true, tentacles: [{ up: 0.7, slam: false }, { up: 0.8, slam: false }, { up: 0.95, slam: true }] });
    Battle._debug.step(1);
    Battle._debug.fire();
    return Battle.dbg();
  });
  rec.checks.push({ name: 'Severing raised Kraken tentacle stuns it + 40ms hitstop', ok: krakCut.stun >= 1.0 && krakCut.tentacles[2].down === true && krakCut.hitStopMs >= 35 && krakCut.hitStopMs <= 45 && /SEVERED/.test((krakCut.lastResult || {}).kind || ''), detail: JSON.stringify({ stun: krakCut.stun, hitStopMs: krakCut.hitStopMs, t: krakCut.tentacles[2], res: krakCut.lastResult }) });

  // 8. Kraken chainshot pin
  await page.evaluate(() => {
    Battle._debug.start('kraken', { bossPhase: 'wrap', station: 'starboard', aim: 2, ammo: 'chain' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'wrap', bossT: 0.35, station: 'starboard', aim: 2, ammo: 'chain', clearTimers: true, tentacles: [{ up: 0.7, slam: false }, { up: 0.85, slam: false }, { up: 0.95, slam: true }] });
    Battle._debug.step(1);
    Battle._debug.fire();
    Battle._debug.step(1);
  });
  await shot(REWORK, 'kraken-chainshot-pinned');
  const krakPin = await dbg();
  rec.checks.push({ name: 'Chainshot pins raised Kraken slam tentacle for the bind duration', ok: krakPin.tentacles && krakPin.tentacles[2].down === false && krakPin.tentacles[2].pinned === true && krakPin.ammo && krakPin.ammo.bound > 0 && /PINNED/.test(krakPin.telegraph && krakPin.telegraph.label || ''), detail: JSON.stringify({ t: krakPin.tentacles && krakPin.tentacles[2], bound: krakPin.ammo && krakPin.ammo.bound, tele: krakPin.telegraph }) });

  // 9. Skeleton Sloop volley telegraph (green muzzle flash + incoming lane)
  await page.evaluate(() => {
    Battle._debug.start('skelly_sloop', { bossPhase: 'fuse', station: 'port', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'fuse', bossT: 0.55, fuse: 0.55, volleyLane: 0, station: 'port', aim: 0, ammo: 'iron', clearTimers: true });
    Battle._debug.step(1);
  });
  await shot(REWORK, 'sloop-volley-telegraph');
  const sloopTele = await dbg();
  rec.checks.push({ name: 'Skeleton Sloop fuse telegraph shows volley lane + BRACE cue', ok: sloopTele.bossType === 'skelly_sloop' && sloopTele.bossPhase === 'fuse' && sloopTele.volleyLane === 0 && sloopTele.telegraph && sloopTele.telegraph.type === 'sloop-fuse' && /VOLLEY PORT/.test(sloopTele.telegraph.label || ''), detail: JSON.stringify(sloopTele.telegraph) });

  // 10. Chainshot snags masts during fuse
  const sloopSnag = await page.evaluate(() => {
    Battle._debug.pose({ bossPhase: 'fuse', bossT: 0.3, fuse: 0.3, volleyLane: 0, aim: 0, ammo: 'chain', clearTimers: true });
    Battle._debug.step(1);
    Battle._debug.fire();
    return Battle.dbg();
  });
  rec.checks.push({ name: 'Chainshot during fuse snags mast and cancels volley', ok: sloopSnag.bossPhase === 'idle' && sloopSnag.ammo && sloopSnag.ammo.bound > 0 && /MAST SNAG/.test((sloopSnag.lastResult || {}).kind || ''), detail: JSON.stringify({ phase: sloopSnag.bossPhase, bound: sloopSnag.ammo && sloopSnag.ammo.bound, res: sloopSnag.lastResult }) });

  // 11. Alternating volley lanes: first 0, second 2, third 1
  const lanes = await page.evaluate(() => {
    Battle._debug.start('skelly_sloop', { bossPhase: 'idle', station: 'port', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    const out = [];
    for (let i = 0; i < 3; i++) { Battle._debug.pose({ bossPhase: 'idle', bossT: 2.1, fuse: 0, clearTimers: true }); Battle._debug.step(12); out.push(Battle.dbg().volleyLane); }
    return { out: out, count: Battle.dbg().volleyCount };
  });
  rec.checks.push({ name: 'Skeleton Sloop alternates volley lanes', ok: lanes.out.join(',') === '0,2,1', detail: JSON.stringify(lanes) });

  // 12. Ammo switch capture (firebomb loaded; HUD strip + fire guide ring)
  await page.evaluate(() => {
    Battle._debug.start('skelly_sloop', { bossPhase: 'idle', station: 'port', aim: 1, ammo: 'fire' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'idle', bossT: 0.2, station: 'port', aim: 1, ammo: 'fire', clearTimers: true });
    Battle._debug.step(1);
  });
  await shot(REWORK, 'ammo-switch-firebomb');
  const ammoD = await dbg();
  rec.checks.push({ name: 'Ammo switch loads Firebomb with scorch guide readout', ok: ammoD.ammo && ammoD.ammo.cur === 'fire' && ammoD.guide && ammoD.guide.ammo && ammoD.guide.ammo.id === 'fire' && /SCORCH/.test(ammoD.guide.ammo.guide || ''), detail: JSON.stringify({ cur: ammoD.ammo && ammoD.ammo.cur, ammo: ammoD.guide && ammoD.guide.ammo }) });

  // 13. Firebomb DoT cleared on Battle.open()/Ammo.reset()
  const fireClear = await page.evaluate(() => {
    Battle._debug.pose({ ammo: 'fire', clearTimers: true });
    Ammo.resolve(20, false);
    const burning0 = Ammo.burning();
    Battle._debug.start('megalodon', { bossPhase: 'circle', station: 'port', aim: 1, ammo: 'iron' });
    return { burning0: burning0, burning1: Ammo.burning(), stock: Ammo.dbg().stock };
  });
  rec.checks.push({ name: 'Firebomb burn is cleared on Battle.open() while stock is kept', ok: fireClear.burning0 === true && fireClear.burning1 === false && fireClear.stock.fire >= 0, detail: JSON.stringify(fireClear) });

  // 14. Reload sweet-spot + jitter rhythm
  const rhythm = await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'circle', station: 'port', aim: 1, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'circle', bossT: 0.2, clearTimers: true, reload: 0, reloadMax: 0 });
    Battle._debug.fire();
    const afterShot = Battle.dbg();
    Battle._debug.fire(); // spam too early -> jitter, no shot
    const spam = Battle.dbg();
    const rm = spam.reloadMax;
    Battle._debug.pose({ reload: rm * 0.2, reloadMax: rm });
    const sweet = Battle.dbg().sweet;
    Battle._debug.fire(); // clean sweet-spot press -> instant snap reload + crit waterline shot
    const fired = Battle.dbg();
    return { afterShot: afterShot.reload, spamReload: spam.reload, jitterCount: spam.jitterCount, sweet: sweet, reloadAfterSnap: fired.reload, sweetCount: fired.sweetCount, last: fired.lastResult };
  });
  rec.checks.push({ name: 'Sweet-spot reload snaps and crits; early spam adds jitter', ok: rhythm.afterShot > 0 && rhythm.spamReload > rhythm.afterShot && rhythm.jitterCount >= 1 && rhythm.sweet === true && rhythm.sweetCount === 1 && rhythm.reloadAfterSnap > 0 && rhythm.last && rhythm.last.sweet === true && rhythm.last.crit === true, detail: JSON.stringify(rhythm) });

  // 15. [K] keg 250 AoE stagger + clears charge (bossHp 400 so the fight stays live)
  const kegRes = await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'charge', station: 'port', aim: 0, ammo: 'iron', bossHp: 400 });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.2, megLane: 0, aim: 0, clearTimers: true });
    Battle._debug.keg(1);
    const before = Battle.dbg().bossHp;
    const ok = Battle.kegBlast();
    const after = Battle.dbg();
    return { ok, before, afterHp: after.bossHp, phase: after.bossPhase, stun: after.stun, hitStopMs: after.hitStopMs, res: after.lastResult };
  });
  rec.checks.push({ name: '[K] FIRE KEG 250 AoE staggers Megalodon charge', ok: kegRes.ok === true && kegRes.before - kegRes.afterHp === 250 && kegRes.phase === 'stunned' && kegRes.stun >= 1 && kegRes.hitStopMs >= 35 && kegRes.hitStopMs <= 45, detail: JSON.stringify(kegRes) });

  // 16. Touch hotspots >= 44x44 CSS px and clear of D-pad / A-B safe zones (fresh live fight)
  await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'circle', station: 'port', aim: 1, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'circle', bossT: 0.2, station: 'port', aim: 1, clearTimers: true });
    Battle._debug.step(1);
  });
  await page.waitForTimeout(80);
  const touch = await page.evaluate(() => {
    const scr = document.getElementById('screen');
    const sr = scr.getBoundingClientRect();
    /* scene-local hit coords sit inside the full logical viewport buffer: add ox/oy once */
    const ox = Battle.B.ox || 0, oy = Battle.B.oy || 0;
    const sx = sr.width / Viewport.w, sy = sr.height / Viewport.h;
    const info = Battle.info();
    function box(id) {
      const el = document.getElementById(id); if (!el) return null;
      if (getComputedStyle(el).display === 'none') return null;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null;
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }
    const pads = [box('dpad'), box('abtns')].filter(Boolean);
    function overlaps(a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; }
    let minW = 999, minH = 999, overlapsPad = 0;
    for (const h of info.barHits || []) {
      minW = Math.min(minW, h.w * sx); minH = Math.min(minH, h.h * sy);
      const abs = { l: sr.left + (h.x + ox) * sx, t: sr.top + (h.y + oy) * sy, r: sr.left + (h.x + ox + h.w) * sx, b: sr.top + (h.y + oy + h.h) * sy };
      for (const p of pads) if (overlaps(abs, p)) overlapsPad++;
    }
    return { minW: +minW.toFixed(1), minH: +minH.toFixed(1), overlapsPad: overlapsPad, pads: pads.length, vw: Viewport.w, vh: Viewport.h, ox: ox, oy: oy, barHits: (info.barHits || []).length, hits: (info.barHits || []).map((h) => ({ act: h.act, w: h.w, h: h.h })) };
  });
  rec.checks.push({ name: 'Battle touch hotspots >= 44x44 CSS px and clear of D-pad / A-B zones', ok: touch.barHits > 0 && touch.minW >= 44 && touch.minH >= 44 && touch.overlapsPad === 0, detail: JSON.stringify(touch) });

  /* ---------- battle-guides captures + station anchoring checks ---------- */
  rec.guides = {};
  const anchor = await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'circle', station: 'port', aim: 1, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'circle', bossT: 0.2, station: 'port', aim: 1, ammo: 'iron', clearTimers: true });
    Battle._debug.step(50);   // settle camera to the port offset
    const camPort = Math.round(Battle.B.camX || 0);
    const port = Battle._debug.origin('port');
    const center = Battle._debug.origin('center');
    const starboard = Battle._debug.origin('starboard');
    const gp = Battle._debug.guide();
    Battle._debug.pose({ station: 'starboard', aim: 1 });
    Battle._debug.step(70);   // settle camera to the starboard offset
    const camStbd = Math.round(Battle.B.camX || 0);
    const stbdOrigin = Battle._debug.origin('starboard');
    const gs = Battle._debug.guide();
    return { camPort: camPort, camStbd: camStbd, port: port, center: center, starboard: starboard, stbdOrigin: stbdOrigin, targetPort: gp.target, targetStbd: gs.target };
  });
  const anchorOk = anchor.port.x === 240 + anchor.camPort - 66 && anchor.starboard.x === 240 + anchor.camPort + 66 && anchor.center.x === 240 + anchor.camPort
    && anchor.targetPort.x === 240 + anchor.camPort && (anchor.port.x + anchor.starboard.x === 2 * (240 + anchor.camPort)) && anchor.port.y === anchor.starboard.y
    && anchor.stbdOrigin.x === 240 + anchor.camStbd + 66 && anchor.targetStbd.x === 240 + anchor.camStbd && anchor.camPort !== anchor.camStbd;
  rec.guides.anchor = { ok: anchorOk, detail: anchor };
  rec.checks.push({ name: 'Station origins mirror around centreline and include camera once (no double offset)', ok: anchorOk, detail: JSON.stringify(anchor) });

  const guideCases = [
    { name: 'guide-iron-port', boss: 'megalodon', bossPhase: 'circle', station: 'port', aim: 0, ammo: 'iron', prep: { bossPhase: 'circle', bossT: 0.2, reload: 0.12, reloadMax: 0.5 } },
    { name: 'guide-chain-starboard', boss: 'skelly_sloop', bossPhase: 'fuse', station: 'starboard', aim: 2, ammo: 'chain', prep: { bossPhase: 'fuse', bossT: 0.4, fuse: 0.4, volleyLane: 2 } },
    { name: 'guide-fire-port', boss: 'kraken', bossPhase: 'idle', station: 'port', aim: 2, ammo: 'fire', prep: { bossPhase: 'idle', bossT: 0.2, tentacles: [{ up: 0.4, slam: false }, { up: 0.4, slam: false }, { up: 0.4, slam: true }] } },
    { name: 'guide-blunder-jaw-window', boss: 'megalodon', bossPhase: 'charge', station: 'starboard', aim: 1, ammo: 'blunder', prep: { bossPhase: 'charge', bossT: 0.2, megLane: 1 } },
    { name: 'guide-keg-blast', boss: 'megalodon', bossPhase: 'charge', station: 'port', aim: 0, ammo: 'iron', prep: { bossPhase: 'charge', bossT: 0.2, megLane: 0 }, keg: 1 }
  ];
  for (const c of guideCases) {
    await page.evaluate((c) => {
      Battle._debug.start(c.boss, { bossPhase: c.bossPhase, station: c.station, aim: c.aim, ammo: c.ammo });
      Battle._debug.freeze(true);
      const p = Object.assign({ station: c.station, aim: c.aim, ammo: c.ammo, clearTimers: true }, c.prep);
      Battle._debug.pose(p);
      Battle._debug.step(2);
      if (c.keg && Arc.addKeg) Arc.addKeg(1);
      if (c.name === 'guide-iron-port') { Battle._debug.pose({ reload: 0.12, reloadMax: 0.5, sweetCrit: true }); }
    }, c);
    await shot(GUIDES, c.name);
    const gd = await dbg();
    const want = { iron: /HULL PIP/, chain: /MAST LOCK/, fire: /SCORCH 15/, blunder: /BLAST 20/ }[c.ammo];
    const camNow = await page.evaluate(() => Math.round(Battle.B.camX || 0));
    rec.guides[c.name] = { guide: gd.guide, telegraph: gd.telegraph, sweet: gd.sweet, ammo: gd.ammo && gd.ammo.cur };
    rec.checks.push({
      name: 'guide ' + c.name + ': station-anchored guide + ammo readout',
      ok: !!(gd.guide && gd.guide.station === c.station && gd.guide.ammo && gd.guide.ammo.id === c.ammo && want.test(gd.guide.ammo.guide || '') && Math.round(gd.guide.target.x) === 240 + camNow),
      detail: JSON.stringify({ station: gd.guide && gd.guide.station, origin: gd.guide && gd.guide.origin, target: gd.guide && gd.guide.target, lead: gd.guide && gd.guide.lead, cam: camNow, ammo: gd.guide && gd.guide.ammo, readout: gd.guide && gd.guide.ammo && gd.guide.ammo.guide })
    });
    if (c.name === 'guide-blunder-jaw-window') {
      rec.checks.push({ name: 'Blunderbomb guide highlights inside Megalodon jaw window', ok: gd.guide && gd.guide.window === true && gd.guide.jawWindow === true, detail: JSON.stringify({ window: gd.guide && gd.guide.window, jaw: gd.guide && gd.guide.jawWindow }) });
    }
    if (c.name === 'guide-keg-blast') {
      const kegs = await page.evaluate(() => Arc.kegs());
      rec.checks.push({ name: 'Keg ring cue present with a keg in the nest', ok: kegs > 0, detail: 'kegs=' + kegs });
    }
  }
  // centre release point guide capture
  await page.evaluate(() => {
    Battle._debug.pose({ station: 'center', aim: 1, ammo: 'iron', bossPhase: 'circle', bossT: 0.2, clearTimers: true });
    Battle._debug.step(60);
  });
  await shot(GUIDES, 'guide-center-release');
  const centerG = await dbg();
  const camC = await page.evaluate(() => Math.round(Battle.B.camX || 0));
  rec.checks.push({ name: 'Centre station guide anchored to keg/harpoon release point', ok: centerG.guide && centerG.guide.station === 'center' && centerG.guide.mirror === 0 && centerG.guide.origin.x === 240 + camC, detail: JSON.stringify({ origin: centerG.guide && centerG.guide.origin, cam: camC }) });

  rec.finalDbg = await dbg();
  for (let i = checkStart; i < rec.checks.length; i++) rec.checks[i].name = view.name + ' ' + rec.checks[i].name;
  await context.close();
}

const serverInfo = await startServer();
fs.mkdirSync(REWORK, { recursive: true });
fs.mkdirSync(GUIDES, { recursive: true });
const rec = { when: new Date().toISOString(), views: [], shots: [], checks: [], errors: { page: [], console: [], http: [] }, guides: {} };
const browser = await chromium.launch(launchOptions());
let failed = 0;
try {
  for (const view of VIEWS) {
    console.log('capture ' + view.name + ' ...');
    await runView(browser, view, serverInfo.url, rec);
  }
} catch (e) {
  rec.errors.page.push('harness: ' + String((e && e.stack) || e));
  console.error(e);
} finally {
  await browser.close();
  serverInfo.server.close();
}
const uniq = rec.checks.slice();
for (const c of uniq) {
  const ok = c.ok === true;
  if (!ok) failed++;
  console.log((ok ? '  [ok]   ' : '  [FAIL] ') + c.name + (c.detail ? ' :: ' + c.detail.slice(0, 150) : ''));
}
rec.ok = failed === 0 && rec.errors.page.length === 0 && rec.errors.console.length === 0 && rec.errors.http.length === 0;
rec.failed = failed;
fs.writeFileSync(REPORT_PATH, JSON.stringify(rec, null, 2));
console.log('\nCAPTURE ' + (rec.ok ? 'PASSED' : 'FAILED') + ' :: checks=' + uniq.length + ' failed=' + failed + ' shots=' + rec.shots.length + ' -> ' + path.relative(ROOT, REPORT_PATH));
if (!rec.ok) {
  console.log('errors', JSON.stringify(rec.errors));
  process.exit(1);
}
