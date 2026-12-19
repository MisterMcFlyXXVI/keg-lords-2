/* Keg Lords — slice the uploaded raster pirate sheets into 48x64 sprite strips + 48x48 busts.
   Sources (JPEG, #ff00ff chroma backing):
     assets/sprites/pirate-bases-10-source.JPEG   (10 rows x 5 cols) -> assets/sprites/sliced/<base>-strip.png (192x64) + <base>-bust.png (48x48)
     assets/cosmetics/clothing-bases-1-source.JPEG (5 rows x 5 cols) -> early / mellow outfit overlays
     assets/cosmetics/clothing-bases-2-source.JPEG (5 rows x 5 cols) -> mid / prestige outfit overlays
   Each row has 4 walk/idle frames (48x64, feet anchored at (24, 60)) and 1 bust portrait (48x48).
   Every slice is chroma-keyed to alpha 0, edge-defringed (1px boundary spill replaced from clean interior pixels),
   de-spilled (no magenta or pink edge pixels) and normalised on the shared 48x64 / 48x48 cell grid. */
import sharp from 'sharp';
import { loadRGB, isMag, isSpill, blank, blit, savePNG, rel, despill, countMagenta } from './lib-raster.mjs';

export const BASE_SLUGS = [
  'tousled-deckhand', 'ponytail-brawler', 'broad-cooper', 'scarf-navigator', 'eyepatch-marauder',
  'braided-buccaneer', 'blond-lookout', 'twinbraid-rigger', 'greybeard-bosun', 'wrapped-scout'
];
export const OUTFIT_SLUGS = [
  'bilge-rat-rust', 'bilge-rat-moss', 'admiral-navy', 'admiral-ivory', 'trade-sapphire',
  'seadog-crimson', 'seadog-midnight', 'bone-crusher', 'ashen-dragon', 'pirate-legend'
];
export const BASE_SHEET = 'assets/sprites/pirate-bases-10-source.JPEG';
export const OUTFIT_SHEETS = [
  { file: 'assets/cosmetics/clothing-bases-1-source.JPEG', slugs: OUTFIT_SLUGS.slice(0, 5) },
  { file: 'assets/cosmetics/clothing-bases-2-source.JPEG', slugs: OUTFIT_SLUGS.slice(5, 10) }
];

const CELL_W = 48, CELL_H = 64, FRAMES = 4, STRIP_W = CELL_W * FRAMES, BUST = 48;
const BASE_FOOT_Y = 60;                 /* lowest base pixel row sits at y=60 */
const BASE_ROW_H = 240;                 /* shared source body height -> uniform scale */
const BASE_SCALE = 54 / BASE_ROW_H;
const OUTFIT_BODY_H = 34;               /* collar-to-boots height in output pixels */
const BUST_FIT = 46;                    /* bust fits inside 46x46, 1px margin */

/* ------------------------------------------------------------ chroma key + de-fringe */
function isKey(r, g, b) {
  return isMag(r, g, b) ||
    (r > 140 && b > 130 && g < 140 && r - g > 50 && b - g > 45);
}
function isShadowPurple(r, g, b) {
  /* the painted contact shadows sit on dark violet; keep them as warm umber ink so they never read as magenta halo */
  return r - g > 40 && b - g > 24 && r < 150 && b < 135 && g < 75;
}
function isPinkish(r, g, b) {
  return (r - g > 16 && b - g > 8 && Math.min(r, b) > 48) ||
    (r - g > 30 && b - g > 4 && Math.abs(r - b) < 95) ||
    isSpill(r, g, b);
}
function warmShadow(buf, w, h) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (!isShadowPurple(r, g, b)) continue;
    const t = Math.max(0.35, Math.min(1, ((r + b) * 0.5) / 115));
    buf[o] = Math.round(44 * t); buf[o + 1] = Math.round(29 * t); buf[o + 2] = Math.round(22 * t);
  }
}

function despillPink(buf, w, h) {
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (isShadowPurple(r, g, b)) { continue; }
    const pink = isPinkish(r, g, b) && b - g > 12 && Math.abs(r - b) < 100 && r < 235 && g < 190;
    if (!pink) continue;
    const excess = Math.min(r - g, b - g) - 8;
    if (excess > 0) {
      buf[o] = Math.max(g + 6, r - Math.round(excess * 0.75));
      buf[o + 2] = Math.max(g + 4, b - Math.round(excess * 0.9));
    }
  }
}

/* 1px edge-defringe: every opaque boundary pixel takes the colour of its clean interior ring;
   thin 1px details without an interior ring are neutralised instead of keeping a pink fringe. */
function defringeEdges(buf, w, h) {
  for (let pass = 0; pass < 2; pass++) {
    const snap = new Uint8ClampedArray(buf);
    const opaque = (x, y) => x >= 0 && y >= 0 && x < w && y < h && snap[(y * w + x) * 4 + 3] > 0;
    const interior = (x, y) => opaque(x, y) && opaque(x - 1, y) && opaque(x + 1, y) && opaque(x, y - 1) && opaque(x, y + 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4; if (!snap[o + 3]) continue;
      if (interior(x, y)) continue;
      let sr = 0, sg = 0, sb = 0, n = 0, ar = 0, ag = 0, ab = 0, an = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (!opaque(nx, ny)) continue;
        const no = (ny * w + nx) * 4;
        if (interior(nx, ny)) { sr += snap[no]; sg += snap[no + 1]; sb += snap[no + 2]; n++; }
        else { ar += snap[no]; ag += snap[no + 1]; ab += snap[no + 2]; an++; }
      }
      if (n > 0) {
        buf[o] = Math.round(sr / n); buf[o + 1] = Math.round(sg / n); buf[o + 2] = Math.round(sb / n);
      } else {
        const r = snap[o], g = snap[o + 1], b = snap[o + 2];
        if (isPinkish(r, g, b) && !isShadowPurple(r, g, b)) {
          if (an > 0) { buf[o] = Math.round(ar / an); buf[o + 1] = Math.round(ag / an); buf[o + 2] = Math.round(ab / an); }
          buf[o] = Math.min(buf[o], buf[o + 1] + 18); buf[o + 2] = Math.min(buf[o + 2], buf[o + 1] + 12);
        }
      }
    }
  }
  despillPink(buf, w, h);
}

/* Key one grid cell into an RGBA buffer. */
function keyCell(img, rows, r, c) {
  const W = img.w, H = img.h;
  const x0 = Math.round(c * W / 5), x1 = Math.round((c + 1) * W / 5);
  const y0 = Math.round(r * H / rows), y1 = Math.round((r + 1) * H / rows);
  const w = x1 - x0, h = y1 - y0;
  const buf = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = ((y0 + y) * W + x0 + x) * 3, o = (y * w + x) * 4;
    const rr = img.d[si], gg = img.d[si + 1], bb = img.d[si + 2];
    if (isKey(rr, gg, bb)) continue;
    buf[o] = rr; buf[o + 1] = gg; buf[o + 2] = bb; buf[o + 3] = 255;
  }
  defringeEdges(buf, w, h);
  warmShadow(buf, w, h);
  /* drop isolated specks left by JPEG noise on the magenta field */
  const snap = new Uint8ClampedArray(buf);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const o = (y * w + x) * 4; if (!snap[o + 3]) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && snap[((y + dy) * w + x + dx) * 4 + 3]) n++;
    if (n === 0) buf[o + 3] = 0;
  }
  return { buf, w, h };
}

function bboxOf(buf, w, h, minY = 0, maxY = h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = Math.max(0, minY); y < Math.min(h, maxY); y++) for (let x = 0; x < w; x++) {
    if (!buf[(y * w + x) * 4 + 3]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/* Nearest big component touching the cell bottom = coat + boots (hat floats above it). */
function lowerBodyTop(cell) {
  const { buf, w, h } = cell;
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
  let best = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (seen[p] || !buf[p * 4 + 3]) continue;
    let sp = 0; stack[sp++] = p; seen[p] = 1;
    let minx = x, maxx = x, miny = y, maxy = y, n = 0;
    while (sp > 0) {
      const q = stack[--sp]; const qx = q % w, qy = (q / w) | 0;
      n++; if (qx < minx) minx = qx; if (qx > maxx) maxx = qx; if (qy < miny) miny = qy; if (qy > maxy) maxy = qy;
      if (qx > 0) { const k = q - 1; if (!seen[k] && buf[k * 4 + 3]) { seen[k] = 1; stack[sp++] = k; } }
      if (qx < w - 1) { const k = q + 1; if (!seen[k] && buf[k * 4 + 3]) { seen[k] = 1; stack[sp++] = k; } }
      if (qy > 0) { const k = q - w; if (!seen[k] && buf[k * 4 + 3]) { seen[k] = 1; stack[sp++] = k; } }
      if (qy < h - 1) { const k = q + w; if (!seen[k] && buf[k * 4 + 3]) { seen[k] = 1; stack[sp++] = k; } }
    }
    if (n < 80) continue;
    if (!best || maxy > best.maxy) best = { minx, maxx, miny, maxy, n };
  }
  return best;
}

/* Hard-alpha crisp downscale of a source region with premultiplied alpha, then de-fringe/despill. */
async function scaleRegion(cell, rx0, ry0, rw, rh, tw, th, alphaMin = 104) {
  tw = Math.max(1, tw); th = Math.max(1, th);
  const crop = new Uint8ClampedArray(rw * rh * 4);
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const si = ((ry0 + y) * cell.w + rx0 + x) * 4, o = (y * rw + x) * 4;
    const a = cell.buf[si + 3];
    if (!a) continue;
    const af = a / 255;
    crop[o] = Math.round(cell.buf[si] * af);
    crop[o + 1] = Math.round(cell.buf[si + 1] * af);
    crop[o + 2] = Math.round(cell.buf[si + 2] * af);
    crop[o + 3] = a;
  }
  let data, info;
  try {
    const res = await sharp(Buffer.from(crop.buffer, crop.byteOffset, crop.byteLength), { raw: { width: rw, height: rh, channels: 4 } })
      .resize(tw, th, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
    data = res.data; info = res.info;
  } catch (e) {
    /* fallback: nearest-neighbour box sample */
    data = new Uint8ClampedArray(tw * th * 4);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const sx = Math.min(rw - 1, Math.floor((x + 0.5) * rw / tw)), sy = Math.min(rh - 1, Math.floor((y + 0.5) * rh / th));
      const si = (sy * rw + sx) * 4, o = (y * tw + x) * 4;
      data[o] = crop[si]; data[o + 1] = crop[si + 1]; data[o + 2] = crop[si + 2]; data[o + 3] = crop[si + 3];
    }
    info = { width: tw, height: th };
  }
  const out = blank(info.width, info.height);
  for (let i = 0; i < info.width * info.height; i++) {
    const o = i * 4, a = data[o + 3];
    if (a < alphaMin) continue;
    const k = 255 / a;
    var rr = Math.min(255, Math.round(data[o] * k));
    var gg = Math.min(255, Math.round(data[o + 1] * k));
    var bb = Math.min(255, Math.round(data[o + 2] * k));
    /* deep JPEG shadows can quantise to pure #000000: lift them to the warm umber ink instead */
    if (rr < 8 && gg < 8 && bb < 8) { rr = 26; gg = 18; bb = 14; }
    out[o] = rr; out[o + 1] = gg; out[o + 2] = bb; out[o + 3] = 255;
  }
  defringeEdges(out, info.width, info.height);
  warmShadow(out, info.width, info.height);
  /* drop isolated single-pixel specks left by the alpha threshold */
  const snap = new Uint8ClampedArray(out);
  for (let y = 1; y < info.height - 1; y++) for (let x = 1; x < info.width - 1; x++) {
    const o = (y * info.width + x) * 4;
    if (!snap[o + 3]) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && snap[((y + dy) * info.width + x + dx) * 4 + 3]) n++;
    if (n === 0) out[o + 3] = 0;
  }
  return { buf: out, w: info.width, h: info.height };
}

/* Final fringe gate: zero magenta-key pixels and zero pink edge pixels. */
function checkClean(buf, w, h, label) {
  const bad = countMagenta(buf, w, h);
  if (bad) throw new Error(bad + ' magenta pixels left in ' + label);
  let pink = 0;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    const hslPink = r > 195 && b > 165 && g < 120 && Math.abs(r - b) < 70;
    const spill = isPinkish(r, g, b) && b - g > 18 && Math.abs(r - b) < 85 && r < 230 && g < 150;
    if (hslPink || (spill && !isShadowPurple(r, g, b) && (r - g > 45 && b - g > 28))) pink++;
  }
  if (pink) throw new Error(pink + ' pink fringe pixels left in ' + label);
}

function positiveFrames(strip, label) {
  for (let f = 0; f < FRAMES; f++) {
    let n = 0;
    for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++) if (strip[(y * STRIP_W + f * CELL_W + x) * 4 + 3]) n++;
    if (n < 80) throw new Error('frame ' + f + ' empty in ' + label);
  }
}

/* ------------------------------------------------------------ base sheets */
async function sliceBaseRow(img, r, slug) {
  const strip = blank(STRIP_W, CELL_H);
  for (let f = 0; f < FRAMES; f++) {
    const cell = keyCell(img, 10, r, f);
    const cx = cell.w / 2;
    const bb = bboxOf(cell.buf, cell.w, cell.h);
    const s = BASE_SCALE;
    const tw = Math.max(1, Math.round(bb.w * s)), th = Math.max(1, Math.round(bb.h * s));
    const out = await scaleRegion(cell, bb.x0, bb.y0, bb.w, bb.h, tw, th, 104);
    const dx = Math.round(24 + (bb.x0 - cx) * s);
    const dy = (BASE_FOOT_Y + 1) - th;
    blit(strip, STRIP_W, CELL_H, out.buf, out.w, out.h, f * CELL_W + dx, dy);
  }
  positiveFrames(strip, slug + ' strip');
  checkClean(strip, STRIP_W, CELL_H, slug + ' strip');
  await savePNG(strip, STRIP_W, CELL_H, rel('assets/sprites/sliced/' + slug + '-strip.png'));

  const bcell = keyCell(img, 10, r, 4);
  const bb = bboxOf(bcell.buf, bcell.w, bcell.h);
  const s = Math.min(BUST_FIT / bb.w, BUST_FIT / bb.h);
  const tw = Math.max(1, Math.round(bb.w * s)), th = Math.max(1, Math.round(bb.h * s));
  const bust = await scaleRegion(bcell, bb.x0, bb.y0, bb.w, bb.h, tw, th, 104);
  const canvas = blank(BUST, BUST);
  blit(canvas, BUST, BUST, bust.buf, bust.w, bust.h, Math.round(24 - bust.w / 2), BUST - 1 - bust.h);
  checkClean(canvas, BUST, BUST, slug + ' bust');
  await savePNG(canvas, BUST, BUST, rel('assets/sprites/sliced/' + slug + '-bust.png'));
  console.log('base ' + r + ': ' + slug + ' strip 192x64 + bust 48x48');
}

/* ------------------------------------------------------------ outfit overlay sheets */
async function sliceOutfitRow(img, sheetRows, r, slug, sheetTag) {
  const strip = blank(STRIP_W, CELL_H);
  for (let f = 0; f < FRAMES; f++) {
    const cell = keyCell(img, sheetRows, r, f);
    const lower = lowerBodyTop(cell);
    if (!lower) throw new Error('no outfit body in ' + slug + ' frame ' + f);
    const cx = cell.w / 2;
    const bodyH = lower.maxy - lower.miny + 1;
    const s = OUTFIT_BODY_H / bodyH;
    const bb = bboxOf(cell.buf, cell.w, cell.h);
    const tw = Math.max(1, Math.round(bb.w * s)), th = Math.max(1, Math.round(bb.h * s));
    const out = await scaleRegion(cell, bb.x0, bb.y0, bb.w, bb.h, tw, th, 104);
    const dx = Math.round(24 + (bb.x0 - cx) * s);
    /* the boots bottom of the scaled region sits on row 60 like the base feet */
    const dy = (BASE_FOOT_Y + 1) - th;
    blit(strip, STRIP_W, CELL_H, out.buf, out.w, out.h, f * CELL_W + dx, dy);
  }
  positiveFrames(strip, slug + ' strip');
  checkClean(strip, STRIP_W, CELL_H, slug + ' strip');
  await savePNG(strip, STRIP_W, CELL_H, rel('assets/sprites/sliced/' + slug + '-strip.png'));

  const bcell = keyCell(img, sheetRows, r, 4);
  const bb = bboxOf(bcell.buf, bcell.w, bcell.h);
  const s = Math.min(BUST_FIT / bb.w, BUST_FIT / bb.h);
  const tw = Math.max(1, Math.round(bb.w * s)), th = Math.max(1, Math.round(bb.h * s));
  const bust = await scaleRegion(bcell, bb.x0, bb.y0, bb.w, bb.h, tw, th, 104);
  const canvas = blank(BUST, BUST);
  blit(canvas, BUST, BUST, bust.buf, bust.w, bust.h, Math.round(24 - bust.w / 2), 1);
  checkClean(canvas, BUST, BUST, slug + ' bust');
  await savePNG(canvas, BUST, BUST, rel('assets/sprites/sliced/' + slug + '-bust.png'));
  console.log('outfit ' + sheetTag + ' row ' + r + ': ' + slug + ' strip 192x64 + bust 48x48');
}

async function main() {
  const baseImg = await loadRGB(rel(BASE_SHEET));
  if (baseImg.w !== 1512 || baseImg.h !== 2688) throw new Error('unexpected base sheet size ' + baseImg.w + 'x' + baseImg.h);
  for (let r = 0; r < 10; r++) await sliceBaseRow(baseImg, r, BASE_SLUGS[r]);
  for (let s = 0; s < OUTFIT_SHEETS.length; s++) {
    const sheet = OUTFIT_SHEETS[s];
    const img = await loadRGB(rel(sheet.file));
    if (img.w !== 2048 || img.h !== 2048) throw new Error('unexpected outfit sheet size ' + img.w + 'x' + img.h + ' in ' + sheet.file);
    for (let r = 0; r < 5; r++) await sliceOutfitRow(img, 5, r, sheet.slugs[r], s + 1);
  }
  console.log('pirate raster sheets -> assets/sprites/sliced/ + assets/cosmetics/');
}
main().catch((e) => { console.error(e); process.exit(1); });
