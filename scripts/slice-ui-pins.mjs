/* Keg Lords — slice the 18-shield UI & Sea Chart pin atlas.
   Source: assets/ui-pins-source.JPG (18 shields on #ff00ff) -> assets/ui-pins.png (6x3 cells of 24x24, RGBA, keyed). */
import { loadRGB, components, extractComp, resizeCrisp, blank, blit, savePNG, rel, despill } from './lib-raster.mjs';

export const PIN_IDS = [
  // row 1 — shops
  'tavern', 'shipwright', 'weaponsmith', 'outfitter', 'clothing', 'emporium',
  // row 2 — factions (+ the fortified harbour / vault shield)
  'treasure', 'skull', 'trade', 'anglers', 'reapers', 'vault',
  // row 3 — world / nav pins
  'larinna', 'grotto', 'naming', 'mooring', 'voyage', 'dig'
];
const CELL = 24, COLS = 6, ROWS = 3, SW = 20, SH = 22;

async function main() {
  const src = rel('assets/ui-pins-source.JPG');
  const img = await loadRGB(src);
  const comps = components(img.d, img.w, img.h, 40000).sort((a, b) => (a.y0 < 500 ? 0 : a.y0 < 1000 ? 1 : 2) - (b.y0 < 500 ? 0 : b.y0 < 1000 ? 1 : 2) || a.x0 - b.x0);
  if (comps.length !== 18) throw new Error('expected 18 shield components, got ' + comps.length);
  const atlas = blank(CELL * COLS, CELL * ROWS);
  for (let i = 0; i < comps.length; i++) {
    const crop = extractComp(img, comps[i], 2);
    const small = await resizeCrisp(crop.buf, crop.w, crop.h, SW, SH, 'contain', 96);
    // centre inside a 24x24 cell, leaving the last two rows for the outline foot + grounded shadow
    const ox = Math.round((CELL - small.w) / 2), oy = 0;
    const cell = blank(CELL, CELL);
    blit(cell, CELL, CELL, small.buf, small.w, small.h, ox, oy);
    // 1px dark outline around the shield silhouette (keeps the icon readable on bright sea / parchment)
    const snap = new Uint8ClampedArray(cell);
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const o = (y * CELL + x) * 4; if (snap[o + 3]) continue;
      let edge = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= CELL || ny >= CELL) continue;
        if (snap[(ny * CELL + nx) * 4 + 3]) { edge = true; break; }
      }
      if (edge) { cell[o] = 14; cell[o + 1] = 11; cell[o + 2] = 10; cell[o + 3] = 240; }
    }
    // grounded shadow on the bottom rows
    for (let y = 22; y < 24; y++) for (let x = 0; x < CELL; x++) {
      const dx = x - 11.5; const d = Math.abs(dx) / 8.5;
      if (d >= 1) continue;
      let a = y === 22 ? 96 : 150; a = Math.round(a * (1 - d * 0.65));
      const o = (y * CELL + x) * 4;
      if (cell[o + 3] > a) continue;
      cell[o] = 10; cell[o + 1] = 9; cell[o + 2] = 12; cell[o + 3] = a;
    }
    despill(cell, CELL, CELL);
    blit(atlas, CELL * COLS, CELL * ROWS, cell, CELL, CELL, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
  }
  const bad = await savePNG(atlas, CELL * COLS, CELL * ROWS, rel('assets/ui-pins.png'));
  console.log('ui-pins.png', CELL * COLS + 'x' + CELL * ROWS, '18 shields', 'magenta pixels:', bad);
  if (bad) throw new Error('magenta fringe left in ui-pins.png');
}
main().catch(e => { console.error(e); process.exit(1); });
