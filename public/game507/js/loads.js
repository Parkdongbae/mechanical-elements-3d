/* 기계공방 507 — 부하(기계가 하는 일). 340×300, 바닥 y=300, 기본 입력 높이 y=150 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function add(d) { G.registerLoad(d); }
  // 목표 방향 화살표(need.dir 이 있을 때만)
  function goal(c, x, y, r, flat) {
    var d = c.need && c.need.dir; if (!d) return;
    if (flat) K.flatArrow(c.g, x, y, r, d, C.green, true); else K.rotArrow(c.g, x, y, r, d > 0 ? -62 : -118, 52 * d, C.green, true);
  }

  add({ id: 'fan', name: '환풍기', need: { kind: 'rot', axis: 'h', dir: 1, speedMin: 4 }, ports: { in: { x: 176, y: 138 } },
    draw: function (c) {
      var g = c.g, i, b, wind = [];
      K.path(g, 'M166 138L148 292H204L186 138Z', C.steel); K.rect(g, 128, 284, 96, 14, C.steelD, 4);
      K.circle(g, 176, 138, 112, '#e3f1f4', { 'stroke-width': 5 });
      b = K.group(g); for (i = 0; i < 4; i++) K.path(b, 'M0 0C24 -36 50 -74 18 -102C-10 -104 -22 -74 0 0Z', C.teal, { transform: 'rotate(' + i * 90 + ')' });
      K.circle(g, 176, 138, 82, 'none', { 'stroke-width': 1.5, opacity: 0.5 }); K.circle(b, 0, 0, 17, C.tealD);
      goal(c, 176, 138, 126);
      for (i = 0; i < 3; i++) wind.push(K.path(g, '', 'none', { stroke: '#7fb6cf', 'stroke-width': 5 }));
      return { update: function (t, a, o, s) {
        K.place(b, 176, 138, s.in); var on = s.mode === 'run' && Math.abs(s.in) > 1, rev = s.in < 0 && c.need.dir === 1;
        wind.forEach(function (n, i) { var u = K.mod(t * 1.1 + i * 0.33, 1), x = rev ? 334 - 32 * u : 294 + 26 * u; n.setAttribute('d', 'M' + x.toFixed(1) + ' ' + (86 + i * 52) + 'q6 -9 12 0t12 0'); n.setAttribute('opacity', on ? Math.sin(u * PI).toFixed(2) : 0); });
      } };
    } });

  /* 막대/줄의 직선 운동 → 도르래를 거쳐 짐이 올라간다. o: {top, x(짐 줄 x), load(그룹), y0(처음 높이), travel} */
  function pulls(s, need, ropeIn) { return !!ropeIn || (!!s && s.dir < 0 && need.dir !== 1); } // 왼쪽(앞 칸 쪽)으로 당겨서 올리는 경우
  function liftPort(s, need, ropeIn) { return { in: { x: 20, y: pulls(s, need, ropeIn) ? 150 : 156 } }; }
  function ropeLift(c, o) {
    var g = c.g, pull = pulls(c.inSig, c.need, c.ropeIn), r = 17, px = o.px || 46, P1 = { x: pull ? o.x - 3 * r : px, y: 150 - r }, P2 = { x: px, y: o.top }, P3 = { x: o.x - r, y: o.top };
    var bar = K.rod(g, { w: 12 }), ps = [K.pulley(g, { x: P1.x, y: P1.y, r: r - 3 }), K.pulley(g, { x: P3.x, y: P3.y, r: r - 3 })]; if (!pull) ps.push(K.pulley(g, { x: P2.x, y: P2.y, r: r - 3 }));
    var rp = K.rope(g), lug = K.circle(g, 0, 0, 5, C.red, { 'stroke-width': 2 });
    return function (s) {
      var up = o.travel * s.p, x = pull ? 20 + (c.ropeIn ? 0 : s.in) : px + 14 + s.in; // p: 부하 진행도
      var y = o.y0 - up; if (!pull) bar(20 + s.in - 12, 156, x + 4, 156); K.set(lug, { cx: pull ? 150 - up : x, cy: 150 });
      if (pull) rp('M' + x + ' 150H' + P1.x + 'A' + r + ' ' + r + ' 0 0 0 ' + (P1.x + r) + ' ' + P1.y + 'V' + P3.y + 'A' + r + ' ' + r + ' 0 0 1 ' + (P3.x + r) + ' ' + P3.y + 'V' + y);
      else rp('M' + x + ' 150H' + P1.x + 'A' + r + ' ' + r + ' 0 0 1 ' + (P1.x - r) + ' ' + P1.y + 'V' + P2.y + 'A' + r + ' ' + r + ' 0 0 1 ' + P2.x + ' ' + (P2.y - r) + 'H' + P3.x + 'A' + r + ' ' + r + ' 0 0 1 ' + (P3.x + r) + ' ' + P3.y + 'V' + y);
      ps.forEach(function (q, i) { q.turn((i === 1 || !pull && i === 0 ? 1 : -1) * up / r); }); K.place(o.load, o.x, y);
      return up;
    };
  }

  add({ id: 'bucket_well', name: '우물 두레박', need: { kind: 'lin', dir: 1, forceMin: 1 }, travel: 110, ports: liftPort,
    draw: function (c) {
      var g = c.g;
      K.rect(g, 14, 14, 300, 14, C.wood, 4); K.rect(g, 66, 26, 12, 274, C.wood, 2); K.rect(g, 300, 26, 12, 274, C.wood, 2);
      K.rect(g, 196, 208, 100, 92, C.stone); K.rect(g, 212, 202, 68, 98, '#34526c'); K.rect(g, 213.5, 274, 65, 26, C.water, 0, { stroke: 'none' });
      K.path(g, 'M196 232H212M196 256H212M196 280H212M280 232H296M280 256H296M280 280H296', 'none', { 'stroke-width': 2 });
      var b = K.group(g); K.path(b, 'M-20 22Q0 -18 20 22', 'none', { 'stroke-width': 3 }); K.path(b, 'M-24 20H24L18 54H-18Z', C.wood); K.path(b, 'M-22 31H22M-20 44H20', 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.ellipse(b, 0, 20, 22, 4, C.waterL, { 'stroke-width': 2 });
      var lift = ropeLift(c, { top: 44, x: 246, load: b, y0: 226, travel: 110 });
      K.rect(g, 188, 198, 26, 13, C.steel, 3); K.rect(g, 278, 198, 26, 13, C.steel, 3);
      if (c.need.dir) K.arrow(g, 284, 182, 284, 128, C.green, true);
      var drops = [0, 1, 2].map(function () { return K.circle(g, 0, 0, 3.5, C.water, { 'stroke-width': 1 }); });
      return { update: function (t, a, o, s) { var up = lift(s), y = 226 - up + 56; drops.forEach(function (n, i) { var u = K.mod(t * 1.4 + i / 3, 1); K.set(n, { cx: 236 + i * 10, cy: y + u * (270 - y), opacity: s.mode === 'run' && up > 30 ? 1 - u : 0 }); }); } };
    } });

  add({ id: 'crane_hook', name: '크레인', need: { kind: 'lin', dir: 1, forceMin: 4 }, travel: 110, ports: liftPort,
    draw: function (c) {
      var g = c.g, i, d = '', w = c.need.forceMin || 1;
      for (i = 0; i < 9; i++) d += 'M' + (84 + (i % 2) * 24) + ' ' + (52 + i * 27) + 'L' + (84 + ((i + 1) % 2) * 24) + ' ' + (79 + i * 27);
      K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.ink, 'stroke-width': 8 }); K.path(g, d, 'none', { 'stroke-width': 6 }); K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.brass, 'stroke-width': 4 }); K.path(g, d, 'none', { stroke: C.brass, 'stroke-width': 3 });
      K.path(g, 'M20 12H316V30H20Z', C.brass); d = 'M20 30'; for (i = 0; i < 15; i++) d += 'L' + (30 + i * 20) + ' ' + (i % 2 ? 30 : 12); K.path(g, d, 'none', { 'stroke-width': 2 });
      K.rect(g, 66, 290, 62, 10, C.steelD, 2);
      var b = K.group(g), box = 54; K.path(b, 'M0 0V8M-5 8h10v6c0 12 -16 10 -14 0', 'none', { stroke: C.ink, 'stroke-width': 5 }); K.path(b, 'M0 20L-' + box / 2 + ' 42M0 20L' + box / 2 + ' 42', 'none', { 'stroke-width': 3 });
      K.rect(b, -38, 42, 76, 52, C.wood, 3); K.path(b, 'M-38 54H38M-38 82H38M-22 42V94M22 42V94', 'none', { 'stroke-width': 2, stroke: C.woodD }); K.rect(b, -24, 56, 48, 24, C.paper, 4, { 'stroke-width': 2 }); K.label(b, 0, 74, '힘 ' + Math.round(w * 10) / 10, { 'font-size': 16 }).setAttribute('style', 'font-size:16px');
      var lift = ropeLift(c, { top: 46, x: 246, load: b, y0: 204, travel: 110 });
      if (c.need.dir) K.arrow(g, 308, 250, 308, 190, C.green, true);
      return { update: function (t, a, o, s) { lift(s); } };
    } });

  add({ id: 'sliding_gate', name: '미닫이 교문', need: { kind: 'lin', dir: 1, forceMin: 1 }, travel: 104, ports: { in: { x: 22, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X0 = 76, W = 132;
      K.rect(g, 66, 84, 140, 216, '#cfeaf7'); K.rect(g, 96, 118, 96, 126, '#f6e3c4', 0, { 'stroke-width': 2 }); K.path(g, 'M88 120L144 92L200 120Z', C.red, { 'stroke-width': 2 }); for (i = 0; i < 4; i++) K.rect(g, 104 + (i % 2) * 50, 130 + (i > 1 ? 34 : 0), 28, 20, '#9fd2ee', 2, { 'stroke-width': 1.5 }); K.rect(g, 66, 262, 140, 38, '#9fc58a', 0, { 'stroke-width': 2 });
      var kid = K.group(g); K.person(kid, 0, 0, C.brass, 0.82); var wave = K.path(g, '', 'none', { stroke: C.skin, 'stroke-width': 8 });
      K.rect(g, 206, 110, 130, 190, '#d98f74'); for (i = 0; i < 6; i++) K.path(g, 'M206 ' + (138 + i * 27) + 'H336', 'none', { 'stroke-width': 1.5, opacity: 0.35 }); K.rect(g, 202, 98, 138, 14, C.steel, 3);
      K.rect(g, 196, 74, 22, 226, C.steel, 3); K.rect(g, 192, 62, 30, 14, C.steelD, 3); var lamp = K.circle(g, 207, 52, 10, C.red); K.path(g, 'M30 296H338', 'none', { stroke: C.steelD, 'stroke-width': 7 });
      K.rect(g, 52, 74, 20, 226, C.steel, 3); K.rect(g, 48, 62, 28, 14, C.steelD, 3);
      var gate = K.group(g); K.rect(gate, X0, 106, W, 12, C.tealD, 3); K.rect(gate, X0, 268, W, 14, C.tealD, 3); for (i = 0; i < 8; i++) K.rect(gate, X0 + 4 + i * 16.4, 118, 9, 150, C.teal, 2, { 'stroke-width': 2 });
      K.path(gate, 'M' + (X0 + 8) + ' 262L' + (X0 + W - 8) + ' 124', 'none', { 'stroke-width': 9 }); K.path(gate, 'M' + (X0 + 8) + ' 262L' + (X0 + W - 8) + ' 124', 'none', { stroke: C.teal, 'stroke-width': 5 }); K.circle(gate, X0 + 24, 288, 8, C.steel); K.circle(gate, X0 + W - 24, 288, 8, C.steel);
      var bar = K.rod(g, { w: 12 }); if (c.need.dir) K.arrow(g, 238, 84, 300, 84, C.green, true);
      return { update: function (t, a, o, s) {
        var x = 104 * s.p; K.place(gate, x, 0); bar(10 + s.in, 150, X0 + 6 + x, 150); var open = s.p > 0.85; lamp.setAttribute('fill', open ? '#4fd07f' : C.red);
        var hop = open ? Math.abs(Math.sin(t * 7)) * 8 : 0; K.place(kid, 128, 292 - hop); wave.setAttribute('d', open ? 'M142 ' + (202 - hop) + 'L158 ' + (186 - hop) + 'L' + (162 + 6 * Math.sin(t * 12)).toFixed(1) + ' ' + (166 - hop) : 'M142 202L148 222L146 240');
      } };
    } });

  add({ id: 'stamp_hammer', name: '도장 망치', need: { kind: 'recip', speedMax: 4 }, ports: { in: { x: 74, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 74, PY = 62, HX = 184, i; // 홈이 파인 ㄱ자 지레: 막대가 오른쪽으로 밀면 망치가 올라간다
      K.path(g, 'M60 300V44H88V300Z', C.wood); K.rect(g, 52, 20, 250, 22, C.wood, 4); K.rect(g, 262, 40, 20, 260, C.wood); K.rect(g, HX - 24, 96, 48, 14, C.woodD, 2); K.path(g, 'M88 103H' + (HX - 24) + 'M' + (HX + 24) + ' 103H262', 'none', { 'stroke-width': 9, stroke: C.woodD });
      K.rect(g, 110, 262, 226, 14, C.steelD, 7); K.rect(g, HX - 30, 274, 60, 26, C.steel);
      var plates = [0, 1, 2, 3].map(function () { var q = K.group(g); K.rect(q, -25, 244, 50, 18, C.steel, 3); var st = K.path(q, 'M0 -9l2.6 5.8 6.3 .7-4.7 4.2 1.3 6.2L0 3.8l-5.5 3.1 1.3-6.2-4.7-4.2 6.3-.7Z', C.red, { 'stroke-width': 1, transform: 'translate(0 254)' }); return { g: q, st: st }; });
      var ram = K.group(g); K.rect(ram, HX - 7, 40, 14, 130, C.steel, 2); K.rect(ram, HX - 32, 166, 64, 52, C.red, 6); K.rect(ram, HX - 22, 218, 44, 14, C.steelD, 3); K.label(ram, HX, 200, '쿵!').setAttribute('fill', '#fff');
      var lev = K.group(g); K.path(lev, 'M-9 -9H122V9H9V104H-9Z', C.brass); K.rect(lev, 84, -4, 34, 8, C.paper, 4, { 'stroke-width': 2 }); K.rect(lev, -4, 72, 8, 28, C.paper, 4, { 'stroke-width': 2 }); K.circle(lev, 0, 0, 8, C.paper);
      var p1 = K.circle(g, 0, 0, 6, C.steel, { 'stroke-width': 2 }), p2 = K.circle(ram, HX, PY, 6, C.steel, { 'stroke-width': 2 }), bang = K.group(g, HX, 242), bar = K.rod(g, { w: 11 }); K.path(bang, 'M-38 -4L-58 -14M-40 8H-62M38 -4L58 -14M40 8H62', 'none', { stroke: C.red, 'stroke-width': 5 });
      var hits = 0, hi = false, at = -9;
      return { update: function (t, a, o, s) {
        // 지레 팔의 홈: 막대가 x 만큼 밀면 망치 핀은 110·x/88 만큼 올라간다. 가장 낮은 자세(lo)에서 판에 닿는다
        var f = s.in / 88, low = Math.min(s.lo, s.in) / 88, lift = 110 * (f - low), first;
        if (t === 0) { hits = 0; hi = false; at = -9; }
        K.place(lev, PX, PY, -Math.atan(f)); K.place(ram, 0, 12 - lift); K.set(p2, { cy: PY - 12 - 110 * low }); K.set(p1, { cx: PX + s.in, cy: 150 }); bar(PX - 24 + s.in, 150, PX + s.in, 150);
        if (s.mode === 'run') { if (lift > 25) hi = true; if (hi && lift < 4) { hi = false; hits++; at = t; } }
        bang.setAttribute('opacity', t - at < 0.2 ? 1 : 0);
        var sh = hits ? hits - 1 + K.ease((t - at - 0.12) / 0.4) : 0; first = Math.floor(sh) - 1;
        plates.forEach(function (q, i) { var k = first + i, X = HX + (sh - k) * 72; K.place(q.g, X, 0); q.g.setAttribute('opacity', K.clamp(Math.min(X - 116, 334 - X) / 22, 0, 1)); q.st.setAttribute('opacity', k < hits ? 1 : 0); });
      } };
    } });

  add({ id: 'saw', name: '통나무 톱', need: { kind: 'recip', speedMax: 4, forceMin: 2 }, ports: { in: { x: 24, y: 150 } },
    draw: function (c) {
      var g = c.g, i, LX = 192, R = 50, CUT = 46, d = 'M0 0';
      var log = K.group(K.clip(g, 90, 40, 210, 252)); K.rect(log, LX - 8, 60, 16, 60, C.steel); K.path(log, 'M' + (LX - 64) + ' 62H' + (LX + 64) + 'L' + (LX + 48) + ' 40H' + (LX - 48) + 'Z', C.woodD); K.circle(log, LX, 0, R, C.woodD); K.circle(log, LX, 0, R - 8, '#eec48f', { 'stroke-width': 2 }); [30, 19, 9].forEach(function (q) { K.circle(log, LX, 0, q, 'none', { 'stroke-width': 1.5, stroke: C.wood }); });
      var kerf = K.path(g, '', '#5b3d22', { 'stroke-width': 1.5, 'fill-opacity': 0.45 }); K.rect(g, LX - 34, 286, 68, 14, C.wood, 3);
      K.rect(g, 34, 136, 34, 28, C.steelD, 4); K.rect(g, 45, 164, 12, 136, C.steel);
      var saw = K.group(g); d = 'M82 146H302V157'; for (i = 0; i < 22; i++) d += 'l-5 8l-5 -8';
      [[13, C.ink], [8, C.teal]].forEach(function (q) { K.path(saw, 'M84 150V104Q192 72 300 104V150', 'none', { 'stroke-width': q[0], stroke: q[1] }); });
      K.path(saw, d + 'Z', C.steel, { 'stroke-width': 2 }); K.rect(saw, 10, 144, 78, 12, C.steel, 2);
      var dust = K.particles(g, 10, C.woodD, 3, function (u, i) { return [LX + (i % 2 ? 1 : -1) * (36 + 24 * u + i * 2), 162 + 120 * u * u]; });
      return { update: function (t, a, o, s) {
        K.place(saw, s.in, 0); var cut = s.ok ? K.clamp((t - 0.5) * 7, 0, CUT) : 0, cy = 164 + R - cut, h = Math.sqrt(Math.max(0, R * R - Math.pow(cy - 164, 2)));
        K.place(log, 0, cy); kerf.setAttribute('d', cut > 0 ? 'M' + (LX - h) + ' 164A' + R + ' ' + R + ' 0 0 1 ' + (LX + h) + ' 164Z' : ''); dust(t, cut > 0 && cut < CUT);
      } };
    } });

  add({ id: 'drill', name: '드릴 기계', need: { kind: 'rot', axis: 'v', dir: 1, speedMin: 1 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 150, y: 46 } : { x: 150, y: 58 } }; },
    draw: function (c) {
      var g = c.g, i, X = 150, h = c.inSig && c.inSig.axis === 'h', marks = [], hi = null, lo = null;
      K.rect(g, 232, 30, 30, 262, C.steel, 3); K.rect(g, 110, 282, 190, 16, C.steelD, 4); K.rect(g, 82, 236, 160, 14, C.steelD, 4); K.path(g, 'M200 250L232 276V250Z', C.steel);
      var chips = K.particles(g, 8, C.wood, 3.5, function (u, i) { var k = i % 2 ? 1 : -1; return [X + k * (12 + 40 * u), 190 - 50 * u + 90 * u * u]; }, 1.5);
      var spin = K.group(g); K.rect(spin, X - 8, 30, 16, 110, C.steel, 2); K.path(spin, 'M' + (X - 17) + ' 132H' + (X + 17) + 'L' + (X + 9) + ' 154H' + (X - 9) + 'Z', C.brass); K.path(spin, 'M' + (X - 6) + ' 154H' + (X + 6) + 'V196L' + X + ' 206L' + (X - 6) + ' 196Z', C.steelD, { 'stroke-width': 2 });
      var cl = K.clip(spin, X - 7, 154, 14, 48); for (i = 0; i < 6; i++) marks.push(K.path(cl, '', 'none', { 'stroke-width': 3.5 }));
      var wood = K.group(g); K.rect(wood, X - 52, 196, 104, 40, C.wood, 3); K.path(wood, 'M' + (X - 44) + ' 210h30M' + (X + 12) + ' 222h32', 'none', { stroke: C.woodD, 'stroke-width': 2.5 }); var hole = K.rect(g, X - 6, 197, 12, 1, '#5b3d22', 0, { 'stroke-width': 1.5 });
      K.rect(g, X - 38, 76, 150, 34, C.red, 8); K.label(g, X + 32, 100, '드릴').setAttribute('style', 'font-size:18px'); K.rect(g, X - 14, 110, 28, 12, C.steelD, 2);
      var top; if (h) { lo = K.bevelSide(g, { x: X, y: 70, r: 24, h: 9, N: 12 }); hi = K.gear(g, { x: X, y: 46, m: 4, N: 12, fill: C.redL, dark: C.red }); } else top = K.flatPulley(g, { x: X, y: 58, r: 24, h: 14 });
      if (c.need.dir) K.flatArrow(g, X, 26, 38, c.need.dir, C.green, true);
      return { update: function (t, a, o, s) {
        if (h) { hi.turn(s.in); lo.turn(s.in); } else top.turn(s.in);
        var dn = s.ok ? K.clamp((t - 0.4) * 8, 0, 30) : 0; K.place(spin, 0, dn - 12); hole.setAttribute('height', Math.max(0.5, dn - 2)); hole.setAttribute('opacity', dn > 3 ? 0.7 : 0); chips(t, dn > 3 && dn < 30);
        marks.forEach(function (n, i) { var y = 150 + K.mod(s.in / TAU * 12 + i * 12, 72); n.setAttribute('d', 'M' + (X - 8) + ' ' + y.toFixed(1) + 'L' + (X + 8) + ' ' + (y - 8).toFixed(1)); });
      } };
    } });

  add({ id: 'grindstone', name: '숫돌', need: { kind: 'rot', axis: 'h' },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'v' ? { x: 150, y: 250 } : { x: 140, y: 168 } }; },
    draw: function (c) {
      var g = c.g, i, v = c.inSig && c.inSig.axis === 'v', w, turn, tip;
      if (v) { // 눕혀 놓은 숫돌(세로축)
        K.rect(g, 60, 276, 180, 22, C.woodD, 4); K.shaft(g, 150, 196, 150, 278, 16);
        K.path(g, 'M50 168V190A100 32 0 0 0 250 190V168Z', C.stoneD); K.ellipse(g, 150, 168, 100, 32, C.stone); K.ellipse(g, 150, 168, 24, 8, C.steel); var ms = []; for (i = 0; i < 6; i++) ms.push(K.circle(g, 0, 0, 3.5, C.stoneD, { stroke: 'none' }));
        turn = function (a) { ms.forEach(function (n, i) { var q = a + i * TAU / 6; K.set(n, { cx: 150 + 74 * Math.cos(q), cy: 168 + 23.7 * Math.sin(q) }); }); }; tip = [212, 158]; goal(c, 150, 204, 112, true);
      } else {
        K.path(g, 'M62 236L48 298M218 236L232 298', 'none', { 'stroke-width': 12, stroke: C.woodD });
        w = K.group(g); K.circle(w, 0, 0, 82, C.stone); K.circle(w, 0, 0, 72, 'none', { 'stroke-width': 1.5, opacity: 0.4 }); for (i = 0; i < 9; i++) K.circle(w, (30 + i * 13 % 36) * Math.cos(i * 2.2), (30 + i * 13 % 36) * Math.sin(i * 2.2), 3.5, C.stoneD, { stroke: 'none' }); K.rect(w, -16, -16, 32, 32, C.wood, 3); K.hub(w, 9);
        K.path(g, 'M44 206H236L220 262H60Z', C.wood); K.path(g, 'M52 222H228', 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.rect(g, 132, 160, 16, 66, C.steel, 3, { opacity: 0 });
        turn = function (a) { K.place(w, 140, 168, a); }; tip = [201, 113]; goal(c, 140, 168, 97);
      }
      K.person(g, 300, 300, C.teal);
      // 낫칼: 손잡이는 사람 손에
      K.path(g, 'M' + (tip[0] - 14) + ' ' + (tip[1] - 12) + 'L' + tip[0] + ' ' + tip[1] + 'L262 168L268 158Z', C.steel, { 'stroke-width': 2 }); K.path(g, 'M264 162L284 178', 'none', { 'stroke-width': 13 }); K.path(g, 'M264 162L284 178', 'none', { stroke: C.woodD, 'stroke-width': 8 }); K.arm(g, 290, 196, 20)(276, 172);
      var sp = K.particles(g, 12, '#ffb020', 3.2, function (u, i) { return v ? [tip[0] - 8 - (30 + i * 5) * u, tip[1] - (26 + i * 4) * u + 46 * u * u] : [tip[0] + dir * (24 + i * 2) * u, tip[1] + 4 + dir * (34 + i * 4) * u + 24 * u * u]; }, 2), dir = c.inSig && c.inSig.dir < 0 ? -1 : 1; // 불꽃은 숫돌 겉면이 도는 쪽으로 튄다
      return { update: function (t, a, o, s) { turn(s.in); sp(t, s.ok); } };
    } });

  add({ id: 'conveyor', name: '컨베이어', need: { kind: 'rot', axis: 'h', dir: 1, speedMax: 2, forceMin: 2 }, ports: { in: { x: 62, y: 196 } },
    draw: function (c) {
      var g = c.g, i, r = 24, A = { x: 62, y: 196, r: r }, B = { x: 262, y: 196, r: r }, boxes = [], col = [C.red, C.brass, C.teal, '#4a8fd0'];
      K.path(g, 'M70 196L56 298M254 196L268 298', 'none', { 'stroke-width': 12, stroke: C.steelD }); K.rect(g, 62, 210, 200, 10, C.steelD);
      for (i = 0; i < 5; i++) (function () { var q = K.group(g); K.rect(q, -22, -44, 44, 44, C.wood, 3); K.path(q, 'M-22 -28H22M0 -44V-28', 'none', { 'stroke-width': 2, stroke: C.woodD }); K.circle(q, 0, -13, 8, col[i % 4], { 'stroke-width': 2 }); boxes.push(q); })();
      var mv = K.belt(g, A, B, { w: 9 }), w = [A, B].map(function (q) { return K.pulley(g, { x: q.x, y: q.y, r: 15, fill: C.steel, dark: C.steelD }); });
      K.path(g, 'M292 236H338V288H300Z', C.teal); K.circle(g, 310, 290, 8, C.steel); K.circle(g, 332, 290, 8, C.steel);
      if (c.need.dir) { if (c.need.dir > 0) K.arrow(g, 130, 112, 200, 112, C.green, true); else K.arrow(g, 200, 112, 130, 112, C.green, true); }
      return { update: function (t, a, o, s) {
        mv(s.in * r); w.forEach(function (q) { q.turn(s.in); });
        boxes.forEach(function (q, i) { var x = K.mod(s.in * r + i * 66, 330) - 14, y = 168, k = 0; if (x > 270) { k = (x - 270) / 46; y += 80 * k * k; } K.place(q, x + 10, y, k * 0.5); q.setAttribute('opacity', K.clamp(Math.min((x - 44) / 18, (312 - x) / 14), 0, 1).toFixed(2)); });
      } };
    } });

  /* 세로축이면 눕힌 회전 무대, 가로축이면 정면으로 보이는 회전판 */
  add({ id: 'turntable', name: '회전판', need: { kind: 'rot', axis: 'v', speedMax: 2 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 170, y: 142 } : { x: 170, y: 246 } }; },
    draw: function (c) {
      var g = c.g, i, h = c.inSig && c.inSig.axis === 'h', col = [C.red, C.brass, C.teal, '#4a8fd0', '#b58bd6', '#8fbf78'];
      if (h) {
        K.path(g, 'M160 142L120 298H220L180 142Z', C.woodD); var w = K.group(g); K.circle(w, 0, 0, 112, C.paper, { 'stroke-width': 5 });
        for (i = 0; i < 6; i++) { var a0 = i * PI / 3, a1 = a0 + PI / 3; K.path(w, 'M0 0L' + 104 * Math.cos(a0) + ' ' + 104 * Math.sin(a0) + 'A104 104 0 0 1 ' + 104 * Math.cos(a1) + ' ' + 104 * Math.sin(a1) + 'Z', col[i], { 'stroke-width': 2 }); var q = K.group(w, 72 * Math.cos(a0 + PI / 6), 72 * Math.sin(a0 + PI / 6)); K.path(q, 'M0 -13l3.8 8.4 9.2 1-6.9 6.2 1.9 9L0 7l-8 4.6 1.9-9-6.9-6.2 9.2-1Z', '#fff', { 'stroke-width': 1.5 }); }
        K.circle(w, 0, 0, 20, C.steel); K.hub(w, 10); K.path(g, 'M170 22L158 4H182Z', C.ink); goal(c, 170, 142, 127);
        return { update: function (t, a, o, s) { K.place(w, 170, 142, s.in); } };
      }
      K.rect(g, 90, 284, 160, 14, C.steelD, 4); K.path(g, 'M110 284V206M230 284V206', 'none', { 'stroke-width': 9, stroke: C.woodD }); K.shaft(g, 170, 190, 170, 284, 16);
      K.path(g, 'M50 170V188A120 38.4 0 0 0 290 188V170Z', C.woodD); K.ellipse(g, 170, 170, 120, 38.4, C.wood); K.ellipse(g, 170, 170, 106, 33, '#e6b27d', { 'stroke-width': 1.5 }); K.path(g, 'M170 170V60', 'none', { 'stroke-width': 10 }); K.path(g, 'M170 170V60', 'none', { stroke: C.brass, 'stroke-width': 5 });
      var layer = K.group(g), dolls = [], face = !(c.inSig && c.inSig.dir < 0); // 목마는 도는 쪽을 바라본다
      for (i = 0; i < 5; i++) { var d = K.group(layer), s1 = K.group(d); K.path(s1, 'M0 4V-94', 'none', { 'stroke-width': 3 }); // 목마
        K.path(s1, 'M-22 -12V2M-12 -12V2M10 -12V2M19 -12V2', 'none', { 'stroke-width': 5 }); K.path(s1, 'M-26 -26Q-4 -20 8 -28L16 -48L32 -40L30 -32L22 -32L24 -12Q0 -4 -24 -10Z', col[i]); K.circle(s1, 22, -39, 1.8, C.ink); K.path(s1, 'M-26 -24q-10 4 -8 16', 'none', { 'stroke-width': 4 }); dolls.push({ g: d, s: s1 }); }
      K.path(g, 'M60 66Q170 4 280 66Q264 82 246 68Q226 84 208 69Q188 86 170 70Q152 86 132 69Q114 84 94 68Q76 82 60 66Z', C.red); K.circle(g, 170, 30, 7, C.brass); goal(c, 170, 196, 134, true);
      return { update: function (t, a, o, s) {
        var l = dolls.map(function (d, i) { var q = s.in + i * TAU / 5; return { d: d, x: 170 + 88 * Math.cos(q), y: 170 + 28 * Math.sin(q), z: Math.sin(q) }; });
        l.sort(function (p, q) { return p.z - q.z; }).forEach(function (o, i) { var k = 0.86 + 0.14 * o.z; o.d.g.setAttribute('transform', 'translate(' + o.x.toFixed(1) + ' ' + o.y.toFixed(1) + ') scale(' + ((o.z < 0) === face ? k : -k).toFixed(3) + ' ' + k.toFixed(3) + ')'); if (layer.children[i] !== o.d.g) layer.insertBefore(o.d.g, layer.children[i]); });
      } };
    } });
})(window.G507);
