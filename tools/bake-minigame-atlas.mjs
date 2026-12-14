/* Keg Lords — bake the shared minigame sprite atlas.
 *
 *   node tools/bake-minigame-atlas.mjs
 *
 * Writes assets/minigames.png: 256x256 RGBA, 8x8 grid of 32x32 cells.
 * Every sprite is drawn pixel by pixel in a 4-tone hue-shifted ramp with a
 * 1px #14100d outline. No SVG, no fonts, no gradients, no anti-aliasing:
 * each output pixel is either fully transparent or fully opaque.
 *
 * Cell map (index = row * 8 + col):
 *   0 shovel            8-15 strata bands      24-31 lock parts
 *   1 shovel_strike     16-23 chests           32-39 runes and vault
 *   2-5 piles           40-47 combat + elements
 *   6 rope_coil         48-55 shanty props
 *   7 lantern
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const W = 256, H = 256, CELL = 32, COLS = 8;
const OUTLINE = '#14100d';
const ATLAS = Buffer.alloc(W * H * 4, 0);

/* ---------------------------------------------------------------- colour */
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex(r, g, b) {
  const q = v => { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); };
  return '#' + q(r) + q(g) + q(b);
}
function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
/* shadow -> base -> midtone -> specular, hue shifted toward blue in the dark */
function ramp(base) {
  return { d: mix(base, '#0a1024', 0.48), b: base, m: mix(base, '#fff6d8', 0.22), h: mix(base, '#ffffff', 0.52) };
}
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

/* ---------------------------------------------------------------- cell */
class Cell {
  constructor(allowEdge) {
    this.a = new Uint8Array(CELL * CELL * 4);
    this.allowEdge = !!allowEdge;
    this.painted = 0;
  }
  set(x, y, col) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= CELL || y >= CELL) return;
    const i = (y * CELL + x) * 4, c = rgb(col);
    this.a[i] = c[0]; this.a[i + 1] = c[1]; this.a[i + 2] = c[2]; this.a[i + 3] = 255;
    this.painted++;
  }
  erase(x, y, w = 1, h = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = (x + i) | 0, py = (y + j) | 0;
      if (px < 0 || py < 0 || px >= CELL || py >= CELL) continue;
      const k = (py * CELL + px) * 4;
      this.a[k + 3] = 0;
    }
  }
  alpha(x, y) {
    if (x < 0 || y < 0 || x >= CELL || y >= CELL) return 0;
    return this.a[(y * CELL + x) * 4 + 3];
  }
  rect(x, y, w, h, col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, col);
  }
  hline(x, y, w, col) { this.rect(x, y, w, 1, col); }
  vline(x, y, h, col) { this.rect(x, y, 1, h, col); }
  px(x, y, col) { this.set(x, y, col); }
  line(x0, y0, x1, y1, col, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, guard = 0;
    for (;;) {
      this.rect(x0 - ((th - 1) >> 1), y0 - ((th - 1) >> 1), th, th, col);
      if ((x0 === x1 && y0 === y1) || guard++ > 200) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  disc(cx, cy, r, col) {
    for (let y = -r; y <= r; y++) {
      const t = r * r - y * y;
      if (t < 0) continue;
      const w = Math.floor(Math.sqrt(t));
      this.rect(cx - w, cy + y, w * 2 + 1, 1, col);
    }
  }
  ring(cx, cy, ro, ri, col) {
    for (let y = -ro; y <= ro; y++) {
      const t = ro * ro - y * y;
      if (t < 0) continue;
      const w = Math.sqrt(t);
      const ti = ri * ri - y * y;
      const wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        this.rect(cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1, col);
        this.rect(cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1, col);
      } else {
        this.rect(cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1, col);
      }
    }
  }
  checker(x, y, w, h, col, ph = 0) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (((i + j + ph) & 1) === 0) this.set(x + i, y + j, col);
    }
  }
  dith(x, y, w, h, col, level) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (BAYER[(y + j) & 3][(x + i) & 3] < level) this.set(x + i, y + j, col);
    }
  }
  /* mirrored dither: column 0 and column 31 use the same Bayer cell, so a
     32 px band repeats with identical edge columns and no seam */
  dithTile(x, y, w, h, col, level) {
    const m = v => (v < w - 1 - v ? v : w - 1 - v);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (BAYER[(y + j) & 3][(x + m(i)) & 3] < level) this.set(x + i, y + j, col);
    }
  }
  poly(pts, col) {
    const ys = pts.map(p => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys)));
    const y1 = Math.min(CELL - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.ceil(xs[k]), xb = Math.floor(xs[k + 1]);
        for (let x = xa; x <= xb; x++) this.set(x, y, col);
      }
    }
  }
  /* 1px dark rim around the alpha silhouette; snapshot first so it never cascades */
  outline() {
    const src = this.a.slice();
    for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) {
      if (src[(y * CELL + x) * 4 + 3]) continue;
      const n = (x > 0 && src[(y * CELL + x - 1) * 4 + 3]) ||
        (x < CELL - 1 && src[(y * CELL + x + 1) * 4 + 3]) ||
        (y > 0 && src[((y - 1) * CELL + x) * 4 + 3]) ||
        (y < CELL - 1 && src[((y + 1) * CELL + x) * 4 + 3]);
      if (n) this.set(x, y, OUTLINE);
    }
  }
  check(index) {
    if (!this.allowEdge) {
      for (let i = 0; i < CELL; i++) {
        const bad = this.alpha(i, 0) ? [i, 0]
          : this.alpha(i, CELL - 1) ? [i, CELL - 1]
            : this.alpha(0, i) ? [0, i]
              : this.alpha(CELL - 1, i) ? [CELL - 1, i] : null;
        if (bad) throw new Error('cell ' + index + ' touches a cell edge at ' + bad[0] + ',' + bad[1]);
      }
    }
    let solid = 0;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (this.alpha(x, y)) solid++;
    if (solid < 30) throw new Error('cell ' + index + ' is too empty (' + solid + ' px)');
    if (solid > 1024) throw new Error('cell ' + index + ' is too full (' + solid + ' px)');
  }
  blit(index) {
    const ox = (index % COLS) * CELL, oy = Math.floor(index / COLS) * CELL;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const s = (y * CELL + x) * 4, d = ((oy + y) * W + ox + x) * 4;
      if (!this.a[s + 3]) continue;
      ATLAS[d] = this.a[s]; ATLAS[d + 1] = this.a[s + 1]; ATLAS[d + 2] = this.a[s + 2]; ATLAS[d + 3] = 255;
    }
  }
}

const used = [];
function sprite(index, draw, allowEdge) {
  const c = new Cell(allowEdge);
  draw(c);
  c.outline();
  c.check(index);
  c.blit(index);
  used.push(index);
}

/* ---------------------------------------------------------------- palettes */
const WOOD = ramp('#8a5a30'), OAK = ramp('#6b4226'), IRON = ramp('#4a4f58');
const BRASS = ramp('#c9a227'), STEEL = ramp('#b8c4cc'), ROPE = ramp('#b08d57');
const BONE = ramp('#e8e0cc'), GOLD = ramp('#e0a93a'), RED = ramp('#a4161a');
const TEAL = ramp('#2a9d8f'), PURPLE = ramp('#5a2a8c'), MAGMA = ramp('#e85d04');
const STONE = ramp('#7a7a82'), SAND = ramp('#e0c07a'), SOIL = ramp('#6b4a2e');
const ASH = ramp('#5a5a60'), FROST = ramp('#cfe4ee'), PEAT = ramp('#3e2f22');
const ICE = ramp('#6fb6d6'), BASALT = ramp('#2a2630'), EMPTY = '#0b0d12';

/* ---------------------------------------------------------------- props */
function shovel(c, ox, oy, tilt, intoDirt) {
  /* T-grip at the top right, shaft down left, spade blade at the tip */
  const x0 = 22 + ox, y0 = 5 + oy, x1 = 10 + ox, y1 = 20 + oy;
  c.line(x0, y0, x1, y1, OAK.d, 3);
  c.line(x0, y0, x1, y1, OAK.b, 1);
  c.hline(x0 - 3, y0 - 1, 8, OAK.d);
  c.hline(x0 - 2, y0, 6, OAK.m);
  c.px(x0 + 4, y0, OAK.h);
  /* steel spade: a tapered scoop with a bright edge */
  c.poly([[x1 - 5, y1 - 1], [x1 + 5, y1], [x1 + 4, y1 + 6], [x1, y1 + 8], [x1 - 4, y1 + 6]], STEEL.d);
  c.poly([[x1 - 3, y1], [x1 + 4, y1 + 1], [x1 + 3, y1 + 5], [x1, y1 + 7], [x1 - 2, y1 + 5]], STEEL.b);
  c.line(x1 - 3, y1 + 1, x1 - 1, y1 + 5, STEEL.h);
  c.px(x1 + 2, y1 + 2, '#ffffff');
  c.px(x1 - 4, y1 + 1, OAK.d);
  if (intoDirt) {
    for (let i = 0; i < 7; i++) c.px(8 + i * 2, 25 + (i % 3), SOIL.m);
    c.px(24, 3, SOIL.m); c.px(26, 5, SOIL.b); c.px(21, 2, SOIL.d);
  }
}

function mound(c, r, spec, ember) {
  for (let x = 3; x < 29; x++) {
    const t = (x - 16) / 13;
    const h = Math.max(1, Math.round(9 * Math.sqrt(Math.max(0, 1 - t * t))));
    const top = 27 - h;
    c.rect(x, top, 1, 28 - top, r.b);
    c.rect(x, top, 1, 2, r.m);
    c.rect(x, 26, 1, 2, r.d);
    if ((x & 1) === 0) c.rect(x, top + 2, 1, 2, r.m);
  }
  c.dith(6, 22, 20, 5, r.d, 5);
  c.hline(4, 28, 24, r.d);
  spec.forEach(p => c.rect(p[0], p[1], 1, 1, spec[0][2] || r.h));
  if (ember) { c.px(12, 20, MAGMA.b); c.px(20, 22, GOLD.b); }
}

function ropeCoil(c) {
  for (let k = 0; k < 3; k++) {
    const cy = 12 + k * 6, rx = 10 - k, ry = 4;
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < 72; a++) {
        const t = a / 72 * Math.PI * 2;
        const x = Math.round(16 + Math.cos(t) * rx), y = Math.round(cy + Math.sin(t) * ry + pass);
        c.set(x, y, t > Math.PI ? ROPE.d : t > 1.6 ? ROPE.b : ROPE.m);
      }
    }
    c.hline(16 - rx + 1, cy - 1, 3, ROPE.h);
    c.px(16, cy + 3, ROPE.d);
  }
  c.line(8, 21, 5, 28, ROPE.d, 2);
  c.px(5, 28, ROPE.b);
  c.hline(14, 9, 5, ROPE.h);
}

function lantern(c) {
  c.ring(16, 7, 5, 4, BRASS.d);
  c.hline(13, 2, 6, BRASS.d);
  c.rect(10, 8, 12, 3, BRASS.d); c.hline(11, 9, 10, BRASS.b);
  c.rect(9, 11, 14, 13, BRASS.d);
  c.rect(10, 12, 12, 11, '#2b2118');
  c.rect(11, 13, 10, 9, '#ffd166');
  c.rect(12, 14, 8, 6, '#fff3b0');
  c.dith(11, 20, 10, 2, '#e07418', 4);
  c.rect(12, 15, 2, 5, '#ffffff');
  c.rect(9, 24, 14, 3, BRASS.d); c.hline(10, 25, 12, BRASS.b);
  c.px(10, 12, BRASS.h); c.px(21, 12, BRASS.h);
  c.rect(15, 11, 2, 1, BRASS.b);
}

/* ---------------------------------------------------------------- strata */
function strata(c, base, dark, light, accent, kind) {
  const r = ramp(base);
  c.rect(0, 0, 32, 32, r.b);
  c.hline(0, 0, 32, r.d); c.hline(0, 31, 32, r.d);
  c.dithTile(0, 2, 32, 28, r.m, 4);
  c.dithTile(0, 6, 32, 24, r.d, 3);
  if (kind === 'pebbles') {
    [[4, 8], [11, 15], [19, 7], [26, 19], [7, 24], [22, 27]].forEach(p => {
      c.rect(p[0], p[1], 2, 2, accent); c.px(p[0], p[1], light);
    });
  } else if (kind === 'roots') {
    c.line(3, 12, 9, 17, dark); c.line(9, 17, 7, 22, dark);
    c.line(18, 5, 22, 11, dark); c.line(22, 11, 27, 12, dark);
    c.rect(27, 18, 3, 2, accent);
  } else if (kind === 'ember') {
    c.px(6, 9, accent); c.px(7, 9, '#ffd166'); c.px(21, 20, accent); c.px(22, 21, accent);
    c.dith(4, 12, 24, 8, dark, 5);
  } else if (kind === 'cracks') {
    c.line(5, 3, 9, 12, dark); c.line(9, 12, 6, 20, dark);
    c.line(20, 8, 25, 14, dark); c.line(25, 14, 22, 24, dark);
    c.line(14, 22, 18, 28, dark);
    c.px(9, 13, light); c.px(25, 15, light);
  } else if (kind === 'blocks') {
    c.hline(0, 10, 32, dark); c.hline(0, 21, 32, dark);
    c.vline(11, 0, 10, dark); c.vline(24, 11, 10, dark); c.vline(8, 22, 9, dark);
    c.hline(0, 11, 32, light); c.hline(0, 22, 32, light);
  } else if (kind === 'fibre') {
    for (let i = 0; i < 9; i++) c.line(2 + i * 3, 4 + (i % 3) * 3, 6 + i * 3, 22 + (i % 4) * 2, dark);
    c.dithTile(0, 18, 32, 10, accent, 4);
  } else if (kind === 'glacier') {
    c.line(4, 2, 12, 14, dark, 2); c.line(12, 14, 8, 30, dark);
    c.line(26, 4, 19, 16, dark); c.line(19, 16, 24, 28, dark);
    c.hline(0, 20, 32, light); c.px(13, 15, '#ffffff');
  }
}

/* ---------------------------------------------------------------- chests */
function chest(c, o) {
  const body = ramp(o.wood), band = ramp(o.band), trim = ramp(o.trim || o.band);
  const x0 = 5, x1 = 27, top = 15, floor = 28;
  if (o.open) {
    /* raised lid leaning back to the left */
    c.poly([[6, 13], [21, 3], [27, 6], [15, 15]], body.d);
    c.poly([[7, 12], [21, 4], [26, 6], [15, 13]], body.b);
    c.line(9, 10, 23, 4, body.m, 1);
    c.line(8, 8, 13, 5, band.b, 2);
    c.line(24, 6, 27, 7, band.d, 1);
    /* open interior: a dark mouth with a rim */
    c.rect(x0, top, x1 - x0, 5, EMPTY);
    c.hline(x0, top, x1 - x0, body.d);
    c.hline(x0, top + 1, x1 - x0, mix(o.wood, '#000000', 0.55));
  }
  /* body box, planks and two iron bands */
  c.rect(x0, top, x1 - x0, floor - top, body.d);
  c.rect(x0 + 1, top + 1, x1 - x0 - 2, floor - top - 2, body.b);
  c.hline(x0 + 1, floor - 1, x1 - x0 - 2, body.d);
  for (let y = top + 5; y < floor - 2; y += 5) c.hline(x0 + 2, y, x1 - x0 - 4, body.d);
  c.dith(x0 + 2, top + 2, 6, floor - top - 4, body.m, 4);
  [x0 + 2, x1 - 7].forEach(bx => {
    c.rect(bx, top, 5, floor - top, band.d);
    c.rect(bx + 1, top, 3, floor - top, band.b);
    c.vline(bx + 1, top + 1, floor - top - 2, band.m);
    c.px(bx + 2, top + 2, band.h); c.px(bx + 2, floor - 3, band.h);
  });
  if (!o.open) {
    /* arched lid sitting on the body */
    const rows = [[top - 1, 0], [top - 2, 0], [top - 3, 1], [top - 4, 2], [top - 5, 3], [top - 6, 4], [top - 7, 5]];
    rows.forEach(function (row) {
      const y = row[0], inset = row[1];
      c.rect(x0 + inset, y, x1 - x0 - inset * 2, 1, y === top - 7 ? body.d : body.b);
    });
    c.rect(x0, top - 2, x1 - x0, 2, body.m);
    c.hline(x0, top - 1, x1 - x0, body.d);
    c.dith(x0 + 4, top - 6, 8, 4, body.m, 4);
    [x0 + 2, x1 - 7].forEach(bx => {
      c.rect(bx, top - 6, 5, 6, band.d);
      c.rect(bx + 1, top - 5, 3, 4, band.b);
    });
  }
  /* lock plate, trim stripe and variant marks */
  c.rect(13, top + 3, 7, 8, trim.d);
  c.rect(14, top + 4, 5, 6, trim.b);
  c.rect(15, top + 6, 3, 3, '#14100d');
  c.px(16, top + 7, '#fff6d8');
  if (o.trim) c.hline(x0 + 1, floor - 3, x1 - x0 - 2, trim.d);
  if (o.skull) {
    c.rect(14, top - 5, 5, 4, BONE.b);
    c.px(15, top - 4, '#14100d'); c.px(17, top - 4, '#14100d');
    c.px(16, top - 3, '#14100d');
    c.px(21, top - 2, TEAL.b); c.px(22, top - 1, TEAL.b);
  }
  if (o.glow) { c.dith(x0 - 1, top - 2, x1 - x0 + 2, 5, o.glow, 3); c.px(16, top + 2, '#fff6d8'); }
  if (o.open) {
    if (o.contents === 'coins') {
      for (let i = 0; i < 7; i++) { c.rect(9 + (i % 4) * 4, top + 1 + Math.floor(i / 4) * 2, 3, 2, GOLD.b); c.px(10 + (i % 4) * 4, top + 1 + Math.floor(i / 4) * 2, GOLD.h); }
    } else if (o.contents === 'smoke') {
      c.line(16, top + 1, 14, top - 4, TEAL.m); c.line(14, top - 4, 17, top - 7, TEAL.b);
      c.px(18, top - 5, TEAL.h); c.px(12, top - 2, TEAL.d);
    } else if (o.contents === 'glow') {
      c.dith(10, top - 2, 12, 4, GOLD.h, 6);
      c.rect(14, top, 4, 2, '#fff6d8');
    } else {
      c.px(13, top + 2, '#ffffff'); c.px(20, top + 3, STEEL.b);
    }
  }
}

/* ---------------------------------------------------------------- lock */
function pin(c, y, cap, colBody) {
  c.rect(14, y, 4, cap, BRASS.d);
  c.rect(15, y, 2, cap, BRASS.b);
  c.vline(20, y + cap, 10, colBody.d);
  c.vline(21, y + cap, 9, colBody.b);
  c.rect(19, y + cap + 9, 3, 2, colBody.d);
}

function keyholePlate(c) {
  c.rect(8, 8, 16, 20, BRASS.d);
  c.rect(9, 9, 14, 18, BRASS.b);
  c.hline(9, 9, 14, BRASS.m);
  c.disc(16, 15, 4, '#14100d');
  c.disc(16, 15, 3, '#2b2118');
  c.poly([[14, 16], [18, 16], [20, 24], [12, 24]], '#14100d');
  c.poly([[15, 17], [17, 17], [18, 23], [14, 23]], '#2b2118');
  c.px(10, 10, '#fff6d8'); c.px(21, 10, BRASS.h);
  c.px(10, 26, BRASS.h);
}

/* ---------------------------------------------------------------- runes */
function runeTile(c, accent, glyph) {
  const S = ramp('#6f6f7a');
  c.rect(3, 3, 26, 26, S.d);
  c.rect(4, 4, 24, 24, S.b);
  c.hline(4, 4, 24, S.m);
  c.vline(4, 4, 24, S.m);
  c.rect(6, 6, 20, 20, S.d);
  c.rect(7, 7, 18, 18, S.b);
  c.dith(7, 7, 18, 18, S.m, 3);
  /* chipped corners */
  c.erase(3, 3, 2, 2); c.erase(27, 3, 2, 2); c.erase(3, 27, 2, 2); c.erase(27, 27, 2, 2);
  const A = ramp(accent);
  if (glyph === 'sun') {
    c.disc(16, 16, 4, A.b); c.disc(16, 16, 2, A.h);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      c.line(16 + Math.cos(a) * 5, 16 + Math.sin(a) * 5, 16 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, A.b, 1);
    }
  } else if (glyph === 'moon') {
    c.disc(15, 16, 6, A.b);
    c.disc(19, 14, 5, S.b);
    c.dith(10, 13, 6, 7, A.h, 4);
    c.px(20, 12, A.h);
  } else if (glyph === 'star') {
    c.line(16, 9, 16, 23, A.b, 2); c.line(9, 16, 23, 16, A.b, 2);
    c.line(11, 11, 21, 21, A.d, 1); c.line(21, 11, 11, 21, A.d, 1);
    c.disc(16, 16, 2, A.h);
  } else {
    for (let k = 0; k < 3; k++) {
      const y = 12 + k * 4;
      for (let x = 0; x < 12; x++) {
        c.px(10 + x, y + Math.round(Math.sin((x / 12) * Math.PI * 2) * 1.2), A.b);
      }
    }
    c.px(21, 12, A.h);
  }
  c.hline(3, 29, 26, S.d);
}

function arcSegment(c, notch) {
  const cx = 16, cy = 16, ro = 13, ri = 9;
  for (let a = 200; a <= 340; a += 1) {
    const t = a * Math.PI / 180;
    for (let r = ri; r <= ro; r++) {
      const x = Math.round(cx + Math.cos(t) * r), y = Math.round(cy + Math.sin(t) * r);
      const col = r < ri + 2 ? STONE.d : r > ro - 2 ? STONE.m : STONE.b;
      c.set(x, y, col);
    }
  }
  c.px(7, 14, STONE.h); c.px(24, 14, STONE.h);
  c.px(16, 3, STONE.h); c.px(15, 29, STONE.d);
  if (notch) {
    c.rect(13, 4, 7, 6, BRASS.d);
    c.rect(14, 5, 5, 4, BRASS.b);
    c.hline(14, 5, 5, GOLD.h);
    c.rect(15, 6, 3, 2, '#7a5a1e');
    c.px(16, 6, '#fff6d8');
  }
}

/* ---------------------------------------------------------------- combat */
function slashArc(c, hit) {
  for (let a = -70; a <= 70; a += 1) {
    const t = a * Math.PI / 180;
    const thick = 1 + Math.round((1 - Math.abs(a) / 70) * 3);
    for (let k = 0; k < thick; k++) {
      const r = 8 + k;
      const x = Math.round(16 + Math.sin(t) * r), y = Math.round(21 - Math.cos(t) * r);
      c.set(x, y, k === thick - 1 ? STEEL.h : k === 0 ? STEEL.d : STEEL.b);
    }
  }
  c.px(10, 27, '#ffffff');
  if (hit) {
    const hx = 24, hy = 10;
    c.disc(hx, hy, 3, GOLD.b);
    c.disc(hx, hy, 2, '#fff3b0');
    c.px(hx, hy, '#ffffff');
    c.line(hx - 5, hy - 4, hx - 3, hy - 2, GOLD.m);
    c.line(hx + 3, hy - 4, hx + 4, hy - 2, GOLD.m);
    c.line(hx + 3, hy + 2, hx + 5, hy + 3, MAGMA.b);
    c.line(hx - 6, hy + 1, hx - 4, hy + 3, MAGMA.b);
  }
}

function spark(c) {
  c.disc(16, 16, 2, '#ffffff');
  [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(d => c.line(16 + d[0] * 3, 16 + d[1] * 3, 16 + d[0] * 9, 16 + d[1] * 9, GOLD.b, 1));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(d => c.line(16 + d[0] * 2, 16 + d[1] * 2, 16 + d[0] * 5, 16 + d[1] * 5, '#fff3b0', 1));
  c.px(12, 12, '#ffffff'); c.px(20, 20, '#fff3b0');
}

function glint(c) {
  c.rect(15, 7, 2, 18, '#ffffff');
  c.rect(7, 15, 18, 2, '#ffffff');
  c.rect(14, 14, 4, 4, '#fff3b0');
  c.px(16, 16, '#ffffff');
  c.px(10, 10, GOLD.b); c.px(22, 10, GOLD.b); c.px(10, 22, GOLD.b); c.px(22, 22, GOLD.b);
  c.rect(15, 4, 2, 2, GOLD.h); c.rect(15, 26, 2, 2, GOLD.h);
}

/* ---------------------------------------------------------------- shanty */
function note(c, col) {
  const r = ramp(col);
  c.disc(12, 23, 3, r.d);
  c.disc(12, 22, 2, r.b);
  c.px(11, 21, r.h);
  c.rect(14, 9, 2, 14, r.d);
  c.rect(15, 9, 1, 13, r.b);
  c.line(16, 9, 21, 11, r.d); c.line(17, 10, 21, 12, r.b);
  c.line(21, 11, 21, 15, r.d);
  c.px(20, 12, r.h);
}

function concertina(c) {
  c.rect(6, 10, 4, 14, WOOD.d);
  c.rect(7, 11, 3, 12, WOOD.b);
  c.rect(22, 10, 4, 14, WOOD.d);
  c.rect(22, 11, 3, 12, WOOD.b);
  for (let i = 0; i < 4; i++) {
    const x = 10 + i * 3;
    c.line(x, 11, x + 2, 23, i & 1 ? '#e3d5b8' : '#c9b99a', 2);
    c.line(x + 1, 12, x + 3, 22, '#8a7a5c', 1);
  }
  c.hline(10, 10, 12, '#14100d');
  c.hline(10, 23, 12, '#14100d');
  [[8, 13], [8, 19], [23, 13], [23, 19]].forEach(p => { c.rect(p[0], p[1], 2, 2, BRASS.b); c.px(p[0], p[1], BRASS.h); });
  c.px(12, 8, '#fff6d8'); c.px(20, 8, '#fff6d8');
  c.line(12, 8, 10, 5, '#fff3b0'); c.line(20, 8, 23, 6, '#fff3b0');
}

function hourglass(c) {
  c.rect(8, 4, 16, 3, WOOD.d); c.hline(9, 5, 14, WOOD.b);
  c.rect(8, 25, 16, 3, WOOD.d); c.hline(9, 26, 14, WOOD.b);
  c.px(9, 7, BRASS.b); c.px(22, 7, BRASS.b); c.px(9, 24, BRASS.b); c.px(22, 24, BRASS.b);
  /* glass bulb: narrow waist at y 16 */
  for (let y = 7; y <= 24; y++) {
    const t = Math.abs(y - 15.5) / 8.5;
    const half = Math.max(2, Math.round(2 + t * 5));
    c.hline(16 - half, y, half * 2, '#2a3a44');
    c.hline(16 - half + 1, y, half * 2 - 2, '#8fb2c8');
  }
  /* sand: full upper bulb, small pile below with a falling grain */
  for (let y = 8; y <= 15; y++) {
    const t = (15 - y) / 7, half = Math.max(1, Math.round(2 + t * 4));
    c.hline(16 - half, y, half * 2, y > 13 ? SAND.d : SAND.b);
  }
  c.hline(13, 22, 6, SAND.b); c.hline(12, 23, 8, SAND.d);
  c.px(16, 16, SAND.h); c.px(16, 18, SAND.h);
  c.px(12, 9, '#dff6ff'); c.px(21, 12, '#dff6ff');
}

/* ================================================================ bake */
let idx = 0;
sprite(idx++, c => shovel(c, 0, 0, 0, false));
sprite(idx++, c => { shovel(c, 1, -1, 0, false); c.poly([[2, 27], [12, 22], [23, 25], [28, 29], [2, 30]], SOIL.d); c.dith(4, 26, 23, 4, SOIL.b, 6); c.px(26, 5, SOIL.m); c.px(28, 8, SOIL.b); c.px(24, 3, SOIL.d); });
sprite(idx++, c => mound(c, SOIL, [[9, 22, SOIL.h], [18, 24, SOIL.m], [14, 21, SOIL.h]]));
sprite(idx++, c => mound(c, SAND, [[8, 23, SAND.h], [19, 22, SAND.h], [15, 25, SAND.m]]));
sprite(idx++, c => mound(c, ASH, [[10, 23, ASH.h], [21, 24, ASH.m]], true));
sprite(idx++, c => mound(c, FROST, [[9, 22, '#ffffff'], [18, 24, ICE.m], [14, 21, FROST.h]]));
sprite(idx++, ropeCoil);
sprite(idx++, lantern);

/* strata: full-bleed tiles, no edge check, matching bands so they repeat */
sprite(idx++, c => strata(c, '#e0c07a', '#a88a4e', '#f4e0b0', '#8a7040', 'pebbles'), true);
sprite(idx++, c => strata(c, '#6b4a2e', '#3f2a18', '#8a6440', '#9a8a70', 'roots'), true);
sprite(idx++, c => strata(c, '#5a5a60', '#33333a', '#8a8a92', '#e07418', 'ember'), true);
sprite(idx++, c => strata(c, '#cfe4ee', '#8fb2c8', '#f4fbff', '#6f96b0', 'cracks'), true);
sprite(idx++, c => strata(c, '#7a7a82', '#4a4a52', '#a8a8b0', '#3a3a42', 'blocks'), true);
sprite(idx++, c => strata(c, '#2a2630', '#16141c', '#4a4452', '#e85d04', 'ember'), true);
sprite(idx++, c => strata(c, '#3e2f22', '#241a12', '#5f4a32', '#7a6448', 'fibre'), true);
sprite(idx++, c => strata(c, '#6fb6d6', '#3d7f9e', '#b8e8f4', '#2a5f7a', 'glacier'), true);

/* chests */
sprite(idx++, c => chest(c, { wood: '#8a5a30', band: '#4a4f58' }));
sprite(idx++, c => chest(c, { wood: '#5a2a1c', band: '#c9a227', trim: '#a4161a' }));
sprite(idx++, c => chest(c, { wood: '#3a4a3a', band: '#2a9d8f', trim: '#7ad7a0', skull: true }));
sprite(idx++, c => chest(c, { wood: '#e0c07a', band: '#e0a93a', trim: '#fff3b0', glow: '#ffe08a' }));
sprite(idx++, c => chest(c, { wood: '#8a5a30', band: '#4a4f58', open: true }));
sprite(idx++, c => chest(c, { wood: '#5a2a1c', band: '#c9a227', trim: '#a4161a', open: true, contents: 'coins' }));
sprite(idx++, c => chest(c, { wood: '#3a4a3a', band: '#2a9d8f', trim: '#7ad7a0', skull: true, open: true, contents: 'smoke' }));
sprite(idx++, c => chest(c, { wood: '#e0c07a', band: '#e0a93a', trim: '#fff3b0', open: true, contents: 'glow' }));

/* lock parts */
sprite(idx++, c => pin(c, 6, 4, BRASS));
sprite(idx++, c => {
  c.rect(14, 15, 4, 12, BRASS.d); c.rect(15, 15, 2, 12, BRASS.b); c.px(15, 16, BRASS.h);
  for (let i = 0; i < 5; i++) {
    const y = 5 + i * 2;
    c.hline(12, y, 8, i & 1 ? STEEL.b : STEEL.m);
    c.vline(19, y, 2, STEEL.d);
    c.px(11, y + 1, STEEL.d);
  }
  c.hline(12, 3, 8, STEEL.d);
  c.px(12, 4, '#ffffff');
});
sprite(idx++, c => { c.line(8, 26, 17, 15, STEEL.d, 2); c.line(9, 26, 17, 16, STEEL.b, 1); c.line(17, 15, 19, 9, STEEL.d, 2); c.line(18, 15, 19, 10, STEEL.h, 1); c.rect(5, 24, 5, 5, WOOD.d); c.rect(6, 25, 3, 3, WOOD.b); c.px(7, 26, WOOD.h); c.px(19, 8, '#ffffff'); });
sprite(idx++, keyholePlate);
sprite(idx++, c => { c.disc(16, 16, 11, BRASS.d); c.disc(16, 16, 10, BRASS.b); c.dith(8, 8, 16, 16, BRASS.m, 3); for (let i = 0; i < 5; i++) { c.rect(9 + i * 3, 14, 2, 4, '#14100d'); c.px(9 + i * 3, 14, '#2b2118'); } c.ring(16, 16, 7, 6, BRASS.d); c.px(8, 8, BRASS.h); });
sprite(idx++, c => {
  c.rect(4, 9, 24, 14, BRASS.d);
  c.rect(5, 10, 22, 12, BRASS.b);
  c.hline(5, 10, 22, BRASS.m);
  for (let i = 0; i < 5; i++) {
    const x = 7 + i * 4;
    c.rect(x, 12, 3, 4, '#14100d');
    c.px(x + 1, 12, '#2b2118');
    c.rect(x, 19, 3, 2, BRASS.d);
  }
  c.hline(5, 16, 22, '#fff3b0');
  c.hline(5, 17, 22, GOLD.b);
  c.px(6, 11, BRASS.h); c.px(26, 21, BRASS.d);
});
sprite(idx++, c => {
  c.disc(17, 19, 9, BRASS.d); c.disc(17, 19, 8, BRASS.b);
  c.ring(17, 19, 6, 5, BRASS.d);
  c.rect(15, 17, 4, 7, '#14100d');
  c.line(8, 27, 14, 21, STEEL.b, 2);
  c.line(8, 27, 13, 22, STEEL.d, 1);
  c.line(19, 14, 23, 9, STEEL.b, 2);
  c.line(19, 15, 22, 10, STEEL.d, 1);
  c.px(14, 21, '#ffffff'); c.px(23, 9, '#ffffff');
  c.px(12, 15, BRASS.h);
});
sprite(idx++, c => { c.ring(16, 13, 7, 5, BRASS.d); c.ring(16, 13, 6, 5, BRASS.b); c.rect(8, 17, 16, 11, BRASS.d); c.rect(9, 18, 14, 9, BRASS.b); c.hline(9, 18, 14, BRASS.m); c.disc(16, 22, 2, '#14100d'); c.poly([[15, 22], [17, 22], [18, 26], [14, 26]], '#14100d'); c.px(10, 19, BRASS.h); });

/* runes and vault */
sprite(idx++, c => runeTile(c, '#e0a93a', 'sun'));
sprite(idx++, c => runeTile(c, '#8fb2c8', 'moon'));
sprite(idx++, c => runeTile(c, '#f4fbff', 'star'));
sprite(idx++, c => runeTile(c, '#2a9d8f', 'wave'));
sprite(idx++, c => {
  const stars = [[6, 8], [13, 15], [21, 10], [25, 21], [12, 24]];
  for (let i = 0; i < stars.length - 1; i++) c.line(stars[i][0], stars[i][1], stars[i + 1][0], stars[i + 1][1], '#8fb2c8', 1);
  stars.forEach((p, i) => { c.rect(p[0], p[1], 2, 2, i === 2 ? '#ffffff' : '#fff3b0'); });
  c.px(22, 10, GOLD.h); c.px(13, 24, GOLD.h);
});
sprite(idx++, c => arcSegment(c, false));
sprite(idx++, c => arcSegment(c, true));
sprite(idx++, c => {
  c.disc(16, 17, 13, STONE.d);
  c.disc(16, 17, 12, STONE.b);
  c.ring(16, 17, 10, 9, STONE.d);
  c.ring(16, 17, 7, 6, STONE.d);
  c.ring(16, 17, 4, 3, STONE.d);
  c.disc(16, 17, 2, GOLD.b);
  c.px(15, 16, GOLD.h);
  [[10, 10], [23, 10], [10, 24], [23, 24]].forEach(p => c.px(p[0], p[1], BRASS.b));
  c.px(8, 18, STONE.m); c.px(24, 18, STONE.h);
});

/* combat cues */
sprite(idx++, c => slashArc(c, false));
sprite(idx++, c => slashArc(c, true));
sprite(idx++, spark);
sprite(idx++, glint);
sprite(idx++, c => {
  c.poly([[16, 4], [21, 13], [20, 21], [16, 26], [12, 21], [11, 13]], MAGMA.d);
  c.poly([[16, 7], [19, 14], [18, 21], [16, 24], [14, 21], [13, 14]], MAGMA.b);
  c.poly([[16, 12], [18, 16], [17, 21], [16, 22], [15, 21], [14, 16]], '#ffd166');
  c.rect(15, 17, 3, 4, '#fff3b0');
  c.px(19, 8, MAGMA.m); c.px(23, 12, '#ffe08a'); c.px(9, 10, MAGMA.m);
});
sprite(idx++, c => {
  c.poly([[16, 3], [21, 12], [19, 22], [16, 28], [13, 22], [11, 12]], ICE.d);
  c.poly([[16, 5], [19, 13], [18, 21], [16, 26], [14, 21], [13, 13]], ICE.b);
  c.line(16, 6, 15, 24, '#ffffff', 1);
  c.line(14, 13, 18, 17, ICE.h, 1);
  c.px(20, 15, FROST.h); c.px(11, 18, FROST.h);
});
sprite(idx++, c => {
  c.poly([[16, 4], [22, 14], [20, 24], [16, 27], [12, 23], [10, 13]], PURPLE.d);
  c.poly([[16, 7], [20, 15], [18, 22], [16, 25], [14, 22], [12, 14]], PURPLE.b);
  c.rect(13, 14, 2, 2, '#d8fff0'); c.rect(18, 14, 2, 2, '#d8fff0');
  c.rect(13, 15, 1, 1, '#14100d'); c.rect(18, 15, 1, 1, '#14100d');
  c.px(16, 19, PURPLE.m); c.px(21, 10, PURPLE.h); c.px(9, 16, PURPLE.m);
});
sprite(idx++, c => {
  c.disc(16, 17, 11, GOLD.d);
  c.disc(16, 17, 10, GOLD.b);
  c.ring(16, 17, 8, 7, GOLD.d);
  c.rect(12, 14, 3, 3, '#14100d'); c.rect(18, 14, 3, 3, '#14100d');
  c.rect(14, 19, 5, 3, GOLD.d); c.px(15, 19, '#14100d'); c.px(17, 19, '#14100d');
  c.px(12, 13, GOLD.h); c.px(10, 12, '#fff6d8'); c.px(22, 23, GOLD.d);
});

/* shanty props */
sprite(idx++, c => note(c, '#7ec8ff'));
sprite(idx++, c => note(c, '#e0655c'));
sprite(idx++, c => note(c, '#7ad7a0'));
sprite(idx++, concertina);
sprite(idx++, hourglass);
sprite(idx++, c => {
  c.rect(6, 6, 17, 21, '#5a2a1c');
  c.rect(7, 7, 15, 19, '#8a3a2a');
  c.rect(8, 8, 13, 17, '#a4161a');
  c.vline(9, 7, 20, '#6b2c1c');
  c.rect(22, 8, 3, 17, '#e8d5a7');
  c.hline(23, 9, 1, '#b9a98c'); c.hline(23, 14, 1, '#b9a98c'); c.hline(23, 19, 1, '#b9a98c');
  c.px(6, 6, BRASS.b); c.px(22, 6, BRASS.b); c.px(6, 26, BRASS.b);
  c.disc(13, 16, 2, '#fff3b0'); c.rect(14, 10, 1, 6, '#fff3b0');
  c.line(15, 10, 17, 11, '#fff3b0');
  c.px(21, 26, BRASS.d);
});
sprite(idx++, c => {
  [[9, 22], [14, 19], [20, 23], [11, 26], [18, 27]].forEach((p, i) => {
    c.rect(p[0], p[1], 2, 2, i & 1 ? '#c9b99a' : '#9a8a70');
    c.px(p[0] + 1, p[1], '#e8d5a7');
  });
  c.dith(6, 24, 20, 3, '#7a6a52', 3);
});
sprite(idx++, c => {
  c.disc(13, 20, 4, BONE.d);
  c.disc(13, 19, 3, BONE.b);
  c.rect(11, 19, 2, 2, '#14100d'); c.rect(15, 19, 2, 2, '#14100d');
  c.rect(12, 23, 4, 2, BONE.d);
  c.line(18, 24, 27, 16, BONE.d, 3); c.line(18, 24, 27, 16, BONE.b, 1);
  c.line(20, 27, 26, 21, BONE.d, 3); c.line(20, 27, 26, 21, BONE.m, 1);
  c.px(18, 24, '#ffffff'); c.px(27, 16, BONE.h); c.px(26, 21, BONE.h);
});

/* ================================================================ write */
for (let i = 56; i < 64; i++) {
  const ox = (i % COLS) * CELL, oy = Math.floor(i / COLS) * CELL;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const d = ((oy + y) * W + ox + x) * 4;
    if (ATLAS[d + 3]) throw new Error('cell ' + i + ' must stay empty');
  }
}
if (used.length !== 56) throw new Error('expected 56 sprites, drew ' + used.length);

const out = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'minigames.png');
await sharp(ATLAS, { raw: { width: W, height: H, channels: 4 } })
  .png({ compressionLevel: 9, adaptiveFiltering: false })
  .toFile(out);

const meta = await sharp(out).metadata();
const raw = await sharp(out).ensureAlpha().raw().toBuffer();
let visible = 0;
for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
  let n = 0;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    if (raw[(((row * CELL + y) * W) + col * CELL + x) * 4 + 3]) n++;
  }
  if (n) visible++;
}
const bytes = fs.statSync(out).size;
console.log('[ATLAS] ' + out);
console.log('[ATLAS] ' + meta.width + 'x' + meta.height + ' ' + meta.channels + 'ch ' + bytes + ' bytes');
console.log('[ATLAS] cells visible ' + visible + ' / 56  sprites ' + used.length);
if (meta.width !== W || meta.height !== H) throw new Error('bad atlas size');
if (visible !== 56) throw new Error('expected 56 visible cells, got ' + visible);
