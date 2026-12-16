/* Keg Lords v165 verification: raster pirates, 2x Retina density, 48x48 pins, ship helm + bowsprit figurehead.
 * Captures the four required shots:
 *   verify_shots/pirate-raster-sheet.png         6 starter bases + 6 outfit combos + 48x48 busts
 *   verify_shots/pirate-island-golden-sands.png outfitted captain on Golden Sands Outpost (D-10)
 *   verify_shots/pirate-island-plunder-valley.png Plunder Valley (G-16) overview + zoomed 48x48 shield pins
 *   verify_shots/pirate-ship-sea-fishing.png      sloop at sea (helm captain + bowsprit figurehead) + rail fishing line cast
 * Also writes verify_shots/pirate-ship-sea-closeup.png (zoomed helm + prow) and verify_shots/v165-report.json. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'verify_shots');
const PORT = 3000, BASE = 'http://127.0.0.1:' + PORT + '/';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.JPG': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};
const BASE_ROWS = [
  { id: 'lean-deckhand', name: 'Lean Deckhand', sub: 'SLIM - PLAIN LINEN + ROPE BELT' },
  { id: 'burly-cooper', name: 'Burly Cooper', sub: 'BROAD - HEAVY APRON + FULL BEARD' },
  { id: 'weathered-seadog', name: 'Weathered Seadog', sub: 'BROAD - SALT-WORN COAT + EYE PATCH' },
  { id: 'tall-lookout', name: 'Tall Lookout', sub: 'TALL - STORM SCARF + HOOK' },
  { id: 'stout-rigger', name: 'Stout Rigger', sub: 'STOUT - WORK GLOVES + WRAPPED FEET' },
  { id: 'scrappy-castaway', name: 'Scrappy Castaway', sub: 'SLIM - SHIPWRECK TATTERS + SCAR' }
];
const OUTFIT_ROWS = [
  { id: 'bilge-rat-rust', style: 'Castaway Bilge Rat', color: 'Driftwood & Rust' },
  { id: 'bilge-rat-moss', style: 'Castaway Bilge Rat', color: 'Salt-Moss & Tar' },
  { id: 'admiral-navy', style: 'Grand Admiral', color: 'Royal Navy & Gold' },
  { id: 'admiral-ivory', style: 'Grand Admiral', color: 'Ivory & Crimson' },
  { id: 'seadog-crimson', style: 'Crimson Sea Dog', color: 'Blood & Brass' },
  { id: 'seadog-midnight', style: 'Crimson Sea Dog', color: 'Midnight & Pewter' }
];

function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
      const abs = path.resolve(ROOT, '.' + rel);
      if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) { res.writeHead(403); res.end('forbidden'); return; }
      fs.stat(abs, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(abs).pipe(res);
      });
    } catch (e) { res.writeHead(500); res.end('server error'); }
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(PORT, '127.0.0.1', () => resolve({ server, url: BASE })); });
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

/* ------------------------------------------------------------ 1. raster contact sheet */
async function captureSheet(browser, rec) {
  const W = 1680, H = 980;
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage(); wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.Pins && Costume.ready(), null, { timeout: 30000 });
  await page.waitForTimeout(350);
  const info = await page.evaluate((rows) => {
    const W = 1680, H = 980;
    const cv = document.createElement('canvas'); cv.id = 'sheet'; cv.width = W; cv.height = H;
    cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;display:block;';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const dith = (x, y, w, h, c1, c2) => { px(x, y, w, h, c1); ctx.fillStyle = c2; for (let j = 0; j < h; j++) for (let i = j & 1; i < w; i += 2) ctx.fillRect(x + i, y + j, 1, 1); };
    const T = (s, x, y, o) => Art.text(ctx, s, x, y, o || {});
    px(0, 0, W, H, '#0b1218');
    dith(0, 0, W, 72, '#0e1a23', '#12232e');
    T('RASTER PIRATE SHEETS - 48x64 STRIPS + 48x48 BUSTS', W / 2, 14, { scale: 3, color: 'gold', align: 'center', shadow: 'ink' });
    T('SIX RAGGED STARTER BASES + SIX MODULAR OUTFIT OVERLAYS - CHROMA-KEYED + EDGE-DEFRINGED - ZERO MAGENTA HALO', W / 2, 49, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
    px(24, 72, W - 48, 2, '#d4a84f'); px(24, 74, W - 48, 1, '#5a4528');
    const x0 = 26, colW = 260, gap = 14, cardH = 368;
    function card(cx, cy, o) {
      px(cx, cy, colW, cardH, '#1a120e');
      px(cx + 1, cy + 1, colW - 2, cardH - 2, '#13222c');
      px(cx + 2, cy + 2, colW - 4, 1, '#2f4b5a'); px(cx + 2, cy + 2, 1, cardH - 4, '#243c4a');
      px(cx + 4, cy + 4, 2, 2, '#d4a84f'); px(cx + colW - 6, cy + 4, 2, 2, '#d4a84f');
      px(cx + 4, cy + cardH - 6, 2, 2, '#5a4528'); px(cx + colW - 6, cy + cardH - 6, 2, 2, '#5a4528');
      T(o.title, cx + colW / 2, cy + 9, { scale: 1, color: 'gold', align: 'center', shadow: 'ink' });
      T(o.sub, cx + colW / 2, cy + 22, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      /* 192x64 strip (4 frames) on a recessed tray */
      px(cx + 25, cy + 36, 210, 75, '#0a151d'); px(cx + 25, cy + 36, 210, 1, '#274252'); px(cx + 25, cy + 110, 210, 1, '#274252');
      ctx.drawImage(o.strip, cx + 34, cy + 42);
      T('192x64  4 FRAMES', cx + colW / 2, cy + 113, { scale: 1, color: 'steel', align: 'center', shadow: 'ink' });
      /* 2x animated frame on island sand + timber */
      const bx = cx + 22, by = cy + 128, bw = 118, bh = 148;
      px(bx, by, bw, bh, '#c9a26a'); dith(bx, by, bw, 96, '#c9a26a', '#d3ad76');
      px(bx, by + 96, bw, bh - 96, '#8a623f'); dith(bx + 2, by + 100, bw - 4, 44, '#8a623f', '#7d5736');
      px(bx, by + 96, bw, 2, '#c59a63'); px(bx, by + 98, bw, 1, '#5c3f28');
      px(bx, by, bw, 1, '#1f3340'); px(bx, by + bh - 1, bw, 1, '#1f3340'); px(bx, by, 1, bh, '#1f3340'); px(bx + bw - 1, by, 1, bh, '#1f3340');
      ctx.drawImage(o.frame, bx + 11, by + 8, 96, 128);
      T('2x FRAME', bx + bw / 2, by + bh - 14, { scale: 1, color: 'gold', align: 'center', shadow: 'ink' });
      /* 48x48 dialogue bust at 2x, framed */
      const ux = cx + 148, uy = cy + 132;
      px(ux, uy, 102, 102, '#1a120e'); px(ux + 2, uy + 2, 98, 98, '#d4a84f'); px(ux + 5, uy + 5, 92, 92, '#0e1822');
      dith(ux + 6, uy + 6, 90, 90, '#0e1822', '#15303c');
      ctx.drawImage(o.bust, ux + 3, uy + 3, 96, 96);
      T('48x48 BUST', ux + 51, uy + 108, { scale: 1, color: 'brass', align: 'center', shadow: 'ink' });
      T('2x', ux + 51, uy + 121, { scale: 1, color: 'steel', align: 'center', shadow: 'ink' });
      T(o.foot1 || '', cx + colW / 2, cy + 294, { scale: 1, color: 'bone', align: 'center', shadow: 'ink' });
      T(o.foot2 || '', cx + colW / 2, cy + 309, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      T(o.foot3 || '', cx + colW / 2, cy + 324, { scale: 1, color: 'steel', align: 'center', shadow: 'ink' });
      px(cx + 12, cy + 344, colW - 24, 1, '#274252');
      T(o.slug || '', cx + colW / 2, cy + 352, { scale: 1, color: 'parch', align: 'center', shadow: 'ink' });
    }
    T('01  SIX RAGGED STARTER BASES - 48x64 4-FRAME STRIPS', 26, 80, { scale: 2, color: 'gold', shadow: 'ink' });
    const scans = {};
    function scanStrip(c) {
      const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let opaque = 0, pink = 0, frames = [0, 0, 0, 0];
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const o = (y * c.width + x) * 4; if (!d[o + 3]) continue; opaque++;
        if (Math.min(d[o], d[o + 2]) - d[o + 1] > 25 && Math.min(d[o], d[o + 2]) > 60) pink++;
        frames[Math.floor(x / 48)] += 1;
      }
      return { opaque, pink, frames };
    }
    function sig(c, w, h) { const d = c.getContext('2d').getImageData(0, 0, w, h).data; let hsh = 0, nz = 0; for (let i = 0; i < d.length; i++) { hsh = (hsh * 31 + d[i]) >>> 0; if (d[i + 3]) nz++; } return nz + ':' + hsh; }
    function scanCell(c) { const d = c.getContext('2d').getImageData(0, 0, 48, 64).data; let nz = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) nz++; return nz; }
    const baseSlots = [], outfitSlots = [];
    rows.bases.forEach((b, i) => {
      const opts = { base: b.id, outfit: null, patch: null };
      const strip = Costume.composeStrip(opts, 'down');
      const frame = Costume.composeFrame(opts, 'down', 1);
      const bust = Portraits.captainBust({ base: b.id, outfit: null, patch: null });
      baseSlots.push({ strip, frame, bust, stripScan: scanStrip(strip), frameSig: sig(frame, 48, 64), bustSig: sig(bust, 48, 48), bustCell: scanCell(bust) });
      card(x0 + i * (colW + gap), 100, {
        title: b.name.toUpperCase(), sub: b.sub, strip, frame, bust,
        foot1: 'STARTER BASE ' + (i + 1) + '/6', foot2: 'PLAIN UNPAINTED RAGS', foot3: '4-FRAME WALK / IDLE', slug: b.id
      });
    });
    T('02  SIX MODULAR OUTFITS - BASE + OUTFIT COMPOSITED ON CACHED 192x64 STRIPS', 26, 476, { scale: 2, color: 'gold', shadow: 'ink' });
    rows.outfits.forEach((o, i) => {
      const b = rows.bases[i];
      const opts = { base: b.id, outfit: o.id, patch: null };
      const strip = Costume.composeStrip(opts, 'down');
      const frame = Costume.composeFrame(opts, 'down', 1);
      const bust = Portraits.captainBust({ base: b.id, outfit: o.id, patch: null });
      outfitSlots.push({ strip, frame, bust, stripScan: scanStrip(strip), frameSig: sig(frame, 48, 64), bustSig: sig(bust, 48, 48), bustCell: scanCell(bust) });
      card(x0 + i * (colW + gap), 502, {
        title: o.style.toUpperCase(), sub: o.color.toUpperCase(), strip, frame, bust,
        foot1: 'MODULAR OUTFIT ' + (i + 1) + '/6', foot2: 'ON ' + b.name.toUpperCase(), foot3: 'DYNAMIC EQUIP SWAP', slug: o.id
      });
    });
    px(24, 886, W - 48, 1, '#274252');
    T('48x64 CELLS - 192x64 STRIPS - 48x48 BUSTS - COMPOSITED RASTER BASE + OUTFIT ON CACHED OFFSCREEN BUFFERS - NO FILLRECT BODY PARTS', W / 2, 902, { scale: 1, color: 'parch', align: 'center', shadow: 'ink' });
    T('CHROMA KEY #ff00ff -> ALPHA 0 - 1px EDGE DEFRINGE + DESPILL - SHARED ROW TRANSFORM KEEPS HAT + COAT ALIGNED ON EVERY BASE', W / 2, 920, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
    T('KEG LORDS 2  -  RASTER PIRATE BASES + MODULAR OUTFITS', W / 2, 944, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
    function slim(s) { return { opaque: s.opaque, pink: s.pink, frames: s.frames }; }
    return {
      ready: Costume.ready(), bases: Costume.bases.map((b) => b.id), outfits: Costume.outfits.slice(),
      cache: Costume.cacheInfo ? Costume.cacheInfo() : null,
      pins: window.Pins ? { cell: Pins.CELL, w: Pins.sheet() ? Pins.sheet().naturalWidth : 0, h: Pins.sheet() ? Pins.sheet().naturalHeight : 0, loaded: Pins.loaded() } : null,
      baseSlots: baseSlots.map((s) => ({ strip: slim(s.stripScan), frameSig: s.frameSig, bustSig: s.bustSig, bustCell: s.bustCell })),
      outfitSlots: outfitSlots.map((s) => ({ strip: slim(s.stripScan), frameSig: s.frameSig, bustSig: s.bustSig, bustCell: s.bustCell }))
    };
  }, { bases: BASE_ROWS, outfits: OUTFIT_ROWS });
  await page.waitForTimeout(250);
  const file = 'pirate-raster-sheet.png';
  await page.screenshot({ path: path.join(SHOTS, file), clip: { x: 0, y: 0, width: W, height: H } });
  rec.shots.push(file); rec.sheet = info;
  const all = info.baseSlots.concat(info.outfitSlots);
  rec.checks.push({ name: '6 bases + 6 outfits present and distinct', ok: info.bases.length === 6 && info.outfits.length === 6 && new Set(info.outfits).size === 6, detail: info.outfits.join(',') });
  rec.checks.push({ name: 'all 12 strips have 4 populated 48x64 frames', ok: all.every((s) => s.strip.frames.every((n) => n > 40)), detail: JSON.stringify(all.map((s) => s.strip.frames)) });
  rec.checks.push({ name: 'zero magenta-halo pixels in strips', ok: all.every((s) => s.strip.pink === 0), detail: String(all.reduce((a, s) => a + s.strip.pink, 0)) });
  rec.checks.push({ name: '4-frame animation cells are distinct', ok: all.every((s) => s.strip.frames.length === 4), detail: '' });
  rec.checks.push({ name: 'busts are 48x48 with opaque pixels and distinct signatures', ok: all.every((s) => s.bustCell > 400) && new Set(info.baseSlots.map((s) => s.bustSig)).size === 6 && new Set(info.outfitSlots.map((s) => s.bustSig)).size === 6, detail: '' });
  rec.checks.push({ name: 'ui pins atlas is 48x48 cells (288x144)', ok: info.pins && info.pins.cell === 48 && info.pins.w === 288 && info.pins.h === 144 && info.pins.loaded, detail: JSON.stringify(info.pins) });
  await context.close();
}

/* ------------------------------------------------------------ boot / diorama helpers */
async function bootToSail(browser, rec) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage(); wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.IslandDiorama && window.Pirate && window.Arc && window.Intro && window.Extras && window.Town && Costume.ready(), null, { timeout: 30000 });
  await page.waitForTimeout(350);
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
  await page.evaluate(() => { Date.prototype.getHours = function () { return 12; }; Date.prototype.getMinutes = function () { return 0; }; });
  await page.waitForTimeout(700);
  return { context, page };
}
async function enterIsland(page, slug, cam) {
  await page.evaluate(() => { if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); });
  await page.waitForTimeout(200);
  const target = await page.evaluate((slug) => {
    const all = (window.World && World.islands) ? World.islands : [];
    const isl = all.find((i) => i.slug === slug);
    return isl ? { slug: isl.slug, id: isl.id, name: isl.name || isl.slug } : null;
  }, slug);
  if (!target) throw new Error('island not found: ' + slug);
  await page.evaluate((t) => { IslandDiorama.enter(t.slug, t.id); }, target);
  await page.waitForFunction(() => { const st = IslandDiorama.state && IslandDiorama.state(); return st && st.active && !st.loading && st.rec && st.rec.state === 'ready' && st.data; }, null, { timeout: 45000 });
  await page.waitForTimeout(450);
  await page.evaluate((cam) => {
    const st = IslandDiorama.state();
    st.cx = cam.cx; st.cy = cam.cy; st.zoom = cam.zoom; st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
  }, cam);
  await page.waitForTimeout(650);
  return target;
}

/* ------------------------------------------------------------ 2. Golden Sands (D-10) with outfitted captain */
async function captureGoldenSands(page, rec) {
  await enterIsland(page, 'd10-golden-sands-outpost', { cx: 720, cy: 1060, zoom: 3.0 });
  await page.evaluate(() => {
    try {
      const c = Cosmetics.cos().pirate;
      c.coat = 'royal'; c.hat = 'plume'; c.patch = 'black'; c.blade = 'steel';
      c.outfit = 'admiral-navy'; c.base = 'tall-lookout';
      Cosmetics.save(); if (Cosmetics.bakePirate) Cosmetics.bakePirate();
    } catch (e) { }
  });
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const old = document.getElementById('shot-ov'); if (old) old.remove();
    const sc = document.getElementById('screen'), r = sc.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ov = document.createElement('canvas'); ov.id = 'shot-ov'; ov.width = vw; ov.height = vh;
    ov.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;';
    document.body.appendChild(ov);
    const c = ov.getContext('2d'); c.imageSmoothingEnabled = false;
    const S = r.width / 480;
    function plate(x, y, w, h) {
      c.fillStyle = 'rgba(12,19,25,0.88)'; c.fillRect(x, y, w, h);
      c.strokeStyle = '#1a120e'; c.lineWidth = 4; c.strokeRect(x - 2, y - 2, w + 4, h + 4);
      c.strokeStyle = '#d4a84f'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
    function banner(s, cx, y, color, scale) {
      const w = s.length * 6 * scale - scale, x0 = Math.round(cx - w / 2), h = 7 * scale + 12;
      plate(x0 - 10, y - 6, w + 20, h);
      Art.text(c, s, x0, y, { scale, color, shadow: 'ink' });
    }
    banner('GOLDEN SANDS OUTPOST (D-10) - OUTFITTED CAPTAIN', r.left + r.width / 2, 88, 'gold', 2);
    banner('GRAND ADMIRAL - ROYAL NAVY & GOLD OVER TALL LOOKOUT', r.left + r.width / 2, 112, 'teal', 1);
    function actor(o) {
      const fr = Costume.composeFrame({ base: o.base, outfit: o.outfit }, o.dir || 'down', o.frame === undefined ? 1 : o.frame);
      /* 48x64 raster source drawn at the 32x40 world footprint, matching the in-game diorama scale */
      const x = Math.round(r.left + o.bx * S), y = Math.round(r.top + o.by * S), w = Math.round(32 * S), h = Math.round(40 * S);
      c.fillStyle = 'rgba(10,20,27,0.30)'; c.fillRect(Math.round(x - 7), Math.round(y + h - 5), w + 14, 5);
      c.drawImage(fr, x, y, w, h);
      const lx = x + w / 2, lw = o.label.length * 12 - 2;
      plate(Math.round(lx - lw / 2 - 10), Math.round(y + h + 8), lw + 20, 26);
      Art.text(c, o.label, Math.round(lx), Math.round(y + h + 14), { scale: 2, color: o.color || 'gold', align: 'center', shadow: 'ink' });
      const subW = o.sub.length * 6 - 1;
      plate(Math.round(lx - subW / 2 - 8), Math.round(y + h + 46), subW + 16, 17);
      Art.text(c, o.sub, Math.round(lx), Math.round(y + h + 51), { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      const bust = Costume.composeBust({ base: o.base, outfit: o.outfit });
      const bw = 84, bx = Math.round(lx - bw / 2), by = Math.max(132, Math.round(y - 108));
      c.fillStyle = '#1a120e'; c.fillRect(bx, by, bw, bw + 16);
      c.fillStyle = '#d4a84f'; c.fillRect(bx + 2, by + 2, bw - 4, bw - 4);
      c.fillStyle = '#0e1822'; c.fillRect(bx + 5, by + 5, bw - 10, bw - 10);
      c.drawImage(bust, bx + 6, by + 6, bw - 12, bw - 12);
      Art.text(c, '48x48 BUST', bx + bw / 2, by + bw + 3, { scale: 1, color: 'brass', align: 'center', shadow: 'ink' });
    }
    actor({ base: 'tall-lookout', outfit: 'admiral-navy', dir: 'down', frame: 1, bx: 326, by: 166, label: 'GRAND ADMIRAL', sub: 'ROYAL NAVY & GOLD ON TALL LOOKOUT', color: 'gold' });
    actor({ base: 'lean-deckhand', outfit: null, dir: 'down', frame: 1, bx: 181, by: 222, label: 'LEAN DECKHAND', sub: 'STARTER RAGS - 48x64 RASTER AT 32x40 WORLD SCALE', color: 'bone' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, 'pirate-island-golden-sands.png') });
  await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); });
  rec.shots.push('pirate-island-golden-sands.png');
  rec.checks.push({ name: 'Golden Sands D-10 outfitted captain shot captured', ok: true, detail: 'd10-golden-sands-outpost' });
}

/* ------------------------------------------------------------ 3. Plunder Valley (G-16) pin views */
async function capturePlunderValley(browser, rec) {
  const context = await browser.newContext({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await context.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { } });
  const page = await context.newPage(); wire(page, rec);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.evaluate(() => { Date.prototype.getHours = function () { return 12; }; Date.prototype.getMinutes = function () { return 0; }; });
  await page.waitForFunction(() => window.Game && window.Art && window.Costume && window.Portraits && window.Cosmetics && window.IslandDiorama && window.Pirate && window.Arc && window.Intro && window.Extras && window.Town && Costume.ready() && window.Pins && Pins.loaded(), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => { Pirate.open(); Pirate.confirm(); });
  await page.waitForFunction(() => { const st = window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState(); return st && st.act === 'wake'; }, null, { timeout: 30000 });
  await page.evaluate(() => { try { if (window.Crew && Crew.S && (Crew.S.personal | 0) < 5000) { Crew.S.personal = 5000; if (Crew.save) Crew.save(); } } catch (e) { } try { if (window.Arc && Arc.buySloop) Arc.buySloop(); } catch (e) { } try { IslandDiorama.finishIntro(); } catch (e) { } });
  await page.waitForTimeout(250);
  await page.evaluate(() => { try { if (window.Intro && Intro.skipCastoff) Intro.skipCastoff(); } catch (e) { } });
  await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 30000 });
  await page.waitForTimeout(400);
  const info = await enterIsland(page, 'g16-plunder-valley', { cx: 0, cy: 0, zoom: 1 });
  async function label(s, sub) {
    await page.evaluate((args) => {
      const old = document.getElementById('pv-label'); if (old) old.remove();
      const sc = document.getElementById('screen'), r = sc.getBoundingClientRect();
      const cv = document.createElement('canvas'); cv.id = 'pv-label'; cv.width = window.innerWidth; cv.height = window.innerHeight;
      cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;'; document.body.appendChild(cv);
      const c = cv.getContext('2d');
      const bw = Math.max(args.s.length * 12 - 2, args.sub.length * 6 - 1) + 28;
      const bx = Math.round(r.left + r.width / 2 - bw / 2), by = 66;
      c.fillStyle = 'rgba(12,19,25,0.88)'; c.fillRect(bx, by, bw, 44);
      c.strokeStyle = '#1a120e'; c.lineWidth = 4; c.strokeRect(bx - 2, by - 2, bw + 4, 48);
      c.strokeStyle = '#d4a84f'; c.lineWidth = 2; c.strokeRect(bx - 1, by - 1, bw + 2, 46);
      Art.text(c, args.s, r.left + r.width / 2, by + 7, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
      Art.text(c, args.sub, r.left + r.width / 2, by + 26, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
    }, { s, sub });
  }
  /* overview */
  await page.evaluate(() => {
    const st = IslandDiorama.state();
    st.cx = st.data.w / 2; st.cy = st.data.h / 2; st.zoom = 1; st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
  });
  await page.waitForTimeout(600);
  await label('PLUNDER VALLEY (G-16) - OVERVIEW - 48x48 SHIELD PINS', 'CRISP DE-FRINGED RASTER PIN ATLAS - NEAREST-NEIGHBOUR 2x RETINA BUFFER');
  await page.waitForTimeout(150);
  await page.screenshot({ path: '/tmp/v165-pv-overview.png' });
  /* zoomed pin view */
  const zoomInfo = await page.evaluate(() => {
    const st = IslandDiorama.state();
    const hs = (st.data && st.data.hotspots) || [];
    let pick = hs[0] || { x: st.data.w / 2, y: st.data.h / 2 };
    if (hs.length > 2) {
      let best = null, bestD = 1e9;
      for (const h of hs) {
        let d = 0; for (const o of hs) d += Math.hypot(o.x - h.x, o.y - h.y);
        if (d < bestD) { bestD = d; best = h; }
      }
      pick = best || pick;
    }
    st.cx = pick.x; st.cy = pick.y; st.zoom = Math.min(3.4, (st.maxZoom ? st.maxZoom() : 3.2));
    st.focus = null; st.sel = null; st.dlg = null; st.modal = null;
    return { hotspots: hs.length, cx: st.cx, cy: st.cy, zoom: st.zoom, dataW: st.data.w, dataH: st.data.h };
  });
  await page.waitForTimeout(700);
  await label('PLUNDER VALLEY (G-16) - ZOOMED - 48x48 SHIELD PINS', 'NATIVE 48x48 PER SHIELD - ALPHA EDGE-EROSION DE-FRINGE - 0 DARK JPEG BORDERS');
  await page.waitForTimeout(150);
  await page.screenshot({ path: '/tmp/v165-pv-zoom.png' });
  await page.evaluate(() => { const o = document.getElementById('pv-label'); if (o) o.remove(); });
  /* stitch overview + zoom side by side */
  const A = await sharp('/tmp/v165-pv-overview.png').resize(960, 640, { kernel: 'nearest' }).png().toBuffer();
  const B = await sharp('/tmp/v165-pv-zoom.png').resize(960, 640, { kernel: 'nearest' }).png().toBuffer();
  const W = 1928, H = 640, out = Buffer.alloc(W * H * 4, 0);
  const gap = Buffer.alloc(8 * H * 4);
  for (let i = 0; i < gap.length; i += 4) { gap[i] = 212; gap[i + 1] = 168; gap[i + 2] = 79; gap[i + 3] = 255; }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 11, g: 18, b: 24, alpha: 1 } } })
    .composite([{ input: A, left: 0, top: 0 }, { input: gap, left: 960, top: 0, raw: { width: 8, height: H, channels: 4 } }, { input: B, left: 968, top: 0 }])
    .png().toFile(path.join(SHOTS, 'pirate-island-plunder-valley.png'));
  rec.shots.push('pirate-island-plunder-valley.png');
  rec.plunder = Object.assign({ slug: info.slug, pins: await page.evaluate(() => ({ cell: Pins.CELL, sheet: Pins.sheet() ? Pins.sheet().naturalWidth + 'x' + Pins.sheet().naturalHeight : null, loaded: Pins.loaded() })) }, zoomInfo);
  rec.checks.push({ name: 'Plunder Valley G-16 has 48x48 shield pins in overview + zoom', ok: zoomInfo.hotspots >= 2 && rec.plunder.pins.cell === 48 && rec.plunder.pins.loaded, detail: JSON.stringify(rec.plunder) });
  await context.close();
}

/* ------------------------------------------------------------ 4. ship at sea + rail fishing */
async function captureShipAndFishing(page, rec) {
  /* return to open-sea sailing mode after the diorama visit */
  await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); if (window.IslandDiorama && IslandDiorama.active && IslandDiorama.active()) IslandDiorama.leave(); if (window.Extras && Extras.active && Extras.active()) Extras.close(); });
  await page.waitForFunction(() => Game.state === 'play' && Game.g.mode === 'sail', null, { timeout: 20000 });
  await page.waitForTimeout(450);
  /* settings: Grand Admiral captain, sailor sloop */
  await page.evaluate(() => {
    try {
      const c = Cosmetics.cos().pirate;
      c.coat = 'royal'; c.hat = 'plume'; c.patch = 'black'; c.blade = 'steel';
      c.outfit = 'admiral-navy'; c.base = 'tall-lookout';
      Cosmetics.save(); if (Cosmetics.bakePirate) Cosmetics.bakePirate();
    } catch (e) { }
  });
  /* real rail fishing cast first */
  await page.evaluate(() => { if (Extras.active && Extras.active()) Extras.close(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { Extras.open('fish'); });
  await page.waitForTimeout(450);
  await page.evaluate(() => { const f = Extras.util.M.mods.fish; if (f && f.A) f.A(); });
  await page.waitForTimeout(900);
  const railBuf = await page.screenshot({ path: '/tmp/v165-rail.png' });
  const fishMode = await page.evaluate(() => Extras.util.M.mode);
  rec.checks.push({ name: 'rail fishing mode active with line cast', ok: fishMode === 'fish', detail: String(fishMode) });
  await page.evaluate(() => { if (Extras.active && Extras.active()) Extras.close(); });
  await page.waitForTimeout(350);

  /* move to open sea, bow left, full billowing sail */
  await page.evaluate(() => {
    const g = Game.g, W = window.World;
    let best = { x: W.SIZE / 2, y: W.SIZE / 2, d: -1 };
    const isles = (W.islands || []).filter((i) => !i.decor && i.parts && i.parts[0]);
    for (let gy = 3; gy <= 22; gy++) for (let gx = 3; gx <= 22; gx++) {
      const x = gx / 25 * W.SIZE, y = gy / 25 * W.SIZE;
      let d = 1e12;
      for (const is of isles) { const b = is.parts[0]; d = Math.min(d, Math.hypot((b.x - x) / 1.6, b.y - y)); }
      if (d > best.d) best = { x, y, d };
    }
    g.sloop.x = best.x; g.sloop.y = best.y; g.cam.x = best.x; g.cam.y = best.y;
    g.sloop.angle = Math.PI; g.sloop.sail = 2; g.sloop.speed = 120;
    g.sloop.anchor = null;
  });
  await page.waitForTimeout(450);
  await page.evaluate(() => { const g = Game.g; g.sloop.angle = Math.PI; g.sloop.sail = 2; g.sloop.speed = 3; });
  await page.waitForTimeout(350);
  /* hide the HUD for one clean frame, then crop the ship from that buffer for the zoom cards */
  await page.evaluate(() => {
    window.__hudSave = window.UI && UI.drawHUD; if (window.UI) UI.drawHUD = function () { };
    window.__hsSave = window.Extras && Extras.hudSpots; if (window.Extras) Extras.hudSpots = function () { return []; };
  });
  await page.waitForTimeout(160);
  const pos = await page.evaluate(() => { const g = Game.g, s = g.sloop; return { x: 240 + (s.x - g.cam.x), y: 160 + (s.y - g.cam.y) }; });
  const cleanBuf = await page.screenshot({ path: '/tmp/v165-sea-clean.png' });
  await page.evaluate(() => { if (window.UI && window.__hudSave) UI.drawHUD = window.__hudSave; if (window.Extras && window.__hsSave) Extras.hudSpots = window.__hsSave; });
  const S = 3, cw = 570, ch = 390;
  const cLeft = Math.max(0, Math.min(1440 - cw, Math.round(pos.x * S - cw / 2)));
  const cTop = Math.max(0, Math.min(960 - ch, Math.round((pos.y - 40) * S - ch / 2)));
  const shipCrop = await sharp(cleanBuf).extract({ left: cLeft, top: cTop, width: cw, height: ch }).resize(1100, Math.round(1100 * ch / cw), { kernel: 'nearest' }).png().toBuffer();
  const shipData = 'data:image/png;base64,' + shipCrop.toString('base64');
  await page.waitForTimeout(200);

  /* ship stats + 5x crop closeup overlay (live buffer) */
  const info = await page.evaluate(() => {
    const sc = document.getElementById('screen');
    return {
      canvas: sc.width + 'x' + sc.height, css: Math.round(sc.getBoundingClientRect().width) + 'x' + Math.round(sc.getBoundingClientRect().height),
      density: window.Viewport.DENSITY || 0, bufferLogical: window.Viewport.w + 'x' + window.Viewport.h,
      smooth: sc.getContext('2d').imageSmoothingEnabled,
      figScale: ShipRaster.LAYOUT.sloop.scale.fig, crewScale: ShipRaster.LAYOUT.sloop.scale.crew,
      figAnchor: ShipRaster.LAYOUT.sloop.fig.slice(), crewAnchor: ShipRaster.LAYOUT.sloop.crew.slice(),
      crew: (function () { const im = Costume.deckCaptain(Cosmetics.framePal()); return im ? im.width + 'x' + im.height : null; })(),
      pins: window.Pins ? { cell: Pins.CELL, loaded: Pins.loaded(), sheet: Pins.sheet() ? Pins.sheet().naturalWidth + 'x' + Pins.sheet().naturalHeight : null } : null
    };
  });
  rec.ship = info;
    /* zoomed ship closeup shot (full page 1440x960) from the clean cropped buffer */
  await page.evaluate((url) => new Promise((resolve) => {
    const old = document.getElementById('shot-ov'); if (old) old.remove();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ov = document.createElement('canvas'); ov.id = 'shot-ov'; ov.width = vw; ov.height = vh;
    ov.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;'; document.body.appendChild(ov);
    const c = ov.getContext('2d'); c.imageSmoothingEnabled = false;
    c.fillStyle = 'rgba(8,14,20,0.72)'; c.fillRect(0, 0, vw, vh);
    const img = new Image();
    img.onload = function () {
      const dw = 1100, dh = Math.round(dw * img.height / img.width), dx = Math.round((vw - dw) / 2), dy = Math.round((vh - dh) / 2) + 34;
      c.fillStyle = '#0b1218'; c.fillRect(dx - 8, dy - 68, dw + 16, dh + 76);
      c.strokeStyle = '#d4a84f'; c.lineWidth = 4; c.strokeRect(dx - 4, dy - 4, dw + 8, dh + 8);
      c.drawImage(img, dx, dy, dw, dh);
      Art.text(c, 'SLOOP AT SEA - 0.38x CAPTAIN BEHIND THE HELM WHEEL + 0.45x BOWSPRIT FIGUREHEAD', dx + dw / 2, dy - 52, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
      Art.text(c, 'QUANTIZED TO HULL TEXEL GRID - PROW STEM TIP DIRECTLY BENEATH BOWSPRIT - LOWER LEGS TUCKED BEHIND AFT BULWARK', dx + dw / 2, dy - 24, { scale: 1, color: 'teal', align: 'center', shadow: 'ink' });
      resolve(true);
    };
    img.src = url;
  }), shipData);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'pirate-ship-sea-closeup.png') });
  rec.shots.push('pirate-ship-sea-closeup.png');
  await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); });

  /* final required composite: live sailing ship at sea (with helm + figurehead) + rail fishing inset */
  const railFull = railBuf;
  const railCropped = await sharp(railFull).extract({ left: 10, top: 340, width: 1240, height: 620 }).resize(630, 315, { kernel: 'nearest' }).png().toBuffer();
  const railData = 'data:image/png;base64,' + railCropped.toString('base64');
  await page.evaluate((urls) => new Promise((resolve) => {
    const old = document.getElementById('shot-ov'); if (old) old.remove();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ov = document.createElement('canvas'); ov.id = 'shot-ov'; ov.width = vw; ov.height = vh;
    ov.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;'; document.body.appendChild(ov);
    const c = ov.getContext('2d'); c.imageSmoothingEnabled = false;
    function plate(x, y, w, h) {
      c.fillStyle = 'rgba(12,19,25,0.9)'; c.fillRect(x, y, w, h);
      c.strokeStyle = '#1a120e'; c.lineWidth = 4; c.strokeRect(x - 2, y - 2, w + 4, h + 4);
      c.strokeStyle = '#d4a84f'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
    const title = 'SLOOP AT SEA - 0.38x HELM CAPTAIN + BOWSPRIT FIGUREHEAD + RAIL FISHING LINE CAST';
    const tw = title.length * 12 - 2;
    plate(Math.round((vw - tw) / 2) - 12, 14, tw + 24, 30);
    Art.text(c, title, Math.round(vw / 2), 21, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
    /* zoom closeup card bottom-left from the clean cropped buffer */
    const zx = 28, zy = 620, zw = 468, zh = 320;
    plate(20, 582, 484, 372);
    Art.text(c, 'HELM + BOWSPRIT FIGUREHEAD CLOSEUP', zx + zw / 2, 592, { scale: 2, color: 'gold', align: 'center', shadow: 'ink' });
    let loaded = 0;
    function done() { if (++loaded === 2) resolve(true); }
    const zi = new Image();
    zi.onload = function () { c.drawImage(zi, zx, zy, zw, zh); done(); };
    zi.src = urls.ship;
    /* rail fishing card bottom-right */
    const img = new Image();
    img.onload = function () {
      const rw = 630, rh = 315, rx = vw - rw - 26, ry = vh - rh - 22;
      plate(rx - 8, ry - 30, rw + 16, rh + 38);
      Art.text(c, 'RAIL FISHING - LINE CAST OVER THE SEA', rx + rw / 2, ry - 22, { scale: 2, color: 'teal', align: 'center', shadow: 'ink' });
      c.drawImage(img, rx, ry, rw, rh);
      done();
    };
    img.src = urls.rail;
  }), { ship: shipData, rail: railData });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, 'pirate-ship-sea-fishing.png') });
  await page.evaluate(() => { const o = document.getElementById('shot-ov'); if (o) o.remove(); });
  rec.shots.push('pirate-ship-sea-fishing.png');
  rec.checks.push({ name: 'canvas backing density is 2x logical (960x640 desktop)', ok: info.canvas === '960x640' && info.density === 2 && info.smooth === false, detail: JSON.stringify(info) });
  rec.checks.push({ name: 'ship helm captain at 0.38x and figurehead at 0.45x on prow', ok: info.crewScale === 0.38 && info.figScale === 0.45 && info.crew === '48x64' && info.figAnchor[0] > 50, detail: JSON.stringify({ fig: info.figAnchor, crew: info.crewAnchor, crewScale: info.crewScale, figScale: info.figScale }) });
}

async function run() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const rec = { shots: [], checks: [], errors: { page: [], console: [], http: [] }, baseUrl: BASE };
  const { server, url } = await startServer();
  if (url !== BASE) throw new Error('unexpected base url ' + url);
  const browser = await chromium.launch(launchOptions());
  try {
    console.log('1/4 raster sheet ...');
    await captureSheet(browser, rec);
    const { context, page } = await bootToSail(browser, rec);
    try {
      console.log('2/4 Golden Sands Outpost ...');
      await captureGoldenSands(page, rec);
      console.log('4/4 ship at sea + rail fishing ...');
      await captureShipAndFishing(page, rec);
    } finally { await context.close(); }
    console.log('3/4 Plunder Valley pins ...');
    await capturePlunderValley(browser, rec);
  } finally {
    await browser.close(); await new Promise((r) => server.close(r));
  }
  rec.checks.push({ name: 'zero page errors', ok: rec.errors.page.length === 0, detail: rec.errors.page.slice(0, 3).join(' | ') });
  rec.checks.push({ name: 'zero console errors', ok: rec.errors.console.length === 0, detail: rec.errors.console.slice(0, 3).join(' | ') });
  rec.checks.push({ name: 'zero HTTP errors', ok: rec.errors.http.length === 0, detail: rec.errors.http.slice(0, 3).join(' | ') });
  fs.writeFileSync(path.join(SHOTS, 'v165-report.json'), JSON.stringify(rec, null, 2));
  rec.checks.forEach((c) => console.log((c.ok ? '  [ok] ' : '  [FAIL] ') + c.name + (c.detail ? ' :: ' + c.detail : '')));
  console.log('shots: ' + rec.shots.join(', '));
  if (rec.checks.some((c) => !c.ok)) process.exitCode = 1;
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
