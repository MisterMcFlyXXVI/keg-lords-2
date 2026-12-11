/* Integration render: real art.js + costume.js + sailmotif.js + rewards.js.
   Draws the seven commanded sets at 2x and the five sail motifs at chart scale. */
const { createCanvas } = require('/tmp/hb/node_modules/@napi-rs/canvas');
const fs = require('fs');
const ROOT = '/workspace/chats/08c1090f1aeee01be140bd8f';
global.window = global;
global.addEventListener = function () { };
global.requestAnimationFrame = function () { return 0; };
global.Image = function () { return { width: 0, height: 0 }; };
const store = { cmd: {}, cmdOwned: {}, wear: null, wearOwned: {}, wearPrev: {}, cd: {} };
global.Extras = { S() { return store; }, save() { }, util: { G() { return null; } } };
global.document = {
  createElement(tag) { return tag === 'canvas' ? createCanvas(1, 1) : { style: {}, appendChild() { }, setAttribute() { } }; },
  addEventListener() { }, getElementById() { return null; }, querySelectorAll() { return []; }
};
global.localStorage = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
require(ROOT + '/js/art.js');
global.Crew = { S: { personal: 1000, me: { cosmetics: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' }, ship: { livery: 0 } }, cos: null }, save() { }, spendPersonal() { return true; } };
require(ROOT + '/js/cosmetics.js');
global.Game = { toast() { }, save() { }, g: { state: 'play', upgrades: {} } };
require(ROOT + '/js/costume.js');
require(ROOT + '/js/sailmotif.js');
require(ROOT + '/js/rewards.js');

const C = global.Cosmetics;
const sheet = createCanvas(480, 320);
const x = sheet.getContext('2d');
x.imageSmoothingEnabled = false;
x.fillStyle = '#16323f'; x.fillRect(0, 0, 480, 320);

const sets = [
  ['bone', 'crest', 'BONE CRUSHER'],
  ['fuse', 'singed', 'ASHEN DRAGON'],
  ['ink', 'bone', 'KRAKEN'],
  ['frost', 'marlin', 'SPECTRAL'],
  ['goldleaf', 'gilt', 'SOVEREIGN'],
  ['storm', 'tricorn', 'VAULT-13'],
  ['barnacle', 'tricorn', 'ANGEL\'S SHARE']
];
sets.forEach(function (s, i) {
  var px = 26 + (i % 4) * 118, py = 76 + Math.floor(i / 4) * 96;
  C.cos().owned['co_' + s[0]] = 1; C.cos().owned['ha_' + s[1]] = 1;
  C.cos().pirate.coat = s[0]; C.cos().pirate.hat = s[1];
  var key = C.keyFor();
  Art.bakePirateVariant(key, C.framePal(), (C.PATCH.black || {}).patch);
  var art = Art.pirateFor(key);
  var fr = art.down || art.idle;
  var img = fr && fr[0];
  if (img) {
    x.fillStyle = '#0b1420'; x.fillRect(px - 4, py - 44, 48, 46);
    x.drawImage(img, px + 6, py - 40, img.width * 2, img.height * 2);
  }
  x.fillStyle = '#e3d5b8'; x.font = '9px monospace';
  x.fillText(s[2], px - 2, py + 12);
});

var motifs = [['kraken', 0], ['bone', 2], ['ember', 4], ['spectral', 3], ['gilded', 8]];
motifs.forEach(function (m, i) {
  Art.bakeSloop(m[1], { motif: m[0], emblem: 'none', figurehead: 'skull', lantern: 'warm', klass: 'sloop', cannon: 'iron', capstan: 'oak', wheel: 'oak' });
  var s = Art.sloop.sets[0][2];
  x.drawImage(s, 14 + i * 92, 250, s.width * 0.42, s.height * 0.42);
  x.fillStyle = '#e3d5b8'; x.font = '9px monospace';
  x.fillText(m[0].toUpperCase(), 20 + i * 92, 316);
});

fs.writeFileSync(ROOT + '/verify_shots/150-sets-integration.png', sheet.toBuffer('image/png'));
console.log('ok sets + motifs');
