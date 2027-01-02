/* Keg Lords — offline service worker (cache first for the game shell; Supabase traffic is never cached) */
var CACHE = 'keg-lords-v273';
/* v192: precache only the code shell (index.html, manifest, icons, every script the shell runs,
   ~3 MB) so a new version installs and takes over in seconds on a phone. Every image, sprite,
   chart and cutscene painting is cached by the fetch handler on first view. */
var ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'js/supabase-config.js',
  'js/cloud.js',
  'js/audio.js',
  'js/art.js',
  'js/viewport.js',
  'js/storefront.js',
  'js/outpost.js',
  'js/goldensands.js',
  'js/px.js',
  'js/rigging.js',
  'js/ship-raster.js',
  'js/ui-pins.js',
  'js/arena-floors.js',
  'js/boss-arena.js',
  'js/minigame-shell.js',
  'js/island-diorama.js',
  'js/raster-islands.js',
  'js/world.js',
  'js/ambient.js',
  'js/live.js',
  'js/helm.js',
  'js/coop.js',
  'js/crew.js',
  'js/expedition.js',
  'js/cosmetics.js',
  'js/ui.js',
  'js/screens.js',
  'js/bosses.js',
  'js/battle.js',
  'js/stages.js',
  'js/harpoon.js',
  'js/extras.js',
  'js/fishing.js',
  'js/pets.js',
  'js/legend.js',
  'js/portraits.js',
  'js/horizon.js',
  'js/fortraid.js',
  'js/gunvariants.js',
  'js/swordvariants.js',
  'js/dungeon.js',
  'js/rituals.js',
  'js/trails.js',
  'js/explore.js',
  'js/town.js',
  'js/catalog.js',
  'js/restoration.js',
  'js/life.js',
  'js/arc.js',
  'js/pirate.js',
  'js/intro.js',
  'js/commend.js',
  'js/rewards.js',
  'js/costume.js',
  'js/sailmotif.js',
  'js/shipname.js',
  'js/emissary.js',
  'js/emissarytable.js',
  'js/curse.js',
  'js/ammo.js',
  'js/hideout.js',
  'js/story.js',
  'js/frost.js',
  'js/game.js',
  'js/account.js'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    /* drop older caches first so a tight phone storage quota never blocks the new install */
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return caches.open(CACHE); }).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('message', function (ev) {
  if (ev.data && ev.data.type === 'SKIP_WAITING') self.skipWaiting();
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
  var url = new URL(req.url);
  /* only the app shell is ours: Supabase (auth, REST, RPC) goes straight to the network */
  if (url.origin !== self.location.origin) return;
  /* never serve or cache the worker script itself: update checks must always see the live sw.js */
  if (/\/sw\.js$/.test(url.pathname)) return;
  ev.respondWith(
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
