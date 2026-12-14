/* Raster Island — true pre-rendered pixel-art maps on top of the streamed ocean.
 *
 * A map bundle is maps/<slug>/{ground.png, foreground.png, stages.png, collision.json}.
 * ground.png is world-pixel art (1 art px = 1 world px), drawn through chunked
 * OffscreenCanvas caches. foreground.png is a vertical atlas of horizontal cutout bands;
 * each band has a sortY, so anything with a smaller y draws behind it. collision.json is
 * authored in the same pixel space as the art: walk shapes, blocking land polygons,
 * foreground bands, micro-animation anchors and interaction triggers.
 *
 * Anchor: world = island.rasterOrigin + imagePx - transform.anchor
 */
(function () {
  'use strict';
  var RI = {};
  var maps = [], BOUNDS = [], ready = 0, failed = 0;
  var CHUNK = 256;
  var frameBands = 0, frameMap = null;

  RI.enabled = true;
  RI.CHUNK = CHUNK;

  function inPoly(pts, x, y) {
    var c = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - dx * u, py - ay - dy * u);
  }
  function surfCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  /* ---------------------------------------------------------------- loading */
  function image(src, cb) {
    var im = new Image();
    im.onload = function () { cb(null, im); };
    im.onerror = function () { cb(new Error('missing ' + src)); };
    im.src = src;
  }
  function load(slug, cb) {
    for (var i = 0; i < maps.length; i++) if (maps[i].slug === slug) return cb(maps[i]);
    var dir = 'maps/' + slug + '/';
    var rec = { slug: slug, state: 'load', chunks: {}, chunkQueue: [], drawnChunks: 0 };
    maps.push(rec);
    fetch(dir + 'collision.json').then(function (r) {
      if (!r.ok) throw new Error('missing collision.json');
      return r.json();
    }).then(function (col) {
      rec.col = col;
      /* the band list must ascend by sortY: drawBands walks it front to back */
      if (col.foregroundBands) col.foregroundBands.sort(function (a, b) { return a.sortY - b.sortY; });
      var left = 2;
      function done(err) {
        if (err) { rec.state = 'error'; failed++; console.warn('[RasterIsland]', slug, err.message); if (cb) cb(null); return; }
        if (--left) return;
        rec.state = 'ready'; ready++;
        if (cb) cb(rec);
      }
      image(dir + (col.image.ground || 'ground.png'), function (e, im) { rec.ground = im; if (im) buildMask(rec); done(e); });
      image(dir + (col.image.foreground || 'foreground.png'), function (e, im) { rec.fg = im; done(e); });
    }).catch(function (e) {
      rec.state = 'error'; failed++;
      console.warn('[RasterIsland]', slug, e && e.message);
      if (cb) cb(null);
    });
  }

  /* ---------------------------------------------------------------- binding */
  function originOf(is) {
    if (is.rasterOrigin) return is.rasterOrigin;
    var p = is.parts && is.parts[0];
    return p ? { x: p.x, y: p.y } : null;
  }
  function place(is, rec) {
    var o = originOf(is), a = rec.col.transform.anchor || [0, 0];
    rec.island = is;
    rec.ox = Math.round(o.x - a[0]);
    rec.oy = Math.round(o.y - a[1]);
    rec.w = rec.col.image.w || rec.ground.width;
    rec.h = rec.col.image.h || rec.ground.height;
    /* the painting may be stored at a higher resolution than the collision space:
     * walk shapes, cast, hide and bands are authored in rec.w x rec.h pixels, so
     * the art is sampled down to that footprint and never drawn out of register */
    rec.gsx = rec.ground.width / rec.w;
    rec.gsy = rec.ground.height / rec.h;
    rec.x1 = rec.ox + rec.w; rec.y1 = rec.oy + rec.h;
    /* the tile suppressor is wider than the art: the painting replaces the whole island */
    var hd = rec.col.hide;
    rec.hx = hd ? rec.ox + hd.x : rec.ox; rec.hy = hd ? rec.oy + hd.y : rec.oy;
    rec.hw = hd ? hd.w : rec.w; rec.hh = hd ? hd.h : rec.h;
    rec.hx1 = rec.hx + rec.hw; rec.hy1 = rec.hy + rec.hh;
    applyCast(rec);
    BOUNDS.push(rec);
  }
  /* the map file owns its spawn point and its crew marks, in its own pixels */
  function applyCast(m) {
    var c = m.col, is = m.island;
    if (!c || !is || !window.World) return;
    if (c.spawn && !m.castSpawn) {
      var sx = m.ox + c.spawn.x, sy = m.oy + c.spawn.y;
      is.startPoint = { x: sx, y: sy };
      /* the wake-up point is on land; the sloop moors where the map says, or where the
       * layout put it, never on the captain's feet */
      if (c.moor) { is.sx = m.ox + c.moor.x; is.sy = m.oy + c.moor.y; }
      m.castSpawn = true;
    }
    (c.crew || []).forEach(function (e) {
      var wx = m.ox + e.x, wy = m.oy + e.y;
      (World.props || []).forEach(function (p) {
        if (p.type !== 'npc' || p.npc !== e.npc || p.rasterCast) return;
        /* only this island's keeper, never the same trade on another island */
        if (p.x < m.hx || p.x > m.hx1 || p.y < m.hy || p.y > m.hy1) return;
        p.x = wx; p.y = wy; p.rasterCast = true;
      });
      (World.interacts || []).forEach(function (q) {
        if (q.island !== c.island || q.rasterCast || q.npc !== e.npc) return;
        q.x = wx; q.y = wy; q.rasterCast = true;
        if (e.name) q.name = e.name;
      });
    });
    if (c.rest && !m.castRest) {
      var rx = m.ox + c.rest.x, ry = m.oy + c.rest.y;
      (World.interacts || []).forEach(function (q) {
        if (q.island === c.island && q.kind === 'rest') { q.x = rx; q.y = ry; }
      });
      m.castRest = true;
    }
    /* the map file can put a door, shop or talk point on the painted doorway */
    (c.cast || []).forEach(function (e) {
      var wx = m.ox + e.x, wy = m.oy + e.y;
      (World.interacts || []).forEach(function (q) {
        if (q.island !== c.island) return;
        if (e.kind && q.kind !== e.kind) return;
        if (e.name && q.name !== e.name) return;
        if (e.npc && q.npc !== e.npc) return;
        q.x = wx; q.y = wy;
      });
    });
  }
  RI.bind = function (islandId, slug) {
    var is = window.World && World.islandById ? World.islandById(islandId) : null;
    if (!is) return false;
    is.rasterSlug = slug;
    load(slug, function (rec) { if (!rec) return; rebind(); });
    return true;
  };
  function rebind() {
    BOUNDS.length = 0;
    maps.forEach(function (rec) {
      if (rec.state !== 'ready') return;
      var is = rec.island || (window.World && World.islandById && World.islandById(rec.col.island));
      if (!is) return;
      if (rec.ox === undefined) place(is, rec);
      else BOUNDS.push(rec);
    });
    hideLegacyProps();
    wireTriggers();
    maps.forEach(function (rec) { if (rec.state === 'ready' && rec.ox !== undefined) applyCast(rec); });
  }
  /* the traced rock sprites and the flat tavern art are replaced by the raster layers */
  function hideLegacyProps() {
    if (!window.World || !World.props) return;
    for (var i = 0; i < World.props.length; i++) {
      var p = World.props[i];
      if (p.rasterDone) continue;
      /* only the crew the map file names stands on the painted ground; every other
       * old-town keeper would stand at a traced spot the painting does not own */
      if (p.type === 'npc') {
        if (insideAny(p.x, p.y)) {
          var keepNpc = false;
          for (var bi = 0; bi < BOUNDS.length; bi++) {
            var bm = BOUNDS[bi];
            if (p.x < bm.hx || p.x > bm.hx1 || p.y < bm.hy || p.y > bm.hy1) continue;
            (bm.col.crew || []).forEach(function (e) { if (e.npc === p.npc) keepNpc = true; });
          }
          if (!keepNpc) {
            p.rasterHide = true; p.rasterDone = true;
            /* a hidden keeper must not leave an invisible talk trigger on the art */
            if (window.World.interacts) {
              for (var qi = World.interacts.length - 1; qi >= 0; qi--) {
                var qq = World.interacts[qi];
                if (qq.npc === p.npc && Math.abs(qq.x - p.x) < 40 && Math.abs(qq.y - p.y) < 40) World.interacts.splice(qi, 1);
              }
            }
          }
        }
        continue;
      }
      if (p.art === 'sd_hall' || p.art2 === 'sd_hall' || /^sd_(hall|peak|isle|needle)/.test(p.art || '')) { p.rasterHide = true; p.rasterDone = true; }
      else if (insideAny(p.x, p.y) && !p.keep) { p.rasterHide = true; p.rasterDone = true; }
    }
  }
  function insideAny(x, y) {
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (x >= m.hx && x <= m.hx1 && y >= m.hy && y <= m.hy1) return true;
    }
    return false;
  }
  /* doorway warps, shop menus and the grotto hatch come from the map's own trigger polygons */
  function wireTriggers() {
    if (!window.World || !World.interacts) return;
    BOUNDS.forEach(function (m) {
      if (m.wired) return;
      m.wired = true;
      var trig = m.col.triggers || [];
      trig.forEach(function (t) {
        var kind = t.type === 'rest' ? 'rest' : t.type === 'shop' ? 'shop' : t.type === 'talk' ? 'talk' : t.type === 'hatch' ? 'talk' : null;
        if (!kind) return;
        for (var i = 0; i < World.interacts.length; i++) {
          var q = World.interacts[i];
          if (q.kind === kind && Math.hypot(q.x - (m.ox + t.x), q.y - (m.oy + t.y)) < 40) return;
        }
        var e = { kind: kind, x: m.ox + t.x, y: m.oy + t.y, r: t.r || 48, island: m.col.island, name: t.name || 'K-11' };
        if (t.type === 'talk' || t.type === 'hatch') e.npc = t.npc;
        World.interacts.push(e);
      });
    });
  }
  RI.init = function () {
    if (!window.World || !World.islands) return;
    World.islands.forEach(function (is) {
      if (is.rasterSlug) RI.bind(is.id, is.rasterSlug);
    });
    rebind();
  };

  /* ---------------------------------------------------------------- collision */
  function mapAt(x, y) {
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (x >= m.ox && x <= m.x1 && y >= m.oy && y <= m.y1) return m;
    }
    return null;
  }
  RI.mapAt = mapAt;
  /* the image decides what is ground: its own alpha channel is the mask, so a
   * pier that is not painted is not walkable and a rock that is painted blocks. */
  function buildMask(m) {
    var iw = (m.col && m.col.image && m.col.image.w) || m.ground.width;
    var ih = (m.col && m.col.image && m.col.image.h) || m.ground.height;
    var cv = surfCanvas(iw, ih);
    cv.width = iw; cv.height = ih;
    var g = cv.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, cv.width, cv.height);
    g.imageSmoothingEnabled = iw !== m.ground.width || ih !== m.ground.height;
    g.imageSmoothingQuality = 'high';
    g.drawImage(m.ground, 0, 0, m.ground.width, m.ground.height, 0, 0, iw, ih);
    var d = g.getImageData(0, 0, cv.width, cv.height).data;
    var mask = new Uint8Array(cv.width * cv.height);
    for (var i = 0, j = 3; i < mask.length; i++, j += 4) mask[i] = d[j] > 40 ? 1 : 0;
    m.mask = mask;
    m.mw = cv.width; m.mh = cv.height;
  }
  /* true = blocked, false = walkable, null = no opinion (open water / outside the map) */
  RI.blocks = function (wx, wy, isShip) {
    var m = mapAt(wx, wy);
    if (!m) return null;
    var ix = Math.round(wx - m.ox), iy = Math.round(wy - m.oy), col = m.col;
    if (ix < 0 || iy < 0 || ix >= m.mw || iy >= m.mh) return null;
    var solid = m.mask ? m.mask[iy * m.mw + ix] : 1;
    /* hulls may cross the keyed-out ocean, never the painted rock */
    if (isShip) return solid ? true : null;
    var w = col.walk || [];
    for (var i = 0; i < w.length; i++) {
      var s = w[i];
      if (s.kind === 'rect') {
        if (ix >= s.x && ix <= s.x + s.w && iy >= s.y && iy <= s.y + s.h) return false;
      } else if (segDist(ix, iy, s.x, s.y, s.x2, s.y2) <= s.w / 2 - 1) return false;
    }
    /* every painted or empty pixel outside a painted corridor is out of bounds */
    return true;
  };
  /* tiles under the raster art are skipped: the pre-rendered layer owns those pixels */
  /* the map whose hide rect covers this point (used to clip the compiled sea layer) */
  RI.cover = function (wx, wy) {
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (wx >= m.hx && wx <= m.hx1 && wy >= m.hy && wy <= m.hy1) return m;
    }
    return null;
  };
  /* calm deep water under the painting: the tiles there are too coarse at map zoom */
  RI.waterBacking = function (ctx, x0, y0, x1, y1) {
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (m.hx1 < x0 || m.hx > x1 || m.hy1 < y0 || m.hy > y1) continue;
      var ax = Math.max(x0, m.hx), ay = Math.max(y0, m.hy);
      var bx = Math.min(x1, m.hx1), by = Math.min(y1, m.hy1);
      if (bx <= ax || by <= ay) continue;
      var g = ctx.createLinearGradient(0, ay, 0, by);
      g.addColorStop(0, '#0c4f7d'); g.addColorStop(0.45, '#0f6f95'); g.addColorStop(1, '#1a86a0');
      ctx.fillStyle = g; ctx.fillRect(ax, ay, bx - ax, by - ay);
    }
  };
  RI.hides = function (wx, wy) {
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (wx >= m.hx && wx <= m.hx1 && wy >= m.hy && wy <= m.hy1) return true;
    }
    return false;
  };

  /* ---------------------------------------------------------------- ground */
  function chunkFor(m, cx, cy) {
    var key = cx + ',' + cy, c = m.chunks[key];
    if (c) return c;
    var sw = Math.min(CHUNK, m.w - cx * CHUNK), sh = Math.min(CHUNK, m.h - cy * CHUNK);
    if (sw <= 0 || sh <= 0) return null;
    var sx = m.gsx || 1, sy = m.gsy || 1;
    var cv = surfCanvas(sw, sh), g = cv.getContext('2d');
    g.imageSmoothingEnabled = sx !== 1 || sy !== 1;
    g.imageSmoothingQuality = 'high';
    g.drawImage(m.ground, cx * CHUNK * sx, cy * CHUNK * sy, sw * sx, sh * sy, 0, 0, sw, sh);
    m.drawnChunks++;
    c = { c: cv, cx: cx, cy: cy, w: sw, h: sh };
    m.chunks[key] = c;
    return c;
  }
  RI.ground = function (ctx, x0, y0, x1, y1, z) {
    if (!BOUNDS.length) return;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (m.x1 < x0 || m.ox > x1 || m.y1 < y0 || m.oy > y1) continue;
      var cx0 = Math.max(0, Math.floor((x0 - m.ox) / CHUNK)), cy0 = Math.max(0, Math.floor((y0 - m.oy) / CHUNK));
      var cx1 = Math.min(Math.ceil(m.w / CHUNK) - 1, Math.floor((x1 - m.ox) / CHUNK)), cy1 = Math.min(Math.ceil(m.h / CHUNK) - 1, Math.floor((y1 - m.oy) / CHUNK));
      for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
        var ch = chunkFor(m, cx, cy);
        if (ch) ctx.drawImage(ch.c, m.ox + cx * CHUNK, m.oy + cy * CHUNK);
      }
      surfGlints(ctx, m, x0, y0, x1, y1);
    }
  };
  /* 3-frame animated pixel surf along the traced shoreline */
  function surfGlints(ctx, m, x0, y0, x1, y1) {
    var t = Math.floor((window.Game && Game.g ? Game.g.time : 0) * 6) % 3;
    var list = m.col.surf || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i], x = m.ox + p[0], y = m.oy + p[1];
      if (x < x0 - 4 || x > x1 + 4 || y < y0 - 4 || y > y1 + 4) continue;
      var ph = (i + t) % 3;
      if (ph === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 2, 1); }
      else if (ph === 1) { ctx.fillStyle = '#bde6ee'; ctx.fillRect(x, y, 3, 1); ctx.fillRect(x + 1, y + 1, 1, 1); }
      else if (p[2] === 0) { ctx.fillStyle = '#7fd8e8'; ctx.fillRect(x + 1, y + 1, 1, 1); }
    }
  }
  /* stage-gated dressing: a crop of the same painting, revealed by the hideout tier */
  function drawStages(ctx, m) {
    var st = m.col.stages;
    if (!st || !m.stages) return;
    var n = stageNum() - 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(m.stages, 0, n * (st.h + 2), st.w, st.h, m.ox + st.x, m.oy + st.y, st.w, st.h);
  }
  function stageNum() {
    if (window.Restoration && Restoration.stage) return Math.max(1, Math.min(4, Restoration.stage() | 0));
    return 1;
  }

  /* ---------------------------------------------------------------- y-sorted cutouts */
  RI.beginFrame = function () {
    for (var i = 0; i < BOUNDS.length; i++) BOUNDS[i].bandIdx = 0;
    frameBands = 0;
  };
  RI.bands = function (ctx, sortY) {
    if (!BOUNDS.length) return;
        ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;

    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      var bands = m.col.foregroundBands || [];
      for (var k = m.bandIdx || 0; k < bands.length; k++) {
        var b = bands[k];
        if (m.oy + b.sortY > sortY) break;   /* sortY is in map pixels, sortY arg is world */
        if (!m.fg) continue;
        ctx.drawImage(m.fg, b.sx, b.sy, b.sw, b.sh, m.ox + b.dx, m.oy + b.dy, b.sw, b.sh);
        m.bandIdx = k + 1;
        frameBands++;
      }
    }
  };
  RI.bandsLeft = function () { return frameBands; };
  /* one Y-sorted pass: the captain, crew, NPCs, pets (drawn with the captain) and
   * the ship share this list, so every front band cuts them at the same foot row */
  RI.paintSorted = function (ctx, list, draw) {
    list.sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < list.length; i++) { RI.bands(ctx, list[i].y); draw(list[i]); }
    RI.bands(ctx, 1e9);
  };

  /* ---------------------------------------------------------------- micro-animations */
  function px(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w | 0, h | 0); }
  RI.fx = function (ctx, x0, y0, x1, y1, t) {
    if (!BOUNDS.length) return;
    ctx.imageSmoothingEnabled = false;
    for (var i = 0; i < BOUNDS.length; i++) {
      var m = BOUNDS[i];
      if (m.x1 < x0 || m.ox > x1 || m.y1 < y0 || m.oy > y1) continue;
      var a = m.col.animations || {};
      var flick = Math.floor(t * 3) & 1, f2 = Math.floor(t * 2) & 1;
      /* 2-frame lantern light pools */
      (a.lanterns || []).forEach(function (L) {
        var x = m.ox + L[0], y = m.oy + L[1];
        if (x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) return;
        var r = 6 + (L[2] || 2);
        for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > r || ((dx + dy + flick) & 1)) continue;
          var far = Math.abs(dx) + Math.abs(dy) > r * 0.55;
          px(ctx, x + dx, y + dy, 1, 1, far ? 'rgba(255,150,60,.10)' : 'rgba(255,196,96,.16)');
        }
        px(ctx, x - 1, y - 2, 3, 3, flick ? '#ffe08a' : '#ffcf6b');
        px(ctx, x, y - 1, 1, 1, '#fff6d8');
        px(ctx, x - 3, y + 1, 7, 1, 'rgba(255,180,80,.25)');
      });
      /* rising chimney and campfire smoke */
      (a.smoke || []).forEach(function (S, si) {
        var bx = m.ox + S[0], by = m.oy + S[1], tall = S[2] || 20;
        if (bx < x0 - 30 || bx > x1 + 30 || by < y0 - 60 || by > y1 + 30) return;
        for (var p = 0; p < 5; p++) {
          var life = ((t * 9 + p * 7 + si * 3) % 34) / 34;
          var y = by - life * tall, sway = Math.round(Math.sin(life * 5 + p + si) * 3);
          var tone = life < 0.3 ? '#f4f4f4' : life < 0.6 ? '#d8dde0' : life < 0.85 ? '#adb6bb' : '#8d979d';
          var sz = life < 0.5 ? 3 : 2;
          px(ctx, bx + sway, y, sz, sz, tone);
          if (life > 0.75) px(ctx, bx + sway - 1, y - 1, 1, 1, tone);
        }
      });
      /* swaying crimson banners */
      (a.banners || []).forEach(function (B, bi) {
        var x = m.ox + B[0], y = m.oy + B[1], len = B[2] || 14;
        if (x < x0 - 30 || x > x1 + 30 || y < y0 - 40 || y > y1 + 20) return;
        var w = Math.round(Math.sin(t * 2.2 + bi) * 1.5);
        px(ctx, x, y, 1, len, '#2b2118');
        for (var r = 0; r < len - 3; r += 2) {
          var off = Math.round(Math.sin(t * 3 + r * 0.5 + bi) * 1.2);
          px(ctx, x + 1 + off + w, y + 2 + r, r < 4 ? 6 : r < 9 ? 5 : 3, 2, r < 4 ? '#c9473c' : r < 9 ? '#a82c2a' : '#6d1a1c');
        }
      });
      /* bobbing moored boats */
      (a.boats || []).forEach(function (B, bi) {
        var x = m.ox + B[0], y = m.oy + B[1], w = B.w || 30;
        if (x < x0 - 40 || x > x1 + 40 || y < y0 - 30 || y > y1 + 30) return;
        var bob = Math.sin(t * 1.6 + bi * 2) * 1;
        px(ctx, x - w / 2, y + bob, w, 4, '#24150c');
        px(ctx, x - w / 2 + 1, y + 1 + bob, w - 2, 2, '#8f5c2d');
        px(ctx, x - w / 2 + 3, y + 1 + bob, w - 8, 1, '#b9824f');
        px(ctx, x - 2, y - 1 + bob, 5, 3, '#5a3a1e');
        px(ctx, x - 1, y - 2 + bob, 3, 1, '#d9a86a');
        px(ctx, x - w / 2 - 1, y + 5 + bob, 2, 1, '#caf0f8');
        px(ctx, x + w / 2 - 2, y + 5 - bob, 2, 1, '#a9e4f2');
      });
      /* scuttling beach crabs */
      (a.crabs || []).forEach(function (C, ci) {
        var cx = m.ox + C[0], cy = m.oy + C[1], r = C.r || 16;
        if (cx < x0 - 30 || cx > x1 + 30 || cy < y0 - 30 || cy > y1 + 30) return;
        var a2 = t * 0.9 + ci * 2.1, x = cx + Math.cos(a2) * r, y = cy + Math.sin(a2) * r * 0.5;
        var step = Math.floor(t * 8 + ci) & 1;
        px(ctx, x - 2, y - 1, 5, 3, '#8d2323'); px(ctx, x - 1, y - 2, 3, 1, '#c9473c');
        px(ctx, x - 3, y - 2 + step, 1, 2, '#5c1618'); px(ctx, x + 3, y - 2 + (1 - step), 1, 2, '#5c1618');
        px(ctx, x - 1, y + 2 + step, 1, 1, '#2b0d0e'); px(ctx, x + 1, y + 2 + (1 - step), 1, 1, '#2b0d0e');
      });
      /* gulls circling the spire */
      (a.gulls || []).forEach(function (G2, gi) {
        var gx = m.ox + G2[0], gy = m.oy + G2[1], r = G2.r || 40;
        var aa = t * 0.55 + gi * 1.7, x = gx + Math.cos(aa) * r, y = gy + Math.sin(aa) * r * 0.6;
        if (x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) return;
        var up = f2;
        px(ctx, x, y, 1, 1, '#f4f4f4');
        px(ctx, x - 2, y - (up ? 1 : 0), 2, 1, '#e8fbff'); px(ctx, x + 1, y - (up ? 1 : 0), 2, 1, '#e8fbff');
        if (!up) { px(ctx, x - 1, y + 1, 1, 1, '#caf0f8'); px(ctx, x + 1, y + 1, 1, 1, '#caf0f8'); }
      });
    }
  };

  /* ---------------------------------------------------------------- diagnostics */
  RI.ready = function () { return ready; };
  RI.failed = function () { return failed; };
  RI.bounds = function () { return BOUNDS; };
  RI.stats = function () {
    return {
      maps: BOUNDS.map(function (m) { return { slug: m.slug, x: m.ox, y: m.oy, w: m.w, h: m.h, chunks: Object.keys(m.chunks).length, bands: (m.col.foregroundBands || []).length }; }),
      drawnChunks: BOUNDS.reduce(function (n, m) { return n + m.drawnChunks; }, 0),
      bandsDrawn: frameBands
    };
  };
  /* every limestone pixel that is not a documented walkway must block movement */
  RI.audit = function () {
    var out = { land: 0, walkableLimestone: 0, walk: 0 };
    BOUNDS.forEach(function (m) {
      var step = 4;
      for (var y = 0; y < m.h; y += step) for (var x = 0; x < m.w; x += step) {
        var land = false;
        for (var i = 0; i < m.col.landPolys.length; i++) if (inPoly(m.col.landPolys[i], x, y)) { land = true; break; }
        if (!land) continue;
        out.land++;
        var wx = m.ox + x, wy = m.oy + y;
        var walk = (m.col.walk || []).some(function (s) {
          if (s.kind === 'rect') return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
          return segDist(x, y, s.x, s.y, s.x2, s.y2) <= s.w / 2 - 1;
        });
        if (walk) { out.walk++; continue; }
        if (window.World && World.isWalkable(wx, wy)) out.walkableLimestone++;
      }
    });
    return out;
  };

  window.RasterIsland = RI;
})();
