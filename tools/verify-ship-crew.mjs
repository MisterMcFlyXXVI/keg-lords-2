/* Two phones, one crew: joining a crewmate's ship, berths, riding along, the split and leaving.
   Supabase is answered by a shared local mock: nothing leaves the machine.
   Run: KL_CHROME=/path/to/chromium node tools/verify-ship-crew.mjs [--shots dir] */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--shots');
const SHOTS = arg > 0 ? path.resolve(process.argv[arg + 1]) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(ROOT, p), (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d);
  });
});
await new Promise((res) => server.listen(0, '127.0.0.1', res));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ executablePath: process.env.KL_CHROME || undefined, args: ['--no-sandbox'] });

let failures = 0, passes = 0, tag = '';
const ok = (name, cond, detail) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + tag + ' ' + name + (detail && !cond ? ' :: ' + detail : ''));
  if (cond) passes++; else failures++;
};

function crewServer() {
  const world = { id: 'w1', name: 'TEST CREW', invite_code: 'ABC234', hoard: 0, hoard_tier: 1, kit: {}, founder_id: 'cap', reset_epoch: 0 };
  const members = {}, events = [];
  let seq = 0;
  const handler = (uid) => async (route) => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, m = req.method();
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return send({});
    const body = req.postData() ? JSON.parse(req.postData()) : {};
    members[uid] = members[uid] || { user_id: uid, name: uid.toUpperCase(), cosmetics: {}, voyage: null, ship: null, aboard: null };
    const me = members[uid];
    if (p === '/rest/v1/kl_world_members' && m === 'PATCH') {
      Object.assign(me, { voyage: body.voyage, ship: body.ship, cosmetics: body.cosmetics, name: body.pirate_name });
      return send([]);
    }
    if (p === '/rest/v1/kl_world_events') { events.push({ ...body, id: ++seq }); return send([]); }
    if (p === '/rest/v1/rpc/kl_my_worlds') return send([world]);
    if (p === '/rest/v1/rpc/kl_world_state') return send({ world, members: Object.values(members), events: events.filter((e) => e.id > body.p_since), battles: [] });
    if (p === '/rest/v1/rpc/kl_hoard_add') { world.hoard += body.p_n; return send({ world }); }
    if (p === '/rest/v1/rpc/kl_board_ship') {
      const cap = members[body.p_captain], k = cap.cosmetics?.ship?.klass, berths = k === 'galleon' ? 3 : k === 'brigantine' ? 2 : 1;
      if (cap.aboard) return send({ message: 'CAPTAIN_IS_A_GUEST' }, 400);
      if (Object.values(members).filter((x) => x.aboard === cap.user_id && x !== me).length >= berths) return send({ message: 'SHIP_FULL' }, 400);
      Object.values(members).forEach((x) => { if (x.aboard === uid) x.aboard = null; });
      Object.assign(me, { aboard: cap.user_id, voyage: null, ship: null });
      return send({ ok: true });
    }
    if (p === '/rest/v1/rpc/kl_leave_ship') { me.aboard = null; return send({ ok: true }); }
    return send(m === 'GET' ? [] : {});
  };
  return { handler, members, events };
}

for (const v of [{ n: '390x844', width: 390, height: 844 }, { n: '844x390', width: 844, height: 390 }]) {
  tag = v.n;
  const srv = crewServer(), errors = [];
  const phone = async (uid) => {
    const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.addInitScript((uid) => {
      if (!localStorage.getItem('keg_lords.auth.v1')) localStorage.setItem('keg_lords.auth.v1', JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: uid, email: uid + '@example.com' } }));
    }, uid);
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errors.push(uid + ' page: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(uid + ' ' + m.text()); });
    await pg.route(/supabase\.co/, srv.handler(uid));
    await pg.goto(BASE);
    await pg.waitForFunction(() => window.Game && Game.g && Game.g.state === 'title' && window.Crew && Crew.inWorld(), null, { timeout: 30000 });
    await pg.evaluate((uid) => { Crew.rename(uid); Game.g.state = 'play'; Game.g.mode = 'sail'; if (window.Intro && Intro.active && Intro.active()) Intro.skip(); }, uid);
    return pg;
  };
  const cap = await phone('cap'), mate = await phone('mate'), late = await phone('late');
  const wait = (ms) => mate.waitForTimeout(ms);
  const shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}-${v.n}.png` }); };
  const tapAct = async (pg, act, owner) => {
    await wait(250);
    const p = await pg.evaluate(([act, owner]) => {
      const h = Game.g.hotspots.find((h) => h.act === act && (!owner || h.owner === owner));
      if (!h) return null;
      const r = document.getElementById('screen').getBoundingClientRect();
      return { x: r.left + (h.x + h.w / 2) / Viewport.w * r.width, y: r.top + (h.y + h.h / 2) / Viewport.h * r.height, w: h.w / Viewport.w * r.width, h: h.h / Viewport.h * r.height };
    }, [act, owner || null]);
    if (p) await pg.touchscreen.tap(p.x, p.y);
    await wait(400);
    return p;
  };

  await wait(2500);
  /* both have a voyage of their own first */
  await mate.evaluate(() => Expedition.startCourse('seadog') || Crew.startVoyage('seadog', 'merchant'));
  await cap.evaluate(() => { Crew.startVoyage('seadog', 'merchant'); const v = Crew.voyage(); v.encounter = null; Expedition.begin(v); Game.g.state = 'play'; });
  await wait(3500);

  await mate.evaluate(() => { Game.g.state = 'crew'; });
  const row = await tapAct(mate, 'shipjoin', 'cap');
  ok('the crew list offers to join a captain', !!row);
  ok('joining warns first', await mate.evaluate(() => !!Game.g.shipAsk && !Crew.boarding() && !!Crew.voyage()));
  await shot(mate, 'join-warning');
  const stay = await tapAct(mate, 'shipno');
  ok('the warning buttons are thumb sized', !!stay && stay.w >= 44 && stay.h >= 44, JSON.stringify(stay));
  ok('STAY keeps my own voyage', await mate.evaluate(() => !Game.g.shipAsk && !Crew.boarding() && !!Crew.voyage()));
  await tapAct(mate, 'shipjoin', 'cap'); await tapAct(mate, 'shipyes'); await wait(3000);
  ok('JOIN puts me aboard and drops my voyage', await mate.evaluate(() => Crew.boarding()?.owner === 'cap' && !Crew.voyage() && Game.g.state === 'play'));
  const pos = async (pg) => pg.evaluate(() => ({ x: Game.g.sloop.x, y: Game.g.sloop.y }));
  const a = await pos(mate); await wait(6000); const b = await pos(mate), c = await pos(cap);
  ok('I ride along as the captain sails', Math.hypot(b.x - a.x, b.y - a.y) > 30 && Math.hypot(b.x - c.x, b.y - c.y) < 500, JSON.stringify({ a, b, c }));
  await mate.keyboard.press('x'); await wait(300);
  ok('a guest cannot trim the sails', await mate.evaluate(() => Game.g.sloop.sail === 0));
  ok('a guest cannot set a course', await mate.evaluate(() => Expedition.startCourse('crook') === false && !Crew.voyage()));
  ok('the captain sees the guest as first mate', await cap.evaluate(() => Crew.voyage().firstMate?.id === 'mate' && Crew.guestsOf(Crew.S.me.id).length === 1));
  await shot(mate, 'aboard-sea');

  await late.evaluate(() => { Game.g.state = 'crew'; });
  await wait(2000);
  ok('a sloop has one guest berth', await late.evaluate(() => !Game.g.hotspots.some((h) => h.act === 'shipjoin' && (h.owner === 'cap' || h.owner === 'mate'))));
  await shot(late, 'crew-list-full');
  ok('the server rule refuses a second guest', await late.evaluate(() => Crew.joinShip('cap').then(() => false, (e) => e.message === 'THAT SHIP IS FULL')));

  /* the captain closes the game: the charted route keeps the guest moving */
  await cap.close();
  const d = await pos(mate); await mate.waitForTimeout(6000); const e = await pos(mate);
  ok('the ship keeps sailing with the captain gone', Math.hypot(e.x - d.x, e.y - d.y) > 30, JSON.stringify({ d, e }));
  ok('and I stay aboard', await mate.evaluate(() => Crew.boarding()?.owner === 'cap'));

  const cap2 = await cap.context().newPage();
  await cap2.route(/supabase\.co/, srv.handler('cap'));
  await cap2.goto(BASE);
  await cap2.waitForFunction(() => window.Crew && Crew.inWorld() && Crew.guestsOf(Crew.S.me.id).length === 1, null, { timeout: 30000 });
  const before = await mate.evaluate(() => Crew.personal());
  const res = await cap2.evaluate(() => { const p = Crew.personal(), r = Crew.turnIn(1000, 1, 0, 'merchant'); return { r, got: Crew.personal() - p }; });
  await cap2.waitForTimeout(4500);
  const got = (await mate.evaluate(() => Crew.personal())) - before;
  ok('a haul splits equally between everyone aboard', res.r.share > 0 && got === res.r.share && Math.abs(res.got - got) <= 1 && res.got + got + res.r.hoard === res.r.total, JSON.stringify({ res, got }));

  await mate.evaluate(() => { Game.g.state = 'crew'; });
  await tapAct(mate, 'shipleave', 'cap');
  await shot(mate, 'leave-warning');
  await tapAct(mate, 'shipyes'); await wait(2000);
  ok('LEAVE returns me to my own sloop at the Sea Dog', await mate.evaluate(() => {
    const p = Expedition.anchorage(World.islandById('seadog'));
    return !Crew.boarding() && Math.hypot(Game.g.sloop.x - p.x, Game.g.sloop.y - p.y) < 60;
  }));
  ok('no console or page errors', !errors.length, errors.slice(0, 4).join(' | '));
  for (const pg of [cap2, mate, late]) await pg.context().close();
}
await browser.close(); server.close();
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
