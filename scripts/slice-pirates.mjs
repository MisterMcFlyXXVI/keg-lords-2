/* Keg Lords — slice the uploaded raster pirate sheets into 48x64 sprite strips + 48x48 busts.
   Sources (2304x1728, #ff00ff chroma backing, 460x288 grid cells, 6 rows):
     assets/sprites/pirate-bases-source.JPG    -> assets/sprites/sliced/<base>-strip.png (192x64) + <base>-bust.png (48x48)
     assets/sprites/pirate-outfits-source.JPG  -> assets/sprites/sliced/<outfit>-strip.png (192x64) + <outfit>-bust.png (48x48)
   Every output is chroma-keyed to alpha 0, edge-defringed (1px boundary spill copy from clean interior pixels),
   resampled with hard alpha + despill and packed on a shared 48x64 cell grid (bottom baseline y=61, centre x=24).
   Row r on the outfit sheet matches row r of the base sheet, so base + outfit rows share one transform. */
import sharp from 'sharp';
import { loadRGB, isMag, isSpill, blank, blit, savePNG, rel, despill, countMagenta } from './lib-raster.mjs';

export const BASE_SLUGS = ['lean-deckhand', 'burly-cooper', 'weathered-seadog', 'tall-lookout', 'stout-rigger', 'scrappy-castaway'];
export const OUTFIT_SLUGS = ['bilge-rat-rust', 'bilge-rat-moss', 'admiral-navy', 'admiral-ivory', 'seadog-crimson', 'seadog-midnight'];

const CELL_W = 48, CELL_H = 64, FRAMES = 4, STRIP_W = CELL_W * FRAMES;
const GRID_W = 460, GRID_H = 288, COL_CENTER = 230;
const BUST_X = 1934, BUST_SIZE = 288, BUST_OUT = 48;
const FIT_W = 44, FIT_H = 57, BASE_Y = 61;

/* Crop a 460x288 grid cell, key out the magenta backing and run a 1px edge-defringe pass. */
function cropCell(img, ox, oy, w, h) {
  const buf = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = ((oy + y) * img.w + ox + x) * 3, o = (y * w + x) * 4;
    const r = img.d[si], g = img.d[si + 1], b = img.d[si + 2];
    if (isMag(r, g, b)) continue;
    buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
  }
  defringeEdges(buf, w, h);
  // drop isolated specks left by JPEG noise on the magenta field
  const snap = new Uint8ClampedArray(buf);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const o = (y * w + x) * 4; if (!snap[o + 3]) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && snap[((y + dy) * w + x + dx) * 4 + 3]) n++;
    if (n === 0) buf[o + 3] = 0;
  }
  return { buf, w, h };
}

function isPinkish(r, g, b) {
  /* chroma-key spill adds both red and blue to whatever the edge pixel already was */
  return (r - g > 16 && b - g > 8 && Math.min(r, b) > 48) ||
    (r - g > 30 && b - g > 4 && Math.abs(r - b) < 95) ||
    isSpill(r, g, b);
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
        if (isPinkish(r, g, b)) {
          if (an > 0) { buf[o] = Math.round(ar / an); buf[o + 1] = Math.round(ag / an); buf[o + 2] = Math.round(ab / an); }
          buf[o] = Math.min(buf[o], buf[o + 1] + 18); buf[o + 2] = Math.min(buf[o + 2], buf[o + 1] + 12);
        }
      }
    }
  }
  despillPink(buf, w, h);
}

function despillPink(buf, w, h) {
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    const pink = isPinkish(r, g, b) && b - g > 12 && Math.abs(r - b) < 100 && r < 235 && g < 190;
    if (!pink) continue;
    const excess = Math.min(r - g, b - g) - 8;
    if (excess > 0) {
      buf[o] = Math.max(g + 6, r - Math.round(excess * 0.7));
      buf[o + 2] = Math.max(g + 4, b - Math.round(excess * 0.85));
    }
  }
}

function bboxOf(buf, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!buf[(y * w + x) * 4 + 3]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/* Hard-alpha lanczos3 downscale that keeps straight edges crisp and strips leftover colour spill. */
async function scaleCrisp(buf, w, h, tw, th, alphaMin = 108) {
  tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
  const { data, info } = await sharp(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength), { raw: { width: w, height: h, channels: 4 } })
    .resize(tw, th, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const out = blank(tw, th);
  for (let i = 0; i < tw * th; i++) {
    const o = i * 4;
    if (data[o + 3] >= alphaMin) {
      out[o] = data[o]; out[o + 1] = data[o + 1]; out[o + 2] = data[o + 2]; out[o + 3] = 255;
    }
  }
  defringeEdges(out, tw, th);
  despill(out, tw, th);
  return { buf: out, w: tw, h: th };
}

function killPurpleKey(buf, w, h) {
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    const purple = r - g > 14 && b - g > 12 && Math.abs(r - b) < 50;
    if (purple && r < 150 && b < 150 && g < 110) { buf[o + 3] = 0; continue; }
    if (r - g > 22 && b - g > 18 && Math.abs(r - b) < 55 && g < 170) {
      buf[o] = Math.min(r, g + 20); buf[o + 2] = Math.min(b, g + 16);
    }
  }
  /* final ring pass: any leftover pink at a silhouette edge is neutralised or copied from clean interior */
  defringeEdges(buf, w, h);
}

function checkNoMagenta(buf, w, h, label) {
  killPurpleKey(buf, w, h);
  const bad = countMagenta(buf, w, h);
  if (bad) throw new Error(bad + ' magenta pixels left in ' + label);
}

async function sliceSheetRow(baseImg, outfitImg, r) {
  const rowY = r * GRID_H;
  const jobs = [];
  for (let c = 0; c < FRAMES; c++) {
    jobs.push({ sheet: 'base', col: c, cell: cropCell(baseImg, c * GRID_W, rowY, GRID_W, GRID_H) });
    jobs.push({ sheet: 'outfit', col: c, cell: cropCell(outfitImg, c * GRID_W, rowY, GRID_W, GRID_H) });
  }
  jobs.forEach((j) => { j.bb = bboxOf(j.cell.buf, j.cell.w, j.cell.h); });
  const bbs = jobs.map((j) => j.bb);
  const minDx = Math.min.apply(null, bbs.map((b) => b.x0 - COL_CENTER));
  const maxDx = Math.max.apply(null, bbs.map((b) => b.x1 - COL_CENTER));
  const minY = Math.min.apply(null, bbs.map((b) => b.y0));
  const maxY = Math.max.apply(null, bbs.map((b) => b.y1));
  const spanW = maxDx - minDx + 1, spanH = maxY - minY + 1;
  const s = Math.min(FIT_W / spanW, FIT_H / spanH);

  const strips = { base: blank(STRIP_W, CELL_H), outfit: blank(STRIP_W, CELL_H) };
  for (const j of jobs) {
    const b = j.bb;
    const sw = Math.max(1, Math.round(b.w * s)), sh = Math.max(1, Math.round(b.h * s));
    const crop = blank(b.w, b.h);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const so = ((b.y0 + y) * j.cell.w + b.x0 + x) * 4, dofs = (y * b.w + x) * 4;
      crop[dofs] = j.cell.buf[so]; crop[dofs + 1] = j.cell.buf[so + 1]; crop[dofs + 2] = j.cell.buf[so + 2]; crop[dofs + 3] = j.cell.buf[so + 3];
    }
    const small = await scaleCrisp(crop, b.w, b.h, sw, sh, 104);
    const outX = Math.round(CELL_W / 2 - (spanW * s) / 2 + (b.x0 - (COL_CENTER + minDx)) * s);
    const outY = Math.round(BASE_Y - spanH * s + (b.y0 - minY) * s);
    blit(strips[j.sheet], STRIP_W, CELL_H, small.buf, small.w, small.h, j.col * CELL_W + outX, outY);
  }
  for (const kind of ['base', 'outfit']) {
    descaleMagentaCheck(strips[kind], STRIP_W, CELL_H, kind + ' row ' + r);
    const slug = kind === 'base' ? BASE_SLUGS[r] : OUTFIT_SLUGS[r];
    await savePNG(strips[kind], STRIP_W, CELL_H, rel('assets/sprites/sliced/' + slug + '-strip.png'));
  }
}

function descaleMagentaCheck(buf, w, h, label) {
  checkNoMagenta(buf, w, h, label);
}

/* 288x288 dialogue bust cell (right-hand column, same x window on both sheets) -> 48x48 overlay. */
async function sliceBustRow(baseImg, outfitImg, r) {
  const rowY = r * GRID_H;
  for (const kind of ['base', 'outfit']) {
    const img = kind === 'base' ? baseImg : outfitImg;
    const cell = cropCell(img, BUST_X, rowY, BUST_SIZE, BUST_SIZE);
    const small = await scaleCrisp(cell.buf, BUST_SIZE, BUST_SIZE, BUST_OUT, BUST_OUT, 96);
    defringeEdges(small.buf, BUST_OUT, BUST_OUT);
    despill(small.buf, BUST_OUT, BUST_OUT);
    checkNoMagenta(small.buf, BUST_OUT, BUST_OUT, kind + ' bust ' + r);
    const slug = kind === 'base' ? BASE_SLUGS[r] : OUTFIT_SLUGS[r];
    await savePNG(small.buf, BUST_OUT, BUST_OUT, rel('assets/sprites/sliced/' + slug + '-bust.png'));
  }
}

async function main() {
  const baseImg = await loadRGB(rel('assets/sprites/pirate-bases-source.JPG'));
  const outfitImg = await loadRGB(rel('assets/sprites/pirate-outfits-source.JPG'));
  if (baseImg.w !== 2304 || baseImg.h !== 1728 || outfitImg.w !== 2304 || outfitImg.h !== 1728) {
    throw new Error('unexpected source sheet size ' + baseImg.w + 'x' + baseImg.h + ' / ' + outfitImg.w + 'x' + outfitImg.h);
  }
  for (let r = 0; r < 6; r++) {
    await sliceSheetRow(baseImg, outfitImg, r);
    await sliceBustRow(baseImg, outfitImg, r);
    console.log('sliced row ' + r + ': ' + BASE_SLUGS[r] + ' + ' + OUTFIT_SLUGS[r] + ' (strip 192x64, bust 48x48)');
  }
  console.log('pirate raster sheets -> assets/sprites/sliced/');
}
main().catch((e) => { console.error(e); process.exit(1); });
