/* Keg Lords — shared pixel-slicing helpers for the raster art sheets.
   All sheet sources sit on a #ff00ff chroma-key; every output PNG is keyed to alpha=0 with zero magenta pixels. */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

export async function loadRGB(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 3) {
    // normalise exotic inputs to RGB
    const out = await sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    return { d: out.data, w: out.info.width, h: out.info.height };
  }
  return { d: data, w: info.width, h: info.height };
}

/* Pure chroma-key magenta (also catches interior gaps inside rigging / wheels). */
export function isMag(r, g, b) {
  return r > 165 && b > 155 && g < 130 && r - g > 70 && b - g > 60;
}
/* Fringe-tolerant magenta test, used only for flood-filling the sheet background. */
export function isMagLoose(r, g, b) {
  return r > 125 && b > 115 && g < 140 && r - g > 38 && b - g > 30;
}

/* Connected components of non-magenta pixels, 4-connected. */
export function components(d, w, h, minArea = 2000) {
  const total = w * h;
  const seen = new Uint8Array(total);
  const stack = new Int32Array(total);
  const out = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (seen[p]) continue;
      const r = d[p * 3], g = d[p * 3 + 1], b = d[p * 3 + 2];
      if (isMag(r, g, b)) { seen[p] = 1; continue; }
      let sp = 0; stack[sp++] = p; seen[p] = 1;
      const seed = p;
      let x0 = x, x1 = x, y0 = y, y1 = y, n = 0, sr = 0, sg = 0, sb = 0;
      while (sp > 0) {
        const q = stack[--sp];
        const qx = q % w, qy = (q / w) | 0;
        n++; sr += d[q * 3]; sg += d[q * 3 + 1]; sb += d[q * 3 + 2];
        if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
        if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
        if (qx > 0) { const k = q - 1; if (!seen[k]) { const rr = d[k * 3], gg = d[k * 3 + 1], bb = d[k * 3 + 2]; seen[k] = 1; if (!isMag(rr, gg, bb)) stack[sp++] = k; } }
        if (qx < w - 1) { const k = q + 1; if (!seen[k]) { const rr = d[k * 3], gg = d[k * 3 + 1], bb = d[k * 3 + 2]; seen[k] = 1; if (!isMag(rr, gg, bb)) stack[sp++] = k; } }
        if (qy > 0) { const k = q - w; if (!seen[k]) { const rr = d[k * 3], gg = d[k * 3 + 1], bb = d[k * 3 + 2]; seen[k] = 1; if (!isMag(rr, gg, bb)) stack[sp++] = k; } }
        if (qy < h - 1) { const k = q + w; if (!seen[k]) { const rr = d[k * 3], gg = d[k * 3 + 1], bb = d[k * 3 + 2]; seen[k] = 1; if (!isMag(rr, gg, bb)) stack[sp++] = k; } }
      }
      if (n >= minArea) out.push({ x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n, seed, rm: Math.round(sr / n), gm: Math.round(sg / n), bm: Math.round(sb / n) });
    }
  }
  return out;
}

export function isLabelComp(c) {
  // parchment name plates: short, wide, warm light beige
  return c.h <= 80 && c.w >= 120 && c.n >= 6000 && c.rm > 165 && c.gm > 120 && c.bm > 90;
}

/* Extract one component as RGBA with chroma-keyed background -> alpha 0 and de-spilled edges. */
export function extractComp(img, comp, pad = 2, strong = false) {
  const { d, w, h } = img;
  const X0 = Math.max(0, comp.x0 - pad), Y0 = Math.max(0, comp.y0 - pad);
  const X1 = Math.min(w - 1, comp.x1 + pad), Y1 = Math.min(h - 1, comp.y1 + pad);
  const cw = X1 - X0 + 1, ch = Y1 - Y0 + 1;
  // 1) exact component mask (BFS from seed)
  const inComp = new Uint8Array(cw * ch);
  const q = [comp.seed];
  inComp[(Math.floor(comp.seed / w) - Y0) * cw + (comp.seed % w - X0)] = 1;
  while (q.length) {
    const p = q.pop(); const px = p % w, py = (p / w) | 0;
    const nb = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1];
    for (const k of nb) {
      if (k < 0) continue;
      const kx = k % w, ky = (k / w) | 0;
      if (kx < X0 || kx > X1 || ky < Y0 || ky > Y1) continue;
      const li = (ky - Y0) * cw + (kx - X0);
      if (inComp[li]) continue;
      if (isMag(d[k * 3], d[k * 3 + 1], d[k * 3 + 2])) continue;
      inComp[li] = 1; q.push(k);
    }
  }
  const buf = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const li = y * cw + x;
    if (!inComp[li]) continue;
    const si = ((Y0 + y) * w + (X0 + x)) * 3;
    const o = li * 4;
    buf[o] = d[si]; buf[o + 1] = d[si + 1]; buf[o + 2] = d[si + 2]; buf[o + 3] = 255;
  }
  return { buf: despill(new Uint8ClampedArray(buf), cw, ch, strong), w: cw, h: ch };
}

/* Chroma-key bleed: both red and blue lifted together (magenta is r~b, so violet/blue art is left alone). */
export function isSpill(r, g, b) {
  return r - g > 34 && b - g > 26 && Math.abs(r - b) < 78 && Math.min(r, b) > 85 && g < 185;
}

/* Remove pink/magenta fringe: boundary pixels that still carry chroma-key bleed copy colour from clean neighbours. */
export function despill(buf, w, h, strong = false) {
  if (strong) {
    // hull rigging is thin rope that soaked up chroma-key magenta; neutralise the pink cast everywhere
    // (r~b required, so blue/violet water spray and ghost glows are left alone)
    for (let i = 0; i < w * h; i++) {
      const o = i * 4; if (!buf[o + 3]) continue;
      const r = buf[o], g = buf[o + 1], b = buf[o + 2];
      if (r - g > 30 && b - g > 22 && Math.abs(r - b) < 55 && Math.min(r, b) > 70) {
        buf[o] = Math.min(r, g + 26); buf[o + 2] = Math.min(b, g + 20);
      }
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    const src = new Uint8ClampedArray(buf);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (src[o + 3] === 0) continue;
      const r = src[o], g = src[o + 1], b = src[o + 2];
      if (!isSpill(r, g, b)) continue;
      // find touching background (within 1px)
      let touches = false;
      for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { touches = true; break; }
        if (src[(ny * w + nx) * 4 + 3] === 0) { touches = true; break; }
      }
      if (!touches) continue;
      // average clean opaque neighbours
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const no = (ny * w + nx) * 4;
        if (src[no + 3] === 0) continue;
        const nr = src[no], ng = src[no + 1], nb = src[no + 2];
        if (isSpill(nr, ng, nb)) continue;
        sr += nr; sg += ng; sb += nb; n++;
      }
      if (n > 0) { buf[o] = sr / n; buf[o + 1] = sg / n; buf[o + 2] = sb / n; }
      else { buf[o] = 36; buf[o + 1] = 26; buf[o + 2] = 22; }
    }
  }
  return buf;
}

/* Resize RGBA with lanczos3 then hard-threshold alpha for crisp GBA edges. Returns {buf,w,h}. */
export async function resizeCrisp(rgba, w, h, tw, th, fit = 'contain', alphaMin = 104) {
  let pipe = sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), { raw: { width: w, height: h, channels: 4 } });
  if (fit === 'contain') {
    pipe = pipe.resize({ width: tw, height: th, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' });
  } else {
    pipe = pipe.resize(tw, th, { fit: 'fill', kernel: 'lanczos3' });
  }
  const { data, info } = await pipe.raw().toBuffer({ resolveWithObject: true });
  const cw = info.width, ch = info.height;
  const out = new Uint8ClampedArray(cw * ch * 4);
  for (let i = 0; i < cw * ch; i++) {
    const o = i * 4;
    if (data[o + 3] >= alphaMin) {
      out[o] = data[o]; out[o + 1] = data[o + 1]; out[o + 2] = data[o + 2]; out[o + 3] = 255;
    }
  }
  despill(out, cw, ch);
  // drop any isolated single-pixel specks left by the alpha threshold
  for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
    const o = (y * cw + x) * 4;
    if (out[o + 3] === 0) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && out[((y + dy) * cw + x + dx) * 4 + 3]) n++;
    if (n === 0) out[o + 3] = 0;
  }
  return { buf: out, w: cw, h: ch };
}

export function blank(W, H) { return new Uint8ClampedArray(W * H * 4); }

/* Alpha-composite src onto dst at (x,y). */
export function blit(dst, DW, DH, src, SW, SH, x, y) {
  for (let sy = 0; sy < SH; sy++) {
    const dy = y + sy; if (dy < 0 || dy >= DH) continue;
    for (let sx = 0; sx < SW; sx++) {
      const dx = x + sx; if (dx < 0 || dx >= DW) continue;
      const so = (sy * SW + sx) * 4; const a = src[so + 3]; if (!a) continue;
      const dofs = (dy * DW + dx) * 4;
      if (a === 255 || dst[dofs + 3] === 0) {
        dst[dofs] = src[so]; dst[dofs + 1] = src[so + 1]; dst[dofs + 2] = src[so + 2]; dst[dofs + 3] = a;
      } else {
        const da = dst[dofs + 3] / 255, sa = a / 255, oa = sa + da * (1 - sa);
        dst[dofs] = (src[so] * sa + dst[dofs] * da * (1 - sa)) / oa;
        dst[dofs + 1] = (src[so + 1] * sa + dst[dofs + 1] * da * (1 - sa)) / oa;
        dst[dofs + 2] = (src[so + 2] * sa + dst[dofs + 2] * da * (1 - sa)) / oa;
        dst[dofs + 3] = Math.round(oa * 255);
      }
    }
  }
}

export function countMagenta(buf, w, h) {
  let bad = 0;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!buf[o + 3]) continue;
    const r = buf[o], g = buf[o + 1], b = buf[o + 2];
    if (r > 205 && b > 205 && g < 95 && Math.abs(r - b) < 40) bad++;
  }
  return bad;
}

export async function savePNG(buf, w, h, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength), { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 }).toFile(out);
  return countMagenta(buf, w, h);
}

export function rel(p) { return path.join(ROOT, p); }
