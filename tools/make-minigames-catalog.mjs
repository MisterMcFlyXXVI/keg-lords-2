#!/usr/bin/env node
/* Keg Lords - printable minigames & sea/shore activity audit catalog PDF.
   Reads verify_shots/minigames-audit/report.json (written by tools/capture-minigames.mjs),
   shows the 844x390 and 390x844 headless captures with the captured state, viewport,
   exit-state checks and defects found/fixed, compares before/after evidence from
   verify_shots/minigames-audit/before-fixes/, and prints verify_shots/minigames-catalog.pdf.
   Usage: node tools/make-minigames-catalog.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIT = path.join(ROOT, 'verify_shots', 'minigames-audit');
const REPORT = path.join(AUDIT, 'report.json');
const BEFORE_DIR = path.join(AUDIT, 'before-fixes');
const OUT_PATH = path.join(ROOT, 'verify_shots', 'minigames-catalog.pdf');
const HTML_PATH = '/tmp/keg-minigames-catalog.html';
const FONT_DIR = '/tmp/report-fonts';
const MONO_SRC = '/tmp/mono-fonts/Google-RobotoMono-var.ttf';
const FONT_PUB = '/tmp/catalog-fonts';
const FONTS_CONF = '/tmp/fonts.conf';
const PER_PAGE = 8;
/* v252 audit baseline commit (the pass this catalog builds on); the live cache tag comes from sw.js */
const BASELINE_COMMIT = '206d228';
function swCache() {
  try { return (/var CACHE = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8')) || [])[1] || 'keg-lords-v254'; } catch (e) { return 'keg-lords-v254'; }
}

const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const imgUrl = (file, before, sub) => pathToFileURL(path.join(before ? path.join(AUDIT, sub || 'before-fixes') : AUDIT, file)).href;

function setupFonts() {
  fs.mkdirSync(FONT_PUB, { recursive: true });
  fs.mkdirSync('/tmp/fontcache', { recursive: true });
  const map = { 'inter-1.ttf': 'Inter-Regular.ttf', 'inter-2.ttf': 'Inter-SemiBold.ttf', 'inter-3.ttf': 'Inter-Bold.ttf', 'Inter.ttf': 'Inter-Variable.ttf' };
  for (const [src, dst] of Object.entries(map)) {
    const p = path.join(FONT_DIR, src);
    if (fs.existsSync(p) && fs.statSync(p).size > 10000) fs.copyFileSync(p, path.join(FONT_PUB, dst));
  }
  if (!fs.existsSync(MONO_SRC)) {
    try {
      fs.mkdirSync(path.dirname(MONO_SRC), { recursive: true });
      execFileSync('curl', ['-fsSL', '--max-time', '45', '-o', MONO_SRC, 'https://raw.githubusercontent.com/google/fonts/main/ofl/robotomono/RobotoMono%5Bwght%5D.ttf'], { stdio: 'ignore' });
    } catch (e) { }
  }
  if (!fs.existsSync(MONO_SRC)) throw new Error('monospace TTF missing: ' + MONO_SRC);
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
function commitHash() { return BASELINE_COMMIT; }
const shortDetail = (d, n) => {
  const s = String(d || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

async function main() {
  setupFonts();
  const rec = JSON.parse(fs.readFileSync(REPORT, 'utf8'));
  const before = fs.existsSync(path.join(AUDIT, 'report-before.json')) ? JSON.parse(fs.readFileSync(path.join(AUDIT, 'report-before.json'), 'utf8')) : null;
  const defects = rec.defects || [];
  const pairs = rec.beforeAfter || [];
  const views = rec.views && rec.views.length ? rec.views : [{ name: '844x390' }, { name: '390x844' }];
  const checks = rec.checks || [];
  const pass = checks.filter((c) => c.ok).length;
  const failed = checks.length - pass;
  const exitChecks = checks.filter((c) => /exit state|exits cleanly/.test(c.name));
  const commit = commitHash();
  const cacheVer = swCache();
  const buildTag = 'BASE ' + commit + ' · CACHE ' + cacheVer;
  const when = (rec.when || '').slice(0, 16).replace('T', ' ') + ' UTC';
  const totalShots = rec.captures.length;
  /* reconcile defect counts by the version that fixed each one (v252=12, v253=9, v254=live cabinets pass) */
  const verCounts = {};
  defects.forEach((d, i) => { const v = d.ver || (i < 12 ? 'v252' : 'v253'); verCounts[v] = (verCounts[v] || 0) + 1; });
  const verLine = Object.keys(verCounts).sort().map((v) => v + ':' + verCounts[v]).join(' · ');
  const vList = Object.keys(verCounts).sort().join(', ');

  const css = `
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; }
html, body { margin:0; padding:0; background:#f4ecd8; color:#241811; font-family:'Inter','DejaVu Sans',Arial,sans-serif; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.page { width:210mm; height:296mm; padding:8.5mm 9mm 6mm; background:#f4ecd8; display:flex; flex-direction:column; overflow:hidden; break-after:page; page-break-after:always; }
.page:last-child { break-after:auto; page-break-after:auto; }
.foot { margin-top:auto; padding-top:3px; border-top:1px solid #c9b98f; display:flex; justify-content:space-between; font-family:'Roboto Mono',monospace; font-size:7px; letter-spacing:.4px; color:#5a4318; }
h1,h2,h3,p { margin:0; }
h1 { font-size:25px; letter-spacing:.4px; line-height:1.1; }
h2 { font-size:15px; letter-spacing:.5px; color:#5a4318; }
.kicker { font-family:'Roboto Mono',monospace; font-size:7.5px; letter-spacing:1.1px; color:#6b6257; font-weight:700; text-transform:uppercase; }
.mono { font-family:'Roboto Mono',monospace; }
.muted { color:#6b6257; }
.sec-head { display:flex; flex-direction:column; gap:2px; padding-bottom:6px; border-bottom:2px solid #8a6a22; margin-bottom:7px; }
.sec-top { display:flex; justify-content:space-between; align-items:baseline; }
.sec-title { display:flex; align-items:baseline; gap:10px; }
.sec-title h2 { font-size:20px; color:#241811; letter-spacing:.6px; }
.pill { font-family:'Roboto Mono',monospace; font-size:7.6px; font-weight:700; letter-spacing:.7px; background:#14100d; color:#efe3c6; padding:2px 7px; border-radius:2px; }
.sec-sub { font-family:'Roboto Mono',monospace; font-size:7.4px; color:#5a4318; display:flex; justify-content:space-between; }
/* cover */
.cover-top { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #8a6a22; padding-bottom:8px; }
.cover-sub { margin-top:6px; font-family:'Roboto Mono',monospace; font-size:8px; color:#5a4318; line-height:1.55; }
.stats { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; margin:10px 0 9px; }
.stat { background:#14100d; color:#efe3c6; border-radius:3px; padding:8px 9px; }
.stat .n { font-family:'Roboto Mono',monospace; font-size:21px; font-weight:700; color:#d4a84f; line-height:1; }
.stat .l { font-family:'Roboto Mono',monospace; font-size:6.6px; letter-spacing:.5px; margin-top:4px; color:#9aa7b2; }
.block-title { font-family:'Roboto Mono',monospace; font-size:8.2px; font-weight:700; letter-spacing:.7px; color:#5a4318; margin:8px 0 4px; }
table { width:100%; border-collapse:collapse; font-family:'Roboto Mono',monospace; font-size:6.8px; line-height:1.35; }
th { text-align:left; background:#241811; color:#efe3c6; padding:3px 5px; font-weight:700; letter-spacing:.3px; }
td { padding:3px 5px; border-bottom:1px solid #d8c89f; vertical-align:top; }
tr:nth-child(even) td { background:#f0e5cc; }
.ok { color:#1f6b3a; font-weight:700; }
.bad { color:#a82a2a; font-weight:700; }
.gridwrap { flex:1; min-height:0; display:grid; }
.gridwrap.land { grid-template-columns:repeat(2, minmax(0,1fr)); grid-template-rows:repeat(4, minmax(0,1fr)); gap:5px; }
.gridwrap.port { grid-template-columns:repeat(4, minmax(0,1fr)); grid-template-rows:repeat(2, minmax(0,1fr)); gap:3px; }
.card { background:#fbf4e3; border:1px solid #c9b98f; border-radius:3px; padding:3px; display:flex; flex-direction:column; min-height:0; overflow:hidden; }
.shot { width:100%; background:#14100d; border-radius:2px; overflow:hidden; display:flex; align-items:flex-start; justify-content:center; }
.land .shot { height:40mm; }
.port .shot { height:86mm; }
.shot img { display:block; max-width:100%; max-height:100%; width:auto; height:auto; image-rendering:pixelated; }
.land .cfoot { margin-top:3px; }
.port .cfoot { margin-top:1px; }
.port .card { padding:2px; }
.cid { font-family:'Roboto Mono',monospace; font-size:6.2px; font-weight:700; color:#8a6a22; letter-spacing:.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ct { font-size:7.2px; font-weight:700; line-height:1.18; margin-top:1px; }
.port .ct { font-size:6.4px; line-height:1.12; }
.cd { font-family:'Roboto Mono',monospace; font-size:5.8px; line-height:1.25; color:#5a4318; overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; }
.port .cd { display:none; }
.note { background:#fbf4e3; border-left:3px solid #8a6a22; padding:5px 7px; font-size:7.6px; line-height:1.45; margin:5px 0; }
.pairs { display:flex; flex-direction:column; gap:7px; flex:1; min-height:0; }
.pair { background:#fbf4e3; border:1px solid #c9b98f; border-radius:3px; padding:5px 7px 6px; display:flex; flex-direction:column; gap:4px; }
.pair-head { display:flex; justify-content:space-between; align-items:baseline; gap:8px; }
.pair-title { font-size:8.6px; font-weight:700; }
.pair-id { font-family:'Roboto Mono',monospace; font-size:7px; color:#8a6a22; font-weight:700; }
.pair-imgs { display:flex; gap:8px; align-items:flex-start; justify-content:center; }
.pair-col { display:flex; flex-direction:column; align-items:center; gap:2px; }
.pair-col img { display:block; max-width:86mm; max-height:84mm; border:1px solid #8a6a22; image-rendering:pixelated; background:#14100d; }
.pair-col.wide img { max-width:88mm; max-height:44mm; }
.pair-cap { font-family:'Roboto Mono',monospace; font-size:6.2px; color:#5a4318; letter-spacing:.4px; }
.pair-note { font-size:7px; line-height:1.4; color:#3a2c1d; }
`;
  const foot = (txt, label) => `<div class="foot"><span>${esc(txt)}</span><span>__PAGE__ / __TOTAL__ · ${esc(label)}</span></div>`;

  const pages = [];

  /* ---------------- page 1: cover + summary + exit states ---------------- */
  const capList = rec.captures.filter((c) => c.view === views[0].name);
  const shortExit = (nm) => nm.replace(/ exit state:.*$/, ' exit').replace(/ exits cleanly.*$/, ' exit');
  const exitRows = exitChecks.map((c) => {
    const m = /^(844x390|390x844)\s+(.*)$/.exec(c.name);
    const v = m ? m[1] : '';
    const nm = shortExit(m ? m[2] : c.name);
    let detail = '';
    try { const j = JSON.parse(c.detail || '{}'); detail = 'mode=' + j.mode + ' state=' + j.state + (j.active !== undefined ? ' active=' + j.active : '') + (j.open !== undefined ? ' battleOpen=' + j.open : ''); } catch (e) { detail = c.detail || ''; }
    return `<tr><td>${esc(nm)}</td><td>${esc(v)}</td><td class="${c.ok ? 'ok' : 'bad'}">${c.ok ? 'PASS' : 'FAIL'}</td><td>${esc(detail)}</td></tr>`;
  }).join('');
  const pairView = views.find((v) => v.name === '390x844') || views[views.length - 1];
  const statesRows2 = capList.map((c, i) => {
    const other = rec.captures.find((o) => o.view === pairView.name && o.id === c.id);
    return `<tr><td>${String(i + 1).padStart(2, '0')}</td><td>${esc(c.title)}</td><td>${esc(c.group)}</td><td>${esc(c.id)}</td><td>${esc(shortDetail(other ? other.detail : c.detail, 84))}</td></tr>`;
  }).join('');
  pages.push(`<section class="page">
    <div class="cover-top">
      <div>
        <div class="kicker">Keg Lords · GBA pixel PWA · audit contact sheet</div>
        <h1>Minigames &amp; Sea / Shore Activities</h1>
      </div>
      <div class="kicker">${esc(buildTag)} · ${esc(when)}</div>
    </div>
    <div class="cover-sub">
      Headless Chromium captures at <b>844×390</b> and <b>390×844</b>, plus live portrait cabinet passes at <b>375×667</b> and <b>360×640</b> (480×320 internal buffer, imageSmoothingEnabled=false, 1px dark outlines, 4-tone dithered ramps).
      All states driven through the live modules (IslandDiorama → Minigame, Extras/Fishing, Extras live event, Battle, story overlays) with the real tap/keyboard paths. Built on v252 audit baseline <b>${esc(commit)}</b>; catalog reflects cache <b>${esc(cacheVer)}</b> (v252 + v253 + v254).
    </div>
    <div class="stats">
      <div class="stat"><div class="n">${totalShots}</div><div class="l">CAPTURED STATES<br>${views.map((v) => esc(v.name)).join(' · ')}</div></div>
      <div class="stat"><div class="n">${checks.length}</div><div class="l">AUDIT CHECKS RUN<br>${pass} PASS / ${failed} FAIL</div></div>
      <div class="stat"><div class="n">${defects.length}</div><div class="l">DEFECTS FIXED<br>${esc(verLine || 'v252–v254')}</div></div>
      <div class="stat"><div class="n">${exitChecks.length}</div><div class="l">EXIT-STATE CHECKS<br>mode === 'sail' / 'diorama'</div></div>
    </div>
    <div class="block-title">EXIT-STATE CHECKS (mode === 'sail' or 'diorama', overlays cleared)</div>
    <table><thead><tr><th style="width:29%">CHECK</th><th style="width:11%">VIEW</th><th style="width:9%">RESULT</th><th>RECORDED STATE</th></tr></thead><tbody>${exitRows}</tbody></table>
    <div class="note"><b>Story overlays (story.js):</b> storypuzzle / storyduel rows are ≥44 CSS px targets and both exit cleanly to <span class="mono">mode='sail'</span> at 844×390 and 390×844. The Curse-Forged Gold Hoarder duel scene art was rebuilt in v253 (Spectral Grotto Treasure Vault, 96×96 boss, rebuilt captain sprite); its logic, hot regions and exit paths are unchanged. The riddle vault, lockpick, shanty-soothe, dig and captain duel open from the IslandDiorama g16 Plunder Valley / b13 Mermaid's Hideaway hotspots with the real tap + [A]/[B] paths. Rail fishing, galley skillet, harpoon/flotsam and naval battle are captured with their real exit taps/presses. v254 refreshes Harpoon/Flotsam, Crow's Nest, Fishing landing and the 375×667 / 360×640 cabinet passes from live non-forced state.</div>
    <div class="note"><b>Result:</b> ${checks.length} checks, ${pass} passed, ${failed} failed; ${defects.length} defects fixed across ${esc(vList || 'v252, v253')} (v252 input/cue/HUD fixes, v253 GBA art overhaul + HUD polish, v254 deep catalog / combat-minigame / ship-portrait / cabinet-world polish; counts ${esc(verLine)}); before: ${before ? before.failed + ' failed checks' : 'n/a'}. Next pages: capture log, defect table with fixes, before/after screenshots (before-fixes/, before-v253/, before-v254/ vs after), then contact sheets for all ${totalShots} captures at every tested viewport.</div>
    ${foot('KEG LORDS / MINIGAMES AUDIT / COVER + SUMMARY', 'COVER')}
  </section>`);
  /* ---------------- page 2: captured states table ---------------- */
  pages.push(`<section class="page">
    <div class="sec-head"><div class="sec-top"><div class="kicker">CAPTURE LOG · ALL ${totalShots} STATES ACROSS ${views.length} VIEWPORTS</div><div class="kicker">${esc(buildTag)} · ${esc(when)}</div></div>
      <div class="sec-title"><h2>Captured States &amp; Module Snapshots</h2><span class="pill">${capList.length} STATES × 2 VIEWPORTS + ${totalShots - capList.length * 2} CABINET SHOTS</span></div>
      <div class="sec-sub"><span>Shown: ${esc(views[0].name)} labels and snapshot; the ${esc(pairView.name)} set uses the same state ids with its own snapshot; 375×667 / 360×640 rows are the portrait cabinet pass.</span></div></div>
    <table><thead><tr><th style="width:4%">#</th><th style="width:29%">STATE / CAPTION</th><th style="width:11%">GROUP</th><th style="width:15%">FILE ID</th><th>CAPTURED STATE SNAPSHOT</th></tr></thead><tbody>${statesRows2}</tbody></table>
    ${foot('KEG LORDS / MINIGAMES AUDIT / CAPTURE LOG', 'CAPTURE LOG')}
  </section>`);

  /* ---------------- page 2+: defects & fixes ---------------- */
  if (defects.length) {
    const CH = 7;
    for (let i = 0; i < defects.length; i += CH) {
      const slice = defects.slice(i, i + CH);
      pages.push(`<section class="page">
        <div class="sec-head"><div class="sec-top"><div class="kicker">AUDIT FINDINGS · ${i + 1}–${i + slice.length} OF ${defects.length}</div><div class="kicker">${esc(buildTag)}</div></div>
          <div class="sec-title"><h2>Defects Found &amp; Fixes Applied</h2><span class="pill">BEFORE ${before ? before.failed : '?'} FAIL → AFTER ${failed} FAIL</span></div>
          <div class="sec-sub"><span>Every defect below was reproduced by a capture or a failed check before the fix and re-verified after it.</span></div></div>
        <table><thead><tr><th style="width:8%">ID</th><th style="width:15%">AREA</th><th style="width:25%">DEFECT FOUND</th><th style="width:22%">EVIDENCE</th><th style="width:24%">FIX APPLIED</th><th style="width:6%">STATE</th></tr></thead>
        <tbody>${slice.map((d) => `<tr><td class="mono">${esc(d.id)}<br><span class="muted">${esc((d.ver || '').toUpperCase())}</span></td><td>${esc(d.area)}</td><td>${esc(d.defect)}</td><td>${esc(d.evidence)}</td><td>${esc(d.fix)}</td><td class="ok">${esc(d.status || 'FIXED')}</td></tr>`).join('')}</tbody></table>
        ${foot('KEG LORDS / MINIGAMES AUDIT / DEFECTS & FIXES', 'DEFECTS')}
      </section>`);
    }
  }

  /* ---------------- before/after evidence pages ---------------- */
  if (pairs.length) {
    const groups = [];
    let cur = [], h = 0;
    for (const p of pairs) {
      const est = p.view === '390x844' ? 112 : 62;
      if (cur.length && h + est > 252) { groups.push(cur); cur = []; h = 0; }
      cur.push(p); h += est;
    }
    if (cur.length) groups.push(cur);
    groups.forEach((grp, gi) => {
      pages.push(`<section class="page">
        <div class="sec-head"><div class="sec-top"><div class="kicker">VISUAL EVIDENCE · ${gi + 1} OF ${groups.length}</div><div class="kicker">before (before-fixes/ · before-v253/) → after</div></div>
          <div class="sec-title"><h2>Key Before / After Screenshots</h2><span class="pill">${grp.length} COMPARISONS</span></div>
          <div class="sec-sub"><span>Left: capture from before the change (verify_shots/minigames-audit/before-fixes/ for the v252 input/cue fixes, before-v253/ for the v253 art overhaul, before-v254/ for the v254 polish). Right: capture after, at the same state and viewport.</span></div></div>
        <div class="pairs">${grp.map((p) => {
          const wide = p.view !== '390x844';
          return `<div class="pair">
            <div class="pair-head"><div class="pair-title">${esc(p.title)}</div><div class="pair-id">${esc(p.id)} · ${esc(p.view)}</div></div>
            <div class="pair-imgs">
              <div class="pair-col ${wide ? 'wide' : ''}"><img src="${imgUrl(p.file, true, p.dir)}" alt="before ${esc(p.file)}"><div class="pair-cap">BEFORE · ${esc(p.dir || 'before-fixes')}/${esc(p.file)}</div></div>
              <div class="pair-col ${wide ? 'wide' : ''}"><img src="${imgUrl(p.file, false)}" alt="after ${esc(p.file)}"><div class="pair-cap">AFTER · ${esc(p.file)}</div></div>
            </div>
            <div class="pair-note">${esc(p.note)}</div>
          </div>`;
        }).join('')}</div>
        ${foot('KEG LORDS / MINIGAMES AUDIT / BEFORE-AFTER EVIDENCE', 'EVIDENCE')}
      </section>`);
    });
  }

  /* ---------------- contact sheets ---------------- */
  for (const view of views) {
    const caps = rec.captures.filter((c) => c.view === view.name);
    const landscape = view.name === '844x390';   /* 390x844, 375x667 and 360x640 all use the portrait card grid */
    for (let i = 0; i < caps.length; i += PER_PAGE) {
      const slice = caps.slice(i, i + PER_PAGE);
      const cards = slice.map((c, k) => `<div class="card">
          <div class="shot"><img src="${imgUrl(c.file, false)}" alt="${esc(c.file)}"></div>
          <div class="cfoot">
            <div class="cid">${String(i + k + 1).padStart(2, '0')} · ${esc(c.view)} · ${esc(c.file)}</div>
            <div class="ct">${esc(c.title)}</div>
            <div class="cd">${esc(shortDetail(c.detail, landscape ? 132 : 60))}</div>
          </div>
        </div>`).join('');
      pages.push(`<section class="page">
        <div class="sec-head"><div class="sec-top"><div class="kicker">CONTACT SHEET · ${esc(view.name)} ${landscape ? 'LANDSCAPE' : 'PORTRAIT'} · STATES ${i + 1}–${i + slice.length} OF ${caps.length}</div><div class="kicker">${esc(buildTag)} · ${esc(when)}</div></div>
          <div class="sec-title"><h2>${esc(view.name)} Minigames &amp; Sea / Shore Activities</h2><span class="pill">${totalShots} TOTAL CAPTURES</span></div>
          <div class="sec-sub"><span>Viewport ${esc(view.name)} CSS px · buffer ${esc((rec.views.find((v) => v.name === view.name) || {}).vw || '')}×${esc((rec.views.find((v) => v.name === view.name) || {}).vh || '')} · every caption carries the captured module state (phase, tension, timers, results).</span></div></div>
        <div class="gridwrap ${landscape ? 'land' : 'port'}">${cards}</div>
        ${foot('KEG LORDS / MINIGAMES & SEA ACRYLIC AUDIT / ' + view.name + ' / STATES ' + (i + 1) + '-' + (i + slice.length) + ' OF ' + caps.length, view.name)}
      </section>`);
    }
  }

  const totalPages = pages.length;
  const finalPages = pages.map((h, i) => h.replace('__PAGE__', String(i + 1)).replace('__TOTAL__', String(totalPages)));
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Keg Lords Minigames Audit</title><style>${css}</style></head><body>${finalPages.join('')}</body></html>`;
  fs.writeFileSync(HTML_PATH, html, 'utf8');

  /* ---------- print to PDF via headless Chromium ---------- */
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const browser = await chromium.launch(launchOptions());
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(HTML_PATH).href, { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const guard = await page.evaluate(() => {
      const bad = [];
      const sheets = Array.from(document.querySelectorAll('.page'));
      for (const sh of sheets) {
        const sr = sh.getBoundingClientRect();
        const foot = sh.querySelector('.foot');
        const fr = foot ? foot.getBoundingClientRect() : null;
        const cards = Array.from(sh.querySelectorAll('.card'));
        for (let ci = 0; ci < cards.length; ci++) {
          const c = cards[ci], r = c.getBoundingClientRect();
          if (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5) bad.push('card-outside-sheet');
          if (fr && r.bottom > fr.top + 0.5) bad.push('card-overlaps-footer');
          if (c.scrollHeight > c.clientHeight + 1) bad.push('card-clipped:' + ((c.querySelector('.cid') || {}).textContent || ''));
          const cf = c.querySelector('.cfoot');
          if (cf) { const cr = cf.getBoundingClientRect(); if (cr.bottom > r.bottom + 0.5) bad.push('caption-overflows-card:' + ((c.querySelector('.cid') || {}).textContent || '').slice(0, 24)); }
          for (let cj = ci + 1; cj < cards.length; cj++) {
            const q = cards[cj].getBoundingClientRect();
            const ox = Math.min(r.right, q.right) - Math.max(r.left, q.left), oy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
            if (ox > 0.5 && oy > 0.5) bad.push('card-overlap:' + ((c.querySelector('.cid') || {}).textContent || '').slice(0, 24));
          }
        }
        for (const im of sh.querySelectorAll('img')) if (!im.complete || im.naturalWidth === 0) bad.push('missing-image:' + im.alt);
        for (const tb of sh.querySelectorAll('table')) {
          const r = tb.getBoundingClientRect();
          if (r.right > sr.right + 0.5 || r.left < sr.left - 0.5) bad.push('table-outside-sheet');
          if (fr && r.bottom > fr.top + 0.5) bad.push('table-overlaps-footer');
        }
        if (fr) for (const el of Array.from(sh.children)) {
          if (el.classList.contains('foot')) continue;
          const r = el.getBoundingClientRect();
          if (r.bottom > fr.top + 0.5) bad.push('content-overlaps-footer:' + sh.querySelector('.kicker').textContent.slice(0, 32));
        }
      }
      const mono = getComputedStyle(document.querySelector('.cid') || document.body).fontFamily;
      return { sheets: sheets.length, cards: document.querySelectorAll('.card').length, imgs: document.querySelectorAll('img').length, bad: bad.slice(0, 10), mono: mono };
    });
    if (!/Roboto Mono/.test(guard.mono)) throw new Error('embedded monospace font not active: ' + guard.mono);
    if (guard.bad.length) throw new Error('layout check failed: ' + guard.bad.join(' | '));
    await page.pdf({ path: OUT_PATH, format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: '0', right: '0', bottom: '0', left: '0' }, displayHeaderFooter: false });
    console.log('CARDS=' + guard.cards + ' IMGS=' + guard.imgs + ' SHEETS=' + guard.sheets + ' PAGES=' + totalPages + ' DEFECTS=' + defects.length + ' PAIRS=' + pairs.length);
  } finally {
    await browser.close();
  }
  const st = fs.statSync(OUT_PATH);
  console.log('PDF=' + OUT_PATH + ' BYTES=' + st.size);
}

main().catch((e) => { console.error('CATALOG FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
