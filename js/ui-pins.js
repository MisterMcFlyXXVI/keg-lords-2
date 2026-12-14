/* Keg Lords — 16x16 GBA hotspot pins. Flat pixel rects only, one dark outline, a 2-frame bob. */
(function () {
  'use strict';
  var PAL = {
    K: '#17120e', W: '#f8f2dc', G: '#f2b63c', Y: '#a86b1c', C: '#ffe6a6',
    B: '#8a5a2b', D: '#4b2e15', R: '#c1121f', T: '#48cae4', S: '#b9c4cc',
    P: '#5b2383', V: '#b26bff', N: '#254b8a', E: '#6fa8ff', L: '#7ec850', X: '#ff4d5a'
  };
  var M = {
    anchor: [
      '................',
      '......KKKK......',
      '.....KSSSSK.....',
      '.....KSKKSK.....',
      '.....KSKKSK.....',
      '......KSSK......',
      '...KKKKSSKKKK...',
      '..KGGGKSSKGGGK..',
      '..KGGGKSSKGGGK..',
      '...KKKKSSKKKK...',
      '......KSSK......',
      '.....KSSSSK.....',
      '....KGGKSSKGGK..',
      '....KGGKSSKGGK..',
      '.....KKKKKKKK...',
      '................'
    ],
    tankards: [
      '................',
      '...KKKK..KKKK...',
      '..KWWWWKKWWWWK..',
      '..KWCWWKKWWCWK..',
      '..KWWWWKKWWWWK..',
      '..KGGGGKKGGGGK..',
      '.KGGGGGGGGGGGGK.',
      '.KGKGGGGGGGGKGK.',
      '.KGKGGGGGGGGKGK.',
      '.KGGGGGGGGGGGGK.',
      '..KGGGGKKGGGGK..',
      '..KGGGGKKGGGGK..',
      '...KKKKK..KKKK..',
      '................',
      '................',
      '................'
    ],
    chest: [
      '................',
      '....KKKKKKKK....',
      '...KGGGGGGGGK...',
      '...KGGCGGGGGK...',
      '...KGGGGGGGGK...',
      '...KKKKKKKKKK...',
      '...KBBBBBBBBK...',
      '...KBYYBBYYBK...',
      '...KBYGKKGYBK...',
      '...KBYYBBYYBK...',
      '...KBBBBBBBBK...',
      '...KKKKKKKKKK...',
      '................',
      '.....KKKKKK.....',
      '.....KGGGGK.....',
      '......KKKK......'
    ],
    skull: [
      '................',
      '.....KKKKKK.....',
      '....KVVVVVVK....',
      '...KVVVVVVVVK...',
      '...KVWWVVWWVK...',
      '...KVWPVVPWVK...',
      '...KVWWVVWWVK...',
      '....KVWPPWVK....',
      '....KVVVVVVK....',
      '....KVKVKVKVK...',
      '.....KKKKKKK....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    crate: [
      '................',
      '...KKKKKKKKKK...',
      '...KBBBBBBBBK...',
      '...KBKBBBBKBK...',
      '...KBBKBBKBBK...',
      '...KBBBKKBBBK...',
      '...KBBKBBKBBK...',
      '...KBKBBBBKBK...',
      '...KBBBBBBBBK...',
      '...KKKKKKKKKK...',
      '..KKKK..........',
      '..KGGKK.........',
      '...KGGKK........',
      '....KGGKK.......',
      '.....KGGKK......',
      '......KKKK......'
    ],
    cutlass: [
      '................',
      '..KK........KK..',
      '.KWSK......KWSK.',
      '.KWSK......KWSK.',
      '..KWSK....KWSK..',
      '...KWSK..KWSK...',
      '....KWSKWSK.....',
      '.....KWWWK......',
      '....KKGGGKK.....',
      '...KGGGKGGGK....',
      '..KGGK...KGGK...',
      '..KKK.....KKK...',
      '................',
      '................',
      '................',
      '................'
    ],
    banner: [
      '................',
      '.......KK.......',
      '.......KK.......',
      '....KKKKKKKK....',
      '...KNNNNNNNNK...',
      '...KNCWWNNNNK...',
      '...KNCWWNNNNK...',
      '...KNNNNNNNNK...',
      '...KNNGGGNNNK...',
      '...KNNGGGNNNK...',
      '...KNNNNNNNNK...',
      '...KNNNNNNNNK...',
      '....KKKKKKKK....',
      '.......KKK......',
      '.......KK.......',
      '................'
    ],
    quest: [
      '................',
      '..KKKKKKKKKKKK..',
      '..KCCCCCCCCCCK..',
      '..KCCXCCCCXCCK..',
      '..KCCCXCCXCCCK..',
      '..KCCCCXXCCCCK..',
      '..KCCCXCCXCCCK..',
      '..KCCXCCCCXCCK..',
      '..KCCCCCCCCCCK..',
      '..KKKKKKKKKKKK..',
      '...........KKK..',
      '..........KBBK..',
      '.........KBBK...',
      '........KBBK....',
      '.......KSSK.....',
      '......KKKKK.....'
    ],
    key: [
      '................',
      '....KKKK........',
      '...KGGGGK.......',
      '..KGGKKGGK......',
      '..KGK..KGK......',
      '..KGGKKGGK......',
      '...KGGGGK.......',
      '....KGGK........',
      '....KGGK........',
      '....KGGK........',
      '....KGGKKK......',
      '....KGGKGK......',
      '....KGGKKK......',
      '....KGGK........',
      '....KKKK........',
      '................'
    ]
  };
  /* keep only rows that exist: every matrix is 16x16 in the source above */
  var IDS = ['anchor', 'tankards', 'chest', 'skull', 'crate', 'cutlass', 'banner', 'quest', 'key'];
  function hash(id) {
    var h = 0;
    for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 1023;
    return h;
  }
  /* one 16x16 sheet, nine frames, no per-pixel drawing on the hot path */
  var sheet = null, loaded = false;
  if (typeof Image !== 'undefined') {
    sheet = new Image();
    sheet.onload = function () { loaded = true; };
    sheet.onerror = function () { loaded = false; };
    sheet.src = 'assets/ui-pins.png';
  }
  function draw(ctx, id, x, y, t) {
    var rows = M[id] || M.anchor;
    x = Math.round(x); y = Math.round(y);
    var bob = ((Math.floor((t || 0) * 2) + hash(id)) % 2) ? 0 : -1;
    var top = y + bob;
    /* 1px contact shadow under the pin tip */
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 5, y + 17, 6, 2);
    ctx.restore();
    var idx = IDS.indexOf(id);
    if (loaded && sheet && idx >= 0) {
      ctx.drawImage(sheet, idx * 16, 0, 16, 16, x, top, 16, 16);
      return;
    }
    /* matrix fallback: every filled pixel stamps its 8 neighbours in ink first */
    ctx.fillStyle = PAL.K;
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < 16; c++) {
        if (rows[r].charAt(c) === '.') continue;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          ctx.fillRect(x + c + dx, top + r + dy, 1, 1);
        }
      }
    }
    /* flat colour pass */
    for (var rr = 0; rr < rows.length; rr++) {
      var row = rows[rr];
      for (var cc = 0; cc < 16; cc++) {
        var ch = row.charAt(cc);
        if (ch === '.') continue;
        ctx.fillStyle = PAL[ch] || PAL.W;
        ctx.fillRect(x + cc, top + rr, 1, 1);
      }
    }
  }
  window.Pins = { IDS: IDS, PAL: PAL, M: M, TIP: 17, draw: draw, loaded: function () { return loaded; }, sheet: function () { return sheet; } };
})();
