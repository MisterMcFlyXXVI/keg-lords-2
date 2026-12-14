#!/usr/bin/env node
/* Keg Lords — register every scenic diorama on the chart.
 *
 *   node scripts/register-scenic.mjs
 *
 * worldMap.json is the chart metadata. js/world.js already carries the live
 * island ids and positions; this script keeps the two in step and writes the
 * canonical Sea of Thieves name plus the grid square for every processed isle.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SCENIC, ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES, OUTPOSTS, SEAPOSTS } from './lib/scenic-catalog.mjs';

const ROOT = process.cwd();
const FILE = path.join(ROOT, 'worldMap.json');

function title(s) {
  return s.toLowerCase().replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); })
    .replace(/\bThe\b/g, 'The').replace(/\bOf\b/g, 'of').replace(/\bAnd\b/g, 'and');
}

const wm = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const rows = SCENIC.concat(ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES, OUTPOSTS, SEAPOSTS);
for (const isl of rows) {
  wm[isl.grid] = {
    id: isl.id,
    name: title(isl.name) + ' (' + isl.grid + ')',
    region: isl.region,
    kind: isl.kind || 'seaport',
    slug: isl.slug
  };
}
/* the three outposts that were still scaffold-only keep their live ids */
wm['M-8'].id = 'dagger';
wm['R-8'].id = 'galleon';
wm['V-17'].id = 'morrow';

fs.writeFileSync(FILE, JSON.stringify(wm, null, 2) + '\n');
console.log('[OK] registered ' + rows.length + ' scenic isles in worldMap.json');
