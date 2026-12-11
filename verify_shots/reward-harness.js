/* offline harness: loads js/rewards.js with stubs to check reward wiring without a browser */
global.window = global;
global.addEventListener = function () { };
global.localStorage = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
var store = { cmd: {}, cmdOwned: {}, wear: null, wearOwned: {}, wearPrev: {} };
global.Extras = { S() { return store; }, save() { } };
global.Art = { LIVERIES: [{ name: 'CLASSIC OAK', sail: '#fdf6e3' }], sloop: { livery: 0 } };
var eq = [];
global.Cosmetics = {
  bakePirate: function () { },
  COAT: {}, HAT: {}, ITEMS: [],
  _c: null,
  cos() { if (!this._c) this._c = { owned: { co_crimson: 1, ha_tricorn: 1 }, ship: { livery: 0 }, pirate: { coat: 'crimson', hat: 'tricorn' } }; return this._c; },
  find(id) { for (var i = 0; i < this.ITEMS.length; i++) if (this.ITEMS[i].id === id) return this.ITEMS[i]; return null; },
  equip(id) {
    var it = this.find(id); if (!it) return false;
    var c = this.cos(); c.owned[id] = 1; eq.push(id);
    if (it.slot === 'hull') { c.ship.livery = parseInt(it.val, 10) || 0; Art.sloop.livery = c.ship.livery; }
    else c.pirate[it.slot] = it.val;
    return true;
  }
};
global.Game = { toast: function () { } };
require('/workspace/chats/08c1090f1aeee01be140bd8f/js/rewards.js');

var out = {};
out.liveries = Art.LIVERIES.length;
out.hats = Object.keys(Cosmetics.HAT);
out.coats = Object.keys(Cosmetics.COAT);
out.fuseItem = !!Cosmetics.find('co_fuse');
out.hullItems = Cosmetics.ITEMS.filter(function (i) { return i.slot === 'hull'; }).map(function (i) { return i.id + ':' + i.val; });
out.before = Cosmetics.cos().pirate.coat + '/' + Cosmetics.cos().pirate.hat;
Rewards.wear('powder');
out.worePowder = Cosmetics.cos().pirate.coat + '/' + Cosmetics.cos().pirate.hat;
Rewards.wear('deep');
out.woreDeepLivery = Cosmetics.cos().ship.livery + ' ' + Art.LIVERIES[Cosmetics.cos().ship.livery].name;
out.baked = Art.sloop.livery;
Rewards.wear('deep');
out.afterPutAwayLivery = Cosmetics.cos().ship.livery + ' ' + Art.sloop.livery;
Rewards.wear('powder');
out.putAwayCoat = Cosmetics.cos().pirate.coat;
out.wornNow = Rewards.worn() && Rewards.worn().__id;
console.log(JSON.stringify(out, null, 1));
