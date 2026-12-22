#!/usr/bin/env node
/* Keg Lords - printable gun variants catalog PDF generator.
   Reads the LIVE js/gunvariants.js catalog (no gameplay code changes), renders every variant's
   actual 18x10 pixel sprite with GunVariants.draw() through headless Chromium, builds a clean
   A4 HTML report with explicit fixed sheets (cards never split across pages), and prints
   verify_shots/gun-variants-catalog.pdf with page.pdf({ printBackground: true }).
   Usage: node tools/make-gun-variants-catalog.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GV_PATH = path.join(ROOT, 'js', 'gunvariants.js');
const DUNGEON_PATH = path.join(ROOT, 'js', 'dungeon.js');
const OUT_PATH = path.join(ROOT, 'verify_shots', 'gun-variants-catalog.pdf');
const HTML_PATH = '/tmp/keg-gun-variants-catalog.html';
const FONT_DIR = '/tmp/report-fonts';
const MONO_SRC = '/tmp/mono-fonts/Google-RobotoMono-var.ttf';
const FONT_PUB = '/tmp/catalog-fonts';
const FONTS_CONF = '/tmp/fonts.conf';
const SPRITE_SCALE = 12;           // 216x120 PNG source (shown at 6x = 108x60 CSS px)
const ONPAGE = { w: 108, h: 60 };  // 6x the 18x10 icon grid
const CARDS_PER_PAGE = 8;          // 2 columns x 4 rows, fixed sheets

const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const baseTitle = (id) => ({ flintlock: 'FLINTLOCK', eye_of_reach: 'EYE OF REACH', blunderbuss: 'BLUNDERBUSS' }[id] || String(id).toUpperCase());

/* This Chromium build has no system fonts installed, so @font-face loading is flaky. Publish the
   valid Inter TTFs in a fontconfig dir with an explicit fonts.conf and hand that to Chromium via
   FONTCONFIG_FILE: plain font-family:'Inter' then renders and embeds reliably in page.pdf(). */
function setupFonts() {
  fs.mkdirSync(FONT_PUB, { recursive: true });
  fs.mkdirSync('/tmp/fontcache', { recursive: true });
  const map = { 'inter-1.ttf': 'Inter-Regular.ttf', 'inter-2.ttf': 'Inter-SemiBold.ttf', 'inter-3.ttf': 'Inter-Bold.ttf', 'Inter.ttf': 'Inter-Variable.ttf' };
  for (const [src, dst] of Object.entries(map)) {
    const p = path.join(FONT_DIR, src);
    if (fs.existsSync(p) && fs.statSync(p).size > 10000) fs.copyFileSync(p, path.join(FONT_PUB, dst));
  }
  /* embedded monospace text (Roboto Mono TTF) keeps card IDs, stats and mechanic lines exact */
  if (!fs.existsSync(MONO_SRC)) {
    try {
      fs.mkdirSync(path.dirname(MONO_SRC), { recursive: true });
      execFileSync('curl', ['-fsSL', '--max-time', '45', '-o', MONO_SRC, 'https://raw.githubusercontent.com/google/fonts/main/ofl/robotomono/RobotoMono%5Bwght%5D.ttf'], { stdio: 'ignore' });
    } catch (e) { }
  }
  if (!fs.existsSync(MONO_SRC)) throw new Error('monospace TTF missing: ' + MONO_SRC + ' (download RobotoMono[wght].ttf from Google Fonts into /tmp/mono-fonts/Google-RobotoMono-var.ttf)');
  fs.copyFileSync(MONO_SRC, path.join(FONT_PUB, 'RobotoMono.ttf'));
  fs.writeFileSync(FONTS_CONF, `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${FONT_PUB}</dir>
  <cachedir>/tmp/fontcache</cachedir>
  <match target="pattern"><test name="family"><string>sans-serif</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
  <match target="pattern"><test name="family"><string>Arial</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
  <match target="pattern"><test name="family"><string>Helvetica</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
  <match target="pattern"><test name="family"><string>monospace</string></test><edit name="family" mode="assign" binding="strong"><string>Roboto Mono</string></edit></match>
</fontconfig>
`);
}

function launchOptions() {
  const env = Object.assign({}, process.env, { FONTCONFIG_FILE: FONTS_CONF });
  const opts = { headless: true, env, args: ['--disable-dev-shm-usage', '--no-sandbox', '--allow-file-access-from-files', '--force-color-profile=srgb'] };
  const exe = [process.env.KL_CHROME, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE].filter(Boolean).find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
  if (exe) opts.executablePath = exe;
  const lib = process.env.KL_LIB_PATH || '';
  if (exe && lib && fs.existsSync(lib)) opts.env.LD_LIBRARY_PATH = lib + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '');
  return opts;
}

/* Base gun stats are NOT present in js/gunvariants.js (variants have no stat modifiers / no mod slots).
   We read the live ARSENAL block from js/dungeon.js (read-only) only to print the inherited base stats. */
function readBaseStats() {
  const src = fs.readFileSync(DUNGEON_PATH, 'utf8');
  const block = /var ARSENAL = \{([\s\S]*?)\n  \};/.exec(src);
  if (!block) throw new Error('ARSENAL block not found in js/dungeon.js');
  const out = {};
  for (const b of ['flintlock', 'eye_of_reach', 'blunderbuss']) {
    const m = new RegExp(b + ": \\{([\\s\\S]*?)\\n    \\}").exec(block[1]);
    if (!m) throw new Error('ARSENAL entry missing: ' + b);
    const num = (k) => { const r = new RegExp(k + ": ([0-9.]+)").exec(m[1]); return r ? Number(r[1]) : NaN; };
    out[b] = { cooldown: num('cooldown'), speed: num('speed'), dmg: num('dmg'), pellets: num('pellets'), spread: num('spread'), life: num('life'), kb: num('kb'), while: num('cost') };
  }
  return out;
}

function commitHash() {
  try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim(); } catch (e) { return 'working tree'; }
}

async function main() {
  setupFonts();
  const gvSrc = fs.readFileSync(GV_PATH, 'utf8');
  const baseStats = readBaseStats();
  const commit = commitHash();
  const browser = await chromium.launch(launchOptions());
  let catalog;
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    await page.addScriptTag({ content: gvSrc });
    catalog = await page.evaluate(([scale, baseStatsIn]) => {
      const GV = window.GunVariants;
      function exportSprite(id) {
        /* draw the live 18x10 icon at 1:1, then nearest-neighbor upscale with smoothing forced off */
        const src = document.createElement('canvas'); src.width = 18; src.height = 10;
        const sg = src.getContext('2d'); sg.imageSmoothingEnabled = false;
        GV.draw(sg, id, 0, 0, 1, {});
        const out = document.createElement('canvas'); out.width = 18 * scale; out.height = 10 * scale;
        const og = out.getContext('2d'); og.imageSmoothingEnabled = false;
        og.clearRect(0, 0, out.width, out.height);
        og.drawImage(src, 0, 0, out.width, out.height);
        const d = og.getImageData(0, 0, out.width, out.height).data;
        const cols = new Set(); let nonEmpty = 0, ink = 0, blockBad = 0;
        const W = out.width, H = out.height;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (d[i + 3] > 0) {
            nonEmpty++;
            cols.add('#' + [d[i], d[i + 1], d[i + 2]].map((n) => n.toString(16).padStart(2, '0')).join(''));
            if (d[i] === 0x14 && d[i + 1] === 0x10 && d[i + 2] === 0x0d) ink++;
          }
        }
        for (let by = 0; by < 10; by++) for (let bx = 0; bx < 18; bx++) {
          const i0 = ((by * scale) * W + bx * scale) * 4, r = d[i0], g = d[i0 + 1], b = d[i0 + 2], a = d[i0 + 3];
          for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) {
            const i1 = ((by * scale + yy) * W + bx * scale + xx) * 4;
            if (d[i1] !== r || d[i1 + 1] !== g || d[i1 + 2] !== b || d[i1 + 3] !== a) { blockBad++; yy = scale; break; }
          }
        }
        return { url: out.toDataURL('image/png'), w: W, h: H, nonEmpty, ink, blockBad, colors: Array.from(cols) };
      }
      return {
        bases: GV.BASES.slice(),
        variants: GV.VARIANTS.map((v, i) => ({
          idx: i + 1, id: v.id, base: v.base, name: v.name, short: v.short, shop: !!v.shop, find: !!v.find,
          price: v.price || 0, source: v.source, palette: v.palette, paletteName: v.paletteName,
          ramp: v.ramp.slice(), accent: v.accent, accent2: v.accent2, pattern: v.pattern, desc: v.desc,
          family: v.family, familyTag: GV.familyTag(v), stamp: GV.familyOf(v).stamp, mechanic: v.mechanic, hud: GV.hudSummary(v),
          mods: JSON.parse(JSON.stringify(v.mods || {})), behavior: JSON.parse(JSON.stringify(v.behavior || {})),
          sprite: exportSprite(v.id)
        })),
        shopStock: GV.BASES.map((b) => GV.shopStock(b).map((v) => ({ id: v.id, name: v.name, price: v.price }))),
        finds: GV.FINDS.length, baseStats: baseStatsIn
      };
    }, [SPRITE_SCALE, baseStats]);
    await page.close();
  } finally {
    await browser.close();
  }

  /* ---------- data checks: totals, ordering, sprites ---------- */
  const V = catalog.variants;
  const byBase = {};
  for (const b of ['flintlock', 'eye_of_reach', 'blunderbuss']) {
    byBase[b] = V.filter((v) => v.base === b);
    if (byBase[b].length !== 32) throw new Error('expected 32 variants for ' + b + ', got ' + byBase[b].length);
    if (!byBase[b].slice(0, 3).every((v) => v.shop) || !byBase[b].slice(3).every((v) => v.find)) throw new Error('shop-first ordering failed for ' + b);
  }
  if (V.length !== 96) throw new Error('expected 96 variants, got ' + V.length);
  if (V.filter((v) => v.shop).length !== 9 || V.filter((v) => v.find).length !== 87) throw new Error('expected 9 shop + 87 finds');
  if (catalog.finds !== 87) throw new Error('GunVariants.FINDS length is ' + catalog.finds + ', expected 87');
  const quotas = { baseline: 3, ricochet: 4, pierce: 4, burst_slug: 4, arc_shock: 4, hazard_wash: 4, utility_tech: 4, risk_oddball: 5 };
  for (const b of ['flintlock', 'eye_of_reach', 'blunderbuss']) {
    const list = byBase[b];
    for (const [fam, n] of Object.entries(quotas)) {
      const got = list.filter((v) => v.family === fam).length;
      if (got !== n) throw new Error(b + ' family ' + fam + ' quota ' + got + ' != ' + n);
    }
    if (!list.every((v) => v.family && v.mods && typeof v.mods === 'object' && v.behavior && typeof v.behavior === 'object' && v.mechanic)) throw new Error('missing family/mods/behavior/mechanic in ' + b);
  }
  const shopA = V.filter((v) => v.shop && v.behavior.baseline === 'A'), shopB = V.filter((v) => v.shop && v.behavior.baseline === 'B'), shopC = V.filter((v) => v.shop && v.behavior.baseline === 'C');
  if (shopA.length !== 3 || shopB.length !== 3 || shopC.length !== 3) throw new Error('baseline shop split must be 3 A / 3 B / 3 C');
  if (!shopA.every((v) => v.mods.dmgMult === 1 && v.mods.reloadMult === 1) || !shopB.every((v) => v.mods.reloadMult === 0.82 && v.mods.spreadMult === 1.08) || !shopC.every((v) => v.mods.speedMult === 1.22 && v.mods.spreadMult === 0.72)) throw new Error('baseline shop mods do not match the A/B/C spec');
  const badSprites = V.filter((v) => !v.sprite || v.sprite.w !== 18 * SPRITE_SCALE || v.sprite.h !== 10 * SPRITE_SCALE || v.sprite.blockBad || v.sprite.nonEmpty < 50 || v.sprite.ink < 20 || !v.sprite.colors.includes(v.accent) || !v.sprite.colors.includes(v.accent2));
  if (badSprites.length) throw new Error('sprite export problems: ' + badSprites.map((v) => v.id + ':' + JSON.stringify({ w: v.sprite && v.sprite.w, h: v.sprite && v.sprite.h, blockBad: v.sprite && v.sprite.blockBad, ink: v.sprite && v.sprite.ink, cols: v.sprite && v.sprite.colors.length })).slice(0, 5).join(' | '));

  /* ---------- fonts / CSS ---------- */
  const css = `
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; }
html, body { margin:0; padding:0; background:#f4ecd8; color:#241811; font-family:'Inter','DejaVu Sans',Arial,sans-serif; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.page { width:210mm; height:296mm; padding:8.5mm 9mm 6mm; background:#f4ecd8; display:flex; flex-direction:column; overflow:hidden; break-after:page; page-break-after:always; }
.page:last-child { break-after:auto; page-break-after:auto; }
.foot { margin-top:auto; padding-top:3px; border-top:1px solid #c9b98f; display:flex; justify-content:space-between; font-size:7.4px; letter-spacing:.5px; color:#5a4318; font-weight:600; }
h1, h2, h3 { margin:0; }
h2 { font-size:15px; letter-spacing:.6px; color:#5a4318; }
.muted { color:#6b6257; }
/* ---- section pages ---- */
.sec-head { display:flex; flex-direction:column; gap:2px; padding:0 0 7px; border-bottom:2px solid #8a6a22; margin-bottom:7px; }
.sec-top { display:flex; justify-content:space-between; align-items:baseline; }
.sec-kicker { font-size:7.6px; letter-spacing:1.1px; color:#6b6257; font-weight:700; }
.sec-title { display:flex; align-items:baseline; gap:10px; }
.sec-title h2 { font-size:21px; letter-spacing:.8px; color:#241811; }
.sec-title .pill { font-size:8px; font-weight:700; letter-spacing:.8px; background:#14100d; color:#efe3c6; padding:2px 7px; border-radius:2px; }
.sec-sub { font-size:8px; color:#5a4318; letter-spacing:.3px; display:flex; justify-content:space-between; }
.grid { display:grid; grid-template-columns:1fr 1fr; grid-template-rows:repeat(4, minmax(0, 1fr)); gap:6px; flex:1; min-height:0; }
.card { border:1.4px solid #9a7b36; border-radius:4px; background:#fbf5e6; padding:5px 6px 5px; display:flex; flex-direction:column; gap:2px; overflow:hidden; font-family:'Roboto Mono',monospace; font-variant-ligatures:none; font-feature-settings:'liga' 0,'clig' 0,'calt' 0; }
.card.shop { border-color:#b8860b; background:#fdf6df; box-shadow:inset 0 0 0 1px #f0d089; }
.card.find { border-color:#9aa7b2; background:#f7f2e4; }
.card-top { display:flex; justify-content:space-between; align-items:flex-start; gap:6px; }
.cname { font-size:10.6px; font-weight:700; letter-spacing:.2px; color:#1d1a16; line-height:1.15; }
.cbadge { flex:0 0 auto; font-size:7.6px; font-weight:700; letter-spacing:.5px; padding:2px 5px; border-radius:2px; white-space:nowrap; }
.card.shop .cbadge { background:#14100d; color:#f0d089; border:1px solid #d4a84f; }
.card.find .cbadge { background:#2f3a42; color:#efe3c6; border:1px solid #9aa7b2; }
.cid { display:flex; justify-content:space-between; font-family:'Roboto Mono',monospace; font-size:7.4px; color:#5a4318; letter-spacing:.1px; font-variant-numeric:tabular-nums; }
.cid .cnum { color:#7c6f58; }
.cmid { display:flex; gap:8px; align-items:flex-start; }
.sprite-wrap { flex:0 0 auto; display:flex; flex-direction:column; align-items:center; gap:1px; }
.sprite-frame { width:112px; height:64px; border:1px solid #8a6a22; background:#f4ecd8; display:flex; align-items:center; justify-content:center; overflow:hidden; }
img.sprite { width:${ONPAGE.w}px; height:${ONPAGE.h}px; display:block; image-rendering:pixelated; image-rendering:crisp-edges; }
.sprite-cap { font-size:6.2px; letter-spacing:.45px; color:#7c6f58; font-weight:600; }
.cside { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.side-line { font-size:7.2px; line-height:1.3; color:#2c241a; }
.side-line b { color:#5a4318; font-weight:700; letter-spacing:.2px; }
.swatches { display:flex; gap:3px; margin-top:2px; }
.sw { display:flex; flex-direction:column; gap:1px; width:30px; }
.sw i { display:block; height:13px; border:1px solid #6b5a3a; border-radius:2px; }
.sw span { font-family:'Roboto Mono',monospace; font-size:5.8px; color:#3d372f; line-height:1; letter-spacing:0; }
.sw em { font-style:normal; font-size:5.4px; color:#7c6f58; letter-spacing:.3px; font-weight:700; line-height:1; }
.cstats { margin-top:1px; border-top:1px solid #d8c9a4; padding-top:2px; font-size:7.1px; line-height:1.25; color:#241811; }
.cstats .statline { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.cstats .beh { white-space:normal; word-break:break-all; font-size:6.4px; line-height:1.2; }
.cstats b { color:#5a4318; }
.cstats .base { display:block; font-weight:700; color:#5a4318; font-size:7.4px; letter-spacing:.35px; margin-bottom:1px; }
.cdesc { margin-top:auto; border-top:1px dashed #cdbb92; padding-top:2px; font-size:7px; line-height:1.25; color:#2c241a; }
.cdesc b { color:#5a4318; }
/* ---- cover ---- */
.cover-band { background:#14100d; color:#efe3c6; border:2px solid #d4a84f; border-radius:5px; padding:18px 20px 16px; display:flex; flex-direction:column; gap:6px; }
.cover-kicker { font-size:8.4px; letter-spacing:2px; color:#d4a84f; font-weight:700; }
.cover-band h1 { font-size:42px; line-height:1.0; letter-spacing:1.5px; color:#efe3c6; font-weight:700; }
.cover-band h1 span { color:#d4a84f; }
.cover-sub { font-size:9.6px; letter-spacing:.7px; color:#c5d0d8; margin-top:2px; }
.cover-meta { display:flex; justify-content:space-between; font-size:7.6px; color:#9aa7b2; border-top:1px solid #5a4318; padding-top:5px; margin-top:4px; letter-spacing:.5px; }
.stat-row { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:10px; }
.stat { border:1.5px solid #8a6a22; border-radius:4px; background:#fbf5e6; padding:10px 12px 9px; display:flex; flex-direction:column; gap:1px; }
.stat .n { font-size:32px; font-weight:700; color:#5a4318; line-height:1; }
.stat .l { font-size:9.6px; font-weight:700; letter-spacing:.8px; color:#241811; }
.stat .s { font-size:7.4px; color:#6b6257; letter-spacing:.4px; }
.cover-grid { display:grid; grid-template-columns:1.15fr .85fr; gap:8px; margin-top:10px; }
.panel { border:1px solid #9a7b36; border-radius:4px; background:#fbf5e6; padding:10px 12px; }
.panel h2 { font-size:11px; letter-spacing:.9px; margin-bottom:6px; padding-bottom:3px; border-bottom:1px solid #d8c9a4; }
.sec-row { display:flex; align-items:center; gap:9px; padding:6px 0; border-bottom:1px dashed #d8c9a4; }
.sec-row:last-child { border-bottom:0; }
.sec-row .mini { flex:0 0 64px; display:flex; justify-content:center; }
.sec-row .mini img { width:64px; height:36px; image-rendering:pixelated; }
.sec-row .meta { flex:1; min-width:0; }
.sec-row .st { font-size:10.4px; font-weight:700; color:#241811; letter-spacing:.4px; }
.sec-row .cnt { font-size:7.6px; color:#5a4318; font-weight:600; letter-spacing:.3px; }
.sec-row .shopline { font-size:7.2px; color:#3d372f; margin-top:2px; line-height:1.3; }
.note { font-size:7.9px; line-height:1.4; color:#2c241a; margin-bottom:6px; }
.note:last-child { margin-bottom:0; }
.note b { color:#5a4318; letter-spacing:.2px; }
.note .code { font-family:'Inter','DejaVu Sans Mono','Courier New',monospace; font-size:7.1px; color:#5a4318; font-weight:600; }
.cover-wide { margin-top:8px; }
.legend-row { display:flex; gap:14px; flex-wrap:wrap; font-size:7.8px; color:#2c241a; margin-top:4px; }
.legend-row span b { color:#5a4318; }
`;

  /* ---------- card builder ---------- */
  const swatch = (hex, label) => `<div class="sw"><i style="background:${hex}"></i><span>${hex.toUpperCase()}</span><em>${label}</em></div>`;
  const fmt = (n) => String(Math.round(n * 1000) / 1000);
  function modStats(v) {
    const st = baseStats[v.base], md = v.mods || {}, bh = v.behavior || {};
    let cooldown = st.cooldown * (md.reloadMult || 1), speed = st.speed * (md.speedMult || 1), dmg = st.dmg * (md.dmgMult || 1);
    let pellets = st.pellets, spread = st.spread * (md.spreadMult || 1), kb = st.kb;
    if (bh.chokeFan) { pellets += bh.chokeFan.pelletsAdd || 0; spread *= bh.chokeFan.spreadMult || 1; }
    if (bh.slugCollapse) { pellets = 1; dmg *= bh.slugCollapse.dmgMult || 2.3; speed *= bh.slugCollapse.speedMult || 1.45; }
    if (bh.selfImpulse) kb = st.kb * (bh.knockbackMult || 1);
    return { cooldown, speed, dmg, pellets, spread, life: st.life, kb };
  }
  const statStr = (st) => `DMG ${fmt(st.dmg)} | PEL ${fmt(st.pellets)} | SPR ${fmt(st.spread)} | RLD ${fmt(st.cooldown)}s | RNG ${fmt(st.life)}s @ ${fmt(st.speed)} | KB ${fmt(st.kb)}`;
  function card(v) {
    const st = baseStats[v.base], mt = modStats(v), shop = v.shop;
    const badge = shop ? `SHOP / ${v.price} G` : 'FIND / UNLOCK';
    const sourceLine = shop ? 'K-11 HIDEOUT ARMORY / OUTPOST WEAPONSMITHS' : 'CHEST / SHRINE / VAULT / RAID / COMMENDATION';
    const rampLabels = ['RAMP 1', 'RAMP 2', 'RAMP 3', 'RAMP 4'];
    const sw = v.ramp.map((c, i) => swatch(c, rampLabels[i])).join('') + swatch(v.accent, 'ACCENT') + swatch(v.accent2, 'GLINT');
    return `<div class="card ${shop ? 'shop' : 'find'}">
        <div class="card-top"><div class="cname">${esc(v.name)}</div><div class="cbadge">${esc(badge)}</div></div>
        <div class="cid"><span>ID: ${esc(v.id)}</span><span class="cnum">#${String(v.idx).padStart(3, '0')} / 096</span></div>
        <div class="cmid">
          <div class="sprite-wrap">
            <div class="sprite-frame"><img class="sprite" src="${v.sprite.url}" width="${ONPAGE.w}" height="${ONPAGE.h}" alt="${esc(v.id)}"></div>
            <div class="sprite-cap">18x10 ICON+STAMP / 6X / NEAREST</div>
          </div>
          <div class="cside">
            <div class="side-line"><b>FAMILY:</b> ${esc(v.familyTag)} <span class="muted">(${esc(v.family)} / stamp: ${esc(v.stamp)})</span></div>
            <div class="side-line"><b>MECHANIC:</b> ${esc(v.mechanic)}</div>
            <div class="side-line"><b>SOURCE:</b> ${esc(sourceLine)}${shop ? ` / COST ${v.price} G` : ''}</div>
            <div class="side-line"><b>PALETTE:</b> ${esc(v.paletteName)} <span class="muted">(${esc(v.palette)})</span></div>
            <div class="swatches">${sw}</div>
          </div>
        </div>
        <div class="cstats"><span class="base">BASE ${esc(baseTitle(v.base))} STATS</span><span class="statline">${esc(statStr(st))}</span><span class="base">MODIFIED STATS + BEHAVIOR</span><span class="statline">${esc(statStr(mt))}</span><span class="statline beh">${esc(JSON.stringify(v.behavior))}</span></div>
        <div class="cdesc"><b>HUD LINE:</b> ${esc(v.familyTag + ' ' + v.hud)} / <b>EFFECT:</b> ${esc(v.desc)}</div>
      </div>`;
  }

  /* ---------- page builders ---------- */
  const pages = []; // array of { html } ; foot filled after total known
  const coverHtml = () => {
    const rows = ['flintlock', 'eye_of_reach', 'blunderbuss'].map((b) => {
      const list = byBase[b], shop = list.filter((v) => v.shop), sample = shop[0];
      const shopLine = shop.map((v) => `${esc(v.name)} (${v.price} G, <span class="code">${esc(v.id)}</span>)`).join(' / ');
      return `<div class="sec-row">
        <div class="mini"><img src="${sample.sprite.url}" alt="${b}"></div>
        <div class="meta"><div class="st">${esc(baseTitle(b))}</div><div class="cnt">32 VARIANTS = 3 SHOP + 29 FINDS / UNLOCKS</div><div class="shopline">SHOP: ${shopLine}</div></div>
      </div>`;
    }).join('');
    return `<section class="page cover">
      <div class="cover-band">
        <div class="cover-kicker">KEG LORDS / PRINTABLE CATALOG REPORT</div>
        <h1>GUN VARIANTS<br><span>CATALOG</span></h1>
        <div class="cover-sub">ALL 96 VARIANTS / 32 PER BASE GUN / GENERATED LIVE FROM js/gunvariants.js</div>
        <div class="cover-meta"><span>DATA: js/gunvariants.js (live evaluated catalog)</span><span>COMMIT: ${esc(commit)}</span><span>LAYOUT: A4 PORTRAIT / 13 PAGES</span></div>
      </div>
      <div class="stat-row">
        <div class="stat"><div class="n">96</div><div class="l">TOTAL VARIANTS</div><div class="s">3 BASE GUNS x 32 VARIANTS</div></div>
        <div class="stat"><div class="n">9</div><div class="l">SHOP VARIANTS</div><div class="s">3 PER BASE GUN / EXACT GOLD PRICES</div></div>
        <div class="stat"><div class="n">87</div><div class="l">FINDS / UNLOCKS</div><div class="s">29 PER BASE GUN</div></div>
      </div>
      <div class="cover-grid">
        <div class="panel">
          <h2>SECTION INDEX / SHOP VARIANTS LISTED FIRST</h2>
          ${rows}
        </div>
        <div class="panel">
          <h2>HOW TO READ THIS CATALOG</h2>
          <div class="note"><b>PIXEL ART:</b> each card embeds that variant's real 18x10 icon drawn by <span class="code">GunVariants.draw()</span> from <span class="code">js/gunvariants.js</span>: base silhouette + 4-tone palette ramp + accent pixels + 1px <span class="code">#14100d</span> outline. It is exported nearest-neighbor and shown at 6x (108x60 CSS px) with <span class="code">image-rendering: pixelated</span>.</div>
          <div class="note"><b>NAME / ID:</b> each card shows the display name and the exact internal ID (shop IDs like <span class="code">deckhands_iron</span>; find IDs like <span class="code">flint_barnacled</span>).</div>
          <div class="note"><b>SOURCE / COST:</b> <b>SHOP</b> lists the exact gold price. <b>FIND / UNLOCK</b> drops from chests, shrines, vaults, raids, or commendations.</div>
          <div class="note"><b>PALETTE SWATCHES:</b> the four ramp colors, accent color, and accent glint are printed with their hex codes under every sprite.</div>
        </div>
      </div>
      <div class="panel cover-wide">
        <h2>STATS AND EFFECTS / WHAT THE LIVE CATALOG DEFINES</h2>
        <div class="note"><b>CONCRETE EFFECTS:</b> every variant in <span class="code">js/gunvariants.js</span> carries explicit <span class="code">family</span>, <span class="code">mods</span> and <span class="code">behavior</span> objects. Per base gun the quotas are: 3 shop baseline (A balanced / B snap-reload / C tight-bore), 4 ricochet, 4 pierce/rail, 4 burst/fan/slug, 4 arc/shock, 4 hazard/wash (ignite, frost, wash, tar), 4 utility/tech (shot-clearer, loot-magnet, hunter-mark, armor-breaker), and 5 risk/oddball (streak, finisher, ammo refund, overheat, kick-nova).</div>
        <div class="note"><b>BASE + MODIFIED STATS:</b> each card prints the base gun stats (read-only display values from the live <span class="code">ARSENAL</span> block in <span class="code">js/dungeon.js</span>) and the modified stats computed from the variant's <span class="code">mods</span> + <span class="code">behavior</span> (damage, pellets, spread, reload, range, knockback), followed by the raw behavior object.</div>
        <div class="note"><b>MONOSPACE TEXT:</b> all card text is set in embedded Roboto Mono with ligatures disabled so IDs, hex codes, stats and mechanic lines extract exactly. The <b>FAMILY</b> line names the silhouette stamp and the <b>MECHANIC</b> line is the catalog's one-line summary.</div>
        <div class="legend-row">
          <span><b>SHOP</b> = K-11 Hideout Armory + outpost Weaponsmiths</span>
          <span><b>FIND / UNLOCK</b> = chest / shrine / vault / raid / commendation</span>
          <span><b>RAMP 1-4</b> = dark / body / midtone / specular</span>
          <span><b>ACCENT + GLINT</b> = added accent pixels</span>
        </div>
      </div>
      <div class="foot"><span>KEG LORDS / GUN VARIANTS CATALOG / 96 VARIANTS / 9 SHOP / 87 FINDS</span><span>__PAGE__ / __TOTAL__</span></div>
    </section>`;
  };
  pages.push(coverHtml());
  for (const b of ['flintlock', 'eye_of_reach', 'blunderbuss']) {
    const list = byBase[b];
    const secIdx = ['flintlock', 'eye_of_reach', 'blunderbuss'].indexOf(b) + 1;
    const secPages = Math.ceil(list.length / CARDS_PER_PAGE);
    for (let p = 0; p < secPages; p++) {
      const start = p * CARDS_PER_PAGE, slice = list.slice(start, start + CARDS_PER_PAGE);
      const title = baseTitle(b);
      pages.push(`<section class="page">
        <div class="sec-head">
          <div class="sec-top"><div class="sec-kicker">SECTION ${secIdx} OF 3 / GUN VARIANT CATALOG</div><div class="sec-kicker">SHEET ${p + 1} OF ${secPages}</div></div>
          <div class="sec-title"><h2>${esc(title)}</h2><span class="pill">32 VARIANTS / 3 SHOP + 29 FINDS</span></div>
          <div class="sec-sub"><span>SHOP VARIANTS LISTED FIRST, THEN FINDS / UNLOCKS</span><span>CARDS ${start + 1}-${start + slice.length} OF 32</span></div>
        </div>
        <div class="grid">${slice.map(card).join('')}</div>
        <div class="foot"><span>KEG LORDS / GUN VARIANTS CATALOG / ${esc(title)} / CARDS ${start + 1}-${start + slice.length} OF 32</span><span>__PAGE__ / __TOTAL__</span></div>
      </section>`);
    }
  }
  const totalPages = pages.length;
  const finalPages = pages.map((h, i) => h.replace('__PAGE__', String(i + 1)).replace('__TOTAL__', String(totalPages)));
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Keg Lords Gun Variants Catalog</title><style>${css}</style></head><body>${finalPages.join('')}</body></html>`;
  fs.writeFileSync(HTML_PATH, html, 'utf8');

  /* ---------- print to PDF via headless Chromium ---------- */
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const browser2 = await chromium.launch(launchOptions());
  try {
    const page = await browser2.newPage();
    await page.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'load' });
    await page.waitForTimeout(350);
    const fontsReady = await page.evaluate(() => {
      const h1 = document.querySelector('h1').getBoundingClientRect();
      const badge = document.querySelector('.cbadge').getBoundingClientRect();
      const cname = document.querySelector('.cname');
      const cs = getComputedStyle(cname);
      const mono = getComputedStyle(document.querySelector('.cid')).fontFamily;
      const lig = getComputedStyle(document.querySelector('.card')).fontVariantLigatures;
      return { ok: h1.height > 30 && badge.width > 30 && cname.scrollWidth > 20 && /Roboto Mono/.test(mono) && lig === 'none', h1: h1.height, badgeW: +badge.width.toFixed(1), cnameW: cname.scrollWidth, css: cs.fontFamily, mono: mono, lig: lig };
    });
    if (!fontsReady.ok) throw new Error('fontconfig Inter did not render before print: ' + JSON.stringify(fontsReady));
    await page.waitForTimeout(200);
    /* guard: every card on a sheet is fully inside the sheet box (no clipping/overlap) */
    const layout = await page.evaluate(() => {
      const sheets = Array.from(document.querySelectorAll('.page'));
      const bad = [];
      for (const sh of sheets) {
        const sr = sh.getBoundingClientRect();
        const cards = Array.from(sh.querySelectorAll('.card'));
        const foot = sh.querySelector('.foot');
        const fr = foot ? foot.getBoundingClientRect() : null;
        for (const c of cards) {
          const r = c.getBoundingClientRect();
          if (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5) bad.push('card-outside-sheet');
          if (fr && r.bottom > fr.top + 0.5) bad.push('card-overlaps-footer');
          if (c.scrollHeight > c.clientHeight + 1) bad.push('card-content-clipped:' + (c.querySelector('.cid span') || {}).textContent);
          const img = c.querySelector('img.sprite');
          if (!img || img.naturalWidth !== 216 || img.naturalHeight !== 120) bad.push('bad-sprite-img:' + (img && img.alt));
        }
        const imgs = Array.from(sh.querySelectorAll('img'));
        if (imgs.some((im) => !im.complete || im.naturalWidth === 0)) bad.push('missing-image');
      }
      return { sheets: sheets.length, cards: document.querySelectorAll('.card').length, bad };
    });
    if (layout.bad.length) throw new Error('layout check failed: ' + layout.bad.slice(0, 8).join(' | '));
    await page.pdf({ path: OUT_PATH, format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: '0', right: '0', bottom: '0', left: '0' }, displayHeaderFooter: false });
    console.log('CARDS=' + layout.cards + ' SHEETS=' + layout.sheets + ' PAGES=' + totalPages);
  } finally {
    await browser2.close();
  }
  const st = fs.statSync(OUT_PATH);
  console.log('PDF=' + OUT_PATH + ' BYTES=' + st.size + ' TOTAL=' + V.length + ' SHOP=' + V.filter((v) => v.shop).length + ' FINDS=' + V.filter((v) => v.find).length);
}

main().catch((e) => { console.error('CATALOG FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
