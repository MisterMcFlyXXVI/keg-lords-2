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
  const candidates = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean);
  const exe = candidates.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
  if (exe) opts.executablePath = exe;
  /* optional system-library directory for custom Chromium builds; never hardcoded */
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') });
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
    const capSelBefore = await page.evaluate(() => Pirate.state().sel);
    const capArrows = await page.evaluate(() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect();
      return (Game.g.hotspots || []).filter((h) => h.act === 'pirateprev' || h.act === 'piratenext').map((h) => ({
        act: h.act, x: h.x, y: h.y, w: h.w, h: h.h,
        cssW: h.w * b.width / Viewport.w, cssH: h.h * b.height / Viewport.h
      }));
    });
    const capArrowOk = capArrows.length === 2 && capArrows.every((a) => a.cssW >= 44 && a.cssH >= 44);
    check('Captain left/right arrows present >= 44 CSS px', capArrowOk, capArrows.map((a) => a.act + ' ' + a.cssW.toFixed(1) + 'x' + a.cssH.toFixed(1)).join(', '));
    const nextArrow = capArrows.find((a) => a.act === 'piratenext');
    if (!nextArrow) throw new Error('missing Captain next arrow');
    await bufferTap(nextArrow.x + nextArrow.w / 2, nextArrow.y + nextArrow.h / 2);
    await page.waitForTimeout(150);
    const capAdvance = await page.evaluate(() => ({
      sel: Pirate.state().sel, n: Pirate.slots().length, bases: Pirate.slots().map((p) => p.base), name: Pirate.current().name,
      /* Costume lives in the page, not in Node: read its roster inside the browser */
      costume: window.Costume ? { n: Costume.bases.length, male: Costume.bases.filter((b) => b.gender === 'male').length, female: Costume.bases.filter((b) => b.gender === 'female').length } : null
    }));
    rec.state.captainArrow = capAdvance;
    check('Captain roster lists 10 distinct bases (5 male, 5 female)', capAdvance.n === 10 && new Set(capAdvance.bases).size === 10 && !!capAdvance.costume && capAdvance.costume.n === 10 && capAdvance.costume.male === 5 && capAdvance.costume.female === 5, capAdvance.bases.join(','));
    check('Captain arrow advances selection', capAdvance.sel === (capSelBefore + 1) % capAdvance.n, 'sel ' + capSelBefore + ' -> ' + capAdvance.sel + ' ' + capAdvance.name);
    const confirmHot = await page.evaluate(() => {
      const h = (Game.g.hotspots || []).find((x) => x.act === 'pirateconfirm');
      return h ? { x: h.x, y: h.y, w: h.w, h: h.h } : null;
    });
    check('Captain confirm hotspot present', !!confirmHot);
    if (!confirmHot) throw new Error('missing Captain confirm hotspot');
    const confirmClear = await page.evaluate((h) => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect();
      const r = {
        left: b.left + h.x / Viewport.w * b.width, right: b.left + (h.x + h.w) / Viewport.w * b.width,
        top: b.top + h.y / Viewport.h * b.height, bottom: b.top + (h.y + h.h) / Viewport.h * b.height
      };
      function hits(id) {
        const el = document.getElementById(id); if (!el || getComputedStyle(el).display === 'none') return false;
        const q = el.getBoundingClientRect();
        return r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top;
      }
      return { portrait: !!Viewport.portrait, dpad: hits('dpad'), ab: hits('abtns') };
    }, confirmHot);
    check('Portrait confirm plate clears touch controls', !confirmClear.portrait || (!confirmClear.dpad && !confirmClear.ab), JSON.stringify(confirmClear));
    await bufferTap(confirmHot.x + confirmHot.w / 2, confirmHot.y + confirmHot.h / 2);

    /* 2b. 5-beat Keg Lords intro cutscene ------------------------------- */
    const EXPECT_CUT = [
      'Fair winds through the jagged crags... a quiet crossing before the real hunt begins.',
      "Storms tear the sky and bones rise from the surf\u2014hold the wheel, we're ambushed!",
      "Cold water swallows the planks... the ship's going under and the deep claims the helm.",
      'A pale lantern, a ringing bell, and a heavy door standing wide... not the end of the road yet.',
      'Step through the frame into warm sunlight and tavern song\u2014Golden Sands awaits.'
    ];
    const EXPECT_CUE = ['crags', 'storm', 'sinking', 'ferry', 'golden'];
    const cutShot = async (n) => {
      await waitFor((want) => window.Intro && Intro.cutsceneActive() && Intro.cutState() && Intro.cutState().beat === want && Intro.cutState().imgReady, n, 15000);
      await page.waitForTimeout(650);
      const info = await page.evaluate(() => ({ st: Intro.cutState(), skip: Intro.cutSkipRect(), phase: Intro.phase(), state: Game.state }));
      const css = await cssOfBufferRect(info.skip);
      const art = await page.evaluate(() => {
        const c = document.getElementById('screen'), x = c.getContext('2d');
        const d = x.getImageData(0, 0, c.width, c.height).data, seen = {};
        for (let i = 0; i < d.length; i += 4 * 97) seen[(d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)] = 1;
        return Object.keys(seen).length;
      });
      check('Cutscene beat ' + n + ' caption matches script', info.st.caption === EXPECT_CUT[n - 1], info.st.caption);
      check('Cutscene beat ' + n + ' painting + cue', info.st.imgReady && new RegExp('scene-' + n + '-').test(info.st.img) && info.st.cue === EXPECT_CUE[n - 1], info.st.img + ' / ' + info.st.cue);
      check('Cutscene beat ' + n + ' settles after its curtain transition', info.st.transitioning === false, 'trans=' + info.st.trans);
      check('Cutscene beat ' + n + ' SKIP >= 44 CSS px', css.w >= 44 && css.h >= 44, css.w.toFixed(1) + 'x' + css.h.toFixed(1));
      check('Cutscene beat ' + n + ' paints varied pixel art', art >= 12, 'colour buckets=' + art);
      await shot('cut-' + n);
      return info;
    };
    await waitFor(() => window.Intro && Intro.cutsceneActive && Intro.cutsceneActive(), null, 15000);
    const cut1 = await cutShot(1);
    rec.state.cut1 = { beat: cut1.st.beat, cue: cut1.st.cue, img: cut1.st.img, phase: cut1.phase, state: cut1.state };
    check('Cutscene starts on beat 1 after captain confirm', cut1.st.beat === 1 && cut1.st.total === 5 && cut1.phase === 'cutscene', JSON.stringify({ beat: cut1.st.beat, phase: cut1.phase }));
    const cutChrome = await page.evaluate(() => ({
      top: getComputedStyle(document.getElementById('topRight')).display,
      dpad: getComputedStyle(document.getElementById('dpad')).display,
      ab: getComputedStyle(document.getElementById('abtns')).display,
      overflow: document.documentElement.scrollWidth <= innerWidth
    }));
    check('Cutscene hides HUD clusters (no overlap)', cutChrome.top === 'none' && cutChrome.dpad === 'none' && cutChrome.ab === 'none', JSON.stringify(cutChrome));
    check('No horizontal overflow in cutscene', cutChrome.overflow);
    if (view.short === '390') {
      /* portrait path: tap, Enter, A key (KeyZ) and tap through all 5 beats into the wake-up */
      await bufferTap(240, 140);
      await waitFor(() => Intro.cutState() && Intro.cutState().transitioning === true, null, 3000);
      const tr1 = await page.evaluate(() => Intro.cutState());
      check('Curtain closes over the old beat before the swap', tr1.transitioning === true && tr1.beat === 1, JSON.stringify({ beat: tr1.beat, trans: tr1.trans }));
      await page.waitForTimeout(120);
      await shot('cut-transition');
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 2 && !Intro.cutState().transitioning, null, 5000);
      check('Tap advances cutscene to beat 2', true);
      await cutShot(2);
      await page.keyboard.press('Enter');
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 3 && !Intro.cutState().transitioning, null, 5000);
      check('Enter advances cutscene to beat 3', true);
      await cutShot(3);
      await page.keyboard.press('KeyZ');
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 4 && !Intro.cutState().transitioning, null, 5000);
      check('A key advances cutscene to beat 4', true);
      await cutShot(4);
      await bufferTap(240, 140);
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 5 && !Intro.cutState().transitioning, null, 5000);
      check('Tap advances cutscene to beat 5', true);
      await cutShot(5);
      await bufferTap(240, 140);
      await waitFor(() => Intro.cutState() && Intro.cutState().transitioning === true, null, 3000);
      check('Final beat closes its curtain into the wake-up', await page.evaluate(() => { const s = Intro.cutState(); return !!s && s.beat === 5 && s.transitioning === true; }));
    } else {
      /* landscape path: Enter, A key (KeyA), tap to beat 4, then the on-canvas SKIP plate ends the intro */
      await page.keyboard.press('Enter');
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 2 && !Intro.cutState().transitioning, null, 5000);
      check('Enter advances cutscene to beat 2', true);
      await cutShot(2);
      await page.keyboard.press('KeyA');
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 3 && !Intro.cutState().transitioning, null, 5000);
      check('A key advances cutscene to beat 3', true);
      await cutShot(3);
      await bufferTap(240, 140);
      await waitFor(() => Intro.cutState() && Intro.cutState().beat === 4 && !Intro.cutState().transitioning, null, 5000);
      check('Tap advances cutscene to beat 4', true);
      await cutShot(4);
      const sk = await page.evaluate(() => Intro.cutSkipRect());
      await bufferTap(sk.x + sk.w / 2, sk.y + sk.h / 2);
    }
    await waitFor(() => window.Intro && !Intro.cutsceneActive() && Intro.phase() !== 'cutscene', null, 8000);
    const handoff = await page.evaluate(() => ({ cut: Intro.cutsceneActive(), phase: Intro.phase(), cue: window.Chiptune ? Chiptune.cue() : null, hud: (Game.g.hotspots || []).length }));
    rec.state.handoff = handoff;
    check('Cutscene hands off cleanly to the wake-up', handoff.cut === false && handoff.phase === 'wake' && handoff.cue === null, JSON.stringify(handoff));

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
    check('Pan reaches Larinna outside the tavern', intro.act === 'larinna', intro.act);
    await sceneTap(intro.points.larinna.x, intro.points.larinna.y);
    await waitFor(() => IslandDiorama.introState().act === 'offer', null, 5000);
    await page.waitForTimeout(200);
    const buyBtn = await buttonByLabel(/BUY SLOOP|NEED 2,000 G/);
    check('Larinna mobile offer panel opens', !!buyBtn, buyBtn && buyBtn.label);
    if (!buyBtn) throw new Error('missing Larinna offer button');
    await sceneTap(buyBtn.x + buyBtn.w / 2, buyBtn.y + buyBtn.h / 2);
    await page.waitForFunction(() => { var m = document.getElementById('shipmodal'); return m && m.classList.contains('on'); }, null, { timeout: 5000 });
    /* type the sloop name through the DOM field; a headless shell that drops synthetic text insertion gets the same input event a real keyboard fires */
    await page.click('#shipNameInput');
    await page.keyboard.type('GATE RUNNER');
    const nameTyped = await page.evaluate(() => !!document.getElementById('shipNameInput').value);
    if (!nameTyped) await page.evaluate(() => {
      const inp = document.getElementById('shipNameInput');
      inp.value = 'GATE RUNNER';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await waitFor(() => { const i = document.getElementById('shipNameInput'); return !!i && i.value === 'GATE RUNNER'; }, null, 5000);
    await page.click('#shipNameSave');
    await waitFor(() => IslandDiorama.introState() && IslandDiorama.introState().act === 'walk', null, 4000);
    check('Buying the sloop starts the walk to the ship', await page.evaluate(() => IslandDiorama.introState().act === 'walk'), 'walk');
    await page.waitForTimeout(650);
    await shot('walk');
    await waitFor(() => window.Intro && Intro.castoffActive() && Game.state === 'play' && Game.g.mode === 'sail', null, 9000);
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
    const bookFit = await page.evaluate((b) => {
      if (!window.Viewport || !Viewport.mobile) return { ok: true, shown: b.label };
      const max = Math.max(4, Math.floor((b.w - 14) / 12));
      const shown = Viewport.clipText(String(b.label || ''), max);
      return { ok: shown === String(b.label || '').toUpperCase(), shown: shown };
    }, bookBtn);
    check('HUD JOURNAL label is fully visible', bookFit.ok, bookFit.ok ? bookBtn.label : bookFit.shown);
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

    /* 4b. Simulated iPhone safe-area insets keep the HUD on screen ------- */
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--safeT', '47px');
      document.documentElement.style.setProperty('--safeB', '34px');
      window.dispatchEvent(new Event('resize'));
    });
    let safeHudOk = false;
    try {
      await waitFor(() => {
        const V = Viewport, bs = IslandDiorama.state().buttons || [];
        const ship = bs.find((b) => String(b.label || '') === '< SHIP');
        const map = bs.find((b) => String(b.label || '') === 'MAP');
        if (!ship || !map || !(V.safeCss.top >= 47) || !(V.safe.bottom > 0)) return false;
        const stageTop = parseFloat(getComputedStyle(document.getElementById('stage')).top) || 0;
        const cvTop = document.getElementById('screen').getBoundingClientRect().top;
        if (stageTop < 47 || cvTop < 47) return false;
        const f = V.portrait ? Math.round(V.h * 0.30) : 0;
        return ship.y + f >= V.safe.top && map.y + map.h + f <= V.h - V.safe.bottom;
      }, null, 5000);
      safeHudOk = true;
    } catch (e) { }
    check('Game shell and diorama HUD clear simulated iPhone safe areas', safeHudOk, safeHudOk ? 'stage + SHIP + MAP inside insets' : 'HUD overlaps safe insets');
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('--safeT');
      document.documentElement.style.removeProperty('--safeB');
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => {
      const V = Viewport, f = V.portrait ? Math.round(V.h * 0.30) : 0;
      const ship = (IslandDiorama.state().buttons || []).find((b) => String(b.label || '') === '< SHIP');
      const stageTop = parseFloat(getComputedStyle(document.getElementById('stage')).top) || 0;
      return !!ship && ship.y + f === 0 && V.safeCss.top === 0 && stageTop === 0;
    }, null, { timeout: 5000 });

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

    /* 7b. Commendations touch page arrows ------------------------------ */
    const cmdNav = await page.evaluate(() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect(), x = c.getContext('2d');
      const C = Cmd.state(); C.tab = 0; C.sel = 0;
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
      const hot = Cmd.draw(x, Game.g) || [];
      x.restore();
      /* the mobile Commendations pager is a PREV / NEXT button row under the commendation rows */
      const down = hot.find((h) => h.act === 'commendnext');
      const before = C.sel;
      if (down && down.fn) down.fn();
      const after = C.sel;
      return {
        down: down ? { w: down.w * b.width / Viewport.w, h: down.h * b.height / Viewport.h } : null,
        before: before, after: after
      };
    });
    rec.state.commend = cmdNav;
    check('Commendations NEXT pager >= 44 CSS px', !!cmdNav.down && cmdNav.down.w >= 44 && cmdNav.down.h >= 44, JSON.stringify(cmdNav.down));
    check('Commendations NEXT pager moves to the next page', cmdNav.after > cmdNav.before, 'sel ' + cmdNav.before + ' -> ' + cmdNav.after);

    /* 8. Cutscene B-key skip (fresh re-entry at the end of the flow) ----- */
    await page.evaluate(() => { if (window.Intro && Intro.begin) { Intro.fadeIn(0.5); Intro.begin(); } });
    await waitFor(() => window.Intro && Intro.cutsceneActive() && Intro.cutState() && Intro.cutState().beat === 1, null, 8000);
    await page.keyboard.press('KeyB');
    await waitFor(() => window.Intro && !Intro.cutsceneActive() && Intro.phase() !== 'cutscene', null, 8000);
    const bskip = await page.evaluate(() => ({ cut: Intro.cutsceneActive(), phase: Intro.phase(), cue: window.Chiptune ? Chiptune.cue() : null }));
    rec.state.bskip = bskip;
    check('B key skips the cutscene straight into the opening', bskip.cut === false && bskip.phase === 'wake' && bskip.cue === null, JSON.stringify(bskip));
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
    gate: 'keg-lords-v217',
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
    report.fallback = 'Chromium could not launch. Install Playwright Chromium with system libraries (npx playwright install --with-deps chromium), or set KL_CHROME (and KL_LIB_PATH if the build needs extra shared libraries). The gate wrote this fatal report and did not fabricate results.';
    report.summary.failed++;
    console.error('GATE FATAL: ' + report.fatal);
    console.error('GATE FALLBACK: ' + report.fallback);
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
