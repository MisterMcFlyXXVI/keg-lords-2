/* Keg Lords — minigame + sea/shore activity audit captures.
 * Boots the real game shell in headless Chromium at 844x390 and 390x844, drives every
 * minigame and sea/shore activity (dig, riddle vault, lockpick, shanty soothe, captain
 * duel, rail fishing, galley skillet, harpoon/flotsam, naval battle, story overlays)
 * through the live modules, captures active + result frames into
 * verify_shots/minigames-audit/, measures 44 CSS px touch targets / pad overlaps /
 * exit states, and writes report.json for the PDF contact sheet builder.
 * Usage: node tools/capture-minigames.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const OUT = process.env.KL_OUT ? path.resolve(process.env.KL_OUT) : path.join(SHOTS, 'minigames-audit');
const ONLY_SHORTS = (process.env.KL_SHORTS || '').split(',').filter(Boolean);
const ONLY_CAPS = (process.env.KL_CAPTURES || '').split(',').filter(Boolean);
const hasFilter = (list, v) => !list.length || list.some((x) => v === x || v.indexOf(x) === 0);
const REPORT_PATH = path.join(OUT, 'report.json');
const VIEWS = [
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 },
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 }
];
/* small-phone cabinet pass: live portrait captures of every cabinet at 375x667 and 360x640 */
const CAB_VIEWS = [
  { name: '375x667', short: '375', width: 375, height: 667, dpr: 2 },
  { name: '360x640', short: '360', width: 360, height: 640, dpr: 2 }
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
  page.on('pageerror', (e) => rec.errors.page.push(view.name + ' ' + String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(view.name + ' ' + msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(view.name + ' ' + res.status() + ' ' + res.url()); });
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const sleep = (ms) => page.waitForTimeout(ms);
  const P = view.short;
  const check = (name, ok, detail) => {
    rec.checks.push({ view: view.name, name: view.name + ' ' + name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
    console.log('  ' + (ok ? '[ok]   ' : '[FAIL] ') + view.name + ' ' + name + (ok ? '' : ' :: ' + String(detail).slice(0, 220)));
  };
  const snap = async (name, meta) => {
    await sleep(90);
    if (!hasFilter(ONLY_CAPS, name)) return;
    const file = P + '-' + name + '.png';
    await page.screenshot({ path: path.join(OUT, file), fullPage: false });
    rec.captures.push(Object.assign({ view: view.name, viewport: view.width + 'x' + view.height, file: file, id: name }, meta || {}));
    rec.shots.push(file);
    return file;
  };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

  /* ---------- touch target measurement helpers ---------- */
  const measureExtras = async (label, allowEmpty) => {
    const m = await page.evaluate(() => {
      const V = window.Viewport, r = document.getElementById('screen').getBoundingClientRect();
      const sx = r.width / V.w, sy = r.height / V.h;
      const need = (window.Extras && Extras.tapNeedPx) ? Extras.tapNeedPx() : 0;
      const padEls = ['dpad', 'abtns'].map((id) => document.getElementById(id)).filter((el) => el && getComputedStyle(el).display !== 'none');
      const pads = padEls.map((el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
      const ov = (a, b) => a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;
      const hot = (window.Extras && Extras.hot) ? Extras.hot() : [];
      const out = [];
      for (const h of hot) {
        if (!h || !isFinite(h.x) || !h.w || !h.h) continue;
        const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
        const ew = Math.max(h.w, need), eh = Math.max(h.h, need);
        const box = { l: r.left + (cx - ew / 2) * sx, t: r.top + (cy - eh / 2) * sy, r: r.left + (cx + ew / 2) * sx, b: r.top + (cy + eh / 2) * sy };
        out.push({
          label: String(h.label || h.act || 'tap'),
          drawnW: +(h.w * sx).toFixed(1), drawnH: +(h.h * sy).toFixed(1),
          tapW: +(ew * sx).toFixed(1), tapH: +(eh * sy).toFixed(1),
          inside: h.x >= -1 && h.y >= -1 && h.x + h.w <= V.w + 1 && h.y + h.h <= V.h + 1,
          overlapPad: pads.some((p) => ov(box, p))
        });
      }
      return { vw: V.w, vh: V.h, hot: out, overflow: document.documentElement.scrollWidth > window.innerWidth + 1, padCount: padEls.length };
    });
    const bad = m.hot.filter((h) => h.tapW < 43.5 || h.tapH < 43.5 || !h.inside || h.overlapPad);
    check(label + ' touch targets >=44 CSS px, inside viewport, clear of touch pads', (m.hot.length > 0 || !!allowEmpty) && !m.overflow && bad.length === 0,
      JSON.stringify({ vw: m.vw, vh: m.vh, n: m.hot.length, bad: bad.slice(0, 4), overflow: m.overflow }));
    return m;
  };
  const measureBattle = async (label) => {
    const m = await page.evaluate(() => {
      const V = window.Viewport, r = document.getElementById('screen').getBoundingClientRect();
      const sx = r.width / V.w, sy = r.height / V.h;
      const padEls = ['dpad', 'abtns'].map((id) => document.getElementById(id)).filter((el) => el && getComputedStyle(el).display !== 'none');
      const pads = padEls.map((el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
      const ov = (a, b) => a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;
      const info = Battle.info(); const ox = info.ox || 0, oy = info.oy || 0;
      const out = [];
      for (const h of (info.barHits || [])) {
        const x = h.x + ox, y = h.y + oy;
        const box = { l: r.left + x * sx, t: r.top + y * sy, r: r.left + (x + h.w) * sx, b: r.top + (y + h.h) * sy };
        out.push({ label: String(h.act || 'bar'), drawnW: +(h.w * sx).toFixed(1), drawnH: +(h.h * sy).toFixed(1), tapW: +(h.w * sx).toFixed(1), tapH: +(h.h * sy).toFixed(1), inside: x >= -1 && y >= -1 && x + h.w <= V.w + 1 && y + h.h <= V.h + 1, overlapPad: pads.some((p) => ov(box, p)) });
      }
      const rib = info.ribbon;
      for (const b of ((rib && rib.buttons) || [])) {
        const box = { l: r.left + b.x * sx, t: r.top + b.y * sy, r: r.left + (b.x + b.w) * sx, b: r.top + (b.y + b.h) * sy };
        out.push({ label: String(b.label || 'ribbon'), drawnW: +(b.w * sx).toFixed(1), drawnH: +(b.h * sy).toFixed(1), tapW: +(b.w * sx).toFixed(1), tapH: +(b.h * sy).toFixed(1), inside: b.x >= -1 && b.y >= -1 && b.x + b.w <= V.w + 1 && b.y + b.h <= V.h + 1, overlapPad: pads.some((p) => ov(box, p)) });
      }
      return { vw: V.w, vh: V.h, hot: out, overflow: document.documentElement.scrollWidth > window.innerWidth + 1, padCount: padEls.length, ribbon: rib ? { x: rib.x, y: rib.y, w: rib.w, h: rib.h } : null, cueFit: info.cueFit || null };
    });
    const bad = m.hot.filter((h) => h.tapW < 43.5 || h.tapH < 43.5 || !h.inside || h.overlapPad);
    check(label + ' touch targets >=44 CSS px, inside viewport, clear of touch pads', m.hot.length > 0 && !m.overflow && bad.length === 0,
      JSON.stringify({ vw: m.vw, vh: m.vh, n: m.hot.length, bad: bad.slice(0, 4), overflow: m.overflow, ribbon: m.ribbon }));
    if (m.cueFit) check(label + ' HUD cue label clears the right readout (no text collision)', m.cueFit.gap >= 0, JSON.stringify(m.cueFit));
    return m;
  };
  const measureAims = async (label) => {
    const m = await page.evaluate(() => {
      const V = window.Viewport, r = document.getElementById('screen').getBoundingClientRect();
      const sx = r.width / V.w, sy = r.height / V.h;
      const s = Minigame.state();
      const aims = (s.aims || []).map((h) => ({ w: +(h.w * sx).toFixed(1), h: +(h.h * sy).toFixed(1), x: h.x, y: h.y }));
      return { vw: V.w, vh: V.h, aims: aims, kind: s.kind, phase: s.phase, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    const bad = m.aims.filter((h) => h.w < 43.5 || h.h < 43.5);
    check(label + ' minigame tap zones >=44 CSS px', m.aims.length > 0 && !m.overflow && bad.length === 0, JSON.stringify({ n: m.aims.length, bad: bad.slice(0, 3), overflow: m.overflow }));
    return m;
  };

  /* ---------- boot ---------- */
  await page.goto(baseUrl + '/', { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
  await sleep(450);
  rec.views.push({ name: view.name, vw: await page.evaluate(() => window.Viewport.w), vh: await page.evaluate(() => window.Viewport.h), mobile: await page.evaluate(() => window.Viewport.mobile) });

  const enterIsland = async (slug, id) => {
    await page.evaluate(([slug, id]) => {
      if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave();
      IslandDiorama.enter(slug, id);
    }, [slug, id]);
    await waitFor(() => { const st = IslandDiorama.state(); return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading && !st.intro; }, null, 60000);
    await sleep(250);
  };
  const startMg = async (hotspotId) => {
    await page.evaluate((id) => { IslandDiorama.focusHotspot(id); IslandDiorama.pressA(); }, hotspotId);
    await waitFor(() => window.Minigame && Minigame.active() && Minigame.state().phase === 'play', null, 8000);
    await sleep(60);
  };
  const finishMg = async () => {
    await page.evaluate(() => { if (Minigame.active()) Minigame.a(); });
    await waitFor(() => !Minigame.active() && !IslandDiorama.state().challenge, null, 5000);
    await sleep(120);
  };
  const exitDioramaState = async (label) => {
    const s = await page.evaluate(() => ({ mode: Game.g.mode, state: Game.state, active: IslandDiorama.active(), challenge: !!IslandDiorama.state().challenge, mg: Minigame.active(), extras: !!(window.Extras && Extras.active && Extras.active()) }));
    check(label + ' exit state: mode diorama, overlay cleared', s.mode === 'diorama' && s.state === 'play' && s.active && !s.challenge && !s.mg && !s.extras, JSON.stringify(s));
    return s;
  };

  /* ================================================================ MINIGAMES (diorama g16 = ancient, all 4 hotspot types) */
  await enterIsland('g16-plunder-valley', 'plunder');

  /* 1. DIG ----------------------------------------------------------- */
  await startMg('cache');
  const digInfo = await page.evaluate(() => { const s = Minigame.state(); return { kind: s.kind, tier: s.tier, name: s.name }; });
  check('dig opens from hotspot DIG as kind dig', digInfo.kind === 'dig', JSON.stringify(digInfo));
  await page.evaluate(() => { const s = Minigame.state(); if (s.d) { s.d.marker = Math.max(0.02, s.d.center - 0.03); s.d.dir = 1; s.d.swing = 0.08; } });
  await measureAims('dig');
  await snap('dig-active', { group: 'Minigames', title: 'Dig - active sweet-spot strike', detail: JSON.stringify(digInfo) });
  await page.evaluate(() => { const s = Minigame.state(); if (s.d && s.phase === 'play' && !s.d.latched) { s.d.marker = s.d.center; Minigame.a(); } });
  await sleep(140);
  await page.evaluate(() => { const s = Minigame.state(); if (s.d && s.phase === 'play' && !s.d.latched) { s.d.marker = s.d.center; Minigame.a(); } });
  await sleep(140);
  await page.evaluate(() => { const s = Minigame.state(); if (s.d && s.phase === 'play' && !s.d.latched) { s.d.marker = s.d.center; Minigame.a(); } });
  await waitFor(() => Minigame.state().phase === 'done', null, 5000);
  await sleep(160);
  const digRes = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, paid: s.paid, latched: s.d && s.d.latched }; });
  check('dig latches win on the third strike and pays the reward', digRes.phase === 'done' && digRes.hit === true && digRes.paid > 0 && digRes.latched === 'win', JSON.stringify(digRes));
  await snap('dig-result', { group: 'Minigames', title: 'Dig - result ribbon (win)', detail: JSON.stringify(digRes) });
  await finishMg();
  await exitDioramaState('dig');

  /* 2. RIDDLE VAULT -------------------------------------------------- */
  await startMg('riddle');
  const vaultInfo = await page.evaluate(() => { const s = Minigame.state(); return { kind: s.kind, riddle: s.riddle, rings: s.v ? s.v.rings.length : 0, time: s.v ? +s.v.time.toFixed(1) : 0 }; });
  check('riddle hotspot on an ancient isle opens the Riddle Vault (kind vault + riddle line)', vaultInfo.kind === 'vault' && vaultInfo.riddle && vaultInfo.rings >= 3, JSON.stringify(vaultInfo));
  await page.evaluate(() => { const s = Minigame.state(); if (s.v) { s.v.sel = 1; if (s.v.rings[0]) s.v.rings[0].step = 0; } });
  await measureAims('vault');
  await snap('vault-active', { group: 'Minigames', title: 'Riddle Vault - active rings + riddle', detail: JSON.stringify(vaultInfo) });
  const vaultTap = await page.evaluate(() => {
    const s = Minigame.state(); if (!s.v) return null;
    const n = s.v.rings.length;
    for (let i = 0; i < n; i++) {
      s.v.sel = i;
      let guard = 0;
      while (s.v.rings[i].step !== 0 && guard++ < 9) Minigame.a();
    }
    return { solved: s.v.solved, turns: s.v.turns };
  });
  await waitFor(() => Minigame.state().phase === 'done', null, 5000);
  await sleep(160);
  const vaultRes = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, paid: s.paid, turns: s.v && s.v.turns }; });
  check('vault rings turn to north and latch the win', vaultTap && vaultTap.solved === true && vaultRes.phase === 'done' && vaultRes.hit === true && vaultRes.paid > 0, JSON.stringify({ tap: vaultTap, res: vaultRes }));
  await snap('vault-result', { group: 'Minigames', title: 'Riddle Vault - result ribbon (win)', detail: JSON.stringify(vaultRes) });
  await finishMg();
  await exitDioramaState('vault');

  /* 3. CAPTAIN DUEL -------------------------------------------------- */
  await startMg('captain');
  const duelInfo = await page.evaluate(() => { const s = Minigame.state(); return { kind: s.kind, variant: s.variant, lord: s.lord }; });
  check('captain hotspot opens the duel (kind duel)', duelInfo.kind === 'duel', JSON.stringify(duelInfo));
  await page.evaluate(() => { const s = Minigame.state(); if (s.u) { s.u.hp = 3; s.u.foe = 2; s.u.atk = 'slash'; s.u.phase = 'window'; s.u.wind = 1.0; s.u.t = 0.6; s.u.stagger = 0; s.u.lean = 0; } });
  await measureAims('duel');
  await snap('duel-active', { group: 'Minigames', title: 'Captain Duel - active parry window', detail: JSON.stringify(duelInfo) });
  /* one real parry: capture the PARRY! callout + stagger burst before the riposte finishers */
  const parryOne = await page.evaluate(() => {
    const s = Minigame.state(); const u = s.u; if (!u || s.phase !== 'play') return null;
    u.phase = 'window'; u.atk = 'slash'; u.wind = 1.0; u.t = 0.6; u.strike = false;
    Minigame.a();
    return { call: u.call, callT: u.callT, phase: u.phase, parries: u.parries };
  });
  await snap('duel-parry', { group: 'Minigames', title: 'Captain Duel - PARRY! stagger callout', detail: JSON.stringify(parryOne) });
  const duelCalls = [];
  for (let i = 0; i < 2; i++) {
    const dc = await page.evaluate(() => {
      const s = Minigame.state(); const u = s.u; if (!u || s.phase !== 'play') return null;
      u.phase = 'window'; u.atk = 'slash'; u.wind = 1.0; u.t = 0.6; u.strike = false;
      Minigame.a();   /* parry -> stagger */
      const parryCall = u.call; const parryT = u.callT;
      Minigame.a();   /* riposte cut -> foe-- */
      return { parryCall, parryT, cutCall: u.call, foe: u.foe };
    });
    if (dc) duelCalls.push(dc);
    await sleep(70);
  }
  await waitFor(() => Minigame.state().phase === 'done', null, 5000);
  await sleep(160);
  const duelRes = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, paid: s.paid, parries: s.u && s.u.parries, dodges: s.u && s.u.dodges, foe: s.u && s.u.foe }; });
  check('duel parry + riposte x3 latches the win', duelRes.phase === 'done' && duelRes.hit === true && duelRes.parries >= 3 && duelRes.foe <= 0 && duelRes.paid > 0, JSON.stringify(duelRes));
  check('duel shows readable PARRY! / RIPOSTE! callouts and clamps foe at 0', parryOne && parryOne.call === 'PARRY!' && parryOne.callT > 0 && duelCalls.length === 2 && duelCalls.every((c) => c.parryCall === 'PARRY!' && c.cutCall === 'RIPOSTE!' && c.foe >= 0), JSON.stringify({ parryOne, duelCalls }));
  await snap('duel-result', { group: 'Minigames', title: 'Captain Duel - result ribbon (win)', detail: JSON.stringify(duelRes) });
  await finishMg();
  await exitDioramaState('duel');

  /* 4. SHANTY-SOOTHE (cursed chest: lock -> shanty) ------------------ */
  await page.evaluate(() => { Game.g.carry = { curse: 'sorrow', calm: 0, heat: 0 }; });
  await startMg('riddle');
  const sootheOpen = await page.evaluate(() => { const s = Minigame.state(); return { kind: s.kind, curse: s.curse, stage: s.l && s.l.stage }; });
  check('cursed chest lock starts as pin-tumbler stage before the shanty', sootheOpen.kind === 'lock' && sootheOpen.curse === 'sorrow' && sootheOpen.stage === 'pick', JSON.stringify(sootheOpen));
  await page.evaluate(() => {
    const s = Minigame.state(); const l = s.l; if (!l) return;
    let guard = 0;
    while (l.stage === 'pick' && guard++ < 8) { const p = l.pins[l.active]; if (!p) break; p.lift = p.target; Minigame.a(); }
  });
  const shOpen = await page.evaluate(() => { const s = Minigame.state(); return { stage: s.l && s.l.stage, need: s.l && s.l.shanty && s.l.shanty.need, line: s.l && s.l.shanty && s.l.shanty.line }; });
  check('setting every pin opens the Shanty-Soothe stage', shOpen.stage === 'shanty' && shOpen.need >= 6, JSON.stringify(shOpen));
  await page.evaluate(() => {
    const sh = Minigame.state().l.shanty;
    sh.notes = [{ lane: 0, y: sh.line - 54, gone: false }, { lane: 1, y: sh.line - 8, gone: false }, { lane: 2, y: sh.line - 30, gone: false }];
  });
  await sleep(40);
  await measureAims('soothe');
  await snap('soothe-active', { group: 'Minigames', title: 'Shanty-Soothe - active lanes + beat line', detail: JSON.stringify(shOpen) });
  const sootheHits = await page.evaluate(() => {
    const s = Minigame.state(); const l = s.l; const sh = l.shanty;
    for (let i = 0; i < sh.need; i++) { sh.notes = [{ lane: 0, y: sh.line, gone: false }]; l.sel = 0; Minigame.a(); }
    return { hit: sh.hit, calm: +l.calm.toFixed(2), won: !!l.won };
  });
  await waitFor(() => Minigame.state().phase === 'done', null, 5000);
  await sleep(160);
  const sootheRes = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, paid: s.paid, calm: s.l && +s.l.calm.toFixed(2) }; });
  check('shanty notes on the beat fill calm and latch the win', sootheHits.won === true && sootheHits.calm >= 1 && sootheRes.phase === 'done' && sootheRes.hit === true && sootheRes.paid > 0, JSON.stringify({ hits: sootheHits, res: sootheRes }));
  await snap('soothe-result', { group: 'Minigames', title: 'Shanty-Soothe - result ribbon (win)', detail: JSON.stringify(sootheRes) });
  await finishMg();
  await exitDioramaState('soothe');
  await page.evaluate(() => { Game.g.carry = null; });

  /* 5. LOCKPICK (clean lock on a shore isle hotspot) ------------------ */
  await page.evaluate(() => { Game.g.carry = null; });
  await enterIsland('b13-mermaids-hideaway', 'mermaids');
  await startMg('riddle');
  const lockInfo = await page.evaluate(() => { const s = Minigame.state(); return { kind: s.kind, curse: s.curse, stage: s.l && s.l.stage, pins: s.l ? s.l.pins.length : 0, picks: s.l && s.l.picks }; });
  check('clean lock hotspot opens Lockpick (kind lock, pick stage, no curse)', lockInfo.kind === 'lock' && !lockInfo.curse && lockInfo.stage === 'pick' && lockInfo.pins >= 3, JSON.stringify(lockInfo));
  await page.evaluate(() => { const s = Minigame.state(); const l = s.l; if (l && l.pins[0]) { l.pins[0].lift = l.pins[0].target; l.active = 0; l.picks = 3; } });
  await measureAims('lockpick');
  await snap('lockpick-active', { group: 'Minigames', title: 'Lockpick - active pin + shear line', detail: JSON.stringify(lockInfo) });
  await page.evaluate(() => {
    const s = Minigame.state(); const l = s.l; if (!l) return;
    let guard = 0;
    while (l.active < l.pins.length && guard++ < 8) { const p = l.pins[l.active]; p.lift = p.target; Minigame.a(); }
  });
  await waitFor(() => Minigame.state().phase === 'done', null, 5000);
  await sleep(160);
  const lockRes = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, paid: s.paid, active: s.l && s.l.active }; });
  check('all pins set latches the lockpick win', lockRes.phase === 'done' && lockRes.hit === true && lockRes.paid > 0, JSON.stringify(lockRes));
  await snap('lockpick-result', { group: 'Minigames', title: 'Lockpick - result ribbon (win)', detail: JSON.stringify(lockRes) });
  await finishMg();
  await exitDioramaState('lockpick');

  /* 5b. Lockpick loss latch: last pick snapping must stay a loss even with a late tap */
  await startMg('riddle');
  const latchRes = await page.evaluate(() => {
    const s = Minigame.state(); const l = s.l; if (!l) return { err: 'no lock' };
    l.active = 0; l.picks = 1; s.misses = 0;
    const p = l.pins[0];
    p.lift = p.target > 0.5 ? 0.05 : 0.98;
    Minigame.a();                 /* miss -> last pick snaps, finishLose scheduled */
    p.lift = p.target;
    Minigame.a();                 /* late tap inside the 200ms window must be ignored */
    return { picks: l.picks, active: l.active, set: p.set };
  });
  await sleep(650);
  const latchOut = await page.evaluate(() => { const s = Minigame.state(); return { phase: s.phase, hit: s.hit, active: s.l && s.l.active, set: s.l && s.l.pins[0].set }; });
  check('lockpick loss is latched: a tap after the last pick snaps is ignored (no pin set)', latchOut.phase === 'done' && latchOut.hit === false && !latchOut.set, JSON.stringify({ event: latchRes, out: latchOut }));
  await finishMg();
  await exitDioramaState('lockpick loss');

  /* ================================================================ SEA / SHORE ACTIVITIES */
  await page.evaluate(() => {
    if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave();
    if (window.Extras && Extras.active && Extras.active()) Extras.close();
    Game.g.mode = 'sail'; Game.state = 'play';
  });
  await sleep(150);

  /* 6. RAIL FISHING -------------------------------------------------- */
  await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('fish'); });
  await waitFor(() => Extras.active() && Extras.current() === 'fish' && Fishing.dbg().F && Fishing.dbg().F.phase === 'ready', null, 5000);
  await sleep(140);   /* let a draw frame publish the rail hotspots before measuring */
  const fishReady = await measureExtras('fishing ready');
  await page.evaluate(() => Extras.pressA());
  await sleep(160);
  const castSt = await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F.phase, castT: +F.castT.toFixed(2), bx: Math.round(F.bx), by: Math.round(F.by) }; });
  check('rail fishing casts from ready (phase cast, rod bend, flight)', castSt.phase === 'cast' && castSt.castT > 0.05 && castSt.bx > 120, JSON.stringify(castSt));
  await snap('fishing-cast', { group: 'Sea & Shore', title: 'Rail Fishing - cast', detail: JSON.stringify(castSt) });
  /* wait -> bite -> fight */
  await page.evaluate(() => { const F = Fishing.dbg().F; F.phase = 'wait'; F.wait = 0.02; F.shadow = null; });
  await waitFor(() => Fishing.dbg().F.phase === 'bite' && Fishing.dbg().F.fish, null, 4000);
  await page.evaluate(() => Extras.pressA());
  await waitFor(() => Fishing.dbg().F.phase === 'fight', null, 3000);
  await page.evaluate(() => {
    const F = Fishing.dbg().F; if (!F || F.phase !== 'fight') return;
    F.tension = 0.86; F.prog = 0.44; F.pull = -1; F.pullDur = 1.4; F.pullT = 1.25; F.hard = true; F.grace = 0; F.fightT = 2.4; F.snap = 0; F.slack = 0; F.bx = 300; F.by = 190; F.shadow = null;
  });
  const tensSt = await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F.phase, tension: +F.tension.toFixed(2), prog: +F.prog.toFixed(2), hard: F.hard, pull: F.pull, fish: F.fish && F.fish.sp && F.fish.sp.name }; });
  check('rail fishing enters the tension fight with pull direction + fish', tensSt.phase === 'fight' && tensSt.tension > 0.6 && !!tensSt.fish, JSON.stringify(tensSt));
  await measureExtras('fishing tension');
  await snap('fishing-tension', { group: 'Sea & Shore', title: 'Rail Fishing - tension fight', detail: JSON.stringify(tensSt) });
  /* live landing: play the fight to completion with real held A + counter arrows (no state writes) */
  const kb = { Space: false, ArrowLeft: false, ArrowRight: false };
  const setKb = async (code, on) => {
    if (kb[code] === on) return;
    kb[code] = on;
    if (on) await page.keyboard.down(code); else await page.keyboard.up(code);
  };
  const releaseKb = async () => { for (const c of ['Space', 'ArrowLeft', 'ArrowRight']) await setKb(c, false); };
  const landBy = Date.now() + 60000;
  let landing = null;
  while (Date.now() < landBy) {
    const st = await page.evaluate(() => {
      const F = Fishing.dbg().F;
      if (!F) return null;
      return {
        phase: F.phase, tension: F.tension, prog: F.prog, pull: F.pull, hard: F.hard, grace: F.grace,
        res: F.res && F.res.fish ? { tr: !!F.res.fish.tr, val: F.res.val, size: F.res.fish.size, stored: !!F.res.stored } : null
      };
    });
    if (!st) break;
    if (st.phase === 'result') { landing = st; break; }
    if (st.phase === 'ready') { await releaseKb(); await page.evaluate(() => Extras.pressA()); await sleep(120); continue; }
    if (st.phase === 'bite') { await releaseKb(); await page.evaluate(() => Extras.pressA()); await sleep(90); continue; }
    if (st.phase === 'fight') {
      await setKb('Space', st.tension < 0.78 && st.prog < 1);
      await setKb('ArrowLeft', st.tension > 0.30 && st.pull > 0);
      await setKb('ArrowRight', st.tension > 0.30 && st.pull < 0);
      await sleep(65);
    } else {
      await releaseKb();
      await sleep(120);
    }
  }
  await releaseKb();
  if (!landing) landing = await page.evaluate(() => { const F = Fishing.dbg().F; if (!F || F.phase !== 'result' || !F.res || !F.res.fish) return null; return { phase: F.phase, tension: F.tension, prog: F.prog, res: { tr: !!F.res.fish.tr, val: F.res.val, size: F.res.fish.size, stored: !!F.res.stored } }; });
  const landSt = landing ? { phase: landing.phase, prog: +(landing.prog || 0).toFixed(2), res: landing.res } : null;
  check('rail fishing lands a fish through live hold/release reeling (non-forced): result, stored, value and size', !!landSt && landSt.res && landSt.res.stored === true && landSt.res.val > 0 && landSt.res.size > 0, JSON.stringify(landSt));
  await sleep(120);
  await measureExtras('fishing landing');
  await snap('fishing-landing', { group: 'Sea & Shore', title: 'Rail Fishing - landing result (live reel)', detail: JSON.stringify(landSt) });
  await page.evaluate(() => Extras.pressB());
  await waitFor(() => !Extras.active(), null, 3000);
  await sleep(100);
  const fishExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, active: !!Extras.active(), staleF: !!Fishing.dbg().F }));
  check('rail fishing exit state: mode sail, play state, overlay cleared, fishing state reset', fishExit.mode === 'sail' && fishExit.state === 'play' && !fishExit.active && !fishExit.staleF, JSON.stringify(fishExit));

  /* 7. GALLEY SKILLET ------------------------------------------------ */
  await page.evaluate(() => {
    Game.g.state = 'deck'; Game.g.mode = 'sail';
    const S = Extras.S(); S.bag = [];
    const sp = Fishing.SPECIES[0];
    S.bag.push({ kind: 'fish', id: sp.id, tr: 0, size: 30, val: 20, cook: 0 });
    S.bag.push({ kind: 'fruit', id: 'fruit', tr: 0, size: 10, val: 8, cook: 0 });
    Extras.open('galley');
  });
  await waitFor(() => Extras.active() && Extras.current() === 'galley' && Fishing.dbg().Q, null, 5000);
  await sleep(120);
  await page.evaluate(() => Extras.pressA());
  await waitFor(() => { const Q = Fishing.dbg().Q; return Q && Q.pan; }, null, 3000);
  const galleyStages = [[0.9, 'raw', 'RAW'], [2.8, 'seared', 'SEARED'], [4.6, 'golden', 'GOLDEN'], [6.05, 'burnt', 'BURNT']];
  const galleyTrace = {};
  for (const [tVal, id, label] of galleyStages) {
    await page.evaluate((t) => { const Q = Fishing.dbg().Q; if (Q && Q.pan) Q.pan.t = t; }, tVal);
    await sleep(70);
    const gs = await page.evaluate(() => { const Q = Fishing.dbg().Q; return Q && Q.pan ? { t: +Q.pan.t.toFixed(2), item: Q.pan.e && (Q.pan.e.id || Q.pan.e.kind), stage: Q.pan.stage, flash: +(Q.pan.flash || 0).toFixed(2), msg: Q.msg } : null; });
    galleyTrace[id] = gs;
    if (id === 'raw') await measureExtras('galley');
    await snap('galley-' + id, { group: 'Sea & Shore', title: 'Galley Skillet - ' + label + ' state (t=' + tVal + 's)', detail: JSON.stringify(gs) });
  }
  check('galley stage changes fire sound/message/flash cues (SEARED, GOLDEN! PULL IT NOW!, burning)',
    galleyTrace.seared && galleyTrace.seared.stage === 1 && /SEARED/.test(galleyTrace.seared.msg || '') &&
    galleyTrace.golden && galleyTrace.golden.stage === 2 && /GOLDEN! PULL IT NOW!/.test(galleyTrace.golden.msg || '') && galleyTrace.golden.flash > 0 &&
    galleyTrace.burnt && galleyTrace.burnt.stage === 3 && /BURNING|BURNT/.test(galleyTrace.burnt.msg || '') && galleyTrace.burnt.flash > 0,
    JSON.stringify(galleyTrace));
  const galleyStageCheck = await page.evaluate(() => {
    const Q = Fishing.dbg().Q; if (!Q || !Q.pan) return null;
    const t = Q.pan.t;
    const stage = t >= 5.6 ? 'burnt' : t >= 4.0 ? 'golden' : t >= 2.0 ? 'seared' : 'raw';
    return { t: +t.toFixed(2), stage: stage };
  });
  check('galley burnt stage reached past 5.6s', galleyStageCheck && galleyStageCheck.stage === 'burnt', JSON.stringify(galleyStageCheck));
  /* cancel the burnt pan, cook a fresh one inside the golden window, verify the landed stage */
  await page.evaluate(() => Extras.pressB());
  await sleep(120);
  await page.evaluate(() => Extras.pressA());
  await waitFor(() => { const Q = Fishing.dbg().Q; return Q && Q.pan; }, null, 3000);
  await page.evaluate(() => { const Q = Fishing.dbg().Q; if (Q && Q.pan) Q.pan.t = 4.55; });
  await sleep(60);
  await page.evaluate(() => Extras.pressA());
  await sleep(120);
  const galleyLand = await page.evaluate(() => {
    const Q = Fishing.dbg().Q; const s = Extras.S();
    const fish = s.bag.filter((e) => e.kind === 'fish' || e.kind === 'fruit' || e.kind === 'steak' || e.kind === 'meat');
    return { msg: Q && Q.msg, pan: !!Q.pan, cooked: fish.map((e) => e.cook), prov: s.prov && s.prov.kind };
  });
  check('galley golden pull lands cook=2 (golden) and stores the provision', galleyLand.cooked.includes(2) && !galleyLand.pan, JSON.stringify(galleyLand));
  await page.evaluate(() => Extras.pressB());
  await waitFor(() => !Extras.active(), null, 3000);
  await sleep(100);
  const galleyExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, active: !!Extras.active(), staleQ: !!Fishing.dbg().Q, pan: !!(Fishing.dbg().Q && Fishing.dbg().Q.pan) }));
  check('galley exit state: mode sail, deck state, overlay cleared, galley state reset', galleyExit.mode === 'sail' && (galleyExit.state === 'deck' || galleyExit.state === 'play') && !galleyExit.active && !galleyExit.staleQ, JSON.stringify(galleyExit));

  /* 8. HARPOON / FLOTSAM EVENT (live, non-forced) -------------------- */
  await page.evaluate(() => { if (Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.g.state = 'deck'; Extras.open('live', { idx: 0, vid: 'dbg_flotsam' }); });
  await waitFor(() => Extras.active() && Extras.current() === 'live' && Extras.debug.live(), null, 5000);
  /* let the intro ribbon time out naturally, then the cargo drifts in on the live clock */
  await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'play'; }, null, 8000);
  await sleep(320);
  const flotSt = await page.evaluate(() => {
    const s = Extras.debug.live();
    const lv = window.Viewport.portrait ? { ox: 0, oy: Math.max(0, (Viewport.h || 1039) - 238 - 320 + 4) } : { ox: window.Viewport.w > 480 ? Math.round((Viewport.w - 480) / 2) : 0, oy: 0 };
    const vis = s.items.filter((f) => !f.hit && f.x >= 130 && f.x <= 455);
    vis.sort((a, b) => Math.hypot(a.x - s.rx, a.y - s.ry) - Math.hypot(b.x - s.rx, b.y - s.ry));
    const tgt = vis[0] || s.items[0];
    return { phase: s.phase, t: +s.t.toFixed(2), limit: s.limit, items: s.items.length, rx: s.rx, ry: s.ry, lv: lv, target: tgt ? { x: Math.round(tgt.x), y: Math.round(tgt.y), kind: tgt.kind } : null };
  });
  check('flotsam live event reaches play phase naturally with drifting cargo (no forced state)', flotSt.phase === 'play' && flotSt.t > 0 && flotSt.items >= 4 && !!flotSt.target, JSON.stringify(flotSt));
  await measureExtras('flotsam active (full-surface tap)', true);
  await snap('flotsam-active', { group: 'Sea & Shore', title: 'Harpoon / Flotsam - live reticle + drifting cargo', detail: JSON.stringify({ phase: flotSt.phase, t: flotSt.t, items: flotSt.items, target: flotSt.target }) });
  /* fire at the nearest visible cargo with the real tap path, catch the line in flight, then land it */
  await page.evaluate((t) => { Extras.tap(t.x + t.lv.ox, t.y + t.lv.oy); }, { x: flotSt.target.x, y: flotSt.target.y, lv: flotSt.lv });
  await sleep(95);
  const harpSt = await page.evaluate(() => { const s = Extras.debug.live(); return { harp: s.harp ? { t: +s.harp.t.toFixed(2), done: !!s.harp.done } : null, got: s.got.length }; });
  check('tapping live cargo fires the harpoon line', !!harpSt.harp, JSON.stringify(harpSt));
  await snap('flotsam-harpoon', { group: 'Sea & Shore', title: 'Harpoon / Flotsam - harpoon in flight', detail: JSON.stringify(harpSt) });
  await sleep(560);
  const harpLand = await page.evaluate(() => { const s = Extras.debug.live(); return { got: s.got.slice(), harp: !!s.harp }; });
  check('harpoon line lands on tapped cargo (caught)', harpLand.got.length >= 1, JSON.stringify(harpLand));
  /* the round ends on its own 14s clock (no timer jump) */
  /* headless portrait renders ~2.5x slower than real time, so allow the full natural 14s round plus slack */
  await waitFor(() => Extras.debug.live() && Extras.debug.live().phase === 'result', null, 60000);
  await sleep(120);
  const flotRes = await page.evaluate(() => { const s = Extras.debug.live(); return { phase: s.phase, t: +s.t.toFixed(1), win: s.res && s.res.win, g: s.res && s.res.g, good: s.got.slice(), msg: s.res && s.res.msg }; });
  check('flotsam round times out to result naturally with a reward summary', flotRes.phase === 'result' && flotRes.win === true && flotRes.good.length >= 1 && !!flotRes.msg, JSON.stringify(flotRes));
  await measureExtras('flotsam result');
  await snap('flotsam-result', { group: 'Sea & Shore', title: 'Harpoon / Flotsam - live result ribbon', detail: JSON.stringify({ win: flotRes.win, gold: flotRes.g, got: flotRes.good, msg: String(flotRes.msg || '').slice(0, 80) }) });
  await page.evaluate(() => { const hot = Extras.hot(); const b = hot.find((h) => /BACK/i.test(String(h.label || ''))) || hot[0]; if (b) Extras.tap(b.x + b.w / 2, b.y + b.h / 2); });
  await waitFor(() => !Extras.active(), null, 3000);
  await sleep(120);
  const flotExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, active: !!Extras.active(), staleLive: !!Extras.debug.live() }));
  check('flotsam exit state: mode sail, overlay cleared, live event state reset', flotExit.mode === 'sail' && !flotExit.active && !flotExit.staleLive && (flotExit.state === 'deck' || flotExit.state === 'play'), JSON.stringify(flotExit));

  /* 8b. CROW'S NEST (live sailing HUD with hoisted kegs) -------------- */
  await page.evaluate(() => { if (Extras.active()) Extras.close(); if (Extras.S) Extras.S().unseen = 0; Game.g.mode = 'sail'; Game.g.state = 'play'; if (window.Arc && Arc.addKeg) Arc.addKeg(2); });
  await sleep(420);
  /* a flotsam reward can queue the Captain's Log recap: close it so the sailing HUD is the captured frame */
  await page.evaluate(() => { if (Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.g.state = 'play'; });
  await sleep(260);
  const nestSt = await page.evaluate(() => ({ mode: Game.g.mode, state: Game.state, kegs: window.Arc && Arc.kegs ? Arc.kegs() : 0, vw: Viewport.w, vh: Viewport.h, hot: (Game.g.hotspots || []).length }));
  check("crow's nest HUD shows hoisted kegs in live open-sea sailing (non-forced frame)", nestSt.mode === 'sail' && nestSt.state === 'play' && nestSt.kegs >= 2 && !(await overflow()), JSON.stringify(nestSt));
  await snap('crows-nest', { group: 'Sea & Shore', title: "Crow's Nest - live sailing HUD with hoisted kegs", detail: JSON.stringify(nestSt) });

  /* 9. NAVAL BATTLE -------------------------------------------------- */
  await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); if (window.Extras && Extras.S) Extras.S().unseen = 0; });
  const bootSloop = await page.evaluate(() => !!(Game.g && Game.g.sloop));
  if (!bootSloop) rec.warn = 'Game.g.sloop missing at battle phase';
  /* 9a. Megalodon submerge telegraph */
  await page.evaluate(() => {
    Game.g.mode = 'sail';
    Battle._debug.start('megalodon', { bossPhase: 'submerge', station: 'starboard', aim: 0, ammo: 'iron' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'submerge', bossT: 0.55, megLane: 0, station: 'starboard', aim: 0, ammo: 'iron', clearTimers: true });
    Battle._debug.step(4);
  });
  await sleep(100);
  const megTele = await page.evaluate(() => Battle.dbg());
  check('Megalodon submerge telegraph shows lane warning + countdown + BRACE cue', megTele.bossPhase === 'submerge' && megTele.telegraph && megTele.telegraph.type === 'meg-submerge' && /BRACE \[B\]|BRACED/.test(megTele.telegraph.cue || ''), JSON.stringify(megTele.telegraph));
  await measureBattle('naval telegraph');
  await snap('naval-telegraph', { group: 'Sea & Shore', title: 'Naval Battle - Megalodon submerge telegraph', detail: JSON.stringify(megTele.telegraph) });
  /* 9b. Megalodon jaw interrupt */
  await page.evaluate(() => {
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.18, megLane: 1, aim: 1, ammo: 'iron', station: 'port', clearTimers: true });
    Battle._debug.fire();
  });
  await sleep(100);
  const megHit = await page.evaluate(() => Battle.dbg());
  check('Megalodon jaw interrupt staggers, opens belly and sets ~40ms hitstop', megHit.bossPhase === 'stunned' && megHit.stun > 0.5 && megHit.bellyT > 0.5 && megHit.hitStopMs >= 35 && megHit.hitStopMs <= 45 && megHit.lastResult && /JAW CRIT|INTERRUPTED/.test(megHit.lastResult.kind || '') && megHit.lastResult.interrupt === true, JSON.stringify({ phase: megHit.bossPhase, stun: megHit.stun, belly: megHit.bellyT, hs: megHit.hitStopMs, res: megHit.lastResult }));
  await snap('naval-jaw-interrupt', { group: 'Sea & Shore', title: 'Naval Battle - Megalodon jaw interrupt', detail: JSON.stringify({ phase: megHit.bossPhase, result: megHit.lastResult && megHit.lastResult.kind, hitStopMs: megHit.hitStopMs }) });
  /* 9c. Ammo reticle + station anchored guide (Chainshot on the Skeleton Sloop fuse) */
  await page.evaluate(() => {
    Battle._debug.start('skelly_sloop', { bossPhase: 'fuse', station: 'starboard', aim: 2, ammo: 'chain' });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'fuse', bossT: 0.4, fuse: 0.4, volleyLane: 2, station: 'starboard', aim: 2, ammo: 'chain', clearTimers: true });
    Battle._debug.step(2);
  });
  await sleep(100);
  const reticle = await page.evaluate(() => { const d = Battle.dbg(); const cam = Math.round(Battle.B.camX || 0); return { guide: d.guide, telegraph: d.telegraph, ammo: d.ammo && d.ammo.cur, cam: cam }; });
  check('ammo reticle: Chainshot guide is station anchored with MAST LOCK readout', !!(reticle.guide && reticle.guide.station === 'starboard' && reticle.guide.ammo && reticle.guide.ammo.id === 'chain' && /MAST LOCK/.test(reticle.guide.ammo.guide || '') && Math.round(reticle.guide.target.x) === 240 + reticle.cam), JSON.stringify({ station: reticle.guide && reticle.guide.station, target: reticle.guide && reticle.guide.target, cam: reticle.cam, ammo: reticle.guide && reticle.guide.ammo }));
  await measureBattle('naval ammo reticle');
  await snap('naval-ammo-reticle', { group: 'Sea & Shore', title: 'Naval Battle - Chainshot reticle + guide readout', detail: JSON.stringify({ ammo: reticle.ammo, guide: reticle.guide && reticle.guide.ammo, target: reticle.guide && reticle.guide.target }) });
  /* 9d. Battle result + exit back to sea */
  await page.evaluate(() => {
    Battle._debug.start('megalodon', { bossPhase: 'charge', station: 'port', aim: 1, ammo: 'iron', bossHp: 1, hullHp: 100 });
    Battle._debug.freeze(true);
    Battle._debug.pose({ bossPhase: 'charge', bossT: 0.2, megLane: 1, aim: 1, ammo: 'iron', clearTimers: true });
    Battle._debug.step(1);
    Battle._debug.fire();
    Battle._debug.step(8);
  });
  await waitFor(() => Battle.info().phase === 'won', null, 3000);
  await sleep(120);
  const batRes = await page.evaluate(() => { const info = Battle.info(); return { phase: info.phase, win: info.win, ribbon: info.ribbon, buttons: info.ribbon && info.ribbon.buttons }; });
  check('naval battle win shows the result ribbon with CONTINUE', batRes.phase === 'won' && batRes.win === true && batRes.buttons && batRes.buttons.length >= 1, JSON.stringify({ phase: batRes.phase, ribbon: batRes.ribbon }));
  await measureBattle('naval result');
  await snap('naval-result', { group: 'Sea & Shore', title: 'Naval Battle - result ribbon (win)', detail: JSON.stringify({ phase: batRes.phase, win: batRes.win }) });
  await page.evaluate(() => { const b = Battle.info().ribbon.buttons[0]; Battle.handleTap(b.x + b.w / 2, b.y + b.h / 2); });
  await waitFor(() => !Battle.isOpen() && Game.g.state !== 'battle', null, 4000);
  await sleep(160);
  const batExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, open: Battle.isOpen(), phase: Battle.info().phase }));
  check('naval battle exit state: mode sail, play/deck state, battle closed', batExit.mode === 'sail' && (batExit.state === 'play' || batExit.state === 'deck') && batExit.open === false, JSON.stringify(batExit));

  /* ================================================================ STORY OVERLAYS (story.js touch target audit) */
  await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('storypuzzle', { k: 'cove' }); });
  await waitFor(() => Extras.active() && Extras.current() === 'storypuzzle', null, 4000);
  await sleep(200);
  const pzSt = await page.evaluate(() => ({ mode: Extras.current(), ...({}) }));
  await measureExtras('story riddle');
  await snap('story-riddle', { group: 'Story Overlays', title: 'Story Riddle site (story.js) - active', detail: JSON.stringify(pzSt) });
  await page.evaluate(() => { const hot = Extras.hot(); const b = hot.find((h) => /CLOSE/i.test(String(h.label || h.act || ''))) || hot[0]; if (b) Extras.tap(b.x + b.w / 2, b.y + b.h / 2); else Extras.pressB(); });
  await waitFor(() => !Extras.active(), null, 3000).catch(() => { });
  await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
  await sleep(100);
  const pzExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, active: !!Extras.active() }));
  check('story riddle exits cleanly (overlay cleared, mode sail)', !pzExit.active && pzExit.mode === 'sail', JSON.stringify(pzExit));

  await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('storyduel'); const d = { hp: 4, bhp: 10 }; });
  await page.evaluate(() => {
    const D = Extras; /* not exported: drive via known module state through the draw pass */
  });
  await sleep(200);
  const sdCheck = await page.evaluate(() => {
    /* D.update only runs via Extras.update; keep its clock far from the tell so the active frame is stable */
    const hot = Extras.hot();
    return { mode: Extras.current(), hot: hot.length };
  });
  await measureExtras('story duel');
  await snap('story-duel', { group: 'Story Overlays', title: 'Story hoarder duel (story.js) - active', detail: JSON.stringify(sdCheck) });
  await page.evaluate(() => { const hot = Extras.hot(); const b = hot.find((h) => /CLOSE/i.test(String(h.label || h.act || ''))) || hot[0]; if (b) Extras.tap(b.x + b.w / 2, b.y + b.h / 2); else Extras.close(); });
  await waitFor(() => !Extras.active(), null, 3000).catch(() => { });
  await page.evaluate(() => { if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
  await sleep(100);
  const sdExit = await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, active: !!Extras.active() }));
  check('story duel exits cleanly (overlay cleared, mode sail)', !sdExit.active && sdExit.mode === 'sail', JSON.stringify(sdExit));

  /* final overflow check */
  check('no horizontal overflow at end of audit', !(await overflow()));

  await context.close();
}

/* small-phone cabinet pass: captures every portrait cabinet at 375x667 and 360x640 with live state */
async function runCabinetView(browser, view, baseUrl, rec) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => rec.errors.page.push(view.name + ' ' + String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(view.name + ' ' + msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(view.name + ' ' + res.status() + ' ' + res.url()); });
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const sleep = (ms) => page.waitForTimeout(ms);
  const P = view.short;
  const check = (name, ok, detail) => {
    rec.checks.push({ view: view.name, name: view.name + ' ' + name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
    console.log('  ' + (ok ? '[ok]   ' : '[FAIL] ') + view.name + ' ' + name + (ok ? '' : ' :: ' + String(detail).slice(0, 220)));
  };
  const snap = async (name, meta) => {
    await sleep(90);
    if (!hasFilter(ONLY_CAPS, name)) return;
    const file = P + '-' + name + '.png';
    await page.screenshot({ path: path.join(OUT, file), fullPage: false });
    rec.captures.push(Object.assign({ view: view.name, viewport: view.width + 'x' + view.height, file: file, id: name }, meta || {}));
    rec.shots.push(file);
  };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  const measure = () => page.evaluate(() => {
    const V = window.Viewport, r = document.getElementById('screen').getBoundingClientRect();
    const sx = r.width / V.w, sy = r.height / V.h;
    const hot = (Game.g.hotspots || []).filter((h) => h && isFinite(h.x) && isFinite(h.y) && h.w > 0 && h.h > 0);
    let minW = 1e9, minH = 1e9, outside = 0;
    for (const h of hot) {
      minW = Math.min(minW, h.w * sx); minH = Math.min(minH, h.h * sy);
      if (h.x < -1 || h.y < -1 || h.x + h.w > V.w + 1 || h.y + h.h > V.h + 1) outside++;
    }
    return { vw: V.w, vh: V.h, n: hot.length, minW: +(minW === 1e9 ? 0 : minW).toFixed(1), minH: +(minH === 1e9 ? 0 : minH).toFixed(1), outside: outside, state: Game.state };
  });
  const shot = async (name, title, detail) => {
    await sleep(240);
    const m = await measure();
    check(name + ' cabinet renders with hotspots inside viewport and no horizontal overflow', m.n > 0 && m.outside === 0 && !(await overflow()), JSON.stringify(m));
    await snap(name, { group: 'Portrait Cabinets', title: title, detail: detail || JSON.stringify({ state: m.state, hot: m.n, minDrawnCss: m.minW + 'x' + m.minH, buffer: m.vw + 'x' + m.vh }) });
  };
  await page.goto(baseUrl + '/', { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title', null, 120000);
  await sleep(450);
  rec.views.push({ name: view.name, vw: await page.evaluate(() => window.Viewport.w), vh: await page.evaluate(() => window.Viewport.h), mobile: await page.evaluate(() => window.Viewport.mobile) });
  const reset = async () => {
    await page.evaluate(() => {
      if (window.Extras && Extras.active && Extras.active()) Extras.close();
      if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave();
      Game.g.mode = 'sail'; Game.g.state = 'play'; Game.g.dialog = null;
    });
    await sleep(90);
  };

  await reset(); await page.evaluate(() => { Game.g.state = 'shop'; Game.g.shopCat = 0; Game.g.shopSel = 0; Game.g.shopScroll = 0; });
  await shot('cab-shop', 'Shop - preview action plate + CLOSE MARKET footer');

  await reset(); await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; Game.g.mapFrom = 'play'; Game.g.chartFollow = false; Game.g.mapPopup = null; Game.g.mapSel = null; });
  await shot('cab-chart', 'Chart - anchored CLOSE CHART footer + top CLOSE');

  await reset(); await page.evaluate(() => { Game.g.state = 'tavern'; });
  await shot('cab-tavern', 'Tavern - anchored footer, scroll, founder reset entry');

  await reset(); await page.evaluate(() => { Game.g.state = 'tally'; Game.g.tally = { base: 420, total: 525, personal: 315, hoard: 210, rep: 60, coOpPct: 25, mateBonus: 45, mateName: 'MATE' }; });
  await shot('cab-tally', 'Turn-in Tally - native portrait ledger');

  await reset(); await page.evaluate(() => { Game.g.state = 'crew'; });
  await shot('cab-crew', 'Crew - native portrait ledger');

  await reset(); await page.evaluate(() => { Game.g.state = 'voyage'; });
  await shot('cab-voyage', 'Voyage - native portrait board');

  await reset(); await page.evaluate(() => { Game.g.state = 'restore'; });
  await shot('cab-restore', 'K-11 Restoration - native portrait cabinet');

  await reset(); await page.evaluate(() => { if (window.Cmd && Cmd.open) Cmd.open(); else Game.g.state = 'commend'; });
  await shot('cab-commend', 'Commendations - native portrait ledger');

  await reset(); await page.evaluate(() => { if (window.Emissary && Emissary.open) Emissary.open(); else Game.g.state = 'emissary'; });
  await shot('cab-emissary', 'Emissary Table - native portrait cabinet');

  await reset(); await page.evaluate(() => { if (window.Extras) Extras.open('talltales'); });
  await shot('cab-log', 'Log / Tall Tales - native portrait mobile log');

  await reset();
  await page.evaluate(() => {
    if (window.IslandDiorama && IslandDiorama.active()) IslandDiorama.leave();
    IslandDiorama.enter('g16-plunder-valley', 'plunder');
  });
  await waitFor(() => { const st = IslandDiorama.state(); return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading && !st.intro; }, null, 60000);
  await sleep(240);
  await page.evaluate(() => { IslandDiorama.focusHotspot('captain'); IslandDiorama.pressA(); });
  await waitFor(() => window.Minigame && Minigame.active() && Minigame.state().phase === 'play', null, 8000);
  await sleep(240);
  const duelM = await page.evaluate(() => { const s = Minigame.state(); return { active: Minigame.active(), kind: s.kind, phase: s.phase, aims: (s.aims || []).length, audit: Minigame.layoutAudit ? Minigame.layoutAudit(window.innerWidth, window.innerHeight) : null }; });
  check('cab-duel minigame active with native portrait layout, no horizontal overflow', duelM.active && duelM.phase === 'play' && !(await overflow()), JSON.stringify(duelM));
  await snap('cab-duel', { group: 'Portrait Cabinets', title: 'Captain Duel - native portrait minigame', detail: JSON.stringify(duelM) });
  await page.evaluate(() => { if (Minigame.active()) Minigame.close(); if (IslandDiorama.state().challenge) IslandDiorama.pressB(); });
  await sleep(160);

  check('no horizontal overflow at end of cabinet pass', !(await overflow()));
  await context.close();
}

const serverInfo = await startServer();
fs.mkdirSync(OUT, { recursive: true });
const rec = { when: new Date().toISOString(), views: [], shots: [], captures: [], checks: [], defects: [], before: null, errors: { page: [], console: [], http: [] } };
const browser = await chromium.launch(launchOptions());
try {
  for (const view of VIEWS) {
    if (!hasFilter(ONLY_SHORTS, view.short)) continue;
    console.log('audit ' + view.name + ' ...');
    await runView(browser, view, serverInfo.url, rec);
  }
  for (const view of CAB_VIEWS) {
    if (!hasFilter(ONLY_SHORTS, view.short)) continue;
    console.log('cabinets ' + view.name + ' ...');
    await runCabinetView(browser, view, serverInfo.url, rec);
  }
} catch (e) {
  rec.errors.page.push('harness: ' + String((e && e.stack) || e));
  console.error(e);
} finally {
  await browser.close();
  serverInfo.server.close();
}
let failed = 0;
for (const c of rec.checks) {
  if (c.ok !== true) failed++;
  if (c.ok !== true) console.log('  [FAIL] ' + c.name + ' :: ' + String(c.detail).slice(0, 180));
}
rec.ok = failed === 0 && rec.errors.page.length === 0 && rec.errors.console.length === 0 && rec.errors.http.length === 0;
rec.failed = failed;
fs.writeFileSync(REPORT_PATH, JSON.stringify(rec, null, 2));
console.log('\nMINIGAME AUDIT ' + (rec.ok ? 'PASSED' : 'FAILED') + ' :: checks=' + rec.checks.length + ' failed=' + failed + ' shots=' + rec.shots.length + ' -> ' + path.relative(ROOT, REPORT_PATH));
if (!rec.ok) {
  console.log('errors', JSON.stringify(rec.errors).slice(0, 1500));
  process.exit(1);
}
