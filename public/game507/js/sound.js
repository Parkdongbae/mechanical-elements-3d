/* 기계공방 507 — 소리. 소리 파일 없이 Web Audio 로 모두 그때그때 만든다. 2D 게임과 3D 샘플이 같은 파일을 쓴다.
 *   효과음·기계 소리 → fx ┐
 *   배경음악 → music ─────┴→ 압축기(리미터) → volume → 스피커     (볼륨은 리미터 뒤라 여러 소리가 겹쳐도 깨지지 않는다)
 * 언제 낼지는 G507.onEvent 로 듣고 정한다(settings.js 의 이벤트 목록). 소리를 쓸 수 없는 기기에서는 조용히 넘어간다.
 * 배경음악은 이 게임을 위해 새로 쓴 32마디(G장조) 곡이다. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  if (typeof document === 'undefined') return;
  var settings = G507.settings, MUSIC = 0.2, FXGAIN = 0.5;

  /* ───── 음이름 → 주파수 ───── */
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(name) {
    var m = /^([A-G])(#?)(\d)$/.exec(name);
    return 440 * Math.pow(2, (SEMI[m[1]] + (m[2] ? 1 : 0) - 9) / 12 + (+m[3] - 4));
  }

  /* ───── 악보: 한 마디 = 8분음표 8칸. '-' 는 앞 음을 이어 감, '.' 는 쉼 ───── */
  var A1 = ['B4 - D5 G5 - F#5 D5 -', 'E5 - B4 . G4 - B4 -', 'C5 E5 - D5 C5 - A4 -', 'D5 - - . A4 D5 F#5 -'];
  var MELODY = [].concat(
    A1, ['G5 - D5 B4 - D5 G5 -', 'F#5 - D5 . B4 - D5 -', 'E5 D5 C5 - D5 C5 A4 -', 'B4 - G4 - - - . .'],
    A1.slice(0, 3), ['F#5 - E5 D5 - - A4 -', 'G5 - E5 . B4 - E5 -', 'E5 - C5 G4 - C5 E5 -', 'D5 C5 A4 - F#4 A4 C5 -', 'B4 - D5 - G5 - . .'],
    ['E5 - - G5 - E5 C5 -', 'D5 - - B4 - - . .', 'C5 - - E5 - C5 A4 -', 'B4 - - G4 - - . .', 'G4 C5 E5 - G5 - E5 -', 'F#5 - D5 - B4 - - .', 'C5 B4 A4 - C5 - E5 -', 'D5 - F#5 - A5 - - .'],
    A1, ['G5 - E5 - C5 - E5 -', 'D5 - B4 - G4 - B4 -', 'C5 - A4 - D5 - F#4 -', 'G4 - - - . . . .']
  ).map(function (bar) { return bar.split(' '); });
  /* 마디마다 앞 절반 / 뒤 절반의 화음 */
  var CHORDS = ('G G|Em Em|C C|D D|G G|Bm Bm|C D|G G|' + 'G G|Em Em|C C|D D|Em Em|C C|Am D|G G|' +
    'C C|G G|Am Am|Em Em|C C|Bm Bm|Am Am|D D|' + 'G G|Em Em|C C|D D|Em C|G G|Am D|G G').split('|').map(function (b) { return b.split(' '); });
  var TONES = { G: ['G2', 'D3', 'B3', 'D4'], Em: ['E2', 'B2', 'G3', 'B3'], C: ['C3', 'G2', 'E3', 'G3'], D: ['D3', 'A2', 'F#3', 'A3'], Bm: ['B2', 'F#2', 'D3', 'F#3'], Am: ['A2', 'E2', 'C4', 'E4'] };
  var STEP = 60 / 92 / 2, STEPS = MELODY.length * 8;

  /* ───── 악기 한 벌. ctx 는 실제 출력이든 OfflineAudioContext(점검용)든 상관없다 ───── */
  function createRig(ctx) {
    var volume = ctx.createGain(), comp = ctx.createDynamicsCompressor(), fx = ctx.createGain(), music = ctx.createGain();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.18;
    fx.connect(comp); music.connect(comp); comp.connect(volume); volume.connect(ctx.destination);
    fx.gain.value = FXGAIN; music.gain.value = MUSIC;

    var noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    function env(t, peak, attack, decay, out) {
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      g.connect(out); return g;
    }
    // 음 하나: type 파형, f0 → f1 로 미끄러짐
    function tone(out, t, type, f0, f1, peak, attack, decay) {
      var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
      o.connect(env(t, peak, attack, decay, out)); o.start(t); o.stop(t + attack + decay + 0.03);
    }
    function hiss(out, t, kind, freq, peak, decay) {
      var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = kind; b.frequency.value = freq;
      s.connect(b); b.connect(env(t, peak, 0.003, decay, out)); s.start(t, (t * 7.3) % 0.7); s.stop(t + decay + 0.04);
    }
    function bell(out, t, f, peak, decay) { // 오르골 소리
      tone(out, t, 'sine', f, f, peak, 0.004, decay);
      tone(out, t, 'sine', f * 2, f * 2, peak * 0.25, 0.003, decay * 0.5);
      tone(out, t, 'sine', f * 4.02, f * 4.02, peak * 0.1, 0.002, decay * 0.16);
    }

    var FX = {
      tap: function (t) { tone(fx, t, 'sine', 900, 700, 0.16, 0.003, 0.05); },
      pick: function (t) { tone(fx, t, 'triangle', 620, 930, 0.3, 0.004, 0.09); hiss(fx, t, 'bandpass', 2600, 0.1, 0.03); },
      place: function (t) { tone(fx, t, 'sine', 210, 110, 0.65, 0.003, 0.14); hiss(fx, t, 'bandpass', 1500, 0.35, 0.05); tone(fx, t + 0.05, 'triangle', 1180, 1180, 0.16, 0.003, 0.16); },
      remove: function (t) { tone(fx, t, 'triangle', 560, 270, 0.3, 0.004, 0.14); hiss(fx, t, 'bandpass', 1100, 0.14, 0.05); },
      hint: function (t) { bell(fx, t, hz('E5'), 0.24, 0.3); bell(fx, t + 0.11, hz('A5'), 0.24, 0.4); },
      warn: function (t) { tone(fx, t, 'triangle', 392, 392, 0.24, 0.006, 0.1); tone(fx, t + 0.15, 'triangle', 392, 392, 0.24, 0.006, 0.12); },
      run: function (t) { hiss(fx, t, 'lowpass', 900, 0.5, 0.07); tone(fx, t, 'sine', 170, 90, 0.5, 0.003, 0.1); tone(fx, t + 0.07, 'triangle', 130, 340, 0.24, 0.05, 0.3); },
      success: function (t) {
        ['G4', 'B4', 'D5', 'G5'].forEach(function (k, j) { bell(fx, t + j * 0.1, hz(k), 0.4, 0.55); });
        ['B4', 'D5', 'G5', 'B5'].forEach(function (k) { bell(fx, t + 0.46, hz(k), 0.26, 1.1); });
      },
      fail: function (t) { // 놀라지 않게 둥글고 낮은 두 음
        tone(fx, t, 'triangle', hz('D#4'), hz('D#4'), 0.42, 0.012, 0.22); tone(fx, t + 0.24, 'triangle', hz('A3'), hz('G#3'), 0.46, 0.012, 0.42);
        tone(fx, t + 0.24, 'sine', hz('A2'), hz('G#2'), 0.34, 0.012, 0.42);
      },
      stars: function (t, n) {
        ['D5', 'G5', 'B5'].slice(0, n).forEach(function (k, j) { bell(fx, t + j * 0.24, hz(k), 0.42, 0.7); hiss(fx, t + j * 0.24, 'highpass', 6000, 0.05, 0.12); });
      },
      title: function (t) {
        [['G4', 0], ['G4', 0.14], ['C5', 0.28], ['E5', 0.52], ['D5', 0.76]].forEach(function (k) { tone(fx, t + k[1], 'triangle', hz(k[0]), hz(k[0]), 0.38, 0.01, 0.26); bell(fx, t + k[1], hz(k[0]) * 2, 0.12, 0.3); });
        ['G4', 'B4', 'D5', 'G5'].forEach(function (k) { tone(fx, t + 1, 'triangle', hz(k), hz(k), 0.22, 0.02, 1.2); bell(fx, t + 1, hz(k) * 2, 0.08, 1.1); });
      }
    };

    // 기계 도는 소리: 1초짜리 무늬(낮은 울림 + 톱니 똑딱 8번)를 끊김 없이 되풀이한다. 정수 Hz 라 이음매가 맞는다
    var motorBuf = null;
    function motorPattern() {
      var R = ctx.sampleRate, b = ctx.createBuffer(1, R, R), d = b.getChannelData(0), P2 = Math.PI * 2, k, j;
      for (k = 0; k < R; k++) { var s = k / R; d[k] = (0.3 * Math.sin(P2 * 84 * s) + 0.2 * Math.sin(P2 * 126 * s) + 0.14 * Math.sin(P2 * 210 * s)) * (0.85 + 0.15 * Math.sin(P2 * 4 * s)); }
      for (j = 0; j < 8; j++) {
        var at = Math.floor(R * j / 8), amp = j % 2 ? 0.16 : 0.26, f = j % 2 ? 760 : 620;
        for (k = 0; k < R * 0.1; k++) { var u = k / R; d[at + k] += amp * Math.min(1, u * 1000) * Math.exp(-u * 90) * Math.sin(P2 * f * u); }
      }
      return b;
    }
    function motor(t) {
      motorBuf = motorBuf || motorPattern();
      var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = motorBuf; s.loop = true;
      s.playbackRate.setValueAtTime(0.5, t); s.playbackRate.setTargetAtTime(1, t, 0.25);
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(0.26, t, 0.12);
      s.connect(g); g.connect(fx); s.start(t);
      return {
        soften: function (at) { g.gain.setTargetAtTime(0.12, at, 0.5); }, // 결과가 나온 뒤에는 설명을 읽기 좋게 작게
        stop: function (at) { g.gain.setTargetAtTime(0, at, 0.09); s.playbackRate.setTargetAtTime(0.4, at, 0.2); s.stop(at + 0.9); }
      };
    }

    // 배경음악의 k 번째 8분음표
    function musicStep(k, t) {
      var bar = Math.floor(k / 8), at = k % 8, line = MELODY[bar], n = line[at], ch = TONES[CHORDS[bar][at < 4 ? 0 : 1]];
      if (n !== '-' && n !== '.') {
        var len = 1; while (at + len < 8 && line[at + len] === '-') len++;
        bell(music, t, hz(n), at === 0 ? 0.46 : 0.38, 0.45 + len * 0.22);
      }
      if (at === 0 || at === 4) { var f = hz(ch[at ? 1 : 0]); tone(music, t, 'triangle', f, f, 0.42, 0.012, 0.55); tone(music, t, 'sine', f * 2, f * 2, 0.1, 0.01, 0.3); }
      if (at % 2 === 1) { var c = hz(ch[at % 4 === 1 ? 2 : 3]) * 2; tone(music, t, 'sine', c, c, 0.1, 0.004, 0.24); hiss(music, t, 'highpass', 7000, 0.025, 0.03); }
      if (at === 2 || at === 6) tone(music, t, 'sine', 420, 300, 0.12, 0.002, 0.05); // 나무 망치 톡
    }

    return { volume: volume, fx: fx, music: music, FX: FX, motor: motor, musicStep: musicStep, STEP: STEP, STEPS: STEPS };
  }

  /* ───── 실제 출력 ───── */
  var ctx = null, rig = null, dead = false, timer = 0, step = 0, nextAt = 0, motorOn = null, lastFx = 0, log = [];
  function level(s) { return s.muted ? 0 : 0.8 * Math.pow(s.volume / 100, 1.5); }
  function glide(p, v, tau) { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, tau || 0.05); }
  function silent(s) { return s.muted || s.volume === 0 || (!s.music && !s.sfx); }

  // 브라우저는 누르기 전에는 소리를 막는다. 첫 누름에서 만들고, 멈춰 있으면 다시 깨운다
  function wake() {
    var s = settings.get();
    if (dead || document.hidden || silent(s)) return;
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { dead = true; return; }
        ctx = new AC(); rig = createRig(ctx); rig.volume.gain.value = level(s); sync();
      } catch (e) { dead = true; ctx = null; console.warn('소리를 쓸 수 없어요.', e); return; }
    }
    if (ctx.state !== 'running') resume();
  }
  function resume() { try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); return p; } catch (e) { return null; } }
  function sync() {
    if (!ctx) return;
    var s = settings.get();
    glide(rig.volume.gain, level(s)); glide(rig.fx.gain, s.sfx ? FXGAIN : 0); glide(rig.music.gain, s.music ? MUSIC : 0, 0.25);
    var want = s.music && !s.muted && s.volume > 0;
    if (want && !timer) { nextAt = ctx.currentTime + 0.15; timer = setInterval(schedule, 120); schedule(); }
    else if (!want && timer) { clearInterval(timer); timer = 0; }
  }
  // 앞으로 0.6초 안에 울릴 음만 미리 걸어 둔다. 끝까지 가면 박자를 이어서 처음으로 돌아간다
  function schedule() {
    if (ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.6) { rig.musicStep(step, nextAt); step = (step + 1) % STEPS; nextAt += STEP; }
  }
  function duck(sec) { // 정답·오답 소리가 잘 들리게 음악을 잠깐 줄인다
    if (!settings.get().music) return;
    glide(rig.music.gain, MUSIC * 0.3, 0.04); rig.music.gain.setTargetAtTime(MUSIC, ctx.currentTime + sec, 0.4);
  }

  function play(name, arg, delay) {
    lastFx = performance.now();
    var t0 = lastFx, entry = { name: name, at: Math.round(t0), played: false }; log.push(entry); if (log.length > 200) log.shift();
    var s = settings.get();
    if (!s.sfx || silent(s)) return;
    wake(); if (!ctx) return;
    function go() {
      try {
        if (name === 'success' || name === 'fail' || name === 'stars') duck(1.2); else if (name === 'title') duck(3);
        rig.FX[name](ctx.currentTime + 0.01 + (delay || 0), arg); entry.played = true;
      } catch (e) { console.warn(e); }
    }
    if (ctx.state === 'running') go();
    else { var p = resume(); if (p && p.then) p.then(function () { if (performance.now() - t0 < 400) go(); }, function () {}); } // 늦게 깨어나면 밀린 소리는 내지 않는다
  }
  function motorStart() { motorStop(); if (!ctx) return; try { motorOn = rig.motor(ctx.currentTime + 0.12); } catch (e) { console.warn(e); } }
  function motorStop() { if (!motorOn) return; try { motorOn.stop(ctx.currentTime); } catch (e) { console.warn(e); } motorOn = null; }

  G507.onEvent(function (type, d) {
    if (type === 'run') { play('run'); motorStart(); }
    else if (type === 'stop') motorStop();
    else if (type === 'success') { play('success'); if (motorOn) motorOn.soften(ctx.currentTime); }
    else if (type === 'fail') { play('fail'); if (d.stuck) motorStop(); else if (motorOn) motorOn.soften(ctx.currentTime); }
    else if (type === 'stars') play('stars', d.n);
    else if (type === 'title') play('title', null, 1.1);
    else if (type === 'reset') play('remove');
    else if (/^(pick|place|remove|hint|warn|tap)$/.test(type)) play(type);
  });

  ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(function (k) { window.addEventListener(k, wake, { capture: true, passive: true }); });
  // 보통 단추: 그 누름으로 다른 효과음이 이미 났으면 겹쳐 내지 않는다
  var clickAt = 0;
  window.addEventListener('click', function () { clickAt = performance.now(); }, true);
  window.addEventListener('click', function (e) {
    if (lastFx >= clickAt || !e.target || !e.target.closest || !e.target.closest('button, a[href]')) return;
    play('tap');
  });
  window.addEventListener('g507-settings', function () { sync(); if (ctx) wake(); });
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* 무시 */ } } else wake();
  });

  G507.sound = {
    play: play, createRig: createRig, log: log,
    state: function () {
      return { ctx: ctx ? ctx.state : dead ? 'unavailable' : 'none', music: !!timer, motor: !!motorOn, step: step,
        gains: rig ? { volume: rig.volume.gain.value, fx: rig.fx.gain.value, music: rig.music.gain.value } : null };
    }
  };
})(window.G507);
