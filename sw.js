/* Keg Lords — offline service worker (cache first for the game shell; Supabase traffic is never cached) */
var CACHE = 'keg-lords-v158';
var ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'js/supabase-config.js',
  'js/cloud.js',
  'js/audio.js',
  'js/art.js',
  'js/viewport.js',
  'js/px.js',
  'js/rigging.js',
  'assets/ui-pins.png',
  'js/ui-pins.js',
  'js/minigame-shell.js',
  'assets/minigames.png',
  'js/island-diorama.js',
  'maps/k11-sea-dog-tavern/ground.png',
  'maps/k11-sea-dog-tavern/island.json',
  'maps/f7-sanctuary-outpost/ground.png',
  'maps/f7-sanctuary-outpost/island.json',
  'maps/d10-golden-sands-outpost/ground.png',
  'maps/d10-golden-sands-outpost/island.json',
  'maps/j18-plunder-outpost/ground.png',
  'maps/j18-plunder-outpost/island.json',
  'maps/q17-ancient-spire-outpost/ground.png',
  'maps/q17-ancient-spire-outpost/island.json',
  'maps/r8-galleons-grave-outpost/ground.png',
  'maps/r8-galleons-grave-outpost/island.json',
  'maps/m8-dagger-tooth-outpost/ground.png',
  'maps/m8-dagger-tooth-outpost/island.json',
  'maps/v17-morrows-peak-outpost/ground.png',
  'maps/v17-morrows-peak-outpost/island.json',
  'worldMap.json',
  'js/raster-islands.js',
  'js/world.js',
  'js/ambient.js',
  'js/crew.js',
  'js/expedition.js',
  'js/cosmetics.js',
  'js/ui.js',
  'js/screens.js',
  'js/battle.js',
  'js/stages.js',
  'js/extras.js',
  'js/fishing.js',
  'js/pets.js',
  'js/legend.js',
  'js/seadog-arena.js',
  'js/portraits.js',
  'js/horizon.js',
  'js/rituals.js',
  'js/trails.js',
  'js/explore.js',
  'js/town.js', 'js/catalog.js', 'js/restoration.js', 'js/life.js', 'js/arc.js', 'js/pirate.js', 'js/intro.js', 'js/commend.js', 'js/rewards.js', 'js/costume.js', 'js/sailmotif.js', 'js/shipname.js', 'js/emissary.js', 'js/emissarytable.js', 'js/curse.js', 'js/ammo.js', 'js/hideout.js', 'js/story.js', 'js/frost.js',
  'js/bosses.js',
  'js/storefront.js', 'js/outpost.js', 'js/goldensands.js',
  'js/game.js',
  'js/account.js'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  /* only the app shell is ours: Supabase (auth, REST, RPC) goes straight to the network */
  if (new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    /* ignoreSearch: an invite link (?invite=GROG42) must still open the cached shell offline */
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('index.html');
      });
    })
  );
});
