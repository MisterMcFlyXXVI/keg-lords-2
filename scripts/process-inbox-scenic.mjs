#!/usr/bin/env node
/* Keg Lords — scenic batch sweeper.
 *
 *   node scripts/process-inbox-scenic.mjs
 *
 * Routes every uploaded painting to maps/<grid>-<slug>/source.jpeg and a
 * full-resolution, reef-safe alpha-keyed ground.png. The single seapost
 * painting becomes maps/_shared/seapost-source.jpeg + seapost-ground.png.
 * Inbox files are deleted only after both outputs exist.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { keyOuterOcean, keySilhouetteOcean } from './lib/ocean-key.mjs';
import { gradePixels } from './lib/scenic-grade.mjs';
import { cleanTransparentPalettePng } from './lib/png-palette.mjs';
import { SCENIC, ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES } from './lib/scenic-catalog.mjs';

const ROWS = SCENIC.concat(ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES);

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const INBOX = path.join(MAPS, '_inbox');
const SHARED = path.join(MAPS, '_shared');
const WATER = { r: 11, g: 46, b: 64 };

function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }

/* Hard guard: every ground.png must stay at the exact source size. No
 * resize() call belongs in this file or in the inbox/rebuild processors. */
function assertNativeSize(label, meta, w, h) {
  if (!meta || meta.width !== w || meta.height !== h) {
    throw new Error(label + ' is ' + (meta ? meta.width + 'x' + meta.height : 'missing') +
      ', expected native ' + w + 'x' + h + '; downsampling is forbidden');
  }
}

async function writeArt(srcPath, outDir, opts) {
  ensureDir(outDir);
  const srcTmp = path.join(outDir, 'source.jpeg.tmp-' + process.pid);
  await sharp(srcPath).rotate().jpeg({ quality: 92 }).toFile(srcTmp);
  fs.renameSync(srcTmp, path.join(outDir, 'source.jpeg'));

  const source = path.join(outDir, 'source.jpeg');
  const meta = await sharp(source).metadata();
  const w = meta.width, h = meta.height;
  if (!w || !h) throw new Error('image has no size');
  const raw = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (raw.info.width !== w || raw.info.height !== h) throw new Error('raw size mismatch');
  const px = new Uint8Array(raw.data);
  const o = Object.assign({ water: WATER }, opts || {});
  const key = o.silhouette ? keySilhouetteOcean(px, w, h, o) : keyOuterOcean(px, w, h, o);
  gradePixels(px, w, h, o.grade);
  const out = path.join(outDir, 'ground.png');
  const tmp = out + '.tmp-' + process.pid;
  await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true })
    .toFile(tmp);
  fs.renameSync(tmp, out);
  cleanTransparentPalettePng(out);
  assertNativeSize('ground.png', await sharp(out).metadata(), w, h);
  return { w, h, key, bytes: fs.statSync(out).size };
}

/* A new chart always ships with its data contract: keyed ground.png + island.json.
 * Existing authored hotspots and secrets are never overwritten. */
function writeIslandScaffold(outDir, isl, w, h) {
  const p = path.join(outDir, 'island.json');
  if (fs.existsSync(p)) return false;
  const data = {
    v: 1,
    slug: isl.slug,
    grid: isl.grid || '',
    name: (isl.name || isl.slug).toUpperCase(),
    saveId: isl.id || '',
    art: 'ground.png',
    w: w,
    h: h,
    water: '#123c53',
    spawn: { x: Math.round(w / 2), y: Math.round(h / 2) },
    hotspots: [],
    secrets: [],
    ambience: []
  };
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
  return true;
}

async function main() {
  ensureDir(INBOX);
  ensureDir(SHARED);
  const files = fs.readdirSync(INBOX, { withFileTypes: true })
    .filter(function (e) { return e.isFile() && /\.(jpe?g|png)$/i.test(e.name); })
    .map(function (e) { return e.name; });
  const byBase = {};
  files.forEach(function (f) { byBase[path.parse(f).name.toLowerCase()] = f; });

  let ok = 0, bad = 0;
  for (const isl of ROWS) {
    const file = byBase[isl.slug];
    if (!file) { console.log('[SKIP] ' + isl.slug + ' (no upload)'); continue; }
    try {
      const outDir = path.join(MAPS, isl.slug);
      const keyOpts = isl.keyBg ? { bg: isl.keyBg, bgTol: isl.keyTol || 55 }
        : isl.keyMode === 'silhouette' ? { silhouette: true, minLand: isl.minLand || 300, silClose: isl.silClose || 4, topClean: isl.keyTopClean || 0 } : undefined;
      const r = await writeArt(path.join(INBOX, file), outDir, Object.assign({ grade: isl.grade }, keyOpts));
      const scaffold = writeIslandScaffold(outDir, isl, r.w, r.h);
      fs.unlinkSync(path.join(INBOX, file));
      ok++;
      console.log('[OK] ' + file + ' -> maps/' + isl.slug + ' ' + r.w + 'x' + r.h +
        '  keyed ' + (r.key.keyed / r.key.total * 100).toFixed(1) + '%' +
        '  reef kept ' + r.key.keptReef + '  ' + (r.bytes / 1048576).toFixed(1) + ' MB' +
        (scaffold ? '  + island.json' : ''));
    } catch (e) {
      bad++; process.exitCode = 1;
      console.error('[FAIL] ' + file + ': ' + (e && e.message ? e.message : e));
    }
  }

  /* the Devil's Roar seaposts share one volcanic painting */
  const roarFile = byBase['roar-seapost-template'] || byBase['roar-seapost-source'];
  if (roarFile) {
    try {
      const r = await writeArt(path.join(INBOX, roarFile), SHARED, { edgeFade: 0.10 });
      fs.renameSync(path.join(SHARED, 'source.jpeg'), path.join(SHARED, 'roar-seapost-source.jpeg'));
      fs.renameSync(path.join(SHARED, 'ground.png'), path.join(SHARED, 'roar-seapost-ground.png'));
      fs.unlinkSync(path.join(INBOX, roarFile));
      ok++;
      console.log('[OK] ' + roarFile + ' -> maps/_shared/roar-seapost-ground.png ' + r.w + 'x' + r.h +
        '  keyed ' + (r.key.keyed / r.key.total * 100).toFixed(1) + '%' +
        '  reef kept ' + r.key.keptReef + '  ' + (r.bytes / 1048576).toFixed(1) + ' MB');
    } catch (e) {
      bad++; process.exitCode = 1;
      console.error('[FAIL] ' + roarFile + ': ' + (e && e.message ? e.message : e));
    }
  } else {
    console.log('[SKIP] roar seapost painting (not in inbox)');
  }

  const seaFile = byBase['seapost-source'] || byBase['seapost-template'];
  if (seaFile) {
    try {
      const r = await writeArt(path.join(INBOX, seaFile), SHARED, { edgeFade: 0.10 });
      fs.renameSync(path.join(SHARED, 'source.jpeg'), path.join(SHARED, 'seapost-source.jpeg'));
      fs.renameSync(path.join(SHARED, 'ground.png'), path.join(SHARED, 'seapost-ground.png'));
      fs.unlinkSync(path.join(INBOX, seaFile));
      ok++;
      console.log('[OK] ' + seaFile + ' -> maps/_shared/seapost-ground.png ' + r.w + 'x' + r.h +
        '  keyed ' + (r.key.keyed / r.key.total * 100).toFixed(1) + '%' +
        '  reef kept ' + r.key.keptReef + '  ' + (r.bytes / 1048576).toFixed(1) + ' MB');
    } catch (e) {
      bad++; process.exitCode = 1;
      console.error('[FAIL] ' + seaFile + ': ' + (e && e.message ? e.message : e));
    }
  } else {
    console.log('[SKIP] seapost painting (not in inbox)');
  }

  console.log('[DONE] ' + ok + ' processed, ' + bad + ' failed.');
}

main().catch(function (e) { console.error(e); process.exit(1); });
