/* Screens — dual-economy UI: shops, tavern ledger, tally, voyage table, crew and deck.
   Every surface is a 1px-outlined GBA plaque: 4-tone ramps, ordered dither, brass studs,
   carved timber rows and a baked iron skull-and-chain reset frame. No translucent structure. */
(function () {
  'use strict';

  var W = 480, H = 320;
  var CATS = ['SHIPWRIGHT', 'CLOTHIER', 'EQUIPMENT'];
  var CATKEY = ['shipwright', 'clothier', 'equipment'];
  var TIER_NAME = ['CASTAWAY', 'SEAFARER', 'MARAUDER', 'CAPTAIN'];

  function gold() { return Crew.personal(); }
  function hoard() { return Crew.hoard(); }
  function me() { return Crew.me(); }

  /* ---------------------------------------------------------------- pixel UI kit */
  var PAL = {
    wood:  { o: '#10141f', d: '#2a160c', b: '#5a3418', m: '#8a5428', h: '#c08a4a', k: '#c9a227' },
    amber: { o: '#10141f', d: '#2a1a08', b: '#5a3a12', m: '#9a6a1e', h: '#e0ad4a', k: '#f9c74f' },
    dark:  { o: '#10141f', d: '#0a1218', b: '#16222c', m: '#24343f', h: '#4a7a8c', k: '#90e0ef' },
    green: { o: '#10141f', d: '#0d2418', b: '#164a2c', m: '#2a7d4f', h: '#6ad19a', k: '#52b788' },
    red:   { o: '#10141f', d: '#2a0608', b: '#6a0d12', m: '#a4161a', h: '#e8453c', k: '#f9c74f' },
    iron:  { o: '#0b0705', d: '#1a1410', b: '#2c2118', m: '#4a3828', h: '#7a6048', k: '#a8761a' },
    parch: { o: '#1b1410', d: '#a8905e', b: '#dcc794', m: '#e8d5a7', h: '#f2e3bf', k: '#a9743f' }
  };

  function rr(ctx, col, x, y, w, h) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function px(ctx, col, x, y) { rr(ctx, col, x, y, 1, 1); }
  /* ordered checker dither between two solid tones */
  function dith(ctx, x, y, w, h, a, b, ph) {
    x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      ctx.fillStyle = ((i + j + (ph || 0)) & 1) ? b : a;
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
  function stud(ctx, x, y) {
    px(ctx, '#1b1410', x - 1, y - 1); rr(ctx, '#1b1410', x - 1, y, 3, 1); rr(ctx, '#1b1410', x, y + 1, 3, 1);
    px(ctx, '#c9a227', x, y); px(ctx, '#fff6d8', x, y);
    px(ctx, '#8a6a14', x + 1, y); px(ctx, '#8a6a14', x, y + 1);
  }
  /* a carved timber/navy plaque. kind picks the ramp; on adds a brass keyline. */
  function plate(ctx, x, y, w, h, kind, on) {
    var P = PAL[kind] || PAL.wood;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    rr(ctx, P.o, x - 1, y - 1, w + 2, h + 2);
    rr(ctx, P.d, x, y, w, h);
    rr(ctx, P.b, x + 1, y + 1, w - 2, h - 2);
    /* plank seams + grain drift, so each row reads as carved timber, not a box */
    for (var py = y + 1; py < y + h - 2; py += 6) rr(ctx, P.d, x + 1, py + 5, w - 2, 1);
    for (var gx = x + 6; gx < x + w - 4; gx += 13) {
      var gy = y + 2 + ((gx * 7) % Math.max(1, h - 5));
      rr(ctx, P.d, gx, gy, 3 + (gx % 4), 1);
    }
    dith(ctx, x + 1, y + h - 4, w - 2, 3, P.b, P.d, 0);
    rr(ctx, P.m, x + 1, y + 1, w - 2, 1);
    rr(ctx, P.h, x + 2, y + 1, Math.max(2, w >> 2), 1);
    rr(ctx, P.d, x + 1, y + h - 2, w - 2, 1);
    rr(ctx, P.o, x, y, 1, h); rr(ctx, P.o, x + w - 1, y, 1, h);
    if (on) {
      rr(ctx, P.k, x + 1, y + 1, w - 2, 1);
      rr(ctx, P.k, x + 1, y + h - 2, w - 2, 1);
      rr(ctx, P.k, x + 1, y + 1, 1, h - 2);
      rr(ctx, P.k, x + w - 2, y + 1, 1, h - 2);
      px(ctx, '#fff6d8', x + 1, y + 1); px(ctx, '#fff6d8', x + w - 2, y + 1);
    }
    if (h >= 16 && w >= 40) { stud(ctx, x + 3, y + (h >> 1)); stud(ctx, x + w - 4, y + (h >> 1)); }
    return P;
  }
  /* beveled tactile button: light top edge, dark base, brass corner studs */
  function button(ctx, x, y, w, h, kind) {
    var P = PAL[kind] || PAL.dark;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    rr(ctx, P.o, x - 1, y - 1, w + 2, h + 2);
    rr(ctx, P.d, x, y, w, h);
    rr(ctx, P.b, x + 1, y + 1, w - 2, h - 2);
    rr(ctx, P.h, x + 1, y + 1, w - 2, 1);
    rr(ctx, P.m, x + 1, y + 2, w - 2, 1);
    dith(ctx, x + 2, y + h - 4, w - 4, 2, P.b, P.d, 1);
    rr(ctx, P.d, x + 1, y + h - 2, w - 2, 1);
    if (w >= 52) { stud(ctx, x + 3, y + (h >> 1)); stud(ctx, x + w - 4, y + (h >> 1)); }
    return P;
  }
  function scrim(ctx) {
    rr(ctx, '#050b10', 0, 0, W, H);
    dith(ctx, 0, 0, W, H, '#0a141c', '#050b10', 1);
  }
  function coin(ctx, x, y) {
    ctx.drawImage(Art.icons.coin, x, y);
  }
  function chip(ctx, x, y, text, col) {
    var w = Art.textWidth(text) + 10;
    plate(ctx, x, y, w, 13, 'dark', false);
    Art.text(ctx, text, x + 5, y + 3, { color: col || 'teal', shadow: 'dark' });
    return w;
  }

  /* ---------------------------------------------------------------- mobile menus */
  function isMob() { return !!(window.Viewport && Viewport.mobile); }
  function mBg(ctx) {
    var vw = Viewport.w, vh = Viewport.h, P = Viewport.PAL;
    rr(ctx, P.panel, 0, 0, vw, vh);
    for (var y = 0; y < vh; y += 12) rr(ctx, '#151a1d', 0, y, vw, 1);
    for (var x = 0; x < vw; x += 48) rr(ctx, '#151a1d', x, 0, 1, vh);
    rr(ctx, P.ink, 0, 0, vw, 4); rr(ctx, P.ink, 0, vh - 4, vw, 4);
    rr(ctx, P.brassDk, 4, 4, vw - 8, 1); rr(ctx, P.brassDk, 4, vh - 5, vw - 8, 1);
  }
  function mBtn(ctx, label, x, y, w, h, on, col) {
    var P = Viewport.PAL;
    Art.panel(ctx, x, y, w, h, 'hud');
    if (on) {
      rr(ctx, P.brass, x + 1, y + 1, w - 2, 2); rr(ctx, P.brass, x + 1, y + h - 3, w - 2, 2);
      rr(ctx, P.brass, x + 1, y + 1, 2, h - 2); rr(ctx, P.brass, x + w - 3, y + 1, 2, h - 2);
    }
    var chars = Math.max(4, Math.floor((w - 16) / 12));
    Art.text(ctx, Viewport.clipText(label, chars), x + w / 2, y + Math.round((h - 14) / 2), {
      color: col || (on ? 'brass' : 'bone'), align: 'center', scale: 2, shadow: 'dark'
    });
  }
  function mTag(it, own, eq, locked, short) {
    var gv = gold();
    var lk = (!own && window.Cosmetics && Cosmetics.lockInfo) ? Cosmetics.lockInfo(it) : null;
    var tag = eq ? 'WORN' : own ? 'OWN IT' : it.earn ? 'EARN IT' : lk ? (short ? lk.mtag : 'NEEDS ' + lk.mtag) : it.price + ' G';
    var col = eq ? 'brass' : own ? 'green' : it.earn ? 'steel' : lk ? 'grey' : (gv >= it.price ? 'brass' : 'red');
    return { tag: tag, col: col };
  }
  function itemColor(eq, own, locked) { return eq ? 'brass' : own ? 'grey' : locked ? 'grey' : 'bone'; }
  function shopRange(items, rows, g) {
    if (items.length <= rows) return items.length + ' ITEMS';
    var st = shopStart(items, rows, g);
    return (st + 1) + '-' + Math.min(items.length, st + rows) + ' OF ' + items.length;
  }
  function shopStart(items, rows, g) {
    var start = Math.max(0, Math.min(items.length - rows, g.shopScroll || 0));
    if (g.shopSel < start) { start = g.shopSel; g.shopScroll = start; }
    if (g.shopSel >= start + rows) { start = g.shopSel - rows + 1; g.shopScroll = start; }
    return start;
  }

  function drawShopMobile(ctx, g) {
    var vw = Viewport.w, vh = Viewport.h, port = Viewport.portrait, hot = [], P = Viewport.PAL;
    mBg(ctx);
    var items = Cosmetics.byCat(CATKEY[g.shopCat]);
    var cur = items[g.shopSel] || items[0];
    var desc = cur ? (cur.desc || '') : '';
    if (cur && !Cosmetics.owned(cur) && Cosmetics.lockInfo) {
      var curLk0 = Cosmetics.lockInfo(cur);
      if (curLk0) desc = curLk0.msg + ' - ' + curLk0.how + '. ' + desc;
    }
    if (port) {
      var safeB = (Viewport.safe && Viewport.safe.bottom) || 0;
      var closeH = 70, closeY = vh - closeH - 10 - safeB;
      var previewH = 114, previewY = closeY - 8 - previewH;
      var ctrlH = 60, ctrlY = previewY - 8 - ctrlH;
      /* header: title, gold, purse and a persistent thumb-sized top CLOSE */
      var headY = 72, headH = 96, tabsY = headY + headH + 6, rowsTop = tabsY + 60 + 8;
      /* paginate the list to the space between the category tabs and the preview card */
      var rows = Math.floor((ctrlY - 8 - rowsTop + 4) / 72);
      rows = Math.max(2, Math.min(7, rows));
      Art.panel(ctx, 8, headY, 464, headH, 'hud');
      Art.text(ctx, 'OUTPOST MARKET', 20, 84, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'GOLD ' + gold() + ' G', 20, 106, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'PURSE  ' + shopRange(items, rows, g), 20, 128, { color: 'steel', scale: 2, shadow: 'dark' });
      mBtn(ctx, 'CLOSE', 368, 78, 96, 60, true, 'brass');
      hot.push({ x: 368, y: 78, w: 96, h: 60, act: 'close' });
      for (var c = 0; c < 3; c++) {
        var tx = 8 + c * 156, on = g.shopCat === c;
        mBtn(ctx, CATS[c], tx, tabsY, 150, 60, on);
        hot.push({ x: tx, y: tabsY, w: 150, h: 60, act: 'cat', index: c });
      }
      var start = shopStart(items, rows, g);
      for (var i = 0; i < rows; i++) {
        var idx = start + i, it = items[idx];
        if (!it) break;
        var ry = rowsTop + i * 72, sel = idx === g.shopSel;
        var own = Cosmetics.owned(it), eq = Cosmetics.equipped(it);
        var locked = !own && Cosmetics.rankLocked && Cosmetics.rankLocked(it);
        Art.panel(ctx, 8, ry, 464, 68, 'hud');
        if (sel) { rr(ctx, P.brass, 8, ry, 464, 2); rr(ctx, P.brass, 8, ry + 66, 464, 2); rr(ctx, P.brass, 8, ry, 2, 68); rr(ctx, P.brass, 470, ry, 2, 68); }
        Art.text(ctx, Viewport.clipText(it.name, 32), 22, ry + 10, { color: itemColor(eq, own, locked), scale: 2, shadow: 'dark' });
        var tg = mTag(it, own, eq, locked);
        Art.text(ctx, Viewport.clipText(tg.tag, 14), 462, ry + 38, { color: tg.col, align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, sel ? 'SELECTED' : String(it.slot || 'GEAR').toUpperCase(), 22, ry + 38, { color: sel ? 'brass' : 'steel', scale: 2, shadow: 'dark' });
        /* first tap selects and previews the item; the preview card carries the BUY / EQUIP plate */
        (function (iIdx) {
          hot.push({ x: 8, y: ry, w: 464, h: 68, fn: function () { if (g.shopSel !== iIdx) { g.shopSel = iIdx; try { Chiptune.sfx('ui'); } catch (e) { } } } });
        })(idx);
      }
      var rowY = ctrlY, ship = CATKEY[g.shopCat] === 'shipwright' && window.ShipName;
      var scrollable = items.length > rows;
      var bx = 8;
      if (ship) {
        mBtn(ctx, 'NAME: ' + ShipName.get(), bx, rowY, scrollable ? 304 : 464, ctrlH, false, 'brass');
        hot.push({ x: bx, y: rowY, w: scrollable ? 304 : 464, h: ctrlH, fn: function () { ShipName.open(); } });
        bx += scrollable ? 310 : 470;
      }
      if (scrollable) {
        var bw = ship ? 74 : 226;
        mBtn(ctx, 'UP', bx, rowY, bw, ctrlH, false);
        hot.push({ x: bx, y: rowY, w: bw, h: ctrlH, act: 'scroll', index: -1 });
        mBtn(ctx, 'DN', bx + (ship ? 80 : 238), rowY, bw, ctrlH, false);
        hot.push({ x: bx + (ship ? 80 : 238), y: rowY, w: bw, h: ctrlH, act: 'scroll', index: 1 });
      }
      Art.panel(ctx, 8, previewY, 464, previewH, 'hud');
      if (cur) {
        Art.text(ctx, Viewport.clipText(cur.name, 26), 22, previewY + 10, { color: 'brass', scale: 2, shadow: 'dark' });
        Art.text(ctx, cur.price ? cur.price + ' G' : 'FREE', 462, previewY + 10, { color: 'bone', align: 'right', scale: 2, shadow: 'dark' });
        var dl = Art.wrap(desc, 20).slice(0, 3);
        for (var li = 0; li < dl.length; li++) Art.text(ctx, dl[li], 22, previewY + 34 + li * 17, { color: 'steel', scale: 2, shadow: 'dark' });
        var curOwn = Cosmetics.owned(cur), curEq = Cosmetics.equipped(cur);
        var curLocked = !curOwn && Cosmetics.rankLocked && Cosmetics.rankLocked(cur);
        var curTxt = curEq ? 'WORN' : curOwn ? 'EQUIP' : curLocked ? 'LOCKED' : cur.earn ? 'EARN IT' : 'BUY ' + cur.price + ' G';
        mBtn(ctx, curTxt, 272, previewY + 44, 190, 60, !curEq, curEq ? '' : curOwn ? 'green' : curLocked ? 'red' : 'brass');
        if (!curEq) hot.push({ x: 272, y: previewY + 44, w: 190, h: 60, act: curOwn ? 'equip' : 'buy', id: cur.id });
      }
      mBtn(ctx, 'CLOSE MARKET', 8, closeY, 464, closeH, true);
      hot.push({ x: 8, y: closeY, w: 464, h: closeH, act: 'close' });
      return hot;
    }
    /* landscape 693 x 320 */
    Art.panel(ctx, 8, 4, vw - 16, 38, 'hud');
    Art.text(ctx, 'OUTPOST MARKET', 18, 14, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, shopRange(items, 5, g) + '   GOLD ' + gold() + ' G', vw - 18, 14, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    var tw = Math.floor((vw - 28) / 3);
    for (var c2 = 0; c2 < 3; c2++) {
      var tx2 = 8 + c2 * (tw + 6), on2 = g.shopCat === c2;
      mBtn(ctx, CATS[c2], tx2, 48, tw, 38, on2);
      hot.push({ x: tx2, y: 48, w: tw, h: 38, act: 'cat', index: c2 });
    }
    var rowsL = 5, startL = shopStart(items, rowsL, g);
    for (var i2 = 0; i2 < rowsL; i2++) {
      var idx2 = startL + i2, it2 = items[idx2];
      if (!it2) break;
      var ry2 = 94 + i2 * 42, sel2 = idx2 === g.shopSel;
      var own2 = Cosmetics.owned(it2), eq2 = Cosmetics.equipped(it2);
      var locked2 = !own2 && Cosmetics.rankLocked && Cosmetics.rankLocked(it2);
      Art.panel(ctx, 8, ry2, 334, 38, 'hud');
      if (sel2) { rr(ctx, P.brass, 8, ry2, 334, 2); rr(ctx, P.brass, 8, ry2 + 36, 334, 2); }
      Art.text(ctx, Viewport.clipText(it2.name, 19), 18, ry2 + 12, { color: itemColor(eq2, own2, locked2), scale: 2, shadow: 'dark' });
      var tg2 = mTag(it2, own2, eq2, locked2, true);
      Art.text(ctx, Viewport.clipText(tg2.tag, 9), 334, ry2 + 12, { color: tg2.col, align: 'right', scale: 2, shadow: 'dark' });
      (function (iIdx) {
        hot.push({ x: 8, y: ry2, w: 334, h: 38, fn: function () { if (g.shopSel !== iIdx) { g.shopSel = iIdx; try { Chiptune.sfx('ui'); } catch (e) { } } } });
      })(idx2);
    }
    Art.panel(ctx, 350, 94, 156, 158, 'hud');
    if (cur) {
      Art.text(ctx, Viewport.clipText(cur.name, 12), 358, 104, { color: 'brass', scale: 2, shadow: 'dark' });
      var dl2 = Art.wrap(desc, 12).slice(0, 4);
      for (var l2 = 0; l2 < dl2.length; l2++) Art.text(ctx, dl2[l2], 358, 126 + l2 * 18, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, cur.price ? cur.price + ' G' : 'FREE', 358, 220, { color: 'bone', scale: 2, shadow: 'dark' });
    }
    var cx2 = 514, cy2 = 96, cw2 = vw - cx2 - 8;
    if (cur) {
      var lOwn = Cosmetics.owned(cur), lEq = Cosmetics.equipped(cur);
      var lLocked = !lOwn && Cosmetics.rankLocked && Cosmetics.rankLocked(cur);
      var lTxt = lEq ? 'WORN' : lOwn ? 'EQUIP' : lLocked ? 'LOCKED' : cur.earn ? 'EARN IT' : 'BUY ' + cur.price + ' G';
      mBtn(ctx, lTxt, cx2, cy2, cw2, 38, !lEq, lEq ? '' : lOwn ? 'green' : lLocked ? 'red' : 'brass');
      if (!lEq) hot.push({ x: cx2, y: cy2, w: cw2, h: 38, act: lOwn ? 'equip' : 'buy', id: cur.id });
      cy2 += 42;
    }
    if (CATKEY[g.shopCat] === 'shipwright' && window.ShipName) {
      mBtn(ctx, 'NAME SHIP', cx2, cy2, cw2, 38, false, 'brass');
      hot.push({ x: cx2, y: cy2, w: cw2, h: 38, fn: function () { ShipName.open(); } });
      cy2 += 42;
    }
    if (items.length > rowsL) {
      mBtn(ctx, 'UP', cx2, cy2, cw2, 38, false);
      hot.push({ x: cx2, y: cy2, w: cw2, h: 38, act: 'scroll', index: -1 });
      cy2 += 42;
      mBtn(ctx, 'DN', cx2, cy2, cw2, 38, false);
      hot.push({ x: cx2, y: cy2, w: cw2, h: 38, act: 'scroll', index: 1 });
      cy2 += 42;
    }
    mBtn(ctx, 'CLOSE', cx2, cy2, cw2, 38, true);
    hot.push({ x: cx2, y: cy2, w: cw2, h: 38, act: 'close' });
    return hot;
  }

  /* Measured label fit: 2x type when it fits, else a two-line wrap at 2x, else 1x type, else a measured clip. */
  function fitLabel(ctx, str, x, y, maxW, col, o) {
    o = o || {}; str = String(str === undefined || str === null ? '' : str).toUpperCase();
    var align = o.align || 'left', maxLines = o.maxLines || 2;
    function put(lines, sc) { lines.forEach(function (l, i) { Art.text(ctx, l, x, y + (sc === 2 ? i * 16 : (o.mid === undefined ? 3 : o.mid)), { color: col, scale: sc, align: align, shadow: 'dark' }); }); }
    if (Art.textWidth(str, 2) <= maxW) { put([str], 2); return 1; }
    var words = str.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (Art.textWidth(t, 2) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    lines.push(cur);
    if (maxLines > 1 && lines.length <= maxLines && lines.every(function (l) { return Art.textWidth(l, 2) <= maxW; })) { put(lines, 2); return lines.length; }
    /* 1x type may wrap too, so a long hideout name is shown whole instead of clipped */
    var l1 = [], c1 = '';
    words.forEach(function (w) { var t = c1 ? c1 + ' ' + w : w; if (Art.textWidth(t, 1) > maxW && c1) { l1.push(c1); c1 = w; } else c1 = t; });
    l1.push(c1);
    if (l1.length > 1 && l1.length <= 3 && l1.every(function (l) { return Art.textWidth(l, 1) <= maxW; })) {
      l1.forEach(function (l, i) { Art.text(ctx, l, x, y + 3 + i * 10, { color: col, scale: 1, align: align, shadow: 'dark' }); });
      return l1.length;
    }
    while (str.length > 1 && Art.textWidth(str, 1) > maxW) str = str.slice(0, -1);
    put([str], 1); return 1;
  }
  function drawTavernMobile(ctx, g) {
    var vw = Viewport.w, vh = Viewport.h, port = Viewport.portrait, hot = [], P = Viewport.PAL;
    if (RESET.step > 0) return resetModalMobile(ctx);
    mBg(ctx);
    var wInfo = window.Crew && Crew.world ? Crew.world() : null;
    var multi = window.Crew && Crew.worlds && Crew.worlds().length > 1;
    var ledger = 'K-11 LEDGER' + (wInfo ? ' - ' + String(wInfo.name).toUpperCase().slice(0, 18) + ' ' + wInfo.code : ' - LOCAL CREW') + (multi ? ' [NEXT]' : '');
    var sosNow = window.Crew ? Crew.sosList() : [];
    if (port) {
      var safeB = (Viewport.safe && Viewport.safe.bottom) || 0;
      var contentTop = 176;
      var footerH = 66, by = vh - footerH - 12 - safeB;
      Art.panel(ctx, 8, 72, 464, 96, 'hud');
      Art.text(ctx, 'THE GLORIOUS SEA DOG', 20, 84, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'CREW HOARD ' + hoard() + ' G', 20, 106, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(ledger, 26), 20, 128, { color: 'steel', scale: 2, shadow: 'dark' });
      if (multi) hot.push({ x: 14, y: 122, w: 340, h: 38, act: 'worldcycle' });
      /* persistent thumb-sized top CLOSE, always clear of the footer plates */
      mBtn(ctx, 'CLOSE', 368, 78, 96, 60, true, 'brass');
      hot.push({ x: 368, y: 78, w: 96, h: 60, act: 'close' });
      var founder = !!(window.Crew && Crew.isFounder && Crew.isFounder());
      var baseStart = 182;
      var baseEnd = baseStart + (sosNow.length ? 44 : 0) + Crew.TIERS.length * 118 + 32 +
        Math.ceil(Crew.KIT.length / 2) * 84 + 6 + 128 + 78 + (window.Restoration ? 72 : 0) + (founder ? 78 : 0);
      var barH = 62, barY = by - 10 - barH;
      var contentEndNoBar = by - 10;
      var needBar = baseEnd > contentEndNoBar;
      var contentEnd = needBar ? barY - 8 : contentEndNoBar;
      var contentH = Math.max(100, contentEnd - contentTop);
      var maxScroll = needBar ? Math.max(0, baseEnd - contentEnd) : 0;
      g.tavernScroll = Math.max(0, Math.min(maxScroll, g.tavernScroll || 0));
      var chot = [];
      ctx.save();
      ctx.beginPath(); ctx.rect(0, contentTop, vw, contentH); ctx.clip();
      var y = baseStart - g.tavernScroll;
      if (sosNow.length) {
        var blink = Math.sin(g.time * 8) > 0;
        Art.panel(ctx, 8, y, 464, 38, 'hud');
        Art.text(ctx, Viewport.clipText('CREW SOS  ' + sosNow[0].ownerName, 32), 20, y + 12, { color: blink ? 'red' : 'brass', scale: 2, shadow: 'dark' });
        y += 44;
      }
      for (var i = 0; i < Crew.TIERS.length; i++) {
        var t = Crew.TIERS[i];
        var owned = Crew.S.hoardTier >= t.n, next = Crew.S.hoardTier === t.n - 1;
        var th = 112;
        Art.panel(ctx, 8, y, 464, th, 'hud');
        if (next) { rr(ctx, P.brass, 8, y, 464, 2); rr(ctx, P.brass, 8, y + th - 2, 464, 2); }
        var tcol = owned ? 'bone' : next ? 'brass' : 'steel';
        Art.text(ctx, 'TIER ' + t.n, 20, y + 10, { color: tcol, scale: 2, shadow: 'dark' });
        Art.text(ctx, owned ? 'OPEN' : next ? t.cost + ' G' : 'LOCKED', 460, y + 10, { color: owned ? 'green' : next ? 'brass' : 'grey', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.fitText(t.name, 440, 2), 20, y + 30, { color: tcol, scale: 2, shadow: 'dark' });
        var dl = Art.wrap(String(t.desc || '').toUpperCase(), 36).slice(0, 3);
        for (var di = 0; di < dl.length; di++) Art.text(ctx, dl[di], 20, y + 54 + di * 17, { color: owned ? 'green' : 'steel', scale: 2, shadow: 'dark' });
        if (next) chot.push({ x: 8, y: y, w: 464, h: th, act: 'tier' });
        y += th + 6;
      }
      Art.text(ctx, 'HIDEOUT KIT-OUT (HOARD)', 12, y + 8, { color: 'brass', scale: 2, shadow: 'dark' });
      y += 32;
      for (var k = 0; k < Crew.KIT.length; k++) {
        var kit = Crew.KIT[k], built = !!Crew.S.kit[kit.id];
        var kx = 8 + (k % 2) * 236, ky = y + Math.floor(k / 2) * 84;
        Art.panel(ctx, kx, ky, 228, 78, 'hud');
        fitLabel(ctx, kit.name, kx + 10, ky + 8, 208, built ? 'steel' : 'bone');
        Art.text(ctx, built ? 'BUILT' : kit.cost + ' G', kx + 218, ky + 52, { color: built ? 'green' : 'brass', align: 'right', scale: 2, shadow: 'dark' });
        if (!built) chot.push({ x: kx, y: ky, w: 228, h: 78, act: 'kit', id: kit.id });
      }
      y += Math.ceil(Crew.KIT.length / 2) * 84 + 6;
      Art.panel(ctx, 8, y, 464, 122, 'hud');
      Art.text(ctx, 'DONATE TO THE HOARD', 20, y + 10, { color: 'steel', scale: 2, shadow: 'dark' });
      mBtn(ctx, 'DONATE 100G', 16, y + 38, 216, 68, false, 'brass');
      mBtn(ctx, 'DONATE 1000G', 244, y + 38, 220, 68, false, 'brass');
      chot.push({ x: 16, y: y + 38, w: 216, h: 68, act: 'donate', index: 100 });
      chot.push({ x: 244, y: y + 38, w: 220, h: 68, act: 'donate', index: 1000 });
      y += 128;
      mBtn(ctx, 'REST AND SAVE THE VOYAGE', 8, y, 464, 72, true);
      chot.push({ x: 8, y: y, w: 464, h: 72, act: 'rest' });
      y += 78;
      if (window.Restoration) {
        mBtn(ctx, 'RESTORATION >', 8, y, 464, 66, false, 'steel');
        chot.push({ x: 8, y: y, w: 464, h: 66, fn: function () { Game.g.state = 'restore'; } });
        y += 72;
      }
      if (founder) {
        mBtn(ctx, 'RESET CREW PROGRESS', 8, y, 464, 68, false, 'red');
        chot.push({ x: 8, y: y, w: 464, h: 68, act: 'resetcrew', index: 1 });
        y += 78;
      }
      ctx.restore();
      for (var hi = 0; hi < chot.length; hi++) {
        var hh = chot[hi];
        if (hh.y >= contentTop && hh.y + hh.h <= contentEnd) hot.push(hh);
      }
      if (needBar) {
        var bwS = Math.floor((464 - 8) / 2);
        mBtn(ctx, 'UP', 8, barY, bwS, barH, g.tavernScroll > 0);
        mBtn(ctx, 'DOWN', 8 + bwS + 8, barY, bwS, barH, g.tavernScroll < maxScroll);
        hot.push({ x: 8, y: barY, w: bwS, h: barH, fn: function () { g.tavernScroll = Math.max(0, (g.tavernScroll || 0) - 360); } });
        hot.push({ x: 8 + bwS + 8, y: barY, w: bwS, h: barH, fn: function () { g.tavernScroll = Math.min(maxScroll, (g.tavernScroll || 0) + 360); } });
      }
      /* four thumb-sized footer plates: CLOSE already sits top-right, so every label fits at scale 2 */
      var gap = 6, fw = Math.floor((464 - 3 * gap) / 4);
      var fl = [['ARMORY', 'armory'], ['HONORS', 'commend'], ['PETS', 'pets'], ['ACCOUNT', 'account']];
      for (var fi = 0; fi < fl.length; fi++) {
        var fx = 8 + fi * (fw + gap);
        var fsc2 = Art.textWidth(fl[fi][0], 2) <= fw - 8 ? 2 : 1;
        Art.panel(ctx, fx, by, fw, footerH, 'hud');
        Art.text(ctx, fl[fi][0], fx + fw / 2, by + Math.round((footerH - (fsc2 === 2 ? 14 : 7)) / 2), { color: fl[fi][1] === 'armory' ? 'gold' : fl[fi][1] === 'account' ? 'steel' : 'bone', align: 'center', scale: fsc2, shadow: 'dark' });
        hot.push({ x: fx, y: by, w: fw, h: footerH, act: fl[fi][1] });
      }
      return hot;
    }
    /* landscape 693 x 320: one text size (scale 2) everywhere, no card shorter than its words */
    Art.panel(ctx, 8, 3, vw - 16, 48, 'hud');
    Art.text(ctx, 'THE GLORIOUS SEA DOG', 18, 8, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.fitText('HOARD ' + hoard() + ' G' + (multi ? '  NEXT' : ''), vw - 40 - 280, 2), 18, 28, { color: 'steel', scale: 2, shadow: 'dark' });
    if (multi) hot.push({ x: 8, y: 3, w: vw - 16 - 280, h: 48, act: 'worldcycle' });
    var gbw = 134, gby = 7, gbh = 38;
    mBtn(ctx, 'GIVE 100', vw - 16 - gbw * 2 - 6, gby, gbw, gbh, false, 'brass');
    mBtn(ctx, 'GIVE 1000', vw - 16 - gbw, gby, gbw, gbh, false, 'brass');
    hot.push({ x: vw - 16 - gbw * 2 - 6, y: gby, w: gbw, h: gbh, act: 'donate', index: 100 });
    hot.push({ x: vw - 16 - gbw, y: gby, w: gbw, h: gbh, act: 'donate', index: 1000 });
    /* full-width footer row so all six plates hold scale-2 labels with safe-edge padding */
    var sfL = Viewport.safe || { bottom: 0, left: 0, right: 0 };
    var fnd = !!(window.Crew && Crew.isFounder && Crew.isFounder());
    var lfl = [['CLOSE', 'close'], ['ARMORY', 'armory'], ['COMMEND', 'commend'], ['PETS', 'pets'], ['ACCOUNT', 'account']];
    if (fnd) lfl.push(['RESET', 'resetcrew']);
    var fbGap = 4, fbH = 40, fbY = vh - 4 - (sfL.bottom || 0) - fbH;
    var fbX0 = 8 + (sfL.left || 0), fbW = Math.floor((vw - fbX0 - 8 - (sfL.right || 0) - fbGap * (lfl.length - 1)) / lfl.length);
    for (var fb = 0; fb < lfl.length; fb++) {
      var fx = fbX0 + fb * (fbW + fbGap), fac = lfl[fb][1];
      var fsc = Art.textWidth(lfl[fb][0], 2) + 6 <= fbW ? 2 : 1;
      Art.panel(ctx, fx, fbY, fbW, fbH, 'hud');
      if (fac === 'close') { rr(ctx, P.brass, fx + 1, fbY + 1, fbW - 2, 2); rr(ctx, P.brass, fx + 1, fbY + fbH - 3, fbW - 2, 2); }
      Art.text(ctx, lfl[fb][0], fx + fbW / 2, fbY + Math.round((fbH - (fsc === 2 ? 14 : 7)) / 2), { color: fac === 'close' ? 'brass' : fac === 'resetcrew' ? 'red' : 'bone', align: 'center', scale: fsc, shadow: 'dark' });
      if (fac === 'resetcrew') hot.push({ x: fx, y: fbY, w: fbW, h: fbH, act: 'resetcrew', index: 1 });
      else hot.push({ x: fx, y: fbY, w: fbW, h: fbH, act: fac });
    }

    /* content band above the footer: tier cards left, hideout kit-out right, no overlap */
    var cTop = 56, cBot = fbY - 4;
    var lw = 276, rx = 292, rw = vw - rx - 8 - (sfL.right || 0);
    var tGap = 2, tH = Math.floor((cBot - cTop - tGap * (Crew.TIERS.length - 1)) / Crew.TIERS.length);
    var ly = cTop;
    for (var i2 = 0; i2 < Crew.TIERS.length; i2++) {
      var t2 = Crew.TIERS[i2];
      var owned2 = Crew.S.hoardTier >= t2.n, next2 = Crew.S.hoardTier === t2.n - 1;
      Art.panel(ctx, 8, ly, lw, tH, 'hud');
      if (next2) { rr(ctx, P.brass, 8, ly, lw, 2); rr(ctx, P.brass, 8, ly + tH - 2, lw, 2); }
      var tc2 = owned2 ? 'bone' : next2 ? 'brass' : 'steel';
      /* row 1: tier number left, price / status right; a divider keeps wrapped names below the price */
      Art.text(ctx, 'TIER ' + t2.n, 16, ly + 3, { color: tc2, scale: 2, shadow: 'dark' });
      Art.text(ctx, owned2 ? 'OPEN' : next2 ? t2.cost + ' G' : 'LOCKED', 8 + lw - 8, ly + 3, { color: owned2 ? 'green' : next2 ? 'brass' : 'grey', align: 'right', scale: 2, shadow: 'dark' });
      rr(ctx, P.line, 16, ly + 19, lw - 16, 1);
      var nl = Art.wrap(String(t2.name).toUpperCase(), 21).slice(0, 2);
      for (var ni = 0; ni < nl.length; ni++) Art.text(ctx, nl[ni], 16, ly + 20 + ni * 15, { color: tc2, scale: 2, shadow: 'dark' });
      if (next2) hot.push({ x: 8, y: ly, w: lw, h: tH, act: 'tier' });
      ly += tH + tGap;
    }
    Art.text(ctx, 'HIDEOUT KIT-OUT', rx + 2, cTop, { color: 'steel', scale: 2, shadow: 'dark' });
    var kw = Math.floor((rw - 6) / 2);
    var kTop = cTop + 22;
    for (var k2 = 0; k2 < Crew.KIT.length; k2++) {
      var kit2 = Crew.KIT[k2], built2 = !!Crew.S.kit[kit2.id];
      var kx2 = rx + (k2 % 2) * (kw + 6), ky2 = kTop + Math.floor(k2 / 2) * 64;
      Art.panel(ctx, kx2, ky2, kw, 60, 'hud');
      var kl = Art.wrap(String(kit2.name).toUpperCase(), 15).slice(0, 2);
      for (var kj = 0; kj < kl.length; kj++) Art.text(ctx, kl[kj], kx2 + 6, ky2 + 5 + kj * 16, { color: built2 ? 'steel' : 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, built2 ? 'BUILT' : kit2.cost + ' G', kx2 + kw - 6, ky2 + 40, { color: built2 ? 'green' : 'brass', align: 'right', scale: 2, shadow: 'dark' });
      if (!built2) hot.push({ x: kx2, y: ky2, w: kw, h: 60, act: 'kit', id: kit2.id });
    }
    var restY = Math.min(cBot - 46, kTop + Math.ceil(Crew.KIT.length / 2) * 64 + 4);
    mBtn(ctx, 'REST AND SAVE VOYAGE', rx, restY, rw, 42, true);
    hot.push({ x: rx, y: restY, w: rw, h: 42, act: 'rest' });
    return hot;
  }

  /* Unadapted full-screen ledger panels keep their 480x320 art and sit in a mobile cabinet. */
  function mobileCabinet(ctx, title, fn, g, o) {
    o = o || {};
    var vw = Viewport.w, vh = Viewport.h, port = Viewport.portrait, P = Viewport.PAL;
    mBg(ctx);
    var ox = port ? 0 : Math.round((vw - W) / 2);
    var oy = port ? (o.top !== undefined ? o.top : Math.round((vh - H) / 2)) : 0;
    var closeBtn = null;
    if (port) {
      Art.panel(ctx, 8, 70, 464, 88, 'hud');
      Art.text(ctx, o.head || 'CAPTAIN LEDGER', 240, 84, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(title, 30), 240, 112, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      rr(ctx, P.ink, 0, oy - 8, vw, 8); rr(ctx, P.brassDk, 0, oy - 4, vw, 1);
      rr(ctx, P.ink, 0, oy + H, vw, 8); rr(ctx, P.brassDk, 0, oy + H + 4, vw, 1);
      Art.panel(ctx, 8, oy + H + 20, 464, 38, 'hud');
      Art.text(ctx, o.hint || 'TAP A ROW TO OPEN IT', 240, oy + H + 32, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      /* unmistakable thumb-sized way out: 464x72 buffer units is ~58 CSS px tall at 390 wide */
      closeBtn = { x: 8, y: oy + H + 66, w: 464, h: 72 };
    } else {
      var rw = Math.max(0, ox), rx = ox + W;
      [0, 1].forEach(function (idx) {
        if (rw <= 0) return;
        var sx = idx === 0 ? 0 : rx;
        rr(ctx, P.panel, sx, 0, rw, vh);
        for (var yy = 8; yy < vh; yy += 14) rr(ctx, '#151a1d', sx, yy, rw, 1);
        rr(ctx, P.line, idx === 0 ? sx + rw - 2 : sx, 0, 2, vh);
        rr(ctx, P.brassDk, idx === 0 ? sx + rw - 4 : sx + 2, 0, 1, vh);
        for (var y2 = 30; y2 < vh - 20; y2 += 52) {
          rr(ctx, P.brassDk, sx + Math.round(rw / 2) - 4, y2, 8, 8);
          rr(ctx, P.brass, sx + Math.round(rw / 2) - 3, y2 + 1, 6, 6);
          rr(ctx, P.ink, sx + Math.round(rw / 2) - 1, y2 + 3, 2, 2);
          rr(ctx, P.brassDk, sx + 8, y2 + 26, Math.max(4, rw - 16), 1);
        }
      });
      /* landscape: the left rail carries a full-width CLOSE plate, always clear of the cabinet art */
      if (o.walk && rw >= 56) closeBtn = { x: 6, y: 8, w: rw - 12, h: 56 };      /* the pad owns the lower rail */
      else if (rw >= 56) closeBtn = { x: 6, y: vh - 66, w: rw - 12, h: 56 };
      else closeBtn = { x: 4, y: vh - 62, w: Math.max(56, rw), h: 56 };
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, W, H); ctx.clip();
    ctx.translate(ox, oy);
    var hot = fn(ctx, g) || [];
    ctx.restore();
    rr(ctx, P.ink, ox, oy, W, 2); rr(ctx, P.ink, ox, oy + H - 2, W, 2);
    /* legacy 8-12px close strips would sit under the MUSIC/MAP buttons: the CLOSE plate replaces them */
    hot = hot.filter(function (h) { return !(h.act === 'close' && h.h < 40); });
    var out = hot.map(function (h) { return { x: h.x + ox, y: h.y + oy, w: h.w, h: h.h, act: h.act, index: h.index, id: h.id, fn: h.fn, owner: h.owner }; });
    /* the cabinet's own close plate wins over the legacy 8-12px close strips, which stay as a backup */
    if (closeBtn) {
      mBtn(ctx, 'CLOSE', closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h, true, 'brass');
      out.unshift({ x: closeBtn.x, y: closeBtn.y, w: closeBtn.w, h: closeBtn.h, act: 'close' });
    }
    return out;
  }

  /* ================= NATIVE PHONE SHELL =================
     One layout for every full-screen ledger on a phone: a header that shows real numbers, a content
     area, and a single CLOSE. Portrait: header on top, CLOSE along the bottom. Landscape: content on
     the left, a rail on the right holding the action buttons with CLOSE at its foot. */
  /* Native portrait frame for the walkable K-11 tavern room: the 480x320 room fills the
     width edge to edge under a real header, with the controls and a big LEAVE plate below,
     so the room never floats in a letterboxed 480x320 cabinet with dark-grid gutters. */
  function drawWalkMobile(ctx, title, fn, g, o) {
    var vw = Viewport.w, vh = Viewport.h, P = Viewport.PAL, hot = [], sf = Viewport.safe || { top: 0, bottom: 0 };
    mBg(ctx);
    Art.panel(ctx, 8, 72, 464, 96, 'hud');
    Art.text(ctx, Viewport.clipText(title || 'THE SALTY KEG', 28), 20, 84, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'WALK WITH THE D-PAD', 20, 108, { color: 'steel', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'TAP A PROMPT OR PRESS [A] TO USE IT', 20, 130, { color: 'steel', scale: 2, shadow: 'dark' });
    mBtn(ctx, 'CLOSE', 368, 78, 96, 60, true, 'brass');
    hot.push({ x: 368, y: 78, w: 96, h: 60, act: 'close' });
    var roomY = 180;
    rr(ctx, P.ink, 0, roomY - 4, vw, 4);
    rr(ctx, P.brassDk, 0, roomY - 1, vw, 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, roomY, vw, 320); ctx.clip();
    ctx.translate(0, roomY);
    var rh = fn(ctx, g) || [];
    ctx.restore();
    rr(ctx, P.ink, 0, roomY + 320, vw, 4);
    rr(ctx, P.brassDk, 0, roomY + 323, vw, 1);
    for (var i = 0; i < rh.length; i++) {
      var h = rh[i];
      var o2 = { x: h.x, y: h.y + roomY, w: h.w, h: h.h, act: h.act, index: h.index, id: h.id, fn: h.fn, owner: h.owner };
      /* the room's dialogue prompt strip gets a thumb-sized (74 buffer px) hit pad */
      if (h.fn && h.y >= 284 && h.h <= 30 && h.w >= 480) { o2.y = roomY + 246; o2.h = 74; }
      /* the carved nameboard gets a thumb-sized pad instead of its slim 22px strip */
      if (h.act === 'shipname') { o2.y = roomY + 12; o2.h = 74; }
      /* tiny legacy 8-16px CLOSE / LEAVE strips are replaced by the header CLOSE and the LEAVE plate below */
      if (h.act === 'close' && !h.fn && h.h < 40) continue;
      if (h.fn && !h.act && h.y <= 8 && h.h <= 20) continue;
      hot.push(o2);
    }
    var leaveH = 72, leaveY = vh - leaveH - 12 - (sf.bottom || 0);
    var panelY = roomY + 328, panelH = leaveY - 10 - panelY;
    if (panelH > 40) {
      Art.panel(ctx, 8, panelY, 464, panelH, 'hud');
      for (var py = panelY + 8; py < panelY + panelH - 6; py += 22) rr(ctx, '#151a1d', 12, py, 456, 1);
      Art.text(ctx, 'THE GRAND SUMMIT TAVERN', 24, panelY + 14, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText('WALK TO THE BAR, HEARTH, WAR TABLE OR SHANTY.', 34), 24, panelY + 42, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText('TAP A PROMPT OR PRESS [A] WHEN IT SHOWS.', 34), 24, panelY + 66, { color: 'steel', scale: 2, shadow: 'dark' });
      if (panelH > 132) Art.text(ctx, 'LEAVE WITH [B] OR THE PLATE BELOW.', 24, panelY + 90, { color: 'steel', scale: 2, shadow: 'dark' });
    }
    mBtn(ctx, 'LEAVE THE TAVERN', 8, leaveY, 464, leaveH, false, 'red');
    hot.push({ x: 8, y: leaveY, w: 464, h: leaveH, act: 'close' });
    return hot;
  }

  function mScreen(ctx, title, o) {
    o = o || {};
    var vw = Viewport.w, vh = Viewport.h, port = Viewport.portrait, P = Viewport.PAL;
    var sf = Viewport.safe || { top: 0, right: 0, bottom: 0, left: 0 };
    mBg(ctx);
    var sh = { port: port, hot: [] };
    var info = o.info !== undefined ? o.info : ('GOLD ' + gold() + ' G   HOARD ' + ((Crew.S && Crew.S.hoard) | 0) + ' G');
    if (port) {
      var closeH = 70, closeY = vh - closeH - 10 - sf.bottom;
      Art.panel(ctx, 8, 72, 464, 60, 'hud');
      Art.text(ctx, Viewport.clipText(title, 24), 20, 80, { color: 'brass', scale: 2, shadow: 'dark' });
      if (o.tag) Art.text(ctx, Viewport.clipText(o.tag, 14), 462, 80, { color: o.tagCol || 'bone', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(info, 36), 20, 106, { color: 'steel', scale: 2, shadow: 'dark' });
      sh.x = 8; sh.y = 142; sh.w = 464; sh.h = closeY - 8 - 142;
      sh.close = { x: 8, y: closeY, w: 464, h: closeH };
    } else {
      var rw = 168, rx = vw - sf.right - rw - 8, lx = 8 + sf.left;
      Art.panel(ctx, lx, 4, rx - 8 - lx, 46, 'hud');
      Art.text(ctx, Viewport.clipText(title, 22), lx + 12, 10, { color: 'brass', scale: 2, shadow: 'dark' });
      if (o.tag) Art.text(ctx, Viewport.clipText(o.tag, 12), rx - 20, 10, { color: o.tagCol || 'bone', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(info, Math.floor((rx - lx - 28) / 12)), lx + 12, 30, { color: 'steel', scale: 2, shadow: 'dark' });
      sh.x = lx; sh.y = 56; sh.w = rx - 8 - lx; sh.h = vh - 56 - 8;
      sh.rail = { x: rx, y: 4, w: rw, h: vh - 4 - 56 - 12 - 4 };
      sh.close = { x: rx, y: vh - 56 - 8, w: rw, h: 56 };
    }
    mBtn(ctx, 'CLOSE', sh.close.x, sh.close.y, sh.close.w, sh.close.h, true, 'brass');
    sh.hot.push({ x: sh.close.x, y: sh.close.y, w: sh.close.w, h: sh.close.h, act: 'close' });
    return sh;
  }
  /* action buttons: in the portrait flow below the cards, or stacked in the landscape rail. Returns the next free y. */
  function mActions(ctx, sh, list, y, opt) {
    opt = opt || {};
    var port = sh.port, bh = opt.bh || (port ? 60 : 40), gap = opt.gap || (port ? 8 : 5);
    var x = port ? sh.x : sh.rail.x, w = port ? sh.w : sh.rail.w;
    var yy = port ? y : sh.rail.y;
    list.forEach(function (a) {
      var hot = a.hot || { act: a.act };
      mBtn(ctx, a.label, x, yy, w, bh, !!a.on, a.col);
      var h = { x: x, y: yy, w: w, h: bh };
      for (var k in hot) h[k] = hot[k];
      sh.hot.push(h);
      yy += bh + gap;
    });
    return port ? yy : y;
  }
  function mLines(ctx, txt, x, y, maxChars, maxLines, col) {
    var ls = Art.wrap(txt, maxChars).slice(0, maxLines);
    for (var i = 0; i < ls.length; i++) Art.text(ctx, ls[i], x, y + i * 18, { color: col || 'bone', scale: 2, shadow: 'dark' });
    return y + ls.length * 18;
  }

  function drawVoyageMobile(ctx, g) {
    var v = Crew.voyage();
    var lbl = v ? (v.status === 'under_attack' ? 'UNDER ATTACK' : v.status === 'landfall' ? 'LANDFALL' : v.status === 'done' ? 'DONE' : 'SAILING') : 'NO VOYAGE';
    var emi = window.Emissary && Emissary.active && Emissary.active();
    var sh = mScreen(ctx, 'VOYAGE TABLE', { tag: lbl, tagCol: v && v.status === 'under_attack' ? 'red' : 'steel' });
    var port = sh.port, P = Viewport.PAL, x = sh.x, w = sh.w;
    var cpl = Math.floor((w - 28) / 12);
    var y = sh.y;
    var acts = [];
    var cardH = port ? 140 : 120;
    Art.panel(ctx, x, y, w, cardH, 'hud');
    if (!v) {
      Art.text(ctx, 'SIGN A CREW VOYAGE', x + 14, y + 12, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'AND SPLIT THE LOOT', x + 14, y + 34, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, '60% PERSONAL', x + 14, y + 66, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, '40% HOARD', x + 14, y + 88, { color: 'green', scale: 2, shadow: 'dark' });
      if (emi) Art.text(ctx, Viewport.clipText('EMISSARY ' + Emissary.grade() + '  JOBS LOCKED TO ' + Emissary.FACTIONS[emi].short, cpl), x + 14, y + cardH - 24, { color: 'red', scale: 2, shadow: 'dark' });
      acts.push({ label: Viewport.hint('[A] SIGN', 'SIGN VOYAGE'), act: 'sign', on: true });
    } else {
      Art.text(ctx, Viewport.clipText('TO ' + v.toName, cpl), x + 14, y + 12, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(Crew.FACTION[v.faction].name, cpl), x + 14, y + 34, { color: 'steel', scale: 2, shadow: 'dark' });
      bar(ctx, x + 16, y + 62, w - 32, 12, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
      Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? ' LIMP' : ''), x + 14, y + 86, { color: v.limping ? 'red' : 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + '  SUPP ' + v.supplies, x + w - 14, y + 86, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
      if (v.firstMate) Art.text(ctx, Viewport.clipText('MATE ' + v.firstMate.name, cpl), x + 14, y + cardH - 26, { color: 'bone', scale: 2, shadow: 'dark' });
      if (v.status === 'under_attack') acts.push({ label: 'MAN CANNONS', act: 'battle', col: 'red', on: true });
      if (v.status === 'landfall' && !v.stageDone) acts.push({ label: 'ISLAND STAGE', act: 'stage', on: true });
      acts.push({ label: 'WATCH VOYAGE', act: 'deck' });
      if (v.status === 'sailing') {
        var armed = !!(g.cancelArm && Date.now() - g.cancelArm < 4000);
        acts.push({ label: armed ? 'TAP TO CONFIRM' : 'CANCEL COURSE', act: 'cancelcourse', col: armed ? 'red' : '' });
      } else acts.push({ label: 'NEW VOYAGE', act: 'sign' });
    }
    acts.push({ label: 'CREW ROSTER', act: 'crew' });
    y += cardH + 8;
    y = mActions(ctx, sh, acts, y);
    /* crew SOS cards, then the logbook fills what is left */
    var sos = Crew.sosList();
    var bottom = sh.y + sh.h;
    for (var i = 0; i < sos.length && i < 2; i++) {
      var s = sos[i];
      if (port && y + 64 > bottom - 120) break;
      var bt = s.v.boss ? s.v.boss.type : (s.v.encounter || {}).type || 'skelly_sloop';
      if (port) {
        Art.panel(ctx, x, y, w, 64, 'hud');
        Art.text(ctx, Viewport.clipText('SOS ' + s.ownerName + ' ' + Crew.BOSSES[bt].short, 22), x + 12, y + 24, { color: 'red', scale: 2, shadow: 'dark' });
        mBtn(ctx, 'HELP', x + w - 130, y + 2, 126, 60, true, 'red');
        sh.hot.push({ x: x + w - 130, y: y + 2, w: 126, h: 60, act: 'battle2', owner: s.owner });
        y += 72;
      }
    }
    if (!port && sos.length) {
      var s0 = sos[0], bt0 = s0.v.boss ? s0.v.boss.type : (s0.v.encounter || {}).type || 'skelly_sloop';
      Art.panel(ctx, x, y, w, 44, 'hud');
      Art.text(ctx, Viewport.clipText('SOS ' + s0.ownerName + ' ' + Crew.BOSSES[bt0].short, 26), x + 12, y + 14, { color: 'red', scale: 2, shadow: 'dark' });
      mBtn(ctx, 'HELP', x + w - 110, y, 106, 44, true, 'red');
      sh.hot.push({ x: x + w - 110, y: y, w: 106, h: 44, act: 'battle2', owner: s0.owner });
    }
    var ly = port ? y : y + (sos.length ? 52 : 0);
    var lh = bottom - ly;
    if (port) lh = Math.min(lh, Crew.log().length ? 360 : 120);
    if (lh >= 60) {
      Art.panel(ctx, x, ly, w, lh, 'parch');
      Art.text(ctx, sos.length ? 'CREW LOGBOOK' : 'THE CREW IS QUIET', x + 14, ly + 10, { color: 'red', scale: 2, shadow: null });
      var log = Crew.log(), yy = ly + 34, per = Math.floor((w - 28) / 12);
      for (var j = 0; j < log.length; j++) {
        var ls = Art.wrap(log[j].text, per).slice(0, 2);
        if (yy + ls.length * 18 > ly + lh - 6) break;
        for (var k = 0; k < ls.length; k++) Art.text(ctx, ls[k], x + 14, yy + k * 18, { color: 'ink', scale: 2, shadow: null });
        yy += ls.length * 18 + 6;
      }
    }
    return sh.hot;
  }

  /* one crewmate: where they are, how full their ship is, and what a tap does */
  function crewRow(f) {
    var mine = Crew.boarding(), v = f.voyage, cap = f.aboard && (f.aboard === me().id ? me() : Crew.friendById(f.aboard));
    var berths = Crew.berthsFor(f.cosmetics), taken = Crew.guestsOf(f.id).length;
    var klass = berths === 3 ? 'GALLEON' : berths === 2 ? 'BRIG' : 'SLOOP';
    var status = cap ? 'ABOARD ' + cap.name : !v ? 'IN PORT' : v.status === 'under_attack' ? 'CREW SOS ' + v.toName
      : v.status === 'sailing' ? 'TO ' + v.toName + ' ' + Crew.fmtMs(Crew.timeLeft(v)) : 'ARRIVED AT ' + v.toName;
    var here = !!(mine && mine.owner === f.id);
    var act = here ? 'shipleave' : (!cap && taken < berths) ? 'shipjoin' : '';
    return { status: status, ship: cap ? 'AS A GUEST' : klass + ' ' + taken + '/' + berths + ' FILLED', here: here, act: act,
      label: here ? 'LEAVE' : act ? 'JOIN' : cap ? '' : 'FULL', sos: !cap && !!v && v.status === 'under_attack' };
  }
  function myShipLine() {
    var b = Crew.boarding();
    if (b) return 'ABOARD ' + b.name;
    var v = Crew.voyage(), n = Crew.berthsFor({ ship: me().ship }), t = Crew.guestsOf(me().id).length;
    return (v ? 'TO ' + v.toName + ' ' + Crew.fmtMs(Crew.timeLeft(v)) : 'NO VOYAGE') + '  ' + t + '/' + n + ' GUESTS';
  }
  /* the warning before a ship is joined or left: it owns every tap while it is up */
  function drawShipAsk(ctx, g) {
    var ask = g.shipAsk, join = ask.act === 'shipjoin', f = Crew.friendById(ask.owner) || { name: 'THE CAPTAIN' };
    var text = join
      ? 'JOIN ' + f.name + "'S SHIP? YOUR CURRENT VOYAGE IS CANCELLED AND YOUR SLOOP RETURNS TO THE SEA DOG." + (Crew.guestsOf(me().id).length ? ' YOUR OWN GUESTS ARE PUT ASHORE.' : '')
      : 'LEAVE ' + f.name + "'S SHIP? YOU RETURN TO THE SEA DOG ON YOUR OWN SLOOP.";
    var sh = mScreen(ctx, join ? 'JOIN SHIP' : 'LEAVE SHIP', { tag: '', info: '' });
    var x = sh.x, w = sh.w, y = sh.y, bh = 62, ph = Math.min(sh.h - bh - 8, 190);
    Art.panel(ctx, x, y, w, ph, 'parch');
    var ls = Art.wrap(text, Math.floor((w - 28) / 12)).slice(0, Math.max(1, Math.floor((ph - 20) / 18)));
    for (var i = 0; i < ls.length; i++) Art.text(ctx, ls[i], x + 14, y + 12 + i * 18, { color: 'ink', scale: 2, shadow: null });
    var by = y + ph + 8, bw = Math.floor((w - 8) / 2);
    mBtn(ctx, ask.busy ? 'SENDING' : join ? 'JOIN' : 'LEAVE', x, by, bw, bh, !ask.busy, 'red');
    mBtn(ctx, 'STAY', x + bw + 8, by, bw, bh, true, 'wood');
    return [{ x: x, y: by, w: bw, h: bh, act: 'shipyes' }, { x: x + bw + 8, y: by, w: bw, h: bh, act: 'shipno' }];
  }

  function drawCrewMobile(ctx, g) {
    var online = Crew.online();
    var sh = mScreen(ctx, 'CREW ROSTER', {
      tag: online ? (Crew.world().code + ' ' + Crew.S.memberCount + '/4') : 'OFFLINE',
      tagCol: online ? (Crew.netOk() ? 'green' : 'red') : 'steel',
      info: online ? (Crew.netOk() ? Crew.S.crewName : Crew.S.crewName + '  LINK DOWN') : 'LOCAL CREW ' + Crew.S.crewName
    });
    var x = sh.x, w = sh.w, y = sh.y, P = Viewport.PAL, bottom = sh.y + sh.h;
    var cpl = Math.floor((w - 28) / 12);
    var v = Crew.voyage();
    var port = sh.port, capH = port ? 76 : 52, gap = port ? 8 : 4;
    Art.panel(ctx, x, y, w, capH, 'hud');
    rr(ctx, P.brass, x, y, 4, capH);
    /* my own card is the lock switch when I have guests, and the cancel button when aboard */
    var ship = Crew.boarding(), cap = ship && Crew.friendById(ship.owner), helm = null;
    if (cap) {
      if (cap.locked) helm = { label: 'LOCKED', col: 'red' };
      else if (cap.voyage && cap.voyage.status === 'sailing') helm = { label: g.cancelArm && Date.now() - g.cancelArm < 4000 ? 'TAP AGAIN' : 'CANCEL COURSE', col: 'brass', act: 'guestcancel' };
    } else if (online && Crew.guestsOf(me().id).length) {
      helm = Crew.courseLocked() ? { label: 'UNLOCK COURSE', col: 'red', act: 'shiplock' } : { label: 'LOCK COURSE', col: 'brass', act: 'shiplock' };
    }
    if (helm && helm.act) sh.hot.push({ x: x, y: y, w: w, h: capH, act: helm.act });
    if (helm) Art.text(ctx, helm.label, x + w - 14, y + 8, { color: helm.col, align: 'right', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(me().name + ' (YOU)', helm ? Math.max(6, cpl - helm.label.length - 1) : cpl), x + 16, y + 8, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(myShipLine(), cpl), x + 16, y + 30, { color: 'bone', scale: 2, shadow: 'dark' });
    if (port && v && v.firstMate) Art.text(ctx, Viewport.clipText('MATE ' + v.firstMate.name, cpl), x + 16, y + 54, { color: 'steel', scale: 2, shadow: 'dark' });
    y += capH + gap;
    var fv = Crew.friends();
    var rowH = port ? 92 : 43;
    for (var i = 0; i < fv.length; i++) {
      if (y + rowH > bottom - (port ? 84 : 0)) break;
      var f = fv[i], r = crewRow(f), tag = r.here ? 'green' : r.act ? 'brass' : 'steel';
      Art.panel(ctx, x, y, w, rowH, 'hud');
      if (r.sos) rr(ctx, P.red || '#c1121f', x, y, 4, rowH);
      Art.text(ctx, Viewport.clipText(f.name, 20), x + 16, y + (port ? 10 : 5), { color: 'bone', scale: 2, shadow: 'dark' });
      /* landscape rows are two lines: the berth count shares the top line with the action */
      Art.text(ctx, port ? r.label : r.ship + (r.label ? '  ' + r.label : ''), x + w - 14, y + (port ? 10 : 5), { color: tag, align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText(r.status, cpl), x + 16, y + (port ? 34 : 23), { color: r.sos ? 'red' : 'steel', scale: 2, shadow: 'dark' });
      if (port) Art.text(ctx, Viewport.clipText(r.ship, cpl), x + 16, y + 62, { color: tag, scale: 2, shadow: 'dark' });
      if (r.act) sh.hot.push({ x: x, y: y, w: w, h: rowH, act: r.act, owner: f.id });
      y += rowH + gap;
    }
    if (!fv.length) {
      Art.panel(ctx, x, y, w, 76, 'hud');
      Art.text(ctx, 'NO CREWMATES YET.', x + 16, y + 12, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'INVITE: ACCOUNT & CREW.', x + 16, y + 38, { color: 'steel', scale: 2, shadow: 'dark' });
      y += 84;
    }
    if (port && bottom - y >= 60) {
      Art.panel(ctx, x, y, w, Math.min(84, bottom - y), 'hud');
      mLines(ctx, 'EVERYONE ABOARD IS PAID IN FULL, AT THE HELM OR AWAY.', x + 14, y + 12, cpl, Math.max(1, Math.min(3, Math.floor((bottom - y - 16) / 18))), 'steel');
    }
    return sh.hot;
  }

  function drawShop(ctx, g) { return isMob() ? drawShopMobile(ctx, g) : drawShopLegacy(ctx, g); }
  function drawTavern(ctx, g) { return isMob() ? drawTavernMobile(ctx, g) : drawTavernLegacy(ctx, g); }
  function drawTally(ctx, g) { return isMob() ? drawTallyMobile(ctx, g) : drawTallyLegacy(ctx, g); }
  function drawVoyage(ctx, g) { return isMob() ? drawVoyageMobile(ctx, g) : drawVoyageLegacy(ctx, g); }
  function drawCrew(ctx, g) { return g.shipAsk ? drawShipAsk(ctx, g) : isMob() ? drawCrewMobile(ctx, g) : drawCrewLegacy(ctx, g); }
  function drawDeck(ctx, g) {
    if (isMob() && window.Viewport && Viewport.portrait) return drawDeckMobile(ctx, g);
    if (isMob() && window.Viewport && Viewport.landscape) return drawDeckLandscape(ctx, g);
    return drawDeckLegacy(ctx, g);
  }

  /* ================= SHOP ================= */
  function drawShopLegacy(ctx, g) {
    var hot = [];
    scrim(ctx);
    Art.panel(ctx, 8, 6, 464, 308, 'wood');
    Art.text(ctx, 'OUTPOST MARKET', 20, 14, { color: 'white', shadow: 'dark' });
    coin(ctx, 342, 13);
    Art.text(ctx, String(gold()), 358, 16, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, 'PERSONAL', 462, 16, { color: 'grey', align: 'right', shadow: 'dark' });

    /* category tabs: three brass-keyed plaques, the active one lit amber */
    for (var c = 0; c < 3; c++) {
      var x = 20 + c * 108, on = g.shopCat === c;
      plate(ctx, x, 28, 102, 17, on ? 'amber' : 'dark', on);
      Art.text(ctx, CATS[c], x + 51, 33, { color: on ? 'white' : 'teal', align: 'center', shadow: 'dark' });
      /* 56 canvas px = 45.5 CSS px at 390x844; the visible tab stays 17 px high. */
      hot.push({ x: x, y: 0, w: 102, h: 56, act: 'cat', index: c });
    }

    var items = Cosmetics.byCat(CATKEY[g.shopCat]);
    var rows = 7, start = Math.max(0, Math.min(items.length - rows, g.shopScroll || 0));
    if (g.shopSel < start) { start = g.shopSel; g.shopScroll = start; }
    if (g.shopSel >= start + rows) { start = g.shopSel - rows + 1; g.shopScroll = start; }
    var y = 50;
    for (var i = 0; i < rows; i++) {
      var idx = start + i;
      var it = items[idx];
      if (!it) break;
      var sel = idx === g.shopSel;
      var own = Cosmetics.owned(it);
      var eq = Cosmetics.equipped(it);
      var lk = !own && Cosmetics.lockInfo ? Cosmetics.lockInfo(it) : null;
      var locked = !!lk;
      plate(ctx, 20, y, 300, 22, sel ? 'amber' : 'wood', sel);
      Art.text(ctx, it.name, 28, y + 7, { color: eq ? 'gold' : own ? 'grey' : locked ? 'grey' : 'white', shadow: 'dark' });
      var tag = eq ? 'WORN' : own ? 'OWN IT' : it.earn ? 'EARN IT' : lk ? lk.tag : it.price + ' G';
      var col = eq ? 'gold' : own ? 'green' : it.earn ? 'teal' : locked ? 'red' : (gold() >= it.price ? 'gold' : 'red');
      Art.text(ctx, tag, 312, y + 7, { color: col, align: 'right', shadow: 'dark' });
      hot.push({ x: 20, y: y, w: 300, h: 22, act: own ? 'equip' : 'buy', id: it.id });
      y += 24;
    }
    /* shipwright: name the ship, on the same shelf as the stock */
    if (CATKEY[g.shopCat] === 'shipwright' && window.ShipName) {
      var ny = 220;
      plate(ctx, 20, ny, 300, 22, 'dark', false);
      Art.text(ctx, 'NAME YOUR SHIP: ' + ShipName.get(), 28, ny + 7, { color: 'gold', shadow: 'dark' });
      Art.text(ctx, String(ShipName.crest().id || ShipName.crest()).toUpperCase(), 312, ny + 7, { color: 'teal', align: 'right', shadow: 'dark' });
      hot.push({ x: 20, y: ny, w: 300, h: 22, fn: function () { ShipName.open(); } });
    }

    /* scroll rail: a timber spine with brass arrow plates */
    if (items.length > rows) {
      plate(ctx, 324, 50, 16, 184, 'wood', false);
      rr(ctx, '#3d2412', 332, 64, 1, 150);
      Art.text(ctx, 'UP', 332, 56, { color: 'teal', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'DN', 332, 224, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 324, y: 50, w: 16, h: 22, act: 'scroll', index: -1 });
      hot.push({ x: 324, y: 74, w: 16, h: 160, act: 'scroll', index: 1 });
    }

    /* preview + description */
    var cur = items[g.shopSel] || items[0];
    Art.panel(ctx, 348, 50, 112, 160, 'dark');
    Art.text(ctx, 'PREVIEW', 404, 56, { color: 'teal', align: 'center', shadow: 'dark' });
    if (cur && (cur.slot === 'coat' || cur.slot === 'hat' || cur.slot === 'blade' || cur.slot === 'patch')) {
      plate(ctx, 372, 72, 64, 88, 'parch', false);
      var look = {
        coat: cur.slot === 'coat' ? cur.val : Cosmetics.cos().pirate.coat,
        hat: cur.slot === 'hat' ? cur.val : Cosmetics.cos().pirate.hat,
        patch: cur.slot === 'patch' ? cur.val : Cosmetics.cos().pirate.patch,
        blade: cur.slot === 'blade' ? cur.val : Cosmetics.cos().pirate.blade
      };
      var sets = Cosmetics.artFor(look) || Art.pirate;
      var fr = (sets.down && sets.down[0]) || (Art.pirate.down && Art.pirate.down[0]);
      if (fr) ctx.drawImage(fr, 0, 0, 48, 64, 404 - 27, 75, 54, 72);
    } else if (cur) {
      /* ship part swatch: framed sail/cloth with seams and a dithered belly */
      var sw = cur.slot === 'hull' ? (Art.LIVERIES[parseInt(cur.val, 10)] || Art.LIVERIES[0]).sail : '#48cae4';
      Art.panel(ctx, 380, 82, 48, 40, 'wood');
      rr(ctx, '#10141f', 381, 83, 46, 38);
      rr(ctx, sw, 382, 84, 44, 36);
      dith(ctx, 382, 100, 44, 20, sw, '#10141f', 1);
      rr(ctx, '#0b1220', 382, 84, 44, 3);
      rr(ctx, '#fff6d8', 386, 85, 16, 1);
      rr(ctx, '#10141f', 398, 87, 1, 33); rr(ctx, '#10141f', 414, 87, 1, 33);
      Art.text(ctx, cur.slot === 'hull' ? 'SAIL' : cur.slot === 'emblem' ? 'EMBLEM' : cur.slot === 'lantern' ? 'LANTERN' : cur.slot === 'figurehead' ? 'FIGURE' : 'UPGRADE',
        404, 130, { color: 'white', align: 'center', shadow: 'dark' });
    }
    if (cur) {
      Art.text(ctx, cur.name, 404, 150, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.text(ctx, cur.price ? cur.price + ' G' : 'FREE', 404, 162, { color: 'white', align: 'center', shadow: 'dark' });
    }
    Art.panel(ctx, 20, 256, 440, 30, 'parch');
    var curLk = cur && !Cosmetics.owned(cur) && Cosmetics.lockInfo ? Cosmetics.lockInfo(cur) : null;
    if (curLk) {
      Art.wrap(curLk.msg + ' - ' + curLk.how, 70).slice(0, 2).forEach(function (ln, k) {
        Art.text(ctx, ln, 240, 259 + k * 11, { color: 'red', align: 'center', shadow: null });
      });
    } else {
      var desc = cur ? cur.desc : '';
      Art.text(ctx, desc, 240, 265, { color: 'dark', align: 'center', shadow: null });
    }
    Art.text(ctx, 'PERSONAL GOLD ONLY   [B]', 178, 300, { color: 'teal', align: 'center', shadow: 'dark' });
    /* a real CLOSE plate at the bottom-right, clear of the category tabs */
    plate(ctx, 400, 294, 60, 18, 'dark', false);
    Art.text(ctx, 'CLOSE', 430, 299, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 400, y: 294, w: 60, h: 18, act: 'close' });
    hot.push({ x: 0, y: 0, w: W, h: 56, act: 'close' });
    return hot;
  }

  /* ================= TAVERN / CREW HOARD ================= */
  function drawTavernLegacy(ctx, g) {
    var hot = [];
    scrim(ctx);
    Art.panel(ctx, 12, 8, 456, 240, 'wood');
    Art.text(ctx, 'THE GLORIOUS SEA DOG', 20, 16, { color: 'white', shadow: 'dark' });
    Art.text(ctx, 'CREW HOARD ' + hoard() + ' G', 460, 16, { color: 'gold', align: 'right', shadow: 'dark' });
    var wInfo = window.Crew && Crew.world ? Crew.world() : null;
    var multi = window.Crew && Crew.worlds && Crew.worlds().length > 1;
    Art.text(ctx, 'K-11 LEDGER' + (wInfo ? '  -  ' + String(wInfo.name).toUpperCase().slice(0, 18) + ' ' + wInfo.code : '  -  LOCAL CREW') + (multi ? '  [TAP: NEXT WORLD]' : ''),
      20, 28, { color: 'teal', shadow: 'dark' });
    if (multi) hot.push({ x: 16, y: 24, w: 300, h: 14, act: 'worldcycle' });
    var sosNow = window.Crew ? Crew.sosList() : [];
    if (sosNow.length) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.text(ctx, '[!] CREW SOS  ' + sosNow[0].ownerName, 460, 28, { color: blink ? 'red' : 'gold', align: 'right', shadow: 'dark' });
    }

    /* tiers: carved ledger boards, green when open, amber when buyable, navy when locked */
    var y = 42;
    for (var i = 0; i < Crew.TIERS.length; i++) {
      var t = Crew.TIERS[i];
      var owned = Crew.S.hoardTier >= t.n;
      var next = Crew.S.hoardTier === t.n - 1;
      plate(ctx, 20, y, 440, 24, owned ? 'green' : next ? 'amber' : 'dark', next);
      Art.text(ctx, 'STAGE ' + t.n + '  ' + t.name, 28, y + 4, { color: owned ? 'white' : next ? 'gold' : 'grey', shadow: 'dark' });
      if (t.desc) Art.text(ctx, t.desc, 28, y + 14, { color: owned ? 'green' : 'grey', shadow: 'dark' });
      Art.text(ctx, owned ? 'OPEN' : next ? t.cost + ' G' : 'LOCKED', 450, y + 9, { color: owned ? 'green' : next ? 'gold' : 'grey', align: 'right', shadow: 'dark' });
      if (next) hot.push({ x: 20, y: y, w: 440, h: 24, act: 'tier' });
      y += 27;
    }
    Art.text(ctx, 'HIDEOUT KIT-OUT (CREW HOARD)', 20, y + 2, { color: 'teal', shadow: 'dark' });
    y += 14;
    for (var k = 0; k < Crew.KIT.length; k++) {
      var it = Crew.KIT[k];
      var built = !!Crew.S.kit[it.id];
      var x = 20 + (k % 2) * 224, yy = y + Math.floor(k / 2) * 26;
      plate(ctx, x, yy, 216, 22, built ? 'green' : 'wood', false);
      Art.text(ctx, it.name, x + 6, yy + 7, { color: built ? 'grey' : 'white', shadow: 'dark' });
      Art.text(ctx, built ? 'BUILT' : it.cost + ' G', x + 210, yy + 7, { color: built ? 'green' : 'gold', align: 'right', shadow: 'dark' });
      if (!built) hot.push({ x: x, y: yy, w: 216, h: 22, act: 'kit', id: it.id });
    }
    Art.panel(ctx, 20, 248, 232, 58, 'parch');
    Art.text(ctx, 'DONATE TO THE HOARD', 136, 253, { color: 'dark', align: 'center', shadow: null });
    Art.text(ctx, 'PERSONAL GOLD MAKES STAGES.', 136, 264, { color: 'brown', align: 'center', shadow: null });
    button(ctx, 38, 276, 96, 18, 'amber');
    button(ctx, 138, 276, 96, 18, 'amber');
    Art.text(ctx, 'DONATE 100G', 86, 281, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'DONATE 1000G', 186, 281, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: 38, y: 276, w: 96, h: 18, act: 'donate', index: 100 });
    hot.push({ x: 138, y: 276, w: 96, h: 18, act: 'donate', index: 1000 });

    Art.panel(ctx, 260, 250, 200, 56, 'dark');
    Art.text(ctx, 'REST AND SAVE THE VOYAGE', 360, 257, { color: 'teal', align: 'center', shadow: 'dark' });
    button(ctx, 280, 272, 160, 24, 'green');
    Art.text(ctx, '[A] REST HERE', 360, 280, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: 280, y: 272, w: 160, h: 24, act: 'rest' });
    plate(ctx, 20, 300, 56, 18, 'dark', false);
    Art.text(ctx, 'CLOSE', 48, 305, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 20, y: 300, w: 56, h: 18, act: 'close' });
    if (window.Crew && Crew.isFounder && Crew.isFounder()) {
      /* creator-only plate: black iron, red enamel, brass rivets */
      plate(ctx, 339, 301, 122, 16, 'red', false);
      Art.text(ctx, '[RESET CREW]', 400, 306, { color: 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 340, y: 302, w: 120, h: 14, act: 'resetcrew', index: 1 });
    }
    Art.panel(ctx, 20, 196, 68, 18, 'dark');
    Art.text(ctx, 'ARMORY', 54, 201, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 20, y: 196, w: 68, h: 18, act: 'armory' });
    Art.panel(ctx, 330, 300, 138, 18, 'parch');
    Art.text(ctx, 'ACCOUNT & CREW', 399, 305, { color: 'dark', align: 'center', shadow: null });
    hot.push({ x: 330, y: 300, w: 138, h: 18, act: 'account' });
    Art.panel(ctx, 262, 300, 62, 18, 'dark');
    Art.text(ctx, 'PETS', 293, 305, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 262, y: 300, w: 62, h: 18, act: 'pets' });
    /* K-11 restoration: four structural stages, the stalls and the museum */
    /* the tool row sits in the open band above the donate and rest plates */
    if (window.Restoration) {
      Art.panel(ctx, 326, 196, 130, 18, 'dark');
      Art.text(ctx, 'RESTORATION  >', 391, 201, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 326, y: 196, w: 130, h: 18, fn: function () { Game.g.state = 'restore'; } });
    }
    if (window.Rituals) {
      var tb = function (x, w, label, fn) { Art.panel(ctx, x, 196, w, 18, 'dark'); Art.text(ctx, label, x + w / 2, 201, { color: 'gold', align: 'center', shadow: 'dark' }); hot.push({ x: x, y: 196, w: w, h: 18, fn: fn }); };
      tb(92, 82, 'GROG BARREL', function () { Rituals.drink(); });
      tb(178, 52, 'PLAY', function () { Extras.open('play'); });
      tb(234, 140, "CARTOGRAPHER'S TRAILS", function () { Trails.open(); });
      tb(378, 66, 'FIELD LOG', function () { Extras.openHub(5); });
    }
    if (window.Extras && Extras.legendUnlocked()) {
      var pulse = Math.floor(g.time * 3) % 2;
      Art.panel(ctx, 80, 300, 176, 18, 'dark');
      Art.text(ctx, 'HIDDEN STAIRS: SPECTRAL GROTTO', 168, 305, { color: pulse ? 'teal' : 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 80, y: 300, w: 176, h: 18, act: 'stairs' });
    }
    hot.push({ x: 0, y: 0, w: W, h: 56, act: 'close' });
    resetModal(ctx, hot);
    return hot;
  }

  /* ================= TURN-IN TALLY ================= */
  function drawTallyLegacy(ctx, g) {
    var t = g.tally;
    var hot = [];
    scrim(ctx);
    Art.panel(ctx, 54, 18, 372, 284, 'parch');
    /* dark ink header band so the title always reads on parchment */
    Art.panel(ctx, 66, 24, 348, 26, 'dark');
    Art.text(ctx, 'VOYAGE TURN-IN', 240, 31, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    Art.text(ctx, t.ashen ? 'ASHEN CARGO   +50%' : 'OUTPOST HOARDER TALLY', 240, 54, { color: 'brown', align: 'center', shadow: null });
    var y = 70;
    function rule(yy) {
      rr(ctx, '#b9a06b', 74, yy, 270, 1);
      rr(ctx, '#dcc794', 74, yy + 1, 270, 1);
    }
    function line(label, value, col) {
      Art.text(ctx, label, 74, y, { color: 'ink', shadow: null });
      Art.text(ctx, value, 344, y, { color: col || 'ink', align: 'right', shadow: null });
      rule(y + 9);
      y += 16;
    }
    line('BASE LOOT', String(t.base) + ' G');
    if (t.coOpPct > 0) line('CO-OP CREW  +' + t.coOpPct + '%', '+' + (t.total - t.base) + ' G');
    else line('CO-OP CREW', 'SOLO', 'brown');
    y += 6;
    Art.panel(ctx, 68, y - 4, 284, 40, 'dark');
    Art.text(ctx, '+PERSONAL GOLD', 78, y + 2, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, '+' + t.personal + ' G', 344, y + 2, { color: 'gold', align: 'right', shadow: 'dark' });
    Art.text(ctx, '+CREW HOARD', 78, y + 16, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, '+' + t.hoard + ' G', 344, y + 16, { color: 'green', align: 'right', shadow: 'dark' });
    y += 44;
    Art.text(ctx, 'FACTION REPUTATION', 74, y, { color: 'ink', shadow: null });
    Art.text(ctx, '+' + t.rep + ' XP', 344, y, { color: 'ink', align: 'right', shadow: null });
    y += 18;
    rr(ctx, '#8a7346', 74, y, 270, 1);
    rr(ctx, '#8a7346', 74, y + 1, 270, 1);
    y += 9;
    line('TOTAL PAYOUT', String(t.total) + ' G');
    if (t.mateBonus) {
      Art.text(ctx, 'FIRST MATE ' + t.mateName, 74, y, { color: 'ink', shadow: null });
      Art.text(ctx, '+' + t.mateBonus + ' G', 344, y, { color: 'ink', align: 'right', shadow: null });
      y += 12;
      Art.text(ctx, 'PAID AS BONUS GOLD, NOT TAKEN FROM YOU.', 240, y, { color: 'brown', align: 'center', shadow: null });
      y += 12;
    }
    Art.text(ctx, 'PERSONAL ' + gold() + '   HOARD ' + hoard(), 240, Math.min(240, y + 10), { color: 'ink', align: 'center', shadow: null });
    Art.panel(ctx, 148, 252, 184, 22, 'dark');
    Art.text(ctx, Viewport.hint('[A] STOW THE TALLY', 'TAP TO STOW THE TALLY'), 240, 259, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: H, act: 'close' });
    return hot;
  }

  /* Native phone Tally: real header, one full-width ledger row per line item, one STOW plate. */
  function drawTallyMobile(ctx, g) {
    var t = g.tally || { base: 0, total: 0, personal: 0, hoard: 0, rep: 0, coOpPct: 0 };
    var sh = mScreen(ctx, 'VOYAGE TURN-IN', {
      tag: t.ashen ? 'ASHEN CARGO +50%' : 'OUTPOST TALLY',
      tagCol: t.ashen ? 'red' : 'brass',
      info: 'PERSONAL ' + gold() + ' G   HOARD ' + hoard() + ' G'
    });
    var hot = sh.hot, port = sh.port, x = sh.x, w = sh.w, y = sh.y, bottom = sh.y + sh.h;
    var rows = [
      ['BASE LOOT', String(t.base) + ' G', 'bone'],
      ['CO-OP CREW', t.coOpPct > 0 ? '+' + t.coOpPct + '%   +' + (t.total - t.base) + ' G' : 'SOLO', t.coOpPct > 0 ? 'green' : 'steel'],
      ['+PERSONAL GOLD', '+' + t.personal + ' G', 'brass'],
      ['+CREW HOARD', '+' + t.hoard + ' G', 'green'],
      ['FACTION REPUTATION', '+' + t.rep + ' XP', 'bone'],
      ['TOTAL PAYOUT', String(t.total) + ' G', 'brass']
    ];
    if (t.mateBonus) rows.push(['FIRST MATE ' + String(t.mateName || '').toUpperCase(), '+' + t.mateBonus + ' G', 'steel']);
    var bh = port ? 64 : 46, gap = port ? 6 : 3;
    var actY = port ? bottom - bh : 0;
    var rh = port ? Math.min(72, Math.floor((actY - 10 - y - (rows.length - 1) * gap) / rows.length)) : Math.min(40, Math.floor((bottom - y - (rows.length - 1) * gap) / rows.length));
    rh = Math.max(port ? 40 : 26, rh);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], ry = y + i * (rh + gap);
      var dark = r[0] === 'TOTAL PAYOUT';
      Art.panel(ctx, x, ry, w, rh, dark ? 'parch' : 'hud');
      var vw2 = Art.textWidth(r[1], 2);
      var ty = ry + Math.round((rh - 14) / 2);
      Art.text(ctx, Viewport.fitText(r[0], Math.max(60, w - 28 - vw2 - 14), 2), x + 14, ty, { color: dark ? 'brown' : 'steel', scale: 2, shadow: dark ? null : 'dark' });
      Art.text(ctx, r[1], x + w - 14, ty, { color: dark ? 'ink' : r[2], align: 'right', scale: 2, shadow: dark ? null : 'dark' });
    }
    if (t.mateBonus && port && y + rows.length * (rh + gap) + 22 < actY) {
      Art.text(ctx, 'PAID AS BONUS GOLD, NOT TAKEN FROM YOU.', x + 12, y + rows.length * (rh + gap) + 2, { color: 'steel', scale: 2, shadow: 'dark' });
    }
    mActions(ctx, sh, [{ label: 'TAP TO STOW THE TALLY', act: 'close', on: true }], port ? actY : 0);
    return hot;
  }

  /* ================= VOYAGE TABLE ================= */
  /* carved gauge: dark well, solid 3-tone fill, brass caps and tick marks; no gloss strip */
  function bar(ctx, x, y, w, h, frac, col, back) {
    var f = Math.max(0, Math.min(1, frac));
    var fw = Math.round(w * f);
    rr(ctx, '#10141f', x - 1, y - 1, w + 2, h + 2);
    rr(ctx, back || '#0b1218', x, y, w, h);
    dith(ctx, x, y + 1, w, h - 2, '#16222c', back || '#0b1218', 0);
    if (fw > 0) {
      rr(ctx, col || '#f9c74f', x, y, fw, h);
      rr(ctx, '#fff6d8', x, y, fw, 1);
      rr(ctx, '#7a5214', x, y + h - 1, fw, 1);
      for (var tx = x + 7; tx < x + fw; tx += 9) rr(ctx, '#3d2412', tx, y + 2, 1, h - 3);
    }
    rr(ctx, '#c9a227', x - 1, y - 1, 2, h + 2);
    rr(ctx, '#c9a227', x + w - 1, y - 1, 2, h + 2);
    px(ctx, '#fff6d8', x - 1, y - 1); px(ctx, '#fff6d8', x + w, y - 1);
  }

  function shipSpecFor(f) {
    if (f && f.cosmetics && f.cosmetics.ship) return f.cosmetics.ship;
    return Cosmetics.shipSpec();
  }

  function drawVoyageLegacy(ctx, g) {
    var hot = [];
    var v = Crew.voyage();
    Art.panel(ctx, 332, 36, 128, 236, 'dark');
    Art.text(ctx, 'VOYAGE TABLE', 396, 42, { color: 'gold', align: 'center', shadow: 'dark' });
    var lbl = v ? (v.status === 'under_attack' ? 'UNDER ATTACK' : v.status === 'landfall' ? 'LANDFALL' : v.status === 'done' ? 'DONE' : 'SAILING') : 'NO VOYAGE';
    Art.text(ctx, lbl, 396, 56, { color: v && v.status === 'under_attack' ? 'red' : 'teal', align: 'center', shadow: 'dark' });
    if (window.Emissary && Emissary.active && Emissary.active()) {
      Art.text(ctx, 'G' + Emissary.grade(), 456, 56, { color: 'gold', align: 'right', shadow: 'dark' });
    }
    if (!v) {
      Art.text(ctx, 'SIGN A CREW VOYAGE', 396, 80, { color: 'white', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'AND SPLIT THE LOOT', 396, 92, { color: 'grey', align: 'center', shadow: 'dark' });
      if (window.Emissary && Emissary.active && Emissary.active()) {
        Art.text(ctx, 'EMISSARY ' + Emissary.grade() + '  x' + Emissary.mult().toFixed(2), 396, 64, { color: 'gold', align: 'center', shadow: 'dark' });
        Art.text(ctx, 'JOBS LOCKED TO ' + Emissary.FACTIONS[Emissary.active()].short, 396, 76, { color: 'red', align: 'center', shadow: 'dark' });
      }
      Art.text(ctx, '60% PERSONAL', 396, 110, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.text(ctx, '40% HOARD', 396, 122, { color: 'green', align: 'center', shadow: 'dark' });
      button(ctx, 344, 140, 104, 22, 'green');
      Art.text(ctx, Viewport.hint('[A] SIGN', 'SIGN'), 396, 148, { color: 'white', align: 'center', shadow: 'dark' });
      /* hit area is taller than the 22px plate so a thumb lands on it (nothing else lives below) */
      hot.push({ x: 336, y: 128, w: 120, h: 62, act: 'sign' });
      Art.text(ctx, crewHint(), 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
      return hot;
    }
    Art.text(ctx, 'TO ' + v.toName, 396, 68, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, Crew.FACTION[v.faction].name, 396, 78, { color: 'brown', align: 'center', shadow: 'dark' });
    bar(ctx, 344, 90, 104, 6, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? ' LIMP' : ''), 396, 100, { color: v.limping ? 'red' : 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + '  SUPP ' + v.supplies, 396, 112, { color: 'grey', align: 'center', shadow: 'dark' });
    if (v.firstMate)     Art.text(ctx, v.firstMate.name, 396, 124, { color: 'teal', align: 'center', shadow: 'dark' });

    var y = 140;
    function btn(label, act, col) {
      var w = 104;
      button(ctx, 344, y, w, 19, col === '#c1121f' ? 'red' : 'dark');
      Art.text(ctx, label, 396, y + 6, { color: 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 344, y: y, w: w, h: 19, act: act });
      y += 22;
    }
    if (v.status === 'under_attack') btn('MAN CANNONS', 'battle', '#c1121f');
    if (v.status === 'landfall' && !v.stageDone) btn('ISLAND STAGE', 'stage');
    btn('WATCH VOYAGE', 'deck');
    /* a sailing voyage can only be cancelled (signing another would do nothing); two taps, the first arms it */
    if (v.status === 'sailing') {
      var armed = !!(g.cancelArm && Date.now() - g.cancelArm < 4000);
      btn(armed ? 'TAP TO CONFIRM' : 'CANCEL COURSE', 'cancelcourse', armed ? '#c1121f' : '');
    } else btn('NEW VOYAGE', 'sign');
    btn('CREW ROSTER', 'crew');
    hot.push({ x: 20, y: 36, w: 300, h: 12, act: 'close' });

    /* big left panel: crew SOS + logbook */
    Art.panel(ctx, 20, 36, 300, 236, 'parch');
    var sos = Crew.sosList();
    var ly = 44;
    if (sos.length) {
      Art.text(ctx, '[!] CREW SOS', 30, 44, { color: 'red', scale: 2, shadow: null });
      ly = 62;
      for (var i = 0; i < sos.length && i < 2; i++) {
        var s = sos[i];
        var bt = s.v.boss ? s.v.boss.type : (s.v.encounter || {}).type || 'skelly_sloop';
        var bn = (s.v.boss && s.v.boss.name) || Crew.BOSSES[bt].short;
        if (bt === 'megalodon' && window.Bosses && Bosses.megName) bn = Bosses.megName(Bosses.megVariant(s.v));
        Art.text(ctx, s.ownerName, 30, ly, { color: 'dark', shadow: null });
        Art.text(ctx, bn, 30, ly + 10, { color: 'red', shadow: null });
        button(ctx, 206, ly - 2, 104, 18, 'red');
        Art.text(ctx, 'MAN CANNONS', 258, ly + 3, { color: 'white', align: 'center', shadow: null });
        hot.push({ x: 206, y: ly - 2, w: 104, h: 18, act: 'battle2', owner: s.owner });
        ly += 26;
      }
      ly += 2;
    } else {
      Art.text(ctx, 'THE CREW IS QUIET.', 170, 46, { color: 'dark', align: 'center', shadow: null });
      Art.text(ctx, '35% OF VOYAGES MEET A MONSTER.', 170, 58, { color: 'brown', align: 'center', shadow: null });
      ly = 76;
    }
    Art.text(ctx, 'CREW LOGBOOK', 30, ly, { color: 'dark', shadow: null });
    ly += 11;
    var log = Crew.log();
    for (var j = 0; j < log.length && j < 7; j++) {
      var txt = log[j].text;
      if (txt.length > 40) txt = txt.slice(0, 39) + '.';
      Art.text(ctx, txt, 30, ly, { color: j === 0 ? 'dark' : 'brown', shadow: null });
      ly += 10;
    }
    Art.text(ctx, crewHint(), 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
    return hot;
  }
  /* touch phones already have a CLOSE plate and tappable rows, so the key legend only shows on desktop */
  function crewHint() { return Viewport.hint('[<] [>] SWITCH   [B] CLOSE   [A] OPEN', ''); }

  /* ================= CREW / FIRST MATE BOARDING ================= */
  function drawCrewLegacy(ctx, g) {
    var hot = [];
    Art.panel(ctx, 12, 36, 456, 240, 'parch');
    Art.text(ctx, 'CREW ROSTER  -  ' + Crew.S.crewName, 28, 44, { color: 'dark', shadow: null });
    Art.text(ctx, Crew.online() ? 'LIVE ' + (Crew.world().code) + '  ' + Crew.S.memberCount + '/4' + (Crew.netOk() ? '' : '  LINK DOWN') : 'OFFLINE - LOCAL CREW', 456, 44, { color: Crew.online() ? (Crew.netOk() ? 'green' : 'red') : 'brown', align: 'right', shadow: null });
    var y = 62;
    /* me */
    plate(ctx, 24, y - 4, 432, 30, 'amber', false);
    Art.text(ctx, me().name + ' (YOU)', 32, y, { color: 'dark', shadow: null });
    var v = Crew.voyage();
    Art.text(ctx, v ? 'TO ' + v.toName + '  ' + Crew.fmtMs(Crew.timeLeft(v)) : 'NO VOYAGE SIGNED', 32, y + 11, { color: 'brown', shadow: null });
    if (v && v.firstMate) Art.text(ctx, 'MATE ' + v.firstMate.name, 448, y + 11, { color: 'brown', align: 'right', shadow: null });
    y += 34;

    var fv = Crew.friends();
    if (!fv.length) Art.text(ctx, 'NO CREWMATES YET. INVITE FRIENDS FROM ACCOUNT & CREW.', 240, y + 20, { color: 'brown', align: 'center', shadow: null });
    for (var i = 0; i < fv.length; i++) {
      var f = fv[i], r = crewRow(f);
      plate(ctx, 24, y - 4, 432, 38, r.sos ? 'red' : 'wood', false);
      Art.text(ctx, f.name, 32, y, { color: 'dark', shadow: null });
      Art.text(ctx, r.status, 448, y, { color: r.sos ? 'red' : 'brown', align: 'right', shadow: null });
      Art.text(ctx, r.ship, 32, y + 11, { color: 'brown', shadow: null });
      if (r.act) {
        button(ctx, 320, y + 20, 128, 15, r.here ? 'green' : 'wood');
        Art.text(ctx, r.here ? 'LEAVE SHIP' : 'JOIN SHIP', 384, y + 24, { color: 'white', align: 'center', shadow: null });
        hot.push({ x: 24, y: y - 4, w: 432, h: 38, act: r.act, owner: f.id });
      }
      y += 42;
      if (y > 190) break;
    }
    if (window.ShipName && ShipName.plaque) ShipName.plaque(ctx, 24, 220, 150, ShipName.crest());
    Art.text(ctx, 'TAP A CREWMATE TO SAIL ON THEIR SHIP.', 240, 248, { color: 'brown', align: 'center', shadow: null });
    Art.text(ctx, 'EVERYONE ABOARD IS PAID IN FULL.', 240, 260, { color: 'brown', align: 'center', shadow: null });
    Art.text(ctx, crewHint(), 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 12, y: 36, w: 456, h: 10, act: 'close' });
    return hot;
  }

  /* ================= WATCH VOYAGE (3/4 open-ocean view, legacy name drawDeckLegacy) ================= */
  function deckInfo() {
    var boarded = Crew.boarding();
    var friend = boarded ? Crew.friendById(boarded.owner) : null;
    var v = friend ? friend.voyage : Crew.voyage();
    return { v: v, friend: friend };
  }
  function deckCaptain(info) {
    var friend = info.friend;
    var isMate = !!friend;
    return {
      isMate: isMate,
      captain: isMate ? { name: friend.name, cosmetics: friend.cosmetics } : { name: me().name, cosmetics: me().cosmetics },
      spec: isMate ? shipSpecFor(friend) : Cosmetics.shipSpec()
    };
  }
  /* Watch Voyage world speed: the whole sea (life lanes, foam streaks, isle surf) streams left -> right
     at this pace while under sail, and holds still when the crew has anchored for an encounter. */
  function tripPace(v) {
    if (!v || v.status !== 'sailing') return 0;
    return v.limping ? 22 : 40;
  }
  function tripProgress(v) {
    if (!v) return 0;
    if (v.status === 'landfall' || v.status === 'arrived') return 1;
    var total = (v.arrivalAt || 0) - (v.startedAt || 0);
    if (!(total > 0)) return 0;
    return Math.max(0, Math.min(1, 1 - Crew.timeLeft(v) / total));
  }
  /* Flat destination isle on the horizon: a speck at cast-off that swells into a headland with palms,
     a pale beach and a harbour lamp as the voyage nears its port. */
  function distantIsle(ctx, g, v, o) {
    if (o.isleX === undefined) return;
    var p = tripProgress(v);
    var k = o.isleK || 1;
    var x = Math.round(o.isleX);
    var hy = Math.round(o.horizon) + (v.status === 'sailing' ? Math.round(Math.sin(g.time * 1.1)) : 0);
    var halfW = Math.max(5, Math.round((9 + 31 * p) * k));
    var rise = Math.max(3, Math.round((4 + 16 * p) * k));
    var hill = Math.max(3, Math.round((5 + 17 * p) * k));
    /* sea-level shadow / surf line under the isle */
    rr(ctx, '#0f3042', x - halfW - 2, hy + 1, halfW * 2 + 4, 1);
    rr(ctx, '#bfe8f3', x - Math.round(halfW * 0.55), hy + 2, Math.max(4, Math.round(halfW * 0.9)), 1);
    /* rock foot: cool blue-green silhouette that warms as the isle draws near */
    var footY = hy - rise;
    rr(ctx, p > 0.6 ? '#2c5c4d' : '#254b56', x - halfW, footY, halfW * 2, rise);
    /* stepped headland: four stacked terraces narrowing toward the crown */
    var steps = 4;
    for (var si = 0; si < steps; si++) {
      var frac = (si + 1) / steps;
      var sw = Math.max(4, Math.round(halfW * 2 * (1 - 0.68 * frac)));
      var sh = Math.max(2, Math.round(hill / steps));
      var sx0 = x - Math.round(sw / 2) + ((si & 1) ? Math.round(k) : -Math.round(k));
      var sy0 = footY - sh * (si + 1);
      rr(ctx, si === steps - 1 ? '#1d5243' : (si & 1 ? '#235c4a' : '#2a6650'), sx0, sy0, sw, sh);
      if (si < steps - 1) rr(ctx, '#1b4c40', sx0 + sw - Math.max(2, Math.round(4 * k)), sy0, Math.max(2, Math.round(4 * k)), sh);
    }
    /* two flat crowns of trees on the terraces once resolved */
    if (p > 0.5) {
      var tw = Math.max(2, Math.round(5 * k));
      rr(ctx, '#144233', x - Math.round(halfW * 0.44), footY - Math.round(hill * 0.62), tw, Math.max(2, Math.round(2 * k)));
      rr(ctx, '#1d5a3a', x - Math.round(halfW * 0.44) - Math.max(1, Math.round(2 * k)), footY - Math.round(hill * 0.62) - Math.max(1, Math.round(k)), tw + Math.max(2, Math.round(4 * k)), Math.max(1, Math.round(k)));
      rr(ctx, '#144233', x + Math.round(halfW * 0.22), footY - Math.round(hill * 0.82), tw, Math.max(2, Math.round(3 * k)));
      rr(ctx, '#1d5a3a', x + Math.round(halfW * 0.22) - Math.max(1, Math.round(2 * k)), footY - Math.round(hill * 0.82) - Math.max(1, Math.round(k)), tw + Math.max(2, Math.round(4 * k)), Math.max(1, Math.round(k)));
    }
    /* pale beach strip and surf where the foot meets the sea */
    if (p > 0.12) {
      var bw = Math.max(4, Math.round(halfW * 1.12));
      rr(ctx, '#d9c28e', x - bw, hy - Math.max(1, Math.round(2 * k)), bw * 2, Math.max(1, Math.round(2 * k)));
      rr(ctx, '#fff3d0', x - Math.round(bw * 0.62), hy, Math.max(4, Math.round(bw * 1.24)), Math.max(1, Math.round(k)));
    }
    /* palms on the forward slope once the isle is close */
    if (p > 0.55) {
      var pxp = Math.max(1, Math.round(1.6 * k));
      for (var pi = 0; pi < 2; pi++) {
        var tx = x - Math.round(halfW * (pi ? 0.30 : 0.62)) + pi * Math.round(3 * k);
        var ty = footY - Math.round(hill * 0.62) + Math.round(2 * k);
        var th = Math.round((7 + (pi ? 0 : 3)) * k);
        rr(ctx, '#0f3327', tx, ty - th, Math.max(1, pxp - 1), th);
        rr(ctx, '#1d5a3a', tx - pxp * 2, ty - th - Math.max(1, Math.round(k)), pxp * 5, Math.max(1, Math.round(k)));
        rr(ctx, '#0f3327', tx - pxp * 3, ty - th + Math.max(1, Math.round(k)), pxp * 2, Math.max(1, Math.round(k)));
        rr(ctx, '#0f3327', tx + pxp * 2, ty - th + Math.max(1, Math.round(k)), pxp * 2, Math.max(1, Math.round(k)));
        rr(ctx, '#2f7a4c', tx - pxp, ty - th - Math.max(2, Math.round(2 * k)), pxp * 3, Math.max(1, Math.round(k)));
      }
    }
    /* harbour lamp and drifting glints near port */
    if (p > 0.35) {
      var lx = x + Math.round(halfW * 0.56), ly = footY - Math.round(rise * 0.4) + Math.round(2 * k);
      rr(ctx, '#14100c', lx - 1, ly - Math.max(2, Math.round(3 * k)), Math.max(3, Math.round(3 * k)), Math.max(3, Math.round(3 * k)));
      if (Math.sin(g.time * 2.6) > -0.2) {
        rr(ctx, '#ffd76a', lx, ly - Math.max(1, Math.round(2 * k)), Math.max(1, Math.round(k)), Math.max(2, Math.round(2 * k)));
        rr(ctx, '#fff3d0', lx, ly - Math.max(1, Math.round(2 * k)), 1, Math.max(1, Math.round(k)));
      }
      if (p > 0.7) {
        var gs = (g.time * 2.2) % 1;
        rr(ctx, '#fff3d0', x + Math.round(halfW * (0.35 + gs * 0.4)), footY - Math.round(hill * 0.5) - Math.round(gs * 6 * k), 1, 1);
        rr(ctx, '#bfe8f3', x - Math.round(halfW * (0.5 - gs * 0.3)), footY - Math.round(rise * 0.5) - Math.round(gs * 5 * k), 1, 1);
      }
    }
  }
  /* Hard white curl and droplets thrown back from the bow as it cuts the swell. */
  function tripBowSpray(ctx, bx, wy, t, sc, W) {
    if (bx < 0 || bx > W) return;
    var s = sc || 1;
    var px = Math.round(bx), py = Math.round(wy) + 2;
    for (var i = 0; i < 7; i++) {
      var ph = (t * 2.4 + i * 0.17) % 1;
      var fx2 = px + Math.round(i * 3 * s) - 2 + Math.round(ph * 7 * s);
      var fy2 = py - 2 - Math.round(ph * (3 + i) * 0.8 * s);
      rr(ctx, i % 3 === 0 ? '#ffffff' : '#e8fbff', fx2, fy2, Math.max(2, Math.round(2 * s)), 1);
      if (i % 2 === 0) rr(ctx, '#bfe8f3', fx2 + Math.round(2 * s), fy2 + 1, Math.max(1, Math.round(s)), 1);
    }
    rr(ctx, '#e8fbff', px - Math.round(2 * s), py - 1, Math.round(10 * s), 1);
    rr(ctx, '#ffffff', px, py - 2, Math.round(6 * s), 1);
    rr(ctx, '#bfe8f3', px - Math.round(5 * s), py, Math.round(14 * s), 1);
  }
  /* Supply barrels that drift left -> right past the watch ship: gentle current, bobbing and a foam
     wake, with the tap target travelling with each barrel. */
  function tripBarrels(ctx, g, v, W, cfg, out) {
    var count = Math.max(0, 3 - (v.barrelsCollected || 0));
    if (!count || !cfg || !(window.Px && Px.B && Px.B.barrel)) return;
    var im = Px.B.barrel, sc = cfg.scale || 1;
    var bw = Math.round(im.width * sc), bh = Math.round(im.height * sc);
    var span = W + 96;
    var moving = v.status === 'sailing';
    var spdBase = moving ? (cfg.speed || 12) : 0;
    for (var b = 0; b < count && b < 3; b++) {
      var spd = spdBase + (moving ? b * 4 : 0);
      var raw = ((cfg.offset || 0) + b * (span / 3) + g.time * spd) % span;
      if (raw < 0) raw += span;
      var bx = Math.round(raw) - 48;
      var bobY = Math.sin(g.time * 2.1 + b * 1.9);
      var by = Math.round((cfg.y || 0) + b * (cfg.step || 12) + bobY * 2);
      if (bx < -bw - 12 || bx > W + 12) continue;
      ctx.fillStyle = 'rgba(8,30,44,.42)'; ctx.fillRect(bx - 2, by + bh - 3, bw + 6, 4);
      rr(ctx, '#bfe8f3', bx - 4, by + bh + 2, 5, 1); rr(ctx, '#bfe8f3', bx - 10, by + bh + 2, 2, 1);
      rr(ctx, '#ffffff', bx + 2, by + bh + 2, 1, 1); rr(ctx, '#ffffff', bx + bw - 2, by + bh + 1, 1, 1);
      rr(ctx, '#bfe8f3', bx + 1, by + bh - 1, Math.max(2, bw - 2), 1);
      ctx.drawImage(im, bx, by, bw, bh);
      if (out) out.push({ x: bx, y: by, w: bw, h: bh, index: b });
    }
  }
  function addBarrelHot(hot, spots, cfg) {
    if (!spots || !cfg) return;
    var pad = cfg.pad || 8, mh = cfg.minHit || 48;
    /* keep every barrel tap rect inside the viewport (no negative or off-screen hit boxes) */
    var V = window.Viewport || {}, vw = V.w || W, vh = V.h || H;
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      var rw = Math.max(mh, s.w + pad * 2), rh = Math.max(mh, s.h + pad * 2);
      var rx = Math.max(0, Math.min(Math.max(0, vw - rw), s.x - pad)), ry = Math.max(0, Math.min(Math.max(0, vh - rh), s.y - pad));
      hot.push({ x: rx, y: ry, w: rw, h: rh, act: 'barrel', index: s.index });
    }
  }

  /* Flat GBA sea, open-sea life/wake and the 3/4 ship. Shared by Watch Voyage, its frozen menu
     backdrop and the desktop legacy view so every path has the same living ocean. */
  function deckScene(ctx, g, info, o) {
    var v = info.v, cap = deckCaptain(info);
    var atk = v.status === 'under_attack';
    var moving = v.status === 'sailing';
    var amp = o.scale >= 1.3 ? 2 : 1;
    var bob = moving ? Math.round(Math.sin(g.time * 2.1) * amp) : 0;
    var surge = moving ? Math.round(Math.sin(g.time * 1.25 + 0.7) * amp) : 0;
    var spec = cap.spec, W = o.w, H = o.h, hor = o.horizon, sx = o.shipX + surge, sy = o.shipY + bob, sc = o.scale;
    var nightV = !!(window.Life && Life.night && Life.night());
    if (window.ShipRaster && ShipRaster.seaScene) {
      ShipRaster.seaScene(ctx, g.time, { w: W, h: H, horizon: hor, night: nightV, dark: atk });
      ShipRaster.gulls(ctx, g.time, hor, W, o.gullY);
    } else {
      rr(ctx, '#12303f', 0, 0, W, H);
    }
    var pace = tripPace(v);
    var seaFloor = o.itemBottom !== undefined ? o.itemBottom : H;
    if (window.Life && Life.openSea) {
      Life.openSea(ctx, 0, hor, W, H, g.time, {
        mode: 'view', horizon: hor, travel: pace, itemBottom: seaFloor,
        wake: { x: sx + (o.wakeDx || 26), y: sy + (o.wakeDy || 8), dir: -1, s: (o.wakeS || 1.15), len: moving ? 76 : 54, strength: 1 }
      });
    }
    distantIsle(ctx, g, v, { isleX: o.isleX, isleK: o.isleK, horizon: hor });
    if (o.barrels) tripBarrels(ctx, g, v, W, o.barrels, o.barrels.out);
    if (moving) {
      /* foam streaks streaming left -> right past the hull with depth parallax, clamped to the visible sea */
      var seaTop = hor + 16, seaBot = Math.min(H - 8, seaFloor - 2);
      if (seaBot > seaTop) {
        for (var si = 0; si < 9; si++) {
          var r = si / 8;
          var ly = seaTop + ((si * 131 + 43) % (seaBot - seaTop));
          var lw = 6 + (si % 3) * 4 + Math.round(r * 4);
          var lspd = pace * (0.5 + r * 0.9) + si * 3;
          var lx = -40 + ((g.time * lspd + si * 97) % (W + 120));
          rr(ctx, si % 2 ? '#9fe0d8' : '#bfe8f3', lx, ly, lw, 1);
          rr(ctx, '#e8fbff', lx + 2, ly - 1, Math.max(2, lw - 4), 1);
          if (si % 3 === 0) rr(ctx, '#dff8ff', lx + Math.round(lw * 0.4), ly + 1, Math.max(2, Math.round(lw * 0.5)), 1);
        }
      }
    }
    var wlGeo = null;
    if (window.ShipRaster && ShipRaster.water) wlGeo = ShipRaster.water(ctx, spec, sx, sy, sc, { flip: false, wake: 1 });
    var drew = false;
    if (window.ShipRaster && ShipRaster.draw) {
      drew = ShipRaster.draw(ctx, spec, sx, sy, sc, {
        mode: 'sail', frame: ShipRaster.frame(g.time * 1.3), flip: false,
        crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal(cap.captain.cosmetics) : null
      });
    }
    if (!drew && window.Px && Px.ready && Px.ready() && o.legacy) {
      /* legacy first-person fallback until raster sprites decode */
      Px.scene(ctx, {
        t: g.time, weather: Px.weatherFor(v), cam: 0, livery: null, spec: spec,
        cosmetics: cap.captain.cosmetics, mate: cap.isMate ? null : (v.firstMate || null), playing: false, noBarrels: true
      });
    }
    if (moving && wlGeo && wlGeo.half) tripBowSpray(ctx, wlGeo.x - wlGeo.half, wlGeo.y, g.time, sc, W);
    /* crow's nest keg load rides the ship's own painted nest (or the first-person nest in the Px fallback) */
    if (window.Arc && Arc.nest) Arc.nest(ctx, g, {
      spec: spec, x: sx, y: sy, scale: sc, maxX: W - 4,
      drew: drew, fallback: !drew && !!(o.legacy && window.Px && Px.ready && Px.ready())
    });
    return { spec: spec, captain: cap.captain, isMate: cap.isMate, atk: atk, drew: drew };
  }

  /* Frozen backdrop shown whenever a menu opens from Watch Voyage (Music, Galley, etc.). */
  function drawDeckBackdrop(ctx, g) {
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H, port = !!(V && V.portrait);
    var info = deckInfo();
    /* landscape Play docks right, so its frozen ship backdrop shifts left and up clear of the panel and D-pad */
    var dockR = !port && V && V.landscape && window.Extras && Extras.current && Extras.current() === 'play';
    if (info.v) {
      if (port) deckScene(ctx, g, info, { w: vw, h: vh, horizon: 270, shipX: 240, shipY: 386, scale: 1.38, wakeDx: 24, wakeDy: 9, wakeS: 1.02 });
      else if (dockR) deckScene(ctx, g, info, { w: vw, h: vh, horizon: 72, shipX: 124, shipY: 168, scale: 0.98, wakeDx: 24, wakeDy: 7, wakeS: 0.82 });
      else deckScene(ctx, g, info, { w: vw, h: vh, horizon: 72, shipX: Math.round(vw / 2), shipY: 216, scale: 1.08, wakeDx: 27, wakeDy: 8, wakeS: 0.92 });
    } else if (window.ShipRaster && ShipRaster.seaScene) {
      var hor = port ? 270 : 72;
      var sx0 = port ? 240 : (dockR ? 124 : Math.round(vw / 2)), sy0 = port ? 386 : (dockR ? 168 : 216), sc0 = port ? 1.38 : (dockR ? 0.98 : 1.08);
      ShipRaster.seaScene(ctx, g.time, { w: vw, h: vh, horizon: hor });
      ShipRaster.gulls(ctx, g.time, hor, vw, port ? 190 : null);
      if (window.Life && Life.openSea) Life.openSea(ctx, 0, hor, vw, vh, g.time, {
        mode: 'view', horizon: hor, wake: { x: sx0 + 24, y: sy0 + 9, dir: -1, s: port ? 1.02 : 0.92, len: 54, strength: 1 }
      });
      var spec0 = (window.Cosmetics && Cosmetics.shipSpec) ? Cosmetics.shipSpec() : { livery: 0, klass: 'sloop' };
      if (ShipRaster.water) ShipRaster.water(ctx, spec0, sx0, sy0, sc0, { flip: false, wake: 1 });
      if (ShipRaster.draw) ShipRaster.draw(ctx, spec0, sx0, sy0, sc0, {
        mode: 'sail', frame: ShipRaster.frame(g.time * 1.3), flip: false,
        crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal() : null
      });
    } else {
      rr(ctx, '#12303f', 0, 0, vw, vh);
    }
    /* gentle flat veil keeps menu panels readable without hiding the ship */
    ctx.fillStyle = port ? 'rgba(6,12,18,.24)' : 'rgba(6,12,18,.14)';
    ctx.fillRect(0, 0, vw, vh);
  }

  function deckBtn(ctx, hot, x, y, w, h, label, act, color) {
    Art.panel(ctx, x, y, w, h, 'hud');
    var lines = window.Extras && Extras.labelLines ? Extras.labelLines(label, Math.max(4, Math.floor((w - 14) / 12)), 2) : [label];
    var lh = 16, ty = y + Math.round((h - (lines.length === 1 ? 14 : lines.length * lh - 2)) / 2);
    for (var i = 0; i < lines.length; i++) {
      Art.text(ctx, lines[i], x + w / 2, ty + i * lh, { color: color || 'gold', align: 'center', scale: 2, shadow: 'dark' });
    }
    hot.push({ x: x, y: y, w: w, h: h, act: act });
  }

  /* Portrait Watch Voyage: full-height 480x~1039 scene, ship large and centered, HUD in
     three clear bands (status plaque, sea/ship, action grid + back prompt above the touch pads). */
  function drawDeckMobile(ctx, g) {
    var hot = [], vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || 1039;
    var info = deckInfo(), v = info.v;
    if (!v) {
      if (window.ShipRaster && ShipRaster.seaScene) ShipRaster.seaScene(ctx, g.time, { w: vw, h: vh, horizon: 270 });
      else R(ctx, 0, 0, vw, vh, '#12303f');
      Art.panel(ctx, 30, 340, 420, 214, 'hud');
      Art.text(ctx, 'NO VOYAGE TO WATCH', 240, 366, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'SIGN A CREW VOYAGE', 240, 404, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'AT AN OUTPOST', 240, 428, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      deckBtn(ctx, hot, 140, 480, 200, 56, 'BACK', 'close', 'gold');
      return hot;
    }
    var cap = deckCaptain(info), isMate = cap.isMate, atk = v.status === 'under_attack';
    /* sky + rolling sea + streaming life + distant port isle + wake + ship */
    var bcfg = { y: 550, step: 13, scale: 1.5, speed: 12, offset: 26, minHit: 64, pad: 10, out: [] };
    deckScene(ctx, g, info, {
      w: vw, h: vh, horizon: 300, shipX: 240, shipY: 505, scale: 1.6,
      wakeDx: 34, wakeDy: 10, wakeS: 1.22, gullY: 205,
      itemBottom: 846, isleX: 84, isleK: 1.35, barrels: bcfg
    });

    /* horizon world-event cloud (Fort Raid / fleet / ember) rides this phone layout's own horizon */
    if (window.Extras) Extras.drawHorizon(ctx, g, { w: vw, horizon: 300, cx: 240, dy: -40 });

    /* supply barrels drift through the clear band between ship and action grid; tap targets follow them */
    addBarrelHot(hot, bcfg.out, bcfg);

    /* top-left plaque: ship name, route and faction in the same steel and brass as every other screen */
    Art.panel(ctx, 8, 8, 300, 112, 'hud');
    var nm = window.ShipName && ShipName.get ? ShipName.get() : 'THE SALTY KEG';
    Art.text(ctx, isMate ? Viewport.clipText('MATE OF ' + cap.captain.name, 23) : 'YOUR SLOOP', 20, 18, { color: 'steel', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(nm, 23), 20, 38, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.fitText('TO ' + String(v.toName).replace(/^THE GLORIOUS /, ''), 276, 2), 20, 60, { color: 'bone', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(Crew.FACTION[v.faction] ? Crew.FACTION[v.faction].name : '', 23), 20, 82, { color: 'steel', scale: 2, shadow: 'dark' });

    /* top-right dark instrument: timer, hold, supplies, progress, status */
    Art.panel(ctx, 316, 8, 156, 112, 'dark');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? ' LIMP' : ''), 328, 20, { color: v.limping ? 'red' : 'white', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0), 328, 38, { color: 'teal', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'SUPP ' + v.supplies, 328, 56, { color: 'teal', scale: 2, shadow: 'dark' });
    bar(ctx, 328, 78, 132, 10, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
    Art.text(ctx, atk ? 'UNDER ATTACK' : v.limping ? 'LIMPING' : v.tailwind ? 'TAILWIND' : 'SAILING', 328, 94, { color: atk ? 'red' : 'white', scale: 2, shadow: 'dark' });

    /* compact status strip in the sky band: SOS, timed encounter, or the galley meal buff */
    var pe = window.Extras ? Extras.pending() : null;
    if (atk) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 40, 132, 400, 56, 'parch');
      Art.text(ctx, '[!] CREW SOS', 240, 140, { color: blink ? 'red' : 'ink', align: 'center', scale: 2, shadow: null });
      Art.text(ctx, 'MAN CANNONS', 240, 162, { color: 'brown', align: 'center', scale: 2, shadow: null });
      hot.push({ x: 40, y: 132, w: 400, h: 56, act: 'battle', owner: info.friend ? info.friend.id : null });
    } else if (pe) {
      var bl = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 30, 132, 420, 56, 'parch');
      Art.text(ctx, Viewport.clipText('[!] ' + pe.name, 33), 240, 140, { color: bl ? 'red' : 'ink', align: 'center', scale: 2, shadow: null });
      Art.text(ctx, Viewport.clipText(Viewport.hint('[A] ') + pe.verb, 33), 240, 162, { color: 'brown', align: 'center', scale: 2, shadow: null });
      hot.push({ x: 30, y: 132, w: 420, h: 56, fn: function () { if (window.Extras && Extras.deckA) Extras.deckA(); } });
    } else if (window.Extras) {
      var meal = Extras.S().prov, mk = meal && Extras.PROV ? Extras.PROV[meal.kind] : null;
      var mtxt = meal && mk ? 'MEAL: ' + mk.name + '  ' + (meal.q >= 1 ? 'GOLD' : 'SEARED') : 'NO MEAL - COOK BELOW DECK';
      Art.panel(ctx, 8, 128, 464, 48, 'hud');
      Art.text(ctx, Viewport.fitText(mtxt, 440, 2), 20, 144, { color: meal ? 'green' : 'steel', scale: 2, shadow: 'dark' });
      hot.push({ x: 8, y: 128, w: 464, h: 48, act: 'galley' });
    }

    /* action grid: 2 columns of 56px buttons (45 CSS px), so no button is left on a row by itself */
    var stations = [];
    if (atk) stations.push({ label: 'MAN CANNONS', act: 'battle', col: 'red' });
    stations.push({ label: 'GALLEY', act: 'galley', col: 'gold' });
    stations.push({ label: 'FISH', act: 'fish', col: 'teal' });
    if (window.Emissary && Emissary.active && Emissary.active()) stations.push({ label: 'EMISSARY', act: 'emissary', col: 'gold' });
    stations.push({ label: "CROW'S NEST", act: 'spy', col: 'teal' });
    stations.push({ label: 'SEA CHART', act: 'mapdeck', col: 'teal' });
    var cols = 2, bw = 228, bh = 56, gap = 8, hgap = 6;
    var rows = Math.ceil(stations.length / cols), gridH = rows * (bh + hgap) - hgap;
    var gx = Math.round((vw - (cols * bw + (cols - 1) * gap)) / 2);
    var promptY = vh - 82, gy = promptY - 12 - gridH;
    for (var s = 0; s < stations.length; s++) {
      var qx = gx + (s % cols) * (bw + gap), qy = gy + Math.floor(s / cols) * (bh + hgap);
      deckBtn(ctx, hot, qx, qy, bw, bh, stations[s].label, stations[s].act, stations[s].col);
    }

    /* bottom prompt strip with a proper 56px BACK button, clear of the D-pad */
    Art.panel(ctx, 8, promptY, 464, 74, 'hud');
    Art.panel(ctx, 14, promptY + 9, 112, 56, 'dark');
    Art.text(ctx, 'BACK', 70, promptY + 30, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    hot.push({ x: 14, y: promptY + 9, w: 112, h: 56, act: 'close' });
    var mate = isMate ? null : (v.firstMate || null);
    var h1, h2;
    if (!isMate) {
      h1 = mate ? Viewport.hint('HOLD [B] CONCERTINA (MATE)', 'MATE PLAYS THE CONCERTINA') : 'NO FIRST MATE ABOARD';
      h2 = Viewport.hint('TAP BARRELS  [A] RESUPPLY', 'TAP BARRELS TO RESUPPLY');
    } else {
      h1 = Viewport.hint('HOLD [B] CONCERTINA', 'PLAY THE CONCERTINA');
      h2 = 'TAP BARRELS FOR THE HOLD';
    }
    Art.text(ctx, Viewport.clipText(h1, 26), 300, promptY + 16, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(h2, 26), 300, promptY + 40, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    return hot;
  }

  /* Landscape Watch Voyage: full-bleed 693x320 sea, compact top plaques inside the
     center safe band, and a 4-column action grid with BACK in the last cell. */
  function drawDeckLandscape(ctx, g) {
    var hot = [], vw = (window.Viewport && Viewport.w) || 693, vh = (window.Viewport && Viewport.h) || 320;
    var info = deckInfo(), v = info.v;
    if (!v) {
      if (window.ShipRaster && ShipRaster.seaScene) ShipRaster.seaScene(ctx, g.time, { w: vw, h: vh, horizon: 104 });
      else R(ctx, 0, 0, vw, vh, '#12303f');
      Art.panel(ctx, 150, 80, 393, 150, 'hud');
      Art.text(ctx, 'NO VOYAGE TO WATCH', 346, 96, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'SIGN A CREW VOYAGE AT AN OUTPOST', 346, 124, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      deckBtn(ctx, hot, 286, 164, 120, 44, 'BACK', 'close', 'gold');
      return hot;
    }
    var cap = deckCaptain(info), isMate = cap.isMate, atk = v.status === 'under_attack';
    var bcfg = { y: 152, step: 22, scale: 1.06, speed: 14, offset: 140, minHit: 56, pad: 8, out: [] };
    deckScene(ctx, g, info, {
      w: vw, h: vh, horizon: 104, shipX: 346, shipY: 225, scale: 0.92,
      wakeDx: 24, wakeDy: 7, wakeS: 0.82, gullY: 76,
      itemBottom: 216, isleX: 630, isleK: 0.78, barrels: bcfg
    });
    /* drifting supply barrels behind the hull; tap targets follow them */
    addBarrelHot(hot, bcfg.out, bcfg);

    /* Corner plaques only: the centre sky window (x 188..505, y 30..104) stays clear so the
       world-event cloud is never covered by HUD chrome. */
    Art.panel(ctx, 8, 6, 180, 66, 'hud');
    var nm = window.ShipName && ShipName.get ? ShipName.get() : 'THE SALTY KEG';
    Art.text(ctx, isMate ? 'FIRST MATE' : 'YOUR SLOOP', 16, 12, { color: 'steel', shadow: 'dark', scale: 2 });
    Art.text(ctx, Viewport.fitText(nm, 164, 2), 16, 28, { color: 'brass', shadow: 'dark', scale: 2 });
    Art.text(ctx, Viewport.fitText('TO ' + String(v.toName).replace(/^THE GLORIOUS /, ''), 164, 2), 16, 44, { color: 'bone', shadow: 'dark', scale: 2 });

    Art.panel(ctx, 505, 6, 180, 66, 'dark');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? ' LIMP' : ''), 513, 12, { color: v.limping ? 'red' : 'white', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + ' SUPP ' + v.supplies, 513, 28, { color: 'teal', scale: 2, shadow: 'dark' });
    Art.text(ctx, atk ? 'UNDER ATTACK' : v.limping ? 'LIMPING' : v.tailwind ? 'TAILWIND' : 'SAILING', 513, 44, { color: atk ? 'red' : 'white', scale: 2, shadow: 'dark' });

    /* slim status strip docks in the top of the centre window, above the cloud band */
    var pe = window.Extras ? Extras.pending() : null;
    if (atk) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 188, 4, 317, 26, 'hud');
      Art.text(ctx, Viewport.clipText('[!] CREW SOS - MAN CANNONS', 25), 196, 10, { color: blink ? 'red' : 'brass', scale: 2, shadow: 'dark' });
      hot.push({ x: 188, y: 4, w: 317, h: 26, act: 'battle', owner: info.friend ? info.friend.id : null });
    } else if (pe) {
      var bl = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 188, 4, 317, 26, 'hud');
      Art.text(ctx, Viewport.clipText('[!] ' + pe.name + ' - ' + pe.verb, 25), 196, 10, { color: bl ? 'red' : 'brass', scale: 2, shadow: 'dark' });
      hot.push({ x: 188, y: 4, w: 317, h: 26, fn: function () { if (window.Extras && Extras.deckA) Extras.deckA(); } });
    } else if (window.Extras) {
      var meal = Extras.S().prov, mk = meal && Extras.PROV ? Extras.PROV[meal.kind] : null;
      var mtxt = meal && mk ? 'MEAL: ' + mk.name + ' ' + (meal.q >= 1 ? 'GOLD' : 'SEARED') : 'NO MEAL - COOK BELOW';
      Art.panel(ctx, 188, 4, 317, 26, 'hud');
      Art.text(ctx, Viewport.fitText(mtxt, 301, 2), 196, 10, { color: meal ? 'green' : 'steel', scale: 2, shadow: 'dark' });
      hot.push({ x: 188, y: 4, w: 317, h: 26, act: 'galley' });
    }
    /* horizon world-event cloud rides the open sky window above the horizon line (no plaque overlap) */
    if (window.Extras) Extras.drawHorizon(ctx, g, { w: vw, horizon: 104, cx: 346, dy: -28, x0: 218, x1: 472, scMin: 0.72 });

    /* 4-column action grid: 112x42 buttons (~51 CSS px tall), BACK in the last cell */
    var stations = [];
    if (atk) stations.push({ label: 'MAN CANNONS', act: 'battle', col: 'red' });
    stations.push({ label: 'GALLEY', act: 'galley', col: 'gold' });
    stations.push({ label: 'FISH', act: 'fish', col: 'teal' });
    if (window.Emissary && Emissary.active && Emissary.active()) stations.push({ label: 'EMISSARY', act: 'emissary', col: 'gold' });
    stations.push({ label: "CROW'S NEST", act: 'spy', col: 'teal' });
    stations.push({ label: 'SEA CHART', act: 'mapdeck', col: 'teal' });
    stations.push({ label: 'BACK', act: 'close', col: 'gold' });
    var cols = Math.min(stations.length, 5), gap = 6, hgap = 6, bh = 42, bw = Math.floor((vw - 16 - (cols - 1) * gap) / cols);
    var rows = Math.ceil(stations.length / cols), gridH = rows * (bh + hgap) - hgap;
    var gx = Math.round((vw - (cols * bw + (cols - 1) * gap)) / 2), gy = vh - 8 - gridH;
    for (var s = 0; s < stations.length; s++) {
      var qx = gx + (s % cols) * (bw + gap), qy = gy + Math.floor(s / cols) * (bh + hgap);
      deckBtn(ctx, hot, qx, qy, bw, bh, stations[s].label, stations[s].act, stations[s].col);
    }
    return hot;
  }

  function drawDeckLegacy(ctx, g) {
    var hot = [];
    var boarded = Crew.boarding();
    var friend = boarded ? Crew.friendById(boarded.owner) : null;
    var v = friend ? friend.voyage : Crew.voyage();
    if (!v) {
      Art.panel(ctx, 120, 130, 240, 60, 'parch');
      Art.text(ctx, 'NO VOYAGE TO WATCH', 240, 146, { color: 'ink', align: 'center', shadow: null });
      Art.text(ctx, 'SIGN A CREW VOYAGE AT AN OUTPOST', 240, 164, { color: 'brown', align: 'center', shadow: null });
      return hot;
    }
    var isMate = !!friend;
    var captain = isMate ? { name: friend.name, cosmetics: friend.cosmetics } : { name: me().name, cosmetics: me().cosmetics };
    var mate = isMate ? { name: me().name, cosmetics: me().cosmetics } : (v.firstMate || null);
    var spec = isMate ? shipSpecFor(friend) : Cosmetics.shipSpec();
    var L = Art.LIVERIES[spec.livery] || Art.LIVERIES[0];
    var playing = g.deckConcertina > 0;
    var atk = v.status === 'under_attack';

    /* 3/4 OPEN-OCEAN WATCH VOYAGE: the behind-the-helm cutaway is retired. Flat GBA sea, gulls and
       the captain's 3-layer 3/4 ship under full sail; supply barrels bob in the open water. */
    var barrels = Math.max(0, 3 - (v.barrelsCollected || 0));
    var bcfg = { y: 236, step: 10, scale: 1, speed: 12, offset: 78, minHit: 44, pad: 6, out: [] };
    var drewVoyage = false;
    if (window.ShipRaster && ShipRaster.seaScene) {
      var nightV = !!(window.Life && Life.night && Life.night());
      ShipRaster.seaScene(ctx, g.time, { w: 480, h: 320, horizon: 72, night: nightV, dark: atk });
      ShipRaster.gulls(ctx, g.time, 72, 480);
      /* living sea, streaming flotsam/sirens, distant port isle and drifting supply barrels */
      if (window.Life && Life.openSea) Life.openSea(ctx, 0, 72, 480, 320, g.time, {
        mode: 'view', horizon: 72, travel: tripPace(v), itemBottom: 288,
        wake: { x: 267, y: 224, dir: -1, s: 0.95, len: v.status === 'sailing' ? 70 : 52, strength: 1 }
      });
      distantIsle(ctx, g, v, { isleX: 255, isleK: 0.62, horizon: 72 });
      if (barrels) tripBarrels(ctx, g, v, 480, bcfg, bcfg.out);
      /* per-hull waterline foam + wake under the 3/4 hull */
      var wlL = ShipRaster.water ? ShipRaster.water(ctx, spec, 240, 216, 1.08, { flip: false, wake: 1 }) : null;
      drewVoyage = ShipRaster.draw(ctx, spec, 240, 216, 1.08, { mode: 'sail', frame: ShipRaster.frame(g.time * 1.3), flip: false, crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal(captain.cosmetics) : null });
      if (v.status === 'sailing' && wlL && wlL.half) tripBowSpray(ctx, wlL.x - wlL.half, wlL.y, g.time, 1.08, 480);
    }
    if (!drewVoyage && window.Px && Px.ready && Px.ready()) {
      /* legacy first-person fallback until the raster sprites decode */
      Px.scene(ctx, {
        t: g.time, weather: Px.weatherFor(v), cam: 0,
        livery: L, spec: spec,
        cosmetics: captain.cosmetics,
        mate: mate, playing: playing, noBarrels: true
      });
      if (barrels) tripBarrels(ctx, g, v, 480, bcfg, bcfg.out);
    }
    addBarrelHot(hot, bcfg.out, bcfg);

    if (window.Extras) Extras.drawHorizon(ctx, g);
    if (window.Life) Life.deck(ctx, g, v);
    if (window.Arc && Arc.deck) Arc.deck(ctx, g, { spec: spec, x: 240, y: 216, scale: 1.08, drew: drewVoyage, fallback: !drewVoyage && !!(window.Px && Px.ready && Px.ready()), maxX: 476 });
    /* voyage plaque, GBA parchment with ink type */
    /* three stacked lines: the destination and the guild never share a row, so neither can overprint the other */
    Art.panel(ctx, 6, 6, 224, 52, 'parch');
    Art.text(ctx, isMate ? 'FIRST MATE OF ' + captain.name : 'YOUR SLOOP', 16, 12, { color: 'ink', shadow: null });
    Art.text(ctx, 'TO ' + v.toName, 16, 25, { color: 'brown', shadow: null });
    Art.text(ctx, Crew.FACTION[v.faction].name, 16, 38, { color: 'brown', shadow: null });
    /* landscape keeps the timer clear of the DOM Music/Map buttons (which start at legacy x~466) */
    var lhx = (window.Viewport && Viewport.landscape) ? -14 : 0;
    Art.panel(ctx, 270 + lhx, 6, 204, 40, 'dark');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? '  LIMP' : ''), 470 + lhx, 12, { color: v.limping ? 'red' : 'white', align: 'right', shadow: 'dark' });
    bar(ctx, 278 + lhx, 30, 188, 8, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + '   SUPP ' + v.supplies, 278 + lhx, 16, { color: 'teal', shadow: 'dark' });

    if (atk) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 150, 50, 200, 24, 'parch');
      Art.text(ctx, '[!] CREW SOS  MAN CANNONS', 250, 58, { color: blink ? 'red' : 'ink', align: 'center', shadow: null });
      hot.push({ x: 150, y: 34, w: 200, h: 56, act: 'battle', owner: friend ? friend.id : null });
    }
    /* the cooked meal and its quality, so the buff is readable at the helm */
    if (window.Extras) {
      var meal = Extras.S().prov, mk = meal && Extras.PROV[meal.kind];
      Art.panel(ctx, 6, 206, 184, 17, 'dark');
      Art.text(ctx, meal && mk ? 'MEAL: ' + mk.name + '  ' + (meal.q >= 1 ? 'GOLD' : 'SEARED') : 'MEAL: NONE - COOK BELOW DECK',
        14, 211, { color: meal ? 'green' : 'grey', shadow: 'dark' });
      hot.push({ x: 6, y: 202, w: 184, h: 40, act: 'galley' });
    }

    /* watch prompts on a parchment strip, dark ink so it always reads */
    Art.panel(ctx, 60, 288, 360, 26, 'parch');
    if (!isMate) {
      Art.text(ctx, mate ? Viewport.hint('HOLD [B] CONCERTINA (MATE ONLY)', 'MATE PLAYS THE CONCERTINA') : 'NO FIRST MATE ABOARD', 240, 293, { color: mate ? 'brown' : 'brown', align: 'center', shadow: null });
      Art.text(ctx, Viewport.hint('TAP BARRELS   [A] RESUPPLY   [B] BACK', 'TAP BARRELS TO RESUPPLY'), 240, 303, { color: 'ink', align: 'center', shadow: null });
    } else {
      Art.text(ctx, Viewport.hint('HOLD [B] TO PLAY THE CONCERTINA', 'PLAY THE CONCERTINA'), 240, 293, { color: 'ink', align: 'center', shadow: null });
      Art.text(ctx, 'TAP BARRELS FOR THEIR HOLD', 240, 303, { color: 'brown', align: 'center', shadow: null });
    }
    /* the ship's name on a carved board over the taffrail, clear of the hull and wake */
    if (!isMate && window.ShipName && ShipName.plaque) ShipName.plaque(ctx, 372, 74, 96, ShipName.crest());
    if (window.Pets) Pets.drawDeck(ctx, g);
    var pe = window.Extras ? Extras.pending() : null;
    if (pe) {
      var bl = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 110, 78, 260, 34, 'parch');
      Art.text(ctx, '[!] ' + pe.name, 240, 84, { color: bl ? 'red' : 'ink', align: 'center', shadow: null });
      Art.text(ctx, Viewport.hint('[A] ') + pe.verb, 240, 97, { color: 'brown', align: 'center', shadow: null });
    }
    Art.panel(ctx, 400, 54, 74, 16, 'dark');
    Art.text(ctx, 'GALLEY [DN]', 437, 58, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 400, y: 34, w: 74, h: 56, act: 'galley' });
    /* watch stations: the captain keeps the helm while the 3/4 ship runs her course.
       Every invisible hit box is 56 canvas px tall = 44 CSS px at 390 wide. */
    /* three stacked stations, each 38 buffer px tall (46 CSS px at 844x390) with its own non-overlapping hit box */
    Art.panel(ctx, 6, 80, 92, 38, 'dark'); Art.text(ctx, Viewport.hint('FISH [F]', 'FISH'), 52, 95, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 6, y: 80, w: 92, h: 38, act: 'fish' });
    Art.panel(ctx, 6, 120, 92, 38, 'dark'); Art.text(ctx, Viewport.hint('CROW\'S NEST [S]', 'CROW\'S NEST'), 52, 135, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 6, y: 120, w: 92, h: 38, act: 'spy' });
    Art.panel(ctx, 6, 160, 92, 38, 'dark'); Art.text(ctx, Viewport.hint('[M] MAP TABLE'), 52, 175, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 6, y: 160, w: 92, h: 38, act: 'mapdeck' });
    if (v.tailwind) Art.text(ctx, 'TAILWIND USED', 474 + lhx, 60, { color: 'gold', align: 'right', shadow: 'dark' });
    /* the emissary pennant at the mainmast head, and the desk chip beside the galley door */
    if (window.Emissary && Emissary.active && Emissary.active()) {
      Emissary.drawPennant(ctx, 247, 76, 1, g.time);
      Art.panel(ctx, 6, 60, 92, 18, 'dark');
      Art.text(ctx, 'EMISSARY ' + Emissary.roman(Emissary.grade()), 52, 65, { color: 'gold', align: 'center', shadow: 'dark' });
      hot.push({ x: 6, y: 58, w: 92, h: 22, act: 'emissary' });
    }
    hot.push({ x: 0, y: 0, w: 56, h: 56, act: 'close' });
    return hot;
  }

  function deckBarrel(g) {
    var boarded = Crew.boarding();
    var friend = boarded ? Crew.friendById(boarded.owner) : null;
    var v = friend ? friend.voyage : Crew.voyage();
    if (!v) return false;
    v.barrelsCollected = (v.barrelsCollected || 0) + 1;
    v.supplies = Math.min(8, (v.supplies || 0) + 1);
    Crew.logLine('A BARREL OF SUPPLIES CAME ABOARD (' + v.supplies + ' IN THE HOLD).');
    Crew.save();
    return true;
  }


  /* ---- creator-only triple-lock crew reset ---- */
  var RESET = { step: 0, at: 0, msg: '' };
  var RSTEPS = [null,
    { txt: '[ARE YOU SURE?]', mobile: 'ARE YOU SURE?', x: 70, y: 214, w: 170, line: 'WIPES: CREW HOARD, K-11 RESTORATION & KIT, STORY/ARC FLAGS, EXTRAS PROGRESS, COMMENDATIONS AND REWARD COSMETICS.' },
    { txt: '[REALLY SURE? - PERMANENTLY WIPE]', mobile: 'PERMANENTLY WIPE', x: 220, y: 180, w: 240, line: 'NO UNDO. EVERY CREWMATE IN THIS WORLD LOSES THAT PROGRESS ON NEXT SYNC. PERSONAL GOLD, SHOP PURCHASES AND THE CREW ROSTER STAY.' }];

  /* baked once: iron plate, brass keyline, skull-and-chain corners and a rusted red window */
  var FRAME = null;
  function resetFrame() {
    if (FRAME) return FRAME;
    var c = document.createElement('canvas'); c.width = 408; c.height = 190;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    rr(g, '#0b0705', 0, 0, 408, 190);
    rr(g, '#2c2118', 1, 1, 406, 188);
    rr(g, '#3a2c1e', 2, 2, 404, 186);
    dith(g, 2, 2, 404, 186, '#2c2118', '#3a2c1e', 0);
    /* plank bands of the iron-bound lid */
    for (var py = 2; py < 188; py += 11) {
      rr(g, '#1a1410', 2, py, 404, 1);
      dith(g, 2, py + 1, 404, 2, '#2c2118', '#1a1410', 1);
    }
    /* brass keyline */
    rr(g, '#a8761a', 5, 5, 398, 1); rr(g, '#a8761a', 5, 184, 398, 1);
    rr(g, '#a8761a', 5, 5, 1, 180); rr(g, '#a8761a', 402, 5, 1, 180);
    /* chains across the top and bottom rails */
    for (var lx = 30; lx < 378; lx += 10) {
      rr(g, '#0b0705', lx, 9, 7, 4);
      rr(g, '#7a6048', lx + 1, 10, 5, 2);
      rr(g, '#c9b99a', lx + 1, 10, 3, 1);
      rr(g, '#7a6048', lx + 2, 14, 5, 1);
      px(g, '#2c2118', lx + 2, 14);
    }
    for (var bx = 30; bx < 378; bx += 10) {
      rr(g, '#0b0705', bx, 177, 7, 4);
      rr(g, '#7a6048', bx + 1, 178, 5, 2);
      rr(g, '#c9b99a', bx + 1, 178, 3, 1);
    }
    /* skull corners: bone dome, hollow sockets, gold tooth */
    function skull(x, y) {
      rr(g, '#0b0705', x - 1, y - 1, 13, 13);
      rr(g, '#e8e0cc', x, y, 11, 8);
      rr(g, '#f4ecd8', x + 1, y, 8, 3);
      rr(g, '#b8ac90', x + 1, y + 7, 9, 3);
      rr(g, '#0b0705', x + 2, y + 3, 3, 3); rr(g, '#0b0705', x + 7, y + 3, 3, 3);
      px(g, '#ff3b30', x + 3, y + 4); px(g, '#ff3b30', x + 8, y + 4);
      px(g, '#0b0705', x + 5, y + 6); px(g, '#0b0705', x + 6, y + 8);
      rr(g, '#c9a227', x + 3, y + 9, 2, 1);
      rr(g, '#e8e0cc', x - 2, y + 9, 3, 1); rr(g, '#e8e0cc', x + 10, y + 9, 3, 1);
    }
    skull(12, 12); skull(386, 12); skull(12, 167); skull(386, 167);
    /* red enamel window and its dithered rust edge */
    rr(g, '#240608', 8, 22, 392, 156);
    rr(g, '#3a0a0e', 10, 24, 388, 152);
    dith(g, 10, 24, 388, 4, '#3a0a0e', '#240608', 0);
    dith(g, 10, 172, 388, 4, '#240608', '#3a0a0e', 1);
    dith(g, 10, 28, 4, 144, '#3a0a0e', '#240608', 0);
    dith(g, 394, 28, 4, 144, '#240608', '#3a0a0e', 1);
    /* rivets down both stiles */
    for (var ry = 30; ry < 180; ry += 18) { rr(g, '#0b0705', 14, ry, 5, 5); rr(g, '#7a6048', 15, ry + 1, 3, 3); px(g, '#c9b99a', 15, ry + 1); }
    FRAME = c;
    return c;
  }
  function resetModal(ctx, hot) {
    if (!RESET.step) return;
    if (Date.now() - RESET.at > 9000) { RESET.step = 0; return; }
    var st = RSTEPS[RESET.step];
    hot.length = 0;                                             /* nothing underneath can be tapped while it is open */
    scrim(ctx);
    for (var sy = 0; sy < H; sy += 4) { rr(ctx, '#1a0507', 0, sy, W, 2); dith(ctx, 0, sy + 2, W, 2, '#120406', '#1a0507', 0); }
    ctx.drawImage(resetFrame(), 36, 70);
    var blink = Math.floor(Date.now() / 260) % 2;
    var edge = blink ? '#d62828' : '#8f1d10';
    rr(ctx, edge, 38, 72, 404, 2); rr(ctx, edge, 38, 256, 404, 2);
    rr(ctx, edge, 38, 72, 2, 186); rr(ctx, edge, 440, 72, 2, 186);
    rr(ctx, '#10141f', 40, 75, 400, 3);
    for (var i = 0; i < 396; i += 12) {
      rr(ctx, blink ? '#f9c74f' : '#a8761a', 42 + i, 75, 6, 3);
      rr(ctx, '#14100c', 48 + i, 75, 6, 3);
    }
    Art.text(ctx, 'DANGER: RESET CREW PROGRESS', 240, 90, { color: 'red', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'STEP ' + RESET.step + ' OF 2', 240, 104, { color: 'gold', align: 'center', shadow: 'dark' });
    var rl = Art.wrap(st.line, 78).slice(0, 3);
    for (var ri = 0; ri < rl.length; ri++) Art.text(ctx, rl[ri], 240, 124 + ri * 11, { color: 'white', align: 'center', shadow: 'dark' });
    if (RESET.msg) Art.text(ctx, RESET.msg, 240, 160, { color: 'gold', align: 'center', shadow: 'dark' });
    button(ctx, st.x, st.y, st.w, 20, 'red');
    Art.text(ctx, st.txt, st.x + st.w / 2, st.y + 6, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: st.x, y: st.y, w: st.w, h: 20, act: 'resetcrew', index: RESET.step + 1 });
    button(ctx, 40, 230, 110, 20, 'green');
    Art.text(ctx, Viewport.hint('[B] KEEP MY CREW'), 95, 236, { color: 'green', align: 'center', shadow: 'dark' });
    hot.push({ x: 40, y: 230, w: 110, h: 20, act: 'resetcrew', index: 0 });
  }
  /* Portrait/landscape full-buffer triple-lock reset: every button is 56-72 logical px tall. */
  function resetModalMobile(ctx) {
    var vw = Viewport.w, vh = Viewport.h, P = Viewport.PAL, hot = [];
    if (!RESET.step) return hot;
    if (Date.now() - RESET.at > 9000) { RESET.step = 0; RESET.msg = ''; return hot; }
    var st = RSTEPS[RESET.step], safeB = (Viewport.safe && Viewport.safe.bottom) || 0;
    var wide = vh < 700;
    rr(ctx, '#120406', 0, 0, vw, vh);
    for (var sy = 0; sy < vh; sy += 4) { rr(ctx, '#1a0507', 0, sy, vw, 2); dith(ctx, 0, sy + 2, vw, 2, '#120406', '#1a0507', 0); }
    var px = wide ? Math.max(16, Math.round((vw - 560) / 2)) : 16;
    var pw = wide ? Math.min(560, vw - 32) : vw - 32;
    var ph = wide ? 286 : 420;
    var py = wide ? Math.max(12, Math.round((vh - ph) / 2)) : Math.max(96, Math.min(vh - ph - 24 - safeB, Math.round(vh * 0.22)));
    Art.panel(ctx, px, py, pw, ph, 'hud');
    var blink = Math.floor(Date.now() / 260) % 2;
    var edge = blink ? '#d62828' : '#8f1d10';
    rr(ctx, edge, px + 2, py + 2, pw - 4, 2); rr(ctx, edge, px + 2, py + ph - 4, pw - 4, 2);
    var tx = px + Math.round(pw / 2);
    Art.text(ctx, 'DANGER: RESET CREW PROGRESS', tx, py + (wide ? 12 : 16), { color: 'red', align: 'center', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'STEP ' + RESET.step + ' OF 2', tx, py + (wide ? 32 : 40), { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
    Art.text(ctx, st.txt, tx, py + (wide ? 52 : 64), { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
    var wrapChars = wide ? Math.max(28, Math.floor((pw - 48) / 12)) : 34;
    var lines = Art.wrap(st.line, wrapChars).slice(0, 6);
    var ly0 = py + (wide ? 76 : 94), lstep = wide ? 18 : 20;
    for (var li = 0; li < lines.length; li++) Art.text(ctx, lines[li], tx, ly0 + li * lstep, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    if (RESET.msg) Art.text(ctx, Viewport.clipText(RESET.msg, wrapChars), tx, ly0 + lines.length * lstep + 2, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
    if (wide) {
      var bw = Math.floor((pw - 48) / 2), bY = py + ph - 68;
      mBtn(ctx, st.mobile || 'CONFIRM', px + 16, bY, bw, 56, false, 'red');
      hot.push({ x: px + 16, y: bY, w: bw, h: 56, fn: function () { resetAct(RESET.step + 1); } });
      mBtn(ctx, 'KEEP MY CREW', px + 16 + bw + 16, bY, bw, 56, false, 'green');
      hot.push({ x: px + 16 + bw + 16, y: bY, w: bw, h: 56, fn: function () { resetAct(0); } });
    } else {
      var cw = pw - 32, cx = px + 16;
      var confirmY = py + ph - 168, cancelY = py + ph - 84;
      mBtn(ctx, st.mobile || 'CONFIRM', cx, confirmY, cw, 72, false, 'red');
      hot.push({ x: cx, y: confirmY, w: cw, h: 72, fn: function () { resetAct(RESET.step + 1); } });
      mBtn(ctx, 'KEEP MY CREW', cx, cancelY, cw, 66, false, 'green');
      hot.push({ x: cx, y: cancelY, w: cw, h: 66, fn: function () { resetAct(0); } });
    }
    return hot;
  }
  function resetAct(n) {
    if (!window.Crew || !Crew.isFounder || !Crew.isFounder()) { RESET.step = 0; return; }
    if (n === 0) { RESET.step = 0; RESET.msg = ''; return; }
    if (n === 1) { RESET.step = 1; RESET.at = Date.now(); RESET.msg = ''; return; }
    if (n === 2 && RESET.step === 1) { RESET.step = 2; RESET.at = Date.now(); return; }
    if (n === 3 && RESET.step === 2) {
      RESET.step = 0;
      Crew.resetCrew(function (r) { if (window.Game && Game.toast) Game.toast(r.ok ? 'CREW PROGRESS RESET' : r.msg, r.ok ? 'gold' : 'red'); });
    }
  }

  window.Screens = {
    resetAct: resetAct, resetOpen: function () { return RESET.step > 0; },
    stage: function (ctx, title, fn, g, o) {
      if (isMob() && !(o && o.native)) {
        if (Viewport.portrait && o && o.walk) return drawWalkMobile(ctx, title, fn, g, o);
        return mobileCabinet(ctx, title, fn, g, o);
      }
      return fn(ctx, g);
    },
    stageOrigin: function (o) {
      o = o || {}; var port = Viewport.portrait;
      return { x: port ? 0 : Math.round((Viewport.w - W) / 2), y: port ? (o.top !== undefined ? o.top : Math.round((Viewport.h - H) / 2)) : 0 };
    },
    drawShop: drawShop, drawTavern: drawTavern, drawTally: drawTally,
    drawVoyage: drawVoyage, drawCrew: drawCrew, drawDeck: drawDeck, drawDeckBackdrop: drawDeckBackdrop,
    shell: mScreen, btn: mBtn, actions: mActions, bar: bar,
    deckBarrel: deckBarrel, CATS: CATS
  };
})();
