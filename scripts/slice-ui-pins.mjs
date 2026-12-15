/* Keg Lords — slice the 18-shield UI & Sea Chart pin atlas at crisp 48x48 per icon.
   Source: assets/ui-pins-source.JPG (18 shields on #ff00ff) -> assets/ui-pins.png (6x3 cells of 48x48, RGBA, keyed).
   De-fringe pass: thresholded alpha + 1px alpha edge erosion strips the dark JPEG halo around each shield,
   then a clean 1px warm ink outline, grounded shadow rows and despill keep pins sharp when zoomed / high-DPI. */
import { loadRGB, components, extractComp, resizeCrisp, blank, blit, savePNG, rel, despill } from './lib-raster.mjs';

export const PIN_IDS = [
  // row 1 — shops
  'tavern', 'shipwright', 'weaponsmith', 'outfitter', 'clothing', 'emporium',
  // row 2 — factions (+ the fortified harbour / vault shield)
  'treasure', 'skull', 'trade', 'anglers', 'reapers', 'vault',
  // row 3 — world / nav pins
  'larinna', 'grotto', 'naming', 'mooring', 'voyage', 'dig'
];
const CELL = 48, COLS = 6, ROWS = 3, SW = 40, SH = 44;
const INK = [20, 15, 12];

/* 1px alpha edge erosion: drop the outermost opaque ring (the JPEG halo ring) */
function erode1(buf, w, h) {
  const snap = new Uint8ClampedArray(buf);
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && snap[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; if (!snap[o + 3]) continue;
    if (!op(x - 1, y) || !op(x + 1, y) || !op(x, y - 1) || !op(x, y + 1)) buf[o + 3] = 0;
  }
  return buf;
}

/* De-fringe boundary pixels that still carry dark / grey JPEG halo: pull them from clean interior neighbours */
function defringe(buf, w, h) {
  const snap = new Uint8ClampedArray(buf);
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && snap[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; if (!snap[o + 3]) continue;
    const boundary = !op(x - 1, y) || !op(x + 1, y) || !op(x, y - 1) || !op(x, y + 1);
    if (!boundary) continue;
    let sr = 0, sg = 0, sb = 0, n = 0, l0 = 999;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const no = (ny * w + nx) * 4; if (!snap[no + 3]) continue;
      if (!op(nx - 1, ny) || !op(nx + 1, ny) || !op(nx, ny - 1) || !op(nx, ny + 1)) continue;
      sr += snap[no]; sg += snap[no + 1]; sb += snap[no + 2]; n++;
    }
    if (!n) continue;
    // a boundary pixel much darker than its clean interior ring is JPEG halo: copy the interior colour
    const l = 0.299 * snap[o] + 0.587 * snap[o + 1] + 0.114 * snap[o + 2];
    const ilum = 0.299 * (sr / n) + 0.587 * (sg / n) + 0.114 * (sb / n);
    if (l + 18 < ilum) { buf[o] = sr / n; buf[o + 1] = sg / n; buf[o + 2] = sb / n; }
  }
  return buf;
}

async function main() {
  const src = rel('assets/ui-pins-source.JPG');
  const img = await loadRGB(src);
  const comps = components(img.d, img.w, img.h, 40000).sort((a, b) => (a.y0 < 500 ? 0 : a.y0 < 1000 ? 1 : 2) - (b.y0 < 500 ? 0 : b.y0 < 1000 ? 1 : 2) || a.x0 - b.x0);
  if (comps.length !== 18) throw new Error('expected 18 shield components, got ' + comps.length);
  const atlas = blank(CELL * COLS, CELL * ROWS);
  for (let i = 0; i < comps.length; i++) {
    const crop = extractComp(img, comps[i], 2);
    const small = await resizeCrisp(crop.buf, crop.w, crop.h, SW, SH, 'contain', 128);
    // centre inside the 48x48 cell, leaving the bottom rows for the outline foot + grounded shadow
    const ox = Math.round((CELL - small.w) / 2) + 1, oy = 1;
    const cell = blank(CELL, CELL);
    blit(cell, CELL, CELL, small.buf, small.w, small.h, ox, oy);
    // 1px alpha edge erosion + de-fringe: strip dark JPEG halos from the shield silhouette
    erode1(cell, CELL, CELL);
    defringe(cell, CELL, CELL);
    despill(cell, CELL, CELL);
    // 1px crisp ink outline in the ring opened by the erosion
    const snap = new Uint8ClampedArray(cell);
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const o = (y * CELL + x) * 4; if (snap[o + 3]) continue;
      let edge = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= CELL || ny >= CELL) continue;
        if (snap[(ny * CELL + nx) * 4 + 3]) { edge = true; break; }
      }
      if (edge) { cell[o] = INK[0]; cell[o + 1] = INK[1]; cell[o + 2] = INK[2]; cell[o + 3] = 242; }
    }
    // grounded shadow on the bottom rows
    for (let y = 44; y < 48; y++) for (let x = 0; x < CELL; x++) {
      const dx = x - 23.5; const d = Math.abs(dx) / 17;
      if (d >= 1) continue;
      let a = y === 44 ? 84 : y === 45 ? 128 : y === 46 ? 150 : 120;
      a = Math.round(a * (1 - d * 0.65));
      const o = (y * CELL + x) * 4;
      if (cell[o + 3] > a) continue;
      cell[o] = 10; cell[o + 1] = 9; cell[o + 2] = 12; cell[o + 3] = a;
    }
    blit(atlas, CELL * COLS, CELL * ROWS, cell, CELL, CELL, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
  }
  const bad = await savePNG(atlas, CELL * COLS, CELL * ROWS, rel('assets/ui-pins.png'));
  console.log('ui-pins.png', CELL * COLS + 'x' + CELL * ROWS, '18 shields @48x48', 'magenta pixels:', bad);
  if (bad) throw new Error('magenta fringe left in ui-pins.png');
}
main().catch(e => { console.error(e); process.exit(1); });
