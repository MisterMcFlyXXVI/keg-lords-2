#!/usr/bin/env node
/* Keg Lords — zero RGB on fully transparent pixels of map and monster PNGs.
 *
 *   node scripts/clean-alpha-rgb.mjs
 *
 * Indexed palette PNGs: only PLTE RGB bytes for tRNS alpha 0 entries change.
 * tRNS, alpha values, semi-transparent fringe and IDAT image data are kept.
 * Truecolor RGBA PNGs (generated monster sheets): RGB under alpha 0 is zeroed
 * and re-encoded only when dirty; clean files stay byte-identical.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { cleanTransparentPalettePng } from './lib/png-palette.mjs';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const MONSTERS = path.join(ROOT, 'assets', 'monsters');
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
/* generated monster/horizon sheets also get the zero-RGB transparent pass */
if (fs.existsSync(MONSTERS)) {
  for (const name of fs.readdirSync(MONSTERS).sort()) {
    if (name.endsWith('.png')) files.push(path.join(MONSTERS, name));
  }
}

async function cleanRgbaPng(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let dirty = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0 && (data[i] || data[i + 1] || data[i + 2])) {
      data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; dirty++;
    }
  }
  if (!dirty) return { changed: false, entries: 0 };
  const tmp = file + '.tmp-' + process.pid;
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 }).toFile(tmp);
  fs.renameSync(tmp, file);
  return { changed: true, entries: dirty };
}

let changed = 0, entries = 0, skipped = 0;
for (const file of files) {
  try {
    const r = cleanTransparentPalettePng(file);
    if (r.changed) changed++;
    entries += r.entries || 0;
    if (r.skipped === 'not an indexed palette PNG') {
      const rr = await cleanRgbaPng(file);
      if (rr.changed) { changed++; entries += rr.entries; }
    } else if (r.skipped) {
      skipped++; console.log('[SKIP] ' + path.relative(ROOT, file) + ': ' + r.skipped);
    }
  } catch (e) {
    console.error('[FAIL] ' + path.relative(ROOT, file) + ': ' + (e && e.message ? e.message : e));
    process.exitCode = 1;
  }
}
console.log('[OK] checked ' + files.length + ' map/monster PNGs; patched ' + changed +
  ' transparent slots/pixels (' + entries + ' fully transparent entries); skipped ' + skipped + '.');
