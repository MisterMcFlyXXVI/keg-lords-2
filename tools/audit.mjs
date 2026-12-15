/* Deterministic static audit gate for Keg Lords.
 *  - node --check on every .js / .mjs file
 *  - runs tools/audit-islands.js and asserts raster coverage + zero floating pins
 *  - asserts zero legacy foot-mode runtime references
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.git']);
let failures = 0;
function fail(msg) { failures++; console.error('FAIL ' + msg); }
function pass(msg) { console.log('PASS ' + msg); }

function walk(dir, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name), out);
    } else if (ent.isFile() && /\.(?:js|mjs)$/.test(ent.name)) {
      out.push(path.relative(ROOT, path.join(dir, ent.name)).replace(/\\/g, '/'));
    }
  }
  return out;
}

const files = walk(ROOT, []);

/* 1. Syntax check every JS/MJS file. */
let syntaxFailures = 0;
for (const rel of files) {
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
  if (r.status !== 0) {
    syntaxFailures++;
    fail('node --check ' + rel + '\n' + String(r.stderr || r.stdout || '').trim());
  }
}
if (!syntaxFailures) pass('node --check ' + files.length + ' JS/MJS files');

/* 2. Island audit. */
const islands = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'audit-islands.js')], { cwd: ROOT, encoding: 'utf8' });
const islandOut = String(islands.stdout || '') + String(islands.stderr || '');
process.stdout.write(islandOut);
if (islands.status !== 0) {
  fail('tools/audit-islands.js exited ' + islands.status);
} else {
  const raster = islandOut.match(/RASTER COVERAGE (\d+)\/(\d+) \((\d+)%\)/);
  const moor = islandOut.match(/MOORING ALIGNED (\d+)\/(\d+)/);
  const checks = [
    ['raster coverage 100%', !!raster && raster[1] === raster[2] && raster[3] === '100'],
    ['zero procedural fallbacks', /PROCEDURAL FALLBACKS 0\b/.test(islandOut)],
    ['zero floating pins', /\bFLOATING 0\b/.test(islandOut)],
    ['moorings aligned', !!moor && moor[1] === moor[2]]
  ];
  for (const [name, ok] of checks) ok ? pass('islands: ' + name) : fail('islands: ' + name + ' missing from audit output');
}

/* 3. Zero runtime references to the retired walkable foot mode. */
const footPatterns = [
  ['legacy foot-mode equality', /\bmode\s*===\s*['"]foot['"]/],
  ['legacy foot-mode inequality', /\bmode\s*!==\s*['"]foot['"]/],
  ['legacy foot-mode assignment', /\bmode\s*=\s*['"]foot['"]/]
];
const footHits = [];
for (const rel of files) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = src.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const [label, re] of footPatterns) {
      if (re.test(lines[i])) footHits.push(rel + ':' + (i + 1) + ' (' + label + ')');
    }
  }
}
if (footHits.length) {
  for (const h of footHits) console.error('  ' + h);
  fail('legacy walkable foot-mode references: ' + footHits.length + ' (expected 0)');
} else {
  pass('legacy walkable foot-mode references: 0');
}

if (failures) {
  console.error('AUDIT FAILED (' + failures + ' failure' + (failures === 1 ? '' : 's') + ')');
  process.exit(1);
}
console.log('AUDIT PASSED (' + files.length + ' JS/MJS files checked)');
