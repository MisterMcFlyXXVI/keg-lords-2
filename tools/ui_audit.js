#!/usr/bin/env node
/* Keg Lords - repeatable mobile UI audit.
 *
 * Serves the repo root on a local port, opens the game in headless Chromium at the two phone
 * sizes (390x844 portrait, 844x390 landscape), forces each screen open, and writes a screenshot
 * per screen. It also reports horizontal overflow, script errors, and any hotspot that sits
 * outside the canvas. Read-only: it never writes inside the repo.
 *
 *   node tools/ui_audit.js [--out DIR] [--only a,b,c] [--port N]
 *
 * Needs the `playwright` package (preinstalled in the cloud sandbox). Screenshots default to
 * <os tmp>/keg-lords-ui-audit. Exit code 1 if any screen overflows horizontally or throws.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
function opt(name, def) { const i = args.indexOf('--' + name); return i >= 0 && args[i + 1] ? args[i + 1] : def; }
const OUT = opt('out', path.join(os.tmpdir(), 'keg-lords-ui-audit'));
const ONLY = opt('only', '') ? opt('only', '').split(',') : null;
const PORT = parseInt(opt('port', '0'), 10) || 0;

const VIEWPORTS = [
  { tag: 'p', width: 390, height: 844 },
  { tag: 'l', width: 844, height: 390 }
];

/* every screen is opened by setting game state, so no save data or taps are needed */
const SCREENS = [
  ['title', 'Game.g.state = "title";'],
  ['title_save', 'Game.g.state = "title"; Game.g.hasSave = true;'],
  ['title_confirm', 'Game.g.state = "title"; Game.g.hasSave = true; Game.g.titleConfirm = true;'],
  ['play_idle', 'Game.newGame(); Game.g.state = "play";'],
  ['play_sailing', 'Game.g.state = "play"; Expedition.startCourse("seadog"); var v = Crew.voyage(); if (v && v.encounter) v.encounter.cleared = true;'],
  ['chart', 'Game.g.state = "map"; Game.g.mapTab = 0;'],
  ['map_tab_maps', 'Game.newGame(); if (Game.ensureLead) Game.ensureLead("AUDIT"); Game.g.state = "map"; Game.g.mapTab = 1;'],
  ['voyage_table', 'Game.g.state = "voyage";'],
  ['deck_empty', 'Game.g.state = "deck";'],
  ['deck', 'Game.g.state = "play"; Expedition.startCourse("seadog"); Game.g.state = "deck";'],
  ['shop', 'Game.g.state = "shop";'],
  ['tavern', 'Game.g.state = "tavern";'],
  ['crew', 'Game.g.state = "crew";'],
  ['talk', 'Game.newGame(); Game.g.state = "play"; Extras.open("talk", { key: "vance", lines: ["MERCHANT ALLIANCE STANDING: LEVEL 1. YOUR RANK IS SWAB. KEEP TRADING AND THE GUILD WILL NOTICE YOU, CAPTAIN."], menu: [{ label: "BUY SUPPLIES" }, { label: "SELL CATCH" }, { label: "LEAVE" }], opt: {} });'],
  ['commend', 'Game.g.state = "play"; Cmd.open();'],
  ['hub_log', 'Game.g.state = "play"; Extras.openHub(0);'],
  ['hub_log_full', 'var xs = Extras.S(); xs.recap = []; for (var ri = 0; ri < 9; ri++) xs.recap.push({ title: "Squall at " + (25 + ri * 5) + "%", text: "A hard squall hit the sloop and the crew took in sail. The Sea Dog held her course through the dark water.", t: Date.now() - 600000 * ri }); Game.g.state = "play"; Extras.openHub(0);'],
  ['hub_bag', 'Extras.openHub(1);'],
  ['hub_dex', 'Extras.openHub(2);'],
  ['hub_guilds', 'Extras.openHub(3);'],
  ['hub_journal', 'Extras.openHub(5);'],
  ['hub_story', 'Extras.openHub(6);'],
  ['hub_pets', 'Extras.openHub(4);'],
  ['emissary', 'Game.g.state = "play"; Emissary.open();'],
  ['emissary_flag', 'Game.g.state = "play"; Emissary.raise("hoarders"); Emissary.open();'],
  ['restore', 'Game.g.state = "restore";'],
  ['account', 'Game.g.state = "play"; Account.open();']
];

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.css': 'text/css', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, path.normalize(p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(f, (err, buf) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    srv.listen(PORT, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const browser = await chromium.launch();
  let bad = 0;
  const rows = [];
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e).slice(0, 140)));
    await page.goto(base);
    await page.waitForFunction(() => window.Game && window.Crew && window.Extras, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    for (const [name, code] of SCREENS) {
      if (ONLY && ONLY.indexOf(name) < 0) continue;
      try {
        await page.evaluate(new Function(code));
        await page.waitForTimeout(name === "talk" ? 3500 : 800);
        await page.screenshot({ path: path.join(OUT, vp.tag + '_' + name + '.png') });
        const info = await page.evaluate(() => {
          const r = document.getElementById('screen').getBoundingClientRect();
          const V = window.Viewport;
          const hs = (Game.g.hotspots || []);
          const off = hs.filter(h => h.x < -1 || h.y < -1 || h.x + h.w > V.w + 1 || h.y + h.h > V.h + 1).length;
          return { state: Game.g.state, overflowX: document.documentElement.scrollWidth > innerWidth + 1, hotspots: hs.length, offscreen: off };
        });
        if (info.overflowX || info.offscreen) bad++;
        rows.push(vp.tag + ' ' + name.padEnd(14) + JSON.stringify(info));
        if (name === 'account') await page.evaluate(() => { try { Account.close && Account.close(); } catch (e) { } });
      } catch (e) { bad++; rows.push(vp.tag + ' ' + name.padEnd(14) + 'ERROR ' + String(e).slice(0, 100)); }
    }
    if (errs.length) { bad++; rows.push(vp.tag + ' PAGE ERRORS ' + JSON.stringify(errs.slice(0, 5))); }
    await ctx.close();
  }
  await browser.close();
  srv.close();
  console.log(rows.join('\n'));
  console.log('\nscreenshots: ' + OUT + (bad ? '\nPROBLEMS: ' + bad : '\nall screens clean'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('AUDIT CRASH', e); process.exit(2); });
