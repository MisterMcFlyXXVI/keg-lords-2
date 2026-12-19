#!/usr/bin/env node
/* Keg Lords — rebuild every painted ground at its native resolution.
 *
 *   node scripts/rebuild-grounds.mjs                 (all folders with a source.*)
 *   node scripts/rebuild-grounds.mjs k11-sea-dog-tavern d10-golden-sands-outpost
 *   node scripts/rebuild-grounds.mjs --reef z11-molten-sands-fortress
 *   node scripts/rebuild-grounds.mjs --tight d10-golden-sands-outpost
 *   node scripts/rebuild-grounds.mjs --reef _shared
 *
 * No resize() call belongs in this file. ground.png is always written at the
 * exact source dimensions and checked before the file is accepted.
 *
 * For each map:
 *   1. key the painted sea from source.jpeg at FULL size (no downsample)
 *   2. write ground.png at exactly the source size
 *   3. if island.json still carries the old preview size, scale every
 *      hotspot / secret / ambience / spawn point to the native pixels
 *
 * The camera in js/island-diorama.js fits the painting on screen and lets the
 * player zoom to 1:1, so the art is never crushed again.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { keyOcean, keyOuterOcean, keySilhouetteOcean } from './lib/ocean-key.mjs';
import { SCENIC, ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES } from './lib/scenic-catalog.mjs';
import { gradePixels } from './lib/scenic-grade.mjs';
import { cleanTransparentPalettePng } from './lib/png-palette.mjs';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const water = { r: 11, g: 46, b: 64 };
const SOURCE_NAMES = ['source.jpeg', 'source.jpg', 'source.png', 'seapost-source.jpeg', 'seapost-source.jpg', 'seapost-source.png'];

function assertNativeSize(label, meta, w, h) {
  if (!meta || meta.width !== w || meta.height !== h) {
    throw new Error(label + ' is ' + (meta ? meta.width + 'x' + meta.height : 'missing') +
      ', expected native ' + w + 'x' + h + '; downsampling is forbidden');
  }
}

function scalePoints(json, sx, sy) {
  const move = function (p) {
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return;
    p.x = Math.round(p.x * sx);
    p.y = Math.round(p.y * sy);
  };
  (json.hotspots || []).forEach(move);
  (json.secrets || []).forEach(move);
  (json.ambience || []).forEach(move);
  if (json.spawn) move(json.spawn);
}

async function processMap(dirName, reef, tight) {
  const dir = path.join(MAPS, dirName);
  const sourceName = SOURCE_NAMES.find(function (f) { return fs.existsSync(path.join(dir, f)); });
  if (!sourceName) { console.log('[SKIP] ' + dirName + ' (no source.*)'); return null; }
  const src = path.join(dir, sourceName);
  const shared = sourceName.indexOf('seapost-source') === 0;
  const outName = shared ? 'seapost-ground.png' : 'ground.png';

  const meta = await sharp(src).metadata();
  const w = meta.width, h = meta.height;
  const raw = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (raw.info.width !== w || raw.info.height !== h) throw new Error('raw size mismatch');

  const px = new Uint8Array(raw.data);
  const opts = { water };
  const row = SCENIC.concat(ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES).find(function (q) { return q.slug === dirName; });
  if (row && row.keyBg) { opts.bg = row.keyBg; opts.bgTol = row.keyTol || 55; }
  if (row && row.keyMode === 'silhouette') { opts.silhouette = true; opts.minLand = row.minLand || 300; opts.silClose = row.silClose || 4; opts.topClean = row.keyTopClean || 0; }
  if (shared) opts.edgeFade = 0.10;
  if (tight && !shared) opts.reefBand = 0.008;
  const key = opts.silhouette
    ? keySilhouetteOcean(px, w, h, opts)
    : (reef || tight || shared)
      ? keyOuterOcean(px, w, h, opts)
      : keyOcean(px, w, h, opts);
  gradePixels(px, w, h, row && row.grade);
  const out = path.join(dir, outName);
  const tmp = out + '.tmp-' + process.pid;
  await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true })
    .toFile(tmp);
  fs.renameSync(tmp, out);
  cleanTransparentPalettePng(out);
  assertNativeSize(outName, await sharp(out).metadata(), w, h);

  /* keep calibrated points on the same part of the painting */
  const jsonPath = path.join(dir, 'island.json');
  let moved = 0;
  if (fs.existsSync(jsonPath)) {
    const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    if (json.w !== w || json.h !== h) {
      const sx = w / (json.w || w), sy = h / (json.h || h);
      scalePoints(json, sx, sy);
      moved = (json.hotspots || []).length + (json.secrets || []).length + (json.ambience || []).length;
    }
    json.w = w; json.h = h;
    fs.writeFileSync(jsonPath, JSON.stringify(json, null, 2) + '\n');
  }

  const size = (fs.statSync(out).size / 1048576).toFixed(1);
  console.log('[OK] ' + dirName + ' ' + w + 'x' + h +
    '  ocean ' + (key.keyed / key.total * 100).toFixed(1) + '%' +
    '  feather ' + key.feathered +
    (key.labels ? '  labels ' + key.labels : '') +
    '  ' + outName + ' ' + size + ' MB' + (moved ? '  moved ' + moved + ' points' : ''));
  return { dirName, w, h, key, bytes: fs.statSync(out).size };
}

async function main() {
  const argv = process.argv.slice(2);
  const reef = argv.indexOf('--reef') !== -1;
  const tight = argv.indexOf('--tight') !== -1;
  const args = argv.filter(function (a) { return a !== '--reef' && a !== '--tight'; });
  const dirs = args.length ? args
    : fs.readdirSync(MAPS, { withFileTypes: true })
      .filter(function (e) {
        return e.isDirectory() && SOURCE_NAMES.some(function (f) {
          return fs.existsSync(path.join(MAPS, e.name, f));
        });
      })
      .map(function (e) { return e.name; })
      .sort();
  let ok = 0;
  for (const d of dirs) {
    try { if (await processMap(d, reef, tight)) ok++; }
    catch (e) { process.exitCode = 1; console.error('[FAIL] ' + d + ': ' + (e && e.message ? e.message : e)); }
  }
  console.log('[DONE] ' + ok + ' / ' + dirs.length + ' grounds rebuilt at native size.');
}

main().catch(function (e) { console.error(e); process.exit(1); });
