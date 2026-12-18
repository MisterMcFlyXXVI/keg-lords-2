#!/usr/bin/env node
/* Keg Lords — zero RGB on fully transparent palette slots of every map PNG.
 *
 *   node scripts/clean-alpha-rgb.mjs
 *
 * Safe by construction: only PLTE RGB bytes for tRNS alpha 0 entries change.
 * tRNS, alpha values, semi-transparent fringe and IDAT image data are kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import { cleanTransparentPalettePng } from './lib/png-palette.mjs';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const files = [];
for (const entry of fs.readdirSync(MAPS, { withFileTypes: true }).sort(function (a, b) { return a.name.localeCompare(b.name); })) {
  if (!entry.isDirectory() || entry.name === '_inbox') continue;
  if (entry.name === '_shared') {
    for (const name of fs.readdirSync(path.join(MAPS, '_shared')).sort()) {
      if (name.endsWith('-ground.png')) files.push(path.join(MAPS, '_shared', name));
    }
    continue;
  }
  const ground = path.join(MAPS, entry.name, 'ground.png');
  if (fs.existsSync(ground)) files.push(ground);
}

let changed = 0, entries = 0, skipped = 0;
for (const file of files) {
  try {
    const r = cleanTransparentPalettePng(file);
    if (r.changed) changed++;
    entries += r.entries || 0;
    if (r.skipped) { skipped++; console.log('[SKIP] ' + path.relative(ROOT, file) + ': ' + r.skipped); }
  } catch (e) {
    console.error('[FAIL] ' + path.relative(ROOT, file) + ': ' + (e && e.message ? e.message : e));
    process.exitCode = 1;
  }
}
console.log('[OK] checked ' + files.length + ' map PNGs; patched ' + changed +
  ' transparent palette slots (' + entries + ' fully transparent entries); skipped ' + skipped + '.');
