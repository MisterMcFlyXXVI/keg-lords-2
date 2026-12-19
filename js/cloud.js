/* Cloud — Supabase Auth + PostgREST transport for Keg Lords (no library, plain fetch).
   Also runs the one-time silent migration of the retired seaoftheives.* localStorage keys.
   With js/supabase-config.js unconfigured, Cloud.configured() is false and every call
   rejects immediately, so the game runs fully offline. */
(function () {
  'use strict';

  var AUTH_KEY = 'keg_lords.auth.v1';
  var INVITE_KEY = 'keg_lords.invite.v1';
  var LEGACY_KEYS = [
    ['seaoftheives.crew.v1', 'keg_lords.crew.v1'],
    ['seaoftheives.save.v2', 'keg_lords.save.v2']
  ];

  /* ------- one-time silent localStorage migration (old key -> keg_lords.*) ------- */
  function migrateLegacyKeys() {
    try {
      LEGACY_KEYS.forEach(function (p) {
        var old = localStorage.getItem(p[0]);
        if (old === null) return;
        /* never overwrite a Keg Lords save; the old key is only retired once it has been copied */
        if (localStorage.getItem(p[1]) === null) {
          localStorage.setItem(p[1], old);
          localStorage.removeItem(p[0]);
        }
      });
    } catch (e) { }
  }
  migrateLegacyKeys();

  var CFG = window.KEG_LORDS_SUPABASE || {};
  var BASE = String(CFG.url || '').replace(/\/+$/, '');
  var CONFIGURED = !!(CFG.url && CFG.key && !/YOUR-|example/i.test(CFG.url));

  var sess = null;           /* {access_token, refresh_token, expires_at, user:{id,email}} */
  var listeners = [];
  var refreshing = null;

  function now() { return Date.now(); }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { } }); }
  function uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  /* ------- session storage ------- */
  function loadSession() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      sess = raw ? JSON.parse(raw) : null;
      if (sess && (!sess.access_token || !sess.user || !sess.user.id)) sess = null;
    } catch (e) { sess = null; }
  }
  function storeSession(s) {
    sess = s;
    try {
      if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s));
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) { }
  }
  function sessionFromToken(t, user) {
    return {
      access_token: t.access_token, refresh_token: t.refresh_token,
      expires_at: t.expires_at || Math.floor(now() / 1000) + (t.expires_in || 3600),
      user: { id: (user || t.user || {}).id, email: (user || t.user || {}).email }
    };
  }

  /* ------- raw fetch ------- */
  function errorOf(status, body) {
    var msg = body && (body.message || body.msg || body.error_description || body.hint || body.error) || ('HTTP ' + status);
    var e = new Error(String(msg));
    e.status = status; e.body = body;
    return e;
  }
  function raw(method, path, body, extra, token) {
    var h = { 'apikey': CFG.key, 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (token || CFG.key) };
    if (extra) for (var k in extra) h[k] = extra[k];
    var opt = { method: method, headers: h };
    if (body !== undefined && body !== null) opt.body = JSON.stringify(body);
    return fetch(BASE + path, opt).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      var p = ct.indexOf('json') >= 0 ? r.json().catch(function () { return null; }) : Promise.resolve(null);
      return p.then(function (data) {
        if (!r.ok) throw errorOf(r.status, data);
        return data;
      });
    });
  }

  function refresh() {
    if (!sess || !sess.refresh_token) return Promise.reject(new Error('NO SESSION'));
    if (refreshing) return refreshing;
    refreshing = raw('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: sess.refresh_token })
      .then(function (t) {
        storeSession(sessionFromToken(t, sess.user));
        emit();
        return sess;
      })
      .catch(function (e) {
        /* an invalid/revoked refresh token signs out; a network blip keeps the session */
        if (e && (e.status === 400 || e.status === 401 || e.status === 403)) { storeSession(null); emit(); }
        throw e;
      })
      .then(function (s) { refreshing = null; return s; }, function (e) { refreshing = null; throw e; });
    return refreshing;
  }

  /* authenticated REST call with one automatic refresh-and-retry on 401 */
  function api(method, path, body, extra) {
    if (!CONFIGURED) return Promise.reject(new Error('OFFLINE'));
    if (!sess) return Promise.reject(new Error('NOT SIGNED IN'));
    var pre = (sess.expires_at - Math.floor(now() / 1000) < 45) ? refresh().catch(function () { return null; }) : Promise.resolve();
    return pre.then(function () {
      if (!sess) throw new Error('NOT SIGNED IN');
      return raw(method, path, body, extra, sess.access_token).catch(function (e) {
        if (e && e.status === 401 && sess && sess.refresh_token) {
          return refresh().then(function () { return raw(method, path, body, extra, sess.access_token); });
        }
        throw e;
      });
    });
  }
  function rpc(name, args) { return api('POST', '/rest/v1/rpc/' + name, args || {}); }
  function select(pathAndQuery) { return api('GET', '/rest/v1/' + pathAndQuery); }
  function insert(table, row) { return api('POST', '/rest/v1/' + table, row, { 'Prefer': 'return=minimal' }); }
  function patch(pathAndQuery, row) { return api('PATCH', '/rest/v1/' + pathAndQuery, row, { 'Prefer': 'return=minimal' }); }

  /* ------- auth flows ------- */
  function redirectTo() { return location.origin + location.pathname; }

  function finishAuth(t) {
    var s = sessionFromToken(t);
    storeSession(s);
    emit();
    return s;
  }
  function signUp(email, password) {
    if (!CONFIGURED) return Promise.reject(new Error('OFFLINE'));
    return raw('POST', '/auth/v1/signup?redirect_to=' + encodeURIComponent(redirectTo()), { email: email, password: password })
      .then(function (t) {
        if (t && t.access_token) { finishAuth(t); return { signedIn: true }; }
        /* an already-registered address comes back with no identities and no e-mail is sent */
        var u = t && (t.user || t);
        if (u && Array.isArray(u.identities) && u.identities.length === 0) return { signedIn: false, exists: true };
        return { signedIn: false, confirm: true };     /* project requires e-mail confirmation */
      });
  }
  function signIn(email, password) {
    if (!CONFIGURED) return Promise.reject(new Error('OFFLINE'));
    return raw('POST', '/auth/v1/token?grant_type=password', { email: email, password: password })
      .then(function (t) { finishAuth(t); return { signedIn: true }; });
  }
  function magicLink(email) {
    if (!CONFIGURED) return Promise.reject(new Error('OFFLINE'));
    return raw('POST', '/auth/v1/otp?redirect_to=' + encodeURIComponent(redirectTo()), { email: email, create_user: true })
      .then(function () { return { sent: true }; });
  }
  /* reset e-mail: the link opens Safari (not the Home Screen app), where a new password is set */
  function recover(email) {
    if (!CONFIGURED) return Promise.reject(new Error('OFFLINE'));
    return raw('POST', '/auth/v1/recover?redirect_to=' + encodeURIComponent(redirectTo()), { email: email })
      .then(function () { return { sent: true }; });
  }
  function setPassword(pw) {
    if (!CONFIGURED || !sess) return Promise.reject(new Error('NOT SIGNED IN'));
    return raw('PUT', '/auth/v1/user', { password: pw }, null, sess.access_token).then(function () { return { ok: true }; });
  }
  function signOut() {
    var tok = sess && sess.access_token;
    storeSession(null);
    emit();
    if (CONFIGURED && tok) raw('POST', '/auth/v1/logout', {}, null, tok).catch(function () { });
    return Promise.resolve();
  }

  /* Magic-link / confirmation e-mails land back on the app with #access_token=... */
  function consumeHash() {
    var h = location.hash || '';
    if (h.length < 2 || !/access_token=|error_description=/.test(h)) return Promise.resolve(null);
    var q = {};
    h.slice(1).split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    });
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    if (q.error_description) return Promise.resolve({ error: q.error_description });
    if (!q.access_token) return Promise.resolve(null);
    return raw('GET', '/auth/v1/user', null, null, q.access_token).then(function (u) {
      storeSession(sessionFromToken({
        access_token: q.access_token, refresh_token: q.refresh_token,
        expires_in: parseInt(q.expires_in, 10) || 3600, expires_at: parseInt(q.expires_at, 10) || 0
      }, u));
      emit();
      return { signedIn: true, recovery: q.type === 'recovery' };
    }).catch(function (e) { return { error: e.message }; });
  }

  /* ------- invite links (?invite=GROG42) ------- */
  function readInviteFromUrl() {
    try {
      var m = /[?&]invite=([A-Za-z0-9]{6})(?:&|#|$)/.exec(location.search || '');
      if (!m) return;
      localStorage.setItem(INVITE_KEY, m[1].toUpperCase());
      var rest = location.search.replace(/([?&])invite=[A-Za-z0-9]{6}&?/, '$1').replace(/[?&]$/, '');
      history.replaceState(null, '', location.pathname + rest + location.hash);
    } catch (e) { }
  }
  readInviteFromUrl();
  function pendingInvite() { try { return localStorage.getItem(INVITE_KEY) || ''; } catch (e) { return ''; } }
  function setPendingInvite(code) { try { localStorage.setItem(INVITE_KEY, String(code).toUpperCase()); } catch (e) { } }
  function clearInvite() { try { localStorage.removeItem(INVITE_KEY); } catch (e) { } }
  function inviteLink(code) { return location.origin + location.pathname + '?invite=' + String(code).toUpperCase(); }

  loadSession();

  window.Cloud = {
    configured: function () { return CONFIGURED; },
    signedIn: function () { return CONFIGURED && !!sess; },
    userId: function () { return sess ? sess.user.id : ''; },
    email: function () { return sess ? sess.user.email : ''; },
    signUp: signUp, signIn: signIn, magicLink: magicLink, recover: recover, setPassword: setPassword, signOut: signOut,
    consumeHash: consumeHash, refresh: refresh,
    rpc: rpc, select: select, insert: insert, patch: patch,
    onAuth: function (fn) { listeners.push(fn); },
    pendingInvite: pendingInvite, setPendingInvite: setPendingInvite, clearInvite: clearInvite,
    inviteLink: inviteLink, uuid: uuid,
    migrateLegacyKeys: migrateLegacyKeys,
    KEYS: { auth: AUTH_KEY, invite: INVITE_KEY, crew: 'keg_lords.crew.v1', save: 'keg_lords.save.v2', cloud: 'keg_lords.cloud.v1' }
  };
})();
