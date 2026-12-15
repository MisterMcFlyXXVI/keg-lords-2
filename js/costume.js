/* Costume — Modular Layered Sprite System for the Keg Lords captain.
   Island-matched GBA pixel rules:
     - warm umber ink outlines #1a120e (never pure black)
     - top-left warm sunlight highlights, cool slate/teal shadows, 4-tone dithered ramps
     - grounded dark-umber contact shadow #140e0a at 45% alpha, 1px warm bounce-light sole edge
   Six starter bases (32x40, 4-frame walk/idle strips, headBob = [0,-1,0,+1]) wear plain starter rags.
   Three outfit styles x two colorways each bake independent boots / coat / hat layers onto cached
   32x40 4-frame strips; hats carry a hideHair flag. The legacy reward-set overlays stay in draw().
   Public API: Costume.bases, Costume.styles, Costume.outfits, Costume.resolveLook, Costume.drawPirate,
   Costume.drawLook, Costume.composeFrame, Costume.composeStrip, Costume.baseStrip, Costume.layerStrip,
   Costume.draw (legacy overlay sets), Costume.sets. */
(function () {
  'use strict';
  var INK = '#1a120e';
  var SHADOW = 'rgba(20,14,10,0.45)';            /* #140e0a at 45% alpha */
  var BOUNCE = '#c9955f';                        /* warm bounce light on the soles */
  var WARM = '#ffd79a', WARM2 = '#fff0c8', COOL = '#13242c', UMBER = '#20140f';
  var CW = 32, CH = 40, NF = 4;
  var HEAD_BOB = [0, -1, 0, 1];

  /* ------------------------------------------------------------ colour helpers */
  function rgb(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) h = '1a120e';
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function hex(r, g, b) {
    return '#' + ((1 << 24) + (Math.max(0, Math.min(255, Math.round(r))) << 16) +
      (Math.max(0, Math.min(255, Math.round(g))) << 8) + Math.max(0, Math.min(255, Math.round(b)))).toString(16).slice(1);
  }
  function mix(a, b, t) {
    var A = rgb(a), B = rgb(b);
    return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  /* 4-tone island ramp: d cool slate/teal shadow, b base, m warm sun, h warm highlight */
  function ramp(c) {
    return {
      d: mix(mix(c, COOL, 0.52), UMBER, 0.14),
      b: c,
      m: mix(c, WARM, 0.30),
      h: mix(c, WARM2, 0.58)
    };
  }
  function px(c, col, x, y, w, h) {
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(x | 0, y | 0, w === undefined ? 1 : (w | 0), h === undefined ? 1 : (h | 0));
  }
  /* ordered checker dither between two tones */
  function dith(c, colA, colB, x, y, w, h, ph) {
    ph = ph || 0;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      c.fillStyle = (((i + j + ph) & 1) ? colB : colA);
      c.fillRect((x + i) | 0, (y + j) | 0, 1, 1);
    }
  }
  /* sunlit cloth panel: warm top-left light, cool right/bottom shadow, dithered seams */
  function cloth(c, r, x, y, w, h, ph) {
    if (w <= 0 || h <= 0) return;
    px(c, r.b, x, y, w, h);
    px(c, r.m, x, y, Math.max(1, w - 1), 1);
    if (w >= 2) px(c, r.h, x, y, 1, 1);
    if (h >= 2) px(c, r.d, x + w - 1, y + 1, 1, h - 1);
    if (w >= 4 && h >= 3) dith(c, r.b, r.m, x + 1, y + 1, Math.max(1, Math.floor(w * 0.36)), Math.min(2, h - 2), ph || 0);
    if (w >= 4 && h >= 4) dith(c, r.b, r.d, x + w - 3, y + 2, 2, h - 3, ph || 0);
    if (h >= 2) px(c, r.d, x + 1, y + h - 1, Math.max(1, w - 2), 1);
  }
  function bounceOf(r) { return mix(r.b, WARM, 0.55); }

  /* ------------------------------------------------------------ anatomy */
  /* vertical grid: head y 3..13, torso y top..23, rope belt 24..25, breeches 26..32,
     shins 33..35, feet 36..37, contact shadow 37..39 */
  var FITS = {
    slim: { tx: 11, tw: 10, top: 15, aL: 7, aR: 22, aw: 3, legL: 12, legR: 17, lw: 3, headT: 3 },
    tall: { tx: 11, tw: 10, top: 14, aL: 7, aR: 22, aw: 3, legL: 12, legR: 17, lw: 3, headT: 2 },
    broad: { tx: 9, tw: 14, top: 14, aL: 5, aR: 23, aw: 4, legL: 10, legR: 17, lw: 5, headT: 3 },
    stout: { tx: 8, tw: 16, top: 15, aL: 4, aR: 24, aw: 4, legL: 9, legR: 17, lw: 6, headT: 3 }
  };
  var SFITS = {
    slim: { tx: 12, tw: 9, top: 15, legB: 12, legF: 16, lw: 3, armX: 18, aw: 4, headT: 3 },
    tall: { tx: 12, tw: 9, top: 14, legB: 12, legF: 16, lw: 3, armX: 18, aw: 4, headT: 2 },
    broad: { tx: 10, tw: 12, top: 14, legB: 10, legF: 15, lw: 5, armX: 18, aw: 5, headT: 3 },
    stout: { tx: 10, tw: 12, top: 15, legB: 10, legF: 15, lw: 5, armX: 18, aw: 5, headT: 3 }
  };

  var BASES = [
    { id: 'deckhand', name: 'Lean Deckhand', fit: 'slim', skin: '#d9a171', hair: '#3c2a1c', hairStyle: 'short', beard: 'none', feet: 'bare', rope: true },
    { id: 'cooper', name: 'Burly Cooper', fit: 'broad', skin: '#c48a5c', hair: '#4a2d1a', hairStyle: 'short', beard: 'full', feet: 'bare' },
    { id: 'seadog', name: 'Weathered Seadog', fit: 'broad', skin: '#c69470', hair: '#a8a399', hairStyle: 'balding', beard: 'grey', feet: 'bare', peg: true },
    { id: 'lookout', name: 'Tall Lookout', fit: 'tall', skin: '#93613f', hair: '#2d2119', hairStyle: 'pony', beard: 'none', feet: 'bare', hook: true },
    { id: 'rigger', name: 'Stout Rigger', fit: 'stout', skin: '#b17c54', hair: '#5b3a22', hairStyle: 'stubble', beard: 'stubble', feet: 'wrap' },
    { id: 'castaway', name: 'Scrappy Castaway', fit: 'slim', skin: '#d4a078', hair: '#3c2a1c', hairStyle: 'messy', beard: 'none', feet: 'wrap1', headband: '#a63428', scar: true }
  ];
  var BASE_BY_ID = {};
  BASES.forEach(function (b) { BASE_BY_ID[b.id] = b; });

  /* ------------------------------------------------------------ outfit styles & colorways */
  var STYLES = {
    bilge: {
      id: 'bilge', name: 'Castaway Bilge Rat', hat: { id: 'ragged-bandana-tricorn', name: 'Ragged Bandana Tricorn', hideHair: true },
      parts: ['boots', 'coat', 'hat'], cols: {
        driftwood: { id: 'driftwood', name: 'Driftwood & Rust', coat: ramp('#7a5a3c'), trim: ramp('#b4552a'), sash: ramp('#b4552a'), leather: ramp('#6d5136'), cloth: ramp('#b4552a'), boot: ramp('#6a4f35'), metal: ramp('#b58a3c'), hat: ramp('#6f5538'), shirt: ramp('#c8b68c') },
        saltmoss: { id: 'saltmoss', name: 'Salt-Moss & Tar', coat: ramp('#65703f'), trim: ramp('#34302a'), sash: ramp('#34302a'), leather: ramp('#554f38'), cloth: ramp('#7f8c4c'), boot: ramp('#57543f'), metal: ramp('#8e7948'), hat: ramp('#565c39'), shirt: ramp('#c8b68c') }
      }
    },
    admiral: {
      id: 'admiral', name: 'Grand Admiral', hat: { id: 'plumed-bicorne', name: 'Plumed Bicorne', hideHair: true },
      parts: ['boots', 'coat', 'hat'], cols: {
        navy: { id: 'navy', name: 'Royal Navy & Gold', coat: ramp('#223d70'), trim: ramp('#d4a84f'), gold: ramp('#d4a84f'), sash: ramp('#e8dcc0'), shirt: ramp('#e9ddc0'), boot: ramp('#2c211b'), hat: ramp('#1c3158'), plume: ramp('#f2e8cf'), brass: ramp('#e0b04a'), stud: ramp('#f1d27e') },
        ivory: { id: 'ivory', name: 'Ivory & Crimson', coat: ramp('#e0d2b2'), trim: ramp('#a4262c'), gold: ramp('#d4a84f'), sash: ramp('#a4262c'), shirt: ramp('#f5ecd6'), boot: ramp('#3a2a20'), hat: ramp('#e6d8ba'), plume: ramp('#b02a2e'), brass: ramp('#e0b04a'), stud: ramp('#f1d27e') }
      }
    },
    seadog: {
      id: 'seadog', name: 'Crimson Sea Dog', hat: { id: 'buckled-tricorn', name: 'Buckle Tricorn', hideHair: true },
      parts: ['boots', 'coat', 'hat'], cols: {
        blood: { id: 'blood', name: 'Blood & Brass', coat: ramp('#9c2226'), trim: ramp('#b58a3c'), gold: ramp('#c9a24a'), sash: ramp('#3a2420'), shirt: ramp('#c8b68c'), boot: ramp('#3a241a'), hat: ramp('#4a2c1c'), brass: ramp('#d2a84a'), stud: ramp('#f1d27e') },
        midnight: { id: 'midnight', name: 'Midnight & Pewter', coat: ramp('#1d2a44'), trim: ramp('#9aa7b2'), gold: ramp('#9aa7b2'), sash: ramp('#808b96'), shirt: ramp('#c8b68c'), boot: ramp('#1f222b'), hat: ramp('#1c2536'), brass: ramp('#aeb9c2'), stud: ramp('#dbe3e8') }
      }
    }
  };
  var STYLE_ORDER = ['bilge', 'admiral', 'seadog'];
  var COLOR_ORDER = { bilge: ['driftwood', 'saltmoss'], admiral: ['navy', 'ivory'], seadog: ['blood', 'midnight'] };
  var OUTFITS = [];
  STYLE_ORDER.forEach(function (s) {
    COLOR_ORDER[s].forEach(function (k) { OUTFITS.push(s + ':' + k); });
  });

  var LINEN = ramp('#c8b68c'), LINEN2 = ramp('#b3a078'), CANVAS = ramp('#8a7554'), CANVAS2 = ramp('#a08a66');
  var ROPE = ramp('#b08a52'), WOOD = ramp('#8a5f34'), WRAP = ramp('#b9a98a'), IRON = ramp('#9aa7b2');

  /* ------------------------------------------------------------ look resolution */
  function outfitMeta(id) {
    if (!id || typeof id !== 'string') return null;
    var p = id.split(':');
    var st = STYLES[p[0]]; if (!st) return null;
    var cw = st.cols[p[1]]; if (!cw) return null;
    return { id: p[0] + ':' + p[1], style: p[0], colorway: p[1], styleName: st.name, colorwayName: cw.name, hatId: st.hat.id, hatName: st.hat.name, hideHair: !!st.hat.hideHair };
  }
  function paletteFor(id) {
    var m = outfitMeta(id) || outfitMeta('seadog:blood');
    var st = STYLES[m.style], cw = st.cols[m.colorway];
    var out = { id: m.id, style: m.style, colorway: m.colorway, styleName: m.styleName, colorwayName: m.colorwayName, hatId: m.hatId, hatName: m.hatName, hideHair: m.hideHair };
    for (var k in cw) if (cw[k] && typeof cw[k] === 'object' && cw[k].b) out[k] = cw[k].b;
    return out;
  }
  /* resolve the modular outfit from an explicit id or from the equipped coat / hat cosmetic keys or palette hexes */
  function outfitFor(coat, hat) {
    var c = String(coat || ''), h = String(hat || '');
    if (/^(bilge|admiral|seadog):(driftwood|saltmoss|navy|ivory|blood|midnight)$/.test(c)) return c;
    var coatHex = {
      '#a4161a': 'crimson', '#6a040f': 'crimson', '#2a9d8f': 'emerald', '#1d6f8b': 'teal', '#4a4a4a': 'char',
      '#e3d5b8': 'ivory', '#1d3557': 'midnight', '#5a2a8c': 'royal', '#4fa8b8': 'spectral'
    };
    var hatHex = { '#1b263b': 'tricorn', '#a4161a': 'bandana', '#2b2118': 'crown', '#4fa8b8': 'spectral' };
    if (coatHex[c.toLowerCase()]) c = coatHex[c.toLowerCase()];
    if (hatHex[h.toLowerCase()]) h = hatHex[h.toLowerCase()];
    var style = null, col = null;
    if (h === 'bandana' || h === 'crown') { style = 'bilge'; col = (c === 'emerald' || c === 'teal') ? 'saltmoss' : 'driftwood'; }
    else if (h === 'plume') { style = 'admiral'; col = c === 'ivory' ? 'ivory' : 'navy'; }
    else if (h === 'spectral') { style = 'admiral'; col = 'navy'; }
    if (c === 'royal' || c === 'teal') { if (!style || style === 'admiral') { style = 'admiral'; col = 'navy'; } }
    else if (c === 'ivory') { if (!style || style === 'admiral') { style = 'admiral'; col = 'ivory'; } }
    else if (c === 'emerald') { if (!style) { style = 'bilge'; col = 'saltmoss'; } }
    else if (c === 'char') { if (!style) { style = 'bilge'; col = 'driftwood'; } }
    else if (c === 'midnight') { if (!style) { style = 'seadog'; col = 'midnight'; } }
    else if (c === 'crimson') { if (!style) { style = 'seadog'; col = 'blood'; } }
    else if (c === 'spectral') { if (!style) { style = 'admiral'; col = 'navy'; } }
    if (!style) { style = 'seadog'; col = 'blood'; }
    if (style === 'admiral' && col !== 'ivory') col = 'navy';
    if (style === 'seadog' && col !== 'midnight') col = 'blood';
    if (style === 'bilge' && col !== 'saltmoss') col = 'driftwood';
    return style + ':' + col;
  }
  var BUILD_BASE = ['deckhand', 'cooper', 'lookout', 'seadog'];
  function baseForLook(pal) {
    if (pal && pal.base && BASE_BY_ID[pal.base]) return pal.base;
    var look = null;
    try { if (window.Crew && Crew.S && Crew.S.me && Crew.S.me.look) look = Crew.S.me.look; } catch (e) { }
    if (!look) { try { if (window.Extras && Extras.S) look = Extras.S().look; } catch (e2) { } }
    if (!look) { try { look = JSON.parse(localStorage.getItem('keg_lords.look') || 'null'); } catch (e3) { } }
    if (look) {
      var b = look.build | 0;
      if (look.scar && b === 0) return 'castaway';
      if (look.scar) return 'castaway';
      if (b === 0) return 'deckhand';
      if (b === 1) return 'cooper';
      if (b === 2) return 'lookout';
      if (b === 3) return 'seadog';
    }
    return 'deckhand';
  }
  function resolveLook(pal, opts) {
    pal = pal || {}; opts = opts || {};
    var baseId = (opts.base || pal.base || baseForLook(pal));
    var base = BASE_BY_ID[baseId] || BASES[0];
    var outfitId = (opts.outfit !== undefined ? opts.outfit : pal.outfit);
    var none = false;
    if (outfitId === null || outfitId === 'none' || outfitId === false) { none = true; outfitId = null; }
    else if (!outfitId) {
      if (pal.costume === 'admiral') outfitId = 'admiral:navy';
      else outfitId = outfitFor(pal.coatKey || pal.coat, pal.hatKey || pal.hat);
    }
    var meta = none ? null : outfitMeta(outfitId);
    if (!meta && !none) {
      if (outfitId) meta = outfitMeta(outfitFor(outfitId));
      if (!meta) meta = outfitMeta('seadog:blood');
    }
    var patch = (opts.patch !== undefined ? opts.patch : (pal.patch || null));
    return {
      base: base, baseId: base.id, fit: base.fit,
      style: meta ? meta.style : null, colorway: meta ? meta.colorway : null, outfit: meta ? meta.id : null,
      styleName: meta ? meta.styleName : '', colorwayName: meta ? meta.colorwayName : '',
      hatId: meta ? meta.hatId : null, hatName: meta ? meta.hatName : '', hideHair: meta ? meta.hideHair : false,
      patch: patch, pal: pal
    };
  }
  function lookKey(look) {
    return [look.baseId, look.outfit, look.hideHair ? 'h' : 'v', look.patch || '-'].join('|');
  }
/* ------------------------------------------------------------ geometry helpers */
  function poseFor(dir, f) {
    if (dir === 'right') {
      return { fDx: [0, 2, 0, -1][f], bDx: [0, -1, 0, 1][f], fDy: [0, -1, 0, 0][f], bDy: [0, 0, 0, -1][f] };
    }
    return { lDx: [0, -1, 0, 1][f], rDx: [0, 1, 0, -1][f], lDy: [0, -1, 0, 0][f], rDy: [0, 0, 0, -1][f] };
  }
  /* 1px warm-umber ink outline pass around opaque pixels; never pure black */
  function outlineCell(cell) {
    var g = cell.getContext('2d'), im = g.getImageData(0, 0, CW, CH), d = im.data, out = [];
    function a(x, y) { return x < 0 || y < 0 || x >= CW || y >= CH ? 0 : d[(y * CW + x) * 4 + 3]; }
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push(x, y);
    }
    g.fillStyle = INK;
    for (var i = 0; i < out.length; i += 2) g.fillRect(out[i], out[i + 1], 1, 1);
  }
  /* grounded dark-umber contact shadow (#140e0a at 45%) under the boots */
  function contactShadow(c) {
    c.fillStyle = SHADOW;
    c.fillRect(9, 37, 14, 1);
    c.fillRect(7, 38, 18, 1);
    c.fillRect(10, 39, 12, 1);
  }

  /* ------------------------------------------------------------ starter base: legs, shirt, arms */
  function drawLegsFront(c, base, fit, dir, f, p) {
    var skin = ramp(base.skin);
    var legs = [
      { x: fit.legL, dx: p.lDx || 0, dy: p.lDy || 0, side: -1 },
      { x: fit.legR, dx: p.rDx || 0, dy: p.rDy || 0, side: 1 }
    ];
    for (var i = 0; i < 2; i++) {
      var L = legs[i], x = L.x + L.dx, w = fit.lw, dy = L.dy, side = L.side;
      var isPeg = base.peg && i === 1;
      var breechBottom = isPeg ? 30 + dy : 32 + dy;
      cloth(c, CANVAS, x, 26, w, breechBottom - 26 + 1, i);
      px(c, CANVAS.d, x + (side < 0 ? w - 1 : 0), 27, 1, Math.max(1, breechBottom - 28));
      /* knee patch on the canvas breeches */
      if (!isPeg || f % 2 === 0) {
        var qx = side < 0 ? x + 1 : x + Math.max(0, w - 3);
        px(c, CANVAS2.b, qx, 28, 2, 2);
        px(c, CANVAS2.h, qx, 28, 1, 1);
        px(c, CANVAS2.d, qx, 29, 2, 1);
      }
      /* ragged breech hem over the shin */
      for (var k = 0; k < w; k++) if (((k + i) & 1) === 0) px(c, CANVAS.d, x + k, breechBottom + 1, 1, 1);
      if (isPeg) {
        /* wooden peg leg: cool iron band and ferrule, warm bounce sole edge */
        var px0 = x + Math.max(0, Math.floor((w - 3) / 2));
        var ptop = 31 + dy, ph = 37 + dy - ptop + 1;
        px(c, WOOD.b, px0, ptop, 3, ph);
        px(c, WOOD.m, px0, ptop, 1, ph - 1);
        px(c, WOOD.h, px0, ptop, 1, 1);
        px(c, WOOD.d, px0 + 2, ptop, 1, ph);
        px(c, WOOD.d, px0 + 1, ptop + 2, 1, 1); px(c, WOOD.d, px0 + 1, ptop + 4, 1, 1);
        px(c, IRON.h, px0, ptop + 1, 1, 1); px(c, IRON.b, px0 + 1, ptop + 1, 1, 1); px(c, IRON.d, px0 + 2, ptop + 1, 1, 1);
        px(c, IRON.b, px0 - 1, 36 + dy, 5, 1);
        px(c, IRON.m, px0 - 1, 36 + dy, 2, 1);
        px(c, IRON.d, px0 + 2, 36 + dy, 1, 1);
        px(c, bounceOf(IRON), px0 - 1, 37 + dy, 5, 1);
        continue;
      }
      var shinTop = breechBottom + 1;
      for (var y = shinTop; y <= 35 + dy; y++) {
        px(c, skin.b, x, y, w, 1);
        px(c, skin.m, x, y, 1, 1);
        px(c, skin.d, x + w - 1, y, 1, 1);
      }
      dith(c, skin.b, skin.m, x + 1, shinTop, 1, Math.min(2, 36 - shinTop), 1);
      var wrapped = base.feet === 'wrap' || (base.feet === 'wrap1' && i === 0);
      if (wrapped) {
        cloth(c, WRAP, x, 34 + dy, w, 2, i);
        for (var wv = 0; wv < w; wv += 2) px(c, '#7d6a4a', x + wv + (i & 1), 34 + dy, 1, 1);
        px(c, '#7d6a4a', x + 1, 35 + dy, 1, 1);
      }
      var fx = side < 0 ? x - 1 : x, fw = w + 2;
      px(c, skin.b, fx, 36 + dy, fw, 1);
      px(c, skin.m, fx, 36 + dy, Math.max(1, fw - 2), 1);
      px(c, skin.d, fx + fw - 1, 36 + dy, 1, 1);
      if (wrapped) {
        px(c, WRAP.b, fx, 36 + dy, fw, 1);
        px(c, WRAP.m, fx, 36 + dy, Math.max(1, fw - 3), 1);
        px(c, WRAP.d, fx + fw - 1, 36 + dy, 1, 1);
        px(c, bounceOf(WRAP), fx, 37 + dy, fw, 1);
        px(c, WRAP.m, fx, 37 + dy, 1, 1);
      } else {
        px(c, bounceOf(skin), fx, 37 + dy, fw, 1);
        px(c, skin.d, fx + Math.floor(fw / 2), 37 + dy, 1, 1);
        if (fw >= 6) px(c, skin.d, fx + 2, 37 + dy, 1, 1);
      }
    }
  }

  function drawTorsoFront(c, base, fit, dir, f) {
    var skin = ramp(base.skin), tx = fit.tx, tw = fit.tw, top = fit.top;
    /* raw linen shirt with rounded shoulder corners */
    cloth(c, LINEN, tx, top, tw, 24 - top, 1);
    c.clearRect(tx, top, 1, 1); c.clearRect(tx + tw - 1, top, 1, 1);
    dith(c, LINEN.b, LINEN.d, tx + 3, top + 2, 1, Math.max(2, 21 - top), 0);
    dith(c, LINEN.b, LINEN.d, tx + tw - 4, top + 3, 1, Math.max(2, 20 - top), 1);
    dith(c, LINEN.m, LINEN.h, tx + 1, top, Math.max(2, Math.floor(tw * 0.5)), 2, 0);
    /* stitched canvas patch on the shirt */
    var qx = tx + 2, qy = top + 4;
    px(c, LINEN2.b, qx, qy, 4, 3);
    px(c, LINEN2.m, qx, qy, 3, 1);
    px(c, LINEN2.d, qx, qy + 2, 4, 1);
    px(c, '#6f5a3a', qx, qy, 1, 1); px(c, '#6f5a3a', qx + 3, qy, 1, 1); px(c, '#6f5a3a', qx, qy + 2, 1, 1); px(c, '#6f5a3a', qx + 3, qy + 2, 1, 1);
    if (dir === 'down') {
      /* open collar V showing skin */
      px(c, skin.d, 14, top, 4, 1);
      px(c, skin.b, 15, top + 1, 2, 2); px(c, skin.m, 15, top + 1, 1, 1);
      px(c, LINEN.d, 13, top, 1, 2); px(c, LINEN.d, 18, top, 1, 2);
      px(c, LINEN.d, 14, top + 2, 1, 1); px(c, LINEN.d, 17, top + 2, 1, 1);
    } else {
      dith(c, LINEN.b, LINEN.d, 15, top + 1, 2, Math.max(2, 22 - top), 0);
    }
    /* ragged shirt tails peeking under the rope belt */
    px(c, LINEN.b, tx, 26, 2, 1); px(c, LINEN.d, tx + 1, 26, 1, 1); px(c, LINEN.b, tx, 27, 1, 1);
    px(c, LINEN.b, tx + tw - 3, 26, 2, 1); px(c, LINEN.d, tx + tw - 1, 27, 1, 1);
    /* twisted rope belt with knot and hanging tail */
    var bx = tx - 1, bw = tw + 2;
    for (var i = 0; i < bw; i++) {
      px(c, ((i & 1) === 0) ? ROPE.b : ROPE.d, bx + i, 24, 1, 1);
      px(c, ((i & 1) === 0) ? ROPE.d : ROPE.b, bx + i, 25, 1, 1);
    }
    px(c, ROPE.h, bx, 24, Math.max(2, Math.floor(bw * 0.3)), 1);
    px(c, ROPE.d, bx + bw - 1, 24, 1, 2);
    var kx = (dir === 'down') ? bx + bw - 4 : bx + 2;
    px(c, ROPE.b, kx, 23, 3, 3);
    px(c, ROPE.h, kx, 23, 2, 1);
    px(c, ROPE.d, kx + 2, 24, 1, 2); px(c, ROPE.d, kx, 25, 3, 1);
    px(c, ROPE.b, kx + 1, 26, 1, 2); px(c, ROPE.d, kx + 1, 28, 1, 1); px(c, ROPE.d, kx, 26, 1, 1);
  }

  function drawHookFront(c, fit) {
    px(c, '#4a3424', fit.aR - 1, 22, fit.aw + 2, 2);
    px(c, '#6d5136', fit.aR - 1, 22, fit.aw, 1);
    px(c, '#2a1c14', fit.aR + fit.aw, 22, 1, 2);
    var x = fit.aR + fit.aw - 2, y0 = 24;
    px(c, IRON.b, x, y0, 2, 4);
    px(c, IRON.h, x, y0, 1, 2);
    px(c, IRON.d, x + 1, y0 + 1, 1, 3);
    px(c, IRON.b, x - 2, y0 + 4, 4, 1);
    px(c, IRON.h, x - 1, y0 + 4, 1, 1);
    px(c, IRON.b, x - 2, y0 + 3, 1, 1);
    px(c, IRON.m, x - 2, y0 + 2, 1, 1);
  }

  function drawArmsFront(c, base, fit, dir, p) {
    var skin = ramp(base.skin), top = fit.top;
    var arms = [{ x: fit.aL, side: -1 }, { x: fit.aR, side: 1 }];
    for (var i = 0; i < 2; i++) {
      var A = arms[i], x = A.x, w = fit.aw;
      /* short frayed linen sleeve with a rounded, 1px-stepped shoulder cap */
      var capX = x + (A.side < 0 ? 1 : 0), capW = Math.max(1, w - 1);
      px(c, LINEN.m, capX, top, capW, 1); px(c, LINEN.h, capX, top, 1, 1); px(c, LINEN.d, capX + capW - 1, top, 1, 1);
      cloth(c, LINEN, x, top + 1, w, 3, i);
      px(c, LINEN.d, x + (A.side < 0 ? w - 1 : 0), top + 3, 1, 1);
      for (var y = top + 4; y <= 26; y++) {
        px(c, skin.b, x, y, w, 1);
        px(c, skin.m, x, y, 1, 1);
        px(c, skin.d, x + w - 1, y, 1, 1);
      }
      dith(c, skin.b, skin.m, x + 1, top + 5, 1, 6, 1);
      dith(c, skin.b, skin.d, x + Math.max(1, w - 2), top + 8, 1, 5, 0);
      if (base.hook && i === 1) continue;
      /* hand */
      var hx = A.side < 0 ? x - 1 : x, hw = w + 1;
      px(c, skin.b, hx, 24, hw, 3);
      px(c, skin.m, hx, 24, Math.max(1, hw - 2), 1);
      px(c, skin.d, hx + hw - 1, 24, 1, 3); px(c, skin.d, hx + 1, 26, Math.max(1, hw - 2), 1);
      px(c, skin.d, hx + 1, 25, 1, 1);
    }
    if (base.hook) drawHookFront(c, fit);
  }

  /* ------------------------------------------------------------ starter base: head */
  /* Rounded front head: 12 rows tall (ht..ht+11), brow ht+4 to chin ht+11.
     Hats sit on ht-1..ht+3, so the face keeps a full 8-row height at 1x and 3x. */
  function drawHeadFront(c, base, fit, dir, hb, hideHair, opts) {
    var skin = ramp(base.skin), hair = ramp(base.hair), ht = fit.headT + hb;
    var styled = base.hairStyle || 'short';
    /* neck + under-chin shadow */
    px(c, skin.d, 14, ht + 10, 1, 3); px(c, skin.b, 15, ht + 10, 2, 3); px(c, skin.d, 17, ht + 10, 1, 3);
    px(c, skin.m, 15, ht + 10, 1, 2); px(c, skin.d, 15, ht + 12, 2, 1);
    /* ears tucked under the temples */
    px(c, skin.d, 8, ht + 4, 2, 3); px(c, skin.b, 8, ht + 4, 1, 2); px(c, skin.m, 8, ht + 4, 1, 1);
    px(c, skin.b, 22, ht + 4, 2, 3); px(c, skin.d, 23, ht + 4, 1, 3); px(c, skin.m, 22, ht + 4, 1, 1);
    /* rounded face silhouette: 8 / 10 / 12 wide, round jaw to a 6px chin */
    px(c, skin.b, 12, ht, 8, 1);
    px(c, skin.b, 11, ht + 1, 10, 1);
    px(c, skin.b, 10, ht + 2, 12, 6);
    px(c, skin.b, 11, ht + 8, 10, 2);
    px(c, skin.b, 12, ht + 10, 8, 1);
    px(c, skin.b, 13, ht + 11, 6, 1);
    /* top-left warm sun, cool slate shade on the right, dithered seams */
    px(c, skin.h, 12, ht, 4, 1); px(c, skin.m, 11, ht + 1, 6, 1);
    dith(c, skin.b, skin.m, 11, ht + 2, 3, 2, 0);
    dith(c, skin.b, skin.d, 18, ht + 2, 3, 3, 1);
    px(c, skin.d, 20, ht + 2, 2, 7); px(c, skin.d, 21, ht + 4, 1, 5);
    px(c, skin.m, 11, ht + 4, 2, 3); px(c, skin.h, 11, ht + 5, 1, 1);
    dith(c, skin.b, skin.d, 18, ht + 7, 3, 2, 0);
    px(c, skin.m, 12, ht + 7, 2, 2); px(c, skin.h, 12, ht + 7, 1, 1);
    px(c, skin.d, 11, ht + 9, 1, 1); px(c, skin.d, 20, ht + 9, 1, 1);
    dith(c, skin.b, skin.d, 12, ht + 10, 8, 1, 0);
    px(c, skin.d, 13, ht + 11, 2, 1); px(c, skin.d, 18, ht + 11, 1, 1);
    /* hair volume: rounded cap, hairline, sideburns (hats hide the cap, keep the sideburns) */
    if (!hideHair) {
      if (styled === 'balding') {
        dith(c, skin.m, skin.h, 12, ht, 7, 1, 0); px(c, skin.h, 13, ht, 4, 1);
        px(c, hair.b, 10, ht + 1, 2, 5); px(c, hair.m, 9, ht + 1, 2, 2); px(c, hair.h, 9, ht + 1, 1, 1); px(c, hair.d, 11, ht + 4, 1, 3);
        px(c, hair.b, 20, ht + 1, 2, 5); px(c, hair.d, 21, ht + 2, 1, 4); px(c, hair.m, 20, ht + 1, 1, 1);
        px(c, hair.b, 12, ht + 1, 1, 1); px(c, hair.d, 19, ht + 1, 1, 1);
      } else {
        if (styled === 'messy') { px(c, hair.b, 11, ht - 1, 2, 1); px(c, hair.b, 15, ht - 1, 2, 1); px(c, hair.d, 19, ht - 1, 2, 1); px(c, hair.m, 11, ht - 1, 1, 1); }
        px(c, hair.b, 13, ht, 6, 1); px(c, hair.m, 13, ht, 3, 1); px(c, hair.d, 18, ht, 2, 1);
        px(c, hair.b, 11, ht + 1, 10, 1); px(c, hair.m, 11, ht + 1, 4, 1); px(c, hair.h, 12, ht + 1, 1, 1); px(c, hair.d, 19, ht + 1, 2, 1);
        px(c, hair.b, 10, ht + 2, 12, 1); px(c, hair.m, 10, ht + 2, 3, 1); px(c, hair.b, 13, ht + 2, 5, 1); dith(c, hair.b, hair.d, 18, ht + 2, 4, 1, 1);
        px(c, hair.b, 10, ht + 3, 2, 1); px(c, hair.b, 20, ht + 3, 2, 1); px(c, hair.d, 21, ht + 3, 1, 1);
        if (styled === 'stubble') {
          dith(c, hair.b, hair.d, 12, ht, 8, 1, 0); px(c, hair.m, 12, ht, 3, 1);
          dith(c, hair.d, skin.b, 11, ht + 1, 10, 1, 1); px(c, hair.d, 10, ht + 2, 1, 2); px(c, hair.d, 21, ht + 2, 1, 2);
        } else if (styled === 'pony') {
          px(c, hair.d, 8, ht + 1, 2, 2); px(c, hair.b, 6, ht + 2, 3, 4); px(c, hair.m, 6, ht + 2, 1, 2); px(c, hair.d, 6, ht + 6, 2, 2);
          px(c, ROPE.b, 7, ht + 2, 2, 1); px(c, ROPE.d, 8, ht + 3, 1, 1);
        } else if (styled === 'messy') {
          px(c, hair.b, 11, ht + 1, 2, 1); px(c, hair.d, 15, ht + 1, 2, 1);
        }
      }
      px(c, hair.b, 10, ht + 3, 2, 2); px(c, hair.d, 10, ht + 5, 1, 1);
      px(c, hair.b, 20, ht + 3, 2, 2); px(c, hair.d, 21, ht + 4, 1, 2);
    } else {
      px(c, hair.b, 10, ht + 3, 2, 2); px(c, hair.d, 10, ht + 5, 1, 1);
      px(c, hair.b, 20, ht + 3, 2, 2); px(c, hair.d, 21, ht + 4, 1, 2);
      if (styled === 'pony') { px(c, hair.b, 7, ht + 3, 3, 4); px(c, hair.m, 7, ht + 3, 1, 2); px(c, hair.d, 7, ht + 7, 2, 1); }
    }
    /* headband wraps the brow line, knot and ragged tails on the left */
    if (base.headband) {
      var hbR = ramp(base.headband);
      px(c, hbR.b, 10, ht + 2, 12, 2); px(c, hbR.m, 11, ht + 2, 5, 1); px(c, hbR.h, 11, ht + 2, 2, 1); px(c, hbR.d, 19, ht + 3, 3, 1);
      px(c, hbR.b, 8, ht + 3, 2, 2); px(c, hbR.m, 8, ht + 3, 1, 1); px(c, hbR.d, 9, ht + 4, 1, 1);
      px(c, hbR.b, 6, ht + 4, 2, 4); px(c, hbR.d, 6, ht + 7, 2, 1); px(c, hbR.d, 7, ht + 4, 1, 2);
      px(c, hbR.b, 8, ht + 5, 1, 3); px(c, hbR.d, 8, ht + 7, 1, 1);
    }
    /* beards wrap the jaw; the mouth stays open so the face reads at 1x */
    if (base.beard === 'full' || base.beard === 'grey') {
      var bR = ramp(base.beardCol || base.hair);
      px(c, bR.b, 13, ht + 8, 6, 1); px(c, bR.m, 13, ht + 8, 2, 1); px(c, bR.h, 13, ht + 8, 1, 1); px(c, bR.d, 17, ht + 8, 2, 1);
      px(c, bR.b, 10, ht + 8, 3, 2); px(c, bR.m, 10, ht + 8, 1, 1); px(c, bR.b, 19, ht + 8, 3, 2); px(c, bR.d, 21, ht + 9, 1, 1);
      px(c, bR.b, 10, ht + 10, 12, 1); px(c, bR.m, 11, ht + 10, 3, 1); px(c, bR.d, 19, ht + 10, 3, 1);
      px(c, bR.b, 11, ht + 11, 10, 1); px(c, bR.d, 18, ht + 11, 3, 1);
      px(c, bR.b, 12, ht + 12, 8, 1); px(c, bR.d, 17, ht + 12, 3, 1); px(c, bR.m, 12, ht + 12, 2, 1);
      if (base.beard === 'grey') {
        px(c, bR.b, 13, ht + 13, 6, 1); px(c, bR.h, 14, ht + 13, 2, 1); px(c, bR.d, 17, ht + 13, 2, 1);
        px(c, bR.b, 14, ht + 14, 4, 1); px(c, bR.d, 16, ht + 14, 2, 1);
      } else { px(c, bR.b, 13, ht + 13, 2, 1); px(c, bR.b, 17, ht + 13, 2, 1); }
      px(c, bR.d, 14, ht + 8, 1, 1); px(c, bR.d, 17, ht + 8, 1, 1);
    } else if (base.beard === 'stubble') {
      dith(c, skin.b, hair.d, 11, ht + 8, 10, 2, 1);
      px(c, skin.b, 13, ht + 9, 6, 1);
      dith(c, skin.b, hair.d, 12, ht + 10, 8, 1, 0); px(c, hair.d, 12, ht + 10, 1, 1); px(c, hair.d, 19, ht + 10, 1, 1);
    }
    /* brows, eyes with warm glints, nose highlight, mouth and lower lip */
    px(c, hair.d, 11, ht + 4, 4, 1); px(c, hair.d, 17, ht + 4, 4, 1);
    px(c, '#f4ecd8', 12, ht + 5, 2, 2); px(c, '#f4ecd8', 18, ht + 5, 2, 2);
    px(c, '#2a1a12', 13, ht + 5, 1, 2); px(c, '#2a1a12', 18, ht + 5, 1, 2);
    px(c, '#fff7e2', 12, ht + 5, 1, 1); px(c, '#fff7e2', 19, ht + 5, 1, 1);
    px(c, skin.m, 15, ht + 5, 2, 1); px(c, skin.m, 15, ht + 6, 1, 2); px(c, skin.d, 16, ht + 6, 1, 3);
    px(c, skin.h, 15, ht + 8, 1, 1); px(c, skin.d, 16, ht + 8, 1, 1); px(c, skin.d, 14, ht + 8, 1, 1); px(c, skin.d, 17, ht + 8, 1, 1);
    px(c, '#5a2e22', 14, ht + 9, 4, 1); px(c, skin.d, 13, ht + 9, 1, 1); px(c, skin.d, 18, ht + 9, 1, 1);
    px(c, skin.m, 15, ht + 10, 2, 1); px(c, '#fff0c8', 15, ht + 10, 1, 1);
    if (base.scar) { px(c, '#8f4638', 10, ht + 6, 1, 3); px(c, '#c97a5e', 11, ht + 7, 1, 1); }
    if (opts && opts.patch) {
      var pc = (typeof opts.patch === 'string' && opts.patch.charAt(0) === '#') ? opts.patch : '#2b1c14';
      px(c, '#2a1a12', 10, ht + 4, 12, 1);
      px(c, '#2a1a12', 17, ht + 4, 4, 4);
      px(c, pc, 17, ht + 4, 4, 3);
      px(c, mix(pc, WARM2, 0.5), 17, ht + 4, 1, 1);
      px(c, '#1a120e', 20, ht + 6, 1, 1);
    }
  }

  /* Back-of-head view: rounded skull, layered hair volume and a clean nape. */
  function drawHeadUp(c, base, fit, hb, hideHair, opts) {
    var skin = ramp(base.skin), hair = ramp(base.hair), ht = fit.headT + hb;
    var styled = base.hairStyle || 'short';
    /* neck, nape shade and ears */
    px(c, skin.d, 14, ht + 10, 1, 3); px(c, skin.b, 15, ht + 10, 2, 3); px(c, skin.m, 15, ht + 10, 1, 2); px(c, skin.d, 17, ht + 10, 1, 3);
    px(c, skin.d, 15, ht + 12, 3, 1);
    px(c, skin.d, 8, ht + 4, 2, 3); px(c, skin.b, 8, ht + 4, 1, 2); px(c, skin.b, 22, ht + 4, 2, 3); px(c, skin.d, 23, ht + 4, 1, 3);
    /* rounded skull silhouette under the hair */
    px(c, skin.d, 12, ht, 8, 1); px(c, skin.d, 11, ht + 1, 10, 1); px(c, skin.d, 10, ht + 2, 12, 6); px(c, skin.d, 11, ht + 8, 10, 2); px(c, skin.d, 12, ht + 10, 8, 1); px(c, skin.d, 13, ht + 11, 6, 1);
    px(c, hair.b, 13, ht, 6, 1); px(c, hair.b, 11, ht + 1, 10, 1); px(c, hair.b, 10, ht + 2, 12, 6); px(c, hair.b, 11, ht + 8, 10, 2); px(c, hair.b, 12, ht + 9, 8, 1); px(c, hair.b, 13, ht + 10, 6, 1);
    dith(c, hair.b, hair.d, 11, ht + 1, 10, 1, 0);
    px(c, hair.m, 10, ht + 2, 3, 4); px(c, hair.h, 11, ht + 2, 1, 2); px(c, hair.d, 20, ht + 2, 2, 6);
    if (!hideHair) {
      if (styled === 'balding') {
        px(c, skin.h, 12, ht, 6, 1); dith(c, skin.m, skin.h, 11, ht + 1, 8, 1, 0);
        px(c, skin.b, 11, ht + 1, 10, 1); px(c, skin.m, 10, ht + 1, 8, 3); dith(c, skin.m, skin.b, 12, ht + 2, 6, 2, 0); px(c, skin.d, 17, ht + 2, 2, 2);
        px(c, hair.b, 9, ht + 2, 2, 6); px(c, hair.m, 9, ht + 2, 1, 2); px(c, hair.d, 10, ht + 5, 1, 3);
        px(c, hair.b, 21, ht + 2, 2, 6); px(c, hair.d, 22, ht + 3, 1, 5);
      } else {
        px(c, hair.m, 13, ht, 4, 1); px(c, hair.h, 13, ht, 2, 1); px(c, hair.d, 17, ht, 3, 1);
        px(c, hair.m, 11, ht + 1, 5, 1); px(c, hair.h, 12, ht + 1, 1, 1); dith(c, hair.b, hair.d, 18, ht + 1, 3, 2, 1);
        px(c, hair.m, 10, ht + 3, 3, 3); px(c, hair.h, 10, ht + 3, 1, 1); px(c, hair.b, 13, ht + 2, 4, 4);
        dith(c, hair.b, hair.d, 18, ht + 3, 3, 5, 0); px(c, hair.d, 21, ht + 2, 1, 7);
        px(c, hair.d, 11, ht + 7, 2, 2); px(c, hair.d, 19, ht + 7, 2, 2);
        if (styled === 'stubble') { dith(c, hair.d, hair.b, 11, ht + 1, 10, 2, 0); px(c, hair.d, 10, ht + 3, 2, 5); px(c, hair.d, 20, ht + 3, 2, 5); }
        else if (styled === 'messy') { px(c, hair.b, 13, ht - 1, 2, 1); px(c, hair.m, 13, ht - 1, 1, 1); px(c, hair.b, 18, ht - 1, 2, 1); px(c, hair.d, 15, ht - 1, 1, 1); }
        if (styled === 'pony') {
          px(c, hair.d, 8, ht + 1, 2, 2); px(c, hair.b, 6, ht + 2, 3, 5); px(c, hair.m, 6, ht + 2, 1, 3); px(c, hair.d, 6, ht + 7, 2, 2);
          px(c, ROPE.b, 7, ht + 2, 2, 1);
        }
      }
    } else {
      /* hair peeks below the hat line; nape stays shaded */
      dith(c, hair.b, hair.d, 11, ht + 4, 10, 4, 0);
      px(c, hair.d, 21, ht + 4, 1, 5); px(c, hair.b, 10, ht + 4, 1, 4); px(c, hair.d, 12, ht + 8, 8, 1);
      if (styled === 'balding') { px(c, hair.d, 9, ht + 4, 2, 4); px(c, hair.b, 9, ht + 4, 1, 2); }
      if (styled === 'pony') { px(c, hair.b, 7, ht + 4, 3, 5); px(c, hair.m, 7, ht + 4, 1, 2); px(c, hair.d, 7, ht + 9, 2, 1); }
    }
    if (base.headband) {
      var hbR = ramp(base.headband);
      px(c, hbR.b, 10, ht + 2, 12, 2); px(c, hbR.m, 11, ht + 2, 5, 1); px(c, hbR.d, 18, ht + 3, 4, 1);
      px(c, hbR.b, 8, ht + 3, 2, 2); px(c, hbR.b, 6, ht + 4, 2, 4); px(c, hbR.d, 6, ht + 7, 2, 1); px(c, hbR.d, 7, ht + 4, 1, 2);
      px(c, hbR.b, 8, ht + 5, 1, 3); px(c, hbR.d, 8, ht + 7, 1, 1);
    }
    if (opts && opts.patch) {
      var pc = (typeof opts.patch === 'string' && opts.patch.charAt(0) === '#') ? opts.patch : '#2b1c14';
      px(c, '#2a1a12', 10, ht + 4, 12, 1);
    }
  }

  function drawBaseCell(c, base, dir, f, hideHair, opts) {
    opts = opts || {};
    var fit = FITS[base.fit], p = poseFor(dir, f), hb = HEAD_BOB[f];
    if (dir === 'right') { drawBaseSide(c, base, SFITS[base.fit], f, hideHair, opts, p, hb); return; }
    drawLegsFront(c, base, fit, dir, f, p);
    drawTorsoFront(c, base, fit, dir, f);
    drawArmsFront(c, base, fit, dir, p);
    if (dir === 'up') drawHeadUp(c, base, fit, hb, hideHair, opts);
    else drawHeadFront(c, base, fit, dir, hb, hideHair, opts);
  }
/* ------------------------------------------------------------ starter base: right-facing profile */
  function drawBaseSide(c, base, sf, f, hideHair, opts, p, hb) {
    var skin = ramp(base.skin), hair = ramp(base.hair), top = sf.top, lw = sf.lw;
    var CAN_BACK = { b: CANVAS.d, m: CANVAS.b, d: mix(CANVAS.d, COOL, 0.3), h: CANVAS.b };
    function sideLeg(x0, dx, dy, rmp, isPeg, wrapped, front) {
      var x = x0 + dx;
      var bottom = isPeg ? 30 + dy : 32 + dy;
      cloth(c, rmp, x, 26, lw, bottom - 26 + 1, front ? 0 : 1);
      px(c, rmp.d, x + lw - 1, 27, 1, Math.max(1, bottom - 28));
      if (front) { px(c, CANVAS2.b, x + 1, 28, 2, 2); px(c, CANVAS2.h, x + 1, 28, 1, 1); px(c, CANVAS2.d, x + 1, 29, 2, 1); }
      for (var k = lw - 2; k < lw; k += 2) px(c, rmp.d, x + k, bottom + 1, 1, 1);
      if (isPeg) {
        var px0 = x + Math.max(0, Math.floor((lw - 3) / 2));
        var ptop = 31 + dy, ph = 37 + dy - ptop + 1;
        px(c, WOOD.b, px0, ptop, 3, ph);
        px(c, WOOD.m, px0, ptop, 1, ph - 1); px(c, WOOD.h, px0, ptop, 1, 1); px(c, WOOD.d, px0 + 2, ptop, 1, ph);
        px(c, WOOD.d, px0 + 1, ptop + 2, 1, 1); px(c, WOOD.d, px0 + 1, ptop + 4, 1, 1);
        px(c, IRON.h, px0, ptop + 1, 1, 1); px(c, IRON.b, px0 + 1, ptop + 1, 1, 1); px(c, IRON.d, px0 + 2, ptop + 1, 1, 1);
        px(c, IRON.b, px0 - 1, 36 + dy, 5, 1); px(c, IRON.m, px0 - 1, 36 + dy, 2, 1); px(c, IRON.d, px0 + 2, 36 + dy, 1, 1);
        px(c, bounceOf(IRON), px0 - 1, 37 + dy, 5, 1);
        return;
      }
      var shinTop = bottom + 1;
      for (var y = shinTop; y <= 35 + dy; y++) {
        px(c, skin.b, x, y, lw, 1); px(c, skin.m, x, y, 1, 1); px(c, skin.d, x + lw - 1, y, 1, 1);
      }
      if (wrapped) {
        cloth(c, WRAP, x, 34 + dy, lw, 2, 1);
        for (var wv = 0; wv < lw; wv += 2) px(c, '#7d6a4a', x + wv, 34 + dy, 1, 1);
      }
      /* foot extends forward (right) toward the toe */
      var fw = lw + 2;
      px(c, skin.b, x, 36 + dy, fw, 1); px(c, skin.m, x, 36 + dy, Math.max(1, fw - 3), 1); px(c, skin.d, x + fw - 1, 36 + dy, 1, 1);
      if (wrapped) {
        px(c, WRAP.b, x, 36 + dy, fw, 1); px(c, WRAP.m, x, 36 + dy, Math.max(1, fw - 3), 1); px(c, WRAP.d, x + fw - 1, 36 + dy, 1, 1);
        px(c, bounceOf(WRAP), x, 37 + dy, fw, 1); px(c, WRAP.m, x, 37 + dy, 1, 1);
      } else {
        px(c, bounceOf(skin), x, 37 + dy, fw, 1);
        px(c, skin.d, x + fw - 3, 37 + dy, 1, 1);
      }
    }
    /* back leg (peg leg for the Weathered Seadog), then front leg */
    sideLeg(sf.legB, p.bDx, p.bDy, CAN_BACK, !!base.peg, base.feet === 'wrap', false);
    sideLeg(sf.legF, p.fDx, p.fDy, CANVAS, false, base.feet === 'wrap' || base.feet === 'wrap1', true);
    /* torso: raw linen shirt in profile */
    var tx = sf.tx, tw = sf.tw;
    cloth(c, LINEN, tx, top, tw, 24 - top, 0);
    dith(c, LINEN.b, LINEN.d, tx + Math.floor(tw * 0.55), top + 2, 1, Math.max(2, 21 - top), 0);
    dith(c, LINEN.m, LINEN.h, tx + 1, top, Math.max(2, Math.floor(tw * 0.5)), 2, 0);
    px(c, LINEN2.b, tx + 2, top + 5, 3, 3); px(c, LINEN2.m, tx + 2, top + 5, 2, 1); px(c, LINEN2.d, tx + 2, top + 7, 3, 1);
    px(c, '#6f5a3a', tx + 2, top + 5, 1, 1); px(c, '#6f5a3a', tx + 4, top + 5, 1, 1); px(c, '#6f5a3a', tx + 2, top + 7, 1, 1); px(c, '#6f5a3a', tx + 4, top + 7, 1, 1);
    /* open collar at the front of the throat */
    px(c, skin.b, tx + tw - 1, top, 1, 2); px(c, skin.m, tx + tw - 1, top, 1, 1); px(c, LINEN.d, tx + tw - 2, top, 1, 2);
    px(c, LINEN.b, tx + 1, 26, 2, 1); px(c, LINEN.d, tx + 1, 26, 2, 1);
    /* rope belt with front knot */
    var bx = tx - 1, bw = tw + 2;
    for (var i = 0; i < bw; i++) {
      px(c, ((i & 1) === 0) ? ROPE.b : ROPE.d, bx + i, 24, 1, 1);
      px(c, ((i & 1) === 0) ? ROPE.d : ROPE.b, bx + i, 25, 1, 1);
    }
    px(c, ROPE.h, bx, 24, Math.max(2, Math.floor(bw * 0.3)), 1);
    px(c, ROPE.d, bx + bw - 1, 24, 1, 2);
    var kx = bx + bw - 4;
    px(c, ROPE.b, kx, 23, 3, 3); px(c, ROPE.h, kx, 23, 2, 1); px(c, ROPE.d, kx + 2, 24, 1, 2); px(c, ROPE.d, kx, 25, 3, 1);
    px(c, ROPE.b, kx + 1, 26, 1, 2); px(c, ROPE.d, kx + 1, 28, 1, 1);
    /* front arm */
    var ax = sf.armX, aw = sf.aw;
    cloth(c, LINEN, ax, top + 1, aw, 3, 0);
    px(c, LINEN.d, ax, top + 3, aw, 1);
    for (var y2 = top + 4; y2 <= 26; y2++) {
      px(c, skin.b, ax, y2, aw, 1); px(c, skin.m, ax, y2, 1, 1); px(c, skin.d, ax + aw - 1, y2, 1, 1);
    }
    dith(c, skin.b, skin.m, ax + 1, top + 5, 1, 6, 1);
    dith(c, skin.b, skin.d, ax + aw - 2, top + 8, 1, 5, 0);
    if (base.hook) {
      px(c, '#4a3424', ax - 1, 22, aw + 2, 2);
      px(c, '#6d5136', ax - 1, 22, aw, 1);
      px(c, '#2a1c14', ax + aw, 22, 1, 2);
      var hx = ax + aw - 1, hy0 = 24;
      px(c, IRON.b, hx, hy0, 2, 4); px(c, IRON.h, hx, hy0, 1, 2); px(c, IRON.d, hx + 1, hy0 + 1, 1, 3);
      px(c, IRON.b, hx - 2, hy0 + 4, 4, 1); px(c, IRON.h, hx - 1, hy0 + 4, 1, 1);
      px(c, IRON.b, hx - 2, hy0 + 3, 1, 1); px(c, IRON.m, hx - 2, hy0 + 2, 1, 1);
    } else {
      px(c, skin.b, ax, 24, aw + 1, 3);
      px(c, skin.m, ax, 24, Math.max(1, aw - 1), 1);
      px(c, skin.d, ax + aw, 24, 1, 3); px(c, skin.d, ax + 1, 26, Math.max(1, aw - 1), 1);
      px(c, skin.d, ax + 1, 25, 1, 1);
    }
    /* rounded profile head: 12 rows tall (ht..ht+11), brow ht+4 to chin ht+11, nose juts forward */
    var ht = sf.headT + hb, styled = base.hairStyle || 'short';
    /* neck + nape shadow */
    px(c, skin.d, 13, ht + 10, 1, 4); px(c, skin.b, 15, ht + 10, 3, 4); px(c, skin.m, 16, ht + 10, 1, 3); px(c, skin.d, 18, ht + 10, 1, 3);
    px(c, skin.d, 15, ht + 12, 3, 1);
    /* face silhouette: rounded crown, brow and round jaw */
    px(c, skin.b, 12, ht, 8, 1);
    px(c, skin.b, 11, ht + 1, 10, 2);
    px(c, skin.b, 12, ht + 3, 9, 2);
    px(c, skin.b, 12, ht + 5, 10, 3); px(c, skin.b, 22, ht + 5, 2, 2);
    px(c, skin.b, 12, ht + 8, 9, 1);
    px(c, skin.b, 13, ht + 9, 8, 1);
    px(c, skin.b, 14, ht + 10, 6, 1);
    px(c, skin.b, 15, ht + 11, 5, 1);
    /* top-left warm sun, cool right/bottom shade, dithered seams */
    px(c, skin.h, 13, ht, 4, 1); dith(c, skin.b, skin.m, 12, ht + 1, 4, 2, 0);
    px(c, skin.m, 12, ht + 3, 2, 3); px(c, skin.h, 13, ht + 4, 1, 1);
    dith(c, skin.b, skin.d, 18, ht + 2, 4, 4, 1);
    px(c, skin.d, 14, ht + 10, 5, 1); px(c, skin.d, 15, ht + 11, 4, 1);
    px(c, skin.m, 14, ht + 8, 3, 2); px(c, skin.b, 15, ht + 9, 3, 1);
    /* beard wraps the jaw before the mouth is cut in */
    if (base.beard === 'full' || base.beard === 'grey') {
      var bR = ramp(base.beardCol || base.hair);
      px(c, bR.b, 14, ht + 8, 8, 1); px(c, bR.m, 14, ht + 8, 3, 1); px(c, bR.h, 14, ht + 8, 1, 1); px(c, bR.d, 20, ht + 8, 2, 1);
      px(c, bR.b, 13, ht + 9, 9, 2); px(c, bR.m, 13, ht + 9, 2, 2); dith(c, bR.b, bR.d, 17, ht + 9, 4, 2, 1); px(c, bR.d, 21, ht + 10, 1, 1);
      px(c, bR.b, 14, ht + 11, 8, 1); px(c, bR.d, 19, ht + 11, 3, 1);
      px(c, bR.b, 15, ht + 12, 6, 1); px(c, bR.d, 18, ht + 12, 3, 1); px(c, bR.m, 15, ht + 12, 1, 1);
      if (base.beard === 'grey') {
        px(c, bR.b, 15, ht + 13, 5, 1); px(c, bR.h, 16, ht + 13, 2, 1); px(c, bR.d, 18, ht + 13, 2, 1);
        px(c, bR.b, 16, ht + 14, 3, 1); px(c, bR.d, 18, ht + 14, 1, 1);
      } else { px(c, bR.b, 15, ht + 13, 2, 1); px(c, bR.b, 18, ht + 13, 2, 1); }
    } else if (base.beard === 'stubble') {
      dith(c, skin.b, hair.d, 13, ht + 8, 9, 3, 1);
      px(c, skin.b, 15, ht + 9, 4, 1); px(c, skin.b, 15, ht + 10, 3, 1);
    }
    /* ear against the jaw (hair wraps behind it) */
    px(c, skin.d, 11, ht + 4, 2, 3); px(c, skin.m, 11, ht + 4, 1, 2); px(c, skin.d, 12, ht + 6, 1, 1);
    /* nose bridge, round tip with highlight and cool underside */
    px(c, skin.m, 22, ht + 5, 2, 2); px(c, skin.h, 22, ht + 5, 1, 1); px(c, skin.b, 23, ht + 6, 1, 1); px(c, skin.d, 23, ht + 7, 1, 1); px(c, skin.d, 22, ht + 7, 1, 1); px(c, skin.d, 21, ht + 7, 1, 1);
    /* brow, eye with warm glint, mouth */
    px(c, hair.d, 18, ht + 4, 4, 1);
    px(c, '#f4ecd8', 19, ht + 5, 3, 2); px(c, '#2a1a12', 21, ht + 5, 1, 2); px(c, '#fff7e2', 19, ht + 5, 1, 1);
    px(c, skin.d, 18, ht + 5, 1, 2);
    px(c, '#5a2e22', 18, ht + 9, 4, 1); px(c, skin.d, 17, ht + 9, 1, 1); px(c, skin.m, 19, ht + 10, 2, 1); px(c, '#fff0c8', 19, ht + 10, 1, 1);
    if (base.scar) { px(c, '#8f4638', 17, ht + 6, 1, 3); px(c, '#c97a5e', 18, ht + 7, 1, 1); }
    /* hair volume wrapping the skull, layered ramps and style variants */
    if (!hideHair) {
      if (styled === 'balding') {
        px(c, skin.h, 13, ht, 5, 1); dith(c, skin.m, skin.h, 12, ht, 8, 1, 0); dith(c, skin.m, skin.b, 12, ht + 1, 6, 2, 0);
        px(c, hair.b, 9, ht + 1, 3, 6); px(c, hair.m, 9, ht + 1, 2, 2); px(c, hair.h, 9, ht + 1, 1, 1); px(c, hair.d, 10, ht + 4, 2, 3);
        px(c, hair.b, 12, ht + 1, 2, 3); px(c, hair.m, 12, ht + 1, 1, 1); px(c, hair.d, 13, ht + 3, 1, 2);
      } else {
        if (styled === 'messy') { px(c, hair.b, 13, ht - 1, 2, 1); px(c, hair.m, 13, ht - 1, 1, 1); px(c, hair.b, 17, ht - 1, 2, 1); }
        px(c, hair.b, 13, ht, 7, 1); px(c, hair.m, 13, ht, 3, 1); px(c, hair.d, 19, ht, 1, 1);
        px(c, hair.b, 10, ht + 1, 11, 1); px(c, hair.m, 11, ht + 1, 4, 1); px(c, hair.h, 12, ht + 1, 1, 1); px(c, hair.d, 19, ht + 1, 2, 1);
        px(c, hair.b, 9, ht + 2, 6, 1); px(c, hair.m, 9, ht + 2, 2, 1); dith(c, hair.b, hair.d, 14, ht + 2, 5, 1, 0);
        px(c, hair.b, 9, ht + 3, 4, 4); px(c, hair.m, 9, ht + 3, 1, 2); px(c, hair.h, 10, ht + 3, 1, 1); dith(c, hair.b, hair.d, 11, ht + 4, 2, 3, 1);
        px(c, hair.d, 9, ht + 7, 3, 1); px(c, hair.b, 11, ht + 7, 1, 1);
        px(c, hair.b, 20, ht + 2, 2, 1); px(c, hair.d, 21, ht + 2, 1, 2);
        if (styled === 'stubble') { dith(c, hair.d, hair.b, 11, ht + 1, 10, 2, 0); px(c, hair.m, 12, ht, 3, 1); px(c, hair.d, 20, ht + 1, 1, 5); }
        else if (styled === 'pony') {
          px(c, hair.d, 8, ht + 1, 2, 2); px(c, hair.b, 6, ht + 3, 4, 4); px(c, hair.m, 7, ht + 3, 1, 2); px(c, hair.d, 6, ht + 7, 3, 2);
          px(c, ROPE.b, 8, ht + 2, 2, 1); px(c, ROPE.d, 9, ht + 3, 1, 1);
        }
      }
    } else {
      /* hair peeks from under the hat: back of the skull and a short sideburn */
      px(c, hair.b, 9, ht + 3, 4, 4); px(c, hair.m, 9, ht + 3, 1, 2); px(c, hair.d, 10, ht + 6, 3, 1); px(c, hair.d, 21, ht + 2, 1, 2);
      px(c, hair.b, 13, ht + 3, 1, 2);
      if (styled === 'pony') { px(c, hair.b, 6, ht + 4, 4, 4); px(c, hair.m, 7, ht + 4, 1, 2); px(c, hair.d, 6, ht + 8, 3, 1); }
    }
    if (base.headband) {
      var hbR = ramp(base.headband);
      px(c, hbR.b, 10, ht + 2, 11, 2); px(c, hbR.m, 11, ht + 2, 5, 1); px(c, hbR.h, 11, ht + 2, 2, 1); px(c, hbR.d, 19, ht + 3, 2, 1);
      px(c, hbR.b, 8, ht + 3, 2, 2); px(c, hbR.m, 8, ht + 3, 1, 1);
      px(c, hbR.b, 6, ht + 4, 2, 4); px(c, hbR.d, 6, ht + 7, 2, 1); px(c, hbR.d, 7, ht + 4, 1, 2);
      px(c, hbR.b, 8, ht + 5, 1, 3); px(c, hbR.d, 8, ht + 7, 1, 1);
    }
    if (opts && opts.patch) {
      var pc = (typeof opts.patch === 'string' && opts.patch.charAt(0) === '#') ? opts.patch : '#2b1c14';
      px(c, '#2a1a12', 10, ht + 4, 12, 1);
      px(c, '#2a1a12', 17, ht + 4, 4, 4);
      px(c, pc, 17, ht + 4, 4, 3);
      px(c, mix(pc, WARM2, 0.5), 17, ht + 4, 1, 1);
      px(c, '#1a120e', 20, ht + 6, 1, 1);
    }
  }
/* ------------------------------------------------------------ outfit layer: boots */
  function bootFront(c, styleId, cw, x0, w, dx, dy, side, dark) {
    var bx = x0 + dx;
    var footX = side < 0 ? bx - 1 : bx, footW = w + 2;
    var r = dark ? { d: mix(cw.boot.d, COOL, 0.25), b: cw.boot.d, m: cw.boot.b, h: cw.boot.b } : cw.boot;
    if (styleId === 'bilge') {
      /* scuffed short boots with rawhide cuff and stitched patch */
      var top = 32 + dy;
      cloth(c, r, bx, top, w, (36 + dy) - top + 1, 1);
      px(c, cw.leather.m, bx, top, Math.max(1, w - 1), 1);
      px(c, cw.leather.b, bx, top + 1, w, 1);
      px(c, cw.leather.d, bx + w - 1, top + 1, 1, 1);
      px(c, cw.leather.d, bx + Math.floor(w / 2), top, 1, 1);
      if (!dark) {
        px(c, cw.coat.m, bx + (side < 0 ? 1 : 0), top + 2, 1, 1);
        px(c, cw.leather.b, bx + (side < 0 ? 0 : w - 2), top + 3, 2, 1);
      }
      cloth(c, r, footX, 36 + dy, footW, 1, 0);
      px(c, r.m, footX + (side < 0 ? 0 : 1), 36 + dy, 2, 1);
      px(c, r.d, footX + footW - 1, 36 + dy, 1, 1);
      px(c, BOUNCE, footX, 37 + dy, footW, 1);
      px(c, r.m, footX, 37 + dy, 1, 1);
    } else if (styleId === 'admiral') {
      /* tall polished cuffed boots */
      var top2 = 29 + dy;
      var cx0 = bx - 1, cw0 = w + 2;
      cloth(c, r, cx0, top2, cw0, 3, 0);
      px(c, cw.trim.b, cx0, top2 + 2, cw0, 1);
      px(c, cw.trim.h, cx0, top2 + 2, Math.max(1, cw0 - 3), 1);
      px(c, cw.trim.d, cx0 + cw0 - 1, top2 + 2, 1, 1);
      cloth(c, r, bx, top2 + 3, w, (36 + dy) - (top2 + 3) + 1, 1);
      px(c, r.m, bx + 1, top2 + 4, 1, 3);
      px(c, r.h, bx + 1, top2 + 4, 1, 1);
      if (!dark) px(c, cw.trim.m, bx + Math.max(1, w - 2), top2 + 5, 1, 1);
      cloth(c, r, footX, 36 + dy, footW, 1, 0);
      px(c, r.m, footX + (side < 0 ? 0 : 1), 36 + dy, 2, 1);
      px(c, r.d, footX + footW - 1, 36 + dy, 1, 1);
      px(c, BOUNCE, footX, 37 + dy, footW, 1);
      px(c, r.m, footX, 37 + dy, 1, 1);
    } else {
      /* heavy buckled sea-dog boots */
      var bxx = bx + (side < 0 ? -1 : 0), wd = w + 1;
      var top3 = 30 + dy;
      cloth(c, r, bxx, top3, wd, (36 + dy) - top3 + 1, 0);
      px(c, r.m, bxx, top3, Math.max(1, wd - 2), 1);
      px(c, r.h, bxx, top3, 1, 1);
      px(c, r.d, bxx + wd - 1, top3, 1, 2);
      px(c, '#261811', bxx + 1, top3 + 2, wd - 1, 1);
      px(c, '#261811', bxx + 1, top3 + 5, wd - 1, 1);
      var kx = bxx + Math.floor(wd / 2) - 1;
      px(c, cw.brass.h, kx, top3 + 1, 1, 1); px(c, cw.brass.b, kx + 1, top3 + 1, 1, 1);
      px(c, cw.brass.d, kx, top3 + 2, 1, 1); px(c, '#261811', kx + 1, top3 + 2, 1, 1);
      px(c, cw.brass.h, kx, top3 + 4, 1, 1); px(c, cw.brass.b, kx + 1, top3 + 4, 1, 1);
      px(c, cw.brass.d, kx, top3 + 5, 1, 1); px(c, '#261811', kx + 1, top3 + 5, 1, 1);
      cloth(c, r, footX, 36 + dy, footW, 1, 0);
      px(c, r.m, footX + (side < 0 ? 0 : 1), 36 + dy, 2, 1);
      px(c, cw.trim.b, footX + (side < 0 ? 0 : footW - 2), 36 + dy, 1, 1);
      px(c, r.d, footX + footW - 1, 36 + dy, 1, 1);
      px(c, BOUNCE, footX, 37 + dy, footW, 1);
      px(c, r.m, footX, 37 + dy, 1, 1);
    }
  }
  function drawBootsCell(c, styleId, cw, base, dir, f) {
    var p = poseFor(dir, f);
    if (dir === 'right') {
      var sf = SFITS[base.fit];
      if (!base.peg) bootFront(c, styleId, cw, sf.legB, sf.lw, p.bDx, p.bDy, 1, true);
      bootFront(c, styleId, cw, sf.legF, sf.lw, p.fDx, p.fDy, 1, false);
      return;
    }
    var fit = FITS[base.fit];
    bootFront(c, styleId, cw, fit.legL, fit.lw, p.lDx, p.lDy, -1, false);
    if (!base.peg) bootFront(c, styleId, cw, fit.legR, fit.lw, p.rDx, p.rDy, 1, false);
  }
/* ------------------------------------------------------------ outfit layer: coat */
  function coatSleeve(c, styleId, cw, x, w, top, side) {
    if (styleId === 'bilge') {
      cloth(c, cw.coat, x, top, w, 21 - top, side < 0 ? 0 : 1);
      cloth(c, cw.cloth, x, 21, w, 3, 0);
      px(c, cw.cloth.h, x, 21, Math.max(1, w - 2), 1);
      px(c, cw.cloth.d, x + w - 1, 21, 1, 3);
      px(c, cw.coat.d, x + Math.floor(w / 2), top + 4, 1, 3);
    } else if (styleId === 'admiral') {
      cloth(c, cw.coat, x, top, w, 24 - top, side < 0 ? 0 : 1);
      px(c, cw.trim.b, x, 22, w, 2);
      px(c, cw.trim.h, x, 22, Math.max(1, w - 2), 1);
      px(c, cw.trim.d, x + w - 1, 22, 1, 2);
      px(c, cw.brass.h, x + Math.floor(w / 2), 22, 1, 1);
      px(c, cw.coat.d, x + 1, top + 2, 1, 4);
      px(c, cw.coat.m, x + 1, top, Math.max(1, w - 2), 1);
    } else {
      cloth(c, cw.coat, x, top, w, 21 - top, side < 0 ? 0 : 1);
      cloth(c, cw.boot, x, 21, w, 3, 1);
      px(c, cw.boot.m, x, 21, Math.max(1, w - 2), 1);
      px(c, cw.stud.h, x + Math.floor(w / 2), 22, 1, 1);
      px(c, cw.stud.d, x + Math.floor(w / 2), 23, 1, 1);
      px(c, cw.coat.d, x + Math.floor(w / 2), top + 4, 1, 3);
    }
  }
  function epaulet(c, cw, x, y) {
    px(c, cw.gold.b, x, y, 4, 1); px(c, cw.gold.h, x, y, 2, 1); px(c, cw.gold.m, x + 2, y, 2, 1);
    px(c, cw.gold.b, x, y + 1, 4, 1); px(c, cw.gold.d, x + 2, y + 1, 2, 1); px(c, cw.gold.h, x, y + 1, 1, 1);
    var lens = [3, 2, 3, 2];
    for (var i = 0; i < 4; i++) {
      px(c, ((i & 1) ? cw.gold.b : cw.gold.d), x + i, y + 2, 1, lens[i]);
      if (lens[i] >= 3) px(c, cw.gold.d, x + i, y + 2 + lens[i] - 1, 1, 1);
    }
  }
  /* diagonal rope or torn sash across the coat */
  function sashBand(c, styleId, cw, x0, w, top, mirror) {
    for (var y = top; y <= 24; y++) {
      var t = (y - top) / (24 - top);
      var xi = Math.round(x0 + 1 + t * (w - 5));
      if (mirror) xi = x0 + w - 3 - Math.round(t * (w - 5));
      if (styleId === 'bilge') {
        px(c, ((y & 1) ? ROPE.b : ROPE.d), xi, y, 2, 1);
        px(c, ROPE.d, xi + 2, y, 1, 1);
        if ((y % 3) === 0) px(c, ROPE.h, xi, y, 1, 1);
      } else {
        px(c, cw.sash.m, xi, y, 1, 1);
        px(c, cw.sash.b, xi + 1, y, 1, 1);
        px(c, cw.sash.d, xi + 2, y, 1, 1);
        if (y === top + 5 || y === top + 9) px(c, cw.coat.d, xi + 1, y, 1, 1);
      }
    }
  }
  function sashKnot(c, styleId, cw, kx, ky, dir) {
    if (styleId === 'bilge') {
      px(c, ROPE.b, kx, ky, 3, 2); px(c, ROPE.h, kx, ky, 2, 1); px(c, ROPE.d, kx + 2, ky + 1, 1, 1); px(c, ROPE.d, kx, ky + 1, 3, 1);
      px(c, ROPE.b, kx + 1, ky + 2, 1, 3); px(c, ROPE.d, kx + 1, ky + 5, 1, 1);
      px(c, ROPE.b, kx, ky + 2, 1, 2); px(c, ROPE.d, kx, ky + 4, 1, 1);
    } else {
      px(c, cw.sash.m, kx, ky, 1, 2); px(c, cw.sash.b, kx + 1, ky, 2, 2); px(c, cw.sash.d, kx + 2, ky + 1, 1, 1);
      var len = dir === 'up' ? 3 : 5;
      for (var i = 0; i < len; i++) {
        px(c, cw.sash.b, kx + 1, ky + 2 + i, 1, 1);
        px(c, cw.sash.d, kx + 2, ky + 2 + i, 1, 1);
        if (i === len - 1) { px(c, cw.sash.m, kx, ky + 2 + i, 1, 1); }
      }
      px(c, cw.sash.m, kx, ky + 2, 1, 2); px(c, cw.sash.d, kx, ky + 4, 1, 1);
    }
  }

  function coatFront(c, styleId, cw, fit, dir, f) {
    var tx = fit.tx, tw = fit.tw, top = fit.top;
    var x0 = tx - 1, w = tw + 2;
    var hem = styleId === 'bilge' ? 29 : 30;
    coatSleeve(c, styleId, cw, fit.aL - 1, fit.aw + 1, top, -1);
    coatSleeve(c, styleId, cw, fit.aR, fit.aw + 1, top, 1);
    var mirror = dir === 'up';
    if (styleId === 'admiral') {
      var wc = cw.id === 'ivory' ? cw.trim : cw.shirt;
      cloth(c, cw.coat, x0, top - 1, w, hem - (top - 1) + 1, 0);
      c.clearRect(x0, top - 1, 1, 1); c.clearRect(x0 + w - 1, top - 1, 1, 1);
      dith(c, cw.coat.b, cw.coat.d, x0 + 2, top + 4, 1, hem - top - 5, 0);
      dith(c, cw.coat.b, cw.coat.d, x0 + w - 3, top + 4, 1, hem - top - 5, 1);
      if (dir !== 'up') {
        px(c, wc.b, 15, top + 1, 2, 6); px(c, wc.h, 15, top + 1, 1, 2); px(c, wc.d, 16, top + 4, 1, 3);
        px(c, cw.brass.h, 15, top + 3, 1, 1); px(c, cw.brass.h, 16, top + 5, 1, 1);
        px(c, cw.trim.b, 14, top + 1, 1, 4); px(c, cw.trim.d, 17, top + 1, 1, 4);
        for (var bi = 0; bi < 3; bi++) {
          px(c, cw.brass.h, 12, top + 4 + bi * 3, 1, 1); px(c, cw.brass.d, 12, top + 5 + bi * 3, 1, 1);
          px(c, cw.brass.h, 19, top + 4 + bi * 3, 1, 1); px(c, cw.brass.d, 19, top + 5 + bi * 3, 1, 1);
        }
      } else {
        dith(c, cw.coat.b, cw.coat.d, 15, top + 1, 2, hem - top - 1, 0);
        px(c, cw.brass.h, 14, top + 6, 1, 1); px(c, cw.brass.h, 17, top + 6, 1, 1);
        px(c, cw.brass.h, 14, top + 10, 1, 1); px(c, cw.brass.h, 17, top + 10, 1, 1);
      }
      px(c, cw.trim.b, x0, hem, w, 1); px(c, cw.trim.h, x0, hem, Math.max(2, w - 5), 1); px(c, cw.trim.d, x0 + w - 1, hem, 1, 1);
      px(c, cw.coat.d, 15, hem - 3, 2, 4);
      /* high collar, cravat, gold-fringed epaulets */
      cloth(c, cw.coat, 12, top - 2, 8, 2, 0);
      px(c, cw.trim.b, 12, top - 2, 8, 1); px(c, cw.trim.h, 12, top - 2, 3, 1); px(c, cw.trim.d, 19, top - 2, 1, 1);
      if (dir !== 'up') { px(c, cw.sash.h, 15, top - 1, 2, 2); px(c, cw.sash.d, 16, top, 1, 1); }
      epaulet(c, cw, x0 - 2, top - 1);
      epaulet(c, cw, x0 + w - 2, top - 1);
      if (dir !== 'up') {
        /* branch braid on the right breast */
        px(c, cw.trim.b, x0 + w - 5, top + 5, 3, 1); px(c, cw.trim.d, x0 + w - 3, top + 5, 1, 1);
        px(c, cw.trim.b, x0 + 2, top + 5, 3, 1); px(c, cw.trim.d, x0 + 2, top + 6, 1, 1);
      }
      return;
    }
    /* bilge & seadog: open-front coats show the base shirt / rope belt in the centre gap */
    if (dir === 'up') {
      cloth(c, cw.coat, x0, top - 1, w, hem - (top - 1) + 1, 1);
      dith(c, cw.coat.b, cw.coat.d, 15, top + 1, 2, hem - top - 1, 0);
      px(c, cw.coat.d, x0 + 1, hem, w - 2, 1);
    } else {
      var lw = 15 - x0, rw = (x0 + w) - 17;
      cloth(c, cw.coat, x0, top - 1, lw, hem - (top - 1) + 1, 0);
      cloth(c, cw.coat, 17, top - 1, rw, hem - (top - 1) + 1, 1);
    }
    /* rounded coat shoulders: clip the two top corners so the outline steps in */
    c.clearRect(x0, top - 1, 1, 1); c.clearRect(x0 + w - 1, top - 1, 1, 1);
    if (styleId === 'bilge') {
      /* ragged lapels, raw collar, patched cloth, rope sash */
      if (dir !== 'up') {
        px(c, cw.leather.b, 14, top, 1, 5); px(c, cw.leather.d, 17, top + 1, 1, 5);
        px(c, cw.leather.m, 14, top, 1, 1); px(c, cw.leather.b, 12, top - 1, 8, 1); px(c, cw.leather.m, 12, top - 1, 3, 1); px(c, cw.leather.d, 19, top, 1, 1);
      } else {
        px(c, cw.leather.b, 12, top - 1, 8, 1); px(c, cw.leather.m, 12, top - 1, 3, 1); px(c, cw.leather.d, 19, top - 1, 1, 1);
      }
      var p1x = x0 + 2, p1y = top + 4;
      px(c, cw.leather.b, p1x, p1y, 3, 3); px(c, cw.leather.m, p1x, p1y, 2, 1); px(c, cw.leather.d, p1x, p1y + 2, 3, 1);
      px(c, cw.trim.b, p1x, p1y, 1, 1); px(c, cw.trim.b, p1x + 2, p1y + 2, 1, 1);
      var p2x = x0 + w - 6, p2y = top + 8;
      px(c, cw.coat.m, p2x, p2y, 3, 3); px(c, cw.coat.h, p2x, p2y, 2, 1); px(c, cw.coat.d, p2x, p2y + 2, 3, 1);
      px(c, cw.trim.b, p2x, p2y + 2, 1, 1); px(c, cw.trim.b, p2x + 2, p2y, 1, 1);
      sashBand(c, 'bilge', cw, x0, w, top, mirror);
      sashKnot(c, 'bilge', cw, mirror ? x0 + 1 : x0 + w - 4, 22, dir);
      /* ragged hem notches and tails */
      for (var k = 0; k < w; k++) {
        if (dir === 'up' || k < 15 - x0 || k > 16 - x0 + (dir === 'up' ? 0 : 0)) {
          if (k % 3 === 2) c.clearRect(x0 + k, hem, 1, 1);
          else if (k % 3 === 0) px(c, cw.coat.d, x0 + k, hem + 1, 1, 1);
        }
      }
    } else {
      /* seadog: studded coat, raised collar, torn sash */
      cloth(c, cw.coat, 12, top - 2, 8, 2, 1);
      px(c, cw.coat.d, 12, top - 1, 8, 1); px(c, cw.coat.m, 12, top - 2, 4, 1);
      px(c, cw.stud.h, 13, top - 2, 1, 1); px(c, cw.stud.h, 18, top - 2, 1, 1);
      if (dir !== 'up') {
        px(c, cw.trim.b, 14, top, 1, hem - top); px(c, cw.trim.d, 17, top, 1, hem - top);
      }
      for (var sy = top + 2; sy <= hem - 3; sy += 3) {
        px(c, cw.stud.h, 14, sy, 1, 1); px(c, cw.coat.d, 14, sy + 1, 1, 1);
        px(c, cw.stud.b, 17, sy, 1, 1); px(c, cw.coat.d, 17, sy + 1, 1, 1);
      }
      for (var hx = x0 + 1; hx <= x0 + w - 2; hx += 3) {
        if (dir !== 'up' && (hx === 14 || hx === 17)) continue;
        px(c, cw.stud.b, hx, hem - 1, 1, 1);
      }
      px(c, cw.coat.d, x0 + 1, hem, w - 2, 1);
      sashBand(c, 'seadog', cw, x0, w, top, mirror);
      sashKnot(c, 'seadog', cw, mirror ? x0 + 1 : x0 + w - 4, 22, dir);
    }
  }

  function coatSide(c, styleId, cw, sf) {
    var x0 = sf.tx - 1, w = sf.tw + 2, top = sf.top, hem = styleId === 'bilge' ? 29 : 30;
    /* coat tail sweeping behind the profile */
    var tailR = { d: mix(cw.coat.d, COOL, 0.15), b: mix(cw.coat.b, cw.coat.d, 0.45), m: cw.coat.b, h: cw.coat.m };
    cloth(c, tailR, x0 - 3, 21, 5, hem - 21 + 2, 1);
    if (styleId === 'admiral') { px(c, cw.trim.b, x0 - 3, hem + 1, 5, 1); px(c, cw.trim.d, x0 - 3, hem + 1, 1, 1); }
    else if (styleId === 'seadog') { px(c, cw.stud.b, x0 - 2, hem, 1, 1); px(c, cw.coat.d, x0 - 3, hem + 1, 5, 1); }
    else { c.clearRect(x0 - 2, hem + 1, 1, 1); c.clearRect(x0 - 3, hem, 1, 1); }
    /* body */
    cloth(c, cw.coat, x0, top - 1, w, hem - (top - 1) + 1, 0);
    dith(c, cw.coat.b, cw.coat.d, x0 + 2, top + 4, 1, hem - top - 5, 0);
    px(c, cw.coat.d, x0 + w - 1, top + 2, 1, hem - top - 2);
    /* front sleeve on top */
    coatSleeve(c, styleId, cw, sf.armX - 1, sf.aw + 1, top, 1);
    if (styleId === 'admiral') {
      var wc = cw.id === 'ivory' ? cw.trim : cw.shirt;
      px(c, wc.b, x0 + w - 2, top + 2, 2, 5); px(c, wc.h, x0 + w - 3, top + 2, 1, 2); px(c, wc.d, x0 + w - 1, top + 4, 1, 3);
      var bx = x0 + w - 3;
      for (var bi = 0; bi < 3; bi++) { px(c, cw.brass.h, bx, top + 5 + bi * 3, 1, 1); px(c, cw.brass.d, bx, top + 6 + bi * 3, 1, 1); }
      px(c, cw.trim.b, x0, hem, w, 1); px(c, cw.trim.h, x0, hem, Math.max(2, w - 4), 1); px(c, cw.trim.d, x0 + w - 1, hem, 1, 1);
      cloth(c, cw.coat, 12, top - 2, 8, 2, 0);
      px(c, cw.trim.b, 12, top - 2, 8, 1); px(c, cw.trim.h, 13, top - 2, 4, 1);
      px(c, cw.sash.h, 19, top - 1, 2, 1);
      epaulet(c, cw, x0 + w - 4, top - 1);
    } else if (styleId === 'bilge') {
      px(c, cw.leather.b, 12, top - 1, 8, 1); px(c, cw.leather.m, 12, top - 1, 3, 1); px(c, cw.leather.d, 19, top, 1, 1);
      px(c, cw.leather.b, x0 - 1, 23, 3, 3); px(c, cw.leather.m, x0 - 1, 23, 2, 1); px(c, cw.leather.d, x0 + 1, 25, 1, 1);
      px(c, cw.coat.m, x0 + 2, top + 7, 3, 3); px(c, cw.coat.h, x0 + 2, top + 7, 2, 1); px(c, cw.coat.d, x0 + 2, top + 9, 3, 1);
      px(c, cw.trim.b, x0 + 2, top + 9, 1, 1); px(c, cw.trim.b, x0 + 4, top + 7, 1, 1);
      sashBand(c, 'bilge', cw, x0, w, top, false);
      sashKnot(c, 'bilge', cw, x0 + w - 4, 22, 'right');
      c.clearRect(x0 + 3, hem, 1, 1); px(c, cw.coat.d, x0 + 1, hem + 1, 1, 1);
    } else {
      cloth(c, cw.coat, 12, top - 2, 8, 2, 1);
      px(c, cw.coat.d, 12, top - 1, 8, 1); px(c, cw.coat.m, 12, top - 2, 4, 1);
      px(c, cw.stud.h, 14, top - 2, 1, 1); px(c, cw.stud.h, 18, top - 2, 1, 1);
      px(c, cw.trim.b, x0 + w - 2, top + 1, 1, hem - top - 1);
      for (var sy = top + 3; sy <= hem - 3; sy += 3) { px(c, cw.stud.h, x0 + w - 3, sy, 1, 1); px(c, cw.coat.d, x0 + w - 2, sy, 1, 1); }
      px(c, cw.coat.d, x0 + 1, hem, w - 2, 1);
      sashBand(c, 'seadog', cw, x0, w, top, false);
      sashKnot(c, 'seadog', cw, x0 + w - 4, 22, 'right');
    }
  }
  function drawCoatCell(c, styleId, cw, base, dir, f) {
    if (dir === 'right') coatSide(c, styleId, cw, SFITS[base.fit]);
    else coatFront(c, styleId, cw, FITS[base.fit], dir, f);
  }
/* ------------------------------------------------------------ outfit layer: hat (hideHair) */
  function hatBilge(c, cw, base, dir, f) {
    var ft = (dir === 'right' ? SFITS : FITS)[base.fit], top = ft.headT + HEAD_BOB[f] - 1;
    if (dir === 'right') {
      /* ragged tricorn in profile, point forward, bandana tails trailing behind */
      cloth(c, cw.hat, 12, top, 8, 2, 0);
      px(c, cw.hat.b, 8, top + 2, 18, 1); px(c, cw.hat.m, 8, top + 2, 6, 1); px(c, cw.hat.h, 9, top + 2, 2, 1); px(c, cw.hat.d, 22, top + 2, 4, 1);
      px(c, cw.hat.b, 7, top + 3, 20, 1); px(c, cw.hat.m, 7, top + 3, 4, 1); px(c, cw.hat.d, 21, top + 3, 6, 1);
      px(c, cw.hat.d, 9, top + 4, 14, 1); px(c, cw.hat.b, 9, top + 4, 6, 1);
      /* upturned back wing and forward point */
      px(c, cw.hat.b, 7, top + 1, 3, 3); px(c, cw.hat.m, 7, top + 1, 2, 1); px(c, cw.hat.d, 8, top + 3, 2, 1);
      px(c, cw.hat.b, 24, top + 1, 3, 3); px(c, cw.hat.m, 24, top + 1, 1, 1); px(c, cw.hat.d, 26, top + 2, 1, 2);
      c.clearRect(22, top + 3, 1, 1);
      /* bandana band + trailing tails */
      px(c, cw.cloth.d, 10, top + 3, 13, 1); px(c, cw.cloth.b, 11, top + 3, 5, 1);
      px(c, cw.cloth.b, 7, top + 3, 3, 2); px(c, cw.cloth.m, 7, top + 3, 2, 1); px(c, cw.cloth.d, 8, top + 4, 2, 1);
      px(c, cw.cloth.b, 5, top + 4, 2, 4); px(c, cw.cloth.d, 5, top + 7, 2, 1); px(c, cw.cloth.m, 5, top + 4, 1, 1);
      px(c, cw.cloth.b, 7, top + 5, 2, 3); px(c, cw.cloth.d, 7, top + 7, 2, 1);
      return;
    }
    /* crown, wide ragged brim with upturned corners */
    cloth(c, cw.hat, 11, top, 10, 2, 0);
    px(c, cw.leather.b, 14, top, 3, 2); px(c, cw.leather.m, 14, top, 2, 1); px(c, cw.trim.b, 14, top, 1, 1); px(c, cw.trim.b, 16, top + 1, 1, 1);
    px(c, cw.hat.b, 7, top + 2, 18, 1); px(c, cw.hat.m, 7, top + 2, 8, 1); px(c, cw.hat.h, 8, top + 2, 2, 1); px(c, cw.hat.d, 21, top + 2, 4, 1);
    px(c, cw.hat.b, 6, top + 3, 20, 1); px(c, cw.hat.m, 6, top + 3, 4, 1); px(c, cw.hat.d, 20, top + 3, 6, 1); px(c, cw.hat.d, 6, top + 3, 1, 1);
    px(c, cw.hat.d, 8, top + 4, 16, 1); px(c, cw.hat.b, 8, top + 4, 9, 1); px(c, cw.hat.d, 21, top + 4, 3, 1);
    px(c, cw.hat.b, 5, top + 1, 2, 3); px(c, cw.hat.m, 5, top + 1, 2, 1); px(c, cw.hat.d, 6, top + 3, 1, 1);
    px(c, cw.hat.b, 24, top + 1, 3, 3); px(c, cw.hat.m, 24, top + 1, 1, 1); px(c, cw.hat.d, 25, top + 2, 2, 2);
    c.clearRect(21, top + 3, 1, 1);
    /* bandana band across the brow, knot and ragged tails on the left */
    px(c, cw.cloth.d, 9, top + 4, 13, 1); px(c, cw.cloth.b, 9, top + 4, 8, 1); px(c, cw.cloth.m, 9, top + 4, 3, 1);
    px(c, cw.cloth.b, 7, top + 3, 3, 2); px(c, cw.cloth.m, 7, top + 3, 2, 1); px(c, cw.cloth.d, 8, top + 4, 2, 1);
    px(c, cw.cloth.b, 5, top + 4, 2, 4); px(c, cw.cloth.d, 5, top + 7, 2, 1); px(c, cw.cloth.m, 5, top + 4, 1, 1);
    px(c, cw.cloth.b, 7, top + 5, 2, 3); px(c, cw.cloth.d, 7, top + 7, 2, 1);
  }
  function hatAdmiral(c, cw, base, dir, f) {
    var ft = (dir === 'right' ? SFITS : FITS)[base.fit], top = ft.headT + HEAD_BOB[f] - 1;
    var pl = cw.plume;
    if (dir === 'right') {
      cloth(c, cw.hat, 12, top, 9, 2, 0);
      px(c, cw.hat.b, 10, top + 2, 17, 2); px(c, cw.hat.m, 10, top + 2, 6, 1); px(c, cw.hat.h, 11, top + 2, 2, 1); px(c, cw.hat.d, 21, top + 4, 6, 1);
      px(c, cw.hat.d, 12, top + 4, 10, 1);
      /* back wing and forward point */
      px(c, cw.hat.b, 7, top + 1, 4, 3); px(c, cw.hat.m, 7, top + 1, 2, 1); px(c, cw.hat.d, 8, top + 3, 3, 1);
      px(c, cw.hat.b, 25, top + 1, 3, 2); px(c, cw.hat.m, 25, top + 1, 1, 1); px(c, cw.hat.d, 26, top + 2, 2, 2);
      /* gold braid edge */
      px(c, cw.trim.b, 7, top + 3, 20, 1); px(c, cw.trim.h, 7, top + 3, 5, 1); px(c, cw.trim.d, 24, top + 3, 3, 1);
      /* cockade + plume trailing back */
      px(c, cw.gold.b, 19, top + 1, 3, 2); px(c, cw.gold.h, 19, top + 1, 2, 1); px(c, cw.trim.b, 20, top + 2, 1, 1);
      px(c, pl.h, 9, top, 3, 1); px(c, pl.m, 8, top + 1, 2, 1); px(c, pl.b, 7, top + 2, 2, 2); px(c, pl.d, 8, top + 4, 2, 1);
      px(c, pl.m, 10, top + 1, 2, 1); px(c, pl.b, 9, top + 2, 1, 2); px(c, pl.d, 9, top + 3, 2, 1);
      px(c, cw.gold.b, 11, top + 2, 2, 1);
      return;
    }
    /* plumed bicorne: wide crescent brim, raised side tips, gold braid */
    cloth(c, cw.hat, 10, top, 12, 2, 0);
    cloth(c, cw.hat, 6, top + 2, 20, 2, 1);
    px(c, cw.hat.d, 8, top + 4, 16, 1); px(c, cw.hat.b, 8, top + 4, 8, 1);
    px(c, cw.hat.b, 4, top + 1, 3, 3); px(c, cw.hat.m, 4, top + 1, 2, 1); px(c, cw.hat.h, 4, top + 1, 1, 1); px(c, cw.hat.d, 6, top + 3, 1, 1);
    px(c, cw.hat.b, 25, top + 1, 3, 3); px(c, cw.hat.m, 25, top + 1, 1, 1); px(c, cw.hat.d, 26, top + 2, 2, 2);
    px(c, cw.trim.b, 5, top + 3, 22, 1); px(c, cw.trim.h, 5, top + 3, 6, 1); px(c, cw.trim.d, 24, top + 3, 3, 1);
    /* cockade and sweeping plume on the right crown */
    px(c, cw.gold.b, 15, top + 1, 3, 2); px(c, cw.gold.h, 15, top + 1, 2, 1); px(c, cw.trim.b, 16, top + 2, 1, 1); px(c, cw.brass.h, 16, top + 1, 1, 1);
    px(c, pl.h, 22, top, 2, 1); px(c, pl.m, 21, top, 2, 1); px(c, pl.m, 24, top, 1, 2); px(c, pl.b, 25, top + 2, 1, 2); px(c, pl.d, 24, top + 4, 2, 1);
    px(c, pl.b, 22, top + 1, 2, 1); px(c, pl.d, 23, top + 2, 2, 2); px(c, pl.m, 23, top + 1, 1, 1);
    px(c, cw.gold.b, 20, top + 2, 2, 1); px(c, cw.gold.h, 20, top + 2, 1, 1);
  }
  function hatSeadog(c, cw, base, dir, f) {
    var ft = (dir === 'right' ? SFITS : FITS)[base.fit], top = ft.headT + HEAD_BOB[f] - 1;
    if (dir === 'right') {
      cloth(c, cw.hat, 12, top, 9, 2, 0);
      px(c, cw.hat.b, 8, top + 2, 19, 2); px(c, cw.hat.m, 8, top + 2, 6, 1); px(c, cw.hat.h, 9, top + 2, 2, 1); px(c, cw.hat.d, 22, top + 4, 5, 1);
      px(c, cw.hat.d, 10, top + 4, 12, 1);
      px(c, cw.hat.b, 6, top + 1, 4, 3); px(c, cw.hat.m, 6, top + 1, 2, 1); px(c, cw.hat.d, 8, top + 3, 2, 1);
      px(c, cw.hat.b, 25, top + 1, 3, 2); px(c, cw.hat.m, 25, top + 1, 1, 1); px(c, cw.hat.d, 26, top + 2, 2, 2);
      px(c, cw.hat.d, 9, top + 3, 18, 1); px(c, cw.hat.b, 9, top + 3, 8, 1);
      /* leather band + front-side buckle + studs */
      px(c, cw.trim.b, 12, top + 2, 10, 1); px(c, cw.trim.d, 19, top + 2, 3, 1);
      px(c, cw.brass.b, 19, top + 1, 3, 3); px(c, cw.brass.h, 19, top + 1, 2, 1); px(c, '#2a1a12', 20, top + 2, 1, 1); px(c, cw.brass.d, 21, top + 3, 1, 1);
      px(c, cw.stud.b, 10, top + 3, 1, 1); px(c, cw.stud.b, 15, top + 3, 1, 1); px(c, cw.stud.b, 24, top + 2, 1, 1);
      c.clearRect(8, top + 4, 1, 1);
      return;
    }
    /* buckled leather tricorn: wide brim, raised wings, heavy centre buckle */
    cloth(c, cw.hat, 11, top, 10, 2, 0);
    px(c, cw.hat.b, 6, top + 2, 20, 1); px(c, cw.hat.m, 7, top + 2, 7, 1); px(c, cw.hat.d, 21, top + 2, 4, 1);
    px(c, cw.hat.b, 5, top + 3, 22, 1); px(c, cw.hat.m, 5, top + 3, 4, 1); px(c, cw.hat.d, 21, top + 3, 6, 1);
    px(c, cw.hat.d, 8, top + 4, 16, 1); px(c, cw.hat.b, 8, top + 4, 8, 1); px(c, cw.hat.d, 21, top + 4, 3, 1);
    px(c, cw.hat.b, 4, top + 1, 3, 3); px(c, cw.hat.m, 4, top + 1, 2, 1); px(c, cw.hat.d, 6, top + 3, 1, 1);
    px(c, cw.hat.b, 25, top + 1, 3, 3); px(c, cw.hat.m, 25, top + 1, 1, 1); px(c, cw.hat.d, 26, top + 2, 2, 2);
    px(c, cw.trim.b, 8, top + 3, 17, 1); px(c, cw.trim.d, 22, top + 3, 3, 1);
    /* studs along the brim */
    px(c, cw.stud.b, 8, top + 2, 1, 1); px(c, cw.stud.b, 10, top + 3, 1, 1); px(c, cw.stud.b, 21, top + 2, 1, 1); px(c, cw.stud.b, 24, top + 3, 1, 1);
    /* large centre buckle */
    px(c, cw.brass.b, 14, top + 1, 5, 3); px(c, cw.brass.h, 14, top + 1, 2, 1); px(c, cw.brass.d, 18, top + 2, 1, 2);
    px(c, '#2a1a12', 15, top + 2, 3, 1); px(c, cw.brass.h, 16, top + 2, 1, 1);
    c.clearRect(24, top + 4, 1, 1);
  }
  function drawHatCell(c, styleId, cw, base, dir, f) {
    if (styleId === 'admiral') hatAdmiral(c, cw, base, dir, f);
    else if (styleId === 'seadog') hatSeadog(c, cw, base, dir, f);
    else hatBilge(c, cw, base, dir, f);
  }
/* ------------------------------------------------------------ offscreen 32x40 4-frame strip cache */
  var stripCache = {}, frameCache = {}, compCache = {};
  function newStrip() { var cv = document.createElement('canvas'); cv.width = CW * NF; cv.height = CH; return cv; }
  function cellPair() { var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; var g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return { cv: cv, g: g }; }
  function mirrorStrip(src) {
    var out = newStrip(), g = out.getContext('2d'); g.imageSmoothingEnabled = false;
    for (var f = 0; f < NF; f++) {
      g.save(); g.translate(f * CW + CW, 0); g.scale(-1, 1);
      g.drawImage(src, f * CW, 0, CW, CH, 0, 0, CW, CH);
      g.restore();
    }
    return out;
  }
  function normDir(dir) { return (dir === 'up' || dir === 'right' || dir === 'left') ? dir : 'down'; }
  function baseStrip(baseId, dir, hideHair, patch) {
    dir = normDir(dir);
    var key = 'b|' + baseId + '|' + dir + '|' + (hideHair ? 'h' : 'v') + '|' + (patch || '-');
    if (stripCache[key]) return stripCache[key];
    var strip;
    if (dir === 'left') strip = mirrorStrip(baseStrip(baseId, 'right', hideHair, patch));
    else {
      var base = BASE_BY_ID[baseId] || BASES[0];
      strip = newStrip(); var sg = strip.getContext('2d'); sg.imageSmoothingEnabled = false;
      for (var f = 0; f < NF; f++) {
        var cell = cellPair();
        drawBaseCell(cell.g, base, dir, f, !!hideHair, { patch: patch });
        outlineCell(cell.cv);
        var out = cellPair();
        contactShadow(out.g);
        out.g.drawImage(cell.cv, 0, 0);
        sg.drawImage(out.cv, f * CW, 0);
      }
    }
    stripCache[key] = strip; return strip;
  }
  function layerStrip(styleId, colorway, part, fitKey, dir) {
    dir = normDir(dir);
    var key = 'l|' + styleId + '|' + colorway + '|' + part + '|' + fitKey + '|' + dir;
    if (stripCache[key]) return stripCache[key];
    var st = STYLES[styleId], cw = st && st.cols[colorway];
    if (!cw) return null;
    var strip;
    if (dir === 'left') strip = mirrorStrip(layerStrip(styleId, colorway, part, fitKey, 'right'));
    else {
      var fk = String(fitKey || 'slim').split(':');
      var base = { fit: FITS[fk[0]] ? fk[0] : 'slim', peg: fk.indexOf('peg') >= 0 };
      strip = newStrip(); var sg = strip.getContext('2d'); sg.imageSmoothingEnabled = false;
      for (var f = 0; f < NF; f++) {
        var cell = cellPair();
        if (part === 'boots') drawBootsCell(cell.g, styleId, cw, base, dir, f);
        else if (part === 'coat') drawCoatCell(cell.g, styleId, cw, base, dir, f);
        else drawHatCell(cell.g, styleId, cw, base, dir, f);
        outlineCell(cell.cv);
        sg.drawImage(cell.cv, f * CW, 0);
      }
    }
    stripCache[key] = strip; return strip;
  }

  /* ------------------------------------------------------------ render & compose API */
  function renderLook(ctx, look, dir, frame) {
    dir = normDir(dir); frame = (((frame | 0) % NF) + NF) % NF;
    var base = BASE_BY_ID[look.baseId] || BASES[0];
    var bstrip = baseStrip(look.baseId, dir, look.hideHair, look.patch);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bstrip, frame * CW, 0, CW, CH, 0, 0, CW, CH);
    if (look.outfit) {
      var parts = ['boots', 'coat', 'hat'];
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        var fk = part === 'boots' ? (look.fit + (base.peg ? ':peg' : '')) : look.fit;
        var ls = layerStrip(look.style, look.colorway, part, fk, dir);
        if (ls) ctx.drawImage(ls, frame * CW, 0, CW, CH, 0, 0, CW, CH);
      }
    }
    ctx.restore();
    var pal = look.pal || {};
    if (pal.costume && LEGACY_OVERLAYS[pal.costume] && pal.costume !== 'admiral') {
      try { ctx.save(); ctx.imageSmoothingEnabled = false; LEGACY_OVERLAYS[pal.costume](ctx, dir, frame, pal); ctx.restore(); } catch (e) { }
    }
    return look;
  }
  function drawPirate(ctx, dir, frame, pal, opts) {
    if (!ctx) return false;
    var look = resolveLook(pal, opts);
    return renderLook(ctx, look, dir, frame);
  }
  function composeOpts(opts) {
    opts = opts || {};
    var pal = opts.pal || {};
    var o = { patch: opts.patch };
    if (opts.outfit !== undefined) o.outfit = opts.outfit;
    if (opts.base !== undefined) o.base = opts.base;
    return { look: resolveLook(pal, o), opts: opts };
  }
  function composeFrame(opts, dir, frame) {
    opts = opts || {}; dir = normDir(dir); frame = (((frame | 0) % NF) + NF) % NF;
    var co = composeOpts(opts), key = lookKey(co.look) + '|' + dir + '|' + frame;
    if (frameCache[key]) return frameCache[key];
    var cell = cellPair();
    renderLook(cell.g, co.look, dir, frame);
    frameCache[key] = cell.cv;
    return cell.cv;
  }
  function composeStrip(opts, dir) {
    opts = opts || {}; dir = normDir(dir);
    var co = composeOpts(opts), key = 'cs|' + lookKey(co.look) + '|' + dir;
    if (compCache[key]) return compCache[key];
    var strip = newStrip(), sg = strip.getContext('2d'); sg.imageSmoothingEnabled = false;
    for (var f = 0; f < NF; f++) sg.drawImage(composeFrame(opts, dir, f), f * CW, 0);
    compCache[key] = strip; return strip;
  }
  function drawLook(ctx, opts, dir, frame, x, y, scale) {
    if (!ctx) return;
    scale = scale || 1;
    var fr = composeFrame(opts, dir, frame);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fr, Math.round(x), Math.round(y), CW * scale, CH * scale);
    ctx.restore();
  }
/* ------------------------------------------------------------ legacy reward-set overlays (pal.costume) */
  var CX = 16;
  var BONE = ramp('#e8e0cc'), TEAL = ramp('#8fe8d8'), VIOLET = ramp('#5a2a8c'), AMBER = ramp('#f9a825');
  var GOLD = ramp('#e0a93a'), COPPER = ramp('#b87333'), MAGMA = ramp('#ff8a1c'), OBS = ramp('#241a30');
  var COBALT = ramp('#2f4f9a'), PIP = ramp('#7dff5a');

  function bone(c, dir, f, pal) {
    var coat = ramp(pal.coat2 || '#2a1a12'), rib = BONE;
    if (dir === 'down' || dir === 'up') {
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 3 : 22;
        px(c, INK, x0, 13, 8, 8); px(c, rib.d, x0 + 1, 14, 6, 6); px(c, rib.b, x0 + 1, 14, 6, 4); px(c, rib.h, x0 + 2, 14, 3, 1);
        px(c, INK, x0 + 1, 11, 2, 3); px(c, rib.b, x0 + 1, 11, 1, 2);
        px(c, INK, x0 + 4, 10, 2, 4); px(c, rib.b, x0 + 4, 10, 1, 3);
        px(c, INK, x0 + 6, 12, 2, 2); px(c, rib.b, x0 + 6, 12, 1, 2);
        px(c, INK, s < 0 ? x0 - 2 : x0 + 6, 15, 3, 3); px(c, rib.b, s < 0 ? x0 - 1 : x0 + 7, 15, 2, 2);
      });
      for (var i = 0; i < 3; i++) {
        px(c, coat.d, CX - 5, 15 + i * 2, 10, 1);
        px(c, rib.b, CX - 4, 15 + i * 2, 3, 1); px(c, rib.b, CX + 2, 15 + i * 2, 3, 1);
        px(c, rib.d, CX - 1, 15 + i * 2, 2, 1);
      }
      px(c, rib.b, CX - 1, 14, 2, 7); px(c, rib.h, CX - 1, 14, 1, 3);
    } else {
      px(c, INK, 20, 13, 8, 7); px(c, rib.d, 21, 14, 6, 5); px(c, rib.b, 21, 14, 6, 3);
      px(c, INK, 21, 9, 2, 5); px(c, rib.b, 21, 10, 1, 4);
      px(c, INK, 24, 10, 2, 4); px(c, rib.b, 24, 11, 1, 3);
      px(c, INK, 8, 15, 6, 6); px(c, rib.d, 9, 16, 4, 4);
      for (var j = 0; j < 3; j++) px(c, coat.d, 12, 16 + j * 2, 6, 1);
    }
    px(c, INK, CX - 3, 0, 6, 4); px(c, rib.d, CX - 2, 0, 4, 3); px(c, rib.b, CX - 2, 0, 3, 2);
    px(c, INK, CX - 2, 2, 1, 1); px(c, INK, CX + 1, 2, 1, 1); px(c, rib.d, CX - 1, 3, 2, 1);
    px(c, INK, CX - 5, 1, 2, 2); px(c, rib.b, CX - 5, 1, 1, 1);
    px(c, INK, CX + 3, 1, 2, 2); px(c, rib.b, CX + 4, 1, 1, 1);
  }
  function ember(c, dir, f, pal) {
    var plate = ramp(pal.coat2 || '#241a30'), hot = MAGMA, spark = ramp('#ffd166');
    if (dir === 'down' || dir === 'up') {
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 5 : 21;
        px(c, INK, x0, 14, 6, 7); px(c, plate.b, x0 + 1, 15, 4, 5); px(c, plate.m, x0 + 1, 15, 2, 2); px(c, INK, x0 + 1, 18, 4, 1);
      });
      [[11, 26], [12, 27], [12, 28], [13, 29], [17, 26], [18, 27], [18, 28], [19, 29], [15, 27], [16, 28]].forEach(function (p, i) { px(c, i % 3 ? hot.b : spark.b, p[0], p[1], 1, 1); });
      px(c, hot.d, CX - 4, 25, 3, 1); px(c, hot.d, CX + 2, 25, 3, 1);
      px(c, plate.d, CX - 1, 15, 2, 7); px(c, plate.m, CX - 1, 15, 1, 3);
      px(c, plate.m, CX - 5, 16, 4, 1); px(c, plate.m, CX + 2, 16, 4, 1);
      px(c, hot.b, CX - 1, 17, 1, 1); px(c, spark.b, CX - 1, 18, 1, 1); px(c, hot.b, CX - 2, 19, 1, 1);
    } else {
      px(c, INK, 20, 14, 7, 6); px(c, plate.b, 21, 15, 5, 4); px(c, plate.m, 21, 15, 2, 2);
      [[13, 26], [14, 27], [15, 28], [18, 26], [19, 27], [20, 28]].forEach(function (p, i) { px(c, i % 2 ? hot.b : spark.b, p[0], p[1], 1, 1); });
    }
    px(c, INK, CX - 7, 4, 15, 2); px(c, plate.d, CX - 7, 3, 15, 2);
    px(c, INK, CX - 5, 1, 11, 4); px(c, plate.b, CX - 4, 1, 9, 3); px(c, plate.m, CX - 3, 1, 4, 1); px(c, hot.d, CX - 8, 4, 17, 1);
    var tall = (f % 3) === 0, split = (f % 3) === 1;
    px(c, hot.d, CX - 3, 0, 2, tall ? 4 : 3); px(c, spark.b, CX - 3, 0, 1, tall ? 3 : 2);
    if (split) { px(c, hot.d, CX - 4, 0, 1, 2); px(c, hot.d, CX - 1, 0, 1, 3); }
    px(c, hot.d, CX + 1, 1, 2, tall ? 4 : 2); px(c, spark.b, CX + 2, 1, 1, 2);
    if (tall) { px(c, '#fff3b0', CX - 2, 0, 1, 1); px(c, '#fff3b0', CX + 2, 1, 1, 1); }
  }
  function kraken(c, dir, f, pal) {
    var hide = ramp(pal.coat || '#3a2154'), tent = ramp(pal.trim || '#9a6ae0');
    function sucker(x, y) { px(c, tent.d, x, y, 1, 1); }
    if (dir === 'down' || dir === 'up') {
      [[9, 13], [11, 14], [21, 13], [19, 14]].forEach(function (p, i) {
        px(c, INK, p[0], p[1], 3, 2); px(c, tent.b, p[0], p[1], 2, 1);
        px(c, tent.b, p[0] + (i < 2 ? 1 : -1), p[1] + 1, 2, 2); sucker(p[0] + (i < 2 ? 1 : 0), p[1] + 2);
      });
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 6 : 22;
        px(c, INK, x0, 21, 5, 4); px(c, tent.b, x0 + 1, 21, 3, 2); sucker(x0 + 2, 23);
      });
      px(c, BONE.d, CX - 6, 19, 2, 1); px(c, BONE.b, CX + 4, 17, 1, 1); px(c, BONE.d, CX + 5, 20, 1, 1);
    } else {
      px(c, INK, 19, 13, 5, 3); px(c, tent.b, 20, 13, 3, 2); sucker(20, 15);
      px(c, INK, 8, 13, 4, 2); px(c, tent.b, 9, 13, 2, 1);
      px(c, BONE.d, 14, 20, 1, 1); px(c, BONE.b, 18, 18, 1, 1);
    }
    px(c, INK, CX - 8, 1, 17, 6); px(c, hide.d, CX - 7, 2, 15, 4); px(c, hide.b, CX - 5, 1, 10, 4); px(c, hide.m, CX - 3, 1, 5, 2);
    px(c, INK, CX - 9, 5, 19, 2); px(c, tent.d, CX - 8, 6, 5, 1); px(c, tent.d, CX + 3, 6, 5, 1);
    if (dir !== 'up') {
      px(c, '#1c1024', CX - 4, 3, 9, 4); px(c, hide.d, CX - 4, 3, 9, 1);
      px(c, AMBER.b, CX - 3, 4, 2, 2); px(c, '#fff3b0', CX - 3, 4, 1, 1);
      px(c, AMBER.b, CX + 2, 4, 2, 2); px(c, '#fff3b0', CX + 2, 4, 1, 1);
      px(c, AMBER.d, CX - 1, 6, 3, 1);
    }
  }
  function spectral(c, dir, f, pal) {
    var clothR = ramp(pal.coat || '#2f6f6a');
    if (dir === 'down' || dir === 'up') {
      for (var x = 8; x < 25; x++) {
        var h = (x % 3 === 0) ? 3 : (x % 3 === 1) ? 1 : 2;
        px(c, INK, x, 29, 1, h); px(c, clothR.b, x, 29, 1, h - 1);
      }
      px(c, '#0d1a22', CX - 3, 28, 2, 2); px(c, '#0d1a22', CX + 3, 27, 2, 2);
      px(c, TEAL.b, 7, 15, 1, 9); px(c, TEAL.b, 24, 15, 1, 9);
      px(c, TEAL.d, 8, 14, 2, 1); px(c, TEAL.d, 22, 14, 2, 1);
      px(c, TEAL.m, 9, 16, 1, 3); px(c, TEAL.m, 22, 16, 1, 3);
    } else {
      px(c, TEAL.b, 23, 15, 1, 8); px(c, TEAL.b, 8, 16, 1, 7);
      for (var x2 = 12; x2 < 22; x2++) { var h2 = x2 % 2 ? 2 : 3; px(c, INK, x2, 29, 1, h2); px(c, clothR.b, x2, 29, 1, h2 - 1); }
    }
    px(c, INK, CX - 9, 3, 19, 3); px(c, clothR.d, CX - 8, 2, 17, 2); px(c, clothR.b, CX - 6, 1, 13, 2);
    px(c, INK, CX - 6, 0, 3, 2); px(c, INK, CX + 4, 0, 3, 2);
    px(c, TEAL.b, CX - 5, 1, 1, 1); px(c, TEAL.b, CX + 5, 1, 1, 1);
    px(c, '#0d1a22', CX - 2, 3, 1, 1); px(c, '#0d1a22', CX + 2, 3, 1, 1);
    var fy = (f % 3 === 1) ? -1 : 0;
    px(c, INK, CX + 7, 1 + fy, 2, 4); px(c, TEAL.b, CX + 8, 1 + fy, 1, 3); px(c, TEAL.m, CX + 8, 2 + fy, 1, 1);
    if (f % 3 === 1) px(c, TEAL.b, CX + 9, 1 + fy, 1, 1);
  }
  function admiral(c, dir, f, pal) {
    var navy = ramp(pal.coat || '#1b2f5a'), gold = GOLD;
    if (dir === 'down' || dir === 'up') {
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 5 : 21;
        px(c, INK, x0, 13, 7, 5); px(c, gold.d, x0 + 1, 14, 5, 2); px(c, gold.b, x0 + 1, 14, 4, 1); px(c, gold.m, x0 + 2, 14, 2, 1);
        px(c, INK, x0, 18, 7, 1);
        for (var i = 0; i < 4; i++) px(c, gold.d, x0 + 1 + (i * 1.6 | 0), 18, 1, 2 + (i % 2));
      });
      px(c, INK, CX - 6, 12, 12, 2); px(c, navy.b, CX - 5, 12, 10, 1);
      px(c, gold.b, CX + 3, 16, 1, 1); px(c, gold.b, CX + 3, 18, 1, 1); px(c, gold.b, CX + 3, 20, 1, 1);
    } else {
      px(c, INK, 20, 13, 7, 5); px(c, gold.b, 21, 14, 5, 1); px(c, gold.d, 20, 18, 6, 2);
      px(c, INK, CX - 6, 12, 12, 2); px(c, navy.b, CX - 5, 12, 10, 1);
    }
    px(c, INK, CX - 9, 3, 19, 3); px(c, navy.d, CX - 8, 2, 17, 2); px(c, navy.b, CX - 6, 1, 13, 2); px(c, gold.b, CX - 8, 4, 17, 1);
    px(c, INK, CX - 6, 0, 2, 2); px(c, INK, CX + 4, 0, 2, 2);
    var p = (f % 3);
    px(c, INK, CX - 9, 0, 4, 5); px(c, '#f4ecd8', CX - 8, 1 + p, 2, 3); px(c, '#ffffff', CX - 8, 1 + p, 1, 1); px(c, gold.b, CX - 8, 4, 2, 1);
  }
  function vault(c, dir, f, pal) {
    var blue = ramp('#2f4f9a'), gold = GOLD;
    px(c, INK, CX - 7, 2, 15, 6); px(c, blue.d, CX - 6, 3, 13, 4); px(c, blue.b, CX - 5, 2, 11, 3); px(c, blue.m, CX - 4, 2, 4, 1); px(c, INK, CX - 6, 7, 13, 1);
    if (dir !== 'up') {
      px(c, INK, CX - 5, 8, 11, 3); px(c, AMBER.b, CX - 4, 8, 9, 2); px(c, AMBER.m, CX - 4, 8, 9, 1); px(c, '#fff3b0', CX - 3, 8, 2, 1); px(c, '#5a3a06', CX, 9, 1, 1);
    }
    [-1, 1].forEach(function (s) {
      var x0 = s < 0 ? 5 : 21;
      px(c, INK, x0, 14, 6, 6); px(c, blue.b, x0 + 1, 15, 4, 4); px(c, gold.b, x0 + 1, 15, 4, 1); px(c, blue.m, x0 + 1, 16, 2, 2);
    });
    px(c, gold.d, CX - 5, 15, 1, 7); px(c, gold.d, CX + 4, 15, 1, 7); px(c, blue.d, CX - 1, 15, 2, 8);
    if (dir === 'down' || dir === 'up') {
      px(c, INK, 22, 21, 5, 4); px(c, blue.d, 23, 22, 3, 2); px(c, PIP.b, 24, 22, 1, 1); px(c, '#baffa8', 23, 22, 1, 1);
      px(c, INK, 6, 21, 5, 4); px(c, blue.d, 7, 22, 3, 2); px(c, gold.d, 8, 22, 1, 1);
    } else {
      px(c, INK, 22, 21, 5, 4); px(c, blue.d, 23, 22, 3, 2); px(c, PIP.b, 24, 22, 2, 1); px(c, '#baffa8', 24, 22, 1, 1);
    }
  }
  function still(c, dir, f, pal) {
    var char = ramp('#3a2418'), cop = COPPER;
    if (dir === 'down' || dir === 'up') {
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 4 : 21;
        px(c, INK, x0, 13, 7, 7); px(c, char.b, x0 + 1, 14, 5, 5); px(c, char.m, x0 + 1, 14, 2, 5);
        px(c, cop.b, x0 + 1, 15, 5, 1); px(c, cop.b, x0 + 1, 17, 5, 1);
        px(c, INK, x0 + 2, 12, 3, 2); px(c, char.b, x0 + 3, 12, 1, 1);
      });
      px(c, char.d, CX - 5, 15, 1, 8); px(c, char.d, CX + 4, 15, 1, 8); px(c, cop.d, CX - 2, 22, 4, 1);
    } else {
      px(c, INK, 20, 13, 7, 7); px(c, char.b, 21, 14, 5, 5); px(c, char.m, 21, 14, 2, 5); px(c, cop.b, 21, 15, 5, 1); px(c, cop.b, 21, 17, 5, 1);
    }
    px(c, INK, CX - 7, 2, 15, 5); px(c, cop.d, CX - 6, 3, 13, 3); px(c, cop.b, CX - 5, 2, 10, 3); px(c, cop.m, CX - 4, 2, 4, 1); px(c, cop.h, CX - 3, 2, 2, 1);
    px(c, INK, CX + 5, 1, 4, 3); px(c, cop.b, CX + 6, 1, 2, 2); px(c, cop.d, CX + 8, 2, 1, 1);
    if ((f % 3) === 0) px(c, cop.m, CX + 9, 3, 1, 1);
    px(c, cop.d, CX - 5, 4, 1, 1); px(c, cop.d, CX + 4, 4, 1, 1);
  }

  var LEGACY_OVERLAYS = { bone: bone, ember: ember, kraken: kraken, spectral: spectral, admiral: admiral, vault: vault, still: still };
  function drawLegacy(ctx, dir, frame, pal) {
    if (!ctx || !pal || !pal.costume) return false;
    var fn = LEGACY_OVERLAYS[pal.costume];
    if (!fn) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    fn(ctx, normDir(dir), frame | 0, pal);
    ctx.restore();
    return true;
  }

  /* ------------------------------------------------------------ shipboard deck captain (14x18, bow-left)
     True vessel proportion: about 0.44x of the 32x40 walking sprite (hull master cell is 192x144).
     A rounded 7px head with a full face, layered hair, a proper hat and grounded contact shadow
     so the helmsman reads cleanly at 1x and zoomed on the stern deck. */
  var deckCache = {};
  function deckCaptain(pal) {
    pal = pal || {};
    var look = resolveLook(pal, {});
    var base = (look && look.base) || BASE_BY_ID[pal.base] || BASES[0];
    var op = look && look.outfit ? paletteFor(look.outfit) : null;
    var key = [base.id, base.skin, base.hair, base.hairStyle, base.beard, base.headband || '', look ? (look.outfit || 'rags') : 'rags', pal.patch || ''].join('|');
    if (deckCache[key]) return deckCache[key];
    var cv = document.createElement('canvas'); cv.width = 14; cv.height = 18;
    var c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    var skin = ramp(base.skin || '#d9a171'), hair = ramp(base.hair || '#3c2a1c');
    var style = op ? op.style : 'rags';
    var coat = op ? ramp(op.coat) : LINEN;
    var trim = op ? ramp(op.trim || '#d4a84f') : ROPE;
    var hat = op ? ramp(op.hat || '#4a2c1c') : hair;
    var shirt = op ? ramp(op.shirt || '#c8b68c') : LINEN;
    var boot = style === 'rags' ? WRAP : ramp(op.boot || '#3a241a');
    function P(col, x, y, w, h) { px(c, col, x, y, w === undefined ? 1 : w, h === undefined ? 1 : h); }

    /* grounded contact shadow on the deck (soft 2-row footprint) */
    P('rgba(20,14,10,0.52)', 2, 15, 10, 2); P('rgba(20,14,10,0.34)', 1, 16, 12, 1);

    /* legs and boots: 3px each, front (bow-side) leg slightly forward */
    P(INK, 4, 10, 3, 6); P(INK, 8, 10, 3, 6);
    P(boot.b, 5, 11, 2, 4); P(boot.d, 6, 11, 1, 4); P(boot.m, 5, 11, 1, 2);
    P(boot.b, 8, 11, 2, 4); P(boot.d, 9, 11, 1, 4); P(boot.m, 8, 11, 1, 2);
    if (style !== 'rags') { P(boot.m, 4, 13, 2, 1); P(boot.b, 4, 14, 2, 1); P(boot.m, 8, 13, 2, 1); P(boot.b, 8, 14, 1, 1); }
    else { P(boot.b, 4, 14, 2, 1); P(boot.b, 8, 14, 2, 1); }
    P(boot.d, 4, 15, 2, 1); P(boot.d, 8, 15, 2, 1);

    /* torso: 8px shoulders tapering into the coat, back tail swept aft */
    if (style === 'rags') {
      P(INK, 3, 7, 8, 6); P(LINEN.b, 4, 7, 6, 5);
      P(LINEN.m, 4, 7, 4, 1); P(LINEN.h, 4, 7, 1, 1); P(LINEN.d, 8, 8, 2, 4);
      dith(c, LINEN.b, LINEN.d, 6, 9, 2, 3, 0);
      P(ROPE.b, 4, 11, 6, 1); P(ROPE.d, 7, 11, 3, 1); P(ROPE.h, 4, 11, 1, 1);
    } else {
      P(INK, 2, 6, 10, 8); P(coat.b, 3, 7, 7, 6); P(coat.m, 3, 7, 5, 1); P(coat.h, 3, 7, 1, 1);
      P(coat.d, 8, 8, 2, 5); dith(c, coat.b, coat.d, 6, 9, 2, 3, 1);
      P(coat.b, 10, 10, 2, 4); P(coat.d, 11, 11, 1, 3); P(INK, 10, 14, 2, 1);
      if (style === 'admiral') {
        P(shirt.b, 6, 7, 2, 5); P(shirt.h, 6, 7, 1, 2); P(shirt.d, 7, 9, 1, 3);
        P(trim.b, 5, 7, 1, 5); P(trim.d, 8, 7, 1, 5); P(trim.h, 5, 7, 1, 1);
        P(trim.b, 3, 8, 2, 1); P(trim.b, 8, 8, 2, 1); P(trim.h, 3, 8, 1, 1); P(trim.b, 3, 9, 1, 1); P(trim.b, 9, 9, 1, 1);
        P(trim.b, 4, 12, 6, 1); P(trim.d, 8, 12, 2, 1); P('#e0b04a', 6, 9, 1, 1);
      } else if (style === 'seadog') {
        P(shirt.b, 6, 8, 2, 4); P(shirt.d, 7, 9, 1, 3);
        P(trim.b, 5, 7, 1, 5); P(trim.d, 8, 7, 1, 5);
        P(trim.h, 5, 8, 1, 1); P(trim.h, 8, 8, 1, 1); P(trim.h, 5, 10, 1, 1); P(trim.h, 8, 10, 1, 1);
        var sashR = ramp(op.sash || '#3a2420');
        P(sashR.b, 4, 10, 1, 2); P(sashR.m, 5, 11, 2, 1); P(coat.d, 4, 12, 4, 1);
      } else {
        P(shirt.b, 6, 8, 2, 4); P(shirt.m, 6, 8, 1, 2); P(shirt.d, 7, 9, 1, 3);
        P(mix(coat.b, WARM, 0.35), 4, 9, 2, 2); P(coat.d, 4, 11, 2, 1);
        P(trim.b, 3, 11, 8, 1); P(trim.m, 3, 11, 2, 1); P(trim.d, 9, 11, 2, 1);
        P(trim.b, 9, 11, 2, 2); P(trim.d, 10, 13, 1, 1);
      }
    }

    /* visible arm reaching aft to the wheel rim */
    if (style === 'rags') {
      P(INK, 9, 8, 4, 2); P(INK, 10, 9, 2, 3);
      P(LINEN.b, 10, 8, 2, 1); P(LINEN.m, 10, 8, 1, 1); P(skin.b, 11, 9, 1, 2); P(skin.d, 11, 11, 1, 1);
    } else {
      P(coat.b, 9, 8, 2, 1); P(coat.d, 10, 8, 1, 2);
      P(coat.b, 10, 9, 2, 2); P(coat.d, 11, 10, 1, 1); P(trim.b, 10, 10, 1, 1); P(trim.d, 11, 10, 1, 1);
      P(skin.b, 11, 11, 2, 1); P(skin.d, 12, 11, 1, 1); P(skin.m, 11, 11, 1, 1);
    }

    /* rounded profile head facing bow-left: crown row 1, brow 3, nose tip 4..5, chin 6 */
    P(skin.d, 5, 6, 3, 2); P(skin.b, 6, 6, 2, 1);
    P(skin.b, 4, 1, 4, 1); P(skin.b, 3, 2, 6, 4); P(skin.b, 3, 6, 5, 1);
    P(skin.m, 3, 2, 2, 1); P(skin.h, 3, 2, 1, 1);
    P(skin.b, 2, 4, 1, 2); P(skin.h, 2, 4, 1, 1); P(skin.d, 2, 6, 1, 1);
    P(skin.d, 3, 6, 1, 1); P(skin.m, 4, 6, 2, 1);
    P(skin.d, 8, 3, 1, 2);
    /* hair volume at the back and crown, layered ramp */
    P(hair.b, 7, 2, 2, 4); P(hair.m, 7, 2, 1, 2); P(hair.d, 8, 4, 1, 2); P(hair.d, 7, 5, 1, 1);
    if (base.hairStyle === 'balding') { P(skin.h, 4, 1, 3, 1); P(skin.m, 3, 1, 3, 1); P(hair.b, 4, 1, 1, 2); P(hair.d, 8, 3, 1, 3); }
    else if (base.hairStyle === 'pony') { P(hair.b, 8, 3, 2, 3); P(hair.m, 8, 3, 1, 1); P(hair.d, 9, 5, 1, 2); }
    else if (base.hairStyle === 'messy') { P(hair.b, 4, 0, 2, 1); P(hair.m, 4, 0, 1, 1); P(hair.b, 7, 0, 2, 1); }
    else if (base.hairStyle === 'stubble') { P(hair.b, 4, 1, 4, 1); P(hair.m, 4, 1, 2, 1); }
    /* face: brow, eye, cheek, mouth, beard */
    P(hair.d, 3, 3, 3, 1);
    P('#f4ecd8', 4, 4, 2, 1); P('#2a1a12', 4, 4, 1, 1); P('#fff7e2', 5, 4, 1, 1);
    P(skin.d, 4, 5, 2, 1); P(skin.m, 5, 5, 2, 1);
    if (base.beard === 'full' || base.beard === 'grey' || base.beard === 'stubble') {
      var br = ramp(base.beardCol || base.hair);
      P(br.b, 2, 5, 2, 2); P(br.m, 2, 5, 1, 1); P(br.b, 3, 6, 4, 2); P(br.d, 6, 6, 2, 2); P(br.b, 4, 7, 3, 1); P(br.d, 6, 7, 1, 1);
      if (base.beard === 'grey') { P(br.h, 3, 6, 1, 1); P(br.b, 5, 8, 2, 1); P(br.d, 6, 8, 1, 1); }
    }
    if (base.headband && style === 'rags') {
      var hb = ramp(base.headband);
      P(hb.b, 3, 2, 5, 1); P(hb.m, 3, 2, 2, 1); P(hb.d, 7, 2, 1, 1); P(hb.b, 8, 3, 1, 2); P(hb.d, 8, 5, 1, 1);
    }
    if (pal.patch) {
      P(INK, 3, 3, 3, 1); P(String(pal.patch).charAt(0) === '#' ? pal.patch : '#2b1c14', 4, 3, 1, 2);
    }

    /* hat: plumed bicorne, buckled tricorn or bandana tricorn; rags stay bare-headed */
    if (style === 'admiral') {
      P(INK, 0, 1, 3, 2); P(INK, 10, 1, 3, 2); P(INK, 1, 2, 11, 2);
      P(hat.b, 2, 2, 8, 1); P(hat.m, 2, 2, 4, 1); P(hat.h, 2, 2, 1, 1); P(hat.d, 8, 2, 2, 1);
      P(INK, 3, 0, 7, 2); P(hat.b, 4, 0, 5, 2); P(hat.m, 4, 0, 2, 1); P(hat.h, 4, 0, 1, 1); P(hat.d, 8, 1, 1, 1);
      P(hat.b, 1, 1, 2, 1); P(hat.m, 1, 1, 1, 1); P(hat.d, 10, 1, 2, 1);
      P(trim.b, 2, 2, 8, 1); P(trim.h, 2, 2, 3, 1); P(trim.d, 8, 2, 2, 1);
      P('#e0b04a', 4, 0, 2, 1); P(trim.b, 5, 0, 1, 1);
      var pl = ramp('#f2e8cf');
      P(pl.h, 10, 0, 2, 1); P(pl.m, 11, 1, 2, 1); P(pl.b, 12, 2, 1, 2); P(pl.d, 12, 4, 1, 1);
    } else if (style === 'seadog') {
      P(INK, 0, 1, 3, 2); P(INK, 10, 1, 3, 2); P(INK, 1, 2, 11, 2);
      P(hat.b, 2, 2, 8, 1); P(hat.m, 2, 2, 4, 1); P(hat.h, 2, 2, 1, 1); P(hat.d, 8, 2, 2, 1);
      P(INK, 3, 0, 7, 2); P(hat.b, 4, 0, 5, 2); P(hat.m, 4, 0, 2, 1); P(hat.h, 4, 0, 1, 1); P(hat.d, 8, 1, 1, 1);
      P(hat.b, 1, 1, 2, 1); P(hat.m, 1, 1, 1, 1); P(hat.d, 10, 1, 2, 1);
      P(trim.b, 2, 2, 8, 1); P(trim.h, 2, 2, 2, 1); P(trim.d, 8, 2, 2, 1);
      P('#e0b04a', 4, 1, 3, 2); P('#f1d27e', 4, 1, 2, 1); P('#2a1a12', 5, 2, 1, 1);
    } else if (style === 'bilge') {
      P(INK, 0, 1, 3, 2); P(INK, 10, 1, 3, 2); P(INK, 1, 2, 11, 2);
      P(hat.b, 2, 2, 8, 1); P(hat.m, 2, 2, 4, 1); P(hat.h, 2, 2, 1, 1); P(hat.d, 8, 2, 2, 1);
      P(INK, 3, 0, 7, 2); P(hat.b, 4, 0, 5, 2); P(hat.m, 4, 0, 2, 1); P(hat.d, 8, 1, 1, 1);
      P(hat.b, 1, 1, 2, 1); P(hat.m, 1, 1, 1, 1); P(hat.d, 10, 1, 2, 1);
      var cl = ramp(op.cloth || '#b4552a');
      P(cl.b, 2, 3, 8, 1); P(cl.m, 2, 3, 4, 1); P(cl.d, 8, 3, 2, 1);
      P(cl.b, 9, 3, 2, 1); P(cl.d, 10, 4, 2, 2); P(cl.b, 11, 6, 1, 1);
      P(hat.d, 3, 2, 6, 1); P(trim.b, 4, 1, 3, 1);
    }
    outlineDeck(cv);
    deckCache[key] = cv;
    return cv;
  }
  /* warm-umber 1px outline around the solid body only (skips the shadow rows) */
  function outlineDeck(cv) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height;
    var im = g.getImageData(0, 0, W, H), d = im.data;
    function solid(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? false : d[(y * W + x) * 4 + 3] > 200; }
    var pts = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] === 0 && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) pts.push(x, y);
    }
    g.fillStyle = INK;
    for (var i = 0; i < pts.length; i += 2) g.fillRect(pts[i], pts[i + 1], 1, 1);
  }

  window.Costume = {
    version: 'modular-1',
    INK: INK, SHADOW: SHADOW, BOUNCE: BOUNCE, HEAD_BOB: HEAD_BOB.slice(),
    CELL_W: CW, CELL_H: CH, FRAMES: NF,
    bases: BASES, styles: STYLES, styleOrder: STYLE_ORDER, outfits: OUTFITS, parts: ['boots', 'coat', 'hat'],
    sets: Object.keys(LEGACY_OVERLAYS),
    resolveLook: resolveLook, outfitFor: outfitFor, baseForLook: baseForLook, outfitMeta: outfitMeta, paletteFor: paletteFor,
    baseStrip: baseStrip, layerStrip: layerStrip,
    drawPirate: drawPirate, drawLook: drawLook,
    deckCaptain: deckCaptain,
    composeFrame: composeFrame, composeStrip: composeStrip,
    cacheInfo: function () {
      var strips = 0, frames = 0;
      for (var k in stripCache) strips++;
      for (var k2 in frameCache) frames++;
      return { strips: strips, frames: frames };
    },
    draw: drawLegacy
  };
})();
