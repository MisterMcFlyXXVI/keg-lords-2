/* Keg Lords — offline service worker (cache first for the game shell; Supabase traffic is never cached) */
var CACHE = 'keg-lords-v189';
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
  'js/px.js',
  'js/rigging.js',
  'js/ship-raster.js',
  'assets/ui-pins.png',
  'assets/intro/scene-1-crags.PNG',
  'assets/intro/scene-2-storm-galleon.PNG',
  'assets/intro/scene-3-sinking.PNG',
  'assets/intro/scene-4-ferry-door.PNG',
  'assets/intro/scene-5-golden-sands.PNG',
  'js/ui-pins.js',
  'assets/sprites/sliced/lean-deckhand-strip.png',
  'assets/sprites/sliced/lean-deckhand-bust.png',
  'assets/sprites/sliced/burly-cooper-strip.png',
  'assets/sprites/sliced/burly-cooper-bust.png',
  'assets/sprites/sliced/weathered-seadog-strip.png',
  'assets/sprites/sliced/weathered-seadog-bust.png',
  'assets/sprites/sliced/tall-lookout-strip.png',
  'assets/sprites/sliced/tall-lookout-bust.png',
  'assets/sprites/sliced/stout-rigger-strip.png',
  'assets/sprites/sliced/stout-rigger-bust.png',
  'assets/sprites/sliced/scrappy-castaway-strip.png',
  'assets/sprites/sliced/scrappy-castaway-bust.png',
  'assets/sprites/sliced/bilge-rat-rust-strip.png',
  'assets/sprites/sliced/bilge-rat-rust-bust.png',
  'assets/sprites/sliced/bilge-rat-moss-strip.png',
  'assets/sprites/sliced/bilge-rat-moss-bust.png',
  'assets/sprites/sliced/admiral-navy-strip.png',
  'assets/sprites/sliced/admiral-navy-bust.png',
  'assets/sprites/sliced/admiral-ivory-strip.png',
  'assets/sprites/sliced/admiral-ivory-bust.png',
  'assets/sprites/sliced/seadog-crimson-strip.png',
  'assets/sprites/sliced/seadog-crimson-bust.png',
  'assets/sprites/sliced/seadog-midnight-strip.png',
  'assets/sprites/sliced/seadog-midnight-bust.png',
  'assets/ships/cannon-angels-share.png',
  'assets/ships/cannon-ashen-dragon.png',
  'assets/ships/cannon-kraken.png',
  'assets/ships/cannon-sailor.png',
  'assets/ships/cannon-sovereign.png',
  'assets/ships/cannon-vault-13-pioneer.png',
  'assets/ships/capstan-angels-share.png',
  'assets/ships/capstan-ashen-dragon.png',
  'assets/ships/capstan-kraken.png',
  'assets/ships/capstan-sailor.png',
  'assets/ships/capstan-sovereign.png',
  'assets/ships/capstan-vault-13-pioneer.png',
  'assets/ships/figurehead-angels-share.png',
  'assets/ships/figurehead-ashen-dragon.png',
  'assets/ships/figurehead-kraken.png',
  'assets/ships/figurehead-sailor.png',
  'assets/ships/figurehead-sovereign.png',
  'assets/ships/figurehead-vault-13-pioneer.png',
  'assets/ships/hull-brigantine.png',
  'assets/ships/hull-galleon.png',
  'assets/ships/hull-ghost.png',
  'assets/ships/hull-skeleton-galleon.png',
  'assets/ships/hull-skeleton-sloop.png',
  'assets/ships/hull-sloop.png',
  'assets/ships/sail-angels-share-billow-0.png',
  'assets/ships/sail-angels-share-billow-1.png',
  'assets/ships/sail-angels-share-billow-2.png',
  'assets/ships/sail-angels-share-furled.png',
  'assets/ships/sail-ashen-dragon-billow-0.png',
  'assets/ships/sail-ashen-dragon-billow-1.png',
  'assets/ships/sail-ashen-dragon-billow-2.png',
  'assets/ships/sail-ashen-dragon-furled.png',
  'assets/ships/sail-kraken-billow-0.png',
  'assets/ships/sail-kraken-billow-1.png',
  'assets/ships/sail-kraken-billow-2.png',
  'assets/ships/sail-kraken-furled.png',
  'assets/ships/sail-sailor-billow-0.png',
  'assets/ships/sail-sailor-billow-1.png',
  'assets/ships/sail-sailor-billow-2.png',
  'assets/ships/sail-sailor-furled.png',
  'assets/ships/sail-sovereign-billow-0.png',
  'assets/ships/sail-sovereign-billow-1.png',
  'assets/ships/sail-sovereign-billow-2.png',
  'assets/ships/sail-sovereign-furled.png',
  'assets/ships/sail-vault-13-pioneer-billow-0.png',
  'assets/ships/sail-vault-13-pioneer-billow-1.png',
  'assets/ships/sail-vault-13-pioneer-billow-2.png',
  'assets/ships/sail-vault-13-pioneer-furled.png',
  'assets/ships/wheel-angels-share.png',
  'assets/ships/wheel-ashen-dragon.png',
  'assets/ships/wheel-kraken.png',
  'assets/ships/wheel-sailor.png',
  'assets/ships/wheel-sovereign.png',
  'assets/ships/wheel-vault-13-pioneer.png',
  'assets/portraits/sliced/flameheart.png',
  'assets/portraits/sliced/humphrey.png',
  'assets/portraits/sliced/larinna.png',
  'assets/portraits/sliced/merrick.png',
  'assets/portraits/sliced/olivia.png',
  'assets/portraits/sliced/ramsey.png',
  'assets/portraits/sliced/vance.png',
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
/* v169: Sea Chart paints every island from its own maps/<slug>/ground.png. The fetch handler caches
   each painting on first view, so the chart stays offline-ready without a 100 MB install burst. */
/* v167: 18 themed ship cosmetic sets (11 rasters each: 3 class hulls, wheel, capstan, cannon, figurehead, furled + 3 billow sails = 198 PNGs) */
(function () {
  var sets = [
    'castaway-bilge-rat', 'grand-admiral', 'trade-syndicate', 'anglers-guild', 'ruffian-sea-dog', 'crimson-sea-dog',
    'treasure-guild', 'skull-order', 'ocean-crawler', 'parrot', 'wailing-barnacle', 'forsaken-ashes',
    'bone-crusher', 'reapers-bones', 'dark-adventurer', 'gilded-phoenix', 'pirate-legend', 'sunken-sorrow'
  ];
  var gear = ['wheel', 'capstan', 'cannon', 'figurehead'];
  var hulls = ['sloop', 'brigantine', 'galleon'];
  sets.forEach(function (s) {
    gear.forEach(function (g) { ASSETS.push('assets/ships/' + g + '-' + s + '.png'); });
    hulls.forEach(function (h) { ASSETS.push('assets/ships/hull-' + s + '-' + h + '.png'); });
    ASSETS.push('assets/ships/sail-' + s + '-furled.png');
    for (var f = 0; f < 3; f++) ASSETS.push('assets/ships/sail-' + s + '-billow-' + f + '.png');
  });
})();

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
