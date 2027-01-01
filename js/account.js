/* Account — the ACCOUNT & CREW modal, local-save binding (kl_profiles) and invite links.
   The pirate starts local and anonymous. Signing in binds that pirate to a Supabase Auth
   account; the local keg_lords.save.v2 + wallet are migrated into kl_profiles and kept in sync. */
(function () {
  'use strict';

  var root = null, bodyEl = null, msgText = '', msgKind = '';
  var F = { email: '', password: '', worldName: '', code: '', pirate: '', newpw: '', recovery: false };   /* form values survive re-renders */
  var view = { choice: null, busy: false, status: '' };
  var pushTimer = null, pushing = false, lastPull = 0, lastPush = 0;
  var inflight = null, signingOut = false, leaveAnyway = false;

  function K() { return Cloud.KEYS; }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(m, c) { try { Game.toast(m, c || 'gold'); } catch (e) { } }
  function say(m, kind) { msgText = m || ''; msgKind = kind || ''; if (isOpen()) render(); }

  var ERR = {
    WORLD_NOT_FOUND: 'NO WORLD HAS THAT INVITE CODE.',
    WORLD_FULL: 'THAT WORLD ALREADY HAS 4 PIRATES ABOARD.',
    TOO_MANY_WORLDS: 'YOU ARE IN 8 WORLDS ALREADY. LEAVE ONE FIRST.',
    NOT_SIGNED_IN: 'SIGN IN FIRST.',
    OFFLINE: 'OFFLINE MODE: ADD YOUR SUPABASE KEYS IN js/supabase-config.js.'
  };
  function nice(e) {
    var m = (e && e.message) || 'SOMETHING WENT WRONG';
    for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k];
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'NO CONNECTION. TRY AGAIN WHEN BACK ONLINE.';
    return String(m).toUpperCase();
  }
  function transient(e) { return !e || !e.status || e.status >= 500; }

  /* ------------------------------------------------------------ profile sync */
  function readSync() { try { return JSON.parse(localStorage.getItem(K().cloud)) || {}; } catch (e) { return {}; } }
  function writeSync(o) { try { localStorage.setItem(K().cloud, JSON.stringify(o)); } catch (e) { } }
  function hashOf(o) {
    var s = JSON.stringify(o), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return String(h) + ':' + s.length;
  }
  function collect() {
    var save = null;
    try { save = JSON.parse(localStorage.getItem(K().save)); } catch (e) { }
    var w = Crew.exportWallet();
    var g = Game.g;
    w.shipUpgrades = g.upgrades;
    w.factionXp = { rep: g.rep | 0, heroism: Crew.S.heroism | 0 };
    if (window.Extras) w.extras = Extras.exportSave();
    if (window.Arc && Arc.exportSave) w.arc = Arc.exportSave();
    return { name: Crew.S.me.name, wallet: w, save: save };
  }
  function hasLocalProgress() {
    var p = collect();
    var owned = p.wallet.cos && p.wallet.cos.owned ? Object.keys(p.wallet.cos.owned).length : 0;
    var arcFlags = p.wallet.arc && p.wallet.arc.flags ? Object.keys(p.wallet.arc.flags).length : 0;
    return !!p.save || p.wallet.personalGold > 0 || owned > 8 || arcFlags > 0;
  }
  function arcExtra(a, b) {
    if (!a) return false;
    var af = a.flags || {}, bf = (b && (b.flags || b)) || {};
    for (var k in af) if (af[k] && !bf[k]) return true;
    return false;
  }
  /* Merge cloud kl_arc_v1 milestones into local storage before any save choice. */
  function mergeCloudArc(cloud) {
    if (!cloud || !window.Arc || !Arc.importSave) return null;
    var w = cloud.wallet || {}, arc = w.arc || cloud.arc;
    if (!arc) return null;
    return Arc.importSave(arc);
  }

  function resetEpochLocal() {
    try { var n = parseInt(localStorage.getItem('kl_reset_epoch_v1') || '0', 10); return isFinite(n) && n > 0 ? n : 0; } catch (e) { return 0; }
  }
  function incomingResetEpoch(w, arcIn) {
    return Math.max(Number(w && w.resetEpoch) || 0, Number(w && w.extras && w.extras.resetEpoch) || 0, Number(arcIn && arcIn.resetEpoch) || 0);
  }
  function adoptIncomingResetEpoch(w, arcIn) {
    var cur = resetEpochLocal();
    var inc = incomingResetEpoch(w, arcIn);
    if (inc > cur) { try { localStorage.setItem('kl_reset_epoch_v1', String(inc)); } catch (e) { } }
  }

  function applyCloud(cloud) {
    var w = cloud.wallet || {};
    if (!w.name && cloud.display_name) w.name = cloud.display_name;
    var arcIn = w.arc || cloud.arc;
    /* a cloud copy older than the local reset tombstone must not restore the wiped save or stats */
    var stale = incomingResetEpoch(w, arcIn) < resetEpochLocal();
    if (cloud.save && !stale) { try { localStorage.setItem(K().save, JSON.stringify(cloud.save)); } catch (e) { } }
    adoptIncomingResetEpoch(w, arcIn);
    Crew.importWallet(w);
    if (window.Extras && w.extras) Extras.importSave(w.extras);
    var arcPush = false;
    if (window.Arc && Arc.importSave && arcIn) {
      var mergedArc = Arc.importSave(arcIn);
      arcPush = arcExtra(mergedArc, arcIn);
    }
    Game.reloadFromStorage(stale ? null : w);
    writeSync({ uid: Cloud.userId(), rev: cloud.rev, hash: hashOf(collect()), at: Date.now() });
    view.choice = null;
    view.status = stale ? 'OLDER CLOUD SAVE SKIPPED - LOCAL PIRATE KEPT' : 'CLOUD SAVE LOADED';
    toast(stale ? 'OLDER CLOUD SAVE SKIPPED - LOCAL PIRATE KEPT' : 'CLOUD SAVE LOADED', stale ? 'teal' : 'gold');
    if (arcPush || stale) touch();            /* push merged local milestones back to the cloud */
  }

  function push(force) {
    if (!Cloud.signedIn()) return Promise.resolve();
    if (pushing) return inflight;
    pushing = true;
    var uid = Cloud.userId(), st = readSync(), base = st.uid === uid ? (st.rev | 0) : 0;
    var p = collect();
    inflight = Cloud.rpc('kl_save_profile', { p_name: p.name, p_wallet: p.wallet, p_save: p.save, p_base_rev: base, p_force: !!force })
      .then(function (r) {
        if (r && r.ok) {
          writeSync({ uid: uid, rev: r.rev, hash: hashOf(p), at: Date.now() });
          view.choice = null; view.status = 'SAVED TO THE CLOUD'; lastPush = Date.now();
        } else if (r && r.conflict) {
          var local = hashOf(p), cloudRev = r.profile;
          if (st.uid === uid && st.hash === local) { applyCloud(cloudRev); }      /* nothing changed here: just pull */
          else { mergeCloudArc(cloudRev); view.choice = { cloud: cloudRev }; open('CLOUD SAVE CHANGED ON ANOTHER DEVICE. CHOOSE ONE.'); }
        }
      })
      .catch(function (e) { view.status = 'SYNC PAUSED: ' + nice(e); })
      .then(function () { pushing = false; if (isOpen()) render(); });
    return inflight;
  }

  /* Pull on login / startup / return to the app; bind the local pirate if the account is new. */
  function reconcile() {
    if (!Cloud.signedIn()) return Promise.resolve();
    var uid = Cloud.userId();
    lastPull = Date.now();
    return Cloud.select('kl_profiles?user_id=eq.' + encodeURIComponent(uid) + '&select=display_name,wallet,save,rev,updated_at')
      .then(function (rows) {
        var cloud = rows && rows[0], st = readSync(), lh = hashOf(collect());
        if (!cloud) {
          return push(false).then(function () { toast('PIRATE BOUND TO YOUR ACCOUNT', 'gold'); });
        }
        if (st.uid === uid && st.rev === cloud.rev) {
          mergeCloudArc(cloud);
          if (lh !== st.hash || hashOf(collect()) !== st.hash) return push(false);
          view.status = 'IN SYNC'; return null;
        }
        var localDirty = st.uid === uid ? lh !== st.hash : hasLocalProgress();
        if (!localDirty) return applyCloud(cloud);
        mergeCloudArc(cloud);
        view.choice = { cloud: cloud };
        open(st.uid === uid ? 'CLOUD SAVE CHANGED ON ANOTHER DEVICE. CHOOSE ONE.'
          : 'THIS ACCOUNT ALREADY HAS A CLOUD SAVE. CHOOSE WHICH PIRATE TO KEEP.');
        return null;
      })
      .catch(function (e) { view.status = 'SYNC PAUSED: ' + nice(e); });
  }

  /* debounced: called from Game.save() */
  function touch() {
    if (!Cloud.signedIn() || pushTimer || view.choice) return;
    pushTimer = setTimeout(function () { pushTimer = null; push(false); }, 12000);
  }
  /* resolves once the latest local save has been sent (or the send has failed) */
  function flush() {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    if (!Cloud.signedIn() || view.choice) return Promise.resolve();
    return Promise.resolve(pushing ? inflight : null).then(function () { return view.choice ? null : push(false); });
  }
  /* sign-out waits for the save and the crew outbox, but never hangs on a dead connection */
  function signOut() {
    if (signingOut) return;
    signingOut = true;
    say('SENDING YOUR LAST CHANGES...', 'ok');
    var work = flush().then(function () { return Crew.flushOutbox(); });
    var cap = new Promise(function (res) { setTimeout(res, 8000); });
    Promise.race([work, cap]).catch(function () { }).then(function () {
      var left = Crew.pending();
      if (left && !leaveAnyway) {
        leaveAnyway = true; signingOut = false;
        say(left + ' CREW ACTION(S) NOT SENT. TAP SIGN OUT AGAIN TO LEAVE AND DROP THEM.', 'err');
        return null;
      }
      return Cloud.signOut().then(function () { signingOut = false; leaveAnyway = false; view.choice = null; writeSync({}); say('SIGNED OUT. YOU ARE A LOCAL PIRATE AGAIN.', 'ok'); });
    });
  }

  /* ------------------------------------------------------------ invite links */
  function processInvite() {
    var code = Cloud.pendingInvite();
    if (!code) return Promise.resolve();
    if (!Cloud.configured()) {
      Cloud.clearInvite();
      toast('INVITES NEED THE CREW SERVER (NOT CONFIGURED)', 'red');
      return Promise.resolve();
    }
    if (!Cloud.signedIn()) {
      open('WORLD ' + code + ' IS WAITING. SIGN IN OR CREATE AN ACCOUNT TO JOIN THE CREW.');
      return Promise.resolve();
    }
    if (view.choice) return Promise.resolve();     /* settle the save choice first */
    return Crew.joinWorld(code).then(function (w) {
      Cloud.clearInvite();
      toast('JOINED ' + String(w.name).toUpperCase(), 'gold');
      open('YOU JOINED ' + w.name + '. WELCOME ABOARD!', 'ok');
    }).catch(function (e) {
      if (!transient(e)) Cloud.clearInvite();
      open(nice(e), 'err');
    });
  }

  /* ------------------------------------------------------------ actions */
  function needEmail() {
    if (!/^\S+@\S+\.\S+$/.test(F.email)) { say('ENTER A VALID E-MAIL.', 'err'); return false; }
    return true;
  }
  function afterSignIn() {
    return Crew.signedInChanged().then(reconcile).then(processInvite).then(function () { if (isOpen()) render(); });
  }
  var ACT = {
    signin: function () {
      if (!needEmail()) return;
      if (F.password.length < 6) return say('PASSWORD NEEDS 6+ CHARACTERS.', 'err');
      busy(true);
      Cloud.signIn(F.email, F.password).then(function () { F.password = ''; return afterSignIn(); })
        .then(function () { say('SIGNED IN. YOUR PIRATE IS BOUND.', 'ok'); })
        .catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    signup: function () {
      if (!needEmail()) return;
      if (F.password.length < 6) return say('PASSWORD NEEDS 6+ CHARACTERS.', 'err');
      busy(true);
      Cloud.signUp(F.email, F.password).then(function (r) {
        F.password = '';
        if (r.signedIn) return afterSignIn().then(function () { say('ACCOUNT CREATED. YOUR LOCAL SAVE MOVED INTO THE CLOUD.', 'ok'); });
        if (r.exists) return say('THAT E-MAIL ALREADY HAS AN ACCOUNT. TAP SIGN IN WITH YOUR PASSWORD, OR TAP FORGOT PASSWORD.', 'err');
        say('CHECK YOUR E-MAIL TO CONFIRM, THEN TAP THE LINK OR SIGN IN.', 'ok');
      }).catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    forgot: function () {
      if (!needEmail()) return;
      busy(true);
      Cloud.recover(F.email).then(function () { say('RESET E-MAIL SENT. THE LINK OPENS SAFARI: SET A NEW PASSWORD THERE, THEN SIGN IN HERE.', 'ok'); })
        .catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    setpw: function () {
      if (F.newpw.length < 6) return say('PASSWORD NEEDS 6+ CHARACTERS.', 'err');
      busy(true);
      Cloud.setPassword(F.newpw).then(function () {
        F.newpw = ''; F.recovery = false;
        say('PASSWORD CHANGED. NOW OPEN KEG LORDS FROM YOUR HOME SCREEN AND SIGN IN WITH IT.', 'ok');
      }).catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    magic: function () {
      if (!needEmail()) return;
      busy(true);
      Cloud.magicLink(F.email).then(function () { say('MAGIC LINK SENT. OPEN IT ON THIS DEVICE.', 'ok'); })
        .catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    signout: signOut,
    sync: function () { busy(true); flush(); reconcile().then(function () { return push(false); }).then(function () { busy(false); }); },
    name: function () {
      if (Crew.rename(F.pirate)) { touch(); say('PIRATE NAME SET.', 'ok'); } else say('PICK A NAME (LETTERS AND NUMBERS).', 'err');
    },
    usecloud: function () { if (view.choice) { applyCloud(view.choice.cloud); render(); } },
    keeplocal: function () { if (view.choice && view.choice.cloud) mergeCloudArc(view.choice.cloud); view.choice = null; push(true).then(function () { say('THIS DEVICE\'S PIRATE NOW OWNS THE CLOUD SAVE.', 'ok'); return processInvite(); }); },
    create: function () {
      busy(true);
      Crew.createWorld(F.worldName.trim() || 'Keg Lords').then(function (w) {
        F.worldName = '';
        say('WORLD CREATED. SHARE CODE ' + w.invite_code + '.', 'ok'); toast('WORLD CREATED: ' + w.invite_code, 'gold');
      }).catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    join: function () {
      busy(true);
      Crew.joinWorld(F.code).then(function (w) { F.code = ''; say('JOINED ' + w.name + '.', 'ok'); toast('JOINED ' + String(w.name).toUpperCase(), 'gold'); })
        .catch(function (e) { say(nice(e), 'err'); }).then(function () { busy(false); });
    },
    switch: function (id) { Crew.switchWorld(id).then(render); },
    leave: function (id) {
      Crew.leaveWorld(id).then(function () { say('YOU LEFT THE WORLD.', 'ok'); }).catch(function (e) { say(nice(e), 'err'); });
    },
    resetcrew: function () {
      if (!window.Crew || !Crew.isFounder || !Crew.isFounder()) { say('ONLY THE CREW CREATOR CAN DO THIS.', 'err'); return; }
      close();
      try { if (window.Game && Game.g) Game.g.state = 'tavern'; } catch (e) { }
      if (window.Screens && Screens.resetAct) Screens.resetAct(1);
    },
    copy: function () {
      var w = Crew.world(); if (!w) return;
      var link = Cloud.inviteLink(w.code);
      copyText(link).then(function () { say('INVITE LINK COPIED: ' + link, 'ok'); toast('INVITE LINK COPIED', 'gold'); })
        .catch(function () { say('COPY FAILED. LINK: ' + link, 'err'); });
    },
    share: function () {
      var w = Crew.world(); if (!w || !navigator.share) return;
      navigator.share({ title: 'Keg Lords', text: 'Join my Keg Lords crew! Code ' + w.code, url: Cloud.inviteLink(w.code) })
        .catch(function () { });
    }
  };
  function busy(b) { view.busy = b; if (isOpen()) render(); }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).catch(function () { return legacyCopy(t); });
    }
    return legacyCopy(t);
  }
  function legacyCopy(t) {
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta);
      ok ? res() : rej(new Error('copy'));
    });
  }

  /* ------------------------------------------------------------ rendering */
  function btn(act, label, cls, arg) {
    return '<button class="acb ' + (cls || '') + '" data-act="' + act + '"' + (arg !== undefined ? ' data-arg="' + esc(arg) + '"' : '')
      + (view.busy ? ' disabled' : '') + '>' + label + '</button>';
  }
  function render() {
    if (!root) return;
    var h = '';
    if (msgText) h += '<div class="acm ' + msgKind + '">' + esc(msgText) + '</div>';
    var inv = Cloud.pendingInvite();
    if (inv && !msgText) h += '<div class="acm">INVITE ' + esc(inv) + ' IS WAITING.</div>';

    /* ---- account ---- */
    h += '<h3>ACCOUNT</h3>';
    if (!Cloud.configured()) {
      h += '<p>OFFLINE MODE. YOU ARE A LOCAL PIRATE: YOUR SAVE STAYS ON THIS DEVICE AND YOUR CREW IS SIMULATED.</p>'
        + '<p class="dim">TO ENABLE ACCOUNTS AND SHARED WORLDS, ADD YOUR SUPABASE URL AND ANON KEY TO js/supabase-config.js.</p>';
    } else if (!Cloud.signedIn()) {
      h += '<p>YOU ARE A LOCAL PIRATE. BIND YOUR PIRATE TO AN ACCOUNT TO KEEP YOUR SAVE ON EVERY DEVICE AND JOIN SHARED WORLDS. YOUR CURRENT SAVE AND WALLET MOVE WITH YOU.</p>'
        + '<input id="fEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="E-MAIL" value="' + esc(F.email) + '">'
        + '<input id="fPass" type="password" autocomplete="current-password" placeholder="PASSWORD (6+)" value="' + esc(F.password) + '">'
        + '<div class="row">' + btn('signin', 'SIGN IN') + btn('signup', 'CREATE ACCOUNT') + '</div>'
        + '<div class="row">' + btn('forgot', 'FORGOT PASSWORD', 'wide') + '</div>';
    } else {
      if (F.recovery) h += '<h3>NEW PASSWORD</h3><input id="fNewPw" type="password" autocomplete="new-password" placeholder="NEW PASSWORD (6+)" value="' + esc(F.newpw) + '">'
        + '<div class="row">' + btn('setpw', 'SET PASSWORD', 'wide') + '</div>';
      h += '<p>SIGNED IN AS <b>' + esc(Cloud.email()) + '</b>' + (view.status ? '<br><span class="dim">' + esc(view.status) + '</span>' : '') + '</p>';
      if (view.choice) {
        var c = view.choice.cloud || {}, cw = c.wallet || {};
        h += '<div class="acm warn">CLOUD PIRATE: ' + esc(c.display_name || cw.name || 'CAPTAIN') + ', ' + (cw.personalGold | 0) + ' GOLD, SAVED ' + esc(String(c.updated_at || '').slice(0, 10))
          + '<br>THIS DEVICE: ' + esc(Crew.S.me.name) + ', ' + Crew.S.personal + ' GOLD</div>'
          + '<div class="row">' + btn('usecloud', 'USE CLOUD PIRATE') + btn('keeplocal', 'KEEP THIS DEVICE') + '</div>';
      }
      h += '<div class="row"><input id="fPirate" maxlength="14" placeholder="PIRATE NAME" value="' + esc(F.pirate || Crew.S.me.name) + '">' + btn('name', 'SET') + '</div>'
        + '<div class="row">' + btn('sync', 'SYNC NOW') + btn('signout', 'SIGN OUT', 'dim') + '</div>';

      /* ---- worlds ---- */
      var cur = Crew.world(), list = Crew.worlds();
      h += '<h3>WORLDS</h3>';
      if (!list.length) h += '<p class="dim">YOU ARE NOT IN A SHARED WORLD YET. CREATE ONE OR ENTER AN INVITE CODE.</p>';
      list.forEach(function (w) {
        var on = cur && cur.id === w.id;
        h += '<div class="wr' + (on ? ' on' : '') + '"><div><b>' + esc(String(w.name).toUpperCase()) + '</b><br><span class="dim">' + esc(w.invite_code) + ' / ' + w.members + ' OF 4 PIRATES</span></div><div class="row">'
          + (on ? '<span class="tag">SAILING</span>' : btn('switch', 'SAIL HERE', '', w.id)) + btn('leave', 'LEAVE', 'dim', w.id) + '</div></div>';
      });
      if (cur) {
        h += '<div class="inv">INVITE CODE<b>' + esc(cur.code) + '</b></div>'
          + '<div class="row">' + btn('copy', 'COPY INVITE LINK') + (navigator.share ? btn('share', 'SHARE') : '') + '</div>';
      }
      h += '<input id="fWorld" maxlength="32" placeholder="NEW WORLD NAME (KEG LORDS)" value="' + esc(F.worldName) + '">'
        + '<div class="row">' + btn('create', 'CREATE SHARED WORLD', 'wide') + '</div>'
        + '<div class="row"><input id="fCode" maxlength="6" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="6-CHAR CODE" value="' + esc(F.code) + '">' + btn('join', 'JOIN') + '</div>';

      /* ---- tavern logbook ---- */
      var log = Crew.log().slice(0, 6);
      h += '<h3>TAVERN LOGBOOK</h3>';
      log.forEach(function (l) { h += '<div class="lg">' + esc(l.text) + '</div>'; });
      if (cur && !Crew.netOk()) h += '<p class="dim">CREW LINK DOWN. ' + Crew.pending() + ' UPDATES WAIT TO SYNC.</p>';
    }
    if (!Cloud.signedIn()) {
      h += '<div class="row"><input id="fPirate" maxlength="14" placeholder="PIRATE NAME" value="' + esc(F.pirate || Crew.S.me.name) + '">' + btn('name', 'SET') + '</div>';
    }
    /* founder-only crew reset: the same triple-locked confirm the tavern RESET CREW plate opens */
    if (window.Crew && Crew.isFounder && Crew.isFounder()) {
      h += '<h3>CREW FOUNDER</h3><p class="dim">ONLY THE CREW CREATOR CAN WIPE THE SHARED HOARD, K-11 RESTORATION, ARC AND COMMENDATIONS. A SECOND CONFIRMATION IS ALWAYS REQUIRED.</p>'
        + '<div class="row">' + btn('resetcrew', 'RESET CREW PROGRESS', 'wide') + '</div>';
    }
    bodyEl.innerHTML = h;
  }

  function open(message, kind) {
    if (!root) return;
    if (message !== undefined) { msgText = message; msgKind = kind || ''; }
    try { if (window.Game && Game.clearInput) Game.clearInput(); } catch (e) { }
    root.classList.add('on'); root.setAttribute('aria-hidden', 'false');
    render();
    var box = root.querySelector('.acbox');
    if (box) { try { box.focus({ preventScroll: true }); } catch (e) { try { box.focus(); } catch (e2) { } } }
    if (Cloud.signedIn()) Crew.refreshWorlds().then(function () { if (isOpen()) render(); }).catch(function () { });
  }
  function close() {
    if (!root) return;
    root.classList.remove('on'); root.setAttribute('aria-hidden', 'true'); msgText = '';
    try { document.activeElement && document.activeElement.blur(); } catch (e) { }
  }
  function trapTab(ev) {
    if (!root) return;
    var list = Array.prototype.slice.call(root.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')).filter(function (el) { return el.offsetParent !== null; });
    if (!list.length) { ev.preventDefault(); var b0 = root.querySelector('.acbox'); if (b0) b0.focus(); return; }
    var i = list.indexOf(document.activeElement);
    if (ev.shiftKey) {
      if (i <= 0) { ev.preventDefault(); list[list.length - 1].focus(); }
    } else if (i < 0 || i === list.length - 1) {
      ev.preventDefault(); list[0].focus();
    }
  }
  function isOpen() { return !!root && root.classList.contains('on'); }

  function init() {
    root = document.createElement('div');
    root.id = 'acct'; root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<div class="acbox" role="dialog" aria-modal="true" tabindex="-1" aria-label="Account and crew"><div class="achd"><b>ACCOUNT &amp; CREW</b>'
      + '<button class="acb" data-act="close" aria-label="Close">CLOSE</button></div><div class="acbd" id="acBody"></div></div>';
    document.body.appendChild(root);
    bodyEl = root.querySelector('#acBody');

    root.addEventListener('click', function (ev) {
      if (ev.target === root) { close(); return; }
      var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!t || t.disabled) return;
      var a = t.getAttribute('data-act');
      if (a === 'close') { close(); return; }
      if (ACT[a]) ACT[a](t.getAttribute('data-arg'));
    });
    root.addEventListener('input', function (ev) {
      var id = ev.target.id;
      if (id === 'fEmail') F.email = ev.target.value.trim();
      else if (id === 'fPass') F.password = ev.target.value;
      else if (id === 'fNewPw') F.newpw = ev.target.value;
      else if (id === 'fWorld') F.worldName = ev.target.value;
      else if (id === 'fCode') { F.code = ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); ev.target.value = F.code; }
      else if (id === 'fPirate') F.pirate = ev.target.value;
    });
    /* keep keystrokes and touches inside the form away from the game */
    ['keydown', 'keyup'].forEach(function (n) { root.addEventListener(n, function (ev) { ev.stopPropagation(); }); });
    root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      else if (ev.key === 'Tab') trapTab(ev);
      else if (ev.key === 'Enter' && (ev.target.id === 'fEmail' || ev.target.id === 'fPass')) ACT.signin();
      else if (ev.key === 'Enter' && ev.target.id === 'fCode') ACT.join();
    });
    /* keyboard guard when focus has slipped outside the dialog */
    document.addEventListener('keydown', function (ev) {
      if (!isOpen()) return;
      if (ev.target && root && root.contains(ev.target)) return;
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); }
      else if (ev.key === 'Tab') { trapTab(ev); ev.stopPropagation(); }
    }, true);
    /* live refresh, but only when something visible changed (never mid-tap, never while typing) */
    var lastSig = '';
    Crew.onTick(function () {
      if (!isOpen() || (document.activeElement && /INPUT/.test(document.activeElement.tagName))) return;
      var w = Crew.world(), sig = [w ? w.id + w.members + w.name : '', Crew.worlds().length, Crew.netOk(), Crew.pending(),
        (Crew.log()[0] || {}).t, Cloud.signedIn()].join('|');
      if (sig !== lastSig) { lastSig = sig; render(); }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) flush();
      else if (Cloud.signedIn() && Date.now() - lastPull > 30000 && Game.state !== 'battle' && Game.state !== 'stage') reconcile();
    });

    /* magic-link / confirmation return, then bind, then any pending invite */
    Cloud.consumeHash().then(function (r) {
      if (r && r.error) open(String(r.error).toUpperCase(), 'err');
      if (r && r.recovery) { F.recovery = true; open('CHOOSE A NEW PASSWORD BELOW. THEN OPEN THE APP FROM YOUR HOME SCREEN AND SIGN IN.', 'ok'); }
      if (Cloud.signedIn()) return Crew.signedInChanged().then(reconcile);
    }).then(processInvite).catch(function () { });
  }

  window.Account = { init: init, open: open, close: close, isOpen: isOpen, touch: touch, flush: flush, reconcile: reconcile, processInvite: processInvite };
})();
