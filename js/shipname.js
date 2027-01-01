/* Keg Lords — ship naming: christening plaque, rename fee and carved nameboards.
   window.ShipName: get/set/open/draw/plaque/crest/state. Self-contained; no other file is touched. */
(function () {
  'use strict';
  var W = 480, H = 320, MAX = 22, RENAME_FEE = 500;
  var DEFAULT_NAME = 'THE SALTY KEG';

  var CREST = [
    { id: 'oak', name: 'CARVED OAK', at: 0 },
    { id: 'gilded', name: 'GILDED SOVEREIGN', at: 5 },
    { id: 'bone', name: 'BONE-BOUND', at: 10 },
    { id: 'charred', name: 'ASHEN CHARRED', at: 15 },
    { id: 'spectral', name: 'SPECTRAL JADE', at: 20 }
  ];

  var PAL = {
    oak: { a: '#8b5a2b', b: '#7a4a26', c: '#5c3a21', edge: '#3a2412', rivet: '#c9a227', ink: '#f4ecd8', shade: '#2b1a0d' },
    gilded: { a: '#d8a63a', b: '#b8842a', c: '#8a5f18', edge: '#4a3208', rivet: '#fff3b0', ink: '#2a1c06', shade: '#5a3d0a' },
    bone: { a: '#e8e0cc', b: '#d2c8ac', c: '#b0a488', edge: '#6f6042', rivet: '#8a7a5a', ink: '#332c1e', shade: '#8a7a5a' },
    charred: { a: '#3d2a1c', b: '#2f2014', c: '#241810', edge: '#100a06', rivet: '#e85d04', ink: '#f08a1c', shade: '#120b06' },
    spectral: { a: '#2f7a88', b: '#256673', c: '#1a4f5a', edge: '#0a2a30', rivet: '#9ffcff', ink: '#e8ffff', shade: '#0e3a44' }
  };
  /* v167: each themed ship set ties to its own carved nameboard palette (ShipName.crest reads the equipped set). */
  var SETCREST = {
    'castaway-bilge-rat': { name: 'CARVED DRIFTWOOD', a: '#9a8460', b: '#846e4c', c: '#665034', edge: '#2e2416', rivet: '#d8cdb0', ink: '#f4ecd8', shade: '#2b1a0d', nm: ['parch', 'dark'] },
    'grand-admiral': { name: 'ADMIRALTY GILT', a: '#1d3a70', b: '#14284a', c: '#0e1a30', edge: '#060c18', rivet: '#f9c74f', ink: '#f9c74f', shade: '#0a1428', nm: ['gold', 'ink'] },
    'trade-syndicate': { name: 'SYNDICATE LEDGER', a: '#1f6f6a', b: '#185752', c: '#113f3b', edge: '#082220', rivet: '#f9c74f', ink: '#fff3b0', shade: '#0a2a28', nm: ['white', 'dark'] },
    'anglers-guild': { name: 'TIDEWARDEN OAK', a: '#3a6a3a', b: '#2d5230', c: '#1f3a24', edge: '#0e1f14', rivet: '#a7c957', ink: '#f4ecd8', shade: '#122414', nm: ['parch', 'dark'] },
    'ruffian-sea-dog': { name: 'RUFFIAN IRONWOOD', a: '#4a3a2a', b: '#392c20', c: '#2a2018', edge: '#120d08', rivet: '#9aa7b2', ink: '#e8e0cc', shade: '#1a130c', nm: ['parch', 'dark'] },
    'crimson-sea-dog': { name: 'CRIMSON BLOOD-OAK', a: '#a02626', b: '#7c1b1b', c: '#5a1212', edge: '#2a0808', rivet: '#f9c74f', ink: '#fff3b0', shade: '#3a0a0a', nm: ['white', 'dark'] },
    'treasure-guild': { name: 'GILDED TREASURY', a: '#b58a2a', b: '#8f6a1c', c: '#6a4c10', edge: '#332408', rivet: '#fff3b0', ink: '#2a1c06', shade: '#402c0a', nm: ['ink', 'brown'] },
    'skull-order': { name: 'BONE-BOUND ORDER', a: '#4a3a6a', b: '#382c52', c: '#281f3a', edge: '#120e1c', rivet: '#e8e0cc', ink: '#f4ecd8', shade: '#1a1426', nm: ['white', 'dark'] },
    'ocean-crawler': { name: 'ABYSSAL SHELL', a: '#1f7a7a', b: '#175e60', c: '#0f4448', edge: '#062224', rivet: '#f08a7a', ink: '#e8ffff', shade: '#082c30', nm: ['teal', 'dark'] },
    'parrot': { name: 'TROPICAL FEATHER', a: '#52b788', b: '#2d6a4f', c: '#1e4a36', edge: '#0a2416', rivet: '#f9c74f', ink: '#fff3b0', shade: '#0f3020', nm: ['white', 'dark'] },
    'wailing-barnacle': { name: 'BARNACLE CRUST', a: '#5a6a64', b: '#465450', c: '#333f3c', edge: '#151c1a', rivet: '#c9d6c0', ink: '#e8e8d8', shade: '#1c2422', nm: ['parch', 'dark'] },
    'forsaken-ashes': { name: 'ASHEN BASALT', a: '#3d2a1c', b: '#2f2014', c: '#241810', edge: '#100a06', rivet: '#e85d04', ink: '#f08a1c', shade: '#120b06', nm: ['gold', 'ink'] },
    'bone-crusher': { name: 'BONE CRUSHER', a: '#e0d8c0', b: '#c4b898', c: '#9a8e70', edge: '#4a4030', rivet: '#6a5a44', ink: '#332c1e', shade: '#6a6048', nm: ['ink', 'brown'] },
    'reapers-bones': { name: 'REAPER CRIMSON', a: '#7a1620', b: '#5a1018', c: '#3e0a10', edge: '#1c0406', rivet: '#140c0c', ink: '#f4ecd8', shade: '#260608', nm: ['parch', 'dark'] },
    'dark-adventurer': { name: 'TWILIGHT OBSIDIAN', a: '#34344a', b: '#26263a', c: '#1a1a28', edge: '#0a0a12', rivet: '#8a8aa0', ink: '#c8c8e0', shade: '#10101c', nm: ['white', 'dark'] },
    'gilded-phoenix': { name: 'GILDED PHOENIX', a: '#e0a93a', b: '#b88228', c: '#8a5c18', edge: '#3a2406', rivet: '#fff3b0', ink: '#3a1008', shade: '#5a3a0a', nm: ['ink', 'brown'] },
    'pirate-legend': { name: 'ATHENA JADE', a: '#2f8a7a', b: '#256e66', c: '#1a504c', edge: '#062420', rivet: '#e8ffff', ink: '#e8ffff', shade: '#0a3632', nm: ['white', 'dark'] },
    'sunken-sorrow': { name: 'SUNKEN ABYSS', a: '#2a3a6a', b: '#1f2c52', c: '#151e3a', edge: '#080c1a', rivet: '#7ad7d7', ink: '#d8e8ff', shade: '#0c1226', nm: ['white', 'dark'] }
  };
  var NAMECOL = { oak: ['parch', 'dark'], gilded: ['ink', 'brown'], bone: ['ink', 'brown'], charred: ['gold', 'ink'], spectral: ['white', 'dark'] };
  Object.keys(SETCREST).forEach(function (k) {
    var s = SETCREST[k];
    PAL[k] = { a: s.a, b: s.b, c: s.c, edge: s.edge, rivet: s.rivet, ink: s.ink, shade: s.shade };
    NAMECOL[k] = s.nm;
  });

  /* ---------------------------------------------------------------- state */
  function S() {
    if (window.Extras && Extras.S) { var s = Extras.S(); if (!s.shipName) s.shipName = DEFAULT_NAME; return s; }
    return { shipName: DEFAULT_NAME };
  }
  function save() { try { if (window.Extras && Extras.save) Extras.save(); } catch (e) { } }
  function clean(v) {
    return String(v == null ? '' : v)
      .replace(/[^A-Za-z0-9 .'\-]/g, '')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .replace(/^\s+/, '')
      .replace(/\s+$/, '')
      .slice(0, MAX);
  }
  function get() { var s = S(); return s.shipName || DEFAULT_NAME; }
  function named() { return !!(S().shipNamed); }
  function set(name) {
    var v = clean(name);
    if (!v) return false;
    var s = S();
    s.shipName = v;
    s.shipNamed = true;
    save();
    return true;
  }
  function fee() { return named() ? RENAME_FEE : 0; }
  function personal() {
    try { return (window.Crew && Crew.personal) ? Crew.personal() : 0; } catch (e) { return 0; }
  }
  function canPay() { return fee() <= personal(); }

  /* real earned commendations only (falsy/cleared entries never count) */
  function cmdCount() {
    var n = 0;
    try {
      var s = S(), c = (s && s.cmd) || {};
      for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k) && c[k]) n++;
    } catch (e) { n = 0; }
    return n;
  }
  /* the plaque style the captain has earned from commendations, or the COMPLETE equipped themed set */
  function crest() {
    var n = cmdCount();
    /* an equipped COMPLETE themed ship set donates its matching carved nameboard palette */
    try {
      var key = window.Cosmetics && Cosmetics.shipCrest ? Cosmetics.shipCrest() : '';
      if (key && SETCREST[key]) return { id: key, name: SETCREST[key].name, at: n, set: true };
    } catch (e0) { }
    var out = CREST[0];
    for (var i = 0; i < CREST.length; i++) if (n >= CREST[i].at) out = CREST[i];
    return out;
  }
  function crestAll() { return CREST.slice(); }

  /* ---------------------------------------------------------------- drawing */
  function text(ctx, str, x, y, o) {
    o = o || {};
    if (window.Art && Art.text) { try { Art.text(ctx, str, x, y, o); return; } catch (e) { } }
    ctx.save();
    ctx.font = '8px monospace';
    ctx.textAlign = o.align === 'right' ? 'right' : o.align === 'center' ? 'center' : 'left';
    ctx.textBaseline = 'top';
    if (o.shadow) { ctx.fillStyle = o.shadow === 'dark' ? '#14100c' : o.shadow; ctx.fillText(str, x + 1, y + 1); }
    ctx.fillStyle = o.color || '#f4ecd8';
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function tw(str) {
    if (window.Art && Art.textWidth) { try { return Art.textWidth(str); } catch (e) { } }
    return String(str).length * 6;
  }

  /* small carved nameboard; h = 20, w given by the caller */
  function plaque(ctx, x, y, w, style, nameOverride) {
    /* accept the crest object that crest() returns as well as its id */
    if (style && style.id) style = style.id;
    var P = PAL[style] || PAL.oak, h = 20;
    w = Math.max(40, Math.round(w));
    /* 1px dark outline */
    ctx.fillStyle = P.edge; ctx.fillRect(x, y, w, h);
    /* two plank bands with a carved seam */
    ctx.fillStyle = P.a; ctx.fillRect(x + 1, y + 1, w - 2, 9);
    ctx.fillStyle = P.b; ctx.fillRect(x + 1, y + 10, w - 2, h - 11);
    ctx.fillStyle = P.c; ctx.fillRect(x + 1, y + 9, w - 2, 1);
    /* bevelled inner border, dark on top-left, light on bottom-right */
    ctx.fillStyle = P.shade; ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + 2, 1, h - 4);
    ctx.fillStyle = P.rivet; ctx.globalAlpha = 0.35;
    ctx.fillRect(x + 2, y + h - 3, w - 4, 1); ctx.globalAlpha = 1;
    /* rivets in the corners */
    ctx.fillStyle = P.rivet;
    ctx.fillRect(x + 3, y + 3, 2, 2); ctx.fillRect(x + w - 5, y + 3, 2, 2);
    ctx.fillRect(x + 3, y + h - 5, 2, 2); ctx.fillRect(x + w - 5, y + h - 5, 2, 2);

    /* name, letter-spaced to fit (a crest board passes its own label) */
    var name = clean(nameOverride || get()), avail = w - 16, gap = 1;
    var total = 0, i;
    for (i = 0; i < name.length; i++) total += tw(name[i]) + gap;
    while (total > avail && gap > 0) { gap -= 1; total = 0; for (i = 0; i < name.length; i++) total += tw(name[i]) + gap; }
    var shown = name;
    /* cut at least two glyphs each pass, or the tail stays the same length and this never ends */
    while (shown.length > 3 && total > avail) {
      shown = shown.slice(0, Math.max(1, shown.length - 3)) + '..';
      total = 0; for (i = 0; i < shown.length; i++) total += tw(shown[i]) + gap;
    }
    var cx = x + Math.round((w - total) / 2) + (gap < 0 ? gap : 0);
    var cy = y + 7;
    /* Art.text only knows the named font atlases, so a hex colour would fall back to white */
    var NM = NAMECOL[style] || NAMECOL.oak;
    for (i = 0; i < shown.length; i++) {
      /* dark inset shadow then the letter, so it reads as carved into the wood */
      text(ctx, shown[i], cx + 1, cy + 1, { color: NM[1], shadow: null });
      text(ctx, shown[i], cx, cy, { color: NM[0], shadow: null });
      cx += tw(shown[i]) + gap;
    }
    return { x: x, y: y, w: w, h: h };
  }

  /* ---------------------------------------------------------------- screen + DOM modal */
  var ST = { text: null, on: false, domOpen: false, inline: false, free: true, title: '', sub: '', onDone: null, onCancel: null };
  var DOM = { bound: false };
  function el(id) { return document.getElementById(id); }
  function setSub(txt, err) {
    var s = el('shipmodalSub'); if (!s) return;
    s.textContent = txt || ''; s.className = 'shsub' + (err ? ' err' : '');
  }
  function syncDom() {
    var inp = el('shipNameInput'); if (!inp) return;
    var c = el('shipNameCount'); if (c) c.textContent = String((ST.text || '').length) + ' / ' + MAX;
    var unchanged = named() && !!clean(ST.text) && clean(ST.text) === clean(get());
    var f = (ST.free || unchanged) ? 0 : fee();
    var fe = el('shipmodalFee');
    if (fe) {
      fe.textContent = unchanged ? 'NAME UNCHANGED - NO FEE' : (f === 0 ? 'FIRST NAMING IS FREE' : 'RENAME COSTS ' + f + ' G - YOU CARRY ' + personal() + ' G');
      fe.className = (!unchanged && f > personal()) ? 'bad' : '';
    }
    var save = el('shipNameSave'); if (save) save.textContent = f === 0 ? 'CARVE NAME' : 'RENAME - ' + f + ' G';
  }
  function bindDom() {
    if (DOM.bound) return;
    var modal = el('shipmodal'); if (!modal) return;
    DOM.bound = true; DOM.modal = modal;
    var inp = el('shipNameInput'), form = el('shipNameForm'), skip = el('shipNameSkip');
    if (inp) {
      inp.addEventListener('input', function () {
        var raw = inp.value;
        var v = raw.replace(/[^A-Za-z0-9 .'\-]/g, '').toUpperCase().replace(/\s+/g, ' ').replace(/^\s+/, '').slice(0, MAX);
        if (v !== raw) inp.value = v;
        ST.text = v;
        setSub(ST.sub, false);
        syncDom();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submit(true, false); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); submit(false, false); }
      });
    }
    /* the tap that opened this modal can land its trailing click on CARVE/SKIP: ignore a pointer
       activation in the first 400 ms while nothing has been typed yet */
    function ghost() { return !ST.text && Date.now() - (ST.openedAt || 0) < 400; }
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); if (ghost()) return; submit(true, false); });
    if (skip) skip.addEventListener('click', function (e) { e.preventDefault(); if (ghost()) return; submit(false, ST.inline); });
  }
  function showDom() {
    bindDom();
    var modal = el('shipmodal'); if (!modal) return;
    ST.domOpen = true;
    var ti = el('shipmodalTitle'); if (ti) ti.textContent = ST.title || 'CHRISTEN YOUR SLOOP';
    setSub(ST.sub, false);
    var inp = el('shipNameInput');
    if (inp) { inp.value = ST.text || ''; inp.maxLength = MAX; inp.placeholder = DEFAULT_NAME; }
    syncDom();
    modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false');
    function focusInput() { if (!ST.domOpen) return; try { inp.focus(); inp.select(); } catch (e) { } }
    focusInput(); setTimeout(focusInput, 70);
  }
  function hideDom() {
    ST.domOpen = false;
    var modal = el('shipmodal'); if (modal) { modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); }
    var inp = el('shipNameInput'); if (inp) { try { inp.blur(); } catch (e) { } }
  }
  function open(opts) {
    opts = opts || {};
    ST.text = opts.text !== undefined ? clean(opts.text) : (named() ? get() : '');
    ST.free = opts.free !== undefined ? !!opts.free : !named();
    ST.inline = !!opts.inline;
    ST.title = opts.title || (named() ? 'RENAME YOUR SLOOP' : 'CHRISTEN YOUR SLOOP');
    ST.sub = opts.sub || (ST.free ? 'CARVE A NAME IN OAK. IT SAILS WITH YOU.' : 'A RENAME CARVES A NEW BOARD FOR ' + RENAME_FEE + ' G.');
    ST.onDone = opts.onDone || null; ST.onCancel = opts.onCancel || null;
    var g = window.Game && Game.g;
    ST.back = g ? (g.state === 'shipname' ? (ST.back || 'play') : g.state) : 'play';
    ST.on = true; ST.openedAt = Date.now();
    if (g && !ST.inline) g.state = 'shipname';
    showDom();
    return true;
  }
  function submit(keep, silent) {
    if (!ST.on) return false;
    if (keep) {
      var v = clean(ST.text);
      if (!v) {
        setSub('TYPE A NAME FIRST, OR TAP SKIP.', true);
        var inp0 = el('shipNameInput'); if (inp0) { try { inp0.focus(); } catch (e0) { } }
        try { if (window.Chiptune) Chiptune.sfx('error'); } catch (e1) { }
        return false;
      }
      var unchanged = named() && v === clean(get());
      var f = (ST.free || unchanged) ? 0 : fee();
      if (f > 0) {
        var paid = false;
        try { paid = window.Crew && Crew.spendPersonal ? !!Crew.spendPersonal(f) : false; } catch (e2) { paid = false; }
        if (!paid) {
          setSub('NOT ENOUGH GOLD: A RENAME COSTS ' + f + ' G AND YOU CARRY ' + personal() + ' G.', true);
          try { if (window.Chiptune) Chiptune.sfx('error'); } catch (e3) { }
          return false;
        }
      }
      if (!unchanged) {
        set(v);
        if (window.Game && Game.toast) Game.toast(f > 0 ? 'SHIP RENAMED: ' + v : 'SHIP CHRISTENED: ' + v, 'gold');
        try { if (window.Chiptune) Chiptune.sfx('coin'); } catch (e4) { }
      } else if (!silent && window.Game && Game.toast) {
        Game.toast('NAME UNCHANGED', 'grey');
      }
    } else if (!silent && window.Game && Game.toast) {
      Game.toast('NAME UNCHANGED', 'grey');
    }
    var isInline = ST.inline;
    var cb = keep ? ST.onDone : (ST.onCancel || ST.onDone || null);
    hideDom();
    ST.on = false; ST.inline = false; ST.onDone = null; ST.onCancel = null;
    var g = window.Game && Game.g;
    if (g) {
      if (isInline) { if (g.state === 'shipname') g.state = ST.back || 'play'; }
      else g.state = ST.back && ST.back !== 'shipname' ? ST.back : 'play';
    }
    if (cb) { try { cb(); } catch (e5) { } }
    return true;
  }
  /* legacy API: keep=true carves, keep=false cancels quietly */
  function close(keep) { return submit(!!keep, true); }

  function draw(ctx) {
    var t = (window.Game && Game.g && Game.g.time) || 0;
    ctx.fillStyle = '#0b1420'; ctx.fillRect(0, 0, W, H);
    /* subtle deck planks behind the plaque */
    for (var y = 0; y < H; y += 16) {
      ctx.fillStyle = y % 32 ? '#12202c' : '#152430';
      ctx.fillRect(0, y, W, 15);
    }
    text(ctx, ST.title || 'CHRISTEN YOUR SHIP', 240, 18, { color: 'gold', align: 'center', shadow: 'dark' });
    text(ctx, 'A NAME CARVED IN OAK SAILS WITH YOU.', 240, 32, { color: 'teal', align: 'center', shadow: 'dark' });

    /* the big carved board */
    var bx = 96, by = 78, bw = 288;
    ctx.fillStyle = '#3a2412'; ctx.fillRect(bx - 4, by - 4, bw + 8, 60);
    ctx.fillStyle = '#c9b99a'; ctx.fillRect(bx - 2, by - 2, bw + 4, 56);
    ctx.fillStyle = '#8a7448'; ctx.fillRect(bx, by, bw, 52);
    ctx.fillStyle = '#a08a5c'; ctx.fillRect(bx + 2, by + 2, bw - 4, 22);
    ctx.fillStyle = '#8a7448'; ctx.fillRect(bx + 2, by + 25, bw - 4, 25);
    ctx.fillStyle = '#6d5a38'; ctx.fillRect(bx + 2, by + 24, bw - 4, 1);
    ctx.fillStyle = '#d8c9a4';
    ctx.fillRect(bx + 4, by + 4, 2, 2); ctx.fillRect(bx + bw - 6, by + 4, 2, 2);
    ctx.fillRect(bx + 4, by + 46, 2, 2); ctx.fillRect(bx + bw - 6, by + 46, 2, 2);

    var shown = (ST.text || '').slice(-22);
    var curs = Math.sin(t * 8) > 0 ? '_' : ' ';
    var line = shown + curs;
    var size = 0, i;
    for (i = 0; i < line.length; i++) size += tw(line[i]) + 1;
    var startX = bx + Math.round((bw - size) / 2);
    var nx = startX;
    for (i = 0; i < line.length; i++) {
      var ch = line[i];
      text(ctx, ch, nx + 1, by + 19, { color: '#4a3a1e' });
      text(ctx, ch, nx, by + 18, { color: '#2a2114' });
      nx += tw(ch) + 1;
    }
    text(ctx, shown.length + ' / ' + MAX, bx + bw - 8, by + 40, { color: '#5a4a28', align: 'right' });

    /* cost and crest lines */
    var f = ST.free ? 0 : fee();
    if (f === 0) text(ctx, 'FIRST NAMING IS FREE', 240, 152, { color: 'teal', align: 'center', shadow: 'dark' });
    else {
      var ok = personal() >= f;
      text(ctx, 'RENAME COSTS ' + f + ' GOLD', 240, 152, { color: ok ? 'gold' : 'red', align: 'center', shadow: 'dark' });
      text(ctx, 'YOU CARRY ' + personal() + ' G', 240, 166, { color: 'white', align: 'center', shadow: 'dark' });
    }

    /* the crest you have earned */
    var c = crest(), cn = cmdCount();
    text(ctx, 'YOUR CREST', 240, 202, { color: 'gold', align: 'center', shadow: 'dark' });
    plaque(ctx, 150, 216, 180, c.id, c.name);
    /* next crest by real commendation count, if there is one */
    var nxt = null;
    for (var k = 0; k < CREST.length; k++) if (CREST[k].at > cn) { nxt = CREST[k]; break; }
    text(ctx, nxt ? 'EARN ' + nxt.at + ' COMMENDATIONS FOR ' + nxt.name : 'ALL CRESTS EARNED',
      240, 244, { color: 'grey', align: 'center', shadow: 'dark' });

    text(ctx, '[ENTER] CARVE NAME   [ESC] CANCEL', 240, 288, { color: 'white', align: 'center', shadow: 'dark' });
    return [{ x: 0, y: 280, w: W, h: 40, fn: function () { close(true); } }];
  }

  /* ---------------------------------------------------------------- keys */
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (ST.domOpen) return;             /* the DOM input owns typing keys while the modal is up */
    if (window.Game && Game.modalOpen && Game.modalOpen()) return;
    var g = window.Game && Game.g;
    if (!g || g.state !== 'shipname') return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { close(true); e.stopImmediatePropagation(); return; }
    if (e.code === 'Escape') {
      if (window.Game && Game.toast) Game.toast('NAME UNCHANGED', 'grey');
      close(false); e.stopImmediatePropagation(); return;
    }
    if (e.code === 'Backspace') {
      ST.text = (ST.text || '').slice(0, -1); e.stopImmediatePropagation(); return;
    }
    var ch = e.key;
    if (ch && ch.length === 1 && /[A-Za-z0-9 .'\-]/.test(ch)) {
      if ((ST.text || '').length < MAX) ST.text = (ST.text || '') + ch.toUpperCase();
      e.stopImmediatePropagation(); return;
    }
    e.stopImmediatePropagation();
  }, true);

  window.ShipName = {
    MAX: MAX, FEE: RENAME_FEE,
    get: get, set: set, named: named, fee: fee, open: open, close: close, submit: submit,
    draw: draw, plaque: plaque, crest: crest, crestAll: crestAll, SETCREST: SETCREST, cmdCount: cmdCount,
    state: function () { return ST; }, isOpen: function () { return !!ST.on; }
  };
})();
