/* Headless coverage for the playtest paths the gate does not walk, at 390x844 and 844x390.
   Supabase is answered by a local mock: nothing leaves the machine.
   Run: KL_CHROME=/path/to/chromium node tools/verify-playtest-flows.mjs [--shots dir] */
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

/* ------------------------------------------------------------ mock crew server */
function mockServer(log, opts) {
  const world = { id: 'w1', name: 'TEST CREW', invite_code: 'ABC234', hoard: 0, tier: 0, kit: {}, owner: 'u0', members: 2, reset_epoch: 0 };
  let joined = false;
  return async (route) => {
    const url = new URL(route.request().url()), p = url.pathname, m = route.request().method();
    log.push(m + ' ' + p);
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return send({});
    if (p === '/auth/v1/signup') return send({ id: 'u1', identities: [{}] });
    if (p === '/auth/v1/token') return send({ access_token: 'a.b.c', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'tester@example.com' } });
    if (p === '/auth/v1/logout') return send({});
    if (p === '/rest/v1/kl_profiles') return send([]);
    if (p === '/rest/v1/rpc/kl_save_profile') {
      if (opts.saveDelay) await new Promise((r) => setTimeout(r, opts.saveDelay));
      log.push('SAVED'); return send({ ok: true, rev: 1 });
    }
    if (p === '/rest/v1/rpc/kl_join_world') { joined = true; return send(world); }
    if (p === '/rest/v1/rpc/kl_my_worlds') return send(joined ? [world] : []);
    if (p === '/rest/v1/rpc/kl_world_state') return send({ world, members: [], events: [], battles: [] });
    if (p === '/rest/v1/rpc/kl_hoard_add') { if (opts.offline) return send({ message: 'down' }, 503); return send({ world }); }
    return send(m === 'GET' ? [] : {});
  };
}

for (const v of [{ n: '390x844', width: 390, height: 844 }, { n: '844x390', width: 844, height: 390 }]) {
  tag = v.n;
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const errors = [], net = [], opts = {};
  pg.on('pageerror', (e) => errors.push('page: ' + e.message));
  pg.on('console', (m) => {
    /* the mock's deliberate 503 is reported by the browser itself */
    if (m.type() === 'error' && !(opts.offline && /503/.test(m.text()))) errors.push(m.text());
  });
  await pg.route(/supabase\.co/, mockServer(net, opts));

  const shot = async (n) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}-${v.n}.png` }); };
  const wait = (ms) => pg.waitForTimeout(ms);
  const css = (x, y) => pg.evaluate(([x, y]) => { const r = document.getElementById('screen').getBoundingClientRect(); return { x: r.left + x / Viewport.w * r.width, y: r.top + y / Viewport.h * r.height }; }, [x, y]);
  const tapBuf = async (x, y) => { const p = await css(x, y); await pg.touchscreen.tap(p.x, p.y); };
  const key = async (k, ms = 250) => { await pg.keyboard.press(k); await wait(ms); };
  const S = () => pg.evaluate(() => ({ state: Game.g.state, mode: Game.g.mode, extra: window.Extras && Extras.current(), isle: IslandDiorama.islandId && IslandDiorama.islandId() }));
  const introOff = () => pg.evaluate(() => (Viewport.landscape ? { x: Math.round((Viewport.w - 480) / 2), y: 0 } : { x: 0, y: Math.round(Viewport.h * 0.30) }));
  const boot = async () => { await pg.waitForFunction(() => window.Game && Game.state === 'title', null, { timeout: 60000 }); await wait(500); };

  try {
    /* ---------------- new game through the real title, picker, cutscene and bottle note */
    await pg.goto(BASE); await boot();
    const row = await pg.evaluate(() => { const r = Game.g.titleRows.find((q) => q.act === 'new'); return { x: Viewport.w / 2, y: r.y + r.h / 2 }; });
    await tapBuf(row.x, row.y); await wait(900);
    const cf = await pg.evaluate(() => { const h = (Game.g.hotspots || []).find((q) => q.act === 'pirateconfirm'); return h && { x: h.x + h.w / 2, y: h.y + h.h / 2 }; });
    if (cf) await tapBuf(cf.x, cf.y);
    for (let k = 0; k < 12 && await pg.evaluate(() => Intro.cutsceneActive()); k++) {
      await wait(500);
      const r = await pg.evaluate(() => Intro.cutSkipRect && (typeof Intro.cutSkipRect === 'function' ? Intro.cutSkipRect() : Intro.cutSkipRect));
      if (r) await tapBuf(r.x + r.w / 2, r.y + r.h / 2); else await key('Escape');
    }
    await pg.waitForFunction(() => IslandDiorama.introState(), null, { timeout: 30000 });
    for (let k = 0; k < 40; k++) {
      if (await pg.locator('#shipNameInput').isVisible().catch(() => false)) {
        await pg.locator('#shipNameInput').fill('TEST SLOOP'); await pg.locator('#shipNameInput').press('Enter'); await wait(900); continue;
      }
      const act = await pg.evaluate(() => (IslandDiorama.introState() ? IslandDiorama.introState().act : null));
      if (!act) break;
      const P = await pg.evaluate(() => IslandDiorama.introPoints()), o = await introOff();
      const bt = act === 'offer' && P.buttons[0];
      const q = act === 'wake' ? P.bottle : act === 'larinna' ? P.larinna : bt ? { x: bt.x + bt.w / 2, y: bt.y + bt.h / 2 } : { x: 240, y: 120 };
      await tapBuf(q.x + o.x, q.y + o.y); await wait(1100);
    }
    for (let k = 0; k < 8 && await pg.evaluate(() => Intro.castoffActive()); k++) await key('z', 900);
    await wait(800);
    ok('opening run reaches the open sea with a named sloop', (await S()).mode === 'sail' && await pg.evaluate(() => ShipName.get() === 'TEST SLOOP'), JSON.stringify(await S()));

    /* ---------------- the whole crossing to K-11, clock skipped in slices so the route code runs */
    const voyage = await pg.evaluate(() => {
      let y = Crew.voyage();
      if (!y || y.status !== 'sailing' || y.to !== 'seadog') { y = Crew.startVoyage('plunder', 'hoarders', 'seadog'); Expedition.begin(y); }
      Game.g.state = 'play';
      return { to: y.to, from: y.from, ms: y.arrivalAt - Date.now(), route: (y.worldPath || []).length, x: Game.g.sloop.x, y: Game.g.sloop.y };
    });
    ok('a routed course to K-11 exists', voyage.to === 'seadog' && voyage.route > 1, JSON.stringify(voyage));
    const track = [];
    for (let k = 0; k < 90; k++) {
      const st = await pg.evaluate((cut) => {
        /* close any recap or sea event so the clock keeps driving the sloop */
        if (Crew.voyage() && Crew.voyage().status === 'sailing') { if (window.Extras && Extras.current()) Extras.close(); Game.g.state = 'play'; }
        const y = Crew.voyage();
        if (y && y.status === 'sailing') {
          y.startedAt -= cut; y.arrivalAt -= cut; y.voyageEtaMs = y.arrivalAt;
          if (y.encounter) y.encounter.cleared = true;   /* sea fights are covered elsewhere */
        }
        return { status: y && y.status, x: Math.round(Game.g.sloop.x), y: Math.round(Game.g.sloop.y) };
      }, voyage.ms / 20);
      track.push(st); await wait(250);
      if (st.status !== 'sailing') break;
    }
    const end = await pg.evaluate(() => { const i = World.islandById('seadog'), y = Crew.voyage(); return { status: y && y.status, d: Math.round(Math.hypot(Game.g.sloop.x - i.sx, Game.g.sloop.y - i.sy)), logged: !!(y && y.arrivedLogged) }; });
    ok('the sloop travels the route', new Set(track.map((t) => t.x + ',' + t.y)).size > 8, JSON.stringify(track.slice(0, 4)));
    ok('the voyage arrives at K-11', end.logged, JSON.stringify(end));
    for (let k = 0; k < 5 && (await S()).state !== 'play'; k++) await key('z', 700);   /* read the voyage log */
    ok('the voyage log closes back to the helm', (await S()).state === 'play', JSON.stringify(await S()));
    for (let k = 0; k < 6 && (await S()).mode !== 'diorama'; k++) await key('z', 900);
    ok('docks and goes ashore at K-11 with A', (await S()).mode === 'diorama' && (await S()).isle === 'seadog', JSON.stringify(await S()));
    await shot('k11'); await pg.evaluate(() => IslandDiorama.leave()); await wait(800);

    /* ---------------- every port's anchorage is close enough for A to land */
    const far = await pg.evaluate(() => World.islands.filter((i) => !i.decor).filter((i) => {
      const p = Expedition.anchorage(i), n = p && (World.nearestLand(p.x, p.y, 150) || World.nearestShore(p.x, p.y, 155));
      return !n;
    }).map((i) => i.id));
    ok('arrival leaves every island within landing range', far.length === 0, far.join(' '));

    /* ---------------- no made-up crew, including ones left in an older save */
    ok('a new pirate has no placeholder crew', await pg.evaluate(() => Crew.friends().length === 0 && !/REDFIN|MATE SALT|OLD BARNACLE|SHARPEYE/.test(JSON.stringify(Crew.S))));

    /* ---------------- fishing and galley from the sloop */
    await pg.evaluate(() => { Game.g.state = 'play'; Game.g.mode = 'sail'; });
    await key('f', 700);
    ok('fishing opens from the rail', (await S()).extra === 'fish', JSON.stringify(await S()));
    await shot('fishing');
    for (let k = 0; k < 14; k++) await key('z', 500);
    for (let k = 0; k < 4 && (await S()).state === 'extra'; k++) await key('Escape', 600);
    ok('fishing closes back to the sea', (await S()).state === 'play', JSON.stringify(await S()));
    await pg.evaluate(() => Game.openDeck()); await wait(500); await key('ArrowDown', 700);
    ok('galley opens from the deck', (await S()).extra === 'galley', JSON.stringify(await S()));
    await shot('galley');
    for (let k = 0; k < 3; k++) await key('z', 400);
    for (let k = 0; k < 4 && (await S()).state === 'extra'; k++) await key('Escape', 600);
    ok('galley closes back to the deck', (await S()).state === 'deck', JSON.stringify(await S()));
    await pg.evaluate(() => { Game.g.state = 'play'; });

    /* ---------------- duel, dig and pick-lock from a real island marker */
    for (const act of ['duel', 'dig', 'lock']) {
      let spot = null;
      for (const isle of ['b9crescent', 'rimecay']) {
        spot = await pg.evaluate(async ([isle, act]) => {
          const ids = [isle].concat(World.islands.map((i) => i.id).filter((id) => IslandDiorama.forIsland(id)));
          for (const id of ids) {
            if (!IslandDiorama.forIsland(id) || !IslandDiorama.enterForIsland(id)) continue;
            for (let t = 0; t < 200 && (IslandDiorama.state().loading || !IslandDiorama.state().data); t++) await new Promise((r) => setTimeout(r, 50));
            const h = (IslandDiorama.state().data.hotspots || []).find((q) => q.action === act);
            if (h) return { isle: id, id: h.id };
            IslandDiorama.leave();
          }
          return null;
        }, [isle, act]);
        if (spot) break;
      }
      ok(act + ' marker found on an island', !!spot);
      if (!spot) continue;
      await wait(900);
      await pg.evaluate((id) => { IslandDiorama.state().dlg = null; IslandDiorama.focusHotspot(id); }, spot.id);
      await wait(800);
      const btn = await pg.evaluate(() => {
        const b = IslandDiorama.state().buttons.find((r) => r.w === 148);
        const o = Viewport.landscape ? { x: Math.round((Viewport.w - 480) / 2), y: 0 } : { x: 0, y: Math.round(Viewport.h * 0.30) };
        return b && { x: b.x + b.w / 2 + o.x, y: b.y + b.h / 2 + o.y };
      });
      if (btn) await tapBuf(btn.x, btn.y);
      await wait(900);
      const opened = await pg.evaluate(() => (Minigame.active() ? Minigame.state().kind : null));
      ok(act + ' opens from its button', !!opened && (act !== 'lock' || /lock|vault/.test(opened)), 'kind ' + opened + ' at ' + spot.isle);
      await shot(act);
      for (let k = 0; k < 90 && await pg.evaluate(() => Minigame.active() && Minigame.state().phase === 'play'); k++) {
        if (act === 'duel') await pg.evaluate(() => { const A = window.BossArena && BossArena.state(); if (A && A.hero) { A.hero.inv = 0; if (A.phase === 'play') { A.hero.x = A.boss.x; A.hero.y = A.boss.y + 34; A.hero.hp = Math.min(A.hero.hp, 1); } } });
        await key('z', act === 'duel' ? 300 : 450);
      }
      const done = await pg.evaluate(() => (Minigame.active() ? Minigame.state().phase : 'closed'));
      ok(act + ' reaches a result', done === 'done' || done === 'closed', done);
      for (let k = 0; k < 5 && await pg.evaluate(() => Minigame.active()); k++) { await wait(900); await tapBuf(await pg.evaluate(() => Viewport.w / 2), await pg.evaluate(() => Viewport.h / 2)); }
      ok(act + ' closes back to the island', !(await pg.evaluate(() => Minigame.active())) && (await S()).mode === 'diorama', JSON.stringify(await S()));
      await pg.evaluate(() => IslandDiorama.leave()); await wait(700);
    }

    /* ---------------- Thieves' Haven: walk in on the captain */
    await pg.evaluate(() => { Game.g.state = 'play'; Dungeon.open({ islandId: 'thieves' }); }); await wait(1800);
    const plan = await pg.evaluate(() => {
      for (let i = 0; i < 20; i++) { if (!Dungeon.warp(i, false)) break; if (Dungeon.info().roomType === 'vault') { const I = Dungeon.info(); return { vault: i, nodes: I.nodes, edges: I.edges }; } }
      return null;
    });
    ok("Thieves' Haven has a captain's vault", !!plan);
    if (plan) {
      const link = plan.edges.map((e) => (Array.isArray(e) ? e : [e.a, e.b])).find((e) => e.includes(plan.vault));
      const from = link[0] === plan.vault ? link[1] : link[0];
      const a = plan.nodes.find((n) => n.id === from), b = plan.nodes.find((n) => n.id === plan.vault);
      const dir = b.gx > a.gx ? 'E' : b.gx < a.gx ? 'W' : b.gy > a.gy ? 'S' : 'N';   /* nodes are a grid */
      /* the vault's brass lock opens after enough cleared rooms: clear the others, ending next door */
      for (const id of plan.nodes.map((n) => n.id).filter((id) => id !== plan.vault && id !== from).concat(from)) {
        await pg.evaluate((id) => { Dungeon.warp(id, false); Dungeon.gvEnemies().forEach((_, i) => Dungeon.gvKill(i)); }, id);
        await wait(700);
      }
      await wait(900);
      const door = { N: [240, 24], S: [240, 310], W: [8, 168], E: [472, 168] }[dir];
      /* steer with held movement keys; sidestep when a prop is in the way */
      let last = null, stuck = 0, side = 1;
      for (let k = 0; k < 160; k++) {
        const I = await pg.evaluate(() => ({ room: Dungeon.info().roomId, p: Dungeon.info().player, arena: Minigame.arenaActive() }));
        if (I.arena || I.room === plan.vault) break;
        const dx = door[0] - I.p.x, dy = door[1] - I.p.y;
        let k1 = null;
        if (dir === 'N' || dir === 'S') k1 = Math.abs(dx) > 10 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
        else k1 = Math.abs(dy) > 10 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : (dx > 0 ? 'ArrowRight' : 'ArrowLeft');
        stuck = last && Math.hypot(I.p.x - last.x, I.p.y - last.y) < 2 ? stuck + 1 : 0; last = I.p;
        if (stuck > 2) { k1 = (k1 === 'ArrowUp' || k1 === 'ArrowDown') ? (side > 0 ? 'ArrowRight' : 'ArrowLeft') : (side > 0 ? 'ArrowDown' : 'ArrowUp'); if (stuck > 7) { stuck = 0; side = -side; } }
        await pg.keyboard.down(k1); await wait(220); await pg.keyboard.up(k1);
        await pg.evaluate(() => Dungeon.gvKill && Dungeon.info().roomType !== 'vault' && Dungeon.gvEnemies().forEach((_, i) => Dungeon.gvKill(i)));
      }
      await pg.waitForFunction(() => Minigame.arenaActive(), null, { timeout: 8000 }).catch(() => {});
      const arena = await pg.evaluate(() => Minigame.arenaActive());
      ok('walking through the vault door starts the captain fight', arena, dir + ' door, ' + JSON.stringify(await pg.evaluate(() => ({ room: Dungeon.info().roomId, p: Dungeon.info().player }))));
      if (arena) {
        await shot('captain');
        /* input safety inside the fight */
        await pg.waitForFunction(() => Minigame.arenaInfo().phase === 'play', null, { timeout: 10000 });
        await pg.keyboard.down('ArrowLeft'); await wait(120);
        await pg.evaluate(() => window.dispatchEvent(new Event('blur')));
        ok('blur releases held arena keys', await pg.evaluate(() => Object.keys(BossArena.state().keys).length === 0));
        await pg.keyboard.up('ArrowLeft');
        await pg.evaluate(() => Account.open()); await wait(200);
        await pg.keyboard.down('ArrowLeft');
        ok('keys do not reach the fight behind the Account box', await pg.evaluate(() => !BossArena.state().keys.ArrowLeft));
        await pg.keyboard.up('ArrowLeft'); await pg.evaluate(() => Account.close());
        await pg.evaluate(() => BossArena.leave()); await wait(900);
      }
    }
    await pg.evaluate(() => { if (Minigame.active()) Minigame.close(); }); await wait(300);
    await pg.keyboard.down('ArrowRight'); await wait(150);
    await pg.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const x0 = await pg.evaluate(() => Dungeon.info() && Dungeon.info().player.x); await wait(600);
    const x1 = await pg.evaluate(() => Dungeon.info() && Dungeon.info().player.x);
    ok('pagehide releases held dungeon keys', x0 !== null && Math.abs(x1 - x0) < 12, x0 + ' -> ' + x1);
    await pg.keyboard.up('ArrowRight');

    /* ---------------- audio recovers on the next gesture, even inside the dungeon */
    const audio = await pg.evaluate(async () => {
      const proto = (window.AudioContext || window.webkitAudioContext).prototype;
      const real = proto.resume; let calls = 0;
      Object.defineProperty(BaseAudioContext.prototype, 'state', { configurable: true, get() { return window.__audioState || 'running'; } });
      proto.resume = function () { calls++; window.__audioState = 'running'; return real.call(this); };
      window.__audioState = 'interrupted';
      window.dispatchEvent(new PointerEvent('pointerdown'));
      const n = calls; proto.resume = real; delete window.__audioState;
      return n;
    });
    ok('an interrupted AudioContext is resumed by a tap', audio > 0, 'resume calls ' + audio);
    await pg.evaluate(() => Dungeon.close()); await wait(900);

    /* ---------------- story win keeps bounty counters and grants the sails for good */
    await pg.evaluate(() => { Game.g.state = 'play'; Extras.stat('event', 3); Cmd.bump('bounty', 2); });
    const before = await pg.evaluate(() => ({ event: Extras.S().daily.prog.event, bounty: Cmd.count('bounty') }));
    await pg.evaluate(() => Extras.open('storyduel')); await wait(1200);
    await pg.waitForFunction(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, { timeout: 15000 });
    for (let k = 0; k < 60 && await pg.evaluate(() => Minigame.arenaInfo().phase === 'play'); k++) {
      await pg.evaluate(() => { const A = BossArena.state(); A.hero.inv = 999; A.boss.hp = 1; A.boss.armor = 0; A.hero.x = A.boss.x; A.hero.y = A.boss.y + 40; });
      await key('z', 250);
    }
    await wait(900);
    for (let k = 0; k < 4 && await pg.evaluate(() => Minigame.active()); k++) { await key('Space', 900); }
    await wait(600); await shot('hoarder-won');
    for (let k = 0; k < 4 && !(await pg.evaluate(() => Story.st().won)); k++) await key('z', 700);
    ok('beating the Gold Hoarder records the win', !!(await pg.evaluate(() => Story.st().won)));
    const after = await pg.evaluate(() => ({ event: Extras.S().daily.prog.event, bounty: Cmd.count('bounty') }));
    ok('event and bounty counters survive the win', after.event === before.event && after.bounty === before.bounty, JSON.stringify({ before, after }));
    await pg.evaluate(() => { Cosmetics.equip('hull_relic'); Crew.save(); Game.save(); });
    await pg.reload(); await boot(); await tapBuf(await pg.evaluate(() => Viewport.w / 2), await pg.evaluate(() => { const r = Game.g.titleRows.find((q) => q.act !== 'new'); return r.y + r.h / 2; })); await wait(1500);
    const relic = await pg.evaluate(() => { const c = Cosmetics.cos(), L = Art.LIVERIES[c.ship.livery]; return { owned: !!c.owned.hull_relic, worn: L && L.name }; });
    ok('GOLDEN RELIC SAILS are still owned and flying after a reload', relic.owned && relic.worn === 'GOLDEN RELIC SAILS', JSON.stringify(relic));

    /* ---------------- an older save that still holds the placeholders is cleaned on load */
    await pg.evaluate(() => {
      Crew.S.friends.push({ id: 'friend0', name: 'CAPT. REDFIN', voyage: null });
      Crew.S.voyage = Crew.S.voyage || { id: 'vx', status: 'done' };
      Crew.S.voyage.firstMate = { id: 'friend0', name: 'CAPT. REDFIN' };
      Crew.S.boarding = { owner: 'friend0', name: 'CAPT. REDFIN', voyage: 'x', at: Date.now() };
      Crew.save();
    });
    await pg.reload(); await boot();
    ok('an old save loses the placeholder crew on reload', await pg.evaluate(() => Crew.friends().length === 0 && !Crew.boarding() && !(Crew.voyage() && Crew.voyage().firstMate)));

    /* ---------------- invite link, signup, sign in, join, sign out */
    await pg.goto(BASE + '?invite=ABC234'); await pg.waitForSelector('#fEmail', { state: 'visible', timeout: 30000 });
    ok('an invite link opens the account box', true);
    const s0 = (await S()).state;
    await pg.evaluate(() => document.activeElement && document.activeElement.blur());
    await key('ArrowDown'); await key('z');
    ok('keys do not reach the title behind the account box', (await S()).state === s0, s0 + ' -> ' + (await S()).state);
    await pg.fill('#fEmail', 'tester@example.com'); await pg.fill('#fPass', 'test-password-1');
    await pg.locator('[data-act="signup"]').tap(); await wait(900);
    ok('signup asks the player to confirm the e-mail', /CONFIRM|E-?MAIL/i.test(await pg.locator('#acBody').innerText()));
    await shot('signup');
    await pg.fill('#fEmail', 'tester@example.com'); await pg.fill('#fPass', 'test-password-1');
    await pg.locator('[data-act="signin"]').tap(); await wait(1800);
    ok('sign in joins the invited world', net.includes('POST /rest/v1/rpc/kl_join_world') && /TEST CREW/i.test(await pg.locator('#acBody').innerText()), (await pg.locator('#acBody').innerText()).slice(0, 160));
    await shot('joined');

    opts.offline = true;
    await pg.evaluate(() => Crew.addHoard(40)); await wait(500);
    ok('a hoard deposit made offline waits in the outbox', await pg.evaluate(() => Crew.pending() > 0));
    await pg.locator('[data-act="signout"]').tap(); await wait(1500);
    ok('sign out warns before dropping unsent actions', await pg.evaluate(() => Cloud.signedIn()) && /NOT SENT/.test(await pg.locator('#acMsg, #acBody').first().evaluate((e) => e.closest('.acbox').innerText)));
    opts.offline = false; opts.saveDelay = 900;
    await pg.evaluate(() => Game.save()); net.length = 0;
    await pg.locator('[data-act="signout"]').tap(); await wait(4000);
    const order = net.filter((l) => l === 'SAVED' || /logout|kl_hoard_add/.test(l));
    ok('sign out sends the save and the outbox first', order.indexOf('SAVED') >= 0 && order.indexOf('POST /auth/v1/logout') > order.indexOf('SAVED') && order.indexOf('POST /rest/v1/rpc/kl_hoard_add') >= 0 && order.indexOf('POST /auth/v1/logout') > order.indexOf('POST /rest/v1/rpc/kl_hoard_add'), order.join(' | '));
    ok('signed out', !(await pg.evaluate(() => Cloud.signedIn())));
  } catch (e) {
    ok('run completed', false, e.message.split('\n')[0]);
    await shot('crash');
  }
  ok('zero console and page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
  await ctx.close();
}
await browser.close();
server.close();
console.log('\n' + passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
