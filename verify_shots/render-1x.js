/* 1x check: captains and a ship at true game scale on sea water, with auras, to judge legibility. */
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
  createElement(tag) { return tag === 'canvas' ? createCanvas(1, 1) : { style: {}, appendChild() { }, setAttribute() { } }; },
  addEventListener() { }, getElementById() { return null; }, querySelectorAll() { return []; }
};
global.localStorage = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
require(ROOT + '/js/art.js');
global.Crew = { S: { personal: 1000, me: { cosmetics: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' }, ship: { livery: 0 } }, cos: null }, save() { }, spendPersonal() { return true; }, personal() { return 1000; }, hoard() { return 0; } };
require(ROOT + '/js/cosmetics.js');
global.Game = { toast() { }, save() { }, g: { upgrades: {} } };
require(ROOT + '/js/rewards.js');

const C = global.Cosmetics;
const sheet = createCanvas(480, 320);
const x = sheet.getContext('2d');
x.imageSmoothingEnabled = false;
/* sea water like the chart: base + speckles */
x.fillStyle = '#1d6a86'; x.fillRect(0, 0, 480, 320);
for (let i = 0; i < 900; i++) {
  const px = (i * 97) % 480, py = (i * 53) % 320;
  x.fillStyle = i % 3 ? '#2a7a96' : '#17566e';
  x.fillRect(px, py, 2, 1);
}

const looks = [
  ['fuse', 'singed', 'fire'],
  ['goldleaf', 'gilt', 'gold'],
  ['ink', 'bone', 'ink'],
  ['frost', 'marlin', 'frost'],
  ['barnacle', 'tricorn', 'barnacle'],
  ['storm', 'tricorn', 'storm']
];
looks.forEach((L, i) => {
  const px = 34 + i * 74, py = 150;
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
    global.Rewards.boost(x, px + 8, py, 1.7 + i * 0.6, L[2]);
    x.drawImage(img, px, py - 40);
  }
  x.fillStyle = '#e3d5b8'; x.font = '8px monospace';
  x.fillText(L[2].toUpperCase(), px - 4, py + 14);
});

/* real map-size sloop with the ink livery and its sail overlay */
const it = C.find('hull_ink');
Art.bakeSloop(parseInt(it.val, 10), { emblem: 'skull', figurehead: 'skull', lantern: 'ghost', klass: 'sloop' });
const src = Art.sloop.sets[0][2];
x.drawImage(src, 40, 40, src.width, src.height);
global.Rewards.sails(x, 114, 100, 2.4, 'ink');
x.fillStyle = '#e3d5b8'; x.font = '9px monospace';
x.fillText('KRAKEN INK AT MAP SIZE', 40, 30);

const it2 = C.find('hull_ember');
Art.bakeSloop(parseInt(it2.val, 10), { emblem: 'skull', figurehead: 'skull', lantern: 'ember', klass: 'sloop' });
const src2 = Art.sloop.sets[0][2];
x.drawImage(src2, 250, 40, src2.width, src2.height);
global.Rewards.sails(x, 324, 100, 2.4, 'ember');
x.fillText('SPIRE BANNER AT MAP SIZE', 250, 30);

/* the same four liveries at chart scale (0.4), which is how the map draws the sloop */
['ink', 'storm', 'glacier', 'ember'].forEach((id, i) => {
  const item = C.find('hull_' + id);
  Art.bakeSloop(parseInt(item.val, 10), { emblem: 'skull', figurehead: 'skull', lantern: 'warm', klass: 'sloop' });
  const s2 = Art.sloop.sets[0][2];
  x.drawImage(s2, 26 + i * 114, 232, s2.width * 0.4, s2.height * 0.4);
  x.fillStyle = '#e3d5b8'; x.font = '8px monospace';
  x.fillText(id.toUpperCase(), 30 + i * 114, 300);
});

fs.writeFileSync(ROOT + '/verify_shots/131-rewards-1x.png', sheet.toBuffer('image/png'));
console.log('ok 1x');
