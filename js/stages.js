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
  /* ---- layered parallax backdrop: banded sky, sun/moon + stars, drifting clouds, far isles, mid ridge, sea strip ---- */
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function hx(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function mixc(a, b, t) { var A = hx(a), B = hx(b); return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')'; }
  function bdith(ctx, x, y, w, h, col, lvl) { ctx.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < lvl) ctx.fillRect(x + i, y + j, 1, 1); }
  var LAY = { hoarders: { far: '#2b7f8c', mid: '#1f5a60', sea: ['#2fa4b8', '#1d6f8b', '#145a73', '#0e3f58'], cloud: ['#ffffff', '#cdeff7', '#9fd8e6'] },
              souls: { far: '#3a2b58', mid: '#271b3e', sea: ['#3b2f66', '#2a2050', '#1d163c', '#120e28'], cloud: ['#9a86c0', '#6f5a9a', '#4a3a74'] },
              merchant: { far: '#2c6a4a', mid: '#1c4a34', sea: ['#3a9a78', '#2a7a5c', '#1f5c46', '#133c2e'], cloud: ['#eaf6c8', '#c4dc98', '#98b86c'] } };
  function drawSky(ctx) {
    var f = stages.faction, c = SKY[f] || SKY.hoarders, L = LAY[f] || LAY.hoarders, t = stages.time, cam = stages.cam || 0, HOR = 196;
    /* sky in 7 flat bands with dithered seams (no gradient) */
    var bands = 7, bh = Math.ceil(HOR / bands);
    for (var i = 0; i < bands; i++) {
      var u = i / (bands - 1), col = u < 0.5 ? mixc(c[0], c[1], u * 2) : mixc(c[1], c[2], (u - 0.5) * 2);
      ctx.fillStyle = col; ctx.fillRect(0, i * bh, W, bh + 1);
      if (i < bands - 1) bdith(ctx, 0, (i + 1) * bh - 2, W, 2, mixc(c[0], c[2], Math.min(1, u + 0.18)), 8);
    }
    /* stars (souls: dense and twinkling; others: a few at the top) */
    var ns = f === 'souls' ? 46 : 8;
    for (var s2 = 0; s2 < ns; s2++) { var sx = (s2 * 83 + 17) % W, sy = (s2 * 37 + 5) % 100; if ((s2 + Math.floor(t * 2)) % 4) { ctx.fillStyle = f === 'souls' ? '#f0e6ff' : 'rgba(255,255,255,.0)'; ctx.fillRect(sx, sy, 1, 1); } }
    /* sun or moon: pixel disc + dithered halo, parallax .02 */
    var ox = Math.round(-cam * 0.02), mx = (f === 'souls' ? 380 : 90) + ox, my = 54, rad = 17;
    ctx.fillStyle = f === 'souls' ? '#8a76c0' : '#fff3b0';
    for (var hy = -rad - 22; hy <= rad + 22; hy++) for (var hxx = -rad - 22; hxx <= rad + 22; hxx++) {
      var dd = Math.sqrt(hxx * hxx + hy * hy); if (dd <= rad || dd > rad + 22) continue;
      var lv = dd < rad + 7 ? 9 : dd < rad + 14 ? 4 : 2;
      if (BAYER4[((my + hy) & 3) * 4 + ((mx + hxx) & 3)] < lv) ctx.fillRect(mx + hxx, my + hy, 1, 1);
    }
    for (var yy = -rad; yy <= rad; yy++) { var hw = Math.round(Math.sqrt(rad * rad - yy * yy)); ctx.fillStyle = f === 'souls' ? '#dcd6f0' : '#fff3b0'; ctx.fillRect(mx - hw, my + yy, hw * 2, 1); if (yy > rad * 0.3) { ctx.fillStyle = f === 'souls' ? '#b8aedc' : '#ffd36b'; ctx.fillRect(mx - hw, my + yy, hw * 2, 1); } }
    if (f === 'souls') { ctx.fillStyle = '#a498cc'; ctx.fillRect(mx - 6, my - 6, 4, 3); ctx.fillRect(mx + 3, my + 2, 5, 3); ctx.fillRect(mx - 8, my + 6, 3, 2); }
    /* clouds: blocky 3-tone puffs, parallax .06 */
    for (var k = 0; k < 4; k++) {
      var cxp = Math.round(((k * 150 + t * 6 - cam * 0.06) % (W + 120) + (W + 120)) % (W + 120)) - 60, cy = 24 + k * 15, cw = 36 + (k % 3) * 10;
      ctx.fillStyle = L.cloud[2]; ctx.fillRect(cxp, cy + 5, cw, 4); ctx.fillRect(cxp + 6, cy + 1, cw - 14, 6);
      ctx.fillStyle = L.cloud[1]; ctx.fillRect(cxp + 2, cy + 3, cw - 6, 4); ctx.fillRect(cxp + 8, cy, cw - 20, 4);
      ctx.fillStyle = L.cloud[0]; ctx.fillRect(cxp + 8, cy, cw - 24, 2); ctx.fillRect(cxp + 4, cy + 3, 8, 2);
    }
    /* far isles (parallax .12): stepped profiles with a dithered haze at the waterline */
    var fo = Math.round(-cam * 0.12);
    for (var i2 = 0; i2 < 6; i2++) {
      var ix = ((i2 * 130 + 20 + fo) % (W + 160) + (W + 160)) % (W + 160) - 80, iw = 70 + (i2 % 3) * 22, ih = 16 + (i2 % 4) * 7;
      ctx.fillStyle = L.far;
      for (var r = 0; r < ih; r += 2) { var inset = Math.round(Math.pow(1 - r / ih, 1.6) * iw * 0.34); ctx.fillRect(ix + inset, HOR - ih + r, iw - inset * 2, 2); }
      ctx.fillStyle = mixc(L.far, c[2], 0.35); ctx.fillRect(ix + Math.round(iw * 0.38), HOR - ih - 6, 2, 6); ctx.fillRect(ix + Math.round(iw * 0.38) - 3, HOR - ih - 8, 8, 2);
      bdith(ctx, ix, HOR - 5, iw, 5, c[2], 6);
    }
    /* mid ridge with palm / ruin silhouettes (parallax .3) */
    var mo = Math.round(-cam * 0.3);
    ctx.fillStyle = L.mid;
    for (var x2 = -20; x2 < W + 20; x2 += 4) {
      var wx = x2 - mo, h = 14 + Math.round(Math.sin(wx * 0.021) * 6 + Math.sin(wx * 0.07) * 3 + Math.sin(wx * 0.004) * 8);
      ctx.fillRect(x2, HOR - h + 12, 4, h);
    }
    for (var pn = 0; pn < 9; pn++) {
      var pxm = ((pn * 71 + 14 + mo) % (W + 100) + (W + 100)) % (W + 100) - 50, sw = Math.round(Math.sin(t * 1.3 + pn) * 1);
      ctx.fillStyle = L.mid; ctx.fillRect(pxm, HOR - 18, 2, 18);
      if (f === 'souls') { ctx.fillRect(pxm - 4, HOR - 30, 10, 12); ctx.fillRect(pxm - 2, HOR - 34, 6, 4); }      /* ruined towers */
      else if (f === 'merchant') { ctx.fillRect(pxm - 6, HOR - 26, 14, 2); ctx.fillRect(pxm + 6, HOR - 26, 2, 12); }  /* cargo cranes */
      else { ctx.fillRect(pxm - 8 + sw, HOR - 22, 9, 2); ctx.fillRect(pxm + 1 + sw, HOR - 24, 9, 2); ctx.fillRect(pxm - 4, HOR - 26, 8, 2); }
    }
    /* sea strip: 4 tone bands, scrolling wave rows (parallax .55), a far sail drifting past */
    for (var sb = 0; sb < 4; sb++) { ctx.fillStyle = L.sea[sb]; ctx.fillRect(0, HOR + sb * 14, W, 15); if (sb) bdith(ctx, 0, HOR + sb * 14 - 1, W, 2, L.sea[sb - 1], 7); }
    ctx.fillStyle = f === 'souls' ? '#8a76c0' : '#eafcff'; ctx.fillRect(0, HOR, W, 1);
    var wo = -cam * 0.55;
    for (var wr = 0; wr < 4; wr++) {
      var wy = HOR + 6 + wr * 14, sp = 10 + wr * 6;
      for (var wxs = -40; wxs < W + 40; wxs += 40 + wr * 6) {
        var wxp = Math.round(((wxs + t * sp + wo) % (W + 80) + (W + 80)) % (W + 80)) - 40, ww = 8 + wr * 3;
        ctx.fillStyle = L.sea[Math.max(0, wr - 1)]; ctx.fillRect(wxp, wy, ww, 1); ctx.fillStyle = f === 'souls' ? '#6a58a0' : '#9fd8e6'; ctx.fillRect(wxp + 2, wy - 1, ww - 4, 1);
      }
    }
    var shx = Math.round(((t * 6 - cam * 0.18) % (W + 90) + (W + 90)) % (W + 90)) - 45, shy = HOR - 1;
    ctx.fillStyle = '#10182a'; ctx.fillRect(shx - 8, shy - 2, 16, 3); ctx.fillRect(shx - 6, shy, 12, 1);
    ctx.fillStyle = f === 'souls' ? '#6a58a0' : '#f4efe2'; ctx.fillRect(shx - 1, shy - 12, 7, 10); ctx.fillStyle = '#c4c9ce'; ctx.fillRect(shx - 1, shy - 12, 2, 10); ctx.fillStyle = '#10182a'; ctx.fillRect(shx - 2, shy - 14, 1, 13);
  }

  function drawGround(ctx) {
    var TS = (window.Art && Art.TILES_R && Art.TILES_R[REGION[stages.faction]]) || (window.Art && Art.TILES) || null;
    var tile = TS && TS.sand ? TS.sand[0] : null;
    for (var x = 0; x < stages.worldW; x += 16) {
      if (tile) { ctx.drawImage(tile, x, GROUND); ctx.drawImage(tile, x, GROUND + 16); ctx.drawImage(tile, x, GROUND + 32); }
      else { ctx.fillStyle = '#c9a86a'; ctx.fillRect(x, GROUND, 16, 48); }
    }
    ctx.fillStyle = 'rgba(10,20,27,.28)';
    ctx.fillRect(0, GROUND, stages.worldW, 2);
    /* palms and rocks give the beach some life */
    for (var px = 40; px < stages.worldW; px += 150) {
      var sway = Math.sin(stages.time * 1.2 + px) * 2;
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(px, GROUND - 34, 3, 34);
      ctx.fillStyle = '#2d6a4f';
      ctx.fillRect(px - 12 + sway, GROUND - 40, 14, 4);
      ctx.fillRect(px + 2 + sway, GROUND - 42, 14, 4);
      ctx.fillRect(px - 6 + sway, GROUND - 46, 12, 4);
      ctx.fillStyle = '#40916c';
      ctx.fillRect(px - 10 + sway, GROUND - 38, 10, 3);
      ctx.fillRect(px + 4 + sway, GROUND - 40, 10, 3);
    }
    for (var rx = 110; rx < stages.worldW; rx += 220) {
      ctx.fillStyle = '#6d675e';
      ctx.fillRect(rx, GROUND - 8, 14, 8);
      ctx.fillStyle = '#807a6e';
      ctx.fillRect(rx + 2, GROUND - 10, 8, 4);
    }
    /* platforms */
    for (var i = 0; i < stages.plat.length; i++) {
      var p = stages.plat[i];
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      for (var q = 6; q < p.w; q += 14) ctx.fillRect(p.x + q, p.y + 3, 1, 5);
    }
  }

  function drawRowboat(ctx) {
    var x = stages.worldW - 58, y = GROUND;
    ctx.fillStyle = 'rgba(8,20,26,.28)';
    ctx.fillRect(x - 4, y - 2, 64, 4);
    ctx.fillStyle = '#5c3a21';
    ctx.beginPath();
    ctx.moveTo(x, y - 16); ctx.lineTo(x + 52, y - 16); ctx.lineTo(x + 44, y); ctx.lineTo(x + 8, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(x + 3, y - 14, 46, 5);
    ctx.fillStyle = '#fdf6e3';
    ctx.fillRect(x + 22, y - 34, 2, 20);
    ctx.fillStyle = '#e3d5b8';
    ctx.fillRect(x + 24, y - 33, 16, 12);
    if (window.Art && Art.text) Art.text(ctx, 'ROWBOAT', x + 26, y - 48, { color: 'white', align: 'center', shadow: 'dark' });
  }

  function drawPirate(ctx, ent, frames, dir, frame, carrying, name) {
    var set = frames && (frames[dir] || frames.down);
    if (set && set[frame]) ctx.drawImage(set[frame], Math.round(ent.x - 16), Math.round(ent.y - 39));
    if (carrying) {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(Math.round(ent.x - 8), Math.round(ent.y - 46), 16, 8);
      ctx.fillStyle = '#f9c74f';
      ctx.fillRect(Math.round(ent.x - 6), Math.round(ent.y - 45), 12, 2);
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(Math.round(ent.x - 8), Math.round(ent.y - 39), 2, 4);
    }
    if (name) {
      ctx.fillStyle = 'rgba(6,22,34,.72)';
      var tw = (window.Art && Art.textWidth) ? Art.textWidth(name) : name.length * 6;
      ctx.fillRect(Math.round(ent.x - tw / 2 - 2), Math.round(ent.y - 56), tw + 4, 9);
      if (window.Art && Art.text) Art.text(ctx, name, Math.round(ent.x), Math.round(ent.y - 54), { color: 'teal', align: 'center', shadow: 'dark' });
    }
  }

  function drawSlash(ctx, ent) {
    if (!ent || ent.atk <= 0) return;
    var a = ent.atk / 0.2;
    ctx.strokeStyle = 'rgba(253,246,227,' + (0.75 * a).toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    var cx = ent.x + ent.face * 12, cy = ent.y - 14;
    ctx.arc(cx, cy, 12, -0.9 * ent.face + (ent.face > 0 ? 0 : Math.PI), 0.9 * ent.face + (ent.face > 0 ? 0 : Math.PI));
    ctx.stroke();
  }

  function drawSkeleton(ctx, e) {
    var x = Math.round(e.x), y = Math.round(e.y);
    if (e.dead) {
      ctx.globalAlpha = Math.max(0, 1 - e.deadT / 0.9);
      ctx.fillStyle = e.gold ? '#f9c74f' : '#e9ecef';
      ctx.fillRect(x - 7, y - 4, 14, 3);
      ctx.fillRect(x - 2, y - 8, 4, 4);
      ctx.globalAlpha = 1;
      return;
    }
    var bone = e.gold ? '#f9c74f' : '#e9ecef';
    var shade = e.gold ? '#e09f3e' : '#adb5bd';
    if (e.hitT > 0) bone = '#ffffff';
    ctx.fillStyle = 'rgba(10,20,27,.22)';
    ctx.fillRect(x - 7, y - 2, 14, 3);
    /* legs */
    ctx.fillStyle = shade;
    ctx.fillRect(x - 5, y - 9, 3, 9);
    ctx.fillRect(x + 2, y - 9, 3, 9);
    /* ribs + spine */
    ctx.fillStyle = bone;
    ctx.fillRect(x - 1, y - 19, 2, 11);
    ctx.fillRect(x - 6, y - 18, 12, 2);
    ctx.fillRect(x - 5, y - 15, 10, 2);
    ctx.fillRect(x - 4, y - 12, 8, 2);
    /* skull */
    ctx.fillRect(x - 4, y - 25, 8, 6);
    ctx.fillStyle = '#0a141b';
    ctx.fillRect(x - 3, y - 23, 2, 2);
    ctx.fillRect(x + 2, y - 23, 2, 2);
    ctx.fillRect(x - 1, y - 20, 2, 1);
    /* cutlass */
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(x + (e.face > 0 ? 6 : -8), y - 16, 2, 10);
    if (e.gold) {
      ctx.fillStyle = 'rgba(249,199,79,.30)';
      ctx.fillRect(x - 6, y - 26, 12, 2);
    }
    if (e.soak > 0) {
      ctx.fillStyle = 'rgba(72,202,228,.6)';
      ctx.fillRect(x - 5, y - 12, 3, 2); ctx.fillRect(x + 2, y - 9, 3, 2);
    }
    if (e.stun > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x - 6, y - 30, 2, 2); ctx.fillRect(x + 4, y - 31, 2, 2);
    }
  }

  function drawSnake(ctx, s) {
    var x = Math.round(s.x), y = Math.round(s.y);
    var body = s.stun > 0 ? '#a7c957' : '#386641';
    ctx.fillStyle = 'rgba(10,20,27,.22)';
    ctx.fillRect(x - 9, y - 2, 18, 3);
    ctx.fillStyle = body;
    ctx.fillRect(x - 10, y - 8, 16, 5);
    ctx.fillRect(x - 4, y - 12, 12, 5);
    ctx.fillStyle = '#6a994e';
    ctx.fillRect(x + 4, y - 14, 6, 6);
    ctx.fillStyle = '#0a141b';
    ctx.fillRect(x + 8, y - 12, 1, 2);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(x + 10, y - 10, 2, 1);
    if (s.stun > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 2, y - 20, 2, 2); ctx.fillRect(x + 8, y - 21, 2, 2);
    }
  }

  function drawChestProp(ctx, c, yOff) {
    var key = c.tier >= 3 ? 'chest3' : c.tier === 2 ? 'chest2' : 'chest1';
    var art = window.Art && Art.PROP ? Art.PROP[key] : null;
    if (art) {
      ctx.drawImage(art.c, Math.round(c.x - art.ax), Math.round(c.y - art.ay - (yOff || 0)));
    } else {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(c.x - 10, c.y - 14, 20, 10);
    }
  }

  function drawCrate(ctx, c, carried) {
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(Math.round(c.x - 9), Math.round(c.y - (carried ? 30 : 14)), 18, 14);
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(Math.round(c.x - 9), Math.round(c.y - (carried ? 30 : 14)), 18, 2);
    ctx.fillRect(Math.round(c.x - 1), Math.round(c.y - (carried ? 30 : 14)), 2, 14);
  }

  function drawHearts(ctx, x, y, hp, maxHp) {
    for (var i = 0; i < maxHp; i++) {
      var on = i < hp;
      ctx.fillStyle = '#0a141b';
      ctx.fillRect(x + i * 11, y, 9, 9);
      ctx.fillStyle = on ? '#e63946' : '#3a4a52';
      ctx.fillRect(x + i * 11 + 1, y + 1, 3, 3);
      ctx.fillRect(x + i * 11 + 5, y + 1, 3, 3);
      ctx.fillRect(x + i * 11 + 1, y + 4, 7, 3);
      ctx.fillRect(x + i * 11 + 2, y + 7, 5, 1);
    }
  }

  function objective() {
    if (stages.faction === 'hoarders') return 'BANK 2 CHESTS AT THE ROWBOAT (' + stages.banked + '/2)';
    if (stages.faction === 'merchant') return 'DELIVER 2 CRATES (' + stages.delivered + '/2)';
    return stages.wave >= 3 ? 'CLEAR THE GOLD CAPTAIN' : 'WAVES ' + Math.max(1, stages.wave) + '/3';
  }

  function draw(ctx) {
    hotspots = [];
    ctx.imageSmoothingEnabled = false;
    if (!stages.open && stages.phase !== 'win') return hotspots;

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
        ctx.strokeStyle = 'rgba(144,224,239,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(M.x + M.face * 12, M.y - 14, 10, -0.7, 0.7); ctx.stroke();
      }
      if (M.playT > 0) {
        ctx.fillStyle = '#c9a227';
        ctx.fillRect(Math.round(M.x - 8), Math.round(M.y - 18), 16, 6);
        ctx.fillStyle = '#fdf6e3';
        ctx.fillRect(Math.round(M.x - 5), Math.round(M.y - 17), 2, 4);
        ctx.fillStyle = '#90e0ef';
        var nt = Math.sin(stages.time * 8) * 3;
        ctx.fillRect(Math.round(M.x + 12), Math.round(M.y - 26 + nt), 2, 2);
        ctx.fillRect(Math.round(M.x + 18), Math.round(M.y - 32 - nt), 2, 2);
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
    if (P.shield > 0) { ctx.fillStyle = 'rgba(158,252,255,.55)'; ctx.fillRect(Math.round(P.x - 9), Math.round(P.y - 40), 18, 1); ctx.fillRect(Math.round(P.x - 10), Math.round(P.y - 39), 1, 36); ctx.fillRect(Math.round(P.x + 9), Math.round(P.y - 39), 1, 36); }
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
      ctx.fillStyle = 'rgba(4,10,15,.7)';
      ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 100, 110, 280, 92, 'wood');
      Art.text(ctx, 'STAGE CLEAR', 240, 124, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      var r = stages.result || { chests: [], bonusChests: 0 };
      Art.text(ctx, r.chests.length + ' CARGO + ' + (r.bonusChests ? r.bonusChests + ' MATE BONUS' : 'NO MATE BONUS'),
        240, 156, { color: 'white', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'TURN IN AT THE OUTPOST', 240, 172, { color: 'teal', align: 'center', shadow: 'dark' });
    }
    return hotspots;
  }

  function drawPad(ctx) {
    function pad(x, y, w, h, label, act) {
      ctx.fillStyle = 'rgba(10,22,30,.55)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(202,240,248,.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      Art.text(ctx, label, x + w / 2, y + h / 2 - 3, { color: 'white', align: 'center', shadow: 'dark' });
      hotspots.push({ x: x, y: y, w: w, h: h, act: act });
    }
    pad(8, 272, 42, 40, '<', 'left');
    pad(56, 272, 42, 40, '>', 'right');
    pad(368, 274, 52, 36, 'JUMP', 'jump');
    pad(424, 274, 50, 36, 'SLASH', 'slash');
    /* exit */
    ctx.fillStyle = 'rgba(12,26,34,.9)';
    ctx.fillRect(438, 6, 36, 16);
    ctx.strokeStyle = '#90e0ef';
    ctx.strokeRect(438.5, 6.5, 35, 15);
    Art.text(ctx, 'EXIT', 456, 10, { color: 'teal', align: 'center', shadow: 'dark' });
    hotspots.push({ x: 436, y: 4, w: 40, h: 20, act: 'exit' });
  }

  window.Stages = {
    open: open, close: close, update: update, draw: draw,
    pressA: pressA, pressB: pressB, move: move, release: release, releaseAll: releaseAll,
    handleTap: handleTap, abandon: abandon, boost: boost,
    isOpen: function () { return stages.open; },
    phase: function () { return stages.phase; },
    stage: stages, player: function () { return P; }, mate: function () { return M; }
  };
  Object.defineProperty(window.Stages, 'done', { get: function () { return stages.done; } });
})();
