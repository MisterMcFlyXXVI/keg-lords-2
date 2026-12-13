/* K-11 raster map generator — builds maps/k11-sea-dog-tavern/{ground,foreground,stages}.png + collision.json
 * from the SAME trace polygons and dock layout that drive K-11 collision in js/world.js.
 * No dependencies: a tiny RGBA surface + a zlib PNG encoder. Run: node tools/gen-k11-raster.js
 *
 * Image space is world-pixel space:  img = (picture - C) * K + anchor
 * The runtime places the image at island.rasterOrigin - anchor, so every pixel lines up
 * with the terrain, piers and landmarks that world.js already builds.
 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

/* ─────────────────────────── PNG ─────────────────────────── */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy ? rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4) : raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ─────────────────────────── surface ─────────────────────────── */
function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function Surf(w, h) { this.w = w; this.h = h; this.d = Buffer.alloc(w * h * 4); }
Surf.prototype.blend = function (x, y, rgb, a) {
  if (a === undefined) a = 1;
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
  const i = (y * this.w + x) * 4, d = this.d;
  if (a >= 1) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; return; }
  const ba = d[i + 3] / 255, na = a + ba * (1 - a);
  d[i] = (rgb[0] * a + d[i] * ba * (1 - a)) / (na || 1);
  d[i + 1] = (rgb[1] * a + d[i + 1] * ba * (1 - a)) / (na || 1);
  d[i + 2] = (rgb[2] * a + d[i + 2] * ba * (1 - a)) / (na || 1);
  d[i + 3] = na * 255;
};
Surf.prototype.alpha = function (x, y) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[(y * this.w + x) * 4 + 3] / 255; };
Surf.prototype.rect = function (x, y, w, h, col, a) {
  const c = hex(col);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, c, a);
};
Surf.prototype.px = function (x, y, col, a) { this.blend(x, y, hex(col), a); };
Surf.prototype.line = function (x0, y0, x1, y1, col, a) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const c = hex(col), dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    this.blend(x0, y0, c, a);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
};
/* scanline polygon fill: pts = [[x,y]..], optional clip mask {get(x,y)} */
Surf.prototype.poly = function (pts, col, a, mask) {
  const c = hex(col);
  let y0 = 1e9, y1 = -1e9;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(this.h - 1, Math.ceil(y1));
  const xs = [];
  for (let y = y0; y <= y1; y++) {
    xs.length = 0;
    const sy = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      if ((ay > sy) !== (by > sy)) xs.push(ax + (sy - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(this.w - 1, Math.round(xs[k + 1]) - 1);
      for (let x = xa; x <= xb; x++) if (!mask || mask(x, y)) this.blend(x, y, c, a);
    }
  }
};
Surf.prototype.polyEdge = function (pts, col, a) {
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) this.line(pts[j][0], pts[j][1], pts[i][0], pts[i][1], col, a);
};
/* dilation passes make a soft halo (foam rings, shadows) without gradients */
Surf.prototype.dilate = function (pts, col, a, n, step) {
  for (let k = n; k >= 1; k--) {
    const r = k * (step || 1);
    for (let d = 0; d < 8; d++) {
      const ang = d * Math.PI / 4;
      this.poly(pts.map(p => [p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r]), col, a);
    }
  }
};
function maskOf(w, h, polys, cut) {
  const m = new Uint8Array(w * h);
  for (const pts of polys) fillMask(m, w, h, pts, 1);
  if (cut) for (const pts of cut) fillMask(m, w, h, pts, 0);
  return m;
}
function fillMask(m, w, h, pts, v) {
  let y0 = 1e9, y1 = -1e9;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(h - 1, Math.ceil(y1));
  const xs = [];
  for (let y = y0; y <= y1; y++) {
    xs.length = 0; const sy = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      if ((ay > sy) !== (by > sy)) xs.push(ax + (sy - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(w - 1, Math.round(xs[k + 1]) - 1);
      for (let x = xa; x <= xb; x++) m[y * w + x] = v;
    }
  }
}

/* ─────────────────────────── trace + layout from world.js ─────────────────────────── */
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'world.js'), 'utf8');
const TR = (() => {
  const a = SRC.indexOf('var K11TRACE = window.K11TRACE = {');
  const b = SRC.indexOf('K11TRACE.rock =', a);
  const body = SRC.slice(a, b) + '; return window.K11TRACE;';
  const win = {};
  return new Function('window', body)(win);
})();
const rockSrc = SRC.slice(SRC.indexOf('K11TRACE.rock ='), SRC.indexOf('\n', SRC.indexOf(';', SRC.indexOf('K11TRACE.rock ='))) + 1);
new Function('K11TRACE', rockSrc)(TR);

const bodyStart = SRC.indexOf('function layoutSeaDogV2(is) {');
const bodyEnd = SRC.indexOf('is.pathW = 64;', bodyStart);
const LAY = SRC.slice(bodyStart, bodyEnd);
const WALKS = [];
{
  const re = /walk\((\[\[[\s\S]*?\]\]),\s*(\d+)\);/g;
  let m;
  while ((m = re.exec(LAY))) WALKS.push({ pts: JSON.parse(m[1]), w: +m[2] });
  const rd = /deck\((\d+),\s*(\d+),\s*(\d+),\s*(\d+)\);/g;
  while ((m = rd.exec(LAY))) WALKS.push({ deck: [+m[1], +m[2], +m[3], +m[4]] });
}
/* the tavern balcony runs along the front of the lower wall: walk it and the awnings cover you */
WALKS.push({ pts: [[706, 730], [1028, 730]], w: 46, balcony: true });
/* rock landing through the sea arch: the near rim of the arch frames the captain as he crosses */
WALKS.push({ pts: [[1290, 800], [1470, 690]], w: 46, stone: true });

const C = TR.C, K = TR.K;
const MASSES = { main: TR.main, west: TR.west, south: TR.south, se: TR.se, needle: TR.needle };
const TUNNEL = TR.tunnel;

/* world-pixel (image) space bounds */
let BX0 = 1e9, BY0 = 1e9, BX1 = -1e9, BY1 = -1e9;
function grow(px, py, pad) {
  BX0 = Math.min(BX0, (px - C[0]) * K - (pad || 0)); BX1 = Math.max(BX1, (px - C[0]) * K + (pad || 0));
  BY0 = Math.min(BY0, (py - C[1]) * K - (pad || 0)); BY1 = Math.max(BY1, (py - C[1]) * K + (pad || 0));
}
Object.values(MASSES).forEach(poly => poly.forEach(p => grow(p[0], p[1], 26)));
WALKS.forEach(w => { if (w.deck) { grow(w.deck[0], w.deck[1], 30); grow(w.deck[2], w.deck[3], 30); } else w.pts.forEach(p => grow(p[0], p[1], 34 + w.w)); });
[[640, 330], [1110, 330], [640, 1030], [1110, 1030]].forEach(p => grow(p[0], p[1], 40));
const PAD = 8;
const OX = Math.round(PAD - BX0), OY = Math.round(PAD - BY0);
const IW = Math.ceil(BX1 - BX0) + PAD * 2, IH = Math.ceil(BY1 - BY0) + PAD * 2;
const P = (px, py) => [(px - C[0]) * K + OX, (py - C[1]) * K + OY];
const rel = (px, py) => [(px - C[0]) * K, (py - C[1]) * K];

/* ─────────────────────────── palette + names ─────────────────────────── */
const LIME = { o: '#3b3529', deep: '#6f6754', dark: '#a89d80', mid: '#cfc5a4', lit: '#ece4c6', hi: '#fbf5df' };
const WOOD = { o: '#20130a', deep: '#4a2a14', dark: '#6b3f1d', mid: '#8f5c2d', lit: '#b9824f', hi: '#d9a86a' };
const RED = { o: '#2b0d0e', deep: '#5c1618', dark: '#8d2323', mid: '#b3302e', lit: '#d1503f', hi: '#e8826a' };
const STONE = { o: '#4a4335', a: '#6f6754', b: '#a89d80', c: '#d8d0bc' };

/* ─────────────────────────── ground layer ─────────────────────────── */
const G = new Surf(IW, IH);
const masks = {};
function bakeMass(name, poly, seed, opts) {
  opts = opts || {};
  const pts = poly.map(p => P(p[0], p[1]));
  const cut = name === 'main' ? [TUNNEL.map(p => P(p[0], p[1]))] : [];
  const mask = maskOf(IW, IH, [pts], cut);
  masks[name] = { mask, pts, cut };
  /* reef shelf, turquoise shallows, then a crisp foam ring: all painted under the rock */
  G.dilate(pts, '#0d3746', 0.16, 2, 3);
  G.dilate(pts, '#5fd0e2', 0.40, 1, 3);
  G.dilate(pts, '#e8fbff', 0.95, 1, 1);
  /* body */
  let r = seed * 7919 + 13;
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  /* faceted planes: quads scattered over the silhouette, clipped to the mask */
  const bb = (() => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return { x0, y0, x1, y1 }; })();
  const inside = (x, y) => x >= 0 && y >= 0 && x < IW && y < IH && mask[y * IW + x];
  /* per-pixel nearest-plane shading, the same trick the island rock sprites use */
  const cell = 26, gw = Math.ceil((bb.x1 - bb.x0) / cell) + 2, gh = Math.ceil((bb.y1 - bb.y0) / cell) + 2;
  const ax = new Float32Array(gw * gh), ay = new Float32Array(gw * gh), tone = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const q = j * gw + i;
    ax[q] = bb.x0 + (i + 0.5 + (rnd() - 0.5) * 0.35) * cell;
    ay[q] = bb.y0 + (j + 0.5 + (rnd() - 0.5) * 0.35) * cell;
    tone[q] = 0.90 + (rnd() - 0.5) * 0.34
      - Math.max(0, (ax[q] - bb.x0) / (bb.x1 - bb.x0 + 1)) * 0.26
      - Math.max(0, (ay[q] - bb.y0) / (bb.y1 - bb.y0 + 1)) * 0.16;
  }
  /* 4 limestone planes + ink: pale and chalky, like the reference painting */
  const TONE = [LIME.deep, LIME.dark, LIME.mid, LIME.lit, LIME.hi];
  for (let y = Math.max(0, Math.floor(bb.y0)); y <= Math.min(IH - 1, Math.ceil(bb.y1)); y++) {
    for (let x = Math.max(0, Math.floor(bb.x0)); x <= Math.min(IW - 1, Math.ceil(bb.x1)); x++) {
      if (!mask[y * IW + x]) continue;
      const ci = Math.max(0, Math.min(gw - 1, Math.floor((x - bb.x0) / cell))), cj = Math.max(0, Math.min(gh - 1, Math.floor((y - bb.y0) / cell)));
      let best = 0, bd = 1e12;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue;
        const q = jj * gw + ii, ddx = (x - ax[q]) * 1.2, ddy = (y - ay[q]) * 0.42, dd = ddx * ddx + ddy * ddy;
        if (dd < bd) { bd = dd; best = q; }
      }
      let t = Math.round(tone[best] * 4);
      /* sheer seaward faces sink one plane; sunlit tops rise one */
      if (!inside(x + 1, y) || !inside(x, y + 1)) t -= 1;
      if (!inside(x - 1, y) || !inside(x, y - 1)) t += 1;
      if (((x * 7 + y * 13) & 15) === 0 && t === 3) t = 2;     /* sparse dither, no diagonal banding */
      G.px(x, y, TONE[Math.max(0, Math.min(4, t))]);
    }
  }
  /* limestone strata: a few long seams, lower on the mass */
  for (let s = 0; s < (bb.y1 - bb.y0) / 34; s++) {
    const sy = Math.round(bb.y0 + (0.35 + rnd() * 0.6) * (bb.y1 - bb.y0));
    const sx = Math.round(bb.x0 + rnd() * (bb.x1 - bb.x0));
    const len = 14 + Math.floor(rnd() * 26);
    for (let i = 0; i < len; i++) if (inside(sx + i, sy) && inside(sx + i, sy + 3)) { G.px(sx + i, sy, LIME.dark, 0.8); G.px(sx + i, sy + 1, LIME.hi, 0.5); }
  }
  /* cliff faces: a 6-9px shaded band on the seaward south/east rim, 1px ink outside it */
  const face = new Uint8Array(IW * IH);
  for (let y = Math.max(0, Math.floor(bb.y0)); y <= Math.min(IH - 1, Math.ceil(bb.y1)); y++)
    for (let x = Math.max(0, Math.floor(bb.x0)); x <= Math.min(IW - 1, Math.ceil(bb.x1)); x++) {
      if (!inside(x, y)) continue;
      let d = 0, q = 1;
      while (q < 10 && inside(x, y + q)) { q++; d = q; }
      let d2 = 0, q2 = 1;
      while (q2 < 10 && inside(x + q2, y)) { q2++; d2 = q2; }
      if (d && !inside(x, y + q)) for (let k = 0; k < Math.min(9, d); k++) face[(y + k) * IW + x] = Math.max(face[(y + k) * IW + x], k < 2 ? 2 : 1);
      if (d2 && !inside(x + q2, y)) for (let k = 0; k < Math.min(7, d2); k++) face[y * IW + x + k] = Math.max(face[y * IW + x + k], k < 2 ? 2 : 1);
    }
  for (let y = Math.max(0, Math.floor(bb.y0)); y <= Math.min(IH - 1, Math.ceil(bb.y1) + 1); y++)
    for (let x = Math.max(0, Math.floor(bb.x0)); x <= Math.min(IW - 1, Math.ceil(bb.x1) + 1); x++) {
      if (!inside(x, y)) continue;
      if (!inside(x + 1, y) || !inside(x, y + 1) || !inside(x - 1, y) || !inside(x, y - 1)) G.px(x, y, LIME.o);
      else if (face[y * IW + x] === 2) G.px(x, y, '#7d7562');
      else if (face[y * IW + x] === 1) G.px(x, y, LIME.dark);
      else if (!inside(x - 2, y) || !inside(x, y - 2)) G.px(x, y, LIME.hi, 0.85);
    }
  /* moss and scrub along the top faces */
  const mossN = opts.moss === undefined ? 26 : opts.moss;
  for (let i = 0; i < mossN; i++) {
    const mx = Math.round(bb.x0 + rnd() * (bb.x1 - bb.x0)), my = Math.round(bb.y0 + rnd() * (bb.y1 - bb.y0));
    if (!inside(mx, my) || !inside(mx, my - 3) || !inside(mx + 4, my)) continue;
    G.px(mx, my - 1, '#4f7a35'); G.px(mx + 1, my - 1, '#6f9a3a'); G.px(mx + 2, my - 2, '#7fae4b');
    G.px(mx + 3, my - 1, '#4f7a35'); G.px(mx + 1, my - 3, '#a9cf6a');
  }
  return mask;
}

['main', 'west', 'south', 'se', 'needle'].forEach((k, i) => bakeMass(k, MASSES[k], i + 3, { moss: k === 'main' ? 46 : 18 }));

/* sea arch: punch the tunnel clear so live ocean shows through, then rim it in stone */
(() => {
  const t = TUNNEL.map(p => P(p[0], p[1]));
  const hole = maskOf(IW, IH, [t], null);
  const solid = maskOf(IW, IH, [t], null);
  for (let i = 0; i < hole.length; i++) if (hole[i]) G.d[i * 4 + 3] = 0;
  for (let y = 1; y < IH - 1; y++) for (let x = 1; x < IW - 1; x++) {
    const i = y * IW + x;
    if (hole[i]) {
      /* depth shade under the arch crown */
      let rock = 0;
      for (let d = 1; d <= 9; d++) if (y - d >= 0 && !hole[i - d * IW] && G.alpha(x, y - d) > 0.5) rock = Math.max(rock, 10 - d);
      if (rock) G.px(x, y, '#123a49', Math.min(0.55, rock / 14));
      continue;
    }
    /* foam and a stone lip on the outside of the opening */
    let open = false;
    for (let d = 1; d <= 2 && !open; d++) if (hole[i + d] || hole[i - d] || hole[i + d * IW] || hole[i - d * IW]) open = true;
    if (!open) continue;
    if (G.alpha(x, y) > 0.5) { G.px(x, y, LIME.hi, 0.85); G.px(x, y + 1, '#bde6ee', 0.7); }
  }
  G.polyEdge(t, '#bde6ee', 0.35);
})();

/* ─────────────────────────── timber ─────────────────────────── */
function deckPoly(a, b, w, colFill) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * w / 2, ny = dx / len * w / 2;
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
}
function drawTimber(w) {
  if (w.deck) {
    const a = P(w.deck[0], w.deck[1]), b = P(w.deck[2], w.deck[3]);
    const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), dw = Math.abs(b[0] - a[0]), dh = Math.abs(b[1] - a[1]);
    G.rect(x0, y0, dw, dh, WOOD.mid);
    for (let x = x0 + 4; x < x0 + dw; x += 7) { G.rect(x, y0 + 1, 1, dh - 2, WOOD.deep, 0.8); G.rect(x + 1, y0 + 1, 1, dh - 2, WOOD.lit, 0.22); }
    for (let y = y0 + 6; y < y0 + dh; y += 8) G.rect(x0 + 1, y, dw - 2, 1, WOOD.dark, 0.5);
    G.rect(x0, y0, dw, 1, WOOD.hi); G.rect(x0, y0 + dh - 1, dw, 1, WOOD.o);
    G.rect(x0, y0, 1, dh, WOOD.deep); G.rect(x0 + dw - 1, y0, 1, dh, WOOD.deep);
    /* corner posts and a bollard so a plain deck still reads as timber you can stand on */
    [[x0 + 2, y0 + 2], [x0 + dw - 5, y0 + 2], [x0 + 2, y0 + dh - 9], [x0 + dw - 5, y0 + dh - 9]].forEach(p => {
      G.rect(p[0], p[1], 3, 7, WOOD.o); G.rect(p[0], p[1], 2, 6, WOOD.dark); G.px(p[0], p[1], WOOD.hi);
    });
    return;
  }
  const pts = w.pts.map(p => P(p[0], p[1]));
  const wd = Math.round(w.w * K);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    if (w.stone) {
      /* weathered rock ledge cut from the same chalk mass: one flat plane, 1px sun lip,
         2px seaward drop, then a few strata flecks. No bright slab. */
      const q = deckPoly(a, b, wd);
      G.poly(q, LIME.dark);
      G.poly(deckPoly([a[0] + uy * 1, a[1] - ux * 1], [b[0] + uy * 1, b[1] - ux * 1], wd - 4), LIME.mid);
      const nx2 = -uy, ny2 = ux;
      G.line(a[0] - nx2 * wd / 2, a[1] - ny2 * wd / 2, b[0] - nx2 * wd / 2, b[1] - ny2 * wd / 2, LIME.hi, 0.9);
      G.line(a[0] + nx2 * (wd / 2 - 1), a[1] + ny2 * (wd / 2 - 1), b[0] + nx2 * (wd / 2 - 1), b[1] + ny2 * (wd / 2 - 1), LIME.deep, 0.85);
      G.line(a[0] + nx2 * (wd / 2 - 2), a[1] + ny2 * (wd / 2 - 2), b[0] + nx2 * (wd / 2 - 2), b[1] + ny2 * (wd / 2 - 2), LIME.dark, 0.7);
      G.polyEdge(q, LIME.o);
      for (let d = 5; d < len; d += 11) {
        const x = a[0] + ux * d, y = a[1] + uy * d;
        G.px(x + nx2 * wd * 0.12, y + ny2 * wd * 0.12, LIME.deep, 0.7);
        G.px(x - nx2 * wd * 0.03, y - ny2 * wd * 0.03, LIME.hi, 0.9);
        G.px(x + nx2 * wd * 0.26, y + ny2 * wd * 0.26, LIME.dark, 0.8);
      }
      continue;
    }
    /* plank deck: fill, seams every 5px across, lit top lip, ink rim */
    const q = deckPoly(a, b, wd);
    G.poly(q, WOOD.mid);
    G.poly(deckPoly([a[0] - ux * 0, a[1] - uy * 0], [b[0], b[1]], Math.max(2, wd * 0.22)), WOOD.lit, 0.55);
    const nx = -uy, ny = ux;
    for (let d = 3; d < len; d += 5) {
      const cx = a[0] + ux * d, cy = a[1] + uy * d;
      G.line(cx + nx * wd / 2, cy + ny * wd / 2, cx - nx * wd / 2, cy - ny * wd / 2, WOOD.deep, 0.85);
      G.line(cx + nx * wd / 2 + ux, cy + ny * wd / 2 + uy, cx - nx * wd / 2 + ux, cy - ny * wd / 2 + uy, WOOD.hi, 0.4);
    }
    G.polyEdge(q, WOOD.o);
    /* posts and a rope rail down both sides */
    for (const side of [1, -1]) {
      for (let d = 6; d < len; d += 22) {
        const cx = a[0] + ux * d + nx * side * (wd / 2 - 1), cy = a[1] + uy * d + ny * side * (wd / 2 - 1);
        G.rect(cx - 1, cy - 3, 3, 8, WOOD.o);
        G.rect(cx, cy - 2, 1, 6, WOOD.dark);
        G.px(cx, cy - 3, WOOD.hi);
        G.px(cx, cy + 5, '#bfe6ee', 0.7);
      }
      G.line(a[0] + nx * side * (wd / 2 - 1), a[1] + ny * side * (wd / 2 - 1) - 2,
        b[0] + nx * side * (wd / 2 - 1), b[1] + ny * side * (wd / 2 - 1) - 2, WOOD.lit, 0.5);
    }
  }
}
WALKS.forEach(w => { if (!w.balcony) drawTimber(w); });

/* zig-zag cliff stairs: step bars on the steep rock cuts */
function stairs(px0, py0, px1, py1, w) {
  const a = P(px0, py0), b = P(px1, py1), n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    G.rect(Math.round(x - w * K / 2), Math.round(y), Math.round(w * K), 3, i % 2 ? WOOD.dark : WOOD.mid);
    G.rect(Math.round(x - w * K / 2), Math.round(y), Math.round(w * K), 1, WOOD.hi);
    G.rect(Math.round(x - w * K / 2), Math.round(y + 2), Math.round(w * K), 1, WOOD.o);
  }
}
stairs(1030, 1112, 1030, 996, 50);

/* ─────────────────────────── tavern ─────────────────────────── */
const TAV = {
  hull: [[716, 884], [1014, 884], [1014, 946], [984, 972], [940, 982], [800, 982], [742, 972], [716, 946]],
  stilts: [[796, 966, 816, 1016], [928, 966, 948, 1016], [860, 972, 880, 1014]],
  belly: [[724, 892], [1006, 892], [1006, 918], [724, 918]],
  t1: [[726, 706], [1008, 706], [1008, 886], [726, 886]],
  door: [866, 826, 896, 886],
  awn1: [[704, 690], [1030, 690], [1014, 716], [720, 716]],
  t2: [[764, 566], [972, 566], [982, 700], [756, 700]],
  rail: [[748, 690], [988, 690], [988, 704], [748, 704]],
  awn2: [[748, 548], [988, 548], [974, 574], [762, 574]],
  roof: [[782, 424], [954, 424], [972, 552], [764, 552]],
  mast: [[900, 300, 908, 470], [800, 330, 808, 470]],
  sign: [[690, 606, 716, 622]],
  chimney: [806, 396, 826, 436]
};
function polyp(P2) { return P2.map(p => P(p[0], p[1])); }
/* ground part: stilts, hull belly, lower wall, door, balcony floor */
function drawTavernGround() {
  /* X-braced stilts first, so the belly overlaps them */
  TAV.stilts.forEach((s, i) => {
    const a = P(s[0], s[1]), b = P(s[2], s[1]), c = P(s[0], s[3]), d = P(s[2], s[3]);
    G.rect(Math.min(a[0], b[0]) - 1, a[1], Math.abs(b[0] - a[0]) + 2, c[1] - a[1], WOOD.o);
    G.rect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), c[1] - a[1], WOOD.dark);
    G.rect(Math.min(a[0], b[0]), a[1], 1, c[1] - a[1], WOOD.deep);
    G.line(a[0] + 1, a[1] + 2, b[0] - 1, c[1] - 2, WOOD.o);
    G.line(b[0] - 1, a[1] + 2, a[0] + 1, c[1] - 2, WOOD.mid);
  });
  const hull = polyp(TAV.hull);
  G.poly(hull, WOOD.dark); G.polyEdge(hull, WOOD.o);
  const belly = polyp(TAV.belly);
  G.poly(belly, WOOD.deep);
  for (let x = 726; x < 1006; x += 6) { const p = P(x, 892), q = P(x, 918); G.line(p[0], p[1], q[0], q[1], WOOD.o, 0.7); }
  G.rect(P(724, 890)[0], P(724, 890)[1], P(1006, 890)[0] - P(724, 890)[0], 1, WOOD.lit, 0.75);
  /* hull planking: three strakes, a gold sheer line, a tarred keel and a few barnacles */
  for (let y = 900; y < 982; y += 7) {
    const p = P(720, y), q = P(1012, y);
    G.line(p[0], p[1], q[0], q[1], WOOD.o, 0.75);
    G.line(p[0], p[1] + 1, q[0], q[1] + 1, WOOD.lit, 0.14);
  }
  G.line(P(722, 950)[0], P(722, 950)[1], P(1010, 950)[0], P(1010, 950)[1], '#c9a66b', 0.5);
  G.line(P(742, 974)[0], P(742, 974)[1], P(986, 974)[0], P(986, 974)[1], WOOD.o, 0.9);
  for (let i = 0; i < 16; i++) {
    const p = P(730 + (i * 97) % 270, 946 + (i * 13) % 30);
    G.px(p[0], p[1], '#d8d1b5', 0.8); G.px(p[0] + 1, p[1], '#8a8272', 0.7);
  }
  /* lower wall: vertical boards + a warm plank band */
  const t1 = polyp(TAV.t1);
  G.poly(t1, WOOD.dark); G.polyEdge(t1, WOOD.o);
  for (let x = 728; x < 1006; x += 8) {
    const p = P(x, 708), q = P(x, 884);
    G.line(p[0], p[1], q[0], q[1], WOOD.deep, 0.75);
    G.line(p[0] + 1, p[1], q[0] + 1, q[1], WOOD.lit, 0.16);
  }
  G.rect(P(726, 878)[0], P(726, 878)[1], P(1008, 878)[0] - P(726, 878)[0], 5, WOOD.deep);
  for (let y = 720; y < 880; y += 9) { const p = P(724, y), q = P(1010, y); G.line(p[0], p[1], q[0], q[1], WOOD.o, 0.45); }
  G.rect(P(726, 708)[0], P(726, 708)[1], P(1008, 708)[0] - P(726, 708)[0], 2, WOOD.hi, 0.55);
  /* door mouth: dark opening with a lit jamb */
  const dr = polyp([[TAV.door[0], TAV.door[1]], [TAV.door[2], TAV.door[1]], [TAV.door[2], TAV.door[3]], [TAV.door[0], TAV.door[3]]]);
  G.poly(dr, '#1a0f08'); G.polyEdge(dr, RED.deep);
  G.rect(P(TAV.door[0], TAV.door[1])[0], P(TAV.door[0], TAV.door[1])[1], 2, P(TAV.door[0], TAV.door[3])[1] - P(TAV.door[0], TAV.door[1])[1], WOOD.hi);
  /* balcony floor plate */
  G.poly(polyp([[700, 866], [1032, 866], [1040, 882], [692, 882]]), WOOD.mid);
  G.polyEdge(polyp([[700, 866], [1032, 866], [1040, 882], [692, 882]]), WOOD.o);
}
drawTavernGround();
/* the outer balcony is cut over the lower wall, so draw it after the building body */
WALKS.forEach(w => { if (w.balcony) drawTimber(w); });

/* ─────────────────────────── foreground atlas (y-sorted cutouts) ─────────────────────────── */
/* Every band is anchored by its picture rect, exactly like the terrain, so the roof, awnings,
   cabin and sea arch sit on the traced building instead of floating beside it. */
const BANDSRC = {}, FG_PLACE = {}, bandsOut = [];
function band(name, px0, py0, px1, py1, sortPic, fn) {
  const o = P(px0, py0);
  const w = Math.max(4, Math.round((px1 - px0) * K)), h = Math.max(4, Math.round((py1 - py0) * K));
  const s = new Surf(w, h);
  const m = (px, py) => [Math.round(P(px, py)[0] - o[0]), Math.round(P(px, py)[1] - o[1])];
  fn(s, m);
  BANDSRC[name] = s;
  FG_PLACE[name] = { src: name, x: Math.round(o[0]), y: Math.round(o[1]), w, h, sort: Math.round(P(sortPic[0], sortPic[1])[1]) };
}
function quadM(m, pts, col, a) { return pts.map(p => m(p[0], p[1])); }

/* shingled roof: eave slab, curled corners, gold-lit attic window */
band('roof', 782, 424, 956, 556, [764, 556], (s, m) => {
  const slab = quadM(m, [[790, 432], [948, 432], [962, 544], [776, 544]], s);
  s.poly(slab, WOOD.dark);
  for (let y = 440; y < 544; y += 5) {
    const p = m(778 + (y - 432) * -0.09, y), q = m(964 - (y - 432) * 0.09, y + 1);
    s.line(p[0], p[1], q[0], q[1], WOOD.o, 0.85);
    for (let x = 792; x < 950; x += 9) { const t = m(x + ((y / 5) | 0) % 2 * 4, y + 2); s.px(t[0], t[1], WOOD.lit, 0.5); }
  }
  const ridge = quadM(m, [[786, 428], [952, 428], [952, 440], [786, 440]], s);
  s.poly(ridge, RED.dark); s.line(m(786, 428)[0], m(786, 428)[1], m(952, 428)[0], m(952, 428)[1], RED.hi);
  s.polyEdge(slab, WOOD.o);
  /* curled eaves at both corners */
  const eave = quadM(m, [[776, 540], [962, 540], [962, 550], [776, 550]], s);
  s.poly(eave, WOOD.deep); s.line(m(776, 540)[0], m(776, 540)[1], m(962, 540)[0], m(962, 540)[1], WOOD.hi, 0.7);
  s.polyEdge(eave, WOOD.o);
  const wpos = m(846, 470);
  s.rect(wpos[0], wpos[1], 20, 16, '#2b1a0c'); s.rect(wpos[0] + 2, wpos[1] + 2, 16, 12, '#ffd36b');
  s.rect(wpos[0] + 9, wpos[1] + 2, 2, 12, '#2b1a0c'); s.rect(wpos[0] + 2, wpos[1] + 7, 16, 2, '#2b1a0c');
});
/* upper cabin: boards, stained glass, balcony rail (the rail base is the sort line) */
band('cabin', 764, 566, 974, 702, [756, 702], (s, m) => {
  const wall = quadM(m, [[770, 570], [968, 570], [978, 692], [760, 692]], s);
  s.poly(wall, WOOD.dark); s.polyEdge(wall, WOOD.o);
  for (let x = 774; x < 970; x += 6) {
    const p = m(x, 572), q = m(x - 3, 692); s.line(p[0], p[1], q[0], q[1], WOOD.deep, 0.8);
    const r = m(x + 1, 572), u = m(x - 2, 692); s.line(r[0], r[1], u[0], u[1], WOOD.lit, 0.16);
  }
  [[792, 600], [856, 592], [910, 604]].forEach((w, i) => {
    const p = m(w[0], w[1]);
    s.rect(p[0], p[1], 22, 28, WOOD.o);
    s.rect(p[0] + 2, p[1] + 2, 18, 24, i === 1 ? '#ffe08a' : '#ffcf6b');
    s.rect(p[0] + 2, p[1] + 2, 18, 7, i === 1 ? '#8ad6e8' : '#f08a5d');
    s.rect(p[0] + 10, p[1] + 2, 2, 24, WOOD.o); s.rect(p[0] + 2, p[1] + 13, 18, 2, WOOD.o);
  });
  const r0 = m(758, 690), r1 = m(978, 690);
  s.rect(r0[0], r0[1], r1[0] - r0[0], 3, WOOD.dark);
  s.rect(r0[0], r0[1], r1[0] - r0[0], 1, WOOD.hi, 0.7);
  for (let x = 766; x < 976; x += 11) { const b = m(x, 676); s.rect(b[0], b[1], 2, 15, WOOD.dark); s.px(b[0], b[1], WOOD.hi); }
  s.rect(r0[0], r1[1], r1[0] - r0[0], 2, WOOD.o);
});
/* scalloped crimson awning */
function awning(name, px0, py0, px1, py1, sortPic) {
  band(name, px0, py0, px1, py1, sortPic, (s, m) => {
    const top = quadM(m, [[px0 + 4, py0 + 2], [px1 - 4, py0 + 2], [px1 - 16, py1 - 8], [px0 + 16, py1 - 8]], s);
    s.poly(top, RED.mid);
    s.poly(quadM(m, [[px0 + 4, py0 + 2], [px1 - 4, py0 + 2], [px1 - 6, py0 + 7], [px0 + 6, py0 + 7]], s), RED.lit);
    for (let x = px0 + 10; x < px1 - 8; x += 9) {
      const p = m(x, py0 + 8), q = m(x - 5, py1 - 8); s.line(p[0], p[1], q[0], q[1], RED.deep, 0.9);
    }
    /* scalloped hem: one pixel tooth per fold */
    for (let x = px0 + 16; x < px1 - 16; x += 6) {
      const p = m(x, py1 - 8); s.rect(p[0], p[1], 4, 2, RED.deep); s.rect(p[0], p[1] + 2, 3, 1, RED.o);
    }
    s.polyEdge(top, RED.o);
    [0.22, 0.52, 0.82].forEach(t => { const p = m(px0 + (px1 - px0) * t, py1 - 8); s.rect(p[0], p[1], 1, 4, WOOD.dark); s.px(p[0], p[1] + 4, WOOD.o); });
  });
}
awning('awning2', 748, 548, 988, 578, [762, 578]);
/* front balcony rail: the captain at the tavern's foot passes behind it */
band('rail', 700, 858, 1042, 892, [1020, 892], (s, m) => {
  const r0 = m(702, 862), r1 = m(1040, 862);
  s.rect(r0[0], r0[1], r1[0] - r0[0], 4, WOOD.dark);
  s.rect(r0[0], r0[1], r1[0] - r0[0], 1, WOOD.hi, 0.8);
  s.rect(r0[0], r0[1] + 3, r1[0] - r0[0], 1, WOOD.o);
  for (let x = 706; x < 1040; x += 13) {
    const p2 = m(x, 866);
    s.rect(p2[0], p2[1], 3, 22, WOOD.o);
    s.rect(p2[0], p2[1], 2, 21, WOOD.dark);
    s.px(p2[0], p2[1], WOOD.hi);
    s.px(p2[0] + 2, p2[1] + 22, '#bfe6ee', 0.55);
  }
  const g0 = m(704, 888), g1 = m(1040, 888);
  s.rect(g0[0], g0[1], g1[0] - g0[0], 3, WOOD.deep);
  s.rect(g0[0], g0[1] + 2, g1[0] - g0[0], 1, WOOD.o);
});

awning('awning1', 700, 686, 1034, 720, [720, 720]);
/* mast, pennants and the swinging tavern sign */
band('mastwork', 820, 292, 1004, 476, [900, 476], (s, m) => {
  const pole = m(902, 298);
  s.rect(pole[0], pole[1], 6, m(902, 476)[1] - pole[1], WOOD.o);
  s.rect(pole[0] + 1, pole[1], 4, m(902, 476)[1] - pole[1] - 1, WOOD.dark);
  s.rect(pole[0] + 1, pole[1], 1, m(902, 476)[1] - pole[1] - 1, WOOD.hi, 0.5);
  const pen = quadM(m, [[908, 306], [1000, 322], [966, 336], [998, 352], [908, 356]], s);
  s.poly(pen, RED.mid); s.poly(quadM(m, [[908, 306], [1000, 322], [966, 336], [908, 336]], s), RED.lit, 0.3);
  s.polyEdge(pen, RED.o);
  [[930, 318], [950, 324], [972, 330]].forEach(p => { const q = m(p[0], p[1]); s.px(q[0], q[1], '#f4d58d'); });
  const f2 = quadM(m, [[824, 340], [884, 352], [824, 366]], s);
  s.poly(f2, RED.dark); s.polyEdge(f2, RED.o);
  s.rect(m(856, 292)[0], m(856, 292)[1], 8, 3, WOOD.hi);   /* truck cap */
});
band('sign', 714, 590, 770, 640, [716, 640], (s, m) => {
  const arm0 = m(714, 598), arm1 = m(768, 594);
  s.line(arm0[0], arm0[1], arm1[0], arm1[1], '#2b2118');
  s.line(arm0[0], arm0[1] + 1, arm1[0], arm1[1] + 1, '#4a3a28');
  const b = quadM(m, [[720, 602], [770, 598], [770, 634], [720, 638]], s);
  s.poly(b, WOOD.mid); s.polyEdge(b, WOOD.o);
  s.rect(m(724, 606)[0], m(724, 606)[1], 42, 1, WOOD.hi);
  s.rect(m(726, 610)[0], m(726, 610)[1], 4, 22, RED.dark);
  s.rect(m(736, 610)[0], m(736, 610)[1], 8, 22, RED.mid);
  s.rect(m(750, 608)[0], m(750, 608)[1], 14, 24, WOOD.deep);
  s.line(m(720, 602)[0], m(720, 602)[1], m(728, 594)[0], m(728, 594)[1], '#2b2118');
});
/* sea arch: the near rock rim in front of the tunnel. It is copied straight out of the
   ground layer, so it is invisible until a captain walks behind it — then it occludes him. */
(() => {
  const D = TUNNEL[3], Cc = TUNNEL[2];
  const dx = Cc[0] - D[0], dy = Cc[1] - D[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;                 /* down-right: the near face */
  const TH = 46;
  const quad = [D, Cc, [Cc[0] + nx * TH, Cc[1] + ny * TH], [D[0] + nx * TH, D[1] + ny * TH]];
  const o = P(1384, 556);
  const w = Math.round((1668 - 1384) * K), h = Math.round((842 - 556) * K);
  const s2 = new Surf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = Math.round(o[0]) + x, gy = Math.round(o[1]) + y;
    if (gx < 0 || gy < 0 || gx >= IW || gy >= IH) continue;
    const i = (gy * IW + gx) * 4, j = (y * w + x) * 4;
    s2.d[j] = G.d[i]; s2.d[j + 1] = G.d[i + 1]; s2.d[j + 2] = G.d[i + 2]; s2.d[j + 3] = G.d[i + 3];
  }
  /* keep only the rim quad, so the cutout hugs the near edge of the opening */
  const keep = maskOf(w, h, [quad.map(p => [P(p[0], p[1])[0] - Math.round(o[0]), P(p[0], p[1])[1] - Math.round(o[1])])], null);
  for (let i = 0; i < keep.length; i++) if (!keep[i]) s2.d[i * 4 + 3] = 0;
  BANDSRC.arch = s2;
  FG_PLACE.arch = { src: 'arch', x: Math.round(o[0]), y: Math.round(o[1]), w, h, sort: Math.round(P(1462, 846)[1]) };
})();
/* atlas packing: one horizontal strip per band, so slicing is a plain drawImage */
const FG_ORDER = ['mastwork', 'sign', 'arch', 'roof', 'cabin', 'awning2', 'awning1', 'rail'];
let cursor = 2, fgW = 0;
FG_ORDER.forEach(name => {
  const pl = FG_PLACE[name], src = BANDSRC[pl.src];
  if (!src) throw new Error('missing band art ' + pl.src);
  bandsOut.push({ name, sx: 0, sy: 0, sw: src.w, sh: src.h, dx: pl.x, dy: pl.y, sortY: pl.sort });
  fgW = Math.max(fgW, src.w);
});
/* depth order is the runtime contract: the band list MUST ascend by sortY */
bandsOut.sort((a, b) => a.sortY - b.sortY);
bandsOut.forEach(b => { b.sy = cursor; cursor += b.sh + 2; });
const FG = new Surf(fgW, cursor + 2);
bandsOut.forEach(b => {
  const src = BANDSRC[FG_PLACE[b.name].src];
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const i = (y * src.w + x) * 4;
    if (src.d[i + 3]) { const j = ((b.sy + y) * FG.w + b.sx + x) * 4; FG.d[j] = src.d[i]; FG.d[j + 1] = src.d[i + 1]; FG.d[j + 2] = src.d[i + 2]; FG.d[j + 3] = src.d[i + 3]; }
  }
});

/* ─────────────────────────── stage overlays (4 crew-hideout stages) ─────────────────────────── */
const ST_W = Math.round((1014 - 700) * K) + 1, ST_H = Math.round((900 - 640) * K) + 1;
const ST_ANCHOR = P(700, 640);
function stageFrame(n) {
  const s = new Surf(ST_W, ST_H);
  const X = px => Math.round((px - 700) * K), Y = py => Math.round((py - 640) * K);
  /* patch sits over the lower wall: rebuild the boards so each stage reads cleanly */
  s.rect(X(722), Y(700), X(1012) - X(722), Y(890) - Y(700), WOOD.dark);
  for (let x = X(722); x < X(1012); x += 6) { s.rect(x, Y(700), 1, Y(890) - Y(700), WOOD.deep); s.rect(x + 1, Y(700), 1, Y(890) - Y(700), WOOD.lit, 0.14); }
  for (let y = Y(704); y < Y(890); y += 5) s.rect(X(722), y, X(1012) - X(722), 1, '#1c1109', 0.35);
  s.rect(X(722), Y(700), X(1012) - X(722), 2, WOOD.hi, 0.6);
  s.rect(X(722), Y(886), X(1012) - X(722), 4, WOOD.o, 0.6);
  const win = (x, y, w, h, lit) => {
    s.rect(X(x), Y(y), w, h, WOOD.o);
    s.rect(X(x) + 1, Y(y) + 1, w - 2, h - 2, lit ? '#ffd36b' : '#33251a');
    if (lit) { s.rect(X(x) + 1, Y(y) + 1, w - 2, 3, '#8ad6e8'); s.rect(X(x) + 1, Y(y) + 1, 2, h - 2, '#f08a5d'); }
  };
  if (n === 1) {
    /* weathered starter: grey driftwood, boarded windows, torn awning strip, barnacles */
    s.rect(X(722), Y(700), X(1012) - X(722), Y(890) - Y(700), '#5b5044', 0.45);
    for (let x = X(724); x < X(1010); x += 5) s.rect(x, Y(702), 1, Y(888) - Y(702), '#3a332b', 0.7);
    [[762, 764], [900, 764], [846, 792]].forEach(p => {
      s.rect(X(p[0]), Y(p[1]), 26, 20, '#2b2118');
      s.rect(X(p[0]) - 2, Y(p[1]) + 4, 30, 3, '#7c6a52'); s.rect(X(p[0]) - 2, Y(p[1]) + 12, 30, 3, '#7c6a52');
    });
    s.rect(X(880), Y(832), 22, 58, '#1a0f08');
    s.rect(X(700), Y(694), X(1034) - X(700), 4, '#6b5a46');
    for (let x = X(700); x < X(1034); x += 7) s.px(x, Y(694) + 1, '#8c7a62');
    for (let i = 0; i < 26; i++) s.px(X(730 + (i * 37) % 280), Y(870 + (i * 13) % 18), '#d8d1b5', 0.8);
  } else if (n === 2) {
    win(762, 758, 22, 22, false); win(900, 758, 22, 22, false); win(846, 790, 20, 18, false);
    s.rect(X(880), Y(832), 22, 58, '#1a0f08');
    s.poly([[X(700), Y(690)], [X(1034), Y(690)], [X(1020), Y(716)], [X(714), Y(716)]], RED.mid);
    for (let x = X(710); x < X(1024); x += 10) s.rect(x, Y(694), 1, Y(714) - Y(694), RED.deep);
    s.rect(X(714), Y(714), X(1020) - X(714), 2, RED.o);
    s.rect(X(884), Y(838), 6, 6, '#c9a66b');
  } else if (n === 3) {
    win(762, 758, 22, 22, true); win(900, 758, 22, 22, true); win(846, 790, 20, 18, true);
    s.rect(X(880), Y(832), 22, 58, '#2a1a10');
    s.rect(X(884), Y(838), 14, 3, '#f4d58d');
    /* crimson awnings, restored */
    s.poly([[X(700), Y(690)], [X(1034), Y(690)], [X(1020), Y(716)], [X(714), Y(716)]], RED.mid);
    s.poly([[X(700), Y(690)], [X(1034), Y(690)], [X(1030), Y(698)], [X(704), Y(698)]], RED.lit);
    for (let x = X(710); x < X(1024); x += 10) s.rect(x, Y(694), 1, Y(714) - Y(694), RED.deep);
    s.rect(X(714), Y(714), X(1020) - X(714), 2, RED.o);
    /* curiosities trophies on the wall: three shields */
    [[742, 812], [786, 806], [830, 812]].forEach((p, i) => {
      s.rect(X(p[0]), Y(p[1]), 14, 14, '#6b3f1d');
      s.rect(X(p[0]) + 1, Y(p[1]) + 1, 12, 12, i === 1 ? '#c9a66b' : '#b9824f');
      s.rect(X(p[0]) + 5, Y(p[1]) + 3, 4, 8, i === 1 ? RED.mid : '#f4d58d');
    });
    s.rect(X(924), Y(812), 16, 18, '#0f1a22');   /* lit stained glass over the balcony */
    s.rect(X(926), Y(814), 12, 14, '#ffd36b');
  } else {
    win(762, 758, 22, 22, true); win(900, 758, 22, 22, true); win(846, 790, 20, 18, true);
    s.poly([[X(700), Y(690)], [X(1034), Y(690)], [X(1020), Y(716)], [X(714), Y(716)]], RED.mid);
    s.poly([[X(700), Y(690)], [X(1034), Y(690)], [X(1030), Y(698)], [X(704), Y(698)]], RED.lit);
    for (let x = X(710); x < X(1024); x += 10) s.rect(x, Y(694), 1, Y(714) - Y(694), RED.deep);
    s.rect(X(714), Y(714), X(1020) - X(714), 2, RED.o);
    [[742, 812], [786, 806], [830, 812]].forEach((p, i) => {
      s.rect(X(p[0]), Y(p[1]), 14, 14, '#6b3f1d');
      s.rect(X(p[0]) + 1, Y(p[1]) + 1, 12, 12, i === 1 ? '#c9a66b' : '#b9824f');
      s.rect(X(p[0]) + 5, Y(p[1]) + 3, 4, 8, i === 1 ? RED.mid : '#f4d58d');
    });
    /* pet garden planters either side of the door, and the spectral-grotto hatch */
    [[716, 846], [922, 846]].forEach((p, i) => {
      s.rect(X(p[0]), Y(p[1]), 18, 10, '#4a2a14');
      s.rect(X(p[0]) + 1, Y(p[1]) + 1, 16, 7, '#2f6b2a');
      s.px(X(p[0]) + 4, Y(p[1]) - 2, '#7fae4b'); s.px(X(p[0]) + 8, Y(p[1]) - 3, '#a9cf6a'); s.px(X(p[0]) + 12, Y(p[1]) - 2, '#7fae4b');
      s.px(X(p[0]) + 6 + i * 3, Y(p[1]) - 4, '#f4d58d');
    });
    s.rect(X(944), Y(852), 30, 4, '#0f1a22');
    s.rect(X(946), Y(850), 26, 3, '#7fd4e8');
    for (let x = X(946); x < X(972); x += 4) s.px(x, Y(851), '#e8fbff');
    s.rect(X(884), Y(838), 14, 3, '#f4d58d');
    s.rect(X(880), Y(832), 22, 58, '#2a1a10');
  }
  /* the balcony deck above stays visible: the overlay only dresses the wall below it */
  for (let y = 0; y < Math.round((716 - 640) * K); y++) for (let x = 0; x < ST_W; x++) s.d[(y * ST_W + x) * 4 + 3] = 0;
  return s;
}
const STAGES = new Surf(ST_W, ST_H * 4 + 6);
for (let n = 1; n <= 4; n++) {
  const s = stageFrame(n), oy = (n - 1) * (ST_H + 2);
  for (let y = 0; y < ST_H; y++) for (let x = 0; x < ST_W; x++) {
    const i = (y * ST_W + x) * 4; if (!s.d[i + 3]) continue;
    const j = ((oy + y) * ST_W + x) * 4;
    STAGES.d[j] = s.d[i]; STAGES.d[j + 1] = s.d[i + 1]; STAGES.d[j + 2] = s.d[i + 2]; STAGES.d[j + 3] = s.d[i + 3];
  }
}

/* ─────────────────────────── collision + anim data ─────────────────────────── */
const image = {
  landPolys: Object.values(MASSES).map(poly => poly.map(p => { const q = rel(p[0], p[1]); return [Math.round(q[0] + OX), Math.round(q[1] + OY)]; }))
    .concat([TR.rock.map(p => { const q = rel(p[0], p[1]); return [Math.round(q[0] + OX), Math.round(q[1] + OY)]; })]),
  tunnel: TUNNEL.map(p => { const q = rel(p[0], p[1]); return [Math.round(q[0] + OX), Math.round(q[1] + OY)]; }),
  walk: [], solid: []
};
WALKS.forEach(w => {
  if (w.deck) {
    const a = P(w.deck[0], w.deck[1]), b = P(w.deck[2], w.deck[3]);
    image.walk.push({ kind: 'rect', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) });
  } else {
    for (let i = 1; i < w.pts.length; i++) {
      const a = P(w.pts[i - 1][0], w.pts[i - 1][1]), b = P(w.pts[i][0], w.pts[i][1]);
      image.walk.push({ kind: 'path', x: Math.round(a[0]), y: Math.round(a[1]), x2: Math.round(b[0]), y2: Math.round(b[1]), w: Math.round(w.w * K) });
    }
  }
});
/* tavern footprint: walls block, the door mouth stays open */
image.solid.push({ x: P(726, 760)[0], y: P(726, 760)[1], w: P(1008, 760)[0] - P(726, 760)[0], h: P(1008, 880)[1] - P(726, 760)[1] });
image.door = { x: P(TAV.door[0], TAV.door[1])[0], y: P(TAV.door[0], TAV.door[1])[1], w: P(TAV.door[2], TAV.door[3])[0] - P(TAV.door[0], TAV.door[1])[0], h: P(TAV.door[2], TAV.door[3])[1] - P(TAV.door[0], TAV.door[1])[1] };

/* surf glints follow every land silhouette */
const surf = [];
Object.values(MASSES).forEach((poly, mi) => {
  for (let i = 0; i < poly.length; i++) {
    const a = P(poly[i][0], poly[i][1]), b = P(poly[(i + 1) % poly.length][0], poly[(i + 1) % poly.length][1]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 11));
    const nx = (b[1] - a[1]) / (len || 1), ny = -(b[0] - a[0]) / (len || 1);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      surf.push([Math.round(x + nx * 2), Math.round(y + ny * 2), (mi + k) % 3]);
    }
  }
});
const anim = {
  lanterns: [
    [P(690, 1176)[0], P(690, 1176)[1] - 10, 2], [P(1000, 1100)[0], P(1000, 1100)[1] - 10, 2],
    [P(1062, 1004)[0], P(1062, 1004)[1] - 10, 2], [P(878, 886)[0], P(878, 886)[1] - 6, 2]
  ],
  smoke: [
    [P(816, 400)[0], P(816, 400)[1], 30],
    [P(525, 1478)[0], P(525, 1478)[1] - 4, 17]
  ],
  banners: [
    [P(904, 322)[0], P(904, 322)[1], 22], [P(804, 356)[0], P(804, 356)[1], 14],
    [P(700, 600)[0], P(700, 600)[1], 12]
  ],
  boats: [
    { x: P(330, 762)[0], y: P(330, 762)[1], w: 34 }, { x: P(1840, 1420)[0], y: P(1840, 1420)[1], w: 30 }
  ],
  crabs: [
    { x: P(700, 1560)[0], y: P(700, 1560)[1], r: 22 }, { x: P(760, 1512)[0], y: P(760, 1512)[1], r: 16 },
    { x: P(1876, 1290)[0], y: P(1876, 1290)[1], r: 18 }
  ],
  gulls: [
    { x: P(1780, 420)[0], y: P(1780, 420)[1], r: 46 }, { x: P(1620, 500)[0], y: P(1620, 500)[1], r: 34 }
  ]
};
const triggers = [
  { type: 'rest', name: 'THE GLORIOUS SEA DOG TAVERN (K-11)', x: P(881, 900)[0], y: P(881, 900)[1], r: 40 },
  { type: 'talk', npc: 'seadog', name: 'TAVERN KEEPER', x: P(881, 900)[0], y: P(881, 900)[1] + 6, r: 62 },
  { type: 'shop', npc: 'shipwright', name: 'SHIPWRIGHT', x: P(445, 1268)[0], y: P(445, 1268)[1], r: 56 },
  { type: 'shop', npc: 'museum', name: 'CURIOSITIES MUSEUM', x: P(515, 1074)[0], y: P(515, 1074)[1], r: 52 },
  { type: 'hatch', npc: 'grotto', name: 'SPECTRAL GROTTO', x: P(1062, 1112)[0], y: P(1062, 1112)[1], r: 54 }
];
const outDir = path.join(__dirname, '..', 'maps', 'k11-sea-dog-tavern');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'ground.png'), encodePNG(IW, IH, G.d));
fs.writeFileSync(path.join(outDir, 'foreground.png'), encodePNG(FG.w, FG.h, FG.d));
fs.writeFileSync(path.join(outDir, 'stages.png'), encodePNG(STAGES.w, STAGES.h, STAGES.d));
const col = {
  slug: 'k11-sea-dog-tavern', island: 'seadog', name: 'THE GLORIOUS SEA DOG TAVERN (K-11)',
  transform: { C, K, anchor: [OX, OY] },
  image: { w: IW, h: IH, ground: 'ground.png', foreground: 'foreground.png', fgW: FG.w, fgH: FG.h },
  stages: { w: ST_W, h: ST_H, x: Math.round(ST_ANCHOR[0]), y: Math.round(ST_ANCHOR[1]), frames: 4 },
  landPolys: image.landPolys, tunnel: image.tunnel, walk: image.walk, solid: image.solid, door: image.door,
  foregroundBands: bandsOut, surf, animations: anim, triggers
};
fs.writeFileSync(path.join(outDir, 'collision.json'), JSON.stringify(col));

/* debug composite: ground + stage 4 + every band at its real place (never shipped) */
(() => {
  const D = new Surf(IW, IH);
  for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
    const i = (y * IW + x) * 4;
    D.d[i] = 0x14; D.d[i + 1] = 0x56; D.d[i + 2] = 0x6b; D.d[i + 3] = 255;
    if (G.d[i + 3]) { D.d[i] = G.d[i]; D.d[i + 1] = G.d[i + 1]; D.d[i + 2] = G.d[i + 2]; D.d[i + 3] = 255; }
  }
  const blit = (src, ox, oy) => {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4; if (!src.d[i + 3]) continue;
      const dx = ox + x, dy = oy + y; if (dx < 0 || dy < 0 || dx >= IW || dy >= IH) continue;
      D.blend(dx, dy, [src.d[i], src.d[i + 1], src.d[i + 2]], 1);
    }
  };
  for (let y = 0; y < ST_H; y++) for (let x = 0; x < ST_W; x++) {
    const i = (y * ST_W + x) * 4; if (!STAGES.d[i + 3]) continue;
    const j = ((y + ST_H * 3 + 6) * ST_W + x) * 4;
    const dx = Math.round(ST_ANCHOR[0]) + x, dy = Math.round(ST_ANCHOR[1]) + y;
    if (dx < 0 || dy < 0 || dx >= IW || dy >= IH || !STAGES.d[j + 3]) continue;
    D.blend(dx, dy, [STAGES.d[j], STAGES.d[j + 1], STAGES.d[j + 2]], 1);
  }
  bandsOut.slice().sort((a, b) => a.sortY - b.sortY).forEach(b => {
    const s = new Surf(b.sw, b.sh);
    for (let y = 0; y < b.sh; y++) for (let x = 0; x < b.sw; x++) {
      const i = ((b.sy + y) * FG.w + b.sx + x) * 4;
      s.d[(y * b.sw + x) * 4] = FG.d[i]; s.d[(y * b.sw + x) * 4 + 1] = FG.d[i + 1]; s.d[(y * b.sw + x) * 4 + 2] = FG.d[i + 2]; s.d[(y * b.sw + x) * 4 + 3] = FG.d[i + 3];
    }
    blit(s, b.dx, b.dy);
  });
  fs.writeFileSync(path.join(__dirname, 'preview-k11.png'), encodePNG(IW, IH, D.d));
})();
console.log('ground', IW + 'x' + IH, 'fg', FG.w + 'x' + FG.h, 'stages', ST_W + 'x' + ST_H,
  'walks', image.walk.length, 'bands', bandsOut.length, 'surf', surf.length);
console.log('anchor', OX, OY, 'landPolys', image.landPolys.length);
