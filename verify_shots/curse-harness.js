/* Drives js/curse.js against a stub game for simulated time. */
global.window = global;
global.addEventListener = function () { };
var toasts = [];
global.Chiptune = { sfx: function (n) { } };
global.Extras = { curseHint: function (k) { return 'HINT: ' + k; } };
global.Crew = { S: { voyage: { hull: 300 } } };
var g = {
  state: 'play', time: 0, shake: 0, hullWear: 0,
  sloop: { x: 200, y: 150, chests: [] }, player: { x: 100, y: 100 },
  carry: null, toast: function (t, c) { toasts.push(t); }
};
global.Game = { g: g, toast: function (t, c) { toasts.push(t); } };
require('/workspace/chats/08c1090f1aeee01be140bd8f/js/curse.js');

function run(seconds, chest) {
  g.sloop.chests = chest ? [chest] : [];
  var dt = 1 / 60, steps = Math.round(seconds / dt);
  for (var i = 0; i < steps; i++) { g.time += dt; Curse.tick(dt); }
  return Curse.state();
}

var out = {};
/* sorrow: flood over 90s, expect a hull hit and a reset bilge */
global.Crew.S.voyage.hull = 300;
var sorrow = { tier: 2, curse: 'sorrow' };
var s1 = run(90, sorrow);
var hullAfterSorrow = Crew.S.voyage.hull;
var bilgeBefore = s1.bilge;
var bailed = Curse.bail();
var bilgeAfter = Curse.state().bilge;
out.sorrow = { hullAfter: hullAfterSorrow, bilgeBefore: +bilgeBefore.toFixed(2), bailed: bailed, bilgeAfter: +bilgeAfter.toFixed(2) };

/* rage: heat rises, burst fires a hull hit, splash cools */
global.Crew.S.voyage.hull = 300;
var rage = { tier: 2, curse: 'rage' };
var r1 = run(75, rage);
var hullAfterRage = Crew.S.voyage.hull;
var heatBefore = Curse.state().heat;
var splashed = Curse.bail();
var heatAfter = Curse.state().heat;
out.rage = { hullAfter: hullAfterRage, heatBefore: +heatBefore.toFixed(2), splashed: splashed, heatAfter: +heatAfter.toFixed(2) };

/* grogs: sway is live and bounded */
var grogs = { tier: 2, curse: 'grogs' };
g.sloop.chests = [grogs];
var samples = [];
for (var i = 0; i < 240; i++) { g.time += 1 / 60; Curse.tick(1 / 60); samples.push(Curse.sway()); }
out.grogs = { min: +Math.min.apply(null, samples).toFixed(3), max: +Math.max.apply(null, samples).toFixed(3) };

/* carrying on the pier counts too */
g.sloop.chests = [];
g.carry = { tier: 2, curse: 'sorrow', bilge: 0 };
Curse.tick(1 / 60);
out.pier = Curse.state() && Curse.state().kind;

/* no chest: no state, sway zero */
g.carry = null;
out.empty = Curse.state();
out.swayNoChest = Curse.sway();
out.toasts = toasts.slice(0, 6);
console.log(JSON.stringify(out, null, 1));
