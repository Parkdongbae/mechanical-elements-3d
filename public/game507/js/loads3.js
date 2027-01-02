/* 기계공방 507 — 추가 부하 묶음 3: 물·불·증기·종·승강·차량. 340×300, 바닥 y=300, 기본 입력 높이 y=150
 * 판정은 engine.js 의 공통 need 검사(레벨의 need 로 덮어쓰기 가능)만 쓴다. */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function add(d) { G.registerLoad(d); }
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름
  function goal(c, x, y, r) { var d = c.need && c.need.dir; if (d) K.rotArrow(c.g, x, y, r, d > 0 ? -62 : -118, 52 * d, C.green, true); }
  function n1(v) { return v.toFixed(1); }
  function show(n, v) { n.setAttribute('opacity', K.clamp(v, 0, 1).toFixed(2)); }
  // 작게 잡은 글씨(.eng-label 의 글자 크기를 덮어쓴다)
  function word(p, x, y, text, size, fill) { var n = K.label(p, x, y, text, fill ? { fill: fill } : {}); n.setAttribute('style', 'font-size:' + size + 'px'); return n; }
  // 되돌아오는 실패(leak): 올라갔다가 도로 내려오기를 반복. 0→0.55→0
  function back(t) { var u = K.mod(t, 2.2) / 2.2; return 0.55 * (u < 0.5 ? K.ease(u * 2) : 1 - K.ease(u * 2 - 1)); }
  function falling(t) { return K.mod(t, 2.2) >= 1.1; }

  add({ id: 'water_tank', name: '물탱크', looks: { roof: '옥상 물탱크', low: '물탱크' }, need: { kind: 'flow', dir: 1, traits: ['held'] }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g0 = c.g, i, TOP = 52, BOT = 152, low = lookOf(c) === 'low';
      // low: 압력 없이 물을 흘려보내는 장치(나사 펌프)용. 탱크가 물 나오는 곳보다 아래에 있어 물이 흘러 내려간다
      var g = low ? K.group(g0, 0, 122) : g0;
      if (low) { K.rect(g0, 112, 290, 200, 12, '#9c7a4f', 4); K.rect(g, 150, 166, 16, 4, C.woodD); K.rect(g, 258, 166, 16, 4, C.woodD); }
      else if (lookOf(c) === 'roof') { // 건물 옥상 위의 탱크
        K.rect(g, 108, 176, 216, 124, '#d98f74');
        for (i = 0; i < 8; i++) K.rect(g, 122 + (i % 4) * 50, i < 4 ? 226 : 266, 34, 26, '#cfeaf7', 2, { 'stroke-width': 2 });
        K.rect(g, 100, 166, 232, 14, C.steel, 3);
      } else {
        K.path(g, 'M150 166L126 298M274 166L298 298', 'none', { 'stroke-width': 13, stroke: C.woodD });
        K.path(g, 'M143 202L288 252M281 202L136 252M136 252H288M143 202H281', 'none', { 'stroke-width': 4, stroke: C.woodD });
      }
      K.rect(g, 132, 154, 160, 14, C.wood, 3);
      K.rect(g, 142, TOP - 4, 140, BOT - TOP + 6, '#eef7fb', 6);
      var water = K.rect(g, 145, BOT, 134, 0, C.water, 0, { stroke: 'none' }), wave = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3.5 });
      var duck = K.group(g); K.path(duck, 'M-18 -8Q-20 6 0 6Q20 6 20 -9Q10 -3 4 -9Q8 -26 -6 -26Q-18 -24 -14 -13L-24 -12Z', '#ffd84d', { 'stroke-width': 2 }); K.circle(duck, -8, -19, 2, C.ink, { stroke: 'none' }); K.path(duck, 'M-15 -19L-27 -17L-15 -13Z', C.fire, { 'stroke-width': 1.5 });
      K.rect(g, 142, TOP - 4, 140, BOT - TOP + 6, 'none', 6, { 'stroke-width': 4 });
      K.path(g, 'M142 86H154M142 118H154M268 86H282M268 118H282', 'none', { 'stroke-width': 3 });
      var flow = K.pipe(g0, low ? 'M20 150H182Q194 150 194 162V172' : 'M20 150H62Q74 150 74 138V34Q74 22 86 22H182Q194 22 194 34V50', { w: 22 });
      var pour = K.path(g, '', 'none', { stroke: C.water, 'stroke-width': 10 });
      var tag = K.group(g0, 0, low ? -76 : 0); K.rect(tag, 170, 184, 86, 32, C.paper, 8, { 'stroke-width': 2 }); var pct = word(tag, 213, 207, '0%', 18);
      var full = word(g0, 300, low ? 128 : 30, '가득!', 22, '#2e9e5b');
      var up = low ? K.arrow(g0, 50, 124, 104, 124, C.green, true) : K.arrow(g, 46, 112, 46, 62, C.green, true), dn = low ? K.arrow(g0, 104, 124, 50, 124, C.bad) : K.arrow(g, 46, 62, 46, 112, C.bad);
      var spill = K.particles(g, 8, C.water, 4, function (u, i) { var k = i % 2 ? 1 : -1; return [212 + k * (70 + 34 * u), 50 - 22 * u + 120 * u * u]; }, 1.2);
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', lv = 0, x = s.in, leak = s.show === 'leak', down = false;
        if (run && s.ok) lv = K.clamp(Math.abs(s.in) / 380, 0, 1);
        else if (leak) { lv = back(t); down = falling(t); x = lv * 420; }
        else if (run && s.show === 'reverse') { lv = Math.max(0, 0.45 - Math.abs(s.in) / 500); down = true; }
        var y = BOT - 92 * lv, w = 'M145 ' + n1(y), k;
        K.set(water, { y: n1(y), height: n1(BOT - y) });
        for (k = 0; k < 6; k++) w += 'q11 ' + n1(Math.sin(s.in / 14 + k * 2) * 4) + ' 22.3 0';
        wave.setAttribute('d', w); show(wave, lv > 0.01 ? 1 : 0);
        K.place(duck, 238 + Math.sin(s.in / 60) * 16, y - 3 + Math.sin(s.in / 17) * 1.5);
        flow(x);
        var pouring = run && !down && Math.abs(s.in) > 2 && (s.ok || leak);
        pour.setAttribute('d', pouring ? 'M194 52Q' + n1(194 + Math.sin(x / 9) * 2) + ' ' + n1((52 + y) / 2) + ' 194 ' + n1(Math.max(56, y)) : '');
        pct.textContent = Math.round(lv * 100) + '%';
        show(full, lv > 0.98 ? 1 : 0); spill(t, lv > 0.98 && s.ok);
        show(up, run && !down && (s.ok || leak) ? 1 : c.need.dir && !run ? 0.6 : 0); show(dn, run && down ? 1 : 0);
      } };
    } });

  add({ id: 'fountain', name: '분수', need: { kind: 'flow', speedMin: 8 }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 188, Y = 232;
      var bow = K.group(g);[C.red, C.brass, '#7fbf6a', '#4a8fd0'].forEach(function (col, i) { var r = 128 - i * 8; K.path(bow, 'M' + (X - r) + ' 190A' + r + ' ' + r + ' 0 0 1 ' + (X + r) + ' 190', 'none', { stroke: col, 'stroke-width': 7, opacity: 0.55 }); });
      var flow = K.pipe(g, 'M20 150H34Q46 150 46 162V280Q46 290 58 290H' + X + 'V270', { w: 20 });
      var jets = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: C.water, 'stroke-linecap': 'round' }); });
      var glint = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '8 14' });
      K.rect(g, X - 10, Y, 20, 30, C.stone, 2); K.ellipse(g, X, Y, 17, 6, C.stoneD);
      var drops = []; for (i = 0; i < 22; i++) drops.push(K.circle(g, 0, 0, 3.6, C.water, { 'stroke-width': 1, opacity: 0 }));
      K.path(g, 'M' + (X - 108) + ' 256H' + (X + 108) + 'L' + (X + 94) + ' 298H' + (X - 94) + 'Z', C.stone);
      K.ellipse(g, X, 256, 108, 13, C.waterL); K.rect(g, X - 10, Y + 2, 20, 26, C.stone, 0); K.ellipse(g, X, Y + 2, 16, 5, C.stoneD);
      var rings = [0, 1].map(function () { return K.ellipse(g, X, 256, 10, 2, 'none', { stroke: '#fff', 'stroke-width': 2.5, opacity: 0 }); });
      var kid = K.group(g); K.person(kid, 0, 0, C.brass, 0.5); var wow = word(g, 318, 200, '와!', 20, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', sp = a ? a.speed : 1, on = run && (s.ok || s.show === 'slow'), ramp = K.clamp(Math.abs(s.in) / 120, 0, 1);
        var H = on ? K.clamp(sp * 20, 18, 185) * ramp : 0, y = Y - H, ph = s.in / 190, wob = Math.sin(s.in / 23) * 3;
        flow(s.in);
        jets[0].setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'V' + n1(y - wob) : ''); jets[0].setAttribute('stroke-width', 11);
        [1, 2].forEach(function (k) { var q = k === 1 ? -1 : 1; jets[k].setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'Q' + (X + q * 42) + ' ' + n1(y - 6 + wob) + ' ' + (X + q * 86) + ' 254' : ''); jets[k].setAttribute('stroke-width', 5); });
        glint.setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'V' + n1(y) : ''); glint.setAttribute('stroke-dashoffset', n1(s.in));
        drops.forEach(function (n, i) { var u = K.mod(ph + i / 22, 1), q = i % 2 ? 1 : -1, w = 20 + (i * 7 % 30); K.set(n, { cx: n1(X + q * w * u), cy: n1(y - wob - 12 * Math.sin(u * PI) + (252 - y) * u * u), opacity: H > 30 ? 1 : 0 }); });
        rings.forEach(function (n, i) { var u = K.mod(ph * 2 + i / 2, 1); K.set(n, { rx: n1(20 + 80 * u), ry: n1(3 + 8 * u), opacity: H > 5 ? n1(1 - u) : 0 }); });
        var happy = s.ok && H > 120; show(bow, happy ? (H - 120) / 40 : 0); show(wow, happy ? 1 : 0);
        K.place(kid, 318, 298 - (happy ? Math.abs(Math.sin(t * 7)) * 8 : 0));
      } };
    } });

  add({ id: 'forge_fire', name: '대장간 화로', need: { kind: 'flow' }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 160;
      K.path(g, 'M92 120V24H228V120L196 74H124Z', C.stoneD); K.rect(g, 134, 4, 52, 22, C.stoneD, 2);
      var glow = K.ellipse(g, X, 178, 100, 78, '#ffc34d', { stroke: 'none', opacity: 0 });
      K.rect(g, 66, 208, 188, 92, '#c9785c', 4); for (i = 0; i < 4; i++) K.path(g, 'M66 ' + (230 + i * 20) + 'H254M' + (96 + (i % 2) * 30) + ' ' + (230 + i * 20) + 'v20M' + (170 + (i % 2) * 30) + ' ' + (230 + i * 20) + 'v20', 'none', { 'stroke-width': 1.8, opacity: 0.5 });
      K.rect(g, 132, 258, 56, 42, '#3b2a22', 22);
      var fl = [[-44, 0.72], [44, 0.68], [-18, 0.95], [22, 0.9], [2, 1.15]].map(function (q, i) { var n = K.group(g); K.path(n, 'M0 0C-30 -8 -26 -38 -6 -74C-6 -50 22 -52 20 -24C28 -30 28 -40 26 -44C40 -20 30 -4 0 0Z', i < 2 ? '#e2604a' : C.fire, { 'stroke-width': 2 }); K.path(n, 'M0 -2C-14 -6 -12 -22 0 -42C2 -28 16 -24 10 -10Z', '#ffd24d', { stroke: 'none' }); return { n: n, x: q[0], k: q[1] }; });
      K.path(g, 'M72 198H248L236 214H84Z', '#4a5560'); var coals = []; for (i = 0; i < 12; i++) coals.push(K.circle(g, 92 + i * 12.6, 197 - (i % 3) * 5, 10, '#57504c', { 'stroke-width': 2 }));
      var flow = K.pipe(g, 'M20 150H30Q42 150 42 162V184Q42 196 54 196H78', { w: 18, fluid: '#e6f4ff', mark: '#6aa9d6' }); K.path(g, 'M74 184L94 190V202L74 208Z', C.steelD);
      var puffs = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 }); });
      // 집게에 물린 쇠막대: 바람이 셀수록 벌겋게 달아오른다
      var iron = K.path(g, 'M150 184L258 178L259 190L151 196Z', '#6d7780'); K.path(g, 'M252 180L292 196M252 190L292 208', 'none', { 'stroke-width': 5 });
      K.person(g, 310, 300, C.teal, 0.92); K.arm(g, 298, 200, 22, -1)(290, 201);
      var sparks = K.particles(g, 16, '#ffb020', 3.2, function (u, i) { return [X + Math.sin(i * 2.4) * (24 + 46 * u), 170 - (60 + (i * 17 % 60)) * u]; }, 1.4);
      return { update: function (t, a, o, s) {
        var on = s.mode === 'run' && s.ok, x = Math.abs(s.in), puff = on ? Math.pow(0.5 - 0.5 * Math.cos(s.in / 22), 2) : 0, heat = on ? K.clamp(x / 500, 0, 1) : 0;
        flow(s.in);
        fl.forEach(function (f, i) { var k = f.k * (0.3 + heat * 0.35 + puff * 0.75), w = 1 + Math.sin(s.in / 15 + i * 2) * 0.08 + Math.sin(t * 5 + i) * 0.03; f.n.setAttribute('transform', 'translate(' + (X + f.x) + ' 196) skewX(' + n1(Math.sin(t * 4 + i * 2) * 5 - puff * 8) + ') scale(' + n1(0.8 + puff * 0.35 + heat * 0.15) + ' ' + Math.max(0.15, k * w).toFixed(2) + ')'); });
        coals.forEach(function (n, i) { n.setAttribute('fill', heat + puff > 0.9 && i % 3 === 0 ? '#ffd24d' : puff > 0.35 || i % 2 === 0 ? (heat > 0.3 ? '#f08a2c' : '#b4502f') : '#57504c'); });
        show(glow, heat * 0.18 + puff * 0.3);
        iron.setAttribute('fill', heat > 0.8 ? '#ffd24d' : heat > 0.55 ? '#ff9a2e' : heat > 0.25 ? '#e2604a' : '#6d7780');
        puffs.forEach(function (n, i) { var u = K.mod(s.in / 60 + i / 3, 1), px = 96 + 36 * u; n.setAttribute('d', 'M' + n1(px) + ' ' + (188 + i * 7) + 'q6 -5 12 0'); show(n, on ? 0.3 + puff : 0); });
        sparks(t, on && puff > 0.45);
      } };
    } });

  add({ id: 'whistle', name: '증기 기적', need: { kind: 'steam' }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 176;
      K.rect(g, X - 40, 272, 80, 28, C.stoneD, 3);
      var flow = K.pipe(g, 'M20 150H80Q92 150 92 162V226Q92 238 104 238H' + (X - 12) + 'Q' + X + ' 238 ' + X + ' 226V150', { w: 26, fluid: C.steam, mark: C.steelD });
      K.rect(g, X - 9, 238, 18, 36, C.steelD);
      var w = K.group(g); K.rect(w, X - 18, 138, 36, 14, C.brassD, 3); K.rect(w, X - 9, 124, 18, 16, C.brass); K.rect(w, X - 30, 112, 60, 13, C.brass, 5); K.rect(w, X - 22, 103, 44, 9, '#3b2a22');
      K.path(w, 'M' + (X - 26) + ' 103V48Q' + X + ' 24 ' + (X + 26) + ' 48V103Z', C.brass); K.path(w, 'M' + (X - 15) + ' 96V52', 'none', { stroke: '#fff3c4', 'stroke-width': 6 }); K.circle(w, X, 32, 7, C.brassD);
      K.circle(g, 92, 204, 24, C.paper, { 'stroke-width': 4 }); K.path(g, 'M' + 92 + ' 204m-15 6a16 16 0 0 1 7 -20', 'none', { stroke: '#2e9e5b', 'stroke-width': 4 }); K.path(g, 'M101 190a16 16 0 0 1 7 19', 'none', { stroke: C.bad, 'stroke-width': 4 });
      var needle = K.path(g, 'M0 3L0 -18', 'none', { 'stroke-width': 3.5, stroke: C.red });
      var steam = []; for (i = 0; i < 14; i++) steam.push(K.circle(g, 0, 0, 10, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var waves = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: C.fire, 'stroke-width': 4 }); });
      var note = K.group(g); [[56, 56], [288, 92]].forEach(function (q) { K.path(note, 'M' + (q[0] + 9) + ' ' + q[1] + 'v-28l14 6', 'none', { 'stroke-width': 4 }); K.ellipse(note, q[0] + 2, q[1], 8, 6, C.ink); });
      var cry = word(g, 278, 40, '삐—익!', 26, '#2e9e5b');
      K.person(g, 286, 300, C.red, 0.9); var h1 = K.arm(g, 269, 198, 26, -1), h2 = K.arm(g, 303, 198, 26);
      var leak = []; for (i = 0; i < 9; i++) leak.push(K.circle(g, 0, 0, 7, '#fff', { stroke: C.bad, 'stroke-width': 1.5, opacity: 0 }));
      var danger = word(g, 84, 100, '위험!', 22, '#d23f31');
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', on = run && s.ok, bad = run && s.show === 'leak', x = s.in, ramp = K.clamp(Math.abs(x) / 90, 0, 1);
        flow(x);
        K.place(w, on ? Math.sin(x * 0.9) * 2 * ramp : 0, 0);
        K.place(needle, 92, 204, -1.9 + (on ? 2.2 * ramp : bad ? 3.6 * ramp + Math.sin(t * 30) * 0.25 : 0));
        steam.forEach(function (n, i) { var u = K.mod(x / 130 + i / 14, 1), q = i % 2 ? 1 : -1; K.set(n, { cx: n1(X + q * (24 + 86 * u)), cy: n1(106 - 62 * u + (i % 3) * 7 * u), r: n1(5 + 13 * u), opacity: on ? n1((1 - u) * ramp) : 0 }); });
        waves.forEach(function (n, i) { var u = K.mod(x / 80 + i / 3, 1), r = 30 + 58 * u, yy = 44 - r * 0.15; n.setAttribute('d', 'M' + n1(X - r * 0.62) + ' ' + n1(yy) + 'Q' + X + ' ' + n1(yy - r * 0.55) + ' ' + n1(X + r * 0.62) + ' ' + n1(yy)); show(n, on ? (1 - u) * ramp : 0); });
        show(note, on ? ramp : 0); note.setAttribute('transform', 'translate(0 ' + n1(Math.sin(x / 25) * 7) + ')'); show(cry, on && ramp > 0.5 ? 1 : 0);
        if (on && ramp > 0.5) { h1(264, 166); h2(308, 166); } else { h1(262, 248); h2(310, 248); }
        leak.forEach(function (n, i) { var u = K.mod(t * 1.5 + i / 9, 1), q = i % 3 - 1; K.set(n, { cx: n1(92 - 20 - 46 * u + q * 8), cy: n1(160 - 20 * q * u - 14 * u), r: n1(4 + 9 * u), opacity: bad ? n1(1 - u) : 0 }); });
        show(danger, bad ? 0.6 + 0.4 * Math.sin(t * 12) : 0);
      } };
    } });

  add({ id: 'bell', name: '종', need: { kind: ['lin', 'recip'], axis: 'v' }, travel: 56, ports: { in: { x: 34, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 204, PY = 74;
      K.rect(g, 100, 34, 18, 266, C.wood, 2); K.rect(g, 290, 34, 18, 266, C.wood, 2); K.rect(g, 90, 22, 228, 18, C.woodD, 4); K.path(g, 'M78 24L204 2L330 24Z', C.red);
      K.rect(g, 80, 292, 248, 8, C.stone);
      K.pulley(g, { x: 54, y: 42, r: 14, fill: C.steel, dark: C.steelD }); K.path(g, 'M54 42L100 42', 'none', { 'stroke-width': 7, stroke: C.woodD });
      var rp = K.rope(g);
      var bell = K.group(g); K.path(bell, 'M-14 24C-50 30 -42 92 -66 118H66C42 92 50 30 14 24Z', C.brass); K.rect(bell, -72, 116, 144, 14, C.brassD, 7); K.path(bell, 'M-28 46Q-36 78 -42 100', 'none', { stroke: '#fff3c4', 'stroke-width': 7 }); K.rect(bell, -8, 4, 16, 22, C.steelD, 3);
      var clap = K.group(g); K.path(clap, 'M0 0V92', 'none', { 'stroke-width': 6 }); K.circle(clap, 0, 100, 13, C.steelD);
      var wheel = K.group(g); K.circle(wheel, 0, 0, 30, C.wood); K.circle(wheel, 0, 0, 22, 'none', { 'stroke-width': 1.5 }); K.path(wheel, 'M-30 0H30M0 -30V30', 'none', { 'stroke-width': 4 }); K.hub(wheel, 8);
      var knob = K.circle(g, 34, 150, 9, C.red);
      var waves = [0, 1, 2, 3].map(function () { return K.path(g, '', 'none', { stroke: C.fire, 'stroke-width': 4 }); });
      var ding = word(g, 154, 270, '댕—!', 26, '#2e9e5b'), dong = word(g, 256, 270, '댕—!', 26, '#2e9e5b');
      var birds = [0, 1, 2].map(function () { return K.path(g, '', 'none', { 'stroke-width': 3 }); });
      var cur = 0;
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', on = run && s.ok, recip = a && a.kind === 'recip', x = K.clamp(s.in, -56, 56), ang = 0, ring = 0, sp = a ? a.speed : 1;
        if (recip) { ang = x / 28 * 0.48; ring = on && Math.abs(x) > 3 ? 1 : 0; }
        else { // 줄을 한 번 당기면 종이 여러 번 흔들린다. 흔들리는 빠르기는 신호 빠르기를 따른다
          if (t === 0) cur = 0;
          var pull = K.clamp(Math.abs(x) / 30, 0, 1); cur = on ? Math.max(cur, pull) : run ? pull * 0.4 : 0;
          ang = on ? Math.sin(t * (3.6 + Math.min(sp, 4) * 0.8)) * 0.48 * cur : x / 56 * 0.3; ring = on && cur > 0.4 ? 1 : 0;
        }
        var ky = 150 - x;
        K.set(knob, { cy: n1(ky) }); rp('M34 ' + n1(ky) + 'L40 42A14 14 0 0 1 54 28L' + PX + ' ' + (PY - 30));
        K.place(wheel, PX, PY, ang); K.place(bell, PX, PY, ang); K.place(clap, PX, PY + 22, ring ? K.clamp(ang * 2, -0.62, 0.62) : ang);
        var hit = ring ? K.clamp((Math.abs(ang) - 0.2) / 0.2, 0, 1) : 0, side = ang > 0 ? -1 : 1;
        waves.forEach(function (n, i) { var q = i < 2 ? -1 : 1, r = 84 + (i % 2) * 20; n.setAttribute('d', 'M' + (PX + q * r) + ' 140q' + q * 14 + ' 24 0 48'); show(n, hit * (q === side ? 1 : 0.25)); });
        show(ding, side < 0 ? hit : 0); show(dong, side > 0 ? hit : 0);
        birds.forEach(function (n, i) { var u = on ? K.clamp(t / 4 - i * 0.12, 0, 1) : 0, bx = 250 + i * 16 + 60 * u, by = 20 - i * 2 - 8 * u + i * 6, w = on ? Math.sin(t * 14 + i) * 6 : 3; n.setAttribute('d', 'M' + n1(bx - 9) + ' ' + n1(by - w) + 'Q' + n1(bx - 4) + ' ' + n1(by - 5) + ' ' + n1(bx) + ' ' + n1(by) + 'Q' + n1(bx + 4) + ' ' + n1(by - 5) + ' ' + n1(bx + 9) + ' ' + n1(by - w)); show(n, on ? 1 - Math.max(0, u - 0.8) * 5 : 0); });
      } };
    } });

  add({ id: 'elevator', name: '승강기', looks: { mine: '광산 승강기', cargo: '화물 승강기' }, need: { kind: 'lin', dir: 1, forceMin: 2, traits: ['held'] }, travel: 130, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, r = 17, PXL = 46, TOP = 36, X = 246, Y0 = 188, look = lookOf(c), mine = look === 'mine';
      var FL = mine ? ['지하2', '지하1', '지상'] : ['1층', '2층', '3층'];
      if (mine) { // 땅속 갱도: 흙과 돌, 버팀목
        K.path(g, 'M160 64L190 52H302L338 66V300H160L172 250L156 200L170 150L154 104Z', '#a8876a');
        [[172, 120], [176, 230], [322, 96], [318, 272], [180, 282]].forEach(function (q) { K.ellipse(g, q[0], q[1], 9, 6, C.stone, { 'stroke-width': 2 }); });
      }
      K.rect(g, 190, 24, 112, 276, mine ? '#5f4a3a' : '#dfe8ee', 2);
      if (mine) K.path(g, 'M190 100H302M190 176H302', 'none', { stroke: C.woodD, 'stroke-width': 7 }); K.path(g, 'M200 24V300M292 24V300', 'none', { 'stroke-width': 3, stroke: C.steelD });
      [294, 229, 164].forEach(function (y, i) { K.rect(g, 302, y, 36, 10, C.stone, 1); word(g, 320, y - 8, FL[i], mine ? 13 : 16); });
      K.rect(g, 14, 6, 310, 12, C.steelD, 3);
      var bar = K.rod(g, { w: 12 }), ps = [K.pulley(g, { x: PXL, y: 150 - r, r: r - 3 }), K.pulley(g, { x: PXL, y: TOP, r: r - 3 }), K.pulley(g, { x: X - r, y: TOP, r: r - 3 })];
      var rp = K.rope(g), lug = K.circle(g, 0, 0, 5, C.red, { 'stroke-width': 2 });
      var car = K.group(g); K.rect(car, -40, 14, 80, 98, C.brass, 6); K.rect(car, -30, 30, 60, 70, '#fff8e6', 3, { 'stroke-width': 2 }); K.rect(car, -12, 2, 24, 14, C.brassD, 3);
      var who = K.group(car);
      if (look === 'cargo') { // 짐 상자
        [[-27, 72, 28, 28], [1, 74, 26, 26], [-14, 46, 28, 26]].forEach(function (q) { K.rect(who, q[0], q[1], q[2], q[3], C.wood, 2, { 'stroke-width': 2 }); K.path(who, 'M' + q[0] + ' ' + (q[1] + 9) + 'h' + q[2] + 'M' + (q[0] + q[2] / 2) + ' ' + q[1] + 'v9', 'none', { stroke: C.woodD, 'stroke-width': 2 }); });
      } else if (mine) { // 안전모를 쓴 광부들
        [[-13, C.teal], [13, '#4a8fd0']].forEach(function (q) { K.person(who, q[0], 100, q[1], 0.38); K.path(who, 'M' + (q[0] - 10) + ' 42Q' + (q[0] - 10) + ' 30 ' + q[0] + ' 30Q' + (q[0] + 10) + ' 30 ' + (q[0] + 10) + ' 42Z', C.brass, { 'stroke-width': 2 }); K.circle(who, q[0], 36, 3, '#fff', { 'stroke-width': 1.5 }); });
      } else K.person(who, -2, 100, C.teal, 0.4);
      var hand = K.path(car, '', 'none', { stroke: C.skin, 'stroke-width': 6 });
      K.rect(car, -30, 30, 60, 70, 'none', 3, { 'stroke-width': 2 }); var doorL = K.rect(car, -30, 30, 14, 70, C.tealL, 1, { 'stroke-width': 2, 'fill-opacity': 0.5 }), doorR = K.rect(car, 16, 30, 14, 70, C.tealL, 1, { 'stroke-width': 2, 'fill-opacity': 0.5 });
      var disp = K.group(g); K.rect(disp, 100, 44, 76, 44, C.ink, 8); var num = word(disp, 138, 75, FL[0], mine ? 20 : 24);
      var arr = K.arrow(g, 138, 140, 138, 102, C.green, true), down = K.arrow(g, 138, 102, 138, 140, C.bad);
      var ding = word(g, 120, 260, '띵! 도착', 22, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var x = PXL + 14 + s.in, up = 130 * s.p, y = Y0 - up, run = s.mode === 'run';
        bar(20 + s.in - 12, 150, x + 4, 150); K.set(lug, { cx: n1(x), cy: 150 });
        rp('M' + n1(x) + ' 150H' + PXL + 'A' + r + ' ' + r + ' 0 0 1 ' + (PXL - r) + ' ' + (150 - r) + 'V' + TOP + 'A' + r + ' ' + r + ' 0 0 1 ' + PXL + ' ' + (TOP - r) + 'H' + (X - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + X + ' ' + TOP + 'V' + n1(y + 4));
        ps.forEach(function (q) { q.turn(up / r); });
        K.place(car, X, y);
        var arrived = s.ok && s.p > 0.96, gap = arrived ? 1 : K.clamp(1 - s.p * 5, 0, 1); // 문: 아래층에서 타고, 도착하면 열린다
        K.set(doorL, { x: -30, width: n1(30 - 20 * gap) }); K.set(doorR, { x: n1(20 * gap), width: n1(30 - 20 * gap) });
        hand.setAttribute('d', arrived && look !== 'cargo' ? 'M4 66L12 58L' + n1(14 + 5 * Math.sin(t * 12)) + ' 46' : '');
        var slip = s.show === 'leak' && falling(t);
        num.textContent = FL[s.p > 0.75 ? 2 : s.p > 0.3 ? 1 : 0]; num.style.fill = '#ffd24d'; num.style.stroke = 'none';
        show(arr, run && !slip && (s.ok || s.show === 'leak') ? 1 : !run ? 0.6 : 0); show(down, slip || s.show === 'reverse' ? 1 : 0); show(ding, arrived ? 1 : 0);
      } };
    } });

  add({ id: 'jack_car', name: '자동차 잭', need: { kind: 'lin', dir: 1, forceMin: 3, traits: ['held'] }, travel: 66, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, JX = 112, AX = 288, BASE = 280;
      K.rect(g, 0, 296, 340, 4, C.stoneD, 0, { stroke: 'none' });
      // 작은 실린더(가로)로 밀면 기름이 관을 따라 큰 실린더(세로)의 피스톤을 밀어 올린다
      var pipe = K.pipe(g, 'M76 150H92Q102 150 102 160V278Q102 288 108 288H' + JX, { w: 14, fluid: C.brass, mark: '#fff6d0' });
      var post = K.rect(g, JX - 7, 272, 14, 10, C.steel, 2), head = K.rect(g, JX - 15, 266, 30, 9, C.red, 3);
      K.rect(g, JX - 16, BASE, 32, 17, C.red, 4);
      var car = K.group(g);
      // 자동차: 원점 = 뒷바퀴 중심, 앞(왼쪽)이 잭에 걸친다
      K.path(car, 'M-178 -6V-38Q-178 -50 -162 -52L-128 -56L-100 -88Q-94 -96 -82 -96H-22Q-10 -96 -2 -86L18 -58Q40 -54 40 -38V-6H26A28 28 0 0 0 -28 -6H-112A28 28 0 0 0 -166 -6Z', '#4a8fd0');
      K.path(car, 'M-116 -58L-94 -84H-64V-58ZM-52 -84H-22L-4 -58H-52Z', '#cfeaf7', { 'stroke-width': 2 });
      K.circle(car, -170, -34, 7, '#ffe08a'); K.path(car, 'M-54 -50V-12M-46 -40h12', 'none', { 'stroke-width': 2 });
      [-139, 0].forEach(function (x) { var w = K.group(car, x, 0); K.circle(w, 0, 0, 24, '#3b4652'); K.circle(w, 0, 0, 11, C.steel); K.path(w, 'M-11 0H11M0 -11V11', 'none', { 'stroke-width': 2 }); });
      K.rect(g, 38, 134, 40, 32, C.red, 5);
      var bar = K.rod(g, { w: 12 }), pist = K.rect(g, 0, 137, 8, 26, C.steelD, 2);
      K.person(g, 56, 296, C.teal, 0.7);
      var mark = K.group(g); K.arrow(mark, 18, 252, 18, 204, C.green, true);
      var down = K.arrow(g, 18, 204, 18, 252, C.bad);
      var ok = word(g, 208, 40, '번쩍 들었다!', 22, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var rise = 66 * s.p, x = K.clamp(s.in, -10, 66) * 0.32, run = s.mode === 'run';
        // 막대: 작은 실린더 속 피스톤을 민다
        bar(8 + x, 150, 42 + x, 150); K.set(pist, { x: n1(42 + x) }); pipe(s.in * 3 * (s.p < 0 ? -1 : 1));
        var headY = 266 - rise;
        K.set(head, { y: n1(headY) }); K.set(post, { y: n1(headY + 6), height: n1(BASE - headY - 4) }); // 피스톤 기둥
        // 차는 뒷바퀴를 축으로 기울어 앞이 들린다: 차 바닥(y=-6)이 잭 머리 위에 닿는다
        var dx = AX - JX, q = Math.asin(K.clamp((266 - headY) / dx, 0, 0.6));
        K.place(car, AX, 272, q);
        var fell = s.show === 'leak' && falling(t);
        show(mark, run && !fell && (s.ok || s.show === 'leak') ? 1 : !run ? 0.6 : 0); show(down, fell || s.show === 'reverse' ? 1 : 0); show(ok, s.ok && s.p > 0.96 ? 1 : 0);
      } };
    } });

  add({ id: 'train_wheel', name: '증기 기관차', need: { kind: 'rot', axis: 'h', traits: ['smooth'] }, ports: { in: { x: 30, y: 150 } },
    draw: function (c) {
      var g = c.g, i, R = 36, CY = 246, XS = [96, 176, 256], PIN = 19;
      var view = K.clip(g, 0, 0, 340, 300), far = []; for (i = 0; i < 4; i++) { var tr = K.group(view); K.path(tr, 'M-4 0V-26', 'none', { 'stroke-width': 6, stroke: C.woodD }); K.circle(tr, -4, -38, 18, '#8fbf78', { 'stroke-width': 2 }); far.push(tr); }
      K.rect(g, 0, 288, 340, 12, '#a99a85', 0, { 'stroke-width': 2 });
      var ties = [], track = K.clip(g, 0, 0, 340, 300); for (i = 0; i < 9; i++) ties.push(K.rect(track, 0, 286, 18, 9, C.woodD, 2, { 'stroke-width': 1.5 }));
      K.rect(g, -2, 282, 344, 6, C.steel, 0, { 'stroke-width': 2 });
      // 입력 축 → 벨트(차체 뒤) → 첫 번째 동륜
      var belt = K.belt(g, { x: 30, y: 150, r: 14 }, { x: XS[0], y: CY, r: 14 }, { w: 7 });
      K.rect(g, 62, 196, 250, 18, '#3b4652', 4); K.rect(g, 118, 118, 176, 82, C.teal, 30); K.path(g, 'M160 120V198M224 120V198', 'none', { stroke: C.brass, 'stroke-width': 6 });
      K.rect(g, 60, 78, 74, 120, C.red, 6); K.rect(g, 52, 68, 90, 14, '#3b4652', 5); K.rect(g, 74, 94, 46, 38, '#cfeaf7', 5);
      K.circle(g, 97, 118, 14, C.skin, { 'stroke-width': 2 }); K.path(g, 'M83 112Q97 92 111 112Z', '#4a8fd0', { 'stroke-width': 2 }); K.circle(g, 102, 117, 2, C.ink, { stroke: 'none' });
      K.path(g, 'M250 118L244 82H276L270 118Z', '#3b4652'); K.rect(g, 240, 72, 40, 12, '#3b4652', 3); K.path(g, 'M184 120a20 20 0 0 1 40 0Z', C.brass);
      K.circle(g, 300, 150, 14, '#ffe08a'); K.path(g, 'M306 214L334 278H296Z', C.red);
      var smoke = []; for (i = 0; i < 7; i++) smoke.push(K.circle(g, 0, 0, 10, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var drive = K.pulley(g, { x: 30, y: 150, r: 12 });
      var wheels = XS.map(function (x) { var w = K.group(g), k; K.circle(w, 0, 0, R, '#3b4652'); K.circle(w, 0, 0, R - 7, C.red, { 'stroke-width': 2 }); for (k = 0; k < 8; k++) K.path(w, 'M0 0L' + n1((R - 7) * Math.cos(k * PI / 4)) + ' ' + n1((R - 7) * Math.sin(k * PI / 4)), 'none', { 'stroke-width': 3 }); K.circle(w, 0, 0, 9, C.brass); K.circle(w, PIN, 0, 6, C.steel); return w; });
      var rodc = K.rod(g, { w: 12 }), pins = XS.map(function () { return K.circle(g, 0, 0, 5, C.brass, { 'stroke-width': 2 }); });
      var toot = word(g, 200, 46, '칙칙폭폭!', 24, '#2e9e5b'); goal(c, XS[1], CY, R + 12);
      return { update: function (t, a, o, s) {
        var th = s.in, d = th * R, on = s.mode === 'run' && s.ok;
        belt(th * 14); drive.turn(th);
        wheels.forEach(function (w, i) { K.place(w, XS[i], CY, th); });
        var px = PIN * Math.cos(th), py = PIN * Math.sin(th);
        rodc(XS[0] + px, CY + py, XS[2] + px, CY + py); pins.forEach(function (p, i) { K.set(p, { cx: n1(XS[i] + px), cy: n1(CY + py) }); });
        // 기차는 제자리에 두고 땅과 나무가 뒤로 흘러간다
        ties.forEach(function (n, i) { n.setAttribute('x', n1(K.mod(i * 42 - d, 378) - 28)); });
        far.forEach(function (n, i) { K.place(n, K.mod(i * 110 + 20 - d * 0.35, 440) - 40, 282); });
        smoke.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 7 + i / 7, 1), dir = th < 0 ? 1 : -1; K.set(n, { cx: n1(260 + dir * 130 * u), cy: n1(64 - 36 * u + Math.sin(i * 3) * 6 * u), r: n1(7 + 14 * u), opacity: s.mode === 'run' && Math.abs(th) > 0.5 ? n1(0.95 - u) : 0 }); });
        show(toot, on && Math.abs(th) > 3 ? 1 : 0);
      } };
    } });

  add({ id: 'paddle_boat', name: '외륜선', need: { kind: 'rot', axis: 'h', speedMax: 4, traits: ['smooth'] }, ports: { in: { x: 30, y: 150 } },
    draw: function (c) {
      var g = c.g, i, WX = 88, WY = 226, R = 54, SEA = 254;
      var view = K.clip(g, 0, 0, 340, 300), far = []; for (i = 0; i < 3; i++) { var hill = K.group(view); K.path(hill, 'M-52 0Q0 -62 52 0Z', '#a9cf96', { 'stroke-width': 2 }); K.path(hill, 'M14 -22v-18', 'none', { 'stroke-width': 4, stroke: C.woodD }); K.circle(hill, 14, -46, 10, '#7fb069', { 'stroke-width': 2 }); far.push(hill); }
      K.rect(g, 0, 236, 340, 64, '#8cc9ea', 0, { stroke: 'none' });
      K.path(g, 'M104 230H318Q308 270 268 282H128Q108 270 104 230Z', C.paper); K.path(g, 'M112 250H312', 'none', { stroke: C.red, 'stroke-width': 9 });
      K.rect(g, 138, 170, 132, 60, '#fff8e6', 5); for (i = 0; i < 4; i++) K.circle(g, 157 + i * 31, 200, 10, '#9fd2ee', { 'stroke-width': 2 });
      K.rect(g, 130, 158, 150, 14, C.red, 4); K.rect(g, 164, 122, 70, 36, '#fff8e6', 4); K.rect(g, 156, 114, 86, 10, C.red, 3); K.rect(g, 252, 96, 22, 62, '#3b4652', 3); K.rect(g, 252, 108, 22, 10, C.red);
      K.circle(g, 199, 141, 12, C.skin, { 'stroke-width': 2 }); K.path(g, 'M186 136Q199 118 212 136Z', '#4a8fd0', { 'stroke-width': 2 }); K.circle(g, 204, 141, 2, C.ink, { stroke: 'none' });
      var flag = K.path(g, '', C.brass, { 'stroke-width': 2 }); K.path(g, 'M306 230V180', 'none', { 'stroke-width': 4 });
      var smoke = []; for (i = 0; i < 6; i++) smoke.push(K.circle(g, 0, 0, 9, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var A = { x: 30, y: 150, r: 14 }, B = { x: WX, y: WY, r: 14 };
      var w = K.group(g); for (i = 0; i < 8; i++) { var q = K.group(w); q.setAttribute('transform', 'rotate(' + i * 45 + ')'); K.path(q, 'M0 0V' + -(R - 6), 'none', { 'stroke-width': 7, stroke: C.woodD }); K.rect(q, -12, -R, 24, 15, C.wood, 2); }
      K.circle(w, 0, 0, R - 20, 'none', { 'stroke-width': 5, stroke: C.red });
      var belt = K.belt(g, A, B, { w: 7 }), drive = K.pulley(g, { x: 30, y: 150, r: 12 }), axle = K.pulley(g, { x: WX, y: WY, r: 12 });
      var sea = K.path(K.clip(g, 0, 0, 340, 300), '', C.water, { 'stroke-width': 2.5, 'fill-opacity': 0.72 });
      var splash = []; for (i = 0; i < 16; i++) splash.push(K.circle(g, 0, 0, 4, '#fff', { stroke: C.water, 'stroke-width': 1.5, opacity: 0 }));
      var foam = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 }); });
      var toot = word(g, 190, 60, '출발~!', 24, '#2e9e5b'); goal(c, WX, WY, R + 12);
      return { update: function (t, a, o, s) {
        var th = s.in, d = th * R, run = s.mode === 'run', on = run && s.ok, moving = run && Math.abs(th) > 0.1, dir = th < 0 ? -1 : 1, big = s.show === 'fast' ? 1.9 : 1;
        K.place(w, WX, WY, th); belt(th * 14); drive.turn(th); axle.turn(th);
        // 배는 화면 가운데에 두고 강가 풍경과 물결이 뒤로 흘러간다
        far.forEach(function (n, i) { K.place(n, K.mod(i * 150 + 40 - d * 0.4, 450) - 55, 236); });
        var off = K.mod(-d, 48), p = 'M' + n1(off - 48) + ' ' + SEA, k;
        for (k = 0; k < 9; k++) p += 'q12 -8 24 0t24 0';
        sea.setAttribute('d', p + 'V300H' + n1(off - 48) + 'Z');
        splash.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 2.2 + i / 16, 1), m = 20 + (i * 13 % 36); K.set(n, { cx: n1(WX - dir * (30 + m * u * big)), cy: n1(SEA - (26 + m * 0.7) * big * Math.sin(u * PI) + 6 * u), opacity: moving ? n1(1 - u * 0.8) : 0 }); });
        foam.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 5 + i / 3, 1), x = dir > 0 ? 96 - 90 * u : 250 + 80 * u; n.setAttribute('d', 'M' + n1(x - 14) + ' ' + (268 + i * 10) + 'q7 -6 14 0t14 0'); show(n, moving ? 1 - u : 0); });
        var fl = Math.sin(th * 2 + t * 2) * 4; flag.setAttribute('d', 'M306 180L' + (306 - dir * 30) + ' ' + n1(188 + fl) + 'L306 196Z');
        smoke.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 6 + i / 6, 1); K.set(n, { cx: n1(263 - dir * 110 * u), cy: n1(88 - 40 * u), r: n1(6 + 13 * u), opacity: moving ? n1(0.95 - u) : 0 }); });
        show(toot, on && Math.abs(th) > 2 ? 1 : 0);
      } };
    } });
})(window.G507);
