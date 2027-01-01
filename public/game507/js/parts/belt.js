/* 기계공방 507 — 벨트·체인·축 이음 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'belt'; d.accepts = d.accepts || ROT; G.registerPart(d); }
  var FAR = { in: { x: 42, y: 100 }, out: { x: 158, y: 100 } };
  function twoPulleys(c, cross) {
    var g = c.g; K.stand(g, 42, 100, 200); K.stand(g, 158, 100, 200);
    var a = K.pulley(g, { x: 42, y: 100, r: 31, fill: C.redL, dark: C.red }), b = K.pulley(g, { x: 158, y: 100, r: 31 }), mv = K.belt(g, a, b, { cross: cross });
    return { update: function (t, i, o, s) { a.turn(s.in); b.turn(cross ? -s.in : s.in); mv(s.in * 31); } };
  }

  add({ id: 'belt_open', name: '열린 벨트', movementNo: 1, desc: '멀리 떨어진 두 바퀴에 벨트를 둥글게 걸어요. 같은 방향, 같은 빠르기로 돌아요.',
    transform: function (s) { return sig(s, {}); }, ports: FAR, draw: function (c) { return twoPulleys(c, false); } });

  add({ id: 'belt_cross', name: '엇걸이 벨트', movementNo: 2, desc: '벨트를 8자로 꼬아 걸어요. 멀리 떨어진 바퀴를 반대 방향으로 돌려요.',
    transform: function (s) { return sig(s, { dir: -s.dir }); }, ports: FAR, draw: function (c) { return twoPulleys(c, true); } });

  add({ id: 'step_pulley', name: '계단 풀리', movementNo: 8, desc: '지름이 계단처럼 다른 풀리예요. 작은 쪽에서 큰 쪽으로 벨트를 걸어 2배 느리고 2배 세게, 같은 방향으로 돌려요.',
    transform: function (s) { return sig(s, { speed: s.speed / 2, force: s.force * 2 }); }, ports: { in: { x: 46, y: 100 }, out: { x: 148, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 46, 100, 200); K.stand(g, 148, 100, 200);
      var a = K.group(g), b = K.group(g);
      K.circle(a, 0, 0, 43, C.redL); K.circle(a, 0, 0, 33, '#ea8070'); K.circle(a, 0, 0, 21, C.red); K.path(a, 'M0 -37V-41', 'none', { 'stroke-width': 4 });
      K.circle(b, 0, 0, 44, C.brass); K.circle(b, 0, 0, 34, C.brassD, { 'stroke-width': 2 });
      for (var i = 0; i < 5; i++) K.circle(b, 21 * Math.cos(i * TAU / 5), 21 * Math.sin(i * TAU / 5), 7, C.hole, { 'stroke-width': 2 });
      K.hub(b, 9);
      var mv = K.belt(g, { x: 46, y: 100, r: 20 }, { x: 148, y: 100, r: 40 }), h = K.group(g); K.hub(h, 8);
      return { update: function (t, x, y, s) { K.place(a, 46, 100, s.in); K.place(h, 46, 100, s.in); K.place(b, 148, 100, s.in / 2); mv(s.in * 20); } };
    } });

  add({ id: 'chain_drive', name: '체인과 스프로킷', movementNo: 254, desc: '톱니바퀴의 이가 체인 고리에 걸려요. 힘이 세도 미끄러지지 않고, 멀리까지 같은 방향으로 돌려요.',
    transform: function (s) { return sig(s, { traits: { noSlip: true } }); }, ports: { in: { x: 42, y: 100 }, out: { x: 156, y: 100 } },
    draw: function (c) {
      var g = c.g, N = 12, D = 114, p = D / 7, r = p * N / TAU, L = 2 * D + TAU * r, n = Math.round(L / p), i, pins = [], links = [];
      K.stand(g, 42, 100, 200); K.stand(g, 156, 100, 200);
      function sprocket(x, f, d) {
        var q = K.group(g), pts = [];
        for (var i = 0; i < N; i++) [[0, r - 5], [0.11, r - 3], [0.2, r + 5], [TAU / N - 0.2, r + 5], [TAU / N - 0.11, r - 3]].forEach(function (v) { var a = i * TAU / N + v[0]; pts.push([v[1] * Math.cos(a), v[1] * Math.sin(a)]); });
        K.path(q, K.toPath(pts), f, { 'stroke-width': 2 }); K.circle(q, 0, 0, r - 11, d, { 'stroke-width': 2 }); K.hub(q, 8); return function (a) { K.place(q, x, 100, a); };
      }
      var a = sprocket(42, C.redL, C.red), b = sprocket(156, C.brass, C.brassD);
      function at(s) { s = K.mod(s, L); // 왼쪽 바퀴 위에서 시작해 시계 방향으로 한 바퀴
        if (s < D) return [42 + s, 100 - r]; s -= D; if (s < PI * r) return [156 + r * Math.sin(s / r), 100 - r * Math.cos(s / r)]; s -= PI * r;
        if (s < D) return [156 - s, 100 + r]; s -= D; return [42 - r * Math.sin(s / r), 100 + r * Math.cos(s / r)]; }
      for (i = 0; i < n; i++) links.push(K.path(g, '', 'none', { stroke: i % 2 ? C.belt : '#6c7a88', 'stroke-width': 6 }));
      for (i = 0; i < n; i++) pins.push(K.circle(g, 0, 0, 2.6, C.paper, { 'stroke-width': 1.6 }));
      return { update: function (t, x, y, s) {
        a(s.in); b(s.in);
        for (var i = 0; i < n; i++) { var u = at(s.in * r + i * p), v = at(s.in * r + (i + 1) * p); links[i].setAttribute('d', 'M' + u[0].toFixed(1) + ' ' + u[1].toFixed(1) + 'L' + v[0].toFixed(1) + ' ' + v[1].toFixed(1)); K.set(pins[i], { cx: u[0].toFixed(1), cy: u[1].toFixed(1) }); }
      } };
    } });

  add({ id: 'friction_wheel', name: '마찰 바퀴', cat: 'belt', movementNo: 32, desc: '톱니 없이 맞닿은 두 바퀴가 마찰로 돌아요. 방향은 반대예요. 힘이 2보다 크면 미끄러져요.',
    transform: function (s) { return s.force > 2 ? { fail: '마찰 바퀴가 큰 힘을 견디지 못하고 미끄러졌어요. 톱니나 체인처럼 꽉 물리는 부품이 필요해요.', show: 'slip' } : sig(s, { dir: -s.dir }); },
    ports: { in: { x: 58, y: 100 }, out: { x: 142, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 58, 100, 200); K.stand(g, 142, 100, 200);
      function wheel(x, f) { var q = K.group(g); K.circle(q, 0, 0, 41, C.belt); K.circle(q, 0, 0, 33, f, { 'stroke-width': 2 }); for (var i = 0; i < 5; i++) K.circle(q, 20 * Math.cos(i * TAU / 5), 20 * Math.sin(i * TAU / 5), 6.5, C.hole, { 'stroke-width': 2 }); K.hub(q, 9); K.path(q, 'M0 -35V-39', 'none', { stroke: '#fff', 'stroke-width': 4 }); return function (a) { K.place(q, x, 100, a); }; }
      var a = wheel(58, C.redL), b = wheel(142, C.brass), smoke = K.particles(g, 5, '#9aa6b0', 6, function (u, i) { return [100 + (i - 2) * 8 * u, 88 - 50 * u]; }, 1);
      return { update: function (t, x, y, s) { var slip = s.show === 'slip'; a(s.in); b(slip ? -s.in * 0.06 : -s.in); smoke(t, slip); } };
    } });

  add({ id: 'universal_joint', name: '유니버설 조인트', movementNo: 50, desc: '십자 모양 이음매예요. 두 축이 비스듬히 꺾여 있어도 회전을 그대로 이어 줘요.',
    transform: function (s) { return sig(s, { traits: { bent: false } }); }, ports: { in: { x: 30, y: 142 }, out: { x: 170, y: 76 } },
    draw: function (c) {
      var g = c.g, J = { x: 96, y: 80 }, A = { x: 30, y: 142 }, B = { x: 170, y: 76 }, w = 16;
      K.stand(g, 52, 124, 200); K.stand(g, 144, 80, 200);
      function dir(P) { var D = Math.hypot(P.x - J.x, P.y - J.y); return { x: (P.x - J.x) / D, y: (P.y - J.y) / D }; }
      var da = dir(A), db = dir(B);
      var ta = K.spinShaft(g, A.x, A.y, J.x + da.x * 32, J.y + da.y * 32, w), tb = K.spinShaft(g, B.x, B.y, J.x + db.x * 32, J.y + db.y * 32, w);
      function fork(color) { var o = K.path(g, '', 'none', { 'stroke-width': 14 }), i = K.path(g, '', 'none', { stroke: color, 'stroke-width': 9 }); return function (d) { o.setAttribute('d', d); i.setAttribute('d', d); }; }
      var fb = fork(C.brass), cr = K.path(g, '', 'none', { 'stroke-width': 7 }), fa = fork(C.redL); K.circle(g, J.x, J.y, 6, C.steel, { "stroke-width": 2 });
      function prongs(d, k) { var nx = -d.y * 21 * k, ny = d.x * 21 * k, f = function (v) { return v.toFixed(1); }; return { d: 'M' + f(J.x + nx) + ' ' + f(J.y + ny) + 'L' + f(J.x + nx + d.x * 24) + ' ' + f(J.y + ny + d.y * 24) + 'L' + f(J.x - nx + d.x * 24) + ' ' + f(J.y - ny + d.y * 24) + 'L' + f(J.x - nx) + ' ' + f(J.y - ny), c: 'M' + f(J.x + nx) + ' ' + f(J.y + ny) + 'L' + f(J.x - nx) + ' ' + f(J.y - ny) }; }
      return { update: function (t, x, y, s) { ta(s.in); tb(s.in); var p = prongs(da, Math.cos(s.in + 0.5)), q = prongs(db, Math.sin(s.in + 0.5)); fa(p.d); fb(q.d); cr.setAttribute('d', p.c + q.c); } };
    } });

  add({ id: 'clutch', name: '마찰 클러치', clutch: true, cat: 'tool', movementNo: 47, desc: '마주 보는 두 원판을 붙이면 함께 돌고, 떼면 헛돌아요. 모터를 끄지 않고도 기계를 켜고 끌 수 있어요.',
    transform: function (s) { return sig(s, { traits: { switchable: true } }); }, ports: { in: { x: 34, y: 134 }, out: { x: 170, y: 62 } },
    draw: function (c) {
      var g = c.g, ux = 0.884, uy = -0.468; // 축 방향(앞 → 뒤)
      K.stand(g, 150, 74, 200); K.stand(g, 50, 128, 200);
      var tb = K.spinShaft(g, 170, 62, 112, 93, 14);
      function disc(f, d, n) { var q = K.group(g), i; K.circle(q, 7 * ux, 7 * uy, 41, d); K.circle(q, 0, 0, 41, f); var m = K.group(q); K.circle(m, 0, 0, 29, d, { 'stroke-width': 2 }); for (i = 0; i < n; i++) K.circle(m, 20 * Math.cos(i * TAU / n), 20 * Math.sin(i * TAU / n), 5.5, C.hole, { 'stroke-width': 2 }); return { g: q, m: m }; }
      var b = disc(C.brass, C.brassD, 4), a = disc(C.redL, C.red, 4), ta = K.spinShaft(g, 34, 134, 74, 113, 14);
      var lever = K.group(g); K.path(lever, 'M0 0L0 64', 'none', { 'stroke-width': 11 }); K.path(lever, 'M0 0L0 64', 'none', { stroke: C.teal, 'stroke-width': 6 }); K.circle(lever, 0, 0, 9, C.teal);
      var tag = K.label(g, 100, 186, '', { 'font-size': 17 });
      return { update: function (t, x, y, s) {
        var on = s.mode === 'run' ? (s.ok ? K.clutchGain(t) : 1) * K.ease(t / 0.35) : 0, gap = 22 * (1 - on),
            word = s.mode === 'run' && s.ok ? (on > 0.5 ? '이음 → 돌아요' : '끊음 → 멈춰요') : '';
        if (tag.textContent !== word) { tag.textContent = word; tag.setAttribute('fill', on > 0.5 ? C.green : C.bad); }
        var px = 105 - 9 * ux - gap * ux, py = 97 - 9 * uy - gap * uy;
        K.place(b.g, 105, 97); K.place(a.g, px, py); K.place(a.m, 0, 0, s.in); K.place(b.m, 0, 0, s.out); ta(s.in); tb(s.out); lever.setAttribute('transform', 'translate(' + (px - 30).toFixed(1) + ' 36) rotate(' + (gap * 0.5 - 14).toFixed(1) + ')');
      } };
    } });

  add({ id: 'flywheel', name: '플라이휠', cat: 'crank', movementNo: 145, desc: '무겁고 큰 바퀴예요. 한번 돌면 계속 돌려고 해서, 들쭉날쭉한 회전을 고르게 만들어 줘요.',
    transform: function (s) { return sig(s, { traits: { smooth: true } }); }, ports: { in: { x: 100, y: 96 }, out: { x: 100, y: 96, behind: true } },
    draw: function (c) {
      var g = c.g, w, i; K.stand(g, 100, 96, 200, 24); w = K.group(g);
      K.path(w, 'M84 0A84 84 0 1 1 -84 0A84 84 0 1 1 84 0ZM62 0A62 62 0 1 0 -62 0A62 62 0 1 0 62 0Z', C.steelD, { 'fill-rule': 'evenodd' });
      for (i = 0; i < 6; i++) K.path(w, 'M12 -5L63 -4V4L12 5Z', C.steel, { transform: 'rotate(' + i * 60 + ')', 'stroke-width': 2 });
      K.circle(w, 0, 0, 16, C.brass); K.hub(w, 9); K.circle(w, 0, -73, 4, C.red, { 'stroke-width': 1.5 });
      return { update: function (t, x, y, s) { K.place(w, 100, 96, s.in); } };
    } });
})(window.G507);
