/* Keg Lords — ocean alpha keyer (shared by the inbox sweeper and the rebuild tool).
 *
 * The paintings have a wide band of shallow water between the deep navy and the
 * sand. A plain "deep blue only" test leaves that band opaque, so the island
 * keeps a hard, oversaturated cyan ring. This keyer grows from the image border
 * across the whole connected water gradient (deep navy -> turquoise -> pale
 * shallows), stops at sand, foam and rock, and then feathers the last two pixels
 * toward the water colour so the shader below takes over without a neon rim.
 *
 * Only water connected to the border is keyed: inland lagoons, blue roofs,
 * sails and painted ponds stay opaque.
 */

const TOL = 30;          /* max per-channel step between connected water pixels */
const FEATHER = 2;       /* soft rings outside the keyed ocean */
const HUE_LO = 145, HUE_HI = 240;

const WATER = { r: 11, g: 46, b: 64 };

function hueOf(r, g, b, mx, mn) {
  const d = mx - mn;
  if (!d) return 0;
  let h;
  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/* A pixel can belong to the painted sea: cyan to blue hue, some saturation,
 * and enough blue over red to reject foliage and sand. Near-white foam is kept
 * so the island keeps its painted surf lip. */
function isSea(r, g, b, a) {
  if (a < 8) return false;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 24) return false;
  if (b < r + 6) return false;
  const s = (mx - mn) / mx;
  if (mx > 230 && s < 0.22) return false;   /* white foam, sails, snow */
  if (s < 0.13) return false;               /* grey rock and haze */
  const h = hueOf(r, g, b, mx, mn);
  return h >= HUE_LO && h <= HUE_HI;
}

/* rgba: Uint8Array/Uint8ClampedArray of w*h*4 pixels, edited in place. */
export function keyOcean(rgba, w, h, opts) {
  const o = Object.assign({ feather: FEATHER, water: WATER, tol: TOL }, opts || {});
  const n = w * h;
  const mask = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;

  const waterAt = function (i) {
    const p = i * 4;
    return isSea(rgba[p], rgba[p + 1], rgba[p + 2], rgba[p + 3]);
  };
  const seed = function (i) {
    if (mask[i] || !waterAt(i)) return;
    mask[i] = 1; queue[qt++] = i;
  };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }

  const grow = function (from, to) {
    if (to < 0 || to >= n || mask[to] || !waterAt(to)) return;
    const a = from * 4, b = to * 4;
    if (Math.abs(rgba[a] - rgba[b]) > o.tol) return;
    if (Math.abs(rgba[a + 1] - rgba[b + 1]) > o.tol) return;
    if (Math.abs(rgba[a + 2] - rgba[b + 2]) > o.tol) return;
    mask[to] = 1; queue[qt++] = to;
  };
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % w, y = (i / w) | 0;
    if (x > 0) grow(i, i - 1);
    if (x < w - 1) grow(i, i + 1);
    if (y > 0) grow(i, i - w);
    if (y < h - 1) grow(i, i + w);
  }

  /* distance rings outside the ocean: 1 nearest the coast, then 2 */
  const ring = new Uint8Array(n);
  let ringPts = [];
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const x = i % w, y = (i / w) | 0;
    if (x > 0 && !mask[i - 1] && !ring[i - 1]) { ring[i - 1] = 1; ringPts.push(i - 1); }
    if (x < w - 1 && !mask[i + 1] && !ring[i + 1]) { ring[i + 1] = 1; ringPts.push(i + 1); }
    if (y > 0 && !mask[i - w] && !ring[i - w]) { ring[i - w] = 1; ringPts.push(i - w); }
    if (y < h - 1 && !mask[i + w] && !ring[i + w]) { ring[i + w] = 1; ringPts.push(i + w); }
  }
  const ring1 = ringPts;
  for (let k = 1; k < o.feather; k++) {
    const next = [];
    for (const i of ringPts) {
      const x = i % w, y = (i / w) | 0;
      const add = function (j) {
        if (j < 0 || j >= n || mask[j] || ring[j]) return;
        ring[j] = k + 1; next.push(j);
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    ringPts = next;
  }

  let keyed = 0, feathered = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    rgba[i * 4 + 3] = 0;
    /* flat colour under zero alpha: invisible, and the PNG ocean compresses
     * to almost nothing instead of carrying the whole painted gradient */
    rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0;
    keyed++;
  }
  let labels = 0, boxes = [];
  if (o.dropLabels !== false) labels = dropTopLabels(rgba, w, h, boxes);

  const dmax = o.feather + 1;
  for (const i of ring1) {
    if (mask[i]) continue;
    const p = i * 4;
    const d = ring[i] || 1;
    /* inner ring stays mostly solid, the outer ring fades into the sea */
    const a = Math.round(255 - 195 * (d / dmax));
    const k = 0.45 * (d / dmax);          /* pull the cyan out of the soft lip */
    rgba[p] = Math.round(rgba[p] * (1 - k) + o.water.r * k);
    rgba[p + 1] = Math.round(rgba[p + 1] * (1 - k) + o.water.g * k);
    rgba[p + 2] = Math.round(rgba[p + 2] * (1 - k) + o.water.b * k);
    rgba[p + 3] = Math.min(rgba[p + 3], a);
    feathered++;
  }
  return { keyed, feathered, labels, boxes, total: n };
}

/* Reef-safe outer-ocean keyer for the scenic island batch.
 *
 * Every painting is a sea gradient around a painted island. The keyer floods
 * the border-connected water (deep navy, blue, turquoise or cursed green),
 * then restores a painted reef shelf within `reefBand` pixels of solid land.
 * Turquoise shallows, surf foam, beaches, ash and landmarks stay opaque, and
 * the outer sea becomes alpha 0 with no neon rim.
 */
export function keyOuterOcean(rgba, w, h, opts) {
  const o = Object.assign({ water: WATER, tol: 52, reefBand: 0.035 }, opts || {});
  if (o.bg) return keySilhouetteOcean(rgba, w, h, o);
  const n = w * h;
  const mask = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;

  function isWater(i) {
    const p = i * 4;
    if (rgba[p + 3] < 8) return false;
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    /* some uploads use a dark olive backdrop instead of a blue sea: key that
     * border-connected neutral field too, but never turquoise shallows or sand */
    if (o.bg) {
      const d = Math.max(Math.abs(r - o.bg.r), Math.abs(g - o.bg.g), Math.abs(b - o.bg.b));
      if (d <= (o.bgTol || 55) && b < r + 26 && g < r + 32 && Math.max(r, g, b) < 190) return true;
    }
    if (b < 28) return false;
    if (b < r + 12) return false;         /* sand, wood, grass and rock */
    if (g < r - 2) return false;          /* warm sand, wood and grass */
    if (b > 238 && g > 228) return false; /* white foam */
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mx ? (mx - mn) / mx > 0.10 : false;
  }
  function seed(i) {
    if (mask[i] || !isWater(i)) return;
    mask[i] = 1; queue[qt++] = i;
  }
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }

  const grow = function (from, to) {
    if (to < 0 || to >= n || mask[to] || !isWater(to)) return;
    mask[to] = 1; queue[qt++] = to;
  };
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % w, y = (i / w) | 0;
    if (x > 0) grow(i, i - 1);
    if (x < w - 1) grow(i, i + 1);
    if (y > 0) grow(i, i - w);
    if (y < h - 1) grow(i, i + w);
  }

  /* soft reef shelf: blur the solid-land mask, then use the blurred field as
     the alpha of the border-connected water. The shelf fades organically into
     the animated sea instead of following a blocky distance contour. */
  const land = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] < 40) continue;
    if (isWater(i)) continue;
    const p = i * 4, r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 215 && (mx - mn) / mx < 0.18) continue;   /* distant whitecaps */
    land[i] = 1;
  }
  const band = o.reefBand < 1 ? Math.round(Math.min(w, h) * o.reefBand) : o.reefBand;
  const rad = Math.max(4, Math.round(band * 0.5));
  let field = boxBlur(land, w, h, rad);
  field = boxBlur(field, w, h, rad);

  let keyed = 0, keptReef = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const f = field[i];
    const a = Math.max(0, Math.min(1, (f - 0.10) / 0.38));
    if (a <= 0.01) {
      rgba[i * 4 + 3] = 0;
      keyed++;
    } else {
      rgba[i * 4 + 3] = Math.min(rgba[i * 4 + 3], Math.round(255 * a));
      keptReef++;
    }
  }
  /* the flood reaches enclosed lagoons through narrow painted channels:
     restore any transparent pocket that the border cannot reach, while the
     source RGB is still in the buffer, then blank the true outer sea */
  const holes = fillInteriorHoles(rgba, w, h);
  dropBorderFrame(rgba, w, h);
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] >= 8) continue;
    rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0;
  }
  const feathered = 0;
  /* distant whitecaps are not shore surf: drop small, near-white islands of
     paint so they do not float over the animated sea */
  if (o.dropFoam !== false) dropFloatingFoam(rgba, w, h);
  /* a reef shelf that runs off the canvas gets a soft vignette instead of a
     hard rectangular cut (used by the seapost template) */
  if (o.edgeFade) {
    const m = Math.max(8, Math.round(Math.min(w, h) * o.edgeFade));
    for (let y = 0; y < h; y++) {
      const dy = Math.min(y, h - 1 - y);
      for (let x = 0; x < w; x++) {
        const d = Math.min(x, w - 1 - x, dy);
        if (d >= m) continue;
        const p = (y * w + x) * 4;
        if (!rgba[p + 3]) continue;
        rgba[p + 3] = Math.round(rgba[p + 3] * (d / m));
      }
    }
  }
  let labels = 0, boxes = [];
  if (o.dropLabels !== false) labels = dropTopLabels(rgba, w, h, boxes);
  return { keyed, feathered, keptReef, holes, labels, boxes, total: n };
}

/* Some uploads paint the island on a dark olive field, not a blue sea. A
 * colour flood leaks through the dark shore and eats rock and foliage, so
 * build the island silhouette instead: find the bright sand / green / teal
 * shoreline, close its ring, fill the interior, then keep a short reef band
 * and fade the rest of the field to alpha 0. */
export function keySilhouetteOcean(rgba, w, h, opts) {
  const n = w * h;
  const w2 = Math.max(2, w >> 1), h2 = Math.max(2, h >> 1), n2 = w2 * h2;
  const lum = new Float32Array(n2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    let s = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy);
      const p = (sy * w + sx) * 4;
      s += (rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114) / 255;
    }
    lum[y * w2 + x] = s * 0.25;
  }
  const mean = boxBlurF(lum, w2, h2, 3);
  const sq = new Float32Array(n2);
  for (let i = 0; i < n2; i++) sq[i] = lum[i] * lum[i];
  const meanSq = boxBlurF(sq, w2, h2, 3);
  const mask = new Uint8Array(n2);
  for (let i = 0; i < n2; i++) {
    const v = meanSq[i] - mean[i] * mean[i];
    if (v > 0.0016) mask[i] = 1;
  }
  /* drop isolated whitecaps and painted specks */
  const seen = new Uint8Array(n2), queue = new Int32Array(n2);
  for (let s = 0; s < n2; s++) {
    if (seen[s] || !mask[s]) continue;
    let qh = 0, qt = 0; const pix = [];
    seen[s] = 1; queue[qt++] = s;
    while (qh < qt) {
      const i = queue[qh++]; pix.push(i);
      const x = i % w2, y = (i / w2) | 0;
      const add = function (j) { if (j >= 0 && j < n2 && !seen[j] && mask[j]) { seen[j] = 1; queue[qt++] = j; } };
      if (x > 0) add(i - 1);
      if (x < w2 - 1) add(i + 1);
      if (y > 0) add(i - w2);
      if (y < h2 - 1) add(i + w2);
    }
    if (pix.length < 180) for (const i of pix) mask[i] = 0;
  }
  /* close the texture ring, then fill its interior so the island never has holes */
  const close = distTo(mask, w2, h2);
  const sil = new Uint8Array(n2);
  const closeR = opts.silClose || 2;
  for (let i = 0; i < n2; i++) sil[i] = close[i] <= closeR ? 1 : 0;
  const outside = new Uint8Array(n2);
  let qh = 0, qt = 0;
  function seedOutside(i) { if (!sil[i] && !outside[i]) { outside[i] = 1; queue[qt++] = i; } }
  for (let x = 0; x < w2; x++) { seedOutside(x); seedOutside((h2 - 1) * w2 + x); }
  for (let y = 0; y < h2; y++) { seedOutside(y * w2); seedOutside(y * w2 + w2 - 1); }
  while (qh < qt) {
    const i = queue[qh++], x = i % w2, y = (i / w2) | 0;
    const add = function (j) { if (j >= 0 && j < n2 && !sil[j] && !outside[j]) { outside[j] = 1; queue[qt++] = j; } };
    if (x > 0) add(i - 1);
    if (x < w2 - 1) add(i + 1);
    if (y > 0) add(i - w2);
    if (y < h2 - 1) add(i + w2);
  }
  for (let i = 0; i < n2; i++) if (!sil[i] && !outside[i]) sil[i] = 1;

  /* keep only the big landmasses: rocks and wave flecks adrift in the field go */
  const bigSeen = new Uint8Array(n2);
  for (let s = 0; s < n2; s++) {
    if (bigSeen[s] || !sil[s]) continue;
    let q2h = 0, q2t = 0; const pix = [];
    bigSeen[s] = 1; queue[q2t++] = s;
    while (q2h < q2t) {
      const i = queue[q2h++]; pix.push(i);
      const x = i % w2, y = (i / w2) | 0;
      const add = function (j) { if (j >= 0 && j < n2 && !bigSeen[j] && sil[j]) { bigSeen[j] = 1; queue[q2t++] = j; } };
      if (x > 0) add(i - 1);
      if (x < w2 - 1) add(i + 1);
      if (y > 0) add(i - w2);
      if (y < h2 - 1) add(i + w2);
    }
    if (pix.length < (opts.minLand || 3000)) for (const i of pix) sil[i] = 0;
  }

  /* smooth the half-res silhouette back to full size, then feather its rim */
  const dist = distTo(sil, w2, h2), feather = opts.silFeather || 7;
  let keyed = 0, keptReef = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = i * 4;
    const d = bilinearF(dist, w2, h2, x * 0.5, y * 0.5) * 2;
    if (d <= 0.01) { keptReef++; continue; }
    if (d >= feather) {
      rgba[p + 3] = 0; keyed++;
      continue;
    }
    const t = 1 - d / feather;
    rgba[p + 3] = Math.min(rgba[p + 3], Math.round(255 * t));
    if (t <= 0.02) { rgba[p] = 0; rgba[p + 1] = 0; rgba[p + 2] = 0; }
    keptReef++;
  }
  /* close every soft pocket inside the silhouette: a smooth ash plain or a
   * dark lava shelf can fall below the texture test and would otherwise show
   * as a transparent hole in the middle of the island */
  const holes = fillInteriorHoles(rgba, w, h, 250);
  dropBorderFrame(rgba, w, h);
  /* a hazy horizon leaves pale distant bergs adrift in the keyed sea: drop the
     small, pale components that sit entirely in the top band */
  if (opts.topClean) dropTopIce(rgba, w, h, opts.topClean);
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] >= 8) continue;
    rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0;
  }
  return { keyed, feathered: keptReef, keptReef, holes, labels: 0, boxes: [], total: n };
}

function bilinearF(src, w, h, x, y) {
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(y)));
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0));
  const a = src[y0 * w + x0] * (1 - fx) + src[y0 * w + x1] * fx;
  const b = src[y1 * w + x0] * (1 - fx) + src[y1 * w + x1] * fx;
  return a * (1 - fy) + b * fy;
}

function boxBlurF(src, w, h, r) {
  const t = new Float32Array(src.length), o = new Float32Array(src.length), inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w; let s = 0;
    for (let x = -r; x <= r; x++) s += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      t[row + x] = s * inv;
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      o[y * w + x] = s * inv;
      s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x];
    }
  }
  return o;
}

/* Transparent pockets that do not connect to the image border are inland
 * lagoons, caves or thin keyed channels; restore them to opaque from the
 * source RGB. Runs before the outer sea's RGB is blanked. */
function fillInteriorHoles(rgba, w, h, thr) {
  const n = w * h, seen = new Uint8Array(n), queue = new Int32Array(n);
  const T = thr || 128;
  let qh = 0, qt = 0;
  function seed(i) {
    if (rgba[i * 4 + 3] < T && !seen[i]) { seen[i] = 1; queue[qt++] = i; }
  }
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (qh < qt) {
    const i = queue[qh++], x = i % w, y = (i / w) | 0;
    const add = function (j) {
      if (j < 0 || j >= n || seen[j] || rgba[j * 4 + 3] >= T) return;
      seen[j] = 1; queue[qt++] = j;
    };
    if (x > 0) add(i - 1);
    if (x < w - 1) add(i + 1);
    if (y > 0) add(i - w);
    if (y < h - 1) add(i + w);
  }
  let filled = 0;
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] >= T || seen[i]) continue;
    rgba[i * 4 + 3] = 255;
    filled++;
  }
  return filled;
}

/* Some uploads carry a thin painted chart frame along the canvas edge. It is
 * not island art: once the sea is keyed it would float over the animated
 * water. Drop any small opaque component that touches the image border. */
function dropBorderFrame(rgba, w, h) {
  const n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n);
  const limit = Math.round(n * 0.01);
  let dropped = 0;
  for (let s = 0; s < n; s++) {
    if (seen[s] || rgba[s * 4 + 3] < 40) continue;
    let sp = 0, size = 0, touch = false;
    const pix = [];
    seen[s] = 1; stack[sp++] = s;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0;
      size++; pix.push(i);
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touch = true;
      const add = function (j) {
        if (j < 0 || j >= n || seen[j] || rgba[j * 4 + 3] < 40) return;
        seen[j] = 1; stack[sp++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    if (!touch || size > limit) continue;
    for (const i of pix) { rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0; rgba[i * 4 + 3] = 0; }
    dropped += size;
  }
  return dropped;
}

/* two-pass chamfer distance to the nearest set pixel */
function distTo(src, w, h) {
  const n = w * h, d = new Float32Array(n), INF = 1e9;
  for (let i = 0; i < n; i++) d[i] = src[i] ? 0 : INF;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i];
    if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1;
    if (y > 0) {
      if (d[i - w] + 1 < v) v = d[i - w] + 1;
      if (x > 0 && d[i - w - 1] + 1.414 < v) v = d[i - w - 1] + 1.414;
      if (x < w - 1 && d[i - w + 1] + 1.414 < v) v = d[i - w + 1] + 1.414;
    }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i];
    if (x < w - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
    if (y < h - 1) {
      if (d[i + w] + 1 < v) v = d[i + w] + 1;
      if (x < w - 1 && d[i + w + 1] + 1.414 < v) v = d[i + w + 1] + 1.414;
      if (x > 0 && d[i + w - 1] + 1.414 < v) v = d[i + w - 1] + 1.414;
    }
    d[i] = v;
  }
  return d;
}

function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * inv;
      sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum * inv;
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/* Small pale islands of paint that sit wholly inside the top strip are distant
 * bergs on a hazy horizon, not chart art. The torch flame stays: it is warm and
 * saturated, and the brazier and pole run below the strip. */
function dropTopIce(rgba, w, h, bandFrac) {
  const n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n);
  const band = Math.max(8, Math.round(h * bandFrac));
  const limit = Math.max(200, Math.round(n * 0.003));
  for (let start = 0; start < n; start++) {
    if (seen[start] || rgba[start * 4 + 3] < 40) continue;
    let sp = 0, size = 0, bot = -1, sum = 0, sat = 0;
    const pix = [];
    seen[start] = 1; stack[sp++] = start;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0;
      const p = i * 4, r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      size++; pix.push(i);
      if (y > bot) bot = y;
      sum += (r + g + b) / 3;
      sat += mx ? (mx - mn) / mx : 0;
      const add = function (j) {
        if (j < 0 || j >= n || seen[j] || rgba[j * 4 + 3] < 40) return;
        seen[j] = 1; stack[sp++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    if (bot >= band || size > limit) continue;
    if (sum / size < 170 || sat / size > 0.24) continue;
    for (const i of pix) { rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0; rgba[i * 4 + 3] = 0; }
  }
}

function dropFloatingFoam(rgba, w, h) {
  const n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n);
  const limit = Math.max(24, Math.round(n * 0.0015));
  for (let start = 0; start < n; start++) {
    if (seen[start] || rgba[start * 4 + 3] < 40) continue;
    let sp = 0, size = 0, sum = 0, sat = 0;
    const pix = [];
    stack[sp++] = start; seen[start] = 1;
    while (sp) {
      const i = stack[--sp];
      const p = i * 4, r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      size++; sum += (r + g + b) / 3; sat += mx ? (mx - mn) / mx : 0;
      pix.push(i);
      const x = i % w, y = (i / w) | 0;
      const add = function (j) {
        if (j < 0 || j >= n || seen[j] || rgba[j * 4 + 3] < 40) return;
        seen[j] = 1; stack[sp++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    if (size > limit) continue;
    if (sum / size < 218 || sat / size > 0.16) continue;
    for (const i of pix) { rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0; rgba[i * 4 + 3] = 0; }
  }
}

/* Painted map titles sit on the sea in the top strip. Once the sea is keyed
 * they would float as bright letters (each letter also traps its own little
 * pool of sea inside the loops). A title is many bright glyph components on one
 * line, so only drop a band of candidates when the group is big enough. A lone
 * white gull, a lit rock or a foam speck never passes the group test. */
function dropTopLabels(rgba, w, h, boxes) {
  const n = w * h;
  const seen = new Uint8Array(n);
  const queue = new Int32Array(n);
  const limitY = Math.round(h * 0.06);
  const cands = [];
  for (let start = 0; start < n; start++) {
    if (seen[start] || rgba[start * 4 + 3] < 200) continue;
    let qh = 0, qt = 0, bottom = -1, over = false, x0 = w, x1 = 0, top = h, sum = 0;
    queue[qt++] = start; seen[start] = 1;
    while (qh < qt) {
      const i = queue[qh++];
      const x = i % w, y = (i / w) | 0;
      const p = i * 4;
      if (y > bottom) bottom = y;
      if (y < top) top = y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      sum += (rgba[p] + rgba[p + 1] + rgba[p + 2]) / 3;
      const add = function (j) {
        if (j < 0 || j >= n || seen[j] || rgba[j * 4 + 3] < 200) return;
        seen[j] = 1; queue[qt++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
      if (bottom >= limitY) { over = true; break; }
    }
    if (over || bottom >= limitY || qt < 20 || qt > 3000) continue;
    if (sum / qt < 205) continue;               /* glyph cream, not rock brown */
    cands.push({ px: queue.slice(0, qt), x0, x1, y0: top, y1: bottom, n: qt });
  }
  let total = 0;
  for (const c of cands) total += c.n;
  if (cands.length < 5 || total < 2500) return 0;
  for (const c of cands) {
    for (let k = 0; k < c.n; k++) {
      const p = c.px[k] * 4;
      rgba[p] = 0; rgba[p + 1] = 0; rgba[p + 2] = 0; rgba[p + 3] = 0;
    }
    if (boxes) boxes.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, n: c.n });
  }
  return total;
}
