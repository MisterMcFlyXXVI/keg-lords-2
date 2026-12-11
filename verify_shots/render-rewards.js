/* Headless render of the game's own art code (art.js, cosmetics.js, rewards.js)
   into a @napi-rs/canvas, so coats, hats and auras can be judged at 480x320. */
const { createCanvas } = require('/tmp/hb/node_modules/@napi-rs/canvas');
const fs = require('fs');
const ROOT = '/workspace/chats/08c1090f1aeee01be140bd8f';

global.window = global;
global.devicePixelRatio = 1;
global.addEventListener = function () { };
global.requestAnimationFrame = function () { return 0; };
global.Image = function () { return { width: 0, height: 0 }; };
const store = { cmd: {}, cmdOwned: {}, wear: null, wearOwned: {}, wearPrev: {}, cd: {} };
global.Extras = { S() { return store; }, save() { }, util: { G() { return null; } } };
global.document = {
  createElement(tag) {
    if (tag !== 'canvas') return { style: {}, appendChild() { }, setAttribute() { } };
    return createCanvas(1, 1);
  },
  addEventListener() { }, getElementById() { return null; }, querySelectorAll() { return []; }
};
global.localStorage = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };

require(ROOT + '/js/art.js');

global.Crew = {
  S: { personal: 1000, me: { cosmetics: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' }, ship: { livery: 0 } }, cos: null },
  save() { }, spendPersonal() { return true; }, personal() { return 1000; }, hoard() { return 0; }
};
require(ROOT + '/js/cosmetics.js');
global.Game = { toast() { }, save() { }, g: { upgrades: {} } };
require(ROOT + '/js/rewards.js');

const C = global.Cosmetics;
const sheet = createCanvas(480, 320);
const x = sheet.getContext('2d');
x.imageSmoothingEnabled = false;
x.fillStyle = '#16323f'; x.fillRect(0, 0, 480, 320);

const looks = [
  ['fuse', 'singed', 'FUSE + SINGED', 'fire'],
  ['goldleaf', 'gilt', 'GOLD-LEAF + GILT', 'gold'],
  ['ink', 'bone', 'INK + BONE MASK', 'ink'],
  ['frost', 'marlin', 'FROST + MARLIN', 'frost'],
  ['barnacle', 'tricorn', 'BARNACLE + BARNACLE COAT', 'barnacle'],
  ['storm', 'tricorn', 'STORM-GLASS', 'storm']
];
looks.forEach((L, i) => {
  const px = 34 + (i % 3) * 152, py = 76 + Math.floor(i / 3) * 116;
  C.cos().owned['co_' + L[0]] = 1;
  C.cos().owned['ha_' + L[1]] = 1;
  C.cos().pirate.coat = L[0];
  C.cos().pirate.hat = L[1];
  const key = C.keyFor();
  Art.bakePirateVariant(key, C.framePal(), (C.PATCH.black || {}).patch);
  const art = Art.pirateFor ? Art.pirateFor(key) : Art.pirate;
  const fr = art.down || art.idle;
  const img = (fr && fr[0]) || null;
  if (img) {
    x.fillStyle = '#0b1420'; x.fillRect(px - 8, py - 44, 52, 48);
    x.drawImage(img, px, py - 40, img.width * 2, img.height * 2);
  }
  global.Rewards.boost(x, px + 38, py - 4, 1.6 + i, L[3]);
  x.fillStyle = '#e3d5b8'; x.font = '9px monospace';
  x.fillText(L[2], px - 8, py + 12);
});

const livs = ['ink', 'storm', 'glacier', 'ember'];
livs.forEach((id, i) => {
  const it = C.find('hull_' + id);
  if (!it) return;
  Art.bakeSloop(parseInt(it.val, 10), { emblem: 'skull', figurehead: 'skull', lantern: 'ghost', klass: 'sloop' });
  const src = Art.sloop.sets[0][2];
  x.drawImage(src, 20 + i * 116, 258, src.width / 2, src.height / 2);
  x.fillStyle = '#e3d5b8'; x.font = '9px monospace';
  x.fillText(id.toUpperCase(), 26 + i * 116, 314);
});

fs.writeFileSync(ROOT + '/verify_shots/130-rewards-view.png', sheet.toBuffer('image/png'));
console.log('ok liveries=' + Art.LIVERIES.length);
