/* Keg Lords — the Golden Sands opening, played on the island diorama.
 *
 * Act 1  wake beside the driftwood and tap Mister McFly's bottle.
 * Act 2  the parchment closes and the camera pans to Larinna at the SW pier.
 * Act 3  buy the 2,000 G starter sloop and cast off toward K-11.
 *
 * The painting, camera, pins and panels live in js/island-diorama.js. This file
 * is the small bridge from the title screen into that scripted diorama.
 */
(function () {
  'use strict';

  function G() { return window.Game && Game.g; }
  function D() { return window.IslandDiorama; }

  function begin() {
    if (window.Arc && Arc.resetOpening) Arc.resetOpening();
    if (window.Game && Game.newGame) Game.newGame();
    var g = G(); if (!g) return;
    if (window.IslandDiorama && IslandDiorama.beginIntro && IslandDiorama.beginIntro()) return;
    /* a missing chart must never leave the player stuck in a cutscene */
    g.state = 'play'; g.mode = 'sail';
    if (window.Game && Game.save) Game.save();
  }
  function active() {
    return !!(window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState());
  }
  function phase() {
    var s = window.IslandDiorama && IslandDiorama.introState ? IslandDiorama.introState() : null;
    return s ? s.act : 'done';
  }
  function skip() { if (active() && window.IslandDiorama.skipIntro) IslandDiorama.skipIntro(); }
  function finish() { skip(); }

  window.Intro = {
    begin: begin,
    update: function () { },
    draw: function () { return []; },
    drawScreen: function () { },
    tap: function () { if (active() && window.IslandDiorama) IslandDiorama.pressA(); },
    pressA: function () { if (active() && window.IslandDiorama) IslandDiorama.pressA(); },
    skip: skip,
    finish: finish,
    quiet: function () { return false; },
    state: function () { return { phase: phase(), act: phase() }; },
    bust: function () { return window.Portraits && Portraits.BUST ? Portraits.BUST.captain : null; }
  };
})();
