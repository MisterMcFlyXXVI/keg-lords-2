#!/usr/bin/env node
/* Keg Lords — maps/_inbox auto-sweeper.
 *
 *   node scripts/process-inbox.mjs
 *
 * Drop paintings named <grid>-<slug>.jpg|jpeg|png into maps/_inbox/.
 * Each one becomes:
 *   maps/<grid>-<slug>/source.jpeg
 *   maps/<grid>-<slug>/ground.png      (native size, painted sea keyed to alpha 0)
 *   maps/<grid>-<slug>/island.json     (scaffold for the diorama engine)
 * and is registered in worldMap.json when the grid is new.
 *
 * ground.png keeps the SOURCE resolution: the diorama camera fits it on the
 * 480x320 screen and zooms to 1:1, so no detail is ever thrown away here.
 * The inbox file is removed only after every output is written.
 * A bad file is reported and skipped; the other files still run.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { keyOuterOcean } from './lib/ocean-key.mjs';
import { cleanTransparentPalettePng } from './lib/png-palette.mjs';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const INBOX = path.join(MAPS, '_inbox');
const WORLD = path.join(ROOT, 'worldMap.json');
const NAME_RE = /^([A-Z]-?\d{1,2})-(.+)\.(jpe?g|png)$/i;
const WATER = { r: 11, g: 46, b: 64 };
/* Outposts have tight painted edges, not a wide reef shelf. */
const OUTPOST_GRIDS = new Set(['F-7', 'D-10', 'J-18', 'Q-17', 'R-8', 'M-8', 'V-17', 'K-11']);

function log(s) { console.log(s); }
function fail(s) { console.error(s); }

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

/* Hard guard: every ground.png must stay at the exact source size. No
 * resize() call belongs in this file or in the scenic/rebuild processors. */
function assertNativeSize(label, meta, w, h) {
  if (!meta || meta.width !== w || meta.height !== h) {
    throw new Error(label + ' is ' + (meta ? meta.width + 'x' + meta.height : 'missing') +
      ', expected native ' + w + 'x' + h + '; downsampling is forbidden');
  }
}

function atomicJson(file, obj) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function titleCase(slug) {
  return slug.split('-').filter(Boolean).map(function (w) {
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

async function processOne(file) {
  const match = file.match(NAME_RE);
  if (!match) return { skipped: true };
  let grid = match[1].toUpperCase();
  if (!grid.includes('-')) grid = grid.charAt(0) + '-' + grid.slice(1);   /* K11 -> K-11 */
  const slug = match[2].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) throw new Error('empty slug after normalisation');

  /* existing folders use k11-slug, d10-slug, ... (no hyphen in the grid) */
  const dirName = grid.toLowerCase().replace(/-/g, '') + '-' + slug;
  const outDir = path.join(MAPS, dirName);
  const srcPath = path.join(INBOX, file);
  const artPath = path.join(outDir, 'ground.png');
  const islandPath = path.join(outDir, 'island.json');
  ensureDir(outDir);

  /* 1. source.jpeg */
  const sourceTmp = path.join(outDir, 'source.jpeg.tmp-' + process.pid);
  await sharp(srcPath).rotate().jpeg({ quality: 92 }).toFile(sourceTmp);
  fs.renameSync(sourceTmp, path.join(outDir, 'source.jpeg'));

  /* 2. ground.png at native source size, ocean keyed with the shared keyer */
  const meta = await sharp(path.join(outDir, 'source.jpeg')).metadata();
  const w = meta.width, h = meta.height;
  if (!w || !h) throw new Error('image has no size');
  const raw = await sharp(path.join(outDir, 'source.jpeg')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = new Uint8Array(raw.data), info = raw.info;
  if (info.width !== w || info.height !== h) throw new Error('raw size mismatch');
  const keyOpts = { water: WATER };
  if (OUTPOST_GRIDS.has(grid) || /-outpost$/.test(slug)) keyOpts.reefBand = 0.008;
  const key = keyOuterOcean(px, w, h, keyOpts);
  const groundTmp = path.join(outDir, 'ground.png.tmp-' + process.pid);
  await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true })
    .toFile(groundTmp);
  fs.renameSync(groundTmp, artPath);
  cleanTransparentPalettePng(artPath);
  assertNativeSize('ground.png', await sharp(artPath).metadata(), w, h);

  /* 3. worldMap metadata (the grid key is the source of truth) */
  let wm = {};
  if (fs.existsSync(WORLD)) {
    try { wm = JSON.parse(fs.readFileSync(WORLD, 'utf8')); }
    catch (e) { throw new Error('worldMap.json is not valid JSON: ' + e.message); }
  }
  const gridMeta = wm[grid] || null;

  /* 4. island.json — keep a calibrated file if one is already there.
   *    Points are native ground.png pixels, so the scaffold already matches. */
  let kept = false;
  if (fs.existsSync(islandPath)) {
    kept = true;
    const old = JSON.parse(fs.readFileSync(islandPath, 'utf8'));
    if (old.w !== w || old.h !== h) {
      const sx = w / (old.w || w), sy = h / (old.h || h);
      const move = function (p) {
        if (!p || typeof p.x !== 'number') return;
        p.x = Math.round(p.x * sx); p.y = Math.round(p.y * sy);
      };
      (old.hotspots || []).forEach(move);
      (old.secrets || []).forEach(move);
      (old.ambience || []).forEach(move);
      move(old.spawn);
      old.w = w; old.h = h;
      fs.writeFileSync(islandPath, JSON.stringify(old, null, 2) + '\n');
    }
  } else {
    const island = {
      slug: dirName,
      grid: grid,
      name: gridMeta && gridMeta.name ? gridMeta.name : slug.replace(/-/g, ' ').toUpperCase(),
      saveId: gridMeta && gridMeta.id ? gridMeta.id : slug,
      art: 'ground.png',
      w: w,
      h: h,
      water: '#0e3348',
      spawn: { x: Math.round(w / 2), y: Math.round(h / 2) },
      hotspots: [],
      secrets: [],
      ambience: []
    };
    const tmp = islandPath + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(island, null, 2) + '\n');
    fs.renameSync(tmp, islandPath);
  }

  /* 5. register a new grid; never overwrite existing metadata */
  let added = false;
  if (!wm[grid]) {
    wm[grid] = { id: slug, name: titleCase(slug), region: 'shore' };
    atomicJson(WORLD, wm);
    added = true;
  }

  /* 6. remove the inbox file only after every output exists */
  fs.unlinkSync(srcPath);

  return {
    skipped: false, grid: grid, slug: dirName, w: w, h: h,
    keyed: key.keyed, keptReef: key.keptReef, labels: key.labels,
    kept: kept, added: added
  };
}

async function main() {
  ensureDir(INBOX);
  const files = fs.readdirSync(INBOX, { withFileTypes: true })
    .filter(function (e) { return e.isFile() && NAME_RE.test(e.name); })
    .map(function (e) { return e.name; })
    .sort();

  if (!files.length) {
    log('[INBOX] maps/_inbox is empty. Nothing to do.');
    return;
  }

  let ok = 0, bad = 0;
  for (const file of files) {
    try {
      const r = await processOne(file);
      if (r.skipped) { log('[SKIP] ' + file + ' (not grid-slug.jpg|jpeg|png)'); continue; }
      ok++;
      log('[OK] ' + file + ' -> maps/' + r.slug + ' (' + r.w + 'x' + r.h + ', ' +
        r.keyed + ' sea px keyed, ' + r.keptReef + ' reef px kept' +
        (r.labels ? ', ' + r.labels + ' title px dropped' : '') + ')' +
        (r.kept ? ' [kept existing island.json]' : '') +
        (r.added ? ' [registered ' + r.grid + ' in worldMap.json]' : ''));
    } catch (e) {
      bad++;
      process.exitCode = 1;
      fail('[FAIL] ' + file + ': ' + (e && e.message ? e.message : e));
    }
  }
  log('[DONE] ' + ok + ' processed, ' + bad + ' failed.');
}

main().catch(function (e) {
  fail('[FATAL] ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
