/* Emissary harness: drives js/emissary.js with stubs and checks the grade, payout and hunter maths.
   Run: node verify_shots/emissary-harness.js */
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');

let fails = 0, passes = 0;
function ok(cond, label, detail) {
  if (cond) { passes++; console.log('  PASS ' + label + (detail ? '  ' + detail : '')); }
  else { fails++; console.log('  FAIL ' + label + (detail ? '  ' + detail : '')); }
}

/* ---------------------------------------------------------------- stubs */
const store = { xp: { hoarders: 0, souls: 0, merchant: 0, anglers: 0 }, emissary: null };
const crew = { personal: 0, hoard: 0, log: [] };

global.window = {
  addEventListener: function () { },
  Art: {
    text: function (ctx, s, x, y, o) {
      o = o || {};
      var COL = { gold: '#f9c74f', teal: '#90e0ef', white: '#f4ecd8', grey: '#8a96a0', red: '#e05252', green: '#7ae08a', brown: '#c9a06a', ink: '#14100c', dark: '#2b1a0d', parch: '#f4ecd8' };
      ctx.save();
      ctx.font = '8px sans-serif';
      ctx.textAlign = o.align === 'right' ? 'right' : o.align === 'center' ? 'center' : 'left';
      ctx.textBaseline = 'top';
      if (o.shadow) { ctx.fillStyle = '#14100c'; ctx.fillText(s, x + 1, y + 1); }
      ctx.fillStyle = COL[o.color] || o.color || '#f4ecd8';
      ctx.fillText(s, x, y);
      ctx.restore();
    },
    panel: function (ctx, x, y, w, h, style) {
      ctx.fillStyle = style === 'parch' ? '#c9b99a' : '#12202c'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#141824'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    },
    textWidth: function (s) { return String(s).length * 6; }
  },
  Chiptune: { sfx: function () { } }
};
global.window.Extras = {
  S: function () { return store; },
  save: function () { },
  world: function (m) { global.window.__WM = m; },
  toast: function (m) { global.window.__toasts = (global.window.__toasts || []).concat([m]); },
  guildXp: function (id, n) { store.xp[id] = (store.xp[id] | 0) + n; },
  util: { toast: function () { } }
};
global.window.Game = { g: { rep: 0, time: 0, state: 'play', mode: 'foot' }, toast: function (m) { global.window.__toasts = (global.window.__toasts || []).concat([m]); } };
global.window.Crew = {
  addPersonal: function (n) { crew.personal += n; },
  addHoard: function (n) { crew.hoard += n; },
  logLine: function (l) { crew.log.push(l); }
};
global.window.World = { SIZE: 4000 };

require(path.join(ROOT, 'js/emissary.js'));
const E = window.Emissary;

console.log('== interface ==');
ok(E && E.IDS.length === 5, 'five factions', E.IDS.join(','));
ok(typeof window.__WM.hud === 'function' && typeof window.__WM.hudDraw === 'function' && typeof window.__WM.chart === 'function',
  'registered with Extras.world');

console.log('== raising flags ==');
let r = E.raise('hoarders');
ok(r.ok && E.active() === 'hoarders' && E.grade() === 1, 'raise hoarders at grade I');
ok(Math.abs(E.mult() - 1) < 1e-9, 'grade I pays 1.00x', E.mult());
let r2 = E.raise('souls');
ok(!r2.ok, 'cannot raise a second flag while one flies', r2.msg);
ok(E.allows('hoarders') && !E.allows('souls') && !E.allows('merchant'), 'mission lock blocks other factions');
ok(E.turnInMult(100) === 100, 'turn-in multiplier at I', E.turnInMult(100));

console.log('== grade ladder ==');
const ladder = [];
for (let i = 0; i < 4; i++) {
  E.addGrade(400);
  ladder.push(E.grade() + ':' + E.mult().toFixed(2) + 'x');
}
ok(ladder.join(' ') === '2:1.33x 3:1.67x 4:2.00x 5:2.50x', 'grades climb I..V with the right multipliers', ladder.join(' '));
ok(E.turnInMult(200) === 500, 'grade V pays 2.5x on 200g', String(E.turnInMult(200)));

console.log('== retirement ==');
crew.personal = 0; crew.hoard = 0;
const lo = E.lower();
ok(lo.ok && lo.gold === 5000 && lo.personal === 3000 && lo.hoard === 2000,
  'grade V retires for 5000g split 60/40', JSON.stringify(lo));
ok(crew.personal === 3000 && crew.hoard === 2000, 'money reached the crew wallet', crew.personal + '/' + crew.hoard);
ok(E.active() === null && E.grade() === 1 && E.meter() === 0, 'flag lowered and grade reset');
ok(!E.lower().ok, 'cannot lower a flag that is not flying');

console.log('== retirement ladder ==');
const need = { 2: 500, 3: 1500, 4: 3000, 5: 5000 };
let ladderOk = true;
E.raise('merchant');
for (let g = 1; g <= 5; g++) {
  if (g > 1) E.addGrade(400);
  if (g >= 2 && E.retirement() !== need[g]) ladderOk = false;
}
ok(ladderOk, 'retirement ladder 500/1500/3000/5000 by grade');
E.sink();

console.log('== reaper unlock ==');
window.Game.g.rep = 0;
ok(!E.raise('reaper').ok, 'reaper locked below bosun rank');
window.Game.g.rep = 1200;
r = E.raise('reaper');
ok(r.ok, 'reaper unlocks at bosun rank (1200 rep)');
ok(E.mult() === 1.5, 'reaper grade I pays 1.50x', String(E.mult()));
E.addGrade(400 * 4);
ok(E.grade() === 5 && E.mult() === 2.5, 'reaper reaches 2.50x at grade V');
ok(E.hunterRisk() === 0, 'a reaper ship is the hunter, never the hunted');
ok(E.allows('souls') && !E.allows('hoarders'), 'reaper locks to combat only (souls)');
const rl = E.lower();
ok(rl.gold === 5000 && rl.xp === 1000, 'reaper retirement 5000g and 1000 guild xp', JSON.stringify(rl));

console.log('== sink penalty ==');
E.raise('anglers');
E.addGrade(1200);
const beforeGrade = E.grade();
const sk = E.sink();
ok(sk.ok && sk.lost === beforeGrade && E.active() === null && E.grade() === 1, 'sinking wipes the grade and the flag', JSON.stringify(sk));
ok(E.hunterRisk() === 0, 'no flag, no hunters');

console.log('== hunter risk ladder ==');
E.raise('souls');
const risk = [0];
for (let g = 2; g <= 5; g++) { E.addGrade(400); risk.push(E.hunterRisk()); }
ok(risk.join(',') === '0,0.15,0.25,0.4,0.55', 'hunter risk climbs 0/15/25/40/55%', risk.join(','));
E.reset();

console.log('== allowed with no flag ==');
ok(E.allows('hoarders') && E.allows('souls') && E.allows('merchant') && E.allows('anglers'), 'every faction open again');

console.log('== drawing ==');
const ctx = {
  fillStyle: '#000', globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect: function () { }, fillText: function () { }, drawImage: function () { },
  save: function () { }, restore: function () { }
};
E.raise('hoarders'); E.addGrade(1200);
let drew = 0;
try {
  E.draw(ctx, window.Game.g); drew++;
  E.drawBadge(ctx, 6, 40); drew++;
  E.drawPennant(ctx, 100, 100, 2, 1.5); drew++;
  window.__WM.chart(ctx, { sloop: { x: 100, y: 100 }, time: 1 }, 26, 44, 232, []);
  drew++;
} catch (err) { console.log('  draw threw: ' + err.message); }
ok(drew === 4, 'screen, badge, pennant and chart draw without throwing');
E.close();

/* ---------------------------------------------------------------- render */
try {
  const { createCanvas, GlobalFonts } = require('/tmp/hb/node_modules/@napi-rs/canvas');
  const cv = createCanvas(480, 320), c2 = cv.getContext('2d');
  c2.fillStyle = '#0b1420'; c2.fillRect(0, 0, 480, 320);
  E.raise('hoarders'); E.addGrade(1200);
  E.draw(c2, window.Game.g);
  require('fs').writeFileSync(path.join(__dirname, '170-emissary-table.png'), cv.toBuffer('image/png'));
  const sheet = createCanvas(480, 120), s2 = sheet.getContext('2d');
  s2.fillStyle = '#0b1420'; s2.fillRect(0, 0, 480, 120);
  let i = 0;
  E.IDS.forEach(function (id) {
    E.reset(); window.Game.g.rep = 1200; E.raise(id);
    for (let g = 1; g <= 5; g++) { E.drawPennant(s2, 20 + i * 92 + g * 3, 20, 2, 0); E.drawBadge(s2, 8 + i * 92, 70); if (g < 5) E.addGrade(400); }
    E.addGrade(0);
    i++;
  });
  require('fs').writeFileSync(path.join(__dirname, '171-emissary-pennants.png'), sheet.toBuffer('image/png'));
  console.log('  rendered 170-emissary-table.png and 171-emissary-pennants.png');
} catch (err) { console.log('  render skipped: ' + err.message); }

console.log('\n== ' + passes + ' passed, ' + fails + ' failed ==');
process.exit(fails ? 1 : 0);
