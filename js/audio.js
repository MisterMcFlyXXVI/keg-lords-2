/* Ancient Isles — procedural GBA chiptune soundtrack + SFX (zero dependencies) */
(function () {
  'use strict';

  var ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  var musicOn = false, vol = 0.5, timer = null, nextTime = 0, stepIndex = 0, resuming = false;
  /* opening cutscene cue override: while cueName is set the scheduler plays that cue instead of the main jig */
  var cueName = null, cueStep = 0, cueProg = 0;

  function AC() { return window.AudioContext || window.webkitAudioContext; }

  function makeNoise() {
    var len = Math.floor(ctx.sampleRate * 1.2);
    var b = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function init() {
    if (ctx) {
      if (ctx.state !== 'running') {
        try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      }
      return;
    }
    var C = AC();
    if (!C) return;
    try {
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = 0.5 * (vol / 0.5);
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.0;
      musicBus.connect(master);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.85;
      sfxBus.connect(master);
      noiseBuf = makeNoise();
      ctx.onstatechange = function () {
        if (ctx && ctx.state === 'running' && musicOn && !timer) startMusic();
      };
      if (musicOn) startMusic();
    } catch (e) { ctx = null; }
  }

  function unlock() {
    if (!ctx) return;
    if (ctx.state !== 'running') {
      resuming = false;   /* a resume() that iOS never settled must not block the next one */
      try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    if (musicOn && !timer) startMusic();
  }

  function ready() { return !!ctx && ctx.state === 'running'; }

  /* iOS Safari suspends (or "interrupts") the AudioContext when the app is backgrounded and its
     setInterval scheduler is throttled, so a returning player would hear nothing or a burst of
     stale notes. pause() drops the scheduler; resume() wakes the context and rebuilds it. */
  function pause() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  function resume() {
    if (!ctx || resuming) return;
    if (ctx.state === 'running') {
      /* already awake: only a parked scheduler needs rebuilding, and only once */
      if (musicOn && !timer) startMusic();
      return;
    }
    var restart = function () {
      resuming = false;
      if (!ctx || ctx.state !== 'running') return;
      if (musicOn) { pause(); startMusic(); }
    };
    resuming = true;
    var p = null;
    try { p = ctx.resume(); } catch (e) { }
    if (p && p.then) p.then(restart, restart); else restart();
  }

  /* iOS Safari and background tabs suspend the context and throttle the scheduler.
     Park the tune while hidden, then wake it on return: the mute choice is kept. */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { pause(); return; }
      if (ctx) resume();
    });
  }

  /* iOS only lets a suspended or "interrupted" context wake inside a gesture. The fight and
     dungeon screens stop their own events, so listen first, in the capture phase. */
  if (typeof window !== 'undefined' && window.addEventListener) {
    ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(function (n) {
      window.addEventListener(n, function () { if (ctx && ctx.state !== 'running') unlock(); }, true);
    });
  }

  /* ---------- note helpers ---------- */
  var SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function nm(s) {
    var m = /^([A-G]#?)(-?\d)$/.exec(s);
    if (!m) return 60;
    return 12 * (parseInt(m[2], 10) + 1) + SEMI[m[1]];
  }
  function f(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* ---------- voices ---------- */
  function pulse(t, freq, dur, gain, dest, dutyFilter) {
    var o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'square';
    o.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(dutyFilter || 5200, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, dur));
    o.connect(lp); lp.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function tri(t, freq, dur, gain, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.linearRampToValueAtTime(gain * 0.7, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(t, dur, ftype, f0, f1, gain, dest, q) {
    if (!noiseBuf) return;
    var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    fl.type = ftype;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
    if (q) fl.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || sfxBus);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function glide(t, type, f0, f1, dur, gain, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  /* buzzy hurdy-gurdy reed: sawtooth lead (with a detuned twin for the drone wheel) through a low-pass */
  function saw(t, freq, dur, gain, cutoff, dest, detune) {
    if (!ctx) return;
    var lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.max(80, cutoff || 2400), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur));
    lp.connect(g); g.connect(dest || musicBus);
    var count = detune ? 2 : 1;
    for (var i = 0; i < count; i++) {
      var o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(Math.max(20, freq * (i ? 1.007 : 1)), t);
      o.connect(lp);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }
  /* slow deep resonant bell: inharmonic partials over a long exponential decay plus a strike transient */
  function bell(t, freq, dur, gain) {
    if (!ctx) return;
    var parts = [[1, 1], [2.0, 0.62], [2.41, 0.38], [3.01, 0.26], [4.23, 0.16], [5.43, 0.10]];
    for (var i = 0; i < parts.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(freq * parts[i][0], t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * parts[i][1], t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.2, dur * (1 - i * 0.1)));
      o.connect(g); g.connect(musicBus);
      o.start(t); o.stop(t + dur + 0.05);
    }
    noise(t, 0.06, 'bandpass', 1500, 520, gain * 1.3, musicBus, 2.4);
  }
  /* tide wash: filtered noise that swells up and falls back like a wave rolling past the hull */
  function surf(t, dur, gain, f0, f1) {
    if (!noiseBuf) return;
    var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(f0 || 300, t);
    fl.frequency.linearRampToValueAtTime(f1 || 1200, t + dur * 0.45);
    fl.frequency.linearRampToValueAtTime(f0 || 300, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(musicBus);
    s.start(t); s.stop(t + dur + 0.03);
  }

  /* ---------- SFX ---------- */
  var SFX = {
    ui: function (t) { pulse(t, nm('E6'), 0.05, 0.10); pulse(t + 0.05, nm('B6'), 0.06, 0.08); },
    map: function (t) {
      noise(t, 0.18, 'highpass', 2600, 900, 0.10, sfxBus, 1);
      pulse(t + 0.03, nm('A5'), 0.07, 0.07); pulse(t + 0.11, nm('D6'), 0.09, 0.07);
    },
    sail: function (t) {
      noise(t, 0.42, 'bandpass', 500, 2400, 0.16, sfxBus, 0.8);
      tri(t, nm('D4'), 0.22, 0.06);
      noise(t + 0.18, 0.22, 'highpass', 2000, 600, 0.09);
    },
    anchor: function (t) {
      noise(t, 0.5, 'lowpass', 900, 120, 0.26);
      tri(t, nm('D2'), 0.45, 0.20);
      pulse(t + 0.02, nm('A2'), 0.2, 0.10);
      noise(t + 0.14, 0.3, 'highpass', 1800, 700, 0.10);
    },
    wave: function (t) { noise(t, 0.7, 'lowpass', 700, 300, 0.10, sfxBus, 0.4); },
    step_sand: function (t) { noise(t, 0.075, 'lowpass', 1400, 700, 0.13); },
    step_grass: function (t) { noise(t, 0.065, 'highpass', 1400, 2600, 0.10); },
    step_wood: function (t) { noise(t, 0.055, 'bandpass', 1100, 800, 0.13, sfxBus, 2); tri(t, nm('A2'), 0.06, 0.07); },
    step_stone: function (t) { noise(t, 0.045, 'highpass', 2400, 1800, 0.10); },
    dig: function (t) {
      noise(t, 0.16, 'lowpass', 1600, 400, 0.20);
      tri(t, nm('D3'), 0.10, 0.10);
      noise(t + 0.10, 0.09, 'bandpass', 900, 500, 0.08, sfxBus, 2);
    },
    clunk: function (t) {
      pulse(t, nm('D3'), 0.16, 0.14, sfxBus, 2600);
      noise(t, 0.22, 'bandpass', 2200, 900, 0.12, sfxBus, 3);
      tri(t, nm('D2'), 0.18, 0.12);
    },
    chest: function (t) {
      var s = ['D5', 'F5', 'A5', 'D6'];
      for (var i = 0; i < s.length; i++) pulse(t + i * 0.06, nm(s[i]), 0.12, 0.09);
      noise(t, 0.07, 'highpass', 3000, 2000, 0.10);
    },
    coin: function (t) { pulse(t, nm('B5'), 0.07, 0.10); pulse(t + 0.07, nm('E6'), 0.18, 0.10); },
    buy: function (t) {
      var s = ['D5', 'F#5', 'A5', 'D6'];
      for (var i = 0; i < s.length; i++) pulse(t + i * 0.055, nm(s[i]), 0.18, 0.09);
      tri(t, nm('D3'), 0.2, 0.10);
    },
    error: function (t) { pulse(t, nm('A3'), 0.12, 0.12, sfxBus, 1800); pulse(t + 0.12, nm('D3'), 0.2, 0.12, sfxBus, 1500); },
    pickup: function (t) { glide(t, 'square', 620, 1240, 0.11, 0.10); },
    splash: function (t) { noise(t, 0.4, 'lowpass', 3200, 400, 0.18); noise(t + 0.03, 0.2, 'bandpass', 1200, 500, 0.09, sfxBus, 2); },
    talk: function (t) { pulse(t, 520 + Math.random() * 200, 0.035, 0.055); },
    sword: function (t) {
      noise(t, 0.18, 'highpass', 5200, 1400, 0.13, sfxBus, 1.5);
      pulse(t, nm('A5'), 0.07, 0.06);
    },
    sell: function (t) {
      var s = ['A4', 'C#5', 'E5', 'A5', 'C#6'];
      for (var i = 0; i < s.length; i++) pulse(t + i * 0.05, nm(s[i]), 0.16, 0.085);
      noise(t + 0.2, 0.3, 'highpass', 4000, 2000, 0.08);
    },
    burn: function (t) {
      noise(t, 0.55, 'lowpass', 2600, 300, 0.22, sfxBus, 1.2);
      noise(t + 0.08, 0.35, 'highpass', 5200, 900, 0.14);
      tri(t, nm('C2'), 0.28, 0.16);
      pulse(t + 0.16, nm('F#3'), 0.1, 0.07, sfxBus, 1800);
    },
    geyser: function (t) {
      noise(t, 0.32, 'highpass', 900, 4200, 0.18, sfxBus, 0.7);
      noise(t + 0.04, 0.6, 'lowpass', 3800, 500, 0.14);
      tri(t + 0.06, nm('D2'), 0.3, 0.12);
    },
    boom: function (t) {
      noise(t, 0.55, 'lowpass', 1400, 110, 0.36, sfxBus, 1.2);
      tri(t, nm('D2'), 0.42, 0.24);
      pulse(t + 0.02, nm('A2'), 0.22, 0.12, sfxBus, 900);
      noise(t + 0.06, 0.28, 'highpass', 2600, 400, 0.14);
    }
  };

  function sfx(name) {
    if (!ready() || (typeof document !== 'undefined' && document.hidden)) return;
    var fn = SFX[name];
    if (!fn) return;
    try { fn(ctx.currentTime + 0.005); } catch (e) {}
  }

  /* ---------- soundtrack (6/8 jig, D dorian, 112bpm) ---------- */
  var BPM = 112, STEPS_PER_BAR = 6, BARS = 8, TOTAL = BARS * STEPS_PER_BAR;
  var stepDur = 60 / BPM / 2; // eighth note

  // [noteName, lengthInEighths] per step; null = rest / tie
  var LEAD = [
    ['D5', 1], null, ['F5', 1], ['A5', 1], null, ['G5', 1],
    ['F5', 1], null, ['E5', 1], ['D5', 1], null, ['A4', 1],
    ['B4', 1], null, ['D5', 1], ['G5', 1], null, ['F5', 1],
    ['E5', 1], null, ['D5', 1], ['C5', 1], null, null,
    ['A5', 1], null, ['G5', 1], ['F5', 1], null, ['E5', 1],
    ['D5', 1], null, ['F5', 1], ['A5', 1], null, ['C6', 1],
    ['B5', 1], null, ['A5', 1], ['G5', 1], null, ['F5', 1],
    ['E5', 1], null, ['C5', 1], ['A4', 1], null, null
  ];
  var BASS_ROOTS = ['D3', 'D3', 'G2', 'A2', 'D3', 'F3', 'G2', 'A2'];
  var FIFTHS = ['A3', 'A3', 'D3', 'E3', 'A3', 'C3', 'D3', 'E3'];
  var HARM = [
    ['F4', 1], null, ['A4', 1], ['D5', 1], null, ['C5', 1],
    ['A4', 1], null, ['C5', 1], ['A4', 1], null, ['F4', 1],
    ['G4', 1], null, ['B4', 1], ['D5', 1], null, ['B4', 1],
    ['C5', 1], null, ['A4', 1], ['G4', 1], null, null,
    ['F5', 1], null, ['E5', 1], ['C5', 1], null, ['C5', 1],
    ['A4', 1], null, ['C5', 1], ['F5', 1], null, ['F5', 1],
    ['G5', 1], null, ['F5', 1], ['D5', 1], null, ['B4', 1],
    ['C5', 1], null, ['G4', 1], ['F4', 1], null, null
  ];

  function scheduleStep(i, t) {
    var bar = Math.floor(i / STEPS_PER_BAR), pos = i % STEPS_PER_BAR;
    // lead (pulse)
    var l = LEAD[i];
    if (l) pulse(t, f(nm(l[0])), stepDur * l[1] * 0.92, 0.115, musicBus, 6000);
    // harmony (soft pulse, octave down-ish)
    var h = HARM[i];
    if (h) pulse(t + 0.004, f(nm(h[0])), stepDur * 0.85, 0.045, musicBus, 3400);
    // triangle bass: root on 1, fifth on 3, octave on 4, fifth pickup on 6
    if (pos === 0) tri(t, f(nm(BASS_ROOTS[bar])), stepDur * 1.7, 0.17, musicBus);
    if (pos === 2) tri(t, f(nm(FIFTHS[bar])), stepDur * 0.9, 0.12, musicBus);
    if (pos === 3) tri(t, f(nm(BASS_ROOTS[bar]) - 12), stepDur * 1.5, 0.16, musicBus);
    if (pos === 5) tri(t, f(nm(FIFTHS[bar])), stepDur * 0.7, 0.10, musicBus);
    // shanty drum: soft noise thump + offbeat ticks
    if (pos === 0 || pos === 3) noise(t, 0.10, 'lowpass', 260, 120, 0.10, musicBus);
    if (pos === 1 || pos === 2 || pos === 4 || pos === 5)
      noise(t, 0.035, 'highpass', 5200, 4200, 0.035, musicBus);
    if (pos === 0 && bar % 2 === 0) noise(t, 0.05, 'highpass', 3200, 2400, 0.03, musicBus);
  }

  function tick() {
    if (!ready() || !musicOn) return;
    if (nextTime < ctx.currentTime - 0.5) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.18) {
      if (cueName && CUES[cueName]) {
        var def = CUES[cueName];
        var sd = def.stepDur ? def.stepDur() : def.step;
        def.play(cueStep % def.steps, nextTime, Math.floor(cueStep / def.steps), sd);
        nextTime += sd;
        cueStep++;
      } else {
        scheduleStep(stepIndex, nextTime);
        nextTime += stepDur;
        stepIndex = (stepIndex + 1) % TOTAL;
      }
    }
  }

  function startMusic() {
    if (!ctx) return;
    if (timer) return;
    stepIndex = 0;
    nextTime = ctx.currentTime + 0.08;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), ctx.currentTime);
    musicBus.gain.linearRampToValueAtTime(0.62, ctx.currentTime + 0.6);
    timer = setInterval(tick, 25);
    tick();
  }

  function stopMusic() {
    if (timer) { clearInterval(timer); timer = null; }
    if (!ctx) return;
    try {
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime);
      musicBus.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    } catch (e) {}
  }

  function setMusic(on) {
    musicOn = !!on;
    if (!ctx) { if (musicOn) init(); else return; }
    if (!ctx) return;
    if (musicOn) { if (ctx.state === 'running') startMusic(); }
    else stopMusic();
  }

  function setVolume(v) {
    vol = Math.max(0, Math.min(1, Number(v) || 0));
    if (master) master.gain.value = 0.5 * vol;
    return vol;
  }

  /* ---------- opening cutscene cues (procedural chiptune, zero audio files) ----------
     Each cue plugs into the same scheduler as the main jig, so mute, unlock and the
     iOS background pause keep working unchanged. setCue(null) hands back to the jig. */
  var CUES = {};
  function cueF(name) { return f(nm(name)); }
  function clampProg(p) { p = Number(p) || 0; return p < 0 ? 0 : p > 1 ? 1 : p; }

  /* Beat 1 - crags: steady rolling sea-shanty pulse with gentle tide texture. */
  var CRAGS_LEAD = ['D5', null, 'F5', 'A5', 'G5', null, 'F5', 'E5', 'D5', null, 'F5', 'A5', 'C6', null, 'A5', 'G5',
    'F5', null, 'A5', 'D6', 'C6', null, 'A5', 'G5', 'F5', 'E5', 'D5', null, 'C5', null, 'D5', null];
  var CRAGS_HARM = ['A4', null, 'D5', null, 'D5', null, 'C5', null, 'A4', null, 'D5', null, 'A5', null, 'F5', null,
    'D5', null, 'F5', null, 'A4', null, 'F5', null, 'D5', null, 'A4', null, 'A4', null, 'D5', null];
  var CRAGS_BASS = ['D3', 'A2', 'G2', 'D3', 'F3', 'C3', 'G2', 'A2'];
  CUES.crags = {
    step: 0.22, steps: 32,
    play: function (i, t) {
      var bar = Math.floor(i / 8), pos = i % 8;
      var n = CRAGS_LEAD[i];
      if (n) { pulse(t, cueF(n), 0.30, 0.105, musicBus, 6000); tri(t + 0.01, cueF(n) / 2, 0.26, 0.045, musicBus); }
      var h = CRAGS_HARM[i];
      if (h) pulse(t + 0.004, cueF(h), 0.22, 0.035, musicBus, 3000);
      if (pos === 0) tri(t, cueF(CRAGS_BASS[bar]), 0.42, 0.15, musicBus);
      if (pos === 2) tri(t, cueF(CRAGS_BASS[bar]) * 1.5, 0.20, 0.09, musicBus);
      if (pos === 3) tri(t, cueF(CRAGS_BASS[bar]) / 2, 0.34, 0.13, musicBus);
      if (pos === 5) tri(t, cueF(CRAGS_BASS[bar]) * 1.5, 0.18, 0.08, musicBus);
      if (pos === 0) noise(t, 0.09, 'lowpass', 240, 110, 0.075, musicBus);
      if (pos === 2 || pos === 5) noise(t, 0.03, 'highpass', 4800, 3800, 0.022, musicBus);
      /* gentle tide swells: a surf wash each bar and foam hiss on the off-beats */
      if (pos === 0) { surf(t, 1.5, 0.050, 300, 1000); noise(t + 0.9, 0.5, 'highpass', 2600, 4200, 0.014, musicBus); }
      if (pos === 4) noise(t, 0.32, 'bandpass', 1500, 700, 0.016, musicBus, 0.8);
    }
  };

  /* Beat 2 - storm and Beat 3 - sinking: frantic hurdy-gurdy lead/drone with rapid war drums. */
  var STORM_LEAD = ['D5', 'F5', 'G5', 'A5', 'G5', 'F5', 'E5', 'F5', 'D5', 'F5', 'A5', 'C6', 'A5', 'G5', 'F5', 'E5'];
  function hurdyCue(i, t, sd, pm, cut, gk, sinking) {
    var n = STORM_LEAD[i];
    if (n) {
      saw(t, cueF(n) * pm, sd * 1.15, 0.115 * gk, cut, musicBus, true);
      pulse(t, cueF(n) * pm, sd * 1.05, 0.050 * gk, musicBus, cut);
    }
    /* drone wheel: D + A held across two bars */
    if (i === 0 || i === 8) {
      saw(t, cueF('D2') * pm, sd * 8, 0.070 * gk, cut * 0.55, musicBus, true);
      saw(t, cueF('A2') * pm, sd * 8, 0.045 * gk, cut * 0.55, musicBus, true);
    }
    if (i % 4 === 2) saw(t, cueF('D3') * pm, sd * 1.6, 0.060 * gk, cut * 0.7, musicBus, false);
    /* rapid war drums: accented down-beats, off-beat flams, snare crack, crash */
    var acc = (i % 4 === 0) ? 0.22 : 0.15;
    noise(t, 0.13, 'lowpass', 300, 85, acc * gk, musicBus);
    tri(t, 88 * pm, 0.11, 0.15 * gk, musicBus);
    noise(t + sd * 0.5, 0.07, 'lowpass', 260, 95, 0.10 * gk, musicBus);
    if (i % 2 === 1) noise(t, 0.045, 'highpass', 3900, 2400, 0.055 * gk, musicBus);
    if (i === 0 || i === 8) noise(t, 0.5, 'bandpass', 5200, 1700, 0.090 * gk, musicBus, 0.8);
    if (sinking) {
      if (i % 4 === 2) glide(t, 'sine', 190 * pm, 620 * pm, 0.2, 0.05, musicBus);   /* bubbles */
      if (cueProg > 0.35) noise(t, sd * 2.2, 'lowpass', 260, 80, 0.09, musicBus);   /* deep pull */
    }
  }
  CUES.storm = {
    step: 0.135, steps: 16,
    play: function (i, t, loop, sd) { hurdyCue(i, t, sd, 1, 3400, 1, false); }
  };
  CUES.sinking = {
    step: 0.135, steps: 16,
    stepDur: function () { return 0.135 * (1 + 0.9 * cueProg); },
    play: function (i, t, loop, sd) {
      var p = clampProg(cueProg);
      var pm = 1 - 0.42 * p;                              /* pitch sinks as the hull goes down */
      var cut = Math.max(240, 3400 * Math.pow(0.10, p));  /* low-pass closes into the deep */
      hurdyCue(i, t, sd, pm, cut, 1 - 0.25 * p, true);
    }
  };

  /* Beat 4 - ferry of the damned: eerie sparse tones with a slow, deep resonant bell toll. */
  var FERRY_TONES = { 2: 'A4', 4: 'F4', 6: 'E4', 9: 'D5', 11: 'C5', 13: 'A4', 15: 'E5' };
  CUES.ferry = {
    step: 0.5, steps: 16,
    play: function (i, t) {
      if (i === 0) bell(t, cueF('G2'), 4.2, 0.30);
      if (i === 8) bell(t, cueF('G2'), 3.4, 0.17);
      if (i === 0) { tri(t, cueF('D2'), 2.6, 0.070, musicBus); surf(t, 3.0, 0.032, 200, 680); }
      if (i === 8) { tri(t, cueF('A2'), 2.2, 0.050, musicBus); surf(t, 2.6, 0.026, 180, 560); }
      if (i === 4 || i === 12) noise(t, 1.7, 'bandpass', 520, 200, 0.024, musicBus, 1.4);
      var n = FERRY_TONES[i];
      if (n) {
        pulse(t, cueF(n), 1.15, 0.048, musicBus, 2100);
        tri(t + 0.02, cueF(n) * 2, 0.9, 0.022, musicBus);
      }
    }
  };

  /* Beat 5 - Golden Sands: a warm, lively tavern hornpipe; the first loop swells in with a rising chord. */
  var GOLD_LEAD = ['D5', 'F#5', 'A5', 'F#5', 'E5', 'D5', 'E5', 'F#5', 'G5', 'B5', 'A5', 'G5', 'F#5', 'E5', 'D5', null,
    'A5', 'B5', 'A5', 'F#5', 'G5', 'A5', 'B5', 'A5', 'D6', 'A5', 'F#5', 'E5', 'D5', 'E5', 'F#5', 'D5'];
  var GOLD_HARM = [null, null, 'A4', null, null, null, 'B4', null, null, null, 'D5', null, null, null, 'A4', null,
    null, null, 'F#4', null, null, null, 'D5', null, null, null, 'A4', null, null, null, 'A4', null];
  var GOLD_BASS = ['D3', 'G2', 'A2', 'D3'];
  CUES.golden = {
    step: 0.16, steps: 32,
    play: function (i, t, loop) {
      var bar = Math.floor(i / 8), pos = i % 8;
      if (loop === 0 && i < 4) {
        /* rising tavern-door swell: three stacked notes that open into the tune */
        if (i === 0) { tri(t, cueF('D3'), 0.52, 0.11, musicBus); surf(t, 1.1, 0.040, 500, 1600); }
        if (i === 1) pulse(t, cueF('F#4'), 0.20, 0.055, musicBus, 2600);
        if (i === 2) { pulse(t, cueF('A4'), 0.20, 0.075, musicBus, 2800); tri(t, cueF('D4'), 0.28, 0.07, musicBus); }
        if (i === 3) pulse(t, cueF('D5'), 0.20, 0.095, musicBus, 3200);
        return;
      }
      var n = GOLD_LEAD[i];
      if (n) {
        pulse(t, cueF(n), 0.19, 0.115, musicBus, 3800);    /* concertina reed */
        tri(t + 0.006, cueF(n) * 1.004, 0.18, 0.060, musicBus);
      }
      var h = GOLD_HARM[i];
      if (h) pulse(t + 0.004, cueF(h), 0.15, 0.048, musicBus, 3000);
      if (pos === 0) { tri(t, cueF(GOLD_BASS[bar]), 0.40, 0.16, musicBus); noise(t, 0.10, 'lowpass', 250, 110, 0.10, musicBus); tri(t, 74, 0.09, 0.10, musicBus); }
      if (pos === 2) noise(t, 0.05, 'bandpass', 1700, 950, 0.065, musicBus, 2.4);   /* spoons */
      if (pos === 4) { tri(t, cueF(GOLD_BASS[bar]) * 1.5, 0.24, 0.11, musicBus); noise(t, 0.09, 'lowpass', 250, 110, 0.085, musicBus); }
      if (pos === 6) { tri(t, cueF(GOLD_BASS[bar]), 0.16, 0.085, musicBus); noise(t, 0.05, 'bandpass', 1700, 950, 0.060, musicBus, 2.4); }
      if (pos === 1 || pos === 3 || pos === 5 || pos === 7) noise(t, 0.03, 'highpass', 5400, 4300, 0.028, musicBus);
      if (i === 0) surf(t, 1.2, 0.022, 600, 1700);
    }
  };

  /* Switch the cue (null returns to the main jig). The running scheduler picks it up on its next tick. */
  function setCue(name) {
    cueName = (name && CUES[name]) ? name : null;
    cueStep = 0; cueProg = 0;
    if (!ctx) return;
    nextTime = ctx.currentTime + 0.07;
    stepIndex = 0;
    if (musicOn && !timer) startMusic();
  }
  function cueProgress(p) { cueProg = clampProg(p); }

  /* ---------- instrument notes (concertina, hurdy-gurdy, drum, banjo) ---------- */
  function playNote(name, voice, dur) {
    if (!ready() || (typeof document !== 'undefined' && document.hidden)) return;
    var t = ctx.currentTime + 0.005, m = typeof name === 'number' ? name : nm(name), fr = f(m);
    try {
      if (voice === 'drum') { noise(t, 0.16, 'lowpass', 520, 90, 0.26, sfxBus, 0.8); tri(t, 96, 0.14, 0.22); }
      else if (voice === 'banjo') { pulse(t, fr, 0.14, 0.09, sfxBus, 3800); pulse(t, fr * 2, 0.06, 0.04, sfxBus, 6000); }
      else if (voice === 'hurdy') { tri(t, fr, dur || 0.4, 0.12); tri(t, fr / 2, dur || 0.4, 0.07); }
      else { pulse(t, fr, dur || 0.3, 0.07, sfxBus, 2600); tri(t, fr * 1.005, dur || 0.3, 0.06); }
    } catch (e) { }
  }

  window.Chiptune = {
    note: playNote,
    init: init,
    unlock: unlock,
    pause: pause,
    resume: resume,
    setMusic: setMusic,
    musicOn: function () { return musicOn; },
    isReady: ready,
    state: function () { return ctx ? ctx.state : 'none'; },
    sfx: sfx,
    setCue: setCue,
    cueProgress: cueProgress,
    cue: function () { return cueName; },
    setVolume: setVolume,
    volume: function () { return vol; }
  };
})();
