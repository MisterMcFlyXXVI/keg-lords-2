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
