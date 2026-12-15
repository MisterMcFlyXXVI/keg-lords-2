/* Keg Lords modular costume verification (v162):
 * Serves the game at http://127.0.0.1:3000/ and drives headless Chromium to capture:
 *   1. verify_shots/pirate-outfit-slice.png           contact sheet: 6 ragged starter bases + 6 outfits/colorways at 1x/3x + 32x32 rounded busts
 *   2. verify_shots/pirate-ship-sea.png               sloop under sail with the quantized bow figurehead + vessel-proportion deck captain
 *      verify_shots/pirate-ship-sea-closeup.png       5x nearest-neighbour crop of the live buffer around figurehead and helm
 *   3. verify_shots/pirate-island-1-golden-sands.png  starter rags + Grand Admiral on Golden Sands Outpost
 *      verify_shots/pirate-island-pins.png            outpost overview with crisp 48x48 de-fringed shield pins
 *   4. verify_shots/pirate-island-2-different-biome.png Weathered Seadog + Crimson Sea Dog (Midnight) on Rimehold Outpost
 *   5. verify_shots/pirate-ship-sea-fishing.png       Grand Admiral pirate rail-fishing from the sloop, line cast over the water
 * Plus verify_shots/costume-report.json with pixel/outline/cache assertions.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const PORT = 3000;
const BASE = 'http://127.0.0.1:' + PORT + '/';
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
    server.listen(PORT, '127.0.0.1', () => resolve({ server, url: BASE }));
  });
}

function launchOptions() {
  const opts = { headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => fs.existsSync(p));
  if (exe) opts.executablePath = exe;
  const lib = '/tmp/sysroot/usr/lib/x86_64-linux-gnu';
  if (exe && fs.existsSync(lib)) opts.env = Object.assign({}, process.env, { LD_LIBRARY_PATH: lib });
  return opts;
}

function wire(page, rec) {
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => rec.errors.page.push(String((e && e.stack) || e)));
  page.on('console', (msg) => { if (msg.type() === 'error') rec.errors.console.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) rec.errors.http.push(res.status() + ' ' + res.url()); });
  page.on('requestfailed', (req) => { const f = req.failure(); rec.errors.http.push('FAILED ' + req.url() + ' :: ' + (f ? f.errorText : 'unknown')); });
}

/* ------------------------------------------------------------ 1. contact sheet */
async function captureSheet(browser, rec) {
  const W = 1680, H = 768;
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && Art.font && Art.font.gold, null, { timeout: 30000 });
  await page.waitForTimeout(300);

  const info = await page.evaluate(() => {
    const W = 1680, H = 768, x0 = 41, colW = 258, gap = 10, cardH = 258;
    const cv = document.createElement('canvas'); cv.id = 'sheet'; cv.width = W; cv.height = H;
    cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;display:block;';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    function dither(x, y, w, h, c1, c2) { ctx.fillStyle = c1; ctx.fillRect(x, y, w, h); ctx.fillStyle = c2; for (let j = 0; j < h; j++) for (let i = (j & 1); i < w; i += 2) ctx.fillRect(x + i, y + j, 1, 1); }
    function T(s, x, y, o) { Art.text(ctx, s, x, y, o || {}); }

    /* backdrop + header */
    px(0, 0, W, H, '#0c1319');
    dither(x0, 0, W - 2 * x0, 71, '#0f1a22', '#12212b');
    T('MODULAR LAYERED SPRITE SYSTEM', W / 2, 16, { scale: 3, color: 'gold', align: 'center', shadow: 'ink' });
    T('KEG LORDS 2  -  32x40 STARTER BASES + BOOTS / COAT / HAT LAYER STACKS  -  ISLAND-MATCHED PIXEL LIGHTING', W / 2, 48, { scale: 2, color: 'bone', align: 'center', shadow: 'ink' });
    px(x0, 70, W - 2 * x0, 2, '#d4a84f'); px(x0, 72, W - 2 * x0, 1, '#5a4528');

    function drawCard(cx, cy, info) {
      const x = cx, y = cy;
      px(x, y, colW, cardH, '#1b140e');
      px(x + 1, y + 1, colW - 2, cardH - 2, '#13222c');
      px(x + 2, y + 2, colW - 4, 1, '#2a4352'); px(x + 2, y + 2, 1, cardH - 4, '#223848');
      px(x + 3, y + 3, 2, 2, '#d4a84f'); px(x + colW - 5, y + 3, 2, 2, '#d4a84f');
      px(x + 3, y + cardH - 5, 2, 2, '#5a4528'); px(x + colW - 5, y + cardH - 5, 2, 2, '#5a4528');
      T(info.title, x + colW / 2, y + 11, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
      T(info.sub, x + colW / 2, y + 30, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      px(x + 10, y + 41, colW - 20, 1, '#2a4352');

      /* 1x strip */
      px(x + 10, y + 47, colW - 20, 51, '#0c1720');
      px(x + 10, y + 47, colW - 20, 1, '#1f3340'); px(x + 10, y + 97, colW - 20, 1, '#1f3340');
      px(x + 10, y + 47, 1, 51, '#1f3340'); px(x + colW - 11, y + 47, 1, 51, '#1f3340');
      ctx.drawImage(info.strip, x + 65, y + 52);
      px(x + 11, y + 92, 126, 1, 'rgba(20,14,10,0.35)');
      T('1x', x + 14, y + 51, { scale: 1, color: 'steel', shadow: 'ink' });
      T('4 FRAMES', x + colW - 14, y + 51, { scale: 1, color: 'steel', align: 'right', shadow: 'ink' });

      /* 3x sprite on island sand + timber pier */
      const bx = x + 10, by = y + 102, bw = 113, bh = 134;
      px(bx, by, bw, bh, '#c9a26a');
      dither(bx, by, bw, 90, '#c9a26a', '#d3ad76');
      dither(bx + 2, by + 2, 40, 26, '#d6b17b', '#e4c48f');
      dither(bx + bw - 52, by + 54, 50, 36, '#bb905b', '#a67d4d');
      px(bx, by + 90, bw, bh - 90, '#8a623f');
      px(bx, by + 90, bw, 1, '#c59a63'); px(bx, by + 91, bw, 1, '#a57b4c'); px(bx, by + 93, bw, 1, '#5c3f28');
      for (let pl = 104; pl < bh - 2; pl += 11) px(bx, by + pl, bw, 1, '#6f4c2e');
      dither(bx + 2, by + 96, bw - 4, bh - 100, '#8a623f', '#7d5736');
      px(bx + 8, by + 104, bw - 16, 1, '#4e3624'); px(bx + 4, by + 118, 2, 2, '#3a281b'); px(bx + bw - 6, by + 118, 2, 2, '#3a281b');
      px(bx, by, bw, 1, '#1f3340'); px(bx, by + bh - 1, bw, 1, '#1f3340'); px(bx, by, 1, bh, '#1f3340'); px(bx + bw - 1, by, 1, bh, '#1f3340');
      ctx.drawImage(info.frame, bx + 8, by + 5, 96, 120);
      T('3x', bx + 4, by + bh - 11, { scale: 1, color: 'gold', shadow: 'ink' });

      /* 32x32 bust 3x */
      const bx2 = x + 135, by2 = y + 102;
      px(bx2, by2, bw, bh, '#0f1b24');
      dither(bx2 + 1, by2 + 1, bw - 2, bh - 2, '#0f1b24', '#13242f');
      dither(bx2 + 2, by2 + 2, 30, 22, '#15303c', '#183845');
      px(bx2 + 5, by2 + 11, 102, 102, '#d4a84f');
      px(bx2 + 6, by2 + 12, 100, 100, '#1a120e');
      ctx.drawImage(info.bust, bx2 + 8, by2 + 14, 96, 96);
      px(bx2 + 7, by2 + 13, 98, 1, 'rgba(255,215,154,0.28)');
      T('32x32 BUST 3x', bx2 + Math.floor(bw / 2), by2 + 121, { scale: 1, color: 'brass', align: 'center', shadow: 'ink' });
      px(bx2, by2, bw, 1, '#1f3340'); px(bx2, by2 + bh - 1, bw, 1, '#1f3340'); px(bx2, by2, 1, bh, '#1f3340'); px(bx2 + bw - 1, by2, 1, bh, '#1f3340');

      T(info.foot, x + colW / 2, y + 244, { scale: 1, color: 'parch', align: 'center', shadow: 'ink' });
    }

    /* section 1: starter bases in rags */
    T('01  SIX STARTER PIRATES - PLAIN UNPAINTED RAGS', x0, 80, { scale: 2, color: 'gold', shadow: 'ink' });
    T('SHIRT + PATCHED BREECHES + ROPE BELT + BARE / WRAPPED FEET - 4-FRAME CYCLE HEADBOB [0, -1, 0, +1]', W - x0, 84, { scale: 1, color: 'teal', align: 'right', shadow: 'ink' });
    const baseSub = {
      deckhand: 'SLIM BUILD - BARE FEET - SHORT HAIR',
      cooper: 'BROAD BUILD - BARE FEET - FULL BEARD',
      seadog: 'BROAD BUILD - PEG LEG - GREY BEARD',
      lookout: 'TALL BUILD - HOOK HAND - PONYTAIL',
      rigger: 'STOUT BUILD - WRAPPED FEET - STUBBLE',
      castaway: 'SLIM BUILD - WRAPPED FEET - HEADBAND + SCAR'
    };
    const baseFoot = {
      deckhand: 'BASE 1/6 - SLIM - DECKHAND', cooper: 'BASE 2/6 - BROAD - COOPER', seadog: 'BASE 3/6 - BROAD - PEG LEG',
      lookout: 'BASE 4/6 - TALL - HOOK HAND', rigger: 'BASE 5/6 - STOUT - WRAPPED FEET', castaway: 'BASE 6/6 - SLIM - HEADBAND + SCAR'
    };
    Costume.bases.forEach((b, i) => {
      const cx = x0 + i * (colW + gap), cy = 100;
      const opts = { base: b.id, outfit: null, patch: null };
      drawCard(cx, cy, {
        title: b.name.toUpperCase(), sub: baseSub[b.id] || '', foot: baseFoot[b.id] || '',
        strip: Costume.composeStrip(opts, 'down'),
        frame: Costume.composeFrame(opts, 'right', 1),
        bust: Portraits.captainBust({ base: b.id, outfit: null, patch: null })
      });
    });

    /* section 2: outfit / colorway combos */
    const sec2 = 368;
    T('02  SIX OUTFIT / COLORWAY COMBOS - MODULAR BOOTS + COAT + HAT', x0, sec2, { scale: 2, color: 'gold', shadow: 'ink' });
    T('EACH COMBO SHOWN ON A DIFFERENT STARTER BASE - LAYER STRIPS CACHED PER FIT', W - x0, sec2 + 4, { scale: 1, color: 'teal', align: 'right', shadow: 'ink' });
    const combos = [
      { outfit: 'bilge:driftwood', base: 'deckhand', sub: 'DRIFTWOOD & RUST - RAGGED BANDANA TRICORN', foot: 'ON LEAN DECKHAND - BOOTS + COAT + HAT' },
      { outfit: 'bilge:saltmoss', base: 'cooper', sub: 'SALT-MOSS & TAR - RAGGED BANDANA TRICORN', foot: 'ON BURLY COOPER - BOOTS + COAT + HAT' },
      { outfit: 'admiral:navy', base: 'lookout', sub: 'ROYAL NAVY & GOLD - PLUMED BICORNE', foot: 'ON TALL LOOKOUT - HOOK + BOOTS + COAT + HAT' },
      { outfit: 'admiral:ivory', base: 'castaway', sub: 'IVORY & CRIMSON - PLUMED BICORNE', foot: 'ON SCRAPPY CASTAWAY - BOOTS + COAT + HAT' },
      { outfit: 'seadog:blood', base: 'rigger', sub: 'BLOOD & BRASS - BUCKLED LEATHER TRICORN', foot: 'ON STOUT RIGGER - BOOTS + COAT + HAT' },
      { outfit: 'seadog:midnight', base: 'seadog', sub: 'MIDNIGHT & PEWTER - BUCKLED LEATHER TRICORN', foot: 'ON WEATHERED SEADOG - PEG LEG + LAYERS' }
    ];
    combos.forEach((c, i) => {
      const meta = Costume.outfitMeta(c.outfit);
      const cx = x0 + i * (colW + gap), cy = sec2 + 20;
      const opts = { base: c.base, outfit: c.outfit, patch: null };
      drawCard(cx, cy, {
        title: meta.styleName.toUpperCase(), sub: c.sub, foot: c.foot,
        strip: Costume.composeStrip(opts, 'down'),
        frame: Costume.composeFrame(opts, 'right', 1),
        bust: Portraits.captainBust({ base: c.base, outfit: c.outfit, patch: null })
      });
    });

    /* footer: palette & light rules */
    const fy = 666, fh = 84;
    px(x0, fy, W - 2 * x0, fh, '#1b140e');
    px(x0 + 1, fy + 1, W - 2 * x0 - 2, fh - 2, '#101d26');
    px(x0 + 3, fy + 3, 2, 2, '#d4a84f'); px(x0 + W - 2 * x0 - 5, fy + 3, 2, 2, '#d4a84f');
    T('LIGHTING & PALETTE RULES', x0 + 12, fy + 8, { scale: 2, color: 'gold', shadow: 'ink' });
    T('ALL FRAMES CACHED AS 128x40 4-FRAME STRIPS', W - x0 - 12, fy + 12, { scale: 1, color: 'teal', align: 'right', shadow: 'ink' });
    const sw = [
      ['#1a120e', 'WARM UMBER INK - NEVER #000000'],
      ['#140e0a', 'CONTACT SHADOW UNDER BOOTS 45%'],
      ['#ffd79a', 'TOP-LEFT WARM SUNLIGHT'],
      ['#13242c', 'COOL SLATE / TEAL-SHIFTED SHADOW'],
      ['#d9a56e', '1px WARM BOUNCE-LIGHT SOLE EDGE']
    ];
    let sx = x0 + 14;
    sw.forEach(([col, lab]) => {
      px(sx - 1, fy + 32, 20, 18, '#1a120e');
      px(sx, fy + 33, 18, 16, col);
      px(sx, fy + 33, 18, 1, 'rgba(255,240,200,0.55)');
      T(lab, sx + 25, fy + 37, { scale: 1, color: 'bone', shadow: 'ink' });
      sx += 25 + lab.length * 6 + 14;
    });
    T('DITHERED 4-TONE RAMPS - #1a120e OUTLINES - #140e0a UNDER-BOOT SHADOW - TOP-LEFT SUN / COOL SHADE - BOOTS / COAT / HAT LAYERED AND CACHED PER FIT', x0 + 14, fy + 61, { scale: 1, color: 'parch', shadow: 'ink' });

    /* pixel assertions on every composed strip */
    function scan(canvas) {
      const g = canvas.getContext('2d'), d = g.getImageData(0, 0, canvas.width, canvas.height).data;
      let pureBlack = 0, ink = 0, contact = 0, opaque = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], gg = d[i + 1], b = d[i + 2], a = d[i + 3];
        if (!a) continue;
        opaque++;
        if (r === 0 && gg === 0 && b === 0) pureBlack++;
        if (a === 255 && Math.abs(r - 26) <= 2 && Math.abs(gg - 18) <= 2 && Math.abs(b - 14) <= 2) ink++;
        if (a > 70 && a < 160 && Math.abs(r - 20) <= 8 && Math.abs(gg - 14) <= 8 && Math.abs(b - 10) <= 8) contact++;
      }
      return { pureBlack, ink, contact, opaque };
    }
    const scans = {};
    Costume.bases.forEach((b) => {
      const opts = { base: b.id, outfit: null, patch: null };
      scans['base:' + b.id] = scan(Costume.composeStrip(opts, 'down'));
      scans['base-r:' + b.id] = scan(Costume.composeStrip(opts, 'right'));
    });
    Costume.outfits.forEach((id) => {
      const opts = { outfit: id };
      scans['outfit:' + id] = scan(Costume.composeStrip(opts, 'down'));
      scans['outfit-r:' + id] = scan(Costume.composeStrip(opts, 'right'));
    });
    /* bust variance across bases/outfits */
    const bustSigs = {};
    function sig(c2) { const dd = c2.getContext('2d').getImageData(0, 0, 32, 32).data; let h = 0, nz = 0; for (let i = 0; i < dd.length; i++) { h = (h + dd[i] * ((i % 7) + 1)) >>> 0; if (dd[i + 3]) nz++; } return nz + ':' + h; }
    Costume.bases.forEach((b) => { bustSigs['base:' + b.id] = sig(Portraits.captainBust({ base: b.id, outfit: null })); });
    Costume.outfits.forEach((id) => { bustSigs['outfit:' + id] = sig(Portraits.captainBust({ outfit: id })); });
    return {
      bases: Costume.bases.map((b) => b.id), outfits: Costume.outfits.slice(),
      scans, bustSigs, cache: (Costume.cacheInfo ? Costume.cacheInfo() : null),
      outfitsMeta: Costume.outfits.map((id) => Costume.outfitMeta(id))
    };
  });
  await page.waitForTimeout(250);
  const file = 'pirate-outfit-slice.png';
  await page.screenshot({ path: path.join(SHOTS, file), clip: { x: 0, y: 0, width: W, height: H } });
  rec.shots.push(file);
  rec.sheet = info;
  rec.checks.push({ name: 'six starter bases', ok: info.bases.length === 6, detail: info.bases.join(',') });
  rec.checks.push({ name: 'six outfit combos', ok: info.outfits.length === 6 && new Set(info.outfits).size === 6, detail: info.outfits.join(',') });
  const badBlack = Object.keys(info.scans).filter((k) => info.scans[k].pureBlack > 0);
  rec.checks.push({ name: 'no pure #000000 pixels in any composed strip', ok: badBlack.length === 0, detail: badBlack.join(',') });
  const badInk = Object.keys(info.scans).filter((k) => info.scans[k].ink < 40);
  rec.checks.push({ name: 'warm umber ink #1a120e outlines present', ok: badInk.length === 0, detail: badInk.join(',') });
  const badShadow = Object.keys(info.scans).filter((k) => info.scans[k].contact < 4);
  rec.checks.push({ name: 'grounded #140e0a contact shadow present', ok: badShadow.length === 0, detail: badShadow.join(',') });
  rec.checks.push({ name: 'distinct busts per base', ok: new Set(info.bases.map((b) => info.bustSigs['base:' + b])).size === 6, detail: '' });
  rec.checks.push({ name: 'distinct busts per outfit', ok: new Set(info.outfits.map((o) => info.bustSigs['outfit:' + o])).size === 6, detail: '' });
  await context.close();
}

/* ------------------------------------------------------------ 2/3/4. in-game scenes */
async function bootToSail(browser, rec) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.IslandDiorama && window.Pirate && window.Arc && window.Intro && window.Extras, null, { timeout: 30000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => { Pirate.open(); Pirate.confirm(); });
  await page.waitForFunction(() => { const st = window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState(); return st && st.act === 'wake'; }, null, { timeout: 30000 });
  await page.evaluate(() => {
    try { if (window.Crew && Crew.S && (Crew.S.personal | 0) < 5000) { Crew.S.personal = 5000; if (Crew.save) Crew.save(); } } catch (e) { }
    try { if (window.Arc && Arc.buySloop) Arc.buySloop(); } catch (e) { }
    try { IslandDiorama.finishIntro(); } catch (e) { }
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => { try { if (window.Intro && Intro.skipCastoff) Intro.skipCastoff(); } catch (e) { } });
  await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 30000 });
  await page.waitForTimeout(700);
  return { context, page };
}

async function enterIsland(page, slug, cam) {
  await page.evaluate((slug) => { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); }, slug);
  await page.waitForTimeout(250);
  const target = await page.evaluate((slug) => {
    const all = (window.World && World.islands) ? World.islands : [];
    let isl = all.find((i) => i.slug === slug);
    if (!isl) isl = all.find((i) => i.kind === 'outpost' && i.slug);
    return isl ? { slug: isl.slug, id: isl.id, name: isl.name || isl.slug, biome: isl.biome || '' } : null;
  }, slug);
  if (!target) throw new Error('island not found: ' + slug);
  await page.evaluate((t) => { IslandDiorama.enter(t.slug, t.id); }, target);
  await page.waitForFunction(() => {
    const st = window.IslandDiorama && IslandDiorama.state && IslandDiorama.state();
    return st && st.active && !st.loading && st.rec && st.rec.state === 'ready' && st.data;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(500);
  /* lean the chart camera in to a painted pier / beach so the 32x40 sprites read at scene scale on the map */
  await page.evaluate((cam) => {
    const st = IslandDiorama.state();
    st.cx = cam.cx; st.cy = cam.cy; st.zoom = cam.zoom; st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
    st.t = (st.t || 0);
  }, cam);
  await page.waitForTimeout(700);
  target.cam = cam;
  return target;
}

async function overlayScene(page, cfg) {
  await page.evaluate((cfg) => {
    const old = document.getElementById('shot-ov'); if (old) old.remove();
    const sc = document.getElementById('screen');
    const r = sc.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ov = document.createElement('canvas'); ov.id = 'shot-ov';
    ov.width = vw; ov.height = vh;
    ov.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;';
    document.body.appendChild(ov);
    const c = ov.getContext('2d'); c.imageSmoothingEnabled = false;
    /* transparent overlay: the high-resolution #scenic chart and the 480x320 buffer stay visible underneath */
    const S = r.width / 480;
    function plate(x, y, w, h) {
      c.fillStyle = 'rgba(12,19,25,0.86)'; c.fillRect(x, y, w, h);
      c.strokeStyle = '#1a120e'; c.lineWidth = 4; c.strokeRect(x - 2, y - 2, w + 4, h + 4);
      c.strokeStyle = '#d4a84f'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
    function text(s, cx, y, color, scale, align) {
      const w = s.length * 6 * scale - scale;
      const x0 = align === 'center' ? Math.round(cx - w / 2) : Math.round(cx);
      const h = 7 * scale;
      plate(x0 - 10, y - 6, w + 20, h + 12);
      Art.text(c, s, x0, y, { scale: scale, color: color, shadow: 'ink' });
    }
    /* top banner, seated below the diorama title bar */
    const bw1 = cfg.banner.length * 6 * 2 - 2, bw2 = cfg.sub.length * 6 * 1 - 1;
    const bw = Math.max(bw1, bw2) + 28;
    plate(Math.round(r.left + r.width / 2 - bw / 2), 82, bw, 56);
    Art.text(c, cfg.banner, Math.round(r.left + r.width / 2), 90, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
    Art.text(c, cfg.sub, Math.round(r.left + r.width / 2), 116, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
    /* actors */
    (cfg.actors || []).forEach((a) => {
      const opts = { base: a.base, outfit: a.outfit === undefined ? null : a.outfit, patch: a.patch || null };
      const frame = Costume.composeFrame(opts, a.dir || 'down', a.frame === undefined ? 1 : a.frame);
      const x = r.left + a.bx * S, y = r.top + a.by * S;
      /* soft warm rim/ground glow to seat the 3x sprite on the painting */
      c.drawImage(frame, Math.round(x), Math.round(y), 32 * S, 40 * S);
      /* plaques sit below the contact shadow so the boots and grounded shadow stay visible */
      const feetY = Math.round(y + 38 * S), cxm = Math.round(x + 16 * S);
      if (a.label) {
        const lw = a.label.length * 6 * 2 - 2;
        const lx = Math.round(cxm - lw / 2);
        const ly = Math.round(feetY + 12);
        plate(lx - 10, ly - 6, lw + 20, 26);
        Art.text(c, a.label, cxm, ly, { scale: 2, color: a.color || 'bone', align: 'center', shadow: 'ink' });
      }
      if (a.sub) {
        const sw = a.sub.length * 6 - 1;
        const sx = Math.round(cxm - sw / 2);
        const sy = Math.round(feetY + 44);
        plate(sx - 8, sy - 5, sw + 16, 17);
        Art.text(c, a.sub, cxm, sy, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      }
    });
  }, cfg);
  await page.waitForTimeout(250);
}

async function run() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const rec = { shots: [], checks: [], errors: { page: [], console: [], http: [] } };
  const { server, url } = await startServer();
  if (url !== BASE) throw new Error('unexpected base url ' + url);
  const browser = await chromium.launch(launchOptions());
  try {
    console.log('1/4 contact sheet ...');
    await captureSheet(browser, rec);

    const { context, page } = await bootToSail(browser, rec);
    try {
      /* 2a. ship at sea: quantized bow figurehead under the bowsprit + vessel-proportion deck captain at the helm */
      console.log('ship at sea (figurehead + deck captain) ...');
      await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); });
      await page.waitForFunction(() => !!(window.ShipRaster && ShipRaster.img('hull-sloop') && ShipRaster.ready !== false && window.Cosmetics && window.Costume && Costume.deckCaptain && ShipRaster.setForSpec && ShipRaster.img('figurehead-' + ShipRaster.setForSpec(Cosmetics.shipSpec()))), null, { timeout: 20000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SHOTS, 'pirate-ship-sea.png') });
      rec.shots.push('pirate-ship-sea.png');
      const seaInfo = await page.evaluate(() => {
        const old = document.getElementById('shot-ov'); if (old) old.remove();
        const sc = document.getElementById('screen');
        const sl = Game.g.sloop;
        const spec = Cosmetics.shipSpec();
        const setKey = ShipRaster.setForSpec(spec);
        const figIm = ShipRaster.img('figurehead-' + setKey);
        const crewCv = Costume.deckCaptain(Cosmetics.framePal());
        const vw = window.innerWidth, vh = window.innerHeight;
        const ov = document.createElement('canvas'); ov.id = 'shot-ov'; ov.width = vw; ov.height = vh;
        ov.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;';
        document.body.appendChild(ov);
        const c = ov.getContext('2d'); c.imageSmoothingEnabled = false;
        /* 5x nearest-neighbour crop of the live 480x320 buffer around the ship: world coords -> screen via camera */
        const g = Game.g, z = (g.mode === 'sail' && g.spyView) ? 0.5 : 1;
        const shipX = sc.width / 2 + (sl.x - g.cam.x) * z;
        const shipY = sc.height / 2 + (sl.y - g.cam.y) * z;
        const k = 5, sw = 200, sh = 126;
        const sx = Math.max(0, Math.min(sc.width - sw, Math.round(shipX - sw * 0.5)));
        const sy = Math.max(0, Math.min(sc.height - sh, Math.round(shipY - sh * 0.70)));
        const dw = sw * k, dh = sh * k, dx = Math.round((vw - dw) / 2), dy = Math.round((vh - dh) / 2) + 22;
        c.fillStyle = 'rgba(8,14,20,0.55)'; c.fillRect(0, 0, vw, vh);
        c.fillStyle = '#0b1218'; c.fillRect(dx - 6, dy - 6, dw + 12, dh + 12);
        c.drawImage(sc, sx, sy, sw, sh, dx, dy, dw, dh);
        c.strokeStyle = '#d4a84f'; c.lineWidth = 3; c.strokeRect(dx - 4, dy - 4, dw + 8, dh + 8);
        c.fillStyle = 'rgba(12,19,25,0.92)'; c.fillRect(dx, dy - 54, dw, 44);
        Art.text(c, 'SLOOP AT SEA - QUANTIZED BOW FIGUREHEAD ON THE STEM + DECK CAPTAIN AT THE HELM', dx + dw / 2, dy - 44, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
        return {
          buffer: sc.width + 'x' + sc.height, hull: ShipRaster.hullForSpec(spec), set: setKey,
          fig: figIm ? figIm.naturalWidth + 'x' + figIm.naturalHeight : null,
          crew: crewCv ? crewCv.width + 'x' + crewCv.height : null,
          figAnchor: ShipRaster.LAYOUT.sloop.fig.slice(), crewAnchor: ShipRaster.LAYOUT.sloop.crew.slice(),
          shipScreen: [Math.round(shipX), Math.round(shipY)], crop: [sx, sy, sw, sh]
        };
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(SHOTS, 'pirate-ship-sea-closeup.png') });
      rec.shots.push('pirate-ship-sea-closeup.png');
      await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); });
      rec.shipClose = seaInfo;
      rec.checks.push({ name: 'figurehead sprite scaled to vessel pixel density (16-20px)', ok: /^(1[6-9]|20)x(1[89]|20)$/.test(seaInfo.fig || ''), detail: JSON.stringify(seaInfo) });
      rec.checks.push({ name: 'deck captain sprite at vessel proportion (14x18)', ok: seaInfo.crew === '14x18', detail: seaInfo.crew });
      rec.checks.push({ name: 'figurehead anchored forward at the stem beneath the bowsprit', ok: seaInfo.figAnchor[0] <= 52 && seaInfo.crewAnchor[0] > 140, detail: JSON.stringify({ fig: seaInfo.figAnchor, crew: seaInfo.crewAnchor }) });

      console.log('Golden Sands Outpost ...');
      const gs = await enterIsland(page, 'd10-golden-sands-outpost', { cx: 720, cy: 1060, zoom: 3.0 });
      rec.goldenSands = gs;
      await overlayScene(page, {
        banner: 'GOLDEN SANDS OUTPOST - STARTER RAGS + GRAND ADMIRAL',
        sub: 'ISLAND 1 - WARM SAND & TIMBER PIER LIGHTING - #1a120e INK + COOL SLATE SHADOWS',
        actors: [
          { base: 'deckhand', outfit: null, dir: 'down', frame: 1, bx: 187.3, by: 228.7, label: 'LEAN DECKHAND', sub: 'STARTER RAGS - PLAIN LINEN + ROPE BELT', color: 'bone' },
          { base: 'lookout', outfit: 'admiral:navy', dir: 'right', frame: 1, bx: 327.3, by: 142, label: 'GRAND ADMIRAL', sub: 'ROYAL NAVY & GOLD ON TALL LOOKOUT', color: 'gold' }
        ]
      });
      await page.screenshot({ path: path.join(SHOTS, 'pirate-island-1-golden-sands.png') });
      rec.shots.push('pirate-island-1-golden-sands.png');

      /* outpost overview with every 48x48 de-fringed shield pin crisp on the painted island */
      await page.evaluate(() => {
        const o = document.getElementById('shot-ov'); if (o) o.remove();
        const st = IslandDiorama.state();
        st.zoom = 1; st.focus = null; st.cx = st.data.w / 2; st.cy = st.data.h / 2; st.sel = null; st.dlg = null; st.modal = null;
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(SHOTS, 'pirate-island-pins.png') });
      rec.shots.push('pirate-island-pins.png');
      const pinInfo = await page.evaluate(() => {
        const st = IslandDiorama.state();
        const hs = (st.data && st.data.hotspots) || [];
        return { hotspots: hs.length, zoom: st.zoom, pinsLoaded: !!(window.Pins && Pins.loaded()), atlasIds: window.Pins ? Pins.IDS.length : 0, cell: window.Pins ? Pins.CELL : 0, sheet: window.Pins && Pins.sheet() ? Pins.sheet().naturalWidth + 'x' + Pins.sheet().naturalHeight : null };
      });
      rec.islandPins = pinInfo;
      rec.checks.push({ name: 'outpost overview shows crisp 48x48 shield pins', ok: pinInfo.pinsLoaded && pinInfo.cell === 48 && pinInfo.atlasIds === 18 && pinInfo.hotspots >= 3 && pinInfo.sheet === '288x144', detail: JSON.stringify(pinInfo) });

      console.log('3/4 Rimehold Outpost (snow biome) ...');
      const rim = await enterIsland(page, 'c21-rimehold-outpost', { cx: 1450, cy: 950, zoom: 3.0 });
      rec.rimehold = rim;
      await overlayScene(page, {
        banner: 'RIMEHOLD OUTPOST - WEATHERED SEADOG + CRIMSON SEA DOG',
        sub: 'ISLAND 2 - COLD SNOW BIOME - COOL SHADOWS + WARM TOP-LEFT SUN KEEP THE PIRATES SEATED',
        actors: [
          { base: 'seadog', outfit: 'seadog:midnight', dir: 'right', frame: 1, bx: 400.7, by: 148.7, label: 'CRIMSON SEA DOG - MIDNIGHT', sub: 'WEATHERED SEADOG - PEG LEG + BUCKLED BOOTS + STUDDED COAT', color: 'gold' }
        ]
      });
      await page.screenshot({ path: path.join(SHOTS, 'pirate-island-2-different-biome.png') });
      rec.shots.push('pirate-island-2-different-biome.png');

      console.log('4/4 rail fishing at sea ...');
      await page.evaluate(() => { try { const o = document.getElementById('shot-ov'); if (o) o.remove(); } catch (e) { } });
      await page.evaluate(() => {
        if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave();
        try {
          const c = Cosmetics.cos().pirate;
          c.coat = 'royal'; c.hat = 'plume'; c.patch = 'black'; c.outfit = 'admiral:navy'; c.base = 'lookout';
          Cosmetics.save(); Cosmetics.bakePirate();
        } catch (e) { }
      });
      await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 20000 });
      await page.waitForTimeout(400);
      await page.evaluate(() => { Extras.open('fish'); });
      await page.waitForTimeout(500);
      await page.evaluate(() => { const f = Extras.util.M.mods.fish; if (f && f.A) f.A(); });
      await page.waitForTimeout(850);
      await page.screenshot({ path: path.join(SHOTS, 'pirate-ship-sea-fishing.png') });
      rec.shots.push('pirate-ship-sea-fishing.png');
      rec.fishing = await page.evaluate(() => ({ screen: (() => { const sc = document.getElementById('screen'); return { w: sc.width, h: sc.height, cw: sc.clientWidth, ch: sc.clientHeight }; })(), mode: Extras.util.M.mode }));
      rec.checks.push({ name: 'fishing mode active at sea', ok: rec.fishing.mode === 'fish', detail: JSON.stringify(rec.fishing) });
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
  rec.checks.push({ name: 'no page errors', ok: rec.errors.page.length === 0, detail: rec.errors.page.slice(0, 3).join(' | ') });
  rec.checks.push({ name: 'no console errors', ok: rec.errors.console.length === 0, detail: rec.errors.console.slice(0, 3).join(' | ') });
  rec.checks.push({ name: 'no HTTP errors', ok: rec.errors.http.length === 0, detail: rec.errors.http.slice(0, 3).join(' | ') });
  fs.writeFileSync(path.join(SHOTS, 'costume-report.json'), JSON.stringify(rec, null, 2));
  const failed = rec.checks.filter((c) => !c.ok);
  rec.checks.forEach((c) => console.log((c.ok ? '  [ok] ' : '  [FAIL] ') + c.name + (c.detail ? ' :: ' + c.detail : '')));
  console.log('shots: ' + rec.shots.join(', '));
  if (failed.length) { process.exitCode = 1; }
}

run().catch((e) => { console.error(e); process.exitCode = 1; });
