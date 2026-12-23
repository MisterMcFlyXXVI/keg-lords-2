/* Gamer audit capture runner. Usage: node _run.mjs <844|390> <S|U|M|B> */
import { startServer, launch, makeView, newVoyageToSail, OUT } from './_lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const SHORT = process.argv[2] || '844';
const SECTION = process.argv[3] || 'S';
const VIEWS = { '844': { name: '844x390', short: '844', width: 844, height: 390, dpr: 1 }, '390': { name: '390x844', short: '390', width: 390, height: 844, dpr: 2 } };
const view = VIEWS[SHORT];
fs.mkdirSync(OUT, { recursive: true });
const repFile = path.join(OUT, `_rep-${SHORT}-${SECTION}.json`);
const rec = fs.existsSync(repFile) ? JSON.parse(fs.readFileSync(repFile, 'utf8')) : { caps: {}, info: {}, errors: { page: [], console: [] }, notes: {} };
rec.errors = { page: [], console: [] };
const srv = await startServer(); const browser = await launch();
const H = await makeView(browser, view, srv.url, rec, null);
H.page.setDefaultTimeout(12000);
await H.context.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(srv.url) || u.startsWith('data:') || u.startsWith('blob:')) route.continue(); else route.abort(); });
const { page, waitFor, sleep, snap, mark, bufTap, sceneTap, resetBase, enterIsland } = H;
const step = async (name, fn) => { try { await fn(); } catch (e) { rec.notes[name] = String(e.message || e).slice(0, 200); console.log('ERR ' + name + ' :: ' + String(e.message || e).slice(0, 160)); } };
const shot = async (id, meta, ms) => { await snap(id, meta, ms); rec.notes['ok_' + id] = 1; };

async function boot() {
  await page.goto(H.base + '/?gamer=' + SHORT, { waitUntil: 'load', timeout: 120000 });
  await waitFor(() => window.Game && Game.g && Game.state === 'title' && Game.g.hotspots && Game.g.hotspots.length > 0, null, 120000);
  await sleep(450);
}

if (SECTION === 'S') {
  await step('S-flow', async () => {
    await newVoyageToSail(H, { titleSnap: true, pirateSnap: true, wantCut: true, introAll: true });
  });
  await step('S-04', async () => {
    await page.evaluate(() => {
      const g = Game.g; g.mode = 'sail'; g.state = 'play';
      if (window.Crew && (!Crew.S.voyage || Crew.S.voyage.status === 'done')) { try { Crew.startVoyage('merrick', 'hoarders'); } catch (e) { } }
      g.sloop.sail = 2; g.sloop.angle = 0.2;
    });
    await sleep(1300);
    await page.evaluate(() => { const g = Game.g; g.sloop.sail = 2; });
    await sleep(300);
    await shot('S-04', { label: 'Open sea sailing (mid-voyage)', note: 'ship, wake, HUD, touch helm' });
    mark('S-04', await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, sail: Game.g.sloop.sail, speed: Math.round(Game.g.sloop.speed), voyage: !!(Crew.S.voyage), x: Math.round(Game.g.sloop.x), y: Math.round(Game.g.sloop.y), hud: (Game.g.hotspots || []).length })));
  });
  await step('S-05', async () => {
    await page.evaluate(() => {
      const g = Game.g; if (window.Crew && (!Crew.S.voyage || Crew.S.voyage.status === 'done')) { try { Crew.startVoyage('merrick', 'hoarders'); } catch (e) { } }
      if (window.Arc && Arc.addKeg) { try { Arc.addKeg(2); } catch (e) { } }
      Game.openDeck();
    });
    await sleep(800);
    await shot('S-05', { label: 'Behind-the-helm deck view', note: 'deck / watch view with active voyage' });
    mark('S-05', await page.evaluate(() => ({ state: Game.state, mode: Game.g.mode, voyage: !!(Crew.S.voyage), cur: Extras.current && Extras.current() })));
    await resetBase();
  });
  await step('S-06', async () => {
    await page.evaluate(() => {
      try { localStorage.setItem('kl_arc_v1', JSON.stringify({ bottle: true, sloop: true, seadog: true, maiden: true, crew: true, xmap: true })); } catch (e) { }
      const g = Game.g; g.mode = 'sail'; g.state = 'play';
      if (window.Crew && (!Crew.S.voyage || Crew.S.voyage.status === 'done')) { try { Crew.startVoyage('merrick', 'hoarders'); } catch (e) { } }
      if (window.Arc && Arc.addKeg) { try { Arc.addKeg(2); } catch (e) { } }
      Extras.S().we = { v: 2, kind: 'fort', x: Math.round(g.sloop.x + 1500), y: Math.round(g.sloop.y), fort: null, anchor: null, born: Date.now(), until: Date.now() + 1800000 };
      g.sloop.angle = 0;
      Game.openDeck();
    });
    await sleep(900);
    await shot('S-06', { label: 'Horizon world-event cloud - Green-Eyed Skull Cloud (Fort Raid)', note: 'cloud layer over the deck watch horizon' });
    await page.evaluate(() => { if (Extras.S().we) Extras.S().we.kind = 'fleet'; }); await sleep(500);
    await shot('S-06b', { label: 'Horizon world-event cloud - Galleon Cloud (Skeleton Fleet)', note: 'kind=fleet + Flameheart taunt' });
    await page.evaluate(() => { if (Extras.S().we) Extras.S().we.kind = 'ember'; }); await sleep(500);
    await shot('S-06c', { label: 'Horizon world-event cloud - Ember Tornado (Volcanic Boss)', note: 'kind=ember' });
    mark('S-06', await page.evaluate(() => ({ we: Extras.S().we && Extras.S().we.kind, mode: Game.g.mode, state: Game.state })));
    await resetBase();
  });
  await step('S-07', async () => {
    await enterIsland('d10-golden-sands-outpost', 'merrick');
    await shot('S-07', { label: 'Golden Sands (D-10) diorama overview', note: 'overview + pins' });
    await page.evaluate(() => { const s = IslandDiorama.state(); s.zoom = Math.min(3.2, (s.zoom || 1) * 2.1); });
    await sleep(500);
    await shot('S-07b', { label: 'Golden Sands diorama zoomed detail', note: 'zoom x~2.1' });
    mark('S-07', await page.evaluate(() => { const s = IslandDiorama.state(); return { slug: s.slug, zoom: +Number(s.zoom).toFixed(2), cx: Math.round(s.cx), cy: Math.round(s.cy), pins: (s.data.hotspots || []).length }; }));
    await resetBase();
    await enterIsland('r8-galleons-grave-outpost', 'galleon');
    await shot('S-07c', { label: "Galleon's Grave (R-8) alternate biome diorama", note: 'alternate biome' });
    await resetBase();
    await enterIsland('c21-rimehold-outpost', 'rimehold');
    await shot('S-07d', { label: 'Rimehold (C-21) glacial alternate biome diorama', note: 'alternate biome' });
    await resetBase();
  });
  await step('S-08', async () => {
    await page.evaluate(() => { Game.g.state = 'restore'; }); await sleep(500);
    await shot('S-08', { label: 'K-11 Hideout exterior (restoration state)', note: 'restore cabinet' });
    mark('S-08', await page.evaluate(() => ({ state: Game.state, hot: (Game.g.hotspots || []).length })));
    await page.evaluate(() => { Restoration.openRoom(); }); await sleep(600);
    await shot('S-08b', { label: 'K-11 Grand Summit Tavern interior', note: 'tavernroom' });
    mark('S-08b', await page.evaluate(() => ({ state: Game.state, hot: (Game.g.hotspots || []).length })));
    await resetBase();
  });
}
if (SECTION === 'U') {
  await boot();
  await step('U-01', async () => {
    await page.evaluate(() => { Game.g.state = 'map'; Game.g.mapTab = 0; Game.g.mapFrom = 'play'; Game.g.chartFollow = false; Game.g.mapPopup = null; Game.g.mapSel = null; Game.g.mapFocus = null; }); await sleep(500);
    await shot('U-01', { label: 'Sea Chart overview', note: 'zoomed-out chart, default tab' });
    await page.evaluate(() => { try { UI.mapFocus && UI.mapFocus('merrick'); } catch (e) { } if (Game.openChartFocus) Game.openChartFocus('merrick'); }); await sleep(600);
    await shot('U-01b', { label: 'Sea Chart focused island pin cluster', note: 'openChartFocus merrick' });
    mark('U-01', await page.evaluate(() => ({ state: Game.state, sel: Game.g.mapSel, popup: Game.g.mapPopup, tab: Game.g.mapTab, keys: Object.keys(Game.g).filter(k => /map|chart/i.test(k)) })));
    await resetBase();
  });
  await step('U-02', async () => {
    await page.evaluate(() => { Game.g.state = 'tavern'; Game.g.tavernScroll = 0; }); await sleep(500);
    await shot('U-02', { label: 'Outpost tavern ledger (The Glorious Sea Dog)', note: 'tavern cabinet + footer' });
    mark('U-02', await page.evaluate(() => ({ state: Game.state, hot: (Game.g.hotspots || []).map(h => String(h.act || h.label || '')).slice(0, 24) })));
    await resetBase();
  });
  await step('U-03', async () => {
    await page.evaluate(() => { Game.g.state = 'shop'; Game.g.shopCat = 0; Game.g.shopSel = 0; Game.g.shopScroll = 0; }); await sleep(450);
    await shot('U-03', { label: 'Shipwright / market shop cabinet (cat 0)', note: 'legacy shop state' });
    await page.evaluate(() => { Game.g.shopCat = 1; Game.g.shopSel = 0; }); await sleep(350);
    await shot('U-03b', { label: 'Clothier tab in market shop cabinet', note: 'shopCat 1' });
    await page.evaluate(() => { Game.g.shopCat = 2; Game.g.shopSel = 0; }); await sleep(350);
    await shot('U-03c', { label: 'Equipment tab in market shop cabinet', note: 'shopCat 2' });
    mark('U-03', await page.evaluate(() => ({ state: Game.state, cat: Game.g.shopCat, hot: (Game.g.hotspots || []).map(h => String(h.act || h.label || '')).slice(0, 20) })));
    await resetBase();
    await page.evaluate(() => { Town.open('shipwright'); }); await sleep(600);
    await shot('U-03d', { label: 'Town shipwright storefront cabinet', note: 'Town.open shipwright' });
    mark('U-03d', await page.evaluate(() => ({ cur: Extras.current(), state: Game.state })));
    await resetBase();
    await page.evaluate(() => { Town.open('weapons'); }); await sleep(500);
    await shot('U-03e', { label: 'Town weaponsmith storefront cabinet', note: 'Town.open weaponsmith' });
    await resetBase();
    await page.evaluate(() => { Town.open('cloth'); }); await sleep(500);
    await shot('U-03f', { label: 'Town clothier/tailor storefront cabinet', note: 'Town.open clothier' });
    await resetBase();
    await page.evaluate(() => { Town.open('outfit'); }); await sleep(500);
    await shot('U-03g', { label: 'Town equipment outfitter storefront cabinet', note: 'Town.open outfitter' });
    await resetBase();
  });
  await step('U-04', async () => {
    await page.evaluate(() => { Game.g.state = 'crew'; }); await sleep(400);
    await shot('U-04', { label: 'Crew roster cabinet', note: 'crew state' });
    await resetBase();
    await page.evaluate(() => { Game.g.state = 'voyage'; }); await sleep(400);
    await shot('U-04b', { label: 'Voyage board cabinet', note: 'voyage state' });
    await resetBase();
    await page.evaluate(() => { Extras.open('hub'); }); await sleep(400);
    await shot('U-04c', { label: 'Ship actions hub', note: 'Extras hub' });
    await resetBase();
    await page.evaluate(() => { Extras.openHub(1); }); await sleep(400);
    await shot('U-04d', { label: 'Loot Hold - BAG tab', note: 'openHub(1)' });
    await resetBase();
    await page.evaluate(() => { Extras.open('recap'); }); await sleep(400);
    await shot('U-04e', { label: "Captain's Log recap", note: 'Extras recap' });
    await resetBase();
    mark('U-04', await page.evaluate(() => ({ state: Game.state })));
  });
  await step('U-05', async () => {
    await page.evaluate(() => { Cmd.open(); }); await sleep(500);
    await shot('U-05', { label: 'Commendations ledger', note: 'Cmd.open' });
    mark('U-05', await page.evaluate(() => ({ state: Game.state, hot: (Game.g.hotspots || []).length })));
    await resetBase();
    await page.evaluate(() => { Extras.open('talltales'); }); await sleep(500);
    await shot('U-05b', { label: 'Tall Tales story log', note: 'talltales' });
    await resetBase();
    await page.evaluate(() => { Extras.open('scroll'); }); await sleep(500);
    await shot('U-05c', { label: "Cartographer's trail / riddle scroll", note: 'Extras scroll' });
    mark('U-05c', await page.evaluate(() => ({ cur: Extras.current() })));
    await resetBase();
  });
  await step('U-06', async () => {
    await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.openHub(5); }); await sleep(550);
    await shot('U-06', { label: "Captain's Log - Field Journal tab", note: 'openHub(5)' });
    mark('U-06', await page.evaluate(() => ({ cur: Extras.current(), tab: Extras.util.M && Extras.util.M.tab })));
    await resetBase();
    await page.evaluate(() => { Extras.openHub(6); }); await sleep(550);
    await shot('U-06b', { label: "Captain's Log - Story Log tab", note: 'openHub(6)' });
    mark('U-06b', await page.evaluate(() => ({ cur: Extras.current(), tab: Extras.util.M && Extras.util.M.tab })));
    await resetBase();
    await page.evaluate(() => { Extras.open('storypuzzle', { k: 'cove' }); }); await sleep(500);
    await shot('U-06c', { label: 'Story riddle site', note: 'storypuzzle' });
    await resetBase();
  });
  await step('U-07', async () => {
    /* Account modal: opening it crashes the headless Chromium renderer in this VM (see report note). Capture the founder reset modal instead. */
    rec.notes['U-07'] = 'Account.open() / tapping the title ACCOUNT hotspot crashed the headless Chromium renderer (Target crashed) in this VM; no screenshot captured. Needs live/device test.';
    await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'crew'; if (window.Screens && Screens.resetAct) Screens.resetAct(1); }); await sleep(450);
    await shot('U-07b', { label: 'Founder reset modal (step 1 of 2)', note: 'Screens.resetAct(1); offline crew founder = true' });
    mark('U-07b', await page.evaluate(() => ({ open: window.Screens && Screens.resetOpen ? Screens.resetOpen() : null, founder: window.Crew && Crew.isFounder ? Crew.isFounder() : null, state: Game.state })));
  });
}
if (SECTION === 'M') {
  await boot();
  const startMg = async (hotspotId) => {
    await page.evaluate((id) => { IslandDiorama.focusHotspot(id); IslandDiorama.pressA(); }, hotspotId);
    await waitFor(() => window.Minigame && Minigame.active() && Minigame.state().phase === 'play', null, 8000);
    await sleep(120);
  };
  const finishMg = async () => {
    await page.evaluate(() => { if (Minigame.active()) Minigame.a(); });
    await sleep(250);
    await page.evaluate(() => { if (Minigame.active()) { try { Minigame.close(); } catch (e) { } } if (window.IslandDiorama && IslandDiorama.state().challenge) { try { IslandDiorama.pressB(); } catch (e) { } } });
    await sleep(160);
  };
  await step('M-01', async () => {
    await enterIsland('g16-plunder-valley', 'plunder');
    await startMg('cache');
    await page.evaluate(() => { const s = Minigame.state(); if (s.d) { s.d.marker = Math.max(0.02, s.d.center - 0.02); s.d.dir = 1; s.d.swing = 0.08; } });
    await sleep(100);
    await shot('M-01', { label: 'X-Marks-the-Spot dig (active)', note: 'sweet-spot strike' });
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => { const s = Minigame.state(); if (s.d && s.phase === 'play' && !s.d.latched) { s.d.marker = s.d.center; Minigame.a(); } });
      await sleep(160);
      if (await page.evaluate(() => Minigame.state().phase === 'done')) break;
    }
    await waitFor(() => Minigame.state().phase === 'done', null, 5000).catch(() => { });
    await sleep(200);
    await shot('M-01b', { label: 'X-Marks-the-Spot dig (result ribbon)', note: JSON.stringify(await page.evaluate(() => ({ hit: Minigame.state().hit, paid: Minigame.state().paid }))) });
    await finishMg();
  });
  await step('M-02', async () => {
    await startMg('riddle');
    await page.evaluate(() => { const s = Minigame.state(); if (s.v) { s.v.sel = 1; if (s.v.rings[0]) s.v.rings[0].step = 0; } });
    await sleep(120);
    await shot('M-02', { label: 'Riddle Cipher / Ancient Vault rings (active)', note: 'rings + riddle' });
    await page.evaluate(() => {
      const s = Minigame.state(); if (!s.v) return; const n = s.v.rings.length;
      for (let i = 0; i < n; i++) { s.v.sel = i; let g = 0; while (s.v.rings[i].step !== 0 && g++ < 9) Minigame.a(); }
    });
    await waitFor(() => Minigame.state().phase === 'done', null, 5000).catch(() => { });
    await sleep(200);
    await shot('M-02b', { label: 'Riddle Cipher / Ancient Vault rings (result ribbon)', note: JSON.stringify(await page.evaluate(() => ({ hit: Minigame.state().hit, paid: Minigame.state().paid }))) });
    await finishMg();
  });
  await step('M-04', async () => {
    await page.evaluate(() => { Game.g.carry = { curse: 'sorrow', calm: 0, heat: 0 }; });
    await startMg('riddle');
    await shot('M-03', { label: 'Cursed chest pin-tumbler lockpick (active)', note: 'cursed chest lock stage' });
    await page.evaluate(() => { const s = Minigame.state(); const l = s.l; if (!l) return; let g = 0; while (l.stage === 'pick' && g++ < 8) { const p = l.pins[l.active]; if (!p) break; p.lift = p.target; Minigame.a(); } });
    await sleep(120);
    await page.evaluate(() => { const sh = Minigame.state().l.shanty; sh.notes = [{ lane: 0, y: sh.line - 54, gone: false }, { lane: 1, y: sh.line - 8, gone: false }, { lane: 2, y: sh.line - 30, gone: false }]; });
    await sleep(100);
    await shot('M-04', { label: 'Shanty-Soothe 3-lane musical calm (active)', note: 'after lockpick stage' });
    await page.evaluate(() => { const s = Minigame.state(); const l = s.l; const sh = l.shanty; for (let i = 0; i < sh.need; i++) { sh.notes = [{ lane: 0, y: sh.line, gone: false }]; l.sel = 0; Minigame.a(); } });
    await waitFor(() => Minigame.state().phase === 'done', null, 5000).catch(() => { });
    await sleep(200);
    await shot('M-04b', { label: 'Shanty-Soothe (result ribbon)', note: JSON.stringify(await page.evaluate(() => ({ hit: Minigame.state().hit, paid: Minigame.state().paid }))) });
    await finishMg();
    await page.evaluate(() => { Game.g.carry = null; });
  });
  await step('M-03', async () => {
    await enterIsland('b13-mermaids-hideaway', 'mermaids');
    await startMg('riddle');
    await page.evaluate(() => { const s = Minigame.state(); const l = s.l; if (l && l.pins[0]) { l.pins[0].lift = l.pins[0].target; l.active = 0; l.picks = 3; } });
    await sleep(120);
    await shot('M-03b', { label: 'Pin-tumbler lockpick on a shore treasure (active)', note: 'clean lock, shear line' });
    await page.evaluate(() => { const s = Minigame.state(); const l = s.l; if (!l) return; let g = 0; while (l.active < l.pins.length && g++ < 8) { const p = l.pins[l.active]; p.lift = p.target; Minigame.a(); } });
    await waitFor(() => Minigame.state().phase === 'done', null, 5000).catch(() => { });
    await sleep(200);
    await shot('M-03c', { label: 'Pin-tumbler lockpick (result ribbon)', note: JSON.stringify(await page.evaluate(() => ({ hit: Minigame.state().hit, paid: Minigame.state().paid }))) });
    await finishMg();
    await enterIsland('g16-plunder-valley', 'plunder');
  });
  await step('M-05', async () => {
    await startMg('captain');
    await page.evaluate(() => { const s = Minigame.state(); if (s.u) { s.u.hp = 3; s.u.foe = 2; s.u.atk = 'slash'; s.u.phase = 'window'; s.u.wind = 1.0; s.u.t = 0.6; s.u.stagger = 0; s.u.lean = 0; } });
    await sleep(150);
    await shot('M-05', { label: 'Captain Duel (active parry wind-up)', note: 'duel with parry window' });
    await page.evaluate(() => { const s = Minigame.state(); const u = s.u; if (!u || s.phase !== 'play') return; u.phase = 'window'; u.atk = 'slash'; u.wind = 1.0; u.t = 0.6; u.strike = false; Minigame.a(); });
    await sleep(80);
    await shot('M-05b', { label: 'Captain Duel (PARRY! callout)', note: 'parry stagger callout' });
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => { const s = Minigame.state(); const u = s.u; if (!u || s.phase !== 'play') return; u.phase = 'window'; u.atk = 'slash'; u.wind = 1.0; u.t = 0.6; u.strike = false; Minigame.a(); Minigame.a(); });
      await sleep(80);
    }
    await waitFor(() => Minigame.state().phase === 'done', null, 5000).catch(() => { });
    await sleep(200);
    await shot('M-05c', { label: 'Captain Duel (result ribbon)', note: JSON.stringify(await page.evaluate(() => ({ hit: Minigame.state().hit, paid: Minigame.state().paid }))) });
    await finishMg();
  });
  await step('M-06', async () => {
    await resetBase();
    await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('fish'); });
    await waitFor(() => Extras.active() && Extras.current() === 'fish' && Fishing.dbg().F && Fishing.dbg().F.phase === 'ready', null, 5000);
    await sleep(180);
    await page.evaluate(() => Extras.pressA());
    await sleep(220);
    await shot('M-06', { label: 'Rail Fishing (casting)', note: JSON.stringify(await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F.phase, castT: +F.castT.toFixed(2), bx: Math.round(F.bx) }; })) });
    await page.evaluate(() => { const F = Fishing.dbg().F; F.phase = 'wait'; F.wait = 0.02; F.shadow = null; });
    await waitFor(() => Fishing.dbg().F.phase === 'bite' && Fishing.dbg().F.fish, null, 4000).catch(() => { });
    await sleep(150);
    await shot('M-06b', { label: 'Rail Fishing (bite splash)', note: JSON.stringify(await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F.phase, fish: F.fish && F.fish.sp && F.fish.sp.name }; })) });
    await page.evaluate(() => Extras.pressA());
    await waitFor(() => Fishing.dbg().F.phase === 'fight', null, 3000).catch(() => { });
    await page.evaluate(() => { const F = Fishing.dbg().F; if (F && F.phase === 'fight') { F.tension = 0.86; F.prog = 0.44; F.pull = -1; F.pullDur = 1.4; F.pullT = 1.25; F.hard = true; F.grace = 0; F.fightT = 2.4; F.snap = 0; F.slack = 0; F.bx = 300; F.by = 190; F.shadow = null; } });
    await sleep(180);
    await shot('M-06c', { label: 'Rail Fishing (tension fight)', note: JSON.stringify(await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F.phase, tension: +F.tension.toFixed(2), prog: +F.prog.toFixed(2), fish: F.fish && F.fish.sp && F.fish.sp.name }; })) });
    await page.evaluate(() => { const F = Fishing.dbg().F; if (F) { F.prog = 0.995; F.tension = 0.5; F.grace = 0; F.hard = false; F.pull = 0; F.fightT = 1.5; } });
    await waitFor(() => Fishing.dbg().F && Fishing.dbg().F.phase === 'result', null, 5000).catch(() => { });
    await sleep(220);
    await shot('M-06d', { label: 'Rail Fishing (catch result)', note: JSON.stringify(await page.evaluate(() => { const F = Fishing.dbg().F; return { phase: F && F.phase, r: F && F.res && { val: F.res.val, size: F.res.fish && F.res.fish.size, stored: F.res.stored } }; })) });
    await page.evaluate(() => { if (Extras.active()) Extras.close(); });
    await resetBase();
  });
  await step('M-07', async () => {
    await page.evaluate(() => {
      Game.g.state = 'deck'; Game.g.mode = 'sail';
      const S = Extras.S(); S.bag = [];
      const sp = Fishing.SPECIES[0];
      S.bag.push({ kind: 'fish', id: sp.id, tr: 0, size: 30, val: 20, cook: 0 });
      S.bag.push({ kind: 'fruit', id: 'fruit', tr: 0, size: 10, val: 8, cook: 0 });
      Extras.open('galley');
    });
    await waitFor(() => Extras.active() && Extras.current() === 'galley' && Fishing.dbg().Q, null, 5000);
    await sleep(180);
    await shot('M-07', { label: 'Galley Skillet (picker / raw)', note: 'galley open' });
    await page.evaluate(() => Extras.pressA());
    await waitFor(() => { const Q = Fishing.dbg().Q; return Q && Q.pan; }, null, 3000);
    for (const [t, id, label] of [[2.8, 'seared', 'SEARED'], [4.6, 'golden', 'GOLDEN! PULL IT NOW!'], [6.05, 'burnt', 'BURNING']]) {
      await page.evaluate((tv) => { const Q = Fishing.dbg().Q; if (Q && Q.pan) Q.pan.t = tv; }, t);
      await sleep(110);
      await shot('M-07' + (id === 'golden' ? 'b' : id === 'burnt' ? 'c' : 'a'), { label: 'Galley Skillet (' + label + ')', note: JSON.stringify(await page.evaluate(() => { const Q = Fishing.dbg().Q; return Q && Q.pan ? { t: +Q.pan.t.toFixed(2), stage: Q.pan.stage, flash: +(Q.pan.flash || 0).toFixed(2), msg: Q.msg } : null; })) });
    }
    await page.evaluate(() => { if (Extras.active()) Extras.close(); });
    await resetBase();
  });
  await step('M-08', async () => {
    await page.evaluate(() => { if (Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.g.state = 'play'; Extras.open('live', { idx: 0, vid: 'dbg_flotsam' }); });
    await waitFor(() => Extras.active() && Extras.current() === 'live' && Extras.debug.live(), null, 5000);
    await sleep(250);
    await page.evaluate(() => { const s = Extras.debug.live(); if (s && s.phase === 'intro') s.t = 1.6; });
    await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'play'; }, null, 4000);
    await sleep(450);
    await shot('M-08', { label: 'Harpoon / floating barrel flotsam (active)', note: 'live drifting cargo + reticle' });
    const fst = await page.evaluate(() => {
      const s = Extras.debug.live();
      const lv = window.Viewport.portrait ? { ox: 0, oy: Math.max(0, (Viewport.h || 1039) - 238 - 320 + 4) } : { ox: window.Viewport.w > 480 ? Math.round((Viewport.w - 480) / 2) : 0, oy: 0 };
      const vis = s.items.filter(f => !f.hit && f.x >= 130 && f.x <= 455).sort((a, b) => Math.hypot(a.x - s.rx, a.y - s.ry) - Math.hypot(b.x - s.rx, b.y - s.ry));
      const tgt = vis[0] || s.items[0];
      if (tgt) { s.harp = { x: Math.round(tgt.x), y: Math.round(tgt.y), t: 0.06, done: false }; s.rx = Math.round(tgt.x); s.ry = Math.round(tgt.y); }
      return { t: +s.t.toFixed(2), target: tgt ? { x: Math.round(tgt.x), y: Math.round(tgt.y), kind: tgt.kind } : null, lv };
    });
    await sleep(90);
    await shot('M-08b', { label: 'Harpoon / flotsam (harpoon in flight)', note: JSON.stringify(fst.target) });
    await page.evaluate(() => { const s = Extras.debug.live(); if (s) { s.t = s.limit - 0.05; if (s.items && s.items[0]) { s.got.push(s.items[0].kind); } } });
    await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'result'; }, null, 5000).catch(() => { });
    await sleep(250);
    await shot('M-08c', { label: 'Harpoon / flotsam (result ribbon)', note: JSON.stringify(await page.evaluate(() => { const s = Extras.debug.live(); return s ? { phase: s.phase, win: s.res && s.res.win, g: s.res && s.res.g, got: s.got.length } : null; })) });
    await page.evaluate(() => { if (Extras.active()) Extras.close(); });
    await resetBase();
  });
  const liveEvent = async (idx, vid, id, label, finish) => {
    await page.evaluate(([idx, vid]) => { if (Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.g.state = 'play'; Extras.open('live', { idx, vid }); }, [idx, vid]);
    await waitFor(() => Extras.active() && Extras.current() === 'live' && Extras.debug.live(), null, 5000);
    await sleep(250);
    await page.evaluate(() => { const s = Extras.debug.live(); if (s && s.phase === 'intro') s.t = 1.6; });
    await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'play'; }, null, 4000);
    await sleep(500);
    await shot(id, { label: label + ' (active)', note: 'live route event' });
    mark(id, await page.evaluate(() => { const s = Extras.debug.live(); return s ? { idx: s.idx, vid: s.vid, phase: s.phase, t: +s.t.toFixed(1), keys: Object.keys(s) } : null; }));
    await page.evaluate((fin) => {
      const s = Extras.debug.live(); if (!s) return;
      if (fin === 'squall') { s.need = 0.05; s.zone = 0.04; s.needle = 0; s.v = 0; }
      else { s.found = 2; s.spots.forEach((sp, i) => { if (i < 2) sp.got = true; }); s.t = s.limit - 0.05; }
    }, finish);
    await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'result'; }, null, 2500).catch(async () => {
      await page.evaluate(() => { const s = Extras.debug.live(); if (s && s.phase === 'play') s.t = s.limit - 0.03; });
      await waitFor(() => { const s = Extras.debug.live(); return s && s.phase === 'result'; }, null, 2500).catch(() => { });
    });
    await sleep(300);
    await shot(id + 'b', { label: label + ' (result ribbon)', note: JSON.stringify(await page.evaluate(() => { const s = Extras.debug.live(); return s ? { phase: s.phase, res: s.res && { win: s.res.win, g: s.res.g }, found: s.found } : null; })) });
    await page.evaluate(() => { if (Extras.active()) Extras.close(); });
    await resetBase();
  };
  await step('M-09', async () => { await liveEvent(1, 'dbg_squall', 'M-09', 'Passing squall / steady-the-helm route event', 'squall'); });
  await step('M-10', async () => { await liveEvent(2, 'dbg_wreckage', 'M-10', 'Uncharted sandbar / wreckage route event', 'wreckage'); });
  await step('M-11', async () => {
    await page.evaluate(() => { if (Extras.active()) Extras.close(); Dungeon.open({ islandId: 'thieves' }); });
    await waitFor(() => window.Dungeon.active() && Extras.current() === 'dungeon', null, 8000);
    await sleep(800);
    await page.evaluate(() => { const Ii = Dungeon.info(); const n = Ii.nodes.find(x => x.type === 'combat' && x.template === 'hillside') || Ii.nodes.find(x => x.type === 'combat'); if (n) Dungeon.warp(n.id, true); });
    await sleep(1000);
    await shot('M-11', { label: 'Dungeon / combat room (active)', note: JSON.stringify(await page.evaluate(() => { const I = Dungeon.info(); return { room: I.room, kind: I.roomKind || I.kind, enemies: I.enemies && I.enemies.length, gun: I.gunName }; })) });
    await page.evaluate(() => { if (Dungeon.active()) Dungeon.close(); });
    await resetBase();
  });
}
if (SECTION === 'B') {
  await boot();
  await step('B-01', async () => {
    await page.evaluate(() => {
      Battle._debug.start('skelly_sloop', { bossPhase: 'fuse', station: 'starboard', aim: 2, ammo: 'chain' });
      Battle._debug.freeze(true);
      Battle._debug.pose({ bossPhase: 'fuse', bossT: 0.4, fuse: 0.4, volleyLane: 2, station: 'starboard', aim: 2, ammo: 'chain', clearTimers: true });
      Battle._debug.step(2);
    });
    await sleep(180);
    await shot('B-01', { label: 'Naval battle - Skeleton Sloop (ammo reticle [C], HUD)', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.phase, bossPhase: d.bossPhase, ammo: d.ammo && d.ammo.cur, guide: d.guide && d.guide.ammo }; })) });
    /* marauder skiff if it exists in Crew.BOSSES */
    const hasSkiff = await page.evaluate(() => !!(window.Crew && Crew.BOSSES && (Crew.BOSSES.marauder_skiff || Crew.BOSSES.skiff || Crew.BOSSES.marauder)));
    if (hasSkiff) {
      await page.evaluate(() => {
        const key = Crew.BOSSES.marauder_skiff ? 'marauder_skiff' : (Crew.BOSSES.skiff ? 'skiff' : 'marauder');
        Battle._debug.start(key, { bossPhase: 'volley', station: 'starboard', aim: 1, ammo: 'iron' });
        Battle._debug.freeze(true);
        Battle._debug.pose({ bossPhase: 'volley', bossT: 0.4, volleyLane: 1, station: 'starboard', aim: 1, ammo: 'iron', clearTimers: true });
        Battle._debug.step(2);
      });
      await sleep(180);
      await shot('B-01b', { label: 'Naval battle - Marauder skiff', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.phase, bossPhase: d.bossPhase }; })) });
    } else rec.notes['B-01b'] = 'no marauder skiff entry in Crew.BOSSES: ' + JSON.stringify(await page.evaluate(() => Object.keys(Crew.BOSSES || {})));
    await page.evaluate(() => { if (Battle.isOpen()) Battle.close(); });
    await resetBase();
  });
  await step('B-02', async () => {
    await page.evaluate(() => {
      Battle._debug.start('megalodon', { bossPhase: 'submerge', station: 'starboard', aim: 0, ammo: 'iron' });
      Battle._debug.freeze(true);
      Battle._debug.pose({ bossPhase: 'submerge', bossT: 0.55, megLane: 0, station: 'starboard', aim: 0, ammo: 'iron', clearTimers: true });
      Battle._debug.step(4);
    });
    await sleep(180);
    await shot('B-02', { label: 'Megalodon breach - submerge lane telegraph', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.bossPhase, tele: d.telegraph }; })) });
    await page.evaluate(() => {
      Battle._debug.pose({ bossPhase: 'charge', bossT: 0.22, megLane: 1, aim: 1, ammo: 'iron', station: 'port', clearTimers: true });
      Battle._debug.step(2);
    });
    await sleep(180);
    await shot('B-02b', { label: 'Megalodon breach - jaw charge telegraph', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.bossPhase, tele: d.telegraph }; })) });
    await page.evaluate(() => { Battle._debug.pose({ bossPhase: 'charge', bossT: 0.18, megLane: 1, aim: 1, ammo: 'iron', station: 'port', clearTimers: true }); Battle._debug.fire(); });
    await sleep(160);
    await shot('B-02c', { label: 'Megalodon breach - jaw interrupt hit-stop', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.bossPhase, hs: d.hitStopMs, res: d.lastResult && d.lastResult.kind }; })) });
    await page.evaluate(() => { if (Battle.isOpen()) Battle.close(); });
    await resetBase();
  });
  await step('B-03', async () => {
    await page.evaluate(() => {
      Battle._debug.start('kraken', { bossPhase: 'wrap', station: 'starboard', aim: 1, ammo: 'keg' });
      Battle._debug.freeze(true);
      Battle._debug.pose({ bossPhase: 'wrap', bossT: 0.5, krakenInk: 0.6, station: 'starboard', aim: 1, ammo: 'keg', kegs: 2, tentacles: [{ up: 0.9 }, { up: 0.6, slam: true }, { up: 0.4, down: true }, { up: 0.8 }], clearTimers: true });
      Battle._debug.step(3);
    });
    await sleep(200);
    await shot('B-03', { label: 'Kraken - ink water + multi-segment tentacles + keg drop', note: JSON.stringify(await page.evaluate(() => { const d = Battle.dbg(); return { phase: d.phase, bossPhase: d.bossPhase, ammo: d.ammo && d.ammo.cur, ink: d.krakenInk, tips: (d.tentacles || []).length }; })) });
    mark('B-03', await page.evaluate(() => { try { const d = Battle.dbg(); return { keys: Object.keys(d) }; } catch (e) { return String(e); } }));
    await page.evaluate(() => { if (Battle.isOpen()) Battle.close(); });
    await resetBase();
  });
  await step('B-04', async () => {
    await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('storyduel'); });
    await waitFor(() => Extras.active() && Extras.current() === 'storyduel', null, 5000);
    await sleep(700);
    await shot('B-04', { label: 'Curse-Forged Gold Hoarder spectral grotto duel (story.js)', note: 'story duel active' });
    mark('B-04', await page.evaluate(() => ({ cur: Extras.current(), hot: Extras.hot().map(h => String(h.label || h.act || '')).slice(0, 12) })));
    await resetBase();
  });
  await step('B-05', async () => {
    await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('storyduel'); });
    await waitFor(() => Extras.active() && Extras.current() === 'storyduel', null, 5000);
    await sleep(200);
    for (const [variant, id, label] of [['gilded', 'B-05', 'Gilded Captain'], ['shadow', 'B-05b', 'Shadow Captain'], ['ashen', 'B-05c', 'Ashen Captain']]) {
      await page.evaluate((v) => { Minigame.openBoss({ variant: v, region: v === 'ashen' ? 'roar' : (v === 'shadow' ? 'ancient' : 'plenty') }); }, variant);
      await waitFor(() => Minigame.arenaActive() && Minigame.arenaInfo().phase === 'play', null, 9000);
      await sleep(280);
      await shot(id, { label: 'Elemental Skeleton Captain - ' + label + ' (boss arena)', note: JSON.stringify(await page.evaluate(() => { const i = Minigame.arenaInfo(); return { variant: i.variant, biome: i.biome, title: i.title, name: i.boss && i.boss.name, phase: i.boss && i.boss.phase }; })) });
      await page.evaluate(() => { if (Minigame.arenaActive()) { const i = Minigame.arenaInfo(); if (i.phase === 'play') { try { Minigame.closeBoss ? Minigame.closeBoss() : Minigame.close(); } catch (e) { } } } });
      await sleep(250);
      if (!(await page.evaluate(() => Extras.active() && Extras.current() === 'storyduel'))) {
        await page.evaluate(() => { Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('storyduel'); });
        await waitFor(() => Extras.active() && Extras.current() === 'storyduel', null, 4000).catch(() => { });
      }
    }
    await resetBase();
  });
  await step('B-06', async () => {
    await page.evaluate(() => { if (Extras.active()) Extras.close(); Game.g.mode = 'sail'; Game.state = 'play'; Extras.open('fortwave', { kind: 'fort' }); });
    await waitFor(() => Extras.active() && Extras.current() === 'fortwave' && window.FortRaid && FortRaid.info(), null, 6000);
    await sleep(800);
    await shot('B-06', { label: 'Fort Raid courtyard combat / horizon encounter', note: JSON.stringify(await page.evaluate(() => { const f = FortRaid.info(); return f ? { wave: f.wave, phase: f.ph, enemies: f.enemies && f.enemies.length, keys: Object.keys(f).slice(0, 14) } : null; })) });
    await resetBase();
  });
}

await H.context.close(); await browser.close(); srv.server.close();
fs.writeFileSync(repFile, JSON.stringify(rec, null, 2));
console.log('DONE ' + SHORT + ' ' + SECTION + ' caps=' + Object.keys(rec.caps).filter(k => k.includes(SHORT + '-') || true).length + ' errs=' + JSON.stringify(rec.errors).slice(0, 200));
