/* Island voyage stages — 32-bit GBA arcade with an AI First Mate companion.
   Hoarders platformer, Souls arena, Merchant cargo run. */
(function () {
  'use strict';

  var W = 480, H = 320, GROUND = 252, GRAV = 940, RUN = 94, JUMP = -318;

  var FACTION_NAME = { hoarders: 'GOLD HOARDERS', souls: 'ORDER OF SOULS', merchant: 'MERCHANT ALLIANCE' };
  var FACTION_COL = { hoarders: 'gold', souls: 'teal', merchant: 'white' };
  var SKY = {
    hoarders: ['#2a9d8f', '#48cae4', '#90e0ef'],
    souls: ['#241a3a', '#3d2b5c', '#6a4c93'],
    merchant: ['#1f5138', '#40916c', '#a7c957']
  };
  var REGION = { hoarders: 'shore', souls: 'ancient', merchant: 'wilds' };

  var stages = {
    open: false, done: false, faction: 'hoarders', phase: 'idle', time: 0,
    worldW: 800, cam: 0, plat: [], enemies: [], chests: [], crates: [], snakes: [],
    wave: 0, waveT: 0, banked: 0, delivered: 0, bonus: 0, endT: 0, result: null,
    toast: '', toastT: 0, heartsMax: 3
  };
  var P = null, M = null;
  var held = { left: false, right: false };
  var hotspots = [];

  /* ---------------- helpers ---------------- */
  function sfx(n) { if (window.Chiptune) Chiptune.sfx(n); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function say(t) { stages.toast = t; stages.toastT = 2.2; }
  function hearts() { return stages.heartsMax; }

  function makePlayer(x) {
    return {
      x: x, y: GROUND, vx: 0, vy: 0, onGround: true, face: 1, anim: 0,
      hp: 3, maxHp: 3, inv: 0, atk: 0, atkCd: 0, atkHit: false, carry: null, hurt: 0
    };
  }
  function makeMate(x) {
    var m = Crew.assignedMate ? Crew.assignedMate() : null;
    return {
      x: x, y: GROUND, vx: 0, vy: 0, onGround: true, face: 1, anim: 0,
      mate: m, carry: null, slashT: 0, slashCd: 1.2, waterT: 0, waterCd: 2.6,
      playT: 0, playCd: 3.8, hurt: 0, tag: 'FIRST MATE'
    };
  }

  function platform(x, y, w) { stages.plat.push({ x: x, y: y, w: w, h: 8 }); }

  function skeleton(x, y, gold, x0, x1) {
    return {
      x: x, y: y, vx: 0, vy: 0, onGround: true, face: -1,
      hp: gold ? 4 : 2, maxHp: gold ? 4 : 2, gold: !!gold, soak: 0, stun: 0,
      hitT: 0, dead: false, deadT: 0, x0: x0, x1: x1, w: 12, h: 22, kind: 'skelly'
    };
  }
  function snake(x, x0, x1) {
    return { x: x, y: GROUND, vx: 0, vy: 0, onGround: true, face: -1, stun: 0, hitT: 0, x0: x0, x1: x1, w: 14, h: 12, kind: 'snake' };
  }
  function chest(x, y, tier) { return { x: x, y: y, tier: tier || 2, held: null, banked: false, kind: 'chest' }; }
  function crate(x, y) { return { x: x, y: y, held: null, delivered: false, kind: 'crate' }; }

  /* ---------------- open ---------------- */
  function open(faction) {
    stages.open = true; stages.done = false; stages.phase = 'play';
    stages.faction = (FACTION_NAME[faction] ? faction : 'hoarders');
    stages.time = 0; stages.banked = 0; stages.delivered = 0; stages.bonus = 0;
    stages.enemies = []; stages.chests = []; stages.crates = []; stages.snakes = [];
    stages.plat = []; stages.wave = 0; stages.waveT = 1; stages.endT = 0; stages.result = null;
    stages.toast = ''; stages.toastT = 0; stages.cam = 0; stages.heartsMax = 3;
    held.left = held.right = false;

    if (stages.faction === 'souls') {
      stages.worldW = W;
      platform(70, 196, 74); platform(190, 168, 90); platform(320, 196, 74);
      P = makePlayer(230);
      M = makeMate(196);
      stages.waveT = 1.4;
      say('HOLD THE ARENA. THREE WAVES INCOMING.');
    } else if (stages.faction === 'merchant') {
      stages.worldW = 800;
      platform(170, 200, 70); platform(330, 174, 80); platform(510, 200, 70);
      P = makePlayer(70);
      M = makeMate(104);
      stages.crates.push(crate(96, GROUND), crate(150, GROUND));
      stages.snakes.push(snake(260, 210, 330), snake(420, 360, 480), snake(600, 540, 650));
      say('LOAD THE CRATES. GET THEM TO THE ROWBOAT.');
    } else {
      stages.worldW = 800;
      platform(190, 200, 76); platform(320, 172, 84); platform(470, 198, 76); platform(620, 170, 70);
      P = makePlayer(64);
      M = makeMate(98);
      stages.chests.push(chest(214, 190, 2), chest(360, 162, 3), chest(648, 160, 2));
      stages.enemies.push(skeleton(300, GROUND, false, 240, 400));
      stages.enemies.push(skeleton(520, GROUND, false, 460, 600));
      stages.enemies.push(skeleton(640, 170, false, 620, 680));
      say('DIG UP THE CHESTS AND BANK THEM AT THE ROWBOAT.');
    }
    /* no assigned first mate means no AI companion on the island */
    if (M && !M.mate) M = null;
    return true;
  }

  function close() { stages.open = false; stages.phase = 'idle'; }

  /* ---------------- input ---------------- */
  function move(dir) { if (!stages.open) return; if (dir === 'left') held.left = true; if (dir === 'right') held.right = true; }
  function release(dir) { if (dir === 'left') held.left = false; if (dir === 'right') held.right = false; }
  function releaseAll() { held.left = held.right = false; }

  function pressA() {
    if (!stages.open || stages.phase !== 'play' || !P) return;
    if (!P.onGround) return;
    P.vy = JUMP;
    P.onGround = false;
    sfx('step_wood');
  }
  function pressB() {
    if (!stages.open || stages.phase !== 'play' || !P) return;
    if (P.atkCd > 0) return;
    P.atk = 0.20; P.atkCd = 0.40; P.atkHit = false;
    sfx('sword');
  }

  function handleTap(x, y) {
    x -= stages.ox || 0; y -= stages.oy || 0;
    for (var i = 0; i < hotspots.length; i++) {
      var h = hotspots[i];
      if (x < h.x || x > h.x + h.w || y < h.y || y > h.y + h.h) continue;
      if (h.act === 'exit') { abandon(); return true; }
      if (h.act === 'left') { held.left = true; setTimeout(function () { held.left = false; }, 220); }
      if (h.act === 'right') { held.right = true; setTimeout(function () { held.right = false; }, 220); }
      if (h.act === 'jump') pressA();
      if (h.act === 'slash') pressB();
      return true;
    }
    return false;
  }

  function abandon() {
    finish({ faction: stages.faction, stageDone: false, chests: [], bonusChests: 0 }, true);
  }

  /* ---------------- finish ---------------- */
  function finish(res, instant) {
    if (stages.done) return;
    stages.done = true;
    stages.phase = instant ? 'idle' : 'win';
    stages.result = res;
    stages.endT = instant ? 0 : 1.6;
    stages.open = false;
    if (res.stageDone) sfx('sell'); else sfx('error');
    if (instant) {
      if (window.Game && Game.stageComplete) Game.stageComplete(res);
      return;
    }
    say((res.bonusChests ? 'FIRST MATE BONUS! ' : '') + 'STAGE CLEAR');
  }

  function finishNow() {
    if (stages.result && window.Game && Game.stageComplete) Game.stageComplete(stages.result);
    stages.phase = 'idle';
  }

  /* ---------------- physics ---------------- */
  function stepEntity(e, dt, allowPlat) {
    var prevY = e.y;
    e.vy += GRAV * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = clamp(e.x, 10, stages.worldW - 10);
    e.onGround = false;
    if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; e.onGround = true; }
    if (allowPlat !== false) {
      for (var i = 0; i < stages.plat.length; i++) {
        var p = stages.plat[i];
        if (e.x < p.x - 5 || e.x > p.x + p.w + 5) continue;
        if (e.vy > 0 && prevY <= p.y + 2 && e.y >= p.y) {
          e.y = p.y; e.vy = 0; e.onGround = true;
        }
      }
    }
  }

  function hurtPlayer(n, fromX) {
    if (!P || P.inv > 0) return;
    if (window.Extras && Extras.fireImmune()) return;
    if (P.shield > 0) { P.shield--; P.inv = 1.0; sfx('ui'); return; }
    P.hp -= n;
    P.inv = 1.2; P.hurt = 0.4;
    P.vx = (P.x < fromX ? -1 : 1) * 150;
    if (P.onGround) P.vy = -170;
    sfx('burn');
    if (P.hp <= 0) die();
  }

  function boost(frac, shield) {
    if (!P) return;
    P.hp = Math.min(stages.heartsMax, P.hp + Math.max(1, Math.round(stages.heartsMax * frac)));
    P.shield = (P.shield || 0) + (shield | 0);
  }

  function die() {
    stages.heartsMax--;
    sfx('error');
    if (stages.heartsMax <= 0) {
      finish({ faction: stages.faction, stageDone: false, chests: [], bonusChests: 0 }, true);
      return;
    }
    P.hp = stages.heartsMax;
    P.x = stages.faction === 'merchant' ? 70 : 230;
    P.y = GROUND; P.vx = 0; P.vy = 0; P.inv = 1.6;
    if (P.carry && stages.faction === 'hoarders') { P.carry.held = null; P.carry = null; }
    if (P.carry && stages.faction === 'merchant') { P.carry.held = null; P.carry = null; }
    stages.cam = 0;
    P.inv = 1.8;
    say('THE CREW DRAGGED YOU BACK TO THE BOAT. -1 HEART.');
  }

  /* ---------------- first mate AI ---------------- */
  function updateMate(dt) {
    if (!M) return;
    var m = M;
    /* stay beside the player, never on top */
    var side = (P.face >= 0) ? -1 : 1;
    var targetX = P.x + side * 24;
    if (Math.abs(P.x - m.x) < 14) targetX = P.x - side * 26;
    var dx = targetX - m.x;
    if (Math.abs(dx) > 6) {
      m.vx = (dx > 0 ? 1 : -1) * RUN * 0.94;
      m.face = dx > 0 ? 1 : -1;
      m.anim += dt * 8;
    } else { m.vx = 0; m.anim = 0; }
    if (P.onGround && !m.onGround) m.vx *= 0.6;
    /* hop after the player */
    if (m.onGround && P.y < m.y - 16 && Math.abs(P.x - m.x) < 70 && P.vy < 0) m.vy = JUMP;
    m.vx = clamp(m.vx, -RUN, RUN);
    stepEntity(m, dt);
    m.vx *= 0.86;
    m.hurt = Math.max(0, m.hurt - dt);

    /* slash nearby enemies */
    m.slashCd -= dt; m.slashT = Math.max(0, m.slashT - dt);
    if (m.slashCd <= 0) {
      var best = null, bd = 40;
      for (var i = 0; i < stages.enemies.length; i++) {
        var e = stages.enemies[i];
        if (e.dead) continue;
        var d = Math.abs(e.x - m.x) + Math.abs(e.y - m.y) * 0.5;
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        m.slashCd = 1.2; m.slashT = 0.22; m.face = best.x > m.x ? 1 : -1;
        damageEnemy(best, best.gold && best.soak <= 0 ? 1 : 2, m.face);
      }
    }
    /* souls: splash gold skeletons */
    if (stages.faction === 'souls') {
      m.waterCd -= dt; m.waterT = Math.max(0, m.waterT - dt);
      if (m.waterCd <= 0) {
        for (var j = 0; j < stages.enemies.length; j++) {
          var g = stages.enemies[j];
          if (g.dead || !g.gold || g.soak > 0) continue;
          if (Math.abs(g.x - m.x) > 170) continue;
          g.soak = 5; g.stun = 2.2;
          m.waterCd = 4; m.waterT = 0.5;
          sfx('splash');
          say('FIRST MATE SPLASHED A GOLD SKELETON!');
          break;
        }
      }
    }
    /* merchant: concertina calms snakes */
    if (stages.faction === 'merchant') {
      m.playCd -= dt; m.playT = Math.max(0, m.playT - dt);
      if (m.playCd <= 0) {
        m.playCd = 4; m.playT = 1.0;
        sfx('map');
        for (var k = 0; k < stages.snakes.length; k++) {
          var s = stages.snakes[k];
          if (Math.abs(s.x - P.x) < 120) s.stun = Math.max(s.stun, 2);
        }
      }
    }
    /* hoarders: the mate carries a second chest and banks it */
    if (stages.faction === 'hoarders') {
      if (!m.carry) {
        for (var c = 0; c < stages.chests.length; c++) {
          var ch = stages.chests[c];
          if (!ch.held && !ch.banked && Math.abs(ch.x - m.x) < 18 && Math.abs(ch.y - m.y) < 22) {
            ch.held = 'mate'; m.carry = ch;
            sfx('pickup');
            say('FIRST MATE GRABBED A SECOND CHEST!');
            break;
          }
        }
      }
      if (m.carry && m.x > stages.worldW - 74) {
        m.carry.banked = true; m.carry.held = null; m.carry = null;
        stages.banked++; stages.bonus++;
        sfx('chest');
        say('FIRST MATE BANKED +1 BONUS CHEST');
      }
    }
    /* merchant: mate carries the extra crate */
    if (stages.faction === 'merchant' && !m.carry) {
      for (var n = 0; n < stages.crates.length; n++) {
        var cr = stages.crates[n];
        if (!cr.held && !cr.delivered && Math.abs(cr.x - m.x) < 18) {
          cr.held = 'mate'; m.carry = cr; sfx('pickup'); break;
        }
      }
    }
    if (m.carry && m.x > stages.worldW - 74 && stages.faction === 'merchant') {
      m.carry.delivered = true; m.carry.held = null; m.carry = null;
      stages.delivered++; stages.bonus++;
      sfx('chest');
      say('FIRST MATE DELIVERED A CRATE');
    }
  }

  function damageEnemy(e, dmg, dir) {
    if (e.dead) return;
    e.hp -= dmg;
    e.stun = 0.3;
    e.vx = (dir || 1) * 90;
    e.hitT = 0.18;
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0;
      sfx('clunk');
    } else sfx('sword');
  }

  /* ---------------- enemies ---------------- */
  function updateEnemies(dt) {
    for (var i = 0; i < stages.enemies.length; i++) {
      var e = stages.enemies[i];
      if (e.dead) { e.deadT += dt; continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.soak = Math.max(0, e.soak - dt);
      if (e.stun > 0) { e.vx *= 0.8; stepEntity(e, dt); continue; }
      /* aggro the first mate if it is close, else the player */
      var target = P;
      if (M && Math.abs(M.x - e.x) < Math.abs(P.x - e.x) * 0.75) target = M;
      var dx = target.x - e.x;
      if (Math.abs(dx) < 130) {
        e.vx = (dx > 0 ? 1 : -1) * (e.gold ? 44 : 52);
        e.face = dx > 0 ? 1 : -1;
      } else {
        if (e.x <= e.x0) e.vx = 34;
        else if (e.x >= e.x1) e.vx = -34;
        e.face = e.vx > 0 ? 1 : -1;
      }
      if (e.onGround && target.y < e.y - 18 && Math.abs(dx) < 60) e.vy = -250;
      stepEntity(e, dt);
      e.vx *= 0.9;
      /* contact damage */
      var pc = Math.abs(e.x - P.x) < 16 && Math.abs(e.y - P.y) < 24;
      if (pc) hurtPlayer(1, e.x);
      /* soul arena: skeletons never leave the arena */
      e.x = clamp(e.x, 12, W - 12);
    }
    /* snake bites */
    for (var s = 0; s < stages.snakes.length; s++) {
      var sn = stages.snakes[s];
      sn.stun = Math.max(0, sn.stun - dt);
      sn.hitT = Math.max(0, sn.hitT - dt);
      if (sn.stun > 0) continue;
      if (sn.x <= sn.x0) sn.face = 1; if (sn.x >= sn.x1) sn.face = -1;
      var sd = P.x - sn.x;
      if (Math.abs(sd) < 120) sn.face = sd > 0 ? 1 : -1;
      sn.x += sn.face * 34 * dt;
      sn.x = clamp(sn.x, sn.x0, sn.x1);
      if (Math.abs(P.x - sn.x) < 15 && sn.hitT <= 0 && P.inv <= 0) {
        sn.hitT = 1.4;
        hurtPlayer(1, sn.x);
        say('A SNAKE BIT YOU!');
      }
    }
  }

  /* ---------------- waves (souls) ---------------- */
  function updateWaves(dt) {
    if (stages.faction !== 'souls') return;
    var alive = 0;
    for (var i = 0; i < stages.enemies.length; i++) if (!stages.enemies[i].dead) alive++;
    if (alive > 0) return;
    if (stages.wave >= 3) { winSouls(); return; }
    stages.waveT -= dt;
    if (stages.waveT > 0) return;
    stages.wave++;
    var count = [3, 4, 5][stages.wave - 1] || 3;
    for (var k = 0; k < count; k++) {
      var gold = k === 0;
      var x = k % 2 ? W - 26 : 26;
      var y = k % 3 === 0 ? 168 : GROUND;
      var sk = skeleton(x, y, gold && stages.wave === 3, 14, W - 14);
      sk.hp = sk.maxHp = gold ? 4 : 2;
      stages.enemies.push(sk);
    }
    stages.waveT = 1.2;
    sfx('error');
    say('WAVE ' + stages.wave + ' OF 3' + (stages.wave === 3 ? ' - GOLD CAPTAIN' : ''));
    /* a fresh barrel heal every wave */
    P.hp = Math.min(stages.heartsMax, P.hp + 1);
  }

  function winSouls() {
    var chests = [{ tier: 2, ashen: false }, { tier: 3, ashen: false }];
    finish({ faction: 'souls', stageDone: true, chests: chests, bonusChests: M && M.mate ? 1 : 0 }, false);
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    dt = Math.min(0.05, dt || 0.016);
    if (!stages.open) {
      if (stages.phase === 'win') {
        stages.endT -= dt;
        if (stages.endT <= 0) finishNow();
      }
      return;
    }
    stages.time += dt;
    stages.toastT = Math.max(0, stages.toastT - dt);
    if (!P) return;

    /* player move */
    var dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    if (dir) { P.vx = dir * (P.carry ? RUN * 0.74 : RUN); P.face = dir; P.anim += dt * 9; }
    else { P.vx *= 0.7; P.anim = 0; }
    P.inv = Math.max(0, P.inv - dt);
    P.hurt = Math.max(0, P.hurt - dt);
    P.atkCd = Math.max(0, P.atkCd - dt);
    P.atk = Math.max(0, P.atk - dt);
    stepEntity(P, dt);
    P.vx *= 0.84;

    /* slash hits */
    if (P.atk > 0 && !P.atkHit) {
      P.atkHit = true;
      for (var i = 0; i < stages.enemies.length; i++) {
        var e = stages.enemies[i];
        if (e.dead) continue;
        var front = (e.x - P.x) * P.face;
        if (front > -6 && front < 30 && Math.abs(e.y - P.y) < 28) {
          var dmg = 2;
          if (e.gold && e.soak <= 0) dmg = 1;
          if (window.Game && Game.g.upgrades.cutlass) dmg += 1;
          damageEnemy(e, dmg, P.face);
        }
      }
      for (var s = 0; s < stages.snakes.length; s++) {
        var sn = stages.snakes[s];
        var f2 = (sn.x - P.x) * P.face;
        if (f2 > -6 && f2 < 34 && Math.abs(sn.y - P.y) < 26) { sn.stun = 1.4; sn.hitT = 0.4; sfx('sword'); }
      }
    }

    updateMate(dt);
    updateEnemies(dt);
    updateWaves(dt);

    /* camera */
    var target = stages.faction === 'souls' ? 0 : clamp(P.x - W * 0.42, 0, stages.worldW - W);
    stages.cam += (target - stages.cam) * Math.min(1, dt * 6);

    /* pick-ups */
    if (stages.faction === 'hoarders') {
      if (!P.carry) {
        for (var c = 0; c < stages.chests.length; c++) {
          var ch = stages.chests[c];
          if (ch.held || ch.banked) continue;
          if (Math.abs(ch.x - P.x) < 18 && Math.abs(ch.y - (P.y - 10)) < 26) {
            ch.held = 'player'; P.carry = ch;
            sfx('pickup');
            say('CHEST GRABBED - TAKE IT TO THE ROWBOAT');
            /* the first mate hauls a second chest beside you */
            if (M && M.mate && !M.carry) {
              for (var mc = 0; mc < stages.chests.length; mc++) {
                var mch2 = stages.chests[mc];
                if (mch2.held || mch2.banked) continue;
                mch2.held = 'mate'; M.carry = mch2;
                say('FIRST MATE GRABBED A SECOND CHEST!');
                break;
              }
            }
            break;
          }
        }
      }
      if (P.carry && P.x > stages.worldW - 74) {
        P.carry.banked = true; P.carry.held = null; P.carry = null;
        stages.banked++;
        sfx('chest');
        say('CHEST BANKED (' + stages.banked + '/2)');
        if (stages.banked >= 2) {
          var bankCh = [{ tier: 2, ashen: false }, { tier: 3, ashen: false }];
          if (stages.bonus > 0) bankCh.push({ tier: 3, ashen: false });
          finish({ faction: 'hoarders', stageDone: true, chests: bankCh, bonusChests: stages.bonus > 0 ? 1 : 0 }, false);
        }
      }
    } else if (stages.faction === 'merchant') {
      if (!P.carry) {
        for (var cr = 0; cr < stages.crates.length; cr++) {
          var box = stages.crates[cr];
          if (box.held || box.delivered) continue;
          if (Math.abs(box.x - P.x) < 18) {
            box.held = 'player'; P.carry = box; sfx('pickup');
            say('CRATE LIFTED - WATCH THE SNAKES');
            if (M && M.mate && !M.carry) {
              for (var mbox = 0; mbox < stages.crates.length; mbox++) {
                var b2 = stages.crates[mbox];
                if (b2.held || b2.delivered) continue;
                b2.held = 'mate'; M.carry = b2;
                say('FIRST MATE TOOK THE EXTRA CRATE');
                break;
              }
            }
            break;
          }
        }
      }
      if (P.carry && P.x > stages.worldW - 74) {
        P.carry.delivered = true; P.carry.held = null; P.carry = null;
        stages.delivered++;
        sfx('chest');
        say('CRATE DELIVERED (' + stages.delivered + '/2)');
        if (stages.delivered >= 2) {
          var mch = [{ tier: 2, ashen: false }, { tier: 2, ashen: false }];
          if (stages.bonus > 0) mch.push({ tier: 2, ashen: false });
          finish({ faction: 'merchant', stageDone: true, chests: mch, bonusChests: stages.bonus > 0 ? 1 : 0 }, false);
        }
      }
    }
  }

  /* ---------------- drawing ---------------- */
  /* Every backdrop layer, prop, actor and UI plate is baked once to an offscreen canvas at 1x:
     4-tone hue-shifted ramps, ordered dither, 1px dark outlines, 1-2px contact shadows.
     Nothing below uses stroke(), smooth arcs, rgba shading or per-frame rect stacks. */
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var OUT = '#10141f', OUTW = '#140d0a';
  function hx(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function mixc(a, b, t) { var A = hx(a), B = hx(b); return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')'; }
  function mix(a, b, t) { return mixc(a, b, t); }
  function ramp(base) { return { d: mix(base, '#0a1024', 0.5), b: base, m: mix(base, '#fff6d8', 0.24), h: mix(base, '#ffffff', 0.55) }; }
  function bdith(ctx, x, y, w, h, col, lvl) { ctx.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < lvl) ctx.fillRect(x + i, y + j, 1, 1); }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function dith(g, x, y, w, h, col, lvl) { g.fillStyle = col; x = Math.round(x); y = Math.round(y); for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < lvl) g.fillRect(x + i, y + j, 1, 1); }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy; th = th || 1;
    for (;;) {
      R(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function disc(g, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (var y = -r; y <= r; y++) { var t = r * r - y * y; if (t < 0) continue; var w = Math.floor(Math.sqrt(t)); R(g, col, cx - w, cy + y, w * 2 + 1, 1); }
  }
  function ell(g, cx, cy, rx, ry, col, lvl) {
    for (var y = -ry; y <= ry; y++) for (var x = -rx; x <= rx; x++) {
      var d = (x * x) / (rx * rx + 0.2) + (y * y) / (ry * ry + 0.2);
      if (d > 1) continue;
      if (lvl && BAYER4[((cy + y) & 3) * 4 + ((cx + x) & 3)] >= lvl) continue;
      PX(g, col, cx + x, cy + y);
    }
  }
  function ringD(g, cx, cy, rOut, rIn, col, lvl) {
    for (var y = -rOut; y <= rOut; y++) for (var x = -rOut; x <= rOut; x++) {
      var d = Math.sqrt(x * x + y * y);
      if (d > rOut || d < rIn) continue;
      if (BAYER4[((cy + y) & 3) * 4 + ((cx + x) & 3)] >= lvl) continue;
      PX(g, col, cx + x, cy + y);
    }
  }
  function outline(c, col) {
    var g = gc(c), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) >= 128 || a(x + 1, y) >= 128 || a(x, y - 1) >= 128 || a(x, y + 1) >= 128)) add.push(x, y);
    g.fillStyle = col || OUT;
    for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
    return c;
  }
  function silhouette(c, col) {
    if (c._sil) return c._sil;
    var o = cv(c.width, c.height), g = gc(o);
    g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col || '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    c._sil = o;
    return o;
  }
  var CACHE = {};
  function cached(key, fn) { return CACHE[key] || (CACHE[key] = fn()); }

  var PAL = {
    hoarders: {
      sky: ['#14365c', '#1d4d78', '#2a6f94', '#3e93b0', '#63b8cc', '#a8e0e0'],
      sea: ['#5ab8c8', '#2f83ad', '#1e6091', '#123c5c'],
      cloud: ['#ffffff', '#d8f2f8', '#9fd8e6'], cloudOut: '#3a6470',
      far: '#2b7f8c', mid: '#1f5a60', ridge: '#163f45',
      sun: '#fff3b0', sun2: '#ffd36b', sunHi: '#fffbe0', stars: 10
    },
    souls: {
      sky: ['#0c0918', '#171028', '#241a3a', '#3d2b5c', '#5a4380', '#8a76c0'],
      sea: ['#4a3a80', '#3b2f66', '#2a2050', '#120e28'],
      cloud: ['#a496c8', '#75629e', '#4a3a74'], cloudOut: '#241a3a',
      far: '#3a2b58', mid: '#271b3e', ridge: '#1a1230',
      sun: '#dcd6f0', sun2: '#8a76c0', sunHi: '#f4f0ff', stars: 46
    },
    merchant: {
      sky: ['#0d2a1c', '#143a28', '#1f5a3a', '#2f7a50', '#5aa06a', '#a8cc88'],
      sea: ['#5ab890', '#3a9a78', '#2a7a5c', '#133c2e'],
      cloud: ['#f2fad8', '#c4dc98', '#98b86c'], cloudOut: '#33502a',
      far: '#2c6a4a', mid: '#1c4a34', ridge: '#123826',
      sun: '#f6f0c0', sun2: '#c9d878', sunHi: '#fffbe0', stars: 8
    }
  };
  var GPAL = {
    hoarders: { lit: '#ecd6a2', a: '#c9a86a', b: '#b08d57', c: '#8a6a3f', d: '#5b4530', dark: '#2b2118', detail: '#f8ecc8', weed: '#2d6a4f', wet: '#a8784a' },
    souls: { lit: '#93a382', a: '#5a6a54', b: '#46523f', c: '#333d33', d: '#202820', dark: '#0e1410', detail: '#b8c4a2', weed: '#3d6b3a', wet: '#3a4a42' },
    merchant: { lit: '#c2d492', a: '#7a9656', b: '#5f7a44', c: '#42582f', d: '#2a3a20', dark: '#14210f', detail: '#e0ecc0', weed: '#8ab84a', wet: '#5a7040' }
  };
  var WD = { d: '#2b1a10', b: '#6b4226', m: '#8a5a30', h: '#b07a42', out: '#140d0a' };
  var BR = { d: '#8a6a1a', b: '#c9a227', m: '#e0b84a', h: '#ffe08a' };

  /* ---------------- baked sky, clouds, isles, sea ---------------- */
  function skyArt(f) {
    return cached('sky' + f, function () {
      var c = cv(W, 196), g = gc(c), S = PAL[f].sky, i, y, x;
      var bands = 8, bh = Math.ceil(196 / bands);
      for (i = 0; i < bands; i++) {
        var ci = Math.min(5, Math.floor(i * 0.72));
        R(g, S[ci], 0, i * bh, W, bh + 1);
        if (i < bands - 1) {
          dith(g, 0, i * bh + bh - 3, W, 3, S[Math.min(5, ci + 1)], 9);
          dith(g, 0, i * bh + bh - 1, W, 1, S[Math.min(5, ci + 1)], 5);
        }
        dith(g, 0, i * bh, W, bh - 4, mix(S[ci], '#ffffff', 0.10), 2);
      }
      /* stars are baked; three of them twinkle live in drawSky */
      var ns = PAL[f].stars;
      for (i = 0; i < ns; i++) {
        var sx = (i * 83 + 17) % W, sy = (i * 37 + 7) % 112;
        PX(g, i % 5 === 0 ? '#fff6d8' : '#dfeeff', sx, sy);
        if (i % 7 === 0) { PX(g, '#b8dcee', sx + 1, sy); PX(g, '#b8dcee', sx, sy + 1); }
      }
      /* sun or moon with a dithered halo, no smooth glow */
      var mx = f === 'souls' ? 382 : 96, my = 54, rad = 17;
      for (i = rad + 24; i > rad; i -= 5) {
        ringD(g, mx, my, i, i - 5, PAL[f].sun2, i < rad + 9 ? 9 : i < rad + 16 ? 5 : 2);
      }
      disc(g, mx, my, rad, PAL[f].sun2);
      disc(g, mx - 1, my - 1, rad - 3, PAL[f].sun);
      disc(g, mx - 3, my - 3, rad - 7, PAL[f].sunHi);
      if (f === 'souls') { dith(g, mx - 10, my - 7, 8, 7, '#b8aedc', 7); dith(g, mx + 2, my + 3, 8, 6, '#b8aedc', 6); }
      else { dith(g, mx - 9, my + 3, 18, 8, PAL[f].sun2, 3); PX(g, '#ffffff', mx - 5, my - 6); }
      return c;
    });
  }
  function cloudArt(f, k) {
    return cached('cl' + f + k, function () {
      var dims = [[92, 36], [70, 28], [112, 42], [56, 22]][k];
      var c = cv(dims[0], dims[1]), g = gc(c), C = PAL[f].cloud, w = dims[0], h = dims[1];
      var cy = Math.round(h * 0.52);
      var lumps = [[0.32, cy + 2, 0.19], [0.52, cy - 1, 0.24], [0.72, cy + 3, 0.16], [0.44, cy - 6, 0.13], [0.63, cy - 5, 0.12]];
      lumps.forEach(function (L) { disc(g, w * L[0], L[1] + 3, w * L[2] + 2, C[2]); });
      lumps.forEach(function (L) { disc(g, w * L[0], L[1], w * L[2], C[1]); });
      lumps.forEach(function (L) { disc(g, w * L[0] - 1, L[1] - 2, w * L[2] - 3, C[0]); });
      dith(g, 2, h - 10, w - 4, 6, C[2], 7);
      dith(g, 4, h - 12, w - 8, 3, C[1], 5);
      return outline(c, PAL[f].cloudOut);
    });
  }
  function farArt(f) {
    return cached('far' + f, function () {
      var c = cv(640, 48), g = gc(c), P = PAL[f], i, x, y;
      var base = 47;
      for (var isl = 0; isl < 5; isl++) {
        var ix = 24 + isl * 132 + (isl % 2) * 22, iw = 92 + (isl % 3) * 26, ih = 15 + (isl % 4) * 6;
        for (y = 0; y < ih; y++) {
          var u = y / ih, inset = Math.round(Math.pow(u, 1.7) * iw * 0.34);
          var col = u < 0.16 ? mix(P.far, '#ffffff', 0.18) : u < 0.62 ? P.far : mix(P.far, '#0a1024', 0.28);
          R(g, col, ix + inset, base - ih + y, iw - inset * 2, 1);
        }
        R(g, mix(P.far, '#0a1024', 0.4), ix + Math.round(iw * 0.34), base - ih - 7, 2, 7);
        if (f === 'souls') {
          R(g, P.ridge, ix + Math.round(iw * 0.34) - 5, base - ih - 13, 12, 13);
          PX(g, '#c8b8f0', ix + Math.round(iw * 0.34) + 1, base - ih - 10);
        } else if (f === 'merchant') {
          line(g, ix + Math.round(iw * 0.36), base - ih - 4, ix + Math.round(iw * 0.72), base - ih - 9, P.ridge, 1);
          R(g, P.ridge, ix + Math.round(iw * 0.7), base - ih - 9, 2, 6);
        } else {
          for (var fr = 0; fr < 4; fr++) line(g, ix + Math.round(iw * 0.35), base - ih - 3, ix + Math.round(iw * 0.35) + (fr - 1.5) * 7, base - ih - 8 - (fr % 2) * 3, P.far, 1);
        }
        dith(g, ix + 2, base - 5, iw - 4, 5, PAL[f].sky[4], 6);
      }
      R(g, mix(P.far, '#ffffff', 0.25), 0, base, 640, 1);
      return c;
    });
  }
  function midArt(f) {
    return cached('mid' + f, function () {
      var c = cv(640, 52), g = gc(c), P = PAL[f], x, pn;
      for (x = 0; x < 640; x += 2) {
        var h = 12 + Math.round(Math.sin(x * 0.021) * 6 + Math.sin(x * 0.071) * 3 + Math.sin(x * 0.009) * 8);
        var top = 52 - h;
        R(g, P.mid, x, top, 2, h);
        R(g, mix(P.mid, '#ffffff', 0.16), x, top, 2, 1);
        dith(g, x, top + 4, 2, Math.max(1, h - 6), P.ridge, 4);
      }
      for (pn = 0; pn < 9; pn++) {
        var pxm = (pn * 71 + 18) % 640, sway = Math.round(Math.sin(pn * 1.7) * 1);
        R(g, P.ridge, pxm, 34, 2, 16);
        if (f === 'souls') {
          R(g, P.ridge, pxm - 5, 18, 12, 16); R(g, P.ridge, pxm - 3, 12, 8, 7);
          dith(g, pxm - 4, 15, 10, 3, '#5a4380', 4);
          PX(g, '#c8b8f0', pxm + 1, 22);
        } else if (f === 'merchant') {
          line(g, pxm + 1, 30, pxm + 13, 26, P.ridge, 2);
          R(g, P.ridge, pxm + 12, 26, 2, 10);
          R(g, P.ridge, pxm - 3, 30, 8, 2);
        } else {
          line(g, pxm + 1, 32, pxm - 6 + sway, 24, P.ridge, 1);
          line(g, pxm + 1, 32, pxm + 8 + sway, 23, P.ridge, 1);
          line(g, pxm + 1, 32, pxm - 2 + sway, 22, P.ridge, 1);
          R(g, P.ridge, pxm - 1, 31, 4, 3);
        }
      }
      return c;
    });
  }
  function seaArt(f) {
    return cached('sea' + f, function () {
      var c = cv(W, 56), g = gc(c), S = PAL[f].sea, i, x, y;
      for (i = 0; i < 4; i++) {
        R(g, S[i], 0, i * 14, W, 15);
        if (i) {
          dith(g, 0, i * 14 - 2, W, 2, S[i - 1], 7);
          dith(g, 0, i * 14, W, 1, S[i - 1], 4);
        }
      }
      R(g, f === 'souls' ? '#b8aedc' : '#eafcff', 0, 0, W, 1);
      for (i = 0; i < 4; i++) {
        y = 6 + i * 13;
        for (x = (i * 11) % 38; x < W; x += 38 + i * 7) {
          R(g, S[Math.max(0, i - 1)], x, y, 7 + i * 2, 1);
          PX(g, f === 'souls' ? '#8a76c0' : '#9fd8e6', x + 2, y - 1);
          dith(g, x + 2, y + 1, 6 + i * 2, 2, S[Math.min(3, i + 1)], 3);
        }
      }
      return c;
    });
  }
  function crestArt(f) {
    return cached('crest' + f, function () {
      var frames = [], fr, i;
      var cols = f === 'souls' ? ['#c8b8f0', '#8a76c0'] : f === 'merchant' ? ['#e8ffd0', '#9ad8a0'] : ['#eafcff', '#9fd8e6'];
      for (fr = 0; fr < 4; fr++) {
        var c = cv(30, 6), g = gc(c);
        for (i = 0; i < 4; i++) {
          var x = 1 + ((i * 7 + fr * 3) % 20), y = 1 + ((i + fr) % 3);
          R(g, cols[0], x, y, 5 + (i % 2) * 2, 1);
          PX(g, cols[1], x + 1, y + 1);
          if (i % 2 === 0) PX(g, cols[1], x + 6, y + 1);
        }
        frames.push(c);
      }
      return frames;
    });
  }
  function sailArt(f) {
    return cached('dsail' + f, function () {
      var c = cv(30, 26), g = gc(c);
      R(g, OUTW, 0, 20, 30, 3);
      line(g, 15, 2, 15, 24, WD.d, 1);
      R(g, OUTW, 14, 0, 9, 16);
      R(g, f === 'souls' ? '#6f5a9a' : '#e8dcc0', 15, 1, 7, 14);
      R(g, f === 'souls' ? '#4a3a74' : '#c4b898', 15, 8, 7, 7);
      line(g, 15, 1, 22, 14, f === 'souls' ? '#9a86c0' : '#f4efe2', 1);
      return c;
    });
  }

  /* ---------------- baked ground and stage props ---------------- */
  function groundArt(f, v) {
    return cached('gnd' + f + v, function () {
      var c = cv(64, 68), g = gc(c), P = GPAL[f];
      var i, x, y;
      R(g, P.dark, 0, 0, 64, 1);
      R(g, P.wet, 0, 1, 64, 2);
      R(g, P.lit, 0, 3, 64, 2);
      R(g, P.a, 0, 5, 64, 8);
      dith(g, 0, 2, 64, 3, P.a, 8);
      dith(g, 0, 1, 64, 1, P.detail, 6);
      if (f === 'hoarders') { for (i = 0; i < 10; i++) PX(g, '#f8f0d8', (i * 11 + v * 5 + 3) % 64, 1); }
      dith(g, 0, 8, 64, 5, P.b, 5);
      for (y = 12; y < 62; y += 7) {
        R(g, P.b, 0, y, 64, 1);
        dith(g, 0, y + 1, 64, 2, P.c, 4);
      }
      R(g, P.c, 0, 24, 64, 16);
      dith(g, 0, 22, 64, 22, P.d, 3);
      R(g, P.d, 0, 46, 64, 22);
      dith(g, 0, 44, 64, 8, P.c, 3);
      for (i = 0; i < 26; i++) {
        var px = (i * 23 + v * 13 + 7) % 62 + 1, py = 4 + ((i * 31 + v * 7) % 56);
        if (py < 10) PX(g, P.detail, px, py);
        else if (py > 46) { PX(g, P.d, px, py); PX(g, P.c, px + 1, py); }
        else { PX(g, P.d, px, py); if (i & 1) PX(g, P.b, px + 1, py + 1); }
      }
      /* shells, pebbles, weed tufts */
      for (i = 0; i < 6; i++) {
        x = 5 + ((i * 17 + v * 11) % 52); y = 4 + ((i * 13) % 10);
        if (f === 'hoarders') { R(g, P.detail, x, y, 3, 2); PX(g, '#c9a86a', x + 1, y + 1); }
        else if (f === 'merchant') { line(g, x, y + 3, x + 2, y, P.weed, 1); line(g, x + 2, y + 3, x + 4, y + 1, P.weed, 1); }
        else { R(g, P.d, x, y, 4, 2); PX(g, P.detail, x + 1, y); }
      }
      dith(g, 0, 60, 64, 8, '#0a0d0a', 4);
      return c;
    });
  }
  function palmArt(f, fr) {
    return cached('palm' + f + fr, function () {
      var c = cv(64, 84), g = gc(c), i, s2;
      var trunk = ramp('#8a5a30'), leaf = ramp(f === 'souls' ? '#3a5a4a' : '#2d6a4f');
      var x0 = 30, bottom = 80, topX = x0 + 6 + fr * 2, topY = 20;
      for (var y = 22; y < bottom; y++) {
        var u = (bottom - y) / (bottom - 22);
        var tx = Math.round(x0 + Math.sin(u * 1.9) * 5 + fr * (1 - u) * 2);
        var tw = 3 + Math.round(u * 2);
        R(g, trunk.d, tx - 1, y, tw + 2, 1);
        R(g, trunk.b, tx, y, tw, 1);
        R(g, trunk.m, tx, y, 1, 1);
        if (y % 6 === 0) { R(g, trunk.d, tx, y, tw, 1); PX(g, trunk.d, tx + tw, y); }
      }
      R(g, trunk.b, x0 - 2, bottom - 1, 10, 3); R(g, trunk.d, x0 - 4, bottom + 1, 14, 2);
      /* crown: eight filled, drooping fronds built from pixel runs */
      for (i = 0; i < 8; i++) {
        var ang = -Math.PI + 0.22 + i * (Math.PI - 0.44) / 7;
        var len = 20 + (i % 3) * 3;
        for (s2 = 0; s2 < len; s2++) {
          var fx = Math.round(topX + Math.cos(ang) * s2);
          var fy = Math.round(topY + Math.sin(ang) * s2 * 0.42 + s2 * s2 * 0.028);
          var wid = s2 < 3 ? 1 : (s2 % 3 === 0 ? 2 : 1);
          R(g, leaf.d, fx, fy, wid, 1);
          if (s2 < len - 2) R(g, leaf.b, fx, fy - 1, wid + 1, 1);
          if (s2 > 2 && s2 % 4 === 0) PX(g, leaf.m, fx, fy - 2);
          if (s2 > 6 && s2 % 7 === 0) PX(g, leaf.h, fx + 1, fy - 2);
          if (s2 > 3 && s2 % 3 === 0) PX(g, leaf.b, fx, fy + 1);
        }
        var tipx = Math.round(topX + Math.cos(ang) * len), tipy = Math.round(topY + Math.sin(ang) * len * 0.42 + len * len * 0.028);
        PX(g, leaf.h, tipx, tipy);
      }
      R(g, leaf.d, topX - 3, topY - 3, 9, 5);
      R(g, leaf.b, topX - 2, topY - 2, 7, 3);
      R(g, leaf.m, topX - 1, topY - 2, 4, 1);
      disc(g, topX - 4, topY + 3, 2, '#5c3a21'); PX(g, '#8a5a30', topX - 4, topY + 2);
      disc(g, topX + 3, topY + 4, 2, '#6b4226'); PX(g, '#a9743f', topX + 3, topY + 3);
      ell(g, x0 + 2, bottom + 2, 13, 3, '#0a1210', 8); ell(g, x0 + 2, bottom + 2, 9, 2, OUTW, 12);
      return outline(c, OUTW);
    });
  }
  function rockArt(f, v) {
    return cached('rock' + f + v, function () {
      var c = cv(42, 28), g = gc(c);
      var r = ramp(f === 'souls' ? '#5a6058' : f === 'merchant' ? '#6a7a5a' : '#8a8072');
      var i, x, y;
      ell(g, 21, 25, 15, 3, '#0a1210', 8);
      for (y = 8; y <= 24; y++) {
        var half = Math.round(13 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 17) / 10, 2))));
        R(g, r.d, 21 - half, y, half * 2, 1);
      }
      for (y = 10; y <= 22; y++) {
        var h2 = Math.round(11 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 17) / 9, 2))));
        R(g, r.b, 20 - h2, y, h2 * 2, 1);
      }
      for (i = 0; i < 5; i++) {
        x = 13 + i * 4;
        R(g, r.d, x, 12 + (i % 2), 1, 6 + (i % 3) * 2);
        PX(g, r.m, x + 1, 12 + (i % 2));
      }
      R(g, r.m, 14, 11, 8, 2); PX(g, r.h, 16, 11);
      R(g, r.d, 26, 17, 3, 4); R(g, r.d, 12, 20, 4, 2);
      dith(g, 12, 18, 18, 4, r.d, 4);
      PX(g, f === 'hoarders' ? '#8ab84a' : '#6a994e', 11, 15); PX(g, '#8ab84a', 12, 14);
      PX(g, f === 'hoarders' ? '#8ab84a' : '#6a994e', 28, 19);
      R(g, '#0a1418', 20, 21, 4, 2);
      return outline(c, OUTW);
    });
  }
  function platArt(w) {
    return cached('plat' + w, function () {
      var c = cv(w + 10, 30), g = gc(c), x, i;
      ell(g, (w + 10) / 2, 27, w / 2 + 1, 3, '#0a1210', 8);
      for (x = 5; x < w + 5; x++) {
        var tone = (x % 9 === 0) ? WD.d : (x % 5 === 0) ? WD.m : WD.b;
        R(g, tone, x, 2, 1, 7);
      }
      R(g, WD.out, 4, 1, w + 2, 1); R(g, WD.out, 4, 9, w + 2, 1);
      R(g, WD.h, 5, 2, w, 1); R(g, WD.m, 5, 3, w, 1); R(g, WD.d, 5, 8, w, 1);
      dith(g, 5, 4, w, 4, WD.d, 3);
      for (i = 0; i < w; i += 14) { R(g, WD.d, 5 + i, 4, 1, 5); PX(g, BR.d, 5 + i, 2); }
      /* rope-hung ends and posts rooted in the sand */
      R(g, WD.out, 7, 10, 3, 15); R(g, WD.b, 8, 10, 1, 14);
      R(g, WD.out, w + 1, 10, 3, 15); R(g, WD.b, w + 2, 10, 1, 14);
      R(g, BR.b, 5, 10, 2, 2); R(g, BR.b, w + 3, 10, 2, 2);
      return c;
    });
  }
  function rowboatArt() {
    return cached('rowboat', function () {
      var c = cv(80, 64), g = gc(c), i, y;
      var wood = ramp('#8a5a30'), trim = ramp('#c9a227');
      ell(g, 40, 60, 30, 4, '#0a1210', 9);
      ell(g, 40, 60, 24, 3, OUTW, 13);
      for (y = 26; y < 56; y++) {
        var u = (y - 26) / 30;
        var x0 = Math.round(8 + u * 10), x1 = Math.round(72 - u * 16);
        R(g, wood.d, x0, y, x1 - x0, 1);
        R(g, wood.b, x0 + 1, y, x1 - x0 - 2, 1);
        if (y < 31) R(g, wood.m, x0 + 2, y, x1 - x0 - 4, 1);
        if (y % 5 === 4) R(g, wood.d, x0 + 1, y, x1 - x0 - 2, 1);
      }
      R(g, OUTW, 7, 24, 66, 3);
      R(g, wood.h, 9, 25, 62, 1);
      R(g, trim.b, 8, 30, 64, 1); R(g, trim.d, 8, 31, 64, 1);
      /* thwarts and floorboards */
      R(g, wood.d, 20, 34, 40, 3); R(g, wood.m, 21, 34, 38, 1);
      R(g, wood.d, 18, 42, 44, 2);
      for (i = 0; i < 5; i++) R(g, wood.d, 24 + i * 8, 37, 1, 5);
      /* oars shipped along the gunwale */
      line(g, 10, 40, 68, 22, WD.d, 3); line(g, 11, 39, 68, 21, WD.b, 1);
      line(g, 8, 44, 62, 27, WD.d, 2); line(g, 9, 43, 62, 26, WD.m, 1);
      /* rope coil */
      for (i = 0; i < 3; i++) ringD(g, 62, 49, 5 - i, 3 - i, '#b08d57', 12);
      /* bow lantern on a short mast */
      R(g, OUTW, 21, 6, 2, 20); R(g, WD.b, 22, 7, 1, 18);
      R(g, OUTW, 17, 3, 10, 7); R(g, BR.d, 18, 4, 8, 5); R(g, '#fff6d8', 20, 5, 4, 3); PX(g, '#ffffff', 21, 5);
      dith(g, 13, 1, 18, 14, '#ffd166', 5);
      R(g, trim.d, 48, 26, 10, 2); R(g, trim.b, 49, 26, 8, 1);
      return outline(c, OUTW);
    });
  }

  /* ---------------- baked actors ---------------- */
  function skelArt(gold, fr) {
    return cached('skel' + (gold ? 'g' : 'b') + fr, function () {
      var c = cv(34, 46), g = gc(c);
      var bone = gold ? ramp('#e0a93a') : ramp('#ded8c2');
      var band = gold ? ramp('#5a2a8c') : ramp('#a4161a');
      var rag = ramp(gold ? '#6a1a4a' : '#3a4a52');
      var blade = ramp('#b8c0c8'), rust = '#8a5a30';
      var st = [0, 1, 0, -1][fr], bob = [0, 1, 0, -1][fr];
      var x = 17, foot = 42;
      ell(g, x, foot + 1, 9, 3, '#0a1210', 8);
      /* legs and feet */
      line(g, x - 3, 27, x - 4 + st, foot - 2, bone.d, 3); line(g, x - 3, 27, x - 4 + st, foot - 3, bone.b, 1);
      line(g, x + 3, 27, x + 4 - st, foot - 2, bone.d, 3); line(g, x + 3, 27, x + 4 - st, foot - 3, bone.m, 1);
      R(g, bone.d, x - 6 + st, foot - 2, 4, 2); R(g, bone.d, x + 3 - st, foot - 2, 4, 2);
      PX(g, bone.h, x - 4, 30); PX(g, bone.h, x + 4, 30);
      /* pelvis, spine, ribs */
      R(g, bone.d, x - 4, 24 + bob, 8, 3); R(g, bone.b, x - 3, 24 + bob, 6, 2);
      R(g, bone.d, x - 1, 16 + bob, 3, 9); R(g, bone.b, x, 16 + bob, 1, 9);
      for (var rr = 0; rr < 4; rr++) {
        var rw = [6, 5, 4, 3][rr], ry = 17 + rr * 2 + bob;
        R(g, bone.d, x - rw, ry, rw * 2, 1);
        R(g, bone.m, x - rw + 1, ry, rw * 2 - 2, 1);
        PX(g, bone.h, x - rw + 1, ry);
      }
      /* shoulders, tattered coat rag */
      R(g, rag.d, x - 7, 15 + bob, 5, 4); R(g, rag.b, x - 6, 15 + bob, 3, 3);
      R(g, rag.d, x + 2, 15 + bob, 5, 4); R(g, rag.b, x + 3, 15 + bob, 3, 3);
      R(g, rag.b, x - 7, 18 + bob, 3, 2); PX(g, rag.m, x - 7, 18 + bob);
      /* arms */
      line(g, x - 7, 18 + bob, x - 9, 25 + bob, bone.b, 2);
      line(g, x + 7, 18 + bob, x + 10, 23 + bob, bone.b, 2);
      R(g, bone.d, x - 10, 25 + bob, 3, 2); R(g, bone.d, x + 9, 23 + bob, 3, 2);
      /* skull + jaw */
      R(g, bone.b, x - 5, 6 + bob, 10, 8);
      R(g, bone.m, x - 4, 7 + bob, 8, 4);
      R(g, bone.d, x - 5, 12 + bob, 10, 2);
      R(g, bone.b, x - 4, 14 + bob, 8, 2);
      R(g, bone.d, x - 4, 14 + bob, 8, 1);
      for (var t = 0; t < 3; t++) { PX(g, bone.m, x - 3 + t * 3, 15 + bob); PX(g, OUT, x - 2 + t * 3, 15 + bob); }
      R(g, OUT, x - 4, 8 + bob, 3, 3); R(g, OUT, x + 2, 8 + bob, 3, 3);
      PX(g, gold ? '#8ce07a' : '#8ae0ea', x - 3, 9 + bob); PX(g, gold ? '#8ce07a' : '#8ae0ea', x + 3, 9 + bob);
      R(g, bone.d, x - 1, 11 + bob, 2, 1);
      /* bandana tied across the brow, tails to the right */
      R(g, band.d, x - 6, 4 + bob, 12, 3);
      R(g, band.b, x - 5, 4 + bob, 10, 2);
      PX(g, band.m, x - 3, 4 + bob); PX(g, band.m, x + 2, 5 + bob);
      R(g, band.d, x + 5, 5 + bob, 3, 2); line(g, x + 7, 6 + bob, x + 9, 9 + bob, band.b, 1); line(g, x + 7, 6 + bob, x + 10, 7 + bob, band.d, 1);
      /* rusty cutlass in the right hand */
      var bx = x + 10, by = 23 + bob;
      line(g, bx, by, bx + 5, by - 12, OUTW, 3);
      line(g, bx, by, bx + 5, by - 12, blade.b, 1);
      line(g, bx + 1, by - 2, bx + 5, by - 11, blade.m, 1);
      dith(g, bx + 2, by - 10, 3, 7, rust, 4);
      R(g, BR.d, bx - 1, by - 1, 4, 2); PX(g, BR.h, bx, by - 1);
      R(g, WD.d, bx - 2, by + 1, 2, 3);
      return outline(c, OUTW);
    });
  }
  function bonesArt(gold) {
    return cached('bones' + (gold ? 'g' : 'b'), function () {
      var c = cv(30, 16), g = gc(c), bone = gold ? ramp('#e0a93a') : ramp('#ded8c2');
      ell(g, 15, 13, 11, 2, '#0a1210', 8);
      R(g, bone.d, 5, 10, 12, 2); R(g, bone.b, 6, 10, 10, 1);
      for (var i = 0; i < 5; i++) line(g, 7 + i * 3, 10, 8 + i * 3, 6 + (i % 2), bone.b, 1);
      R(g, bone.d, 17, 8, 7, 5); R(g, bone.b, 18, 8, 5, 4);
      R(g, OUT, 19, 9, 1, 1); R(g, OUT, 22, 9, 1, 1);
      R(g, bone.d, 3, 7, 8, 2);
      return outline(c, OUTW);
    });
  }
  function snakeArt(fr) {
    return cached('snake' + fr, function () {
      var c = cv(42, 24), g = gc(c);
      var back = ramp('#386641'), mid = '#6a994e', belly = '#d8c98a', spot = '#1c3a24';
      var ph = fr * 1.2;
      ell(g, 20, 21, 14, 2, '#0a1210', 8);
      /* coiling S body drawn as overlapping discs, back to belly */
      for (var i = 0; i < 26; i++) {
        var u = i / 25, bx = 6 + u * 22, by = 16 - Math.sin(u * 3 + ph) * 4 - u * 2;
        disc(g, bx, by + 2, 3, back.d);
      }
      for (var i2 = 0; i2 < 26; i2++) {
        var u2 = i2 / 25, cx = 7 + u2 * 22, cy = 16 - Math.sin(u2 * 3 + ph) * 4 - u2 * 2;
        disc(g, cx, cy, 2.6, back.b);
        disc(g, cx - 1, cy - 1, 1.6, mid);
        if (i2 % 3 === 0) PX(g, spot, cx + 1, cy);
      }
      /* pale belly scutes along the lower edge */
      for (var b = 0; b < 12; b++) PX(g, belly, 9 + b * 2, 18 - Math.sin((b / 12) * 3 + ph) * 2);
      /* raised head */
      var hx0 = 29, hy0 = 9 - Math.round(Math.sin(ph) * 1);
      R(g, back.d, hx0 - 1, hy0, 10, 8);
      R(g, back.b, hx0, hy0 + 1, 8, 6);
      R(g, mid, hx0 + 1, hy0 + 2, 5, 2);
      R(g, back.d, hx0 + 7, hy0 + 2, 3, 4);
      R(g, '#0a1418', hx0 + 2, hy0 + 3, 2, 2); PX(g, '#ffd166', hx0 + 2, hy0 + 3);
      PX(g, '#14181a', hx0 + 2, hy0 + 4);
      R(g, belly, hx0 + 1, hy0 + 6, 7, 1);
      line(g, hx0 + 8, hy0 + 5, hx0 + 7, hy0 + 7, '#a4161a', 1);
      /* forked tongue flicks on two frames */
      if (fr % 2 === 0) {
        line(g, hx0 + 9, hy0 + 4, hx0 + 12, hy0 + 3, '#e63946', 1);
        PX(g, '#ff6b6b', hx0 + 12, hy0 + 2); PX(g, '#ff6b6b', hx0 + 12, hy0 + 4);
      }
      return outline(c, OUTW);
    });
  }
  function chestArt(tier) {
    return cached('chest' + tier, function () {
      var c = cv(32, 28), g = gc(c);
      var body = ramp(tier >= 3 ? '#8a5a12' : tier === 2 ? '#6d4426' : '#5a3a1e');
      var iron = ramp(tier >= 3 ? '#e0a93a' : '#8a8f96');
      var trim = tier >= 3 ? BR.b : tier === 2 ? '#c9a227' : '#8a8f96';
      ell(g, 16, 25, 13, 3, '#0a1210', 8);
      R(g, body.d, 5, 12, 22, 12); R(g, body.b, 6, 13, 20, 10); R(g, body.d, 5, 22, 22, 2);
      R(g, body.m, 6, 13, 20, 2);
      for (var i = 0; i < 4; i++) dith(g, 7, 16 + i * 2, 18, 1, body.d, 5);
      /* arched lid */
      for (var y = 0; y < 8; y++) {
        var inset = y < 3 ? 3 - y : 0;
        R(g, body.d, 5 + inset, 5 + y, 22 - inset * 2, 1);
        R(g, body.b, 6 + inset, 5 + y, 20 - inset * 2, 1);
      }
      R(g, body.m, 8, 5, 16, 1);
      /* iron straps and lock */
      R(g, OUTW, 9, 4, 3, 21); R(g, iron.b, 10, 5, 1, 19); R(g, OUTW, 20, 4, 3, 21); R(g, iron.b, 21, 5, 1, 19);
      R(g, OUTW, 13, 12, 6, 7); R(g, trim, 14, 13, 4, 5); R(g, '#0a1418', 15, 15, 2, 2); PX(g, '#ffe08a', 15, 16);
      R(g, trim, 6, 12, 20, 1);
      if (tier >= 3) { R(g, '#8ae0ea', 15, 9, 2, 2); PX(g, '#ffffff', 15, 9); PX(g, '#7a46b0', 7, 8); PX(g, '#7a46b0', 23, 9); }
      else if (tier === 2) { R(g, '#8ae0ea', 7, 8, 2, 2); }
      R(g, OUTW, 5, 26, 22, 1);
      return outline(c, OUTW);
    });
  }
  function glowArt(w, h, col) {
    return cached('glow' + w + h + col, function () {
      var c = cv(w, h), g = gc(c);
      ell(g, w / 2, h / 2, w / 2 - 1, h / 2 - 1, col, 3); ell(g, w / 2, h / 2, w / 2 - 3, h / 2 - 3, col, 5);
      return c;
    });
  }
  function crateArt() {
    return cached('crate', function () {
      var c = cv(28, 24), g = gc(c), wood = ramp('#8a5a30');
      ell(g, 14, 21, 12, 3, '#0a1210', 8);
      R(g, wood.d, 3, 5, 22, 15); R(g, wood.b, 4, 6, 20, 13);
      for (var i = 0; i < 3; i++) { R(g, wood.d, 4, 7 + i * 4, 20, 1); R(g, wood.m, 5, 6 + i * 4, 18, 1); }
      R(g, OUTW, 3, 4, 22, 2); R(g, OUTW, 3, 19, 22, 2);
      R(g, OUTW, 3, 5, 2, 15); R(g, OUTW, 23, 5, 2, 15);
      line(g, 5, 18, 22, 6, '#c9a86a', 1); line(g, 6, 19, 23, 7, '#5c3a21', 1);
      R(g, BR.d, 12, 11, 4, 3); PX(g, BR.b, 13, 11); PX(g, OUTW, 13, 12);
      for (var b = 0; b < 5; b++) PX(g, OUTW, 6 + b * 4, 5);
      return outline(c, OUTW);
    });
  }
  function heartArt(on) {
    return cached('heart' + (on ? 1 : 0), function () {
      var c = cv(12, 12), g = gc(c);
      var r = on ? ramp('#e63946') : ramp('#4a5a62');
      R(g, r.d, 1, 2, 3, 2); R(g, r.d, 7, 2, 3, 2);
      R(g, r.d, 2, 4, 7, 4); R(g, r.d, 3, 8, 5, 2); R(g, r.d, 4, 10, 3, 1);
      R(g, r.b, 2, 3, 2, 2); R(g, r.b, 8, 3, 2, 2);
      R(g, r.b, 3, 5, 6, 3); R(g, r.b, 4, 8, 4, 2);
      R(g, r.m, 3, 3, 2, 1); PX(g, r.h, 3, 3);
      R(g, r.d, 5, 5, 2, 2);
      return outline(c, OUTW);
    });
  }
  var SLASH = null;
  function slashArt(face, fr) {
    if (!SLASH) SLASH = {};
    var key = (face > 0 ? 'r' : 'l') + fr;
    return SLASH[key] || (SLASH[key] = (function () {
      var c = cv(48, 44), g = gc(c);
      var span = [0.7, 1.15, 1.55][fr], a0 = -1.25;
      for (var a = 0; a <= span; a += 0.045) {
        var ang = a0 + a;
        var x = 13 + Math.cos(ang) * 19, y = 24 + Math.sin(ang) * 18;
        if (face < 0) x = 48 - x;
        R(g, '#9fd8e6', Math.round(x) - 1, Math.round(y) - 1, 3, 3);
        R(g, '#fdf6e3', Math.round(x), Math.round(y), 2, 2);
        PX(g, '#ffffff', Math.round(x), Math.round(y) - 1);
      }
      var ex = 13 + Math.cos(a0 + span) * 19, ey = 24 + Math.sin(a0 + span) * 18;
      if (face < 0) ex = 48 - ex;
      R(g, '#f9c74f', Math.round(ex) - 2, Math.round(ey) - 2, 5, 5);
      R(g, '#fff6d8', Math.round(ex) - 1, Math.round(ey) - 1, 3, 3);
      return c;
    })());
  }
  var RIPPLE = null;
  function rippleArt(fr) {
    if (!RIPPLE) RIPPLE = [];
    if (RIPPLE[fr]) return RIPPLE[fr];
    var c = cv(38, 20), g = gc(c), r = 8 + fr * 5;
    ell(g, 19, 10, r, Math.max(2, r * 0.42), '#9fd8e6', 8);
    ell(g, 19, 10, r - 2, Math.max(2, r * 0.42 - 1), '#eafcff', 9);
    ell(g, 19, 10, r - 4, Math.max(1, r * 0.42 - 2), '#ffffff', 6);
    RIPPLE[fr] = c;
    return c;
  }
  function shieldArt(fr) {
    return cached('shield' + fr, function () {
      var c = cv(30, 50), g = gc(c);
      for (var y = 0; y < 50; y++) {
        var u = (y - 25) / 25;
        var half = Math.round(12 * Math.sqrt(Math.max(0, 1 - u * u)));
        if (half < 1) continue;
        if (BAYER4[(y & 3) * 4 + ((15 + half) & 3)] < 6) PX(g, '#9efcff', 15 + half, y);
        if (BAYER4[(y & 3) * 4 + ((15 - half) & 3)] < 6) PX(g, '#9efcff', 15 - half, y);
        PX(g, '#e8ffff', 15 + half, y);
      }
      return c;
    });
  }
  function noteArt() {
    return cached('note', function () {
      var c = cv(11, 14), g = gc(c);
      R(g, '#2b2118', 3, 1, 2, 9); R(g, '#e3d5b8', 3, 1, 1, 9);
      R(g, '#2b2118', 4, 8, 5, 3); R(g, '#f9c74f', 5, 8, 3, 2);
      PX(g, '#ffffff', 4, 1);
      return outline(c, OUTW);
    });
  }
  function shadowArt() {
    return cached('softshadow', function () {
      var c = cv(30, 8), g = gc(c);
      ell(g, 15, 4, 14, 3, '#0a1210', 7); ell(g, 15, 4, 10, 2, OUTW, 12);
      return c;
    });
  }
  function btnArt(w, h, navy) {
    return cached('btn' + w + h + (navy ? 'n' : 'w'), function () {
      var c = cv(w, h), g = gc(c), i;
      var fill = navy ? { d: '#0a1822', b: '#12303e', m: '#1d4a5a', h: '#3f7f90' } : WD;
      var edge = navy ? '#90e0ef' : BR.b;
      ell(g, w / 2, h - 2, w / 2 - 2, 3, '#050b10', 7);
      R(g, OUTW, 2, 1, w - 4, h - 2);
      R(g, OUTW, 1, 2, w - 2, h - 4);
      R(g, OUTW, 2, 0, w - 4, 1);
      R(g, fill.d, 3, 2, w - 6, h - 4);
      R(g, fill.b, 3, 2, w - 6, h - 7);
      R(g, fill.m, 4, 2, w - 8, 2);
      R(g, fill.d, 3, h - 4, w - 6, 2);
      dith(g, 4, 4, w - 8, h - 9, fill.d, 3);
      R(g, edge, 3, 1, w - 6, 1); R(g, edge, 3, h - 3, w - 6, 1);
      R(g, edge, 2, 2, 1, h - 4); R(g, edge, w - 3, 2, 1, h - 4);
      for (i = 0; i < 2; i++) { R(g, '#1b1410', 5 + i * (w - 12), 4, 3, 3); R(g, BR.b, 6 + i * (w - 12), 5, 1, 1); }
      R(g, '#fff6d8', 5, 3, 2, 1);
      return c;
    });
  }
  function plate(ctx, x, y, w, h) {
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < 11) ctx.fillRect(x + i, y + j, 1, 1);
    ctx.fillStyle = '#10141f'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
  }

  var SKY_OBJ = null;
  function drawSky(ctx) {
    var f = stages.faction, L = PAL[f] || PAL.hoarders, t = stages.time, cam = stages.cam || 0, HOR = 196;
    if (!SKY_OBJ) SKY_OBJ = {};
    if (!SKY_OBJ[f]) SKY_OBJ[f] = { clouds: [cloudArt(f, 0), cloudArt(f, 1), cloudArt(f, 2), cloudArt(f, 3)], far: farArt(f), mid: midArt(f), sea: seaArt(f), crest: crestArt(f), sail: sailArt(f) };
    var O = SKY_OBJ[f];
    ctx.drawImage(skyArt(f), 0, 0);
    /* three live twinkles over the baked star field */
    if (f === 'souls') {
      for (var tw = 0; tw < 3; tw++) {
        var ph = (t * 0.7 + tw * 0.37) % 1;
        if (ph < 0.45) { var tx = (tw * 157 + 43) % W, ty = 20 + tw * 23; PX(ctx, '#ffffff', tx, ty); PX(ctx, '#c8b8f0', tx + 1, ty); PX(ctx, '#c8b8f0', tx, ty + 1); }
      }
    }
    for (var k = 0; k < 4; k++) {
      var cw = O.clouds[k], span = W + 150;
      var cxp = Math.round(((k * 160 + t * (4 + k * 1.6) - cam * 0.06) % span + span) % span) - 75;
      var cyp = 14 + k * 17 + (k % 2) * 3;
      ctx.drawImage(cw, cxp, cyp);
    }
    var fo = Math.round(-cam * 0.12 - t * 1.5), fx0 = ((fo % 640) + 640) % 640;
    ctx.drawImage(O.far, fx0 - 640, 148); ctx.drawImage(O.far, fx0, 148);
    var mo = Math.round(-cam * 0.3 - t * 1);
    var mx0 = ((mo % 640) + 640) % 640;
    ctx.drawImage(O.mid, mx0 - 640, 148); ctx.drawImage(O.mid, mx0, 148);
    ctx.drawImage(O.sea, 0, 196);
    /* animated pixel crests, no stroked arcs */
    var rows = [[7, 9, 76], [20, 14, 104], [35, 20, 140]];
    for (var wr = 0; wr < 3; wr++) {
      var row = rows[wr], spr = O.crest[Math.floor(t * 5 + wr) % 4];
      var sp = row[1], gap = row[2], wo = Math.round(-cam * 0.55 + t * sp) % gap;
      for (var wx = -30 + ((wo % gap) + gap) % gap; wx < W + 30; wx += gap) {
        ctx.drawImage(spr, Math.round(wx), 202 + row[0]);
      }
    }
    var shx = Math.round(((t * 5 - cam * 0.18) % (W + 170) + W + 170) % (W + 170)) - 85;
    ctx.drawImage(O.sail, shx, 176 + Math.round(Math.sin(t * 0.8) * 1));
  }

  function drawGround(ctx) {
    var f = stages.faction;
    for (var x = 0; x < stages.worldW; x += 64) {
      ctx.drawImage(groundArt(f, (x / 64) % 2), x, GROUND);
    }
    var t = stages.time;
    for (var px = 40; px < stages.worldW; px += 150) {
      var sway = Math.floor(t * 1.6 + px) % 2;
      ctx.drawImage(palmArt(f, sway), px, GROUND - 72);
    }
    for (var rx = 112; rx < stages.worldW; rx += 220) {
      ctx.drawImage(rockArt(f, (rx / 220) % 2), rx, GROUND - 22);
    }
    /* grass tufts break up the long ground line */
    for (var gx = 70; gx < stages.worldW; gx += 96) {
      var g = GPAL[f];
      line(ctx, gx, GROUND - 1, gx - 2, GROUND - 6, g.weed, 1);
      line(ctx, gx + 2, GROUND - 1, gx + 4, GROUND - 5, g.weed, 1);
      PX(ctx, g.detail, gx, GROUND - 7);
    }
    for (var i = 0; i < stages.plat.length; i++) {
      var p = stages.plat[i];
      ctx.drawImage(platArt(p.w), p.x - 5, p.y - 2);
    }
  }

  function drawRowboat(ctx) {
    var x = stages.worldW - 66, y = GROUND - 56;
    ctx.drawImage(rowboatArt(), x, y);
    if (window.Art && Art.text) Art.text(ctx, 'ROWBOAT', x + 40, y - 12, { color: 'white', align: 'center', shadow: 'dark' });
  }

  function drawPirate(ctx, ent, frames, dir, frame, carrying, name) {
    var set = frames && (frames[dir] || frames.down);
    ctx.drawImage(shadowArt(), Math.round(ent.x - 15), Math.round(ent.y - 6));
    /* 48x64 raster source drawn at the 32x40 world footprint, anchored on the feet */
    if (set && set[frame]) ctx.drawImage(set[frame], 0, 0, 48, 64, Math.round(ent.x - 16), Math.round(ent.y - 39), 32, 40);
    if (carrying) {
      ctx.drawImage(chestArt(2), Math.round(ent.x - 16), Math.round(ent.y - 68));
    }
    if (name) {
      var tw = (window.Art && Art.textWidth) ? Art.textWidth(name) : name.length * 6;
      plate(ctx, Math.round(ent.x - tw / 2 - 3), Math.round(ent.y - 57), tw + 6, 11);
      if (window.Art && Art.text) Art.text(ctx, name, Math.round(ent.x), Math.round(ent.y - 54), { color: 'teal', align: 'center', shadow: 'dark' });
    }
  }

  function drawSlash(ctx, ent) {
    if (!ent || ent.atk <= 0) return;
    var a = clamp(ent.atk / 0.2, 0, 1);
    var frame = a > 0.66 ? 2 : a > 0.33 ? 1 : 0;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.translate(Math.round(ent.x), Math.round(ent.y));
    ctx.scale(ent.face, 1);
    ctx.drawImage(slashArt(1, frame), -8, -38);
    ctx.restore();
  }

  function drawSkeleton(ctx, e) {
    var x = Math.round(e.x), y = Math.round(e.y);
    if (e.dead) {
      ctx.globalAlpha = Math.max(0, 1 - e.deadT / 0.9);
      ctx.drawImage(bonesArt(e.gold), x - 15, y - 14);
      ctx.globalAlpha = 1;
      return;
    }
    var fr = (e.hitT > 0 || e.stun > 0) ? 0 : (Math.abs(e.vx) > 4 ? (Math.floor(stages.time * 6) % 4) : (Math.floor(stages.time * 1.6 + (e.x0 || 0)) % 4));
    var img = skelArt(e.gold, fr);
    if (e.gold) {
      ctx.globalAlpha = 0.4 + 0.15 * Math.sin(stages.time * 4);
      ctx.drawImage(glowArt(44, 32, '#f9c74f'), x - 22, y - 36);
      ctx.globalAlpha = 1;
    }
    if (e.face > 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -17, y - 43); ctx.restore(); }
    else ctx.drawImage(img, x - 17, y - 43);
    if (e.hitT > 0) { ctx.globalAlpha = 0.55; ctx.drawImage(silhouette(skelArt(e.gold, fr)), x - 17, y - 43); ctx.globalAlpha = 1; }
    if (e.soak > 0) {
      for (var i = 0; i < 4; i++) PX(ctx, i & 1 ? '#48cae4' : '#8ae0ea', x - 8 + i * 5, y - 12 + ((Math.floor(stages.time * 9) + i * 3) % 10));
    }
    if (e.stun > 0) {
      var st = Math.sin(stages.time * 8) * 2;
      ctx.drawImage(noteArt(), x - 6 + st, y - 52);
      ctx.drawImage(noteArt(), x + 3 - st, y - 55);
    }
  }

  function drawSnake(ctx, s) {
    var x = Math.round(s.x), y = Math.round(s.y);
    var fr = (s.stun > 0) ? 0 : (Math.floor(stages.time * 5 + (s.x0 || 0)) % 4);
    var img = snakeArt(fr);
    if (s.face > 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -21, y - 22); ctx.restore(); }
    else ctx.drawImage(img, x - 21, y - 22);
    if (s.hitT > 0) { ctx.globalAlpha = 0.55; ctx.drawImage(silhouette(img), x - 21, y - 22); ctx.globalAlpha = 1; }
    if (s.stun > 0) {
      for (var i = 0; i < 3; i++) {
        var a = stages.time * 5 + i * 2.1;
        ctx.drawImage(noteArt(), Math.round(x + Math.cos(a) * 12) - 4, Math.round(y - 34 + Math.sin(a) * 3));
      }
    }
  }

  function drawChestProp(ctx, c, yOff) {
    var tier = c.tier || 2;
    var y = Math.round(c.y - (yOff || 0));
    if (!c.held && !c.banked) {
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(stages.time * 4);
      ctx.drawImage(glowArt(44, 34, '#f9c74f'), Math.round(c.x) - 22, y - 32);
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(chestArt(tier), Math.round(c.x) - 16, y - 26);
  }

  function drawCrate(ctx, c, carried) {
    var y = Math.round(c.y);
    if (carried) ctx.drawImage(crateArt(), Math.round(c.x) - 14, y - 44);
    else ctx.drawImage(crateArt(), Math.round(c.x) - 14, y - 22);
  }

  function drawHearts(ctx, x, y, hp, maxHp) {
    for (var i = 0; i < maxHp; i++) ctx.drawImage(heartArt(i < hp), x + i * 12, y);
  }

  function objective() {
    if (stages.faction === 'hoarders') return 'BANK 2 CHESTS AT THE ROWBOAT (' + stages.banked + '/2)';
    if (stages.faction === 'merchant') return 'DELIVER 2 CRATES (' + stages.delivered + '/2)';
    return stages.wave >= 3 ? 'CLEAR THE GOLD CAPTAIN' : 'WAVES ' + Math.max(1, stages.wave) + '/3';
  }

  /* Mobile: centre the 480x320 stage in the full-bleed buffer over a dark cabinet surround.
     Portrait drops it below the top sky band so the DOM D-pad and A/B sit clear underneath. */
  function viewOrigin() {
    var p = window.Viewport;
    if (!(p && p.mobile)) return { mobile: false, x: 0, y: 0, vw: W, vh: H };
    if (p.portrait) return { mobile: true, x: 0, y: Math.round(p.h * 0.28), vw: p.w, vh: p.h };
    return { mobile: true, x: Math.max(0, Math.round((p.w - W) / 2)), y: Math.max(0, Math.round((p.h - H) / 2)), vw: p.w, vh: p.h };
  }
  function drawBackdrop(ctx, o) {
    ctx.fillStyle = '#0a1720'; ctx.fillRect(0, 0, o.vw, o.vh);
    ctx.fillStyle = 'rgba(212,168,79,.12)';
    for (var y = 10; y < o.vh; y += 26) ctx.fillRect(0, y, o.vw, 1);
    ctx.fillStyle = '#14100d'; ctx.fillRect(o.x - 3, o.y - 3, W + 6, H + 6);
    ctx.fillStyle = '#d4a84f';
    ctx.fillRect(o.x - 2, o.y - 2, W + 4, 1); ctx.fillRect(o.x - 2, o.y + H + 1, W + 4, 1);
    ctx.fillRect(o.x - 2, o.y - 2, 1, H + 4); ctx.fillRect(o.x + W + 1, o.y - 2, 1, H + 4);
  }

  function draw(ctx) {
    hotspots = [];
    ctx.imageSmoothingEnabled = false;
    if (!stages.open && stages.phase !== 'win') return hotspots;
    var org = viewOrigin();
    stages.ox = org.x; stages.oy = org.y;
    if (org.mobile) {
      drawBackdrop(ctx, org);
      ctx.save();
      ctx.beginPath(); ctx.rect(org.x, org.y, W, H); ctx.clip();
      ctx.translate(org.x, org.y);
    }

    ctx.fillStyle = '#0d3b52';
    ctx.fillRect(0, 0, W, H);
    drawSky(ctx);

    ctx.save();
    ctx.translate(-Math.round(stages.cam), 0);
    drawGround(ctx);
    drawRowboat(ctx);

    /* crates on the sand */
    for (var c = 0; c < stages.crates.length; c++) {
      if (!stages.crates[c].held && !stages.crates[c].delivered) drawCrate(ctx, stages.crates[c], false);
    }
    /* chests */
    for (var ch = 0; ch < stages.chests.length; ch++) {
      var item = stages.chests[ch];
      if (item.banked || item.held) continue;
      drawChestProp(ctx, item, 0);
    }
    /* snake + enemies + actors sorted by y */
    var actors = [];
    for (var s = 0; s < stages.snakes.length; s++) actors.push({ y: stages.snakes[s].y, kind: 'snake', o: stages.snakes[s] });
    for (var e = 0; e < stages.enemies.length; e++) actors.push({ y: stages.enemies[e].y, kind: 'skelly', o: stages.enemies[e] });
    actors.sort(function (a, b) { return a.y - b.y; });
    for (var a = 0; a < actors.length; a++) {
      if (actors[a].kind === 'snake') drawSnake(ctx, actors[a].o);
      else drawSkeleton(ctx, actors[a].o);
    }

    /* mate */
    if (M) {
      var mFrames = (window.Cosmetics && Cosmetics.artFor) ? Cosmetics.artFor(M.mate ? M.mate.cosmetics : null) : (window.Art ? Art.pirate : null);
      var mDir = M.face > 0 ? 'right' : 'left';
      var mFrame = M.anim > 0 && M.onGround ? Math.floor(M.anim) % 4 : 0;
      drawSlash(ctx, M);
      drawPirate(ctx, M, mFrames, mDir, mFrame, !!M.carry, M.mate ? M.mate.name : 'FIRST MATE');
      if (M.waterT > 0) {
        var rf = Math.min(2, Math.floor((1 - M.waterT / 0.5) * 3));
        ctx.save(); ctx.translate(Math.round(M.x + M.face * 12), Math.round(M.y - 14)); ctx.scale(M.face, 1); ctx.drawImage(rippleArt(Math.max(0, rf)), -19, -10); ctx.restore();
      }
      if (M.playT > 0) {
        ctx.drawImage(noteArt(), Math.round(M.x - 14), Math.round(M.y - 34 + Math.sin(stages.time * 8) * 2));
        ctx.drawImage(noteArt(), Math.round(M.x + 6), Math.round(M.y - 40 + Math.sin(stages.time * 8 + 1) * 2));
      }
    }
    /* player */
    var pFrames = window.Art ? Art.pirate : null;
    var pDir = P.face > 0 ? 'right' : 'left';
    var pFrame = (Math.abs(P.vx) > 6 && P.onGround) ? Math.floor(P.anim) % 4 : 0;
    if (P.hurt > 0 && Math.floor(stages.time * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    if (window.Pets) Pets.drawStage(ctx, P, stages.time);
    drawSlash(ctx, P);
    drawPirate(ctx, P, pFrames, pDir, pFrame, !!P.carry, null);
    if (P.shield > 0) { ctx.globalAlpha = 0.8; ctx.drawImage(shieldArt(0), Math.round(P.x - 15), Math.round(P.y - 45)); ctx.globalAlpha = 1; }
    ctx.globalAlpha = 1;
    /* carried items in hand */
    if (P.carry) {
      if (stages.faction === 'hoarders') drawChestProp(ctx, { x: P.x, y: P.y - 43, tier: P.carry.tier }, 0);
      else drawCrate(ctx, { x: P.x, y: P.y - 7 }, true);
    }
    ctx.restore();

    /* HUD */
    if (window.Art && Art.panel) {
      Art.panel(ctx, 4, 4, 300, 34, 'dark');
      Art.text(ctx, FACTION_NAME[stages.faction], 12, 10, { color: FACTION_COL[stages.faction], shadow: 'dark' });
      Art.text(ctx, objective(), 12, 22, { color: 'white', shadow: 'dark' });
      drawHearts(ctx, 214, 9, P.hp, stages.heartsMax);
      if (M && M.mate) {
        Art.panel(ctx, 4, 40, 210, 16, 'dark');
        Art.text(ctx, 'MATE: ' + M.mate.name, 10, 44, { color: 'teal', shadow: 'dark' });
      }
    }
    if (stages.toastT > 0) {
      var a2 = Math.min(1, stages.toastT / 0.4);
      ctx.globalAlpha = a2;
      var tw = (Art.textWidth ? Art.textWidth(stages.toast) : stages.toast.length * 6) + 16;
      Art.panel(ctx, 240 - tw / 2, 66, tw, 18, 'dark');
      Art.text(ctx, stages.toast, 240, 71, { color: 'gold', align: 'center', shadow: 'dark' });
      ctx.globalAlpha = 1;
    }

    /* touch pad */
    drawPad(ctx);

    /* victory card */
    if (stages.phase === 'win') {
      bdith(ctx, 0, 0, W, H, '#050b12', 12);
      bdith(ctx, 0, 0, W, H, '#000000', 4);
      Art.panel(ctx, 100, 110, 280, 92, 'wood');
      Art.text(ctx, 'STAGE CLEAR', 240, 124, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      var r = stages.result || { chests: [], bonusChests: 0 };
      Art.text(ctx, r.chests.length + ' CARGO + ' + (r.bonusChests ? r.bonusChests + ' MATE BONUS' : 'NO MATE BONUS'),
        240, 156, { color: 'white', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'TURN IN AT THE OUTPOST', 240, 172, { color: 'teal', align: 'center', shadow: 'dark' });
    }
    if (org.mobile) ctx.restore();
    return hotspots;
  }

  function drawPad(ctx) {
    var mob = !!(window.Viewport && Viewport.mobile);
    function pad(x, y, w, h, label, act) {
      ctx.drawImage(btnArt(w, h, false), x, y);
      Art.text(ctx, label, x + w / 2, y + h / 2 - 3, { color: 'white', align: 'center', shadow: 'dark' });
      hotspots.push({ x: x, y: y, w: w, h: h, act: act });
    }
    if (mob) {
      /* the DOM D-pad and A/B pads own movement, JUMP and SLASH on phones; only EXIT stays on canvas */
      ctx.drawImage(btnArt(78, 36, true), 396, 4);
      Art.text(ctx, 'EXIT', 435, 14, { color: 'teal', align: 'center', shadow: 'dark' });
      hotspots.push({ x: 392, y: 0, w: 86, h: 52, act: 'exit' });
      return;
    }
    pad(8, 272, 42, 40, '<', 'left');
    pad(56, 272, 42, 40, '>', 'right');
    pad(368, 274, 52, 36, 'JUMP', 'jump');
    pad(424, 274, 50, 36, 'SLASH', 'slash');
    /* exit */
    ctx.drawImage(btnArt(40, 20, true), 436, 4);
    Art.text(ctx, 'EXIT', 456, 8, { color: 'teal', align: 'center', shadow: 'dark' });
    hotspots.push({ x: 436, y: 4, w: 40, h: 20, act: 'exit' });
  }

  window.Stages = {
    open: open, close: close, update: update, draw: draw,
    /* baked on-foot actor art shared with the Fort Raid wave encounter (js/fortraid.js) */
    art: { skel: skelArt, bones: bonesArt, shadow: shadowArt, slash: slashArt, glow: glowArt, heart: heartArt, chest: chestArt, silhouette: silhouette },
    pressA: pressA, pressB: pressB, move: move, release: release, releaseAll: releaseAll,
    handleTap: handleTap, abandon: abandon, boost: boost,
    isOpen: function () { return stages.open; },
    phase: function () { return stages.phase; },
    stage: stages, player: function () { return P; }, mate: function () { return M; }
  };
  Object.defineProperty(window.Stages, 'done', { get: function () { return stages.done; } });
})();
