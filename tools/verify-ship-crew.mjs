/* Two phones, one crew: joining a crewmate's ship, berths, riding along, pay and leaving.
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
  const members = {}, events = [], away = new Set(), battles = [];
  let seq = 0;
  const handler = (uid) => async (route) => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, m = req.method();
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return send({});
    const body = req.postData() ? JSON.parse(req.postData()) : {};
    members[uid] = members[uid] || { user_id: uid, name: uid.toUpperCase(), cosmetics: {}, voyage: null, ship: null, aboard: null };
    const me = members[uid];
    if (p === '/rest/v1/kl_world_members' && m === 'PATCH') {
      Object.assign(me, { voyage: body.voyage, ship: body.ship, cosmetics: body.cosmetics, name: body.pirate_name, updated_at: new Date().toISOString() });
      if ('course_lock' in body) me.locked = body.course_lock;
      away.delete(uid);
      return send([]);
    }
    if (p === '/rest/v1/kl_world_events') { events.push({ ...body, id: ++seq }); return send([]); }
    if (p === '/rest/v1/rpc/kl_my_worlds') return send([world]);
    if (p === '/rest/v1/rpc/kl_world_state') {
      /* a closed phone is backdated past the away limit instead of waiting it out */
      const list = Object.values(members).map((x) => away.has(x.user_id) ? { ...x, updated_at: new Date(Date.now() - 120000).toISOString() } : { ...x, updated_at: new Date().toISOString() });
      return send({ world, members: list, events: events.filter((e) => e.id > body.p_since), battles, server_now: Date.now() });
    }
    if (p === '/rest/v1/rpc/kl_begin_battle') {
      let b = battles.find((x) => x.voyage_id === body.p_voyage);
      if (!b) { b = { id: 'b' + (++seq), voyage_id: body.p_voyage, owner_id: body.p_owner, encounter_type: body.p_type, status: 'active', boss_hp: body.p_boss_hp, max_boss_hp: body.p_boss_hp, base: body.p_boss_hp, sloop_hp: body.p_sloop_hp, max_sloop_hp: body.p_sloop_hp, fighters: [], active_defenders: [] }; battles.push(b); }
      return send(b);
    }
    if (p === '/rest/v1/rpc/kl_battle_station') {
      const b = battles.find((x) => x.id === body.p_battle);
      if (!b) return send(null);
      if (!b.fighters.includes(uid)) { if (b.fighters.length) { b.max_boss_hp += Math.floor(b.base / 2); b.boss_hp += Math.floor(b.base / 2); } b.fighters.push(uid); }
      b.active_defenders = b.active_defenders.filter((d) => d.pid !== uid).concat({ pid: uid, name: body.p_name, cosmetics: body.p_cosmetics, station: body.p_station, last: Date.now() });
      return send(b);
    }
    if (p === '/rest/v1/rpc/kl_battle_delta') {
      const b = battles.find((x) => x.id === body.p_battle);
      if (b) { b.boss_hp = Math.max(0, Math.min(b.max_boss_hp, b.boss_hp + body.p_boss_delta)); b.sloop_hp = Math.max(0, Math.min(b.max_sloop_hp, b.sloop_hp + body.p_sloop_delta)); }
      return send(b || null);
    }
    if (p === '/rest/v1/rpc/kl_slip_battle') {
      const i = battles.findIndex((x) => x.voyage_id === body.p_voyage && x.status === 'active');
      if (i >= 0) battles.splice(i, 1);
      return send({ ok: true });
    }
    if (p === '/rest/v1/rpc/kl_finish_voyage') {
      const cap = members[body.p_captain], guests = Object.values(members).filter((x) => x.aboard === body.p_captain).map((x) => x.user_id);
      if (!away.has(body.p_captain)) return send({ message: 'CAPTAIN_ABOARD' }, 400);
      if (!cap.voyage || cap.voyage.id !== body.p_voyage || cap.voyage.status === 'done') return send({ ok: false });
      const personal = Math.round(body.p_value * 0.6);
      const toName = cap.voyage.toName;
      cap.voyage = { ...cap.voyage, status: 'done', cargo: [] };
      world.hoard += body.p_value - personal;
      events.push({ id: ++seq, client_uid: 'haul-' + seq, user_id: uid, kind: 'haul', name: cap.name, payload: { captain: body.p_captain, voyage: body.p_voyage, to: guests, each: personal, captain_each: personal, where: toName } });
      return send({ ok: true, each: personal });
    }
    if (p === '/rest/v1/rpc/kl_guest_course') {
      const cap = members[body.p_captain];
      if (cap.locked) return send({ message: 'COURSE_LOCKED' }, 400);
      if (cap.voyage && cap.voyage.status !== 'done') return send({ message: 'UNDERWAY' }, 400);
      cap.voyage = body.p_voyage;
      events.push({ id: ++seq, client_uid: 'course-' + seq, user_id: uid, kind: 'course', name: cap.name, payload: { captain: body.p_captain, voyage: body.p_voyage } });
      return send({ ok: true });
    }
    if (p === '/rest/v1/rpc/kl_guest_cancel') {
      const cap = members[body.p_captain];
      if (cap.locked) return send({ message: 'COURSE_LOCKED' }, 400);
      if (!cap.voyage || cap.voyage.id !== body.p_voyage || cap.voyage.status !== 'sailing') return send({ ok: false });
      cap.voyage = null;
      events.push({ id: ++seq, client_uid: 'cancel-' + seq, user_id: uid, kind: 'cancel', name: cap.name, payload: { captain: body.p_captain, voyage: body.p_voyage } });
      return send({ ok: true });
    }
    if (p === '/rest/v1/rpc/kl_helm_park') {
      const cap = members[body.p_captain];
      if (cap.locked || !away.has(body.p_captain)) return send({ ok: false });
      const spot = { x: body.p_x, y: body.p_y, angle: body.p_angle, parked: Date.now() };
      cap.ship = { ...cap.ship, ...spot };
      events.push({ id: ++seq, client_uid: 'park-' + seq, user_id: uid, kind: 'parked', name: cap.name, payload: { captain: body.p_captain, ...spot } });
      return send({ ok: true });
    }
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
  /* stand-in for the live channel: whatever one phone broadcasts, the others in the room hear */
  const rooms = {};
  const socket = (ws) => {
    let topic = '';
    ws.onMessage((raw) => {
      const m = JSON.parse(raw);
      if (m.event === 'phx_join') { topic = m.topic; (rooms[topic] = rooms[topic] || new Set()).add(ws); ws.send(JSON.stringify({ topic, event: 'phx_reply', ref: m.ref, payload: { status: 'ok' } })); }
      else if (m.event === 'broadcast') for (const o of rooms[m.topic] || []) if (o !== ws) o.send(JSON.stringify({ topic: m.topic, event: 'broadcast', payload: m.payload }));
    });
    ws.onClose(() => rooms[topic]?.delete(ws));
  };
  const wire = async (pg, uid) => { await pg.route(/supabase\.co/, handler(uid)); await pg.routeWebSocket(/supabase\.co\/realtime/, socket); };
  return { wire, members, events, away, battles };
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
    await srv.wire(pg, uid);
    await pg.goto(BASE);
    await pg.waitForFunction(() => window.Game && Game.g && Game.g.state === 'title' && window.Crew && Crew.inWorld(), null, { timeout: 30000 });
    await pg.evaluate((uid) => { Crew.rename(uid); Game.g.state = 'play'; Game.g.mode = 'sail'; if (window.Intro && Intro.active && Intro.active()) Intro.skip(); }, uid);
    return pg;
  };
  const cap = await phone('cap'); let mate = await phone('mate'); const late = await phone('late');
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

  /* ---- a captain fight on the island, crew joining in */
  const fight = (pg) => pg.evaluate(() => {
    Extras.register('t', { open: () => Minigame.openBoss({ variant: 'gilded', region: 'ancient', biome: 'ancient', name: 'THE SKELLY CAPTAIN', reward: 100, onClose: () => Extras.close() }) });
    Extras.open('t');
  });
  const arena = (pg) => pg.evaluate(() => { const A = BossArena.state(); return A && { active: A.active, phase: A.phase, role: Coop.role(), allies: Coop.allies().length, hp: A.boss.hp, max: A.boss.maxHp, bx: A.boss.x, by: A.boss.y, floor: A.floorId, hero: A.hero.hp, down: !!A.hero.down, msg: A.msg, hit: A.hit }; });
  const shield = (pg) => pg.evaluate(() => { BossArena.state().hero.inv = 9999; });
  const gold0 = await mate.evaluate(() => Crew.personal());
  await fight(cap); await shield(cap);
  await mate.waitForSelector('#coopInvite', { timeout: 8000 }).catch(() => { });
  const btns = await mate.$$eval('#coopInvite button', (l) => l.map((b) => b.getBoundingClientRect().height));
  ok('a crewmate aboard is invited into the fight', btns.length === 2 && btns.every((h) => h >= 44), JSON.stringify(btns));
  ok('someone not aboard is not', await late.evaluate(() => !document.getElementById('coopInvite')));
  await shot(mate, 'fight-invite');
  await mate.getByText('JOIN FIGHT').tap(); await shield(mate); await mate.waitForTimeout(2000);
  let hs = await arena(cap), gs = await arena(mate);
  ok('they stand in the same arena', hs.role === 'host' && gs.role === 'guest' && hs.floor === gs.floor && hs.allies === 1 && gs.allies === 1, JSON.stringify({ hs, gs }));
  ok('the captain is tougher for two', hs.max === 144 && gs.max === 144, JSON.stringify({ hs, gs }));
  ok('both see her in the same place', Math.hypot(hs.bx - gs.bx, hs.by - gs.by) < 40, JSON.stringify({ hs, gs }));
  ok('only the fight\'s own thumb controls show', await mate.evaluate(() => ['dpad', 'abtns'].every((id) => getComputedStyle(document.getElementById(id)).display === 'none')));
  await shot(mate, 'fight-together'); await shot(cap, 'fight-together-host');
  await mate.evaluate(() => BossArena.coop.damage(20, {})); await mate.waitForTimeout(1200);
  const after = await arena(cap);
  ok('the guest\'s hits count', after.hp <= hs.hp - 20 && (await arena(mate)).hp === after.hp, JSON.stringify({ before: hs.hp, after: after.hp }));
  const tele = await mate.evaluate(async () => { for (let i = 0; i < 40; i++) { const A = BossArena.state(); if (A.tele.length || A.bullets.some((b) => !b.friendly)) return true; await new Promise((r) => setTimeout(r, 200)); } return false; });
  ok('the guest sees her attacks', tele);
  /* the guest goes down, the host walks over and stands by */
  await mate.evaluate(() => { const h = BossArena.state().hero; h.inv = 0; h.iframe = 0; h.hp = 1; BossArena.coop.hurt(1, 0, 'SHOT'); h.inv = 9999; });
  await mate.waitForTimeout(600);
  ok('a downed pirate is not out of the fight', (await arena(mate)).down && (await arena(mate)).phase === 'play' && (await arena(cap)).phase === 'play');
  await shot(mate, 'fight-down');
  for (let i = 0; i < 14; i++) {
    const at = await mate.evaluate(() => ({ x: BossArena.state().hero.x, y: BossArena.state().hero.y }));
    await cap.evaluate((at) => { const h = BossArena.state().hero; h.x = at.x + 8; h.y = at.y; }, at);
    await mate.waitForTimeout(250);
  }
  gs = await arena(mate);
  ok('standing by them revives them', !gs.down && gs.hero === 3, JSON.stringify(gs));
  await cap.evaluate(() => BossArena.arenaHit(999)); await mate.waitForTimeout(1500);
  hs = await arena(cap); gs = await arena(mate);
  ok('victory reaches both, and the joiner is paid', hs.hit && gs.hit && gs.phase === 'done' && (await mate.evaluate(() => Crew.personal())) - gold0 === 125, JSON.stringify({ hs, gs, paid: (await mate.evaluate(() => Crew.personal())) - gold0 }));
  for (const pg of [cap, mate]) await pg.evaluate(() => BossArena.dismiss());
  await mate.waitForTimeout(1500);
  /* a second fight, lost together */
  await fight(cap); await shield(cap);
  await mate.waitForSelector('#coopInvite', { timeout: 8000 }).catch(() => { });
  await mate.getByText('JOIN FIGHT').tap(); await mate.waitForTimeout(1500);
  for (const pg of [mate, cap]) { await pg.evaluate(() => { const h = BossArena.state().hero; h.inv = 0; h.iframe = 0; h.hp = 1; BossArena.coop.hurt(1, 0, 'SHOT'); }); await pg.waitForTimeout(900); }
  await mate.waitForTimeout(1200);
  hs = await arena(cap); gs = await arena(mate);
  ok('with everyone down the fight is lost for both', hs.phase === 'done' && !hs.hit && gs.phase === 'done' && !gs.hit, JSON.stringify({ hs, gs }));
  for (const pg of [cap, mate]) await pg.evaluate(() => BossArena.dismiss());
  await mate.waitForTimeout(1500);
  ok('a lost fight pays nobody', (await mate.evaluate(() => Crew.personal())) - gold0 === 125);

  /* ---- aboard but not fighting: still paid */
  const gold1 = await mate.evaluate(() => Crew.personal()), capGold = await cap.evaluate(() => Crew.personal());
  await fight(cap); await shield(cap);
  await mate.waitForSelector('#coopInvite', { timeout: 8000 }).catch(() => { });
  await mate.locator('#coopInvite button', { hasText: 'NOT NOW' }).tap();
  await cap.waitForTimeout(800); await cap.evaluate(() => BossArena.arenaHit(999));
  await mate.waitForFunction((g) => Crew.personal() > g, gold1, { timeout: 20000 }).catch(() => { });
  await mate.waitForTimeout(5000);
  ok('crew who stay aboard are paid the reward, once', (await mate.evaluate(() => Crew.personal())) - gold1 === 100, String((await mate.evaluate(() => Crew.personal())) - gold1));
  ok('a captain fighting alone gets no crew bonus', (await cap.evaluate(() => Crew.personal())) === capGold);
  await cap.evaluate(() => BossArena.dismiss()); await mate.waitForTimeout(1500);

  /* ---- the story's own fight, joined by a pirate at the same step */
  await mate.evaluate(() => { Story.st().ch = 3; });
  await cap.evaluate(() => { Story.st().ch = 3; Extras.open('storyduel'); }); await shield(cap);
  await mate.waitForSelector('#coopInvite', { timeout: 8000 }).catch(() => { });
  await mate.getByText('JOIN FIGHT').tap(); await shield(mate); await mate.waitForTimeout(1500);
  ok('a story fight can be joined', (await arena(mate)).role === 'guest');
  await cap.evaluate(() => BossArena.arenaHit(999)); await mate.waitForTimeout(2000);
  ok('the joiner at that step gets the story credit', await mate.evaluate(() => Story.st().won === 1));
  for (const pg of [cap, mate]) await pg.evaluate(() => { BossArena.dismiss(); });
  await mate.waitForTimeout(1500);
  await cap.evaluate(() => { Extras.close(); Game.g.state = 'play'; Game.g.mode = 'sail'; });

  /* ---- a beast hunt for two */
  await cap.evaluate(() => {
    Extras.register('t2', { open: () => Minigame.openBoss({ variant: 'gilded', region: 'ancient', reward: 55, hunt: { key: 'x', kind: 'crab', name: 'ARMORED CRAB', hp: 3 }, onClose: () => Extras.close() }) });
    Extras.open('t2');
  });
  await shield(cap);
  await mate.waitForSelector('#coopInvite', { timeout: 8000 }).catch(() => { });
  await mate.getByText('JOIN FIGHT').tap(); await shield(mate); await mate.waitForTimeout(2500);
  let hh = await arena(cap), hg = await arena(mate);
  ok('a hunt can be joined and the beast is tougher', hg.role === 'guest' && hh.max === 45 && hg.max === 45 && Math.hypot(hh.bx - hg.bx, hh.by - hg.by) < 40, JSON.stringify({ hh, hg }));
  await shot(mate, 'hunt-together');
  await mate.evaluate(() => BossArena.coop.damage(999, {})); await mate.waitForTimeout(2000);
  ok('the guest can finish the beast off', (await arena(cap)).hit && (await arena(mate)).hit);
  for (const pg of [cap, mate]) await pg.evaluate(() => { BossArena.dismiss(); });
  await mate.waitForTimeout(1500);

  ok('and both are back at sea', await mate.evaluate(() => Game.g.state === 'play' && Coop.role() === '') && await cap.evaluate(() => Game.g.state === 'play' && Coop.role() === ''));

  /* the captain closes the game: the charted route keeps the guest moving */
  await cap.close();
  const d = await pos(mate); await mate.waitForTimeout(6000); const e = await pos(mate);
  ok('the ship keeps sailing with the captain gone', Math.hypot(e.x - d.x, e.y - d.y) > 30, JSON.stringify({ d, e }));
  ok('and I stay aboard', await mate.evaluate(() => Crew.boarding()?.owner === 'cap'));

  const cap2 = await cap.context().newPage();
  await srv.wire(cap2, 'cap');
  await cap2.goto(BASE);
  await cap2.waitForFunction(() => window.Crew && Crew.inWorld() && Crew.guestsOf(Crew.S.me.id).length === 1, null, { timeout: 30000 });
  const before = await mate.evaluate(() => Crew.personal());
  /* the guest closes their game: they are paid when they come back */
  const mateCtx = mate.context();
  await mate.close();
  const res = await cap2.evaluate(() => { const p = Crew.personal(), r = Crew.turnIn(1000, 1, 0, 'merchant'); return { r, got: Crew.personal() - p }; });
  await cap2.waitForTimeout(2500);
  mate = await mateCtx.newPage();
  await srv.wire(mate, 'mate');
  await mate.goto(BASE);
  await mate.waitForFunction((b) => window.Crew && Crew.inWorld && Crew.inWorld() && Crew.personal() > b, before, { timeout: 30000 }).catch(() => { });
  const got = (await mate.evaluate(() => Crew.personal())) - before;
  ok('everyone aboard is paid in full, even if away', res.r.share > 0 && got === res.got && res.got + res.r.hoard === res.r.total, JSON.stringify({ res, got }));
  await mate.evaluate(() => { Game.g.state = 'play'; Game.g.mode = 'sail'; });

  /* ---- the captain closes up before arrival: the crew carries the voyage on */
  await cap2.evaluate(() => { Crew.voyage().arrivalAt = Date.now() + 4000; Crew.voyage().encounter = null; Crew.syncNow(); });
  await cap2.waitForTimeout(2000);
  const closed = await cap2.evaluate(() => ({ id: Crew.voyage().id, gold: Crew.personal() }));
  await cap2.close();
  srv.away.add('cap');
  const g0 = await mate.evaluate(() => Crew.personal());
  await mate.waitForTimeout(8000);
  const g1 = await mate.evaluate(() => Crew.personal());
  ok('the haul is banked for the crew while the captain is away', g1 > g0 && srv.members.cap.voyage.status === 'done', JSON.stringify({ g0, g1, st: srv.members.cap.voyage.status }));
  await mate.waitForTimeout(3500);
  ok('it is banked only once', (await mate.evaluate(() => Crew.personal())) === g1 && srv.events.filter((e) => e.kind === 'haul').length === 1);
  const to = await mate.evaluate(() => World.islands.find((i) => !i.decor && i.kind !== 'seaport' && i.id !== Crew.friendById('cap').voyage.voyageDest && i.id !== 'seadog').id);
  await mate.evaluate((to) => { Game.g.state = 'play'; Expedition.startCourse(to); }, to);
  await mate.waitForTimeout(2500);
  ok('a guest sets the next course', srv.members.cap.voyage.status === 'sailing' && srv.members.cap.voyage.id !== closed.id, JSON.stringify(srv.members.cap.voyage && srv.members.cap.voyage.status));
  ok('a crew-set voyage can be attacked and keeps the captain\'s bonus', 'encounter' in srv.members.cap.voyage && srv.members.cap.voyage.payMult >= 1, JSON.stringify(srv.members.cap.voyage.payMult));
  srv.members.cap.voyage.encounter = null;
  const h = await pos(mate); await mate.waitForTimeout(6000); const i = await pos(mate);
  ok('and the ship sails it', Math.hypot(i.x - h.x, i.y - h.y) > 30, JSON.stringify({ h, i }));

  const cap3 = await cap.context().newPage();
  await srv.wire(cap3, 'cap');
  await cap3.goto(BASE);
  await cap3.waitForFunction(() => window.Crew && Crew.inWorld && Crew.inWorld() && !Crew.waitingForCrew(), null, { timeout: 30000 });
  await cap3.waitForTimeout(4000);
  const back = await cap3.evaluate(() => ({ id: Crew.voyage() && Crew.voyage().id, st: Crew.voyage() && Crew.voyage().status, gold: Crew.personal() }));
  ok('the captain returns to the new voyage', back.id === srv.members.cap.voyage.id && back.st === 'sailing' && srv.members.cap.voyage.id === back.id, JSON.stringify(back));
  const paid = srv.events.find((e) => e.kind === 'haul').payload.captain_each;
  ok('with their share, paid once', back.gold - closed.gold === paid, JSON.stringify({ closed, back, paid }));

  /* ---- a Skelly Captain attacks with both aboard */
  const attack = (pg, ago) => pg.evaluate((ago) => { const v = Crew.voyage(); v.status = 'sailing'; v.encounter = { at: Date.now() - ago, type: 'cap_gilded', cleared: false }; v.arrivalAt = Date.now() + 600000; v.battle = null; v.boss = null; Crew.tickVoyage(); Crew.syncNow(); }, ago);
  await attack(cap3, 0);
  await mate.waitForTimeout(5000);
  ok('the attack calls the crew but mans nothing by itself', await cap3.evaluate(() => Crew.voyage().status === 'under_attack') && srv.battles.length === 1 && srv.battles[0].fighters.length === 0, JSON.stringify(srv.battles.map((b) => b.fighters)));
  ok('the guest sees the SOS', await mate.evaluate(() => Crew.sosList().some((x) => x.owner === 'cap')));
  const solo = srv.battles[0].max_boss_hp, vid = await cap3.evaluate(() => Crew.voyage().id);
  const enter = (pg) => pg.evaluate((vid) => { if (Battle.open(vid)) Game.g.state = 'battle'; }, vid);
  await enter(mate); await mate.waitForTimeout(2500);
  ok('one fighter faces the normal captain', srv.battles[0].max_boss_hp === solo);
  ok('the helper sees a captain, not a sea monster', await mate.evaluate(() => Crew.friendById('cap').voyage.boss.captain === 'gilded'));
  await shot(mate, 'fight-aboard');
  await mate.waitForTimeout(5000);
  ok('deckhands work the empty posts', srv.battles[0].boss_hp < srv.battles[0].max_boss_hp, JSON.stringify(srv.battles[0]));
  await enter(cap3); await mate.waitForTimeout(3000);
  ok('a second fighter toughens the captain by half', srv.battles[0].max_boss_hp === solo + Math.floor(solo / 2), JSON.stringify({ solo, now: srv.battles[0].max_boss_hp }));
  ok('both are at the guns of one fight', srv.battles[0].fighters.length === 2 && await cap3.evaluate((m) => Crew.voyage().boss.maxHp === m, srv.battles[0].max_boss_hp));
  for (const pg of [cap3, mate]) await pg.evaluate(() => { Battle.close(); Game.g.state = 'play'; });

  await cap3.evaluate(() => { const v = Crew.voyage(); v.status = 'sailing'; v.encounter.at = Date.now() - 11 * 60000; Crew.tickVoyage(); });
  ok('a captain coming back late does not cancel a fight the crew is in', await cap3.evaluate(() => Crew.voyage().status === 'under_attack') && srv.battles.length === 1);

  /* ---- nobody answers: she slips away */
  srv.battles.length = 0;
  await attack(cap3, 11 * 60000);
  const slip = await cap3.evaluate(() => { const v = Crew.voyage(); return { status: v.status, cleared: v.encounter.cleared, cargo: (v.cargo || []).length, left: v.arrivalAt - Date.now() }; });
  ok('an unanswered attack slips away with nothing lost', slip.status === 'sailing' && slip.cleared && slip.left > 0, JSON.stringify(slip));

  /* ---- the captain is ashore when the attack falls due: the guest can still fight it */
  await cap3.evaluate(() => { const v = Crew.voyage(); v.id += '-next'; /* a voyage meets one enemy */ v.encounter = { at: Date.now() + 5000, type: 'cap_ashen', cleared: false }; v.arrivalAt = Date.now() + 600000; v.battle = null; Crew.syncNow(); });
  await cap3.waitForTimeout(2000);
  await cap3.close(); srv.away.add('cap');
  await mate.waitForTimeout(8000);
  ok('a guest raises the attack for an absent captain', await mate.evaluate(() => Crew.sosList().some((x) => x.owner === 'cap')) && srv.battles.length === 1, JSON.stringify(srv.battles.length));

  /* ---- the guest wins it; the captain comes back and finds the spoils */
  const holdCount = await mate.evaluate(() => (Crew.friendById('cap').voyage.cargo || []).length);
  Object.assign(srv.battles[0], { status: 'resolved', result: 'win', boss_hp: 0 });
  const cap4 = await cap.context().newPage();
  await srv.wire(cap4, 'cap');
  srv.away.delete('cap');
  await cap4.goto(BASE);
  await cap4.waitForFunction(() => window.Crew && Crew.inWorld && Crew.inWorld() && !Crew.waitingForCrew(), null, { timeout: 30000 });
  await cap4.waitForTimeout(5000);
  const won = await cap4.evaluate(() => { const v = Crew.voyage(); return v && { status: v.status, cleared: v.encounter.cleared, cargo: v.cargo.length }; });
  ok('the returning captain gets the win and the bonus loot', won && won.status === 'sailing' && won.cleared && won.cargo === holdCount + 1, JSON.stringify({ holdCount, won }));
  /* ---- the course lock and the shared helm, captain and guest both playing */
  const sea = (pg) => pg.evaluate(() => { Game.g.state = 'play'; Game.g.mode = 'sail'; });
  const crew = (pg) => pg.evaluate(() => { Game.g.state = 'crew'; });
  await crew(cap4); await wait(400);
  const lockBtn = await tapAct(cap4, 'shiplock');
  ok('the captain can lock the course', !!lockBtn && lockBtn.h >= 44 && await cap4.evaluate(() => Crew.courseLocked()), JSON.stringify(lockBtn));
  await shot(cap4, 'captain-locked');
  await mate.waitForTimeout(5000);
  await crew(mate); await mate.waitForTimeout(400);
  await shot(mate, 'guest-locked');
  ok('a locked course cannot be cancelled by the crew', await mate.evaluate(() => Crew.guestCancel().then(() => false, (e) => e.message === 'THE CAPTAIN LOCKED THE COURSE')) && !!srv.members.cap.voyage);
  await tapAct(cap4, 'shiplock'); await mate.waitForTimeout(5000);
  await shot(mate, 'guest-unlocked');
  await tapAct(mate, 'guestcancel'); const armed = !!srv.members.cap.voyage;
  await tapAct(mate, 'guestcancel'); await mate.waitForTimeout(6000);
  ok('unlocked, a guest cancels with two taps', armed && await cap4.evaluate(() => !Crew.voyage()), JSON.stringify({ armed, left: srv.members.cap.voyage && srv.members.cap.voyage.status }));

  await sea(mate); await sea(cap4); await mate.waitForTimeout(1500);
  const s0 = await pos(mate);
  await mate.keyboard.press('x'); await mate.waitForTimeout(3000);
  const s1 = await pos(mate), s2 = await pos(cap4);
  ok('a guest takes a free helm and sails her', await mate.evaluate(() => Helm.mine()) && Math.hypot(s1.x - s0.x, s1.y - s0.y) > 20, JSON.stringify({ s0, s1 }));
  ok('the captain\'s screen follows the guest at the wheel', Math.hypot(s1.x - s2.x, s1.y - s2.y) < 60, JSON.stringify({ s1, s2 }));
  await cap4.keyboard.press('x'); await cap4.waitForTimeout(300);
  ok('one helm: the captain waits while a crewmate holds it', await cap4.evaluate(() => Helm.holder() === 'MATE' && Game.g.sloop.sail === 0), JSON.stringify([await cap4.evaluate(() => [Helm.holder(), Game.g.sloop.sail, Game.g.state, Game.g.mode, Crew.voyage() && Crew.voyage().status]), await mate.evaluate(() => [Helm.mine(), Game.g.sloop.sail, Game.g.state])]));
  await shot(mate, 'guest-helm');
  await mate.evaluate(() => { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; }); await mate.waitForTimeout(8000);
  ok('furled and left alone, the helm comes free', await mate.evaluate(() => !Helm.mine()) && await cap4.evaluate(() => !Helm.holder()));
  await cap4.keyboard.press('x'); await cap4.waitForTimeout(1000);
  await mate.keyboard.press('x'); await mate.waitForTimeout(500);
  ok('and the captain then has it to themselves', await mate.evaluate(() => !Helm.mine() && Helm.holder() === 'CAP'));
  await cap4.evaluate(() => { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; }); await mate.waitForTimeout(3500);
  await mate.keyboard.press('x'); await mate.waitForTimeout(800);
  await crew(cap4); await wait(300); await tapAct(cap4, 'shiplock'); await mate.waitForTimeout(6000);
  ok('locking takes the helm back', await mate.evaluate(() => !Helm.mine() && Helm.take() === 'THE CAPTAIN LOCKED THE COURSE'));
  await tapAct(cap4, 'shiplock'); await mate.waitForTimeout(5000);

  /* ---- steering while the captain is away leaves her where the crew put her */
  await sea(cap4);
  await cap4.close(); srv.away.add('cap'); await mate.waitForTimeout(5000);
  await mate.keyboard.press('x'); await mate.waitForTimeout(6500);
  await mate.evaluate(() => { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; }); await mate.waitForTimeout(8000);
  const spot = srv.members.cap.ship, held = await pos(mate);
  ok('the ship stays where the crew left her', !!spot?.parked && Math.hypot(spot.x - held.x, spot.y - held.y) < 40, JSON.stringify({ spot, held }));
  const cap5 = await cap.context().newPage();
  await srv.wire(cap5, 'cap'); srv.away.delete('cap');
  await cap5.goto(BASE);
  await cap5.waitForFunction(() => window.Crew && Crew.inWorld && Crew.inWorld() && !Crew.waitingForCrew(), null, { timeout: 30000 });
  await cap5.waitForTimeout(3000);
  const home = await pos(cap5);
  ok('the returning captain finds her there', Math.hypot(home.x - spot.x, home.y - spot.y) < 60, JSON.stringify({ spot, home }));
  await cap5.close();

  await mate.evaluate(() => { Game.g.state = 'crew'; });
  await tapAct(mate, 'shipleave', 'cap');
  await shot(mate, 'leave-warning');
  await tapAct(mate, 'shipyes'); await wait(2000);
  ok('LEAVE returns me to my own sloop at the Sea Dog', await mate.evaluate(() => {
    const p = Expedition.anchorage(World.islandById('seadog'));
    return !Crew.boarding() && Math.hypot(Game.g.sloop.x - p.x, Game.g.sloop.y - p.y) < 60;
  }));
  ok('no console or page errors', !errors.length, errors.slice(0, 4).join(' | '));
  for (const pg of [cap3, mate, late]) await pg.context().close();
}
await browser.close(); server.close();
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
