/* Keg Lords — ambient world layer.
   Raster islands own their coast pixels, so the old tile-grid surf foam and the
   seeded land critters are gone. What remains is the shared clock and the prop
   sway hook kept for compatibility. */
(function () {
  'use strict';
  var AM = { t: 0 };
  AM.sway = function (p, G) {
    if (!p) return 0;
    var flag = p.art === 'sanc_flag' || p.type === 'pennant' || p.type === 'sign';
    if (p.type !== 'palm' && !flag) return 0;
    var w = (G && G.wind) || 0, bias = Math.cos(w) > 0.15 ? 1 : Math.cos(w) < -0.15 ? -1 : 0;
    var s = Math.sin(AM.t * 1.5 + p.x * 0.021 + p.y * 0.013);
    if (s > 0.62) return 1;
    if (s < -0.62) return -1;
    return bias && s > 0.1 ? bias : 0;
  };
  AM.frame = function (dt) { AM.t += Math.min(0.1, dt || 0.016); };
  AM.ground = function () {};
  AM.actors = function () {};
  AM.prop = function () {};
  window.Ambient = AM;
})();
