/* Keg Lords — headless audit of the outpost towns: landmass size, island-to-island clearance,
   building-to-building path gaps, doorway clearance and Emissary Table clearance.
   Run:  python3 -m http.server 3000 --bind 127.0.0.1 &
         LD_LIBRARY_PATH=/tmp/root/usr/lib/x86_64-linux-gnu node verify_shots/town-audit.js
   Writes verify_shots/town-audit-report.json and prints a summary. */
const fs = require('fs');
const path = require('path');
const PW = process.env.PW_MODULE || '/tmp/pw/node_modules/playwright-core';
const { chromium } = require(PW);
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1134/chrome-linux/chrome';
const URL = process.env.KL_URL || 'http://127.0.0.1:3000/';
const OUT = __dirname;

async function main() {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Game && window.Game.g && window.World && World.landmarks && World.landmarks.length > 0, null, { timeout: 45000 });
  await page.evaluate(() => new Promise(res => { let i = 0; const step = () => { if (++i >= 8) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); }));

  const report = await page.evaluate(() => {
    const TILE = World.TILE, T = World.T;
    const FOOT = {
      tavern: 74, shipwright: 80, weaponsmith: 68, outfitter: 68, emporium: 74, clothier: 62,
      tent: 62, tent_treasure: 66, tent_skull: 64, tent_trade: 66, grogbarrel: 22
    };
    const WALK = [T.SAND, T.GRASS, T.HIGH, T.PATH, T.STONE, T.DOCK, T.BRIDGE];
    const islands = World.islands.filter(i => !i.decor);
    const outposts = islands.filter(i => i.kind === 'outpost');

    function extent(is) {
      let mx = 0;
      (is.parts || []).forEach(p => { mx = Math.max(mx, Math.abs(p.x - is.parts[0].x) + p.rx * 1.35, Math.abs(p.y - is.parts[0].y) + p.ry * 1.35); });
      return Math.round(mx);
    }
    function landArea(is) {
      const b = is.bounds; let n = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (let ty = b.y0; ty <= b.y1; ty++) for (let tx = b.x0; tx <= b.x1; tx++) {
        const t = World.terrain[ty * World.N + tx];
        if (WALK.indexOf(t) < 0) continue;
        n++; minx = Math.min(minx, tx); maxx = Math.max(maxx, tx); miny = Math.min(miny, ty); maxy = Math.max(maxy, ty);
      }
      return { tiles: n, w: (maxx - minx + 1) * TILE, h: (maxy - miny + 1) * TILE };
    }
    /* nearest land of any other island, by tile scan (bounded window) */
    function neighbourGap(is) {
      const c = is.parts[0];
      let best = { d: 1e9, id: null };
      islands.forEach(o => {
        if (o === is) return;
        const oc = o.parts[0];
        const approx = Math.hypot(oc.x - c.x, oc.y - c.y) - extent(o) - extent(is);
        if (approx > 260) return;
        /* tile scan of the other island's home box for the true land-to-land distance */
        let d2 = 1e9;
        const b = o.bounds;
        for (let ty = b.y0; ty <= b.y1; ty += 2) for (let tx = b.x0; tx <= b.x1; tx += 2) {
          const t = World.terrain[ty * World.N + tx];
          if (WALK.indexOf(t) < 0) continue;
          const wx = tx * TILE + 8, wy = ty * TILE + 8;
          /* distance to this outpost's own shoreline: scan out for its land */
          const dd = Math.hypot(wx - c.x, wy - c.y) - extent(is);
          if (dd < d2) d2 = dd;
        }
        if (d2 < best.d) best = { d: Math.round(d2), id: o.id };
      });
      return best;
    }
    function box(l) {
      const f = FOOT[l.type] || 34;
      return { x: l.x, y: l.y - f * 0.26, w: f * 0.9, h: f * 0.52, f: f };
    }
    function gap(a, b) {
      const A = box(a), B = box(b);
      return Math.round(Math.max(Math.abs(A.x - B.x) - (A.w / 2 + B.w / 2), Math.abs(A.y - B.y) - (A.h / 2 + B.h / 2)));
    }
    const doorOf = lm => lm.type === 'emporium' ? { x: lm.x + 88, y: lm.y + 27 } : lm.type === 'shipwright' ? { x: lm.x + 6, y: lm.y + 8 } : { x: lm.x, y: lm.y + 16 };

    const out = outposts.map(is => {
      const area = landArea(is);
      const lms = World.landmarks.filter(l => l.island === is.id);
      const bld = lms.filter(l => FOOT[l.type]);
      /* the Emporium loft is built over the outfitter on purpose: that pair is not a path gap */
      const loft = (a, b) => (a === 'emporium' && b === 'outfitter') || (a === 'outfitter' && b === 'emporium');
      const pairs = [];
      for (let i = 0; i < bld.length; i++) for (let j = i + 1; j < bld.length; j++) { if (loft(bld[i].type, bld[j].type)) continue; pairs.push({ a: bld[i].type, b: bld[j].type, d: gap(bld[i], bld[j]) }); }
      pairs.sort((p, q) => p.d - q.d);
      const doors = bld.filter(l => l.type !== 'grogbarrel').map(l => {
        const d = doorOf(l), ok = World.isWalkable(d.x, d.y + 8);
        let nearest = 1e9, who = null;
        bld.forEach(o => { if (o === l || loft(o.type, l.type) || o.type === 'emporium') return; const g = gap({ type: 'wall', x: d.x, y: d.y + 8 }, o); if (g < nearest) { nearest = g; who = o.type; } });
        const blk = World.props.filter(pr => pr.solidR && Math.abs(pr.x - d.x) < 34 && Math.abs(pr.y - (d.y + 10)) < 34)
          .map(pr => pr.type + '@' + Math.round(pr.x) + ',' + Math.round(pr.y) + 'r' + pr.solidR);
        return { type: l.type, walk: ok, nearest: Math.round(nearest), who: who, terr: World.at(d.x, d.y + 8), at: { x: Math.round(d.x), y: Math.round(d.y) }, blk };
      });
      const tables = (window.EmissaryTable ? EmissaryTable.spots().filter(t => t.island === is.id) : []).map(t => {
        let best = 1e9, who = null;
        bld.forEach(o => { const g = gap({ type: 'table', x: t.x, y: t.y - 8 }, o); if (g < best) { best = g; who = o.type; } });
        return { kind: t.kind, x: t.x, y: t.y, near: who, d: Math.round(best), walk: World.isWalkable(t.x, t.y), terr: World.at(t.x, t.y) };
      });
      return {
        id: is.id, name: is.name, region: is.region, centre: { x: is.parts[0].x, y: is.parts[0].y },
        extent: extent(is), area: area, neighbour: neighbourGap(is),
        buildings: bld.map(l => ({ type: l.type, x: l.x, y: l.y })), pairs: pairs, doors: doors, tables: tables,
        dock: is.docks && is.docks[0] ? is.docks[0] : null
      };
    });
    const nastiest = [];
    out.forEach(o => { if (o.pairs[0]) nastiest.push({ id: o.id, ...o.pairs[0] }); });
    return { outposts: out, errors: [], tightest: nastiest.sort((a, b) => a.d - b.d) };
  });
  report.errors = errors;
  fs.writeFileSync(path.join(OUT, 'town-audit-report.json'), JSON.stringify(report, null, 1));

  const B = (n) => String(n).padStart(5);
  console.log('outpost              extent  land-tiles   size(w x h)   nearest-other (gap)');
  report.outposts.forEach(o => console.log(
    o.name.padEnd(22) + B(o.extent) + B(o.area.tiles) + '   ' + (o.area.w + ' x ' + o.area.h).padEnd(12) + (o.neighbour.id || '-') + ' ' + o.neighbour.d + 'px'));
  console.log('\ntightest building-to-building gaps (world px):');
  report.tightest.forEach(t => console.log('  ' + t.id.padEnd(10) + t.a + ' / ' + t.b + '  ' + t.d + 'px'));
  console.log('\ndoorways:');
  report.outposts.forEach(o => o.doors.forEach(d => {
    if (!d.walk || d.nearest < 44) console.log('  ' + o.id.padEnd(10) + d.type.padEnd(14) + 'walk=' + d.walk + ' nearest ' + d.nearest + 'px (' + d.who + ')');
  }));
  console.log('\ntables closer than 40px to a building:');
  report.outposts.forEach(o => o.tables.forEach(t => { if (t.d < 40 || !t.walk) console.log('  ' + o.id.padEnd(10) + t.kind.padEnd(8) + 'd=' + t.d + ' walk=' + t.walk + ' near ' + t.near); }));
  console.log('\npage errors:', errors.length ? errors : 'none');
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
