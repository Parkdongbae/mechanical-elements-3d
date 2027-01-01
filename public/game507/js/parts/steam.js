/* 기계공방 507 — 증기 부품 묶음. 증기는 밝은 색(C.steam), 일을 마치고 나가는 증기는 어두운 색(USED) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI;
  var USED = '#8fa1af', NOLINE = { stroke: 'none' };
  function add(d) { d.cat = d.cat || 'steam'; G.registerPart(d); }
  function f(v) { return v.toFixed(1); }
  function steamPipe(g, d, w) { return K.pipe(g, d, { w: w || 20, fluid: C.steam, mark: C.steelD }); }

  /* ---------- 보일러 ---------- */
  add({ id: 'boiler', name: '보일러', accepts: ['heat'], desc: '불의 열로 통 속의 물을 끓여 증기를 만들어요. 갇힌 증기는 밖으로 나가려고 세게 밀어요.',
    transform: function (s) { return sig(s, { kind: 'steam', axis: 'h', dir: 1, speed: 1, force: 4 }); },
    ports: { in: { x: 22, y: 160 }, out: { x: 182, y: 100 } },
    draw: function (c) {
      var g = c.g, i, fl = [], bub = [], vap = [];
      var out = steamPipe(g, 'M90 52V24H168V100H182');
      K.path(g, 'M20 200V132H156V200Z', '#c77b5c'); K.path(g, 'M20 150H156M20 168H156M20 186H156M50 132V150M110 132V150M140 150V168M140 168V186M128 186V200', 'none', { 'stroke-width': 1.5, opacity: 0.4 });
      K.path(g, 'M38 194V144H132V194Z', '#3a2a26');
      for (i = 0; i < 4; i++) fl.push(K.path(g, 'M0 0C-15 -10 -12 -24 -2 -42C2 -30 15 -26 12 -10C10 -3 5 0 0 0Z', i % 2 ? '#ffd24d' : C.fire, { 'stroke-width': 2 }));
      K.path(g, 'M34 194H136', 'none', { 'stroke-width': 7 }); K.path(g, 'M34 194H136', 'none', { stroke: C.steelD, 'stroke-width': 3 });
      var heat = K.pipe(g, 'M22 160H40', { w: 20, fluid: C.fire, mark: '#ffe08a' });
      K.rect(g, 72, 42, 36, 24, C.brass, 6);
      K.rect(g, 14, 58, 148, 82, C.steel, 36); K.rect(g, 23, 67, 130, 64, C.steam, 28, { 'stroke-width': 2 }); K.rect(g, 81, 52, 18, 18, C.steam, 0, NOLINE);
      var wat = K.path(g, '', C.water, { 'stroke-width': 1.5 });
      for (i = 0; i < 9; i++) bub.push(K.circle(g, 0, 0, 3 + i % 3, '#fff', { stroke: '#3f8fc4', 'stroke-width': 1.2 }));
      for (i = 0; i < 6; i++) vap.push(K.path(g, 'M0 0q-4 -4 0 -8t0 -8', 'none', { stroke: C.steelD, 'stroke-width': 2.5 }));
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', q = s.in, d = '', x; out(s.out); heat(s.in);
        fl.forEach(function (n, j) { n.setAttribute('transform', 'translate(' + (52 + j * 22) + ' 192) scale(1 ' + (0.9 + 0.16 * Math.sin(t * 10 + j * 2.1)).toFixed(3) + ')'); });
        for (x = 27; x <= 149; x += 6.1) d += (d ? 'L' : 'M') + f(x) + ' ' + f(98 + (run ? 2.2 : 0.8) * Math.sin(x / 7 + q / 9));
        wat.setAttribute('d', d + 'V100Q151 129.500 124 129.500H52Q25 129.500 27 100Z');
        bub.forEach(function (n, j) { var u = K.mod(q / 70 + j * 0.37, 1); K.set(n, { cx: f(42 + j * 11.5 + 3 * Math.sin(u * 9)), cy: f(126 - 26 * u), opacity: run ? f(Math.min(1, 4 * (1 - u))) : 0 }); });
        vap.forEach(function (n, j) { var u = K.mod(q / 90 + j / 6, 1); n.setAttribute('transform', 'translate(' + f(44 + j * 18 + (90 - 44 - j * 18) * u * u) + ' ' + f(95 - 22 * u) + ')'); n.setAttribute('opacity', run ? f(Math.min(1, 3 * (1 - u))) : 0); });
      } };
    } });

  /* ---------- 안전 밸브 ---------- */
  add({ id: 'safety_valve', name: '안전 밸브', accepts: ['steam'], desc: '증기 압력이 너무 높아지면 추를 밀어 올리고 저절로 열려 남는 증기를 빼내요. 보일러가 터지는 것을 막아 줘요.',
    transform: function (s) { return sig(s, { traits: { safe: true } }); },
    ports: { in: { x: 20, y: 140 }, out: { x: 180, y: 140 } },
    draw: function (c) {
      var g = c.g, i, X = 66, puff = [];
      K.stand(g, 40, 148, 200, 12); K.stand(g, 160, 148, 200, 12);
      K.rect(g, X - 14, 84, 28, 50, C.steel, 2); K.rect(g, X - 8, 82, 16, 54, C.steam, 0, NOLINE);
      var p = steamPipe(g, 'M20 140H180', 26); K.rect(g, X - 8, 120, 16, 14, C.steam, 0, NOLINE);
      var ups = []; for (i = 0; i < 3; i++) ups.push(K.circle(g, X, 0, 3, C.steelD, NOLINE));
      K.path(g, 'M' + (X - 20) + ' 82H' + (X - 8) + 'V90H' + (X - 20) + 'ZM' + (X + 20) + ' 82H' + (X + 8) + 'V90H' + (X + 20) + 'Z', C.brass, { 'stroke-width': 2 });
      for (i = 0; i < 10; i++) puff.push(K.circle(g, 0, 0, 8, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      // 지레: 왼쪽 끝이 받침점, 오른쪽 끝에 추
      K.path(g, 'M26 126V60', 'none', { 'stroke-width': 11 }); K.path(g, 'M26 126V60', 'none', { stroke: C.steelD, 'stroke-width': 6 });
      var disc = K.group(g); K.path(disc, 'M-13 0H13L8 8H-8Z', C.red, { 'stroke-width': 2 }); K.rect(disc, -3, -19, 6, 19, C.red, 0, { 'stroke-width': 2 });
      var lev = K.group(g); K.path(lev, 'M0 0H112', 'none', { 'stroke-width': 11 }); K.path(lev, 'M0 0H112', 'none', { stroke: C.brass, 'stroke-width': 6 }); K.circle(lev, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      var wt = K.group(g); K.path(wt, 'M0 0V12', 'none', { 'stroke-width': 4 }); K.path(wt, 'M-13 12H13L18 44H-18Z', C.steelD); K.label(wt, 0, 36, '추', { 'font-size': 18 });
      // 압력계: 빨간 구역에 들어가면 밸브가 열린다
      K.rect(g, 153, 92, 10, 38, C.brass, 0, { 'stroke-width': 2 }); K.circle(g, 166, 70, 26, C.paper); K.path(g, 'M' + f(166 + 19 * Math.cos(-0.5)) + ' ' + f(70 + 19 * Math.sin(-0.5)) + 'A19 19 0 0 1 ' + f(166 + 19 * Math.cos(0.6)) + ' ' + f(70 + 19 * Math.sin(0.6)), 'none', { stroke: C.bad, 'stroke-width': 6, 'stroke-linecap': 'butt' });
      var nd = K.group(g, 166, 70); K.path(nd, 'M-5 0H18', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.circle(nd, 0, 0, 3.5, C.ink);
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', u = K.mod(s.in / 300, 1), open = run ? K.ease((u - 0.55) / 0.07) * (1 - K.ease((u - 0.9) / 0.08)) : 0, pr = run ? (u < 0.55 ? u / 0.55 : u < 0.9 ? 1 - (u - 0.55) * 0.9 : (1 - u) / 0.1 * 0.68) : 0.15, h = 9 * open, q = -h / (X - 26);
        p(s.in); K.place(disc, X, 82 - h); K.place(lev, 26, 62, q); K.place(wt, 26 + 104 * Math.cos(q), 62 + 104 * Math.sin(q)); K.place(nd, 166, 70, -PI + pr * (PI + 0.1));
        ups.forEach(function (n, j) { K.set(n, { cy: f(130 - 44 * K.mod(s.in / 60 + j / 3, 1)), opacity: open > 0.3 ? 1 : 0 }); });
        puff.forEach(function (n, j) { var w = K.mod(s.in / 75 + j / 10, 1), sd = j % 2 ? 1 : -1; K.set(n, { cx: f(X + sd * (14 + 30 * w)), cy: f(80 - 66 * w * w - 6 * w), r: f(4 + 9 * w), opacity: f(open * (1 - w)) }); });
      } };
    } });

  /* ---------- 미끄럼 밸브 ---------- */
  // 위상 s.phase = 크랭크 각. 밸브 위치는 cos(각) → 오른쪽이면 왼쪽 길로 증기가 들어간다(피스톤이 오른쪽으로 가는 때와 같다)
  add({ id: 'slide_valve', name: '미끄럼 밸브', accepts: ['steam'], movementNo: 418, desc: '상자 속 밸브가 좌우로 미끄러지며 증기 길을 번갈아 열어요. 피스톤의 양쪽에 증기를 차례로 넣어 줘서 왕복하게 해요.',
    transform: function (s) { return sig(s, { traits: { valved: true } }); },
    ports: { in: { x: 18, y: 72 }, out: { x: 182, y: 100 } },
    draw: function (c) {
      var g = c.g, X = 88;
      K.path(g, 'M52 168L44 200H132L124 168Z', C.steelD, { 'stroke-width': 2 });
      // 두 갈래 길: A(왼쪽 구멍) · B(오른쪽 구멍), 가운데는 나가는 길
      var dA = 'M60 104V160H152V106H182', dB = 'M116 104V136H138V93H182', dE = 'M88 104V192';
      K.rect(g, 32, 98, 112, 76, C.steel, 4);
      function duct(d) { K.path(g, d, 'none', { 'stroke-width': 15, 'stroke-linecap': 'butt' }); var q = K.path(g, d, 'none', { 'stroke-width': 11, 'stroke-linecap': 'butt' }), m = K.path(g, d, 'none', { 'stroke-width': 3, 'stroke-dasharray': '8 12' });
        return function (live, x) { q.setAttribute('stroke', live ? '#fff' : USED); m.setAttribute('stroke', live ? C.red : C.ink); m.setAttribute('opacity', live ? 1 : 0.5); m.setAttribute('stroke-dashoffset', f(live ? -x : x)); }; }
      var A = duct(dA), E = duct(dE), B = duct(dB);
      // 증기 상자
      K.rect(g, 28, 34, 120, 68, C.steel, 5); K.rect(g, 34, 40, 108, 60, C.steam, 0, { 'stroke-width': 1.5 });
      var inn = steamPipe(g, 'M18 72H38'); K.path(g, 'M34 100H54M66 100H82M94 100H110M122 100H142', 'none', { 'stroke-width': 6, 'stroke-linecap': 'butt' });
      var dots = [], i; for (i = 0; i < 6; i++) dots.push(K.circle(g, 0, 0, 3.4, C.steelD, NOLINE));
      var rod = K.rod(g, { w: 9 }), val = K.group(g, X, 100); // D 자 밸브: 속이 비어 나가는 길과 한쪽 구멍을 잇는다
      K.path(val, 'M-35 -2V-30Q-35 -38 -27 -38H27Q35 -38 35 -30V-2H20V-16Q20 -22 14 -22H-14Q-20 -22 -20 -16V-2Z', C.redL); K.path(val, 'M-20 -2V-16Q-20 -22 -14 -22H14Q20 -22 20 -16V-2Z', USED, { 'stroke-width': 1.5 });
      var la = K.label(g, 176, 130, 'A', { 'font-size': 17 }), lb = K.label(g, 184, 84, 'B', { 'font-size': 17 });
      return { update: function (t, a, b, s) {
        var k = Math.cos(s.phase), x = 15 * k, left = k > 0; K.place(val, X + x, 100); rod(X + x + 34, 76, 156 + x, 76); inn(s.in);
        A(left, s.in); B(!left, s.in); E(false, -s.in); la.setAttribute('fill', left ? C.red : C.ink); lb.setAttribute('fill', left ? C.ink : C.red);
        dots.forEach(function (n, j) { var u = K.mod(s.in / 110 + j / 6, 1), tx = left ? 46 : 130, px = 38 + (tx - 38) * Math.min(1, u * 1.35), py = u < 0.74 ? 50 + (j % 2) * 5 : 50 + (u - 0.74) / 0.26 * 46; K.set(n, { cx: f(px), cy: f(py), opacity: s.mode === 'run' ? 1 : 0 }); });
      } };
    } });

  /* ---------- 실린더와 피스톤 ---------- */
  var AMP = 28;
  add({ id: 'steam_cylinder', name: '실린더와 피스톤', accepts: ['steam'], desc: '증기가 피스톤을 밀어 막대를 움직여요. 증기가 양쪽에서 번갈아 들어와야 계속 왕복할 수 있어요.',
    transform: function (s) { return s.traits.valved ? sig(s, { kind: 'recip', axis: 'h', dir: 1 }) : { fail: '증기가 피스톤의 한쪽으로만 들어가 한 번 밀고 멈췄어요. 증기를 양쪽에 번갈아 넣어 주는 밸브가 먼저 있어야 해요.', show: 'idle' }; },
    motion: function (x, q) { var ph = q.phase - PI / 2; return { x: AMP * Math.cos(ph), phase: ph }; },
    ports: { in: { x: 18, y: 100 }, out: { x: 176, y: 100 } },
    draw: function (c) {
      var g = c.g, x0 = 44, x1 = 136, Y = 118, h = 30, valved = !c.inSig || !!c.inSig.traits.valved;
      K.path(g, 'M58 152L50 200H130L122 152Z', C.steelD, { 'stroke-width': 2 });
      var dA = 'M18 104H28V74H58V90', dB = 'M18 95H19V56H122V90';
      function duct(d) { K.path(g, d, 'none', { 'stroke-width': 15, 'stroke-linecap': 'butt' }); var q = K.path(g, d, 'none', { 'stroke-width': 11, 'stroke-linecap': 'butt' }), m = K.path(g, d, 'none', { 'stroke-width': 3, 'stroke-dasharray': '8 12' });
        return function (live, x) { q.setAttribute('stroke', live ? '#fff' : USED); m.setAttribute('stroke', live ? C.red : C.ink); m.setAttribute('opacity', live ? 1 : 0.5); m.setAttribute('stroke-dashoffset', f(live ? -x : x)); }; }
      var B = duct(dB), A = duct(dA);
      K.rect(g, x0 - 8, Y - h - 7, x1 - x0 + 16, 2 * h + 14, C.steel, 5);
      var L = K.rect(g, x0, Y - h, 10, 2 * h, '#fff', 0, { 'stroke-width': 1.5 }), R = K.rect(g, x0, Y - h, 10, 2 * h, USED, 0, { 'stroke-width': 1.5 });
      K.rect(g, 52.5, 86, 11, 6, '#fff', 0, NOLINE); var pa = K.rect(g, 52.5, 82, 11, 8, '#fff', 0, NOLINE), pb = K.rect(g, 116.5, 82, 11, 8, '#fff', 0, NOLINE);
      var dots = [], i; for (i = 0; i < 7; i++) dots.push(K.circle(g, 0, 0, 3.4, C.steelD, NOLINE));
      var rod = K.rod(g, { w: 12 }), pis = K.group(g); K.rect(pis, -8, -h, 16, 2 * h, C.brass, 0); K.path(pis, 'M-3 -' + h + 'V' + h + 'M3 -' + h + 'V' + h, 'none', { 'stroke-width': 1.5 });
      K.rect(g, x1, Y - 13, 15, 26, C.brassD, 2, { 'stroke-width': 2 });
      var head = K.group(g); K.rect(head, -7, -11, 14, 40, C.steel, 3, { 'stroke-width': 2 }); var ar = K.group(g); K.arrow(ar, 0, 0, 17, 0, C.red);
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', stuck = !valved && run, c0 = s.phase, x = valved ? s.out : run ? AMP * Math.sin(Math.min(c0, PI / 2)) : 0, left = valved ? Math.cos(c0) > 0 : true, px = 90 + x, go = stuck ? Math.min(s.in, 40 * PI / 2) : s.in;
        K.place(pis, px, Y); rod(px, Y, 168 + x, Y); K.place(head, 172 + x, 100);
        K.set(L, { width: f(px - 8 - x0), fill: left ? '#fff' : USED }); K.set(R, { x: f(px + 8), width: f(x1 - px - 8), fill: left ? USED : '#fff' }); pa.setAttribute('fill', left ? '#fff' : USED); pb.setAttribute('fill', left ? USED : '#fff');
        A(left, go); B(!left, go);
        dots.forEach(function (n, j) { var w = left ? px - 8 - x0 - 8 : x1 - px - 16, u = K.mod(go / 50 + j / 7, 1); K.set(n, { cx: f(left ? x0 + 5 + w * u : x1 - 5 - w * u), cy: f(Y + (j % 4 - 1.5) * 14), opacity: run && w > 4 ? 1 : 0 }); });
        ar.setAttribute('transform', 'translate(' + f(px + (left ? 12 : -12)) + ' ' + Y + ') scale(' + (left ? 1 : -1) + ' 1)'); ar.setAttribute('opacity', run && !(stuck && c0 > PI / 2) ? 1 : 0);
      } };
    } });

  /* ---------- 원심 조속기 ---------- */
  add({ id: 'governor', name: '원심 조속기', accepts: ROT, axisAware: true, movementNo: 161, desc: '빨리 돌수록 공이 바깥으로 벌어지며 올라가요. 그러면 밸브가 좁아져 느려지고, 느려지면 다시 열려서 빠르기를 일정하게 지켜 줘요.',
    transform: function (s) { return sig(s, { traits: { steady: true } }); },
    ports: function () { return { in: { x: 84, y: 166 }, out: { x: 84, y: 166, behind: true } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', X = 84, T = 30, A = 62, i, open = 0, sp = (c.inSig || {}).speed || 1, goal = 0.34 + 0.72 * sp / (sp + 2), low = null, gear = null;
      K.path(g, 'M30 200V126H46V188H122V126H138V200Z', C.steel, { 'stroke-width': 2 });
      K.shaft(g, X, 16, X, v ? 190 : 140, 11);
      if (!v) low = K.bevelSide(g, { x: X, y: 134, r: 30, h: 12, N: 16, flip: true });
      K.path(g, 'M30 118H' + (X - 8) + 'V126H30ZM138 118H' + (X + 8) + 'V126H138Z', C.steelD, { 'stroke-width': 2 });
      if (!v) gear = K.gear(g, { x: X, y: 166, m: 3.4, N: 16, fill: C.redL, dark: C.red, hub: 8 });
      // 증기(물) 관의 문: 공이 벌어질수록 닫힌다
      K.path(g, 'M170 154V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M148 141H198', 'none', { 'stroke-width': 30, 'stroke-linecap': 'butt' }); K.path(g, 'M148 141H198', 'none', { stroke: C.steam, 'stroke-width': 25, 'stroke-linecap': 'butt' });
      var fl = K.path(g, 'M148 146H198', 'none', { stroke: C.steelD, 'stroke-width': 3, 'stroke-dasharray': '10 16' }), gate = K.group(g); K.path(gate, 'M0 0V20', 'none', { 'stroke-width': 5 }); K.rect(gate, -5, 19, 10, 26, C.red, 1, { 'stroke-width': 2 }); K.rect(g, 161, 121, 18, 8, C.brassD, 2, { 'stroke-width': 2 });
      var lev = K.rod(g, { w: 9, color: C.teal }), balls = [], arms = [], lks = [];
      for (i = 0; i < 2; i++) { lks.push(K.rod(g, { w: 8 })); arms.push(K.rod(g, { w: 9, color: C.brass })); }
      var sl = K.group(g); K.rect(sl, -14, -9, 28, 18, C.teal, 3); K.path(sl, 'M-14 0H14', 'none', { 'stroke-width': 2 }); var mark = K.path(sl, '', 'none', { 'stroke-width': 3 });
      for (i = 0; i < 2; i++) { var b = K.group(g); K.circle(b, 0, 0, 14, C.brass); K.circle(b, -4, -5, 3.5, '#fff', NOLINE); balls.push(b); }
      K.rect(g, X - 10, T - 12, 20, 13, C.brassD, 3, { 'stroke-width': 2 });
      K.path(g, 'M140 92V122', 'none', { 'stroke-width': 7 }); K.circle(g, 140, 92, 5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', want = run ? 1 + 0.05 * Math.sin(s.in / 5) : 0; if (!run) open = 0; else open += (want - open) * Math.min(1, s.dt * 2.2);
        var th = 0.3 + (goal - 0.3) * open, r = A * Math.sin(th), by = T + A * Math.cos(th), k = Math.cos(s.in), sy = T + 2 * 38 * Math.cos(th) + 8;
        if (gear) { gear.turn(s.in); low.turn(s.in); }
        [1, -1].forEach(function (d, j) { var x = d * r * k; arms[j](X + d * 3, T, X + x, by); lks[j](X + x * 38 / A, T + 38 * Math.cos(th), X + 10 * d * (k * d > 0 === d > 0 ? 1 : -1) * 0.9, sy); K.place(balls[j], X + x, by); var z = 1 + 0.1 * d * Math.sin(s.in); balls[j].setAttribute('transform', 'translate(' + f(X + x) + ' ' + f(by) + ') scale(' + z.toFixed(3) + ')'); });
        K.place(sl, X, sy); mark.setAttribute('d', Math.sin(s.in) > 0 ? 'M' + f(-13 * k) + ' -8V8' : '');
        // 슬리브가 올라가면 지레가 문을 좁힌다
        var up = (T + 76 * Math.cos(0.3) + 8 - sy), q = K.clamp(up / 34, 0, 1), ly = sy, ey = 92 + (92 - ly) * 32 / 42; lev(X + 14, ly, 170, ey);
        K.place(gate, 170, ey); fl.setAttribute('stroke-dashoffset', f(-Math.abs(s.in) * 14)); fl.setAttribute('stroke-width', f(5 - 3 * q));
      } };
    } });
})(window.G507);
