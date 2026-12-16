/* Keg Lords automated visual/flow gate.
 * One real headless Chromium flow at 390x844 and 844x390:
 * Title -> New Voyage -> Captain -> Cast-off -> Skip/24s -> Sail ->
 * Diorama + Hotspot Sheet/Book Overlay -> Mobile Dialogue Panel ->
 * Minigame -> Explore/Trail.
 * Writes fresh PNGs and verify_shots/gate-report.json; exits non-zero on
 * any failed check, page error, console error or HTTP error.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const REPORT_PATH = path.join(SHOTS, 'gate-report.json');
const VIEWS = [
  { name: '390x844', short: '390', width: 390, height: 844, dpr: 2, expect: 'portrait' },
  { name: '844x390', short: '844', width: 844, height: 390, dpr: 1, expect: 'landscape' }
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
        res.writeHead(200, {
          'content-type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
          'cache-control': 'no-store'
        });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) {
      res.writeHead(500); res.end('server error');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const a = server.address();
      resolve({ server, url: 'http://127.0.0.1:' + a.port });
    });
  });
}

function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const candidates = [
    process.env.KL_CHROME,
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    '/workspace/homes/c6bc0d73ca0719bc669c1bee/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell'
  ].filter(Boolean);
  const exe = candidates.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
  if (exe) opts.executablePath = exe;
  const lib = '/tmp/sysroot/usr/lib/x86_64-linux-gnu';
  if (exe && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib });
  return opts;
}

async function runView(browser, view, baseUrl) {
  const rec = {
    name: view.name,
    viewport: { width: view.width, height: view.height, deviceScaleFactor: view.dpr },
    checks: [],
    shots: [],
    state: {},
    errors: { page: [], console: [], http: [] }
  };
  const check = (name, ok, detail) => {
    rec.checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
    if (!ok) console.error('  [fail] ' + view.name + ' ' + name + (detail ? ' :: ' + detail : ''));
  };

  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: view.dpr,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block'
  });
  await context.addInitScript(() => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) { }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') rec.errors.console.push(msg.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url());
  });
  page.on('requestfailed', (req) => {
    const f = req.failure();
    rec.errors.http.push('FAILED ' + req.method() + ' ' + req.url() + ' :: ' + (f ? f.errorText : 'unknown'));
  });

  const shot = async (name) => {
    const file = 'gate-' + view.short + '-' + name + '.png';
    await page.screenshot({ path: path.join(SHOTS, file), fullPage: false });
    rec.shots.push(file);
    return file;
  };
  const waitFor = (fn, arg, timeout) => page.waitForFunction(fn, arg, { timeout: timeout || 30000 });
  const bufferTap = async (bx, by) => {
    const r = await page.evaluate(() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect();
      return { l: b.left, t: b.top, w: b.width, h: b.height, bw: window.Viewport.w, bh: window.Viewport.h };
    });
    const x = r.l + (bx / r.bw) * r.w;
    const y = r.t + (by / r.bh) * r.h;
    await page.touchscreen.tap(x, y);
  };
  const sceneTap = async (lx, ly) => {
    const f = await page.evaluate(() => {
      const p = window.Viewport;
      if (!p.mobile) return { x: 0, y: 0 };
      if (p.landscape) return { x: Math.round((p.w - 480) / 2), y: 0 };
      return { x: 0, y: Math.round(p.h * 0.30) };
    });
    await bufferTap(lx + f.x, ly + f.y);
  };
  const cssOfBufferRect = async (rect) => page.evaluate((r) => {
    const c = document.getElementById('screen'), b = c.getBoundingClientRect();
    return { w: r.w * b.width / window.Viewport.w, h: r.h * b.height / window.Viewport.h };
  }, rect);
  const buttonByLabel = async (re) => {
    const hit = await page.evaluate((src) => {
      const rx = new RegExp(src);
      const b = (IslandDiorama.state().buttons || []).find((x) => rx.test(String(x.label || '')));
      return b ? { x: b.x, y: b.y, w: b.w, h: b.h, label: b.label } : null;
    }, re.source);
    return hit;
  };
  const pinScenePos = (id) => page.evaluate((pinId) => {
    const st = IslandDiorama.state(), d = st.data;
    if (!d) return null;
    const h = (d.hotspots || []).find((x) => x.id === pinId);
    if (!h) return null;
    const fz = Math.min((480 - 28) / d.w, (320 - 64) / d.h);
    const v = fz * st.zoom;
    return { x: Math.round((h.x - st.cx) * v + 240), y: Math.round((h.y - st.cy) * v + 160 - 14) };
  }, id);
  const tapPin = async (id) => {
    /* Re-enter for a clean overview camera: a sheet focus zooms toward its pin. */
    await page.evaluate(() => IslandDiorama.enter('g16-plunder-valley', 'plunder'));
    await waitFor(() => {
      const st = IslandDiorama.state();
      return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading && !st.sel && !st.dlg && !st.book;
    }, null, 15000);
    await page.waitForTimeout(120);
    const p = await pinScenePos(id);
    if (!p) throw new Error('pin not found: ' + id);
    await sceneTap(p.x, p.y);
    await waitFor((pinId) => {
      const st = IslandDiorama.state();
      return !!(st.sel && st.sel.id === pinId);
    }, id, 8000);
  };

  try {
    /* 1. Title --------------------------------------------------------- */
    await page.goto(baseUrl + '/?gate=' + view.short, { waitUntil: 'load', timeout: 120000 });
    await waitFor(() => window.Game && Game.g && Game.state === 'title' && Game.g.hotspots && Game.g.hotspots.length > 0, null, 120000);
    await page.waitForTimeout(350);
    const boot = await page.evaluate(() => ({
      state: Game.state, w: Viewport.w, h: Viewport.h, mobile: Viewport.mobile,
      portrait: Viewport.portrait, landscape: Viewport.landscape,
      innerW: innerWidth, innerH: innerHeight, scrollW: document.documentElement.scrollWidth,
      art: !!(window.Art && Art.pirate), intro: !!window.Intro, diorama: !!window.IslandDiorama,
      game: !!window.Game, trails: !!window.Trails, explore: !!window.Explore
    }));
    rec.state.boot = { state: boot.state, buffer: [boot.w, boot.h], inner: [boot.innerW, boot.innerH] };
    check('title screen boots', boot.state === 'title' && boot.game, boot.state);
    check('viewport classified as ' + view.expect, !!boot[view.expect] && boot.mobile, JSON.stringify({ p: boot.portrait, l: boot.landscape, w: boot.w, h: boot.h }));
    check('no horizontal overflow', boot.scrollW <= boot.innerW, boot.scrollW + ' <= ' + boot.innerW);
    check('core systems present', boot.art && boot.intro && boot.diorama && boot.trails && boot.explore);
    await shot('title');

    const newHot = await page.evaluate(() => {
      const h = (Game.g.hotspots || []).find((x) => x.act === 'new');
      return h ? { x: h.x, y: h.y, w: h.w, h: h.h } : null;
    });
    check('New Voyage hotspot present', !!newHot);
    if (!newHot) throw new Error('missing New Voyage hotspot');
    const newCss = await cssOfBufferRect(newHot);
    check('New Voyage target >= 44 CSS px', newCss.w >= 44 && newCss.h >= 44, newCss.w.toFixed(1) + 'x' + newCss.h.toFixed(1));

    /* 2. Captain selection --------------------------------------------- */
    await bufferTap(newHot.x + newHot.w / 2, newHot.y + newHot.h / 2);
    await waitFor(() => Game.state === 'pirates' && window.Pirate && !!Pirate.current(), null, 8000);
    await page.waitForTimeout(250);
    rec.state.captain = await page.evaluate(() => ({ state: Game.state, name: Pirate.current().name }));
    check('Captain generator opens', rec.state.captain.state === 'pirates' && !!rec.state.captain.name, rec.state.captain.name);
    await shot('captain');
    const confirmHot = await page.evaluate(() => {
      const h = (Game.g.hotspots || []).find((x) => x.act === 'pirateconfirm');
      return h ? { x: h.x, y: h.y, w: h.w, h: h.h } : null;
    });
    check('Captain confirm hotspot present', !!confirmHot);
    if (!confirmHot) throw new Error('missing Captain confirm hotspot');
    await bufferTap(confirmHot.x + confirmHot.w / 2, confirmHot.y + confirmHot.h / 2);

    /* 3. Opening intro -> cast-off -> sail ------------------------------ */
    await waitFor(() => window.IslandDiorama && IslandDiorama.active() && IslandDiorama.introState() && IslandDiorama.introState().act === 'wake' && IslandDiorama.introState().placed === true, null, 90000);
    await page.waitForTimeout(250);
    let intro = await page.evaluate(() => ({ act: IslandDiorama.introState().act, points: IslandDiorama.introPoints() }));
    check('Opening starts on Golden Sands wake', intro.act === 'wake' && !!intro.points, intro.act);
    await sceneTap(intro.points.bottle.x, intro.points.bottle.y);
    await waitFor(() => IslandDiorama.introState().act === 'note', null, 5000);
    check('Bottle note opens', true);
    await page.waitForTimeout(120);
    await sceneTap(240, 160);
    await waitFor(() => IslandDiorama.introState().act === 'larinna', null, 8000);
    intro = await page.evaluate(() => ({ act: IslandDiorama.introState().act, points: IslandDiorama.introPoints() }));
    check('Pan reaches Larinna on the pier', intro.act === 'larinna', intro.act);
    await sceneTap(intro.points.larinna.x, intro.points.larinna.y);
    await waitFor(() => IslandDiorama.introState().act === 'offer', null, 5000);
    await page.waitForTimeout(200);
    const buyBtn = await buttonByLabel(/BUY SLOOP|NEED 2,000 G/);
    check('Larinna mobile offer panel opens', !!buyBtn, buyBtn && buyBtn.label);
    if (!buyBtn) throw new Error('missing Larinna offer button');
    await sceneTap(buyBtn.x + buyBtn.w / 2, buyBtn.y + buyBtn.h / 2);
    await page.waitForFunction(() => { var m = document.getElementById('shipmodal'); return m && m.classList.contains('on'); }, null, { timeout: 5000 });
    await page.fill('#shipNameInput', 'GATE RUNNER');
    await page.click('#shipNameSave');
    await waitFor(() => window.Intro && Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 8000);
    await page.waitForTimeout(700);
    const castState = await page.evaluate(() => ({ st: Intro.state(), skip: Intro.castoffSkipRect(), sail: Game.g.sloop.sail, speed: Game.g.sloop.speed }));
    rec.state.castoff = { castDur: castState.st.castDur, sail: castState.sail, speed: Math.round(castState.speed), skip: castState.skip };
    check('Cast-off runs with 24s timeline', castState.st.castoff === true && castState.st.castDur === 24, 'dur=' + castState.st.castDur + ' step=' + castState.st.castStep);
    const skipCss = await cssOfBufferRect(castState.skip);
    check('Cast-off SKIP target >= 44 CSS px', skipCss.w >= 44 && skipCss.h >= 44, skipCss.w.toFixed(1) + 'x' + skipCss.h.toFixed(1));
    await shot('castoff');
    await bufferTap(castState.skip.x + castState.skip.w / 2, castState.skip.y + castState.skip.h / 2);
    await waitFor(() => !Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 8000);
    await page.waitForTimeout(450);
    const sail = await page.evaluate(() => ({
      state: Game.state, mode: Game.g.mode, sail: Game.g.sloop.sail, speed: Math.round(Game.g.sloop.speed),
      dpad: getComputedStyle(document.getElementById('dpad')).display,
      ab: getComputedStyle(document.getElementById('abtns')).display,
      overflow: document.documentElement.scrollWidth <= innerWidth
    }));
    rec.state.sail = sail;
    check('SKIP transitions to live full-sail', sail.state === 'play' && sail.mode === 'sail' && sail.sail === 2 && sail.speed >= 118, JSON.stringify({ sail: sail.sail, speed: sail.speed }));
    check('Touch helm controls visible after cast-off', sail.dpad !== 'none' && sail.ab !== 'none', 'dpad=' + sail.dpad + ' ab=' + sail.ab);
    check('No horizontal overflow in sail', sail.overflow);
    await shot('sail');

    /* 4. Diorama: overview, hotspot sheet, book overlay ----------------- */
    const entered = await page.evaluate(() => IslandDiorama.enter('g16-plunder-valley', 'plunder'));
    check('Diorama enter accepted', !!entered);
    await waitFor(() => {
      const st = IslandDiorama.state();
      return Game.g.mode === 'diorama' && st.data && st.rec && st.rec.state === 'ready' && !st.loading;
    }, null, 60000);
    await page.waitForTimeout(300);
    const dia = await page.evaluate(() => {
      const st = IslandDiorama.state();
      return {
        active: IslandDiorama.active(), slug: st.slug, pins: (st.data.hotspots || []).length,
        secrets: (st.data.secrets || []).length, dpr: window.devicePixelRatio
      };
    });
    rec.state.diorama = dia;
    check('Island diorama renders with pins', dia.active && dia.slug === 'g16-plunder-valley' && dia.pins >= 4, JSON.stringify(dia));
    await shot('diorama');

    await tapPin('cache');
    await waitFor(() => (IslandDiorama.state().buttons || []).some((b) => /DIG/.test(String(b.label || ''))), null, 5000);
    const sheet = await page.evaluate(() => ({
      sel: IslandDiorama.state().sel.id,
      buttons: (IslandDiorama.state().buttons || []).map((b) => b.label)
    }));
    rec.state.sheet = sheet;
    check('Hotspot sheet opens from real pin tap', sheet.sel === 'cache' && sheet.buttons.includes('DIG'), JSON.stringify(sheet.buttons));
    await page.waitForTimeout(150);
    await shot('diorama-sheet');
    const closeBtn = await buttonByLabel(/^CLOSE$/);
    check('Hotspot sheet has CLOSE', !!closeBtn);
    if (closeBtn) await sceneTap(closeBtn.x + closeBtn.w / 2, closeBtn.y + closeBtn.h / 2);
    await waitFor(() => !IslandDiorama.state().sel, null, 5000);
    check('Hotspot sheet closes', true);

    const bookBtn = await buttonByLabel(/^JOURNAL /);
    check('HUD JOURNAL target present', !!bookBtn, bookBtn && bookBtn.label);
    if (!bookBtn) throw new Error('missing JOURNAL button');
    const bookCss = await cssOfBufferRect(bookBtn);
    check('Diorama HUD target >= 44 CSS px', bookCss.w >= 44 && bookCss.h >= 44, bookCss.w.toFixed(1) + 'x' + bookCss.h.toFixed(1));
    await sceneTap(bookBtn.x + bookBtn.w / 2, bookBtn.y + bookBtn.h / 2);
    await waitFor(() => IslandDiorama.state().book === true, null, 5000);
    await page.waitForTimeout(150);
    check('Book overlay opens', true);
    await shot('diorama-book');
    await sceneTap(240, 160);
    await waitFor(() => IslandDiorama.state().book === false, null, 5000);
    check('Book overlay closes on tap', true);

    /* 5. Mobile dialogue panel ------------------------------------------ */
    await tapPin('mooring');
    await waitFor(() => (IslandDiorama.state().buttons || []).some((b) => String(b.label || '') === 'TALK'), null, 5000);
    const talkBtn = await buttonByLabel(/^TALK$/);
    if (!talkBtn) throw new Error('missing TALK button');
    await sceneTap(talkBtn.x + talkBtn.w / 2, talkBtn.y + talkBtn.h / 2);
    await waitFor(() => !!IslandDiorama.state().dlg, null, 5000);
    await page.waitForTimeout(150);
    const dlg = await page.evaluate(() => {
      const d = IslandDiorama.state().dlg;
      return d ? { id: d.h && d.h.id, lines: d.lines.length, line: d.line, name: d.h && d.h.name } : null;
    });
    rec.state.dialogue = dlg;
    check('Mobile dialogue panel opens', !!dlg && dlg.id === 'mooring' && dlg.lines >= 2, JSON.stringify(dlg));
    await shot('mobile-dialogue');
    await sceneTap(240, 292);
    await waitFor(() => { const d = IslandDiorama.state().dlg; return !!d && d.line === 1; }, null, 5000);
    await sceneTap(240, 292);
    await waitFor(() => !IslandDiorama.state().dlg, null, 5000);
    check('Dialogue advances and closes on tap', true);

    /* 6. Minigame ------------------------------------------------------- */
    await waitFor(() => window.Minigame && Minigame.atlasReady && Minigame.atlasReady(), null, 60000);
    await tapPin('cache');
    await waitFor(() => (IslandDiorama.state().buttons || []).some((b) => String(b.label || '') === 'DIG'), null, 5000);
    const digBtn = await buttonByLabel(/^DIG$/);
    if (!digBtn) throw new Error('missing DIG button');
    await sceneTap(digBtn.x + digBtn.w / 2, digBtn.y + digBtn.h / 2);
    await waitFor(() => window.Minigame && Minigame.active(), null, 8000);
    await page.waitForTimeout(250);
    const mg = await page.evaluate(() => {
      const s = Minigame.state();
      return { active: Minigame.active(), kind: s.kind, phase: s.phase, name: s.name, tier: s.tier };
    });
    rec.state.minigame = mg;
    check('Minigame launches from hotspot DIG', mg.active && mg.kind === 'dig', JSON.stringify(mg));
    await shot('minigame');
    await page.evaluate(() => { if (IslandDiorama.state().challenge) IslandDiorama.pressB(); else if (Minigame.active()) Minigame.close(); });
    await waitFor(() => !Minigame.active() && !IslandDiorama.state().challenge, null, 5000);
    check('Minigame closes back to diorama', true);

    /* 7. Explore / Cartographer's Trail -------------------------------- */
    const trailStart = await page.evaluate(() => {
      const ok = Trails.start(0);
      Trails.open();
      return ok;
    });
    await waitFor(() => Game.state === 'extra' && Extras.active() && Trails.trail() && Game.g.hotspots && Game.g.hotspots.length > 0, null, 8000);
    await page.waitForTimeout(250);
    const trail = await page.evaluate(() => {
      const t = Trails.trail(), c = Trails.cur();
      return {
        state: Game.state, active: Extras.active(), legs: t ? t.legs.length : 0,
        leg: c ? c.i + 1 : 0, hasCur: !!c, hot: (Game.g.hotspots || []).length
      };
    });
    rec.state.trail = Object.assign({ started: trailStart }, trail);
    check('Explore Trail opens scroll overlay', trailStart === true && trail.state === 'extra' && trail.active && trail.hasCur && trail.legs === 3, JSON.stringify(trail));
    await shot('trail');
    await page.evaluate(() => { if (Extras.active()) Extras.close(); });
    await page.waitForTimeout(150);
    check('Trail overlay closes', await page.evaluate(() => !Extras.active() && Game.state === 'play' && Game.g.mode === 'diorama'));
  } catch (e) {
    rec.errors.page.push('GATE FLOW FAILED: ' + String((e && e.stack) || e));
    try { await page.screenshot({ path: path.join(SHOTS, 'gate-' + view.short + '-failure.png') }); rec.shots.push('gate-' + view.short + '-failure.png'); } catch (e2) { }
  } finally {
    await context.close();
  }

  const errCount = rec.errors.page.length + rec.errors.console.length + rec.errors.http.length;
  const failedChecks = rec.checks.filter((c) => !c.ok).length;
  check('zero page/console/HTTP errors', errCount === 0, 'page=' + rec.errors.page.length + ' console=' + rec.errors.console.length + ' http=' + rec.errors.http.length);
  rec.ok = failedChecks === 0 && errCount === 0;
  return rec;
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const { server, url } = await startServer();
  let browser;
  const report = {
    gate: 'keg-lords-v176',
    generatedAt: new Date().toISOString(),
    url,
    viewports: {},
    summary: { passed: 0, failed: 0, pageErrors: 0, consoleErrors: 0, httpErrors: 0 }
  };
  try {
    browser = await chromium.launch(launchOptions());
    for (const view of VIEWS) {
      console.log('gate ' + view.name + ' ...');
      const rec = await runView(browser, view, url);
      report.viewports[view.name] = rec;
      const passed = rec.checks.filter((c) => c.ok).length;
      const failed = rec.checks.length - passed;
      report.summary.passed += passed;
      report.summary.failed += failed;
      report.summary.pageErrors += rec.errors.page.length;
      report.summary.consoleErrors += rec.errors.console.length;
      report.summary.httpErrors += rec.errors.http.length;
      console.log('  ' + view.name + ': ' + passed + ' passed, ' + failed + ' failed, shots=' + rec.shots.length +
        ', errors page=' + rec.errors.page.length + ' console=' + rec.errors.console.length + ' http=' + rec.errors.http.length);
    }
  } catch (e) {
    report.fatal = String((e && e.stack) || e);
    report.summary.failed++;
    console.error('GATE FATAL: ' + report.fatal);
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
  const totalErrors = report.summary.pageErrors + report.summary.consoleErrors + report.summary.httpErrors;
  report.ok = !report.fatal && report.summary.failed === 0 && totalErrors === 0;
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
  console.log('GATE ' + (report.ok ? 'PASSED' : 'FAILED') + ' :: ' + report.summary.passed + ' passed, ' + report.summary.failed +
    ' failed, ' + totalErrors + ' errors -> ' + path.relative(ROOT, REPORT_PATH));
  process.exit(report.ok ? 0 : 1);
}

main();
