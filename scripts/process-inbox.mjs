#!/usr/bin/env node
/* Keg Lords — maps/_inbox auto-sweeper.
 *
 *   node scripts/process-inbox.mjs
 *
 * Drop paintings named <grid>-<slug>.jpg|jpeg|png into maps/_inbox/.
 * Each one becomes:
 *   maps/<grid>-<slug>/source.jpeg
 *   maps/<grid>-<slug>/ground.png      (deep ocean keyed to alpha 0)
 *   maps/<grid>-<slug>/island.json     (scaffold for the diorama engine)
 * and is registered in worldMap.json when the grid is new.
 *
 * The inbox file is removed only after every output is written.
 * A bad file is reported and skipped; the other files still run.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const INBOX = path.join(MAPS, '_inbox');
const WORLD = path.join(ROOT, 'worldMap.json');
const NAME_RE = /^([A-Z]-?\d{1,2})-(.+)\.(jpe?g|png)$/i;

function log(s) { console.log(s); }
function fail(s) { console.error(s); }

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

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

/* Deep-ocean key: flood fill from the border across sea-blue pixels only.
 * Blue pixels that do not touch the border (roofs, sails, a blue lagoon
 * prop) stay opaque. Opaque pixels on the new water edge become alpha 110
 * so the surf has a soft 1 px lip.
 */
function keyOcean(data, w, h) {
  const sea = function (i) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3];
    if (a < 8) return false;
    /* dark slate seas (V-17) sit around b 50; turquoise can have b just under g */
    return b > 45 && b >= r * 1.25 && b >= g * 0.95 && g > r * 0.8;
  };
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = function (i) {
    if (i < 0 || i >= w * h || seen[i]) return;
    seen[i] = 1;
    if (!sea(i)) return;
    queue[tail++] = i;
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  let keyed = 0;
  while (head < tail) {
    const i = queue[head++];
    data[i * 4 + 3] = 0;
    keyed++;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  /* feather the coast: one semi-transparent lip, no other alpha changes */
  let feathered = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (data[i * 4 + 3] === 0) continue;
      const edge = (x > 0 && data[(i - 1) * 4 + 3] === 0) ||
        (x < w - 1 && data[(i + 1) * 4 + 3] === 0) ||
        (y > 0 && data[(i - w) * 4 + 3] === 0) ||
        (y < h - 1 && data[(i + w) * 4 + 3] === 0);
      if (edge) { data[i * 4 + 3] = 110; feathered++; }
    }
  }
  return { keyed: keyed, feathered: feathered };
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

  /* 2. ground.png at source size */
  const meta = await sharp(path.join(outDir, 'source.jpeg')).metadata();
  const w = meta.width, h = meta.height;
  if (!w || !h) throw new Error('image has no size');
  const raw = await sharp(path.join(outDir, 'source.jpeg')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = raw.data, info = raw.info;
  if (info.width !== w || info.height !== h) throw new Error('raw size mismatch');
  const key = keyOcean(px, w, h);
  const groundTmp = path.join(outDir, 'ground.png.tmp-' + process.pid);
  await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toFile(groundTmp);
  fs.renameSync(groundTmp, artPath);

  /* 3. worldMap metadata (the grid key is the source of truth) */
  let wm = {};
  if (fs.existsSync(WORLD)) {
    try { wm = JSON.parse(fs.readFileSync(WORLD, 'utf8')); }
    catch (e) { throw new Error('worldMap.json is not valid JSON: ' + e.message); }
  }
  const gridMeta = wm[grid] || null;

  /* 4. island.json — keep a calibrated file if one is already there */
  let kept = false;
  if (fs.existsSync(islandPath)) {
    kept = true;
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
    keyed: key.keyed, feathered: key.feathered, kept: kept, added: added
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
        r.keyed + ' sea px keyed, ' + r.feathered + ' feathered)' +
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
