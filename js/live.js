/* Live — a small client for Supabase Realtime broadcast (no library): messages go phone to phone
   through the server without touching the database. Used by the connection test; the shared helm
   and co-op fights build on it. Live.join(room, onMessage, onStatus) -> { send(event, data), close() }. */
(function () {
  'use strict';
  var CFG = window.KEG_LORDS_SUPABASE || {};

  function join(room, onMessage, onStatus) {
    var url = String(CFG.url || '').replace(/^http/, 'ws').replace(/\/+$/, '') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CFG.key || '') + '&vsn=1.0.0';
    var topic = 'realtime:' + room, ws = null, ref = 0, beat = null, retry = null, closed = false, ready = false, wait = 1000;
    function say(s) { if (onStatus) try { onStatus(s); } catch (e) { } }
    function push(t, event, payload) {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: t, event: event, payload: payload, ref: String(++ref) }));
    }
    function open() {
      if (closed) return;
      say('connecting');
      try { ws = new WebSocket(url); } catch (e) { return again(); }
      ws.onopen = function () {
        push(topic, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' } } });
        beat = setInterval(function () { push('phoenix', 'heartbeat', {}); }, 20000);
      };
      ws.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.topic !== topic) return;
        if (m.event === 'phx_reply' && !ready) {
          if (m.payload && m.payload.status === 'ok') { ready = true; wait = 1000; say('open'); }
          else say('refused');
        } else if (m.event === 'broadcast' && m.payload) onMessage(m.payload.event, m.payload.payload);
        else if (m.event === 'phx_error' || m.event === 'phx_close') ws.close();
      };
      ws.onclose = again;
    }
    function again() {
      ready = false; clearInterval(beat); clearTimeout(retry);
      if (closed) return;
      say('lost');
      retry = setTimeout(open, wait); wait = Math.min(8000, wait * 2);
    }
    open();
    return {
      send: function (event, data) { if (ready) push(topic, 'broadcast', { type: 'broadcast', event: event, payload: data }); return ready; },
      close: function () { closed = true; clearInterval(beat); clearTimeout(retry); if (ws) ws.close(); }
    };
  }
  window.Live = { join: join };
})();
