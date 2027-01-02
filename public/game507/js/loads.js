/* 기계공방 507 — 부하(기계가 하는 일). 340×300, 바닥 y=300, 기본 입력 높이 y=150 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름
  function add(d) { G.registerLoad(d); }
  // 목표 방향 화살표(need.dir 이 있을 때만)
  function goal(c, x, y, r, flat) {
    var d = c.need && c.need.dir; if (!d) return;
    if (flat) K.flatArrow(c.g, x, y, r, d, C.green, true); else K.rotArrow(c.g, x, y, r, d > 0 ? -62 : -118, 52 * d, C.green, true);
  }

  add({ id: 'fan', name: '환풍기', looks: { desk: '선풍기', vent: '환풍기' }, need: { kind: 'rot', axis: 'h', dir: 1, speedMin: 4 }, ports: { in: { x: 176, y: 138 } },
    draw: function (c) {
      var g = c.g, i, b, wind = [];
      if (lookOf(c) === 'vent') { // 벽에 뚫어 단 환풍기
        K.rect(g, 52, 10, 250, 290, '#f3e6cf', 0, { 'stroke-width': 2 });
        var tile = ''; for (i = 0; i < 6; i++) tile += 'M52 ' + (52 + i * 44) + 'H302'; for (i = 1; i < 5; i++) tile += 'M' + (52 + i * 50) + ' 10V300';
        K.path(g, tile, 'none', { stroke: '#d9c7a6', 'stroke-width': 1.5 });
        K.rect(g, 62, 24, 228, 228, C.steel, 20, { 'stroke-width': 5 });
        [[78, 40], [274, 40], [78, 236], [274, 236]].forEach(function (q) { K.circle(g, q[0], q[1], 6, C.steelD, { 'stroke-width': 2 }); });
      } else { K.path(g, 'M166 138L148 292H204L186 138Z', C.steel); K.rect(g, 128, 284, 96, 14, C.steelD, 4); }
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

  add({ id: 'crane_hook', name: '크레인', looks: { piano: '크레인', stone: '크레인' }, need: { kind: 'lin', dir: 1, forceMin: 4 }, travel: 110, ports: liftPort,
    draw: function (c) {
      var g = c.g, i, d = '', w = c.need.forceMin || 1;
      for (i = 0; i < 9; i++) d += 'M' + (84 + (i % 2) * 24) + ' ' + (52 + i * 27) + 'L' + (84 + ((i + 1) % 2) * 24) + ' ' + (79 + i * 27);
      K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.ink, 'stroke-width': 8 }); K.path(g, d, 'none', { 'stroke-width': 6 }); K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.brass, 'stroke-width': 4 }); K.path(g, d, 'none', { stroke: C.brass, 'stroke-width': 3 });
      K.path(g, 'M20 12H316V30H20Z', C.brass); d = 'M20 30'; for (i = 0; i < 15; i++) d += 'L' + (30 + i * 20) + ' ' + (i % 2 ? 30 : 12); K.path(g, d, 'none', { 'stroke-width': 2 });
      K.rect(g, 66, 290, 62, 10, C.steelD, 2);
      var b = K.group(g), box = 54; K.path(b, 'M0 0V8M-5 8h10v6c0 12 -16 10 -14 0', 'none', { stroke: C.ink, 'stroke-width': 5 }); K.path(b, 'M0 20L-' + box / 2 + ' 42M0 20L' + box / 2 + ' 42', 'none', { 'stroke-width': 3 });
      var look = lookOf(c), ty = 56;
      if (look === 'piano') { // 업라이트 피아노
        ty = 46;
        K.rect(b, -40, 42, 80, 48, '#3d2b2b', 5); K.rect(b, -42, 40, 84, 7, '#5a3f38', 2);
        K.rect(b, -43, 72, 86, 14, '#fff', 2, { 'stroke-width': 2 });
        var keys = ''; for (i = 1; i < 12; i++) keys += 'M' + (-43 + i * 7.17).toFixed(1) + ' 73V85'; K.path(b, keys, 'none', { 'stroke-width': 1 });
        [-34, -27, -13, -6, 1, 15, 22, 35].forEach(function (x) { K.rect(b, x - 2, 72, 4, 8, C.ink, 0, { stroke: 'none' }); });
        K.path(b, 'M-35 90V96M35 90V96', 'none', { 'stroke-width': 7 });
      } else if (look === 'stone') { // 커다란 돌덩이
        ty = 60;
        K.path(b, 'M-36 45L-8 40L24 43L40 54L43 80L32 95L-6 93L-32 96L-43 78L-42 58Z', C.stone);
        K.path(b, 'M-36 45L-24 55L-42 58M24 43L28 55L40 54M32 95L26 84L43 80M-32 96L-26 85', 'none', { stroke: C.stoneD, 'stroke-width': 2.5 });
        [[-30, 70], [30, 68], [-12, 88], [14, 49]].forEach(function (q) { K.circle(b, q[0], q[1], 2.5, C.stoneD, { stroke: 'none' }); });
      } else { K.rect(b, -38, 42, 76, 52, C.wood, 3); K.path(b, 'M-38 54H38M-38 82H38M-22 42V94M22 42V94', 'none', { 'stroke-width': 2, stroke: C.woodD }); }
      K.rect(b, -24, ty, 48, 24, C.paper, 4, { 'stroke-width': 2 }); K.label(b, 0, ty + 18, '힘 ' + Math.round(w * 10) / 10, { 'font-size': 16 }).setAttribute('style', 'font-size:16px');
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

  add({ id: 'stamp_hammer', name: '도장 망치', looks: { mortar: '방아', tteok: '떡방아', forge: '증기 해머', wheel: '증기 해머' }, need: { kind: 'recip', speedMax: 4 }, ports: { in: { x: 74, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 74, PY = 62, HX = 184, i, look = lookOf(c), pound = look === 'mortar' || look === 'tteok', smith = look === 'forge' || look === 'wheel'; // 홈이 파인 ㄱ자 지레: 막대가 오른쪽으로 밀면 망치가 올라간다
      K.path(g, 'M60 300V44H88V300Z', C.wood); K.rect(g, 52, 20, 250, 22, C.wood, 4); K.rect(g, 262, 40, 20, 260, C.wood); K.rect(g, HX - 24, 96, 48, 14, C.woodD, 2); K.path(g, 'M88 103H' + (HX - 24) + 'M' + (HX + 24) + ' 103H262', 'none', { 'stroke-width': 9, stroke: C.woodD });
      if (!pound && !smith) { K.rect(g, 110, 262, 226, 14, C.steelD, 7); K.rect(g, HX - 30, 274, 60, 26, C.steel); }
      var plates = (pound || smith ? [] : [0, 1, 2, 3]).map(function () { var q = K.group(g); K.rect(q, -25, 244, 50, 18, C.steel, 3); var st = K.path(q, 'M0 -9l2.6 5.8 6.3 .7-4.7 4.2 1.3 6.2L0 3.8l-5.5 3.1 1.3-6.2-4.7-4.2 6.3-.7Z', C.red, { 'stroke-width': 1, transform: 'translate(0 254)' }); return { g: q, st: st }; });
      var ram = K.group(g); K.rect(ram, HX - 7, 40, 14, 130, C.steel, 2);
      if (pound) { // 나무 방앗공이
        K.rect(ram, HX - 24, 166, 48, 40, C.wood, 7); K.rect(ram, HX - 18, 204, 36, 28, C.wood, 14); K.path(ram, 'M' + (HX - 24) + ' 178H' + (HX + 24), 'none', { stroke: C.woodD, 'stroke-width': 5 });
      } else if (smith) { // 쇠망치 머리
        K.rect(ram, HX - 38, 166, 76, 52, '#56636e', 6); K.rect(ram, HX - 26, 218, 52, 14, C.steelD, 3); K.path(ram, 'M' + (HX - 38) + ' 176H' + (HX + 38), 'none', { stroke: C.steel, 'stroke-width': 4 });
      } else { K.rect(ram, HX - 32, 166, 64, 52, C.red, 6); K.rect(ram, HX - 22, 218, 44, 14, C.steelD, 3); }
      K.label(ram, HX, 200, '쿵!').setAttribute('fill', '#fff');
      var lev = K.group(g); K.path(lev, 'M-9 -9H122V9H9V104H-9Z', C.brass); K.rect(lev, 84, -4, 34, 8, C.paper, 4, { 'stroke-width': 2 }); K.rect(lev, -4, 72, 8, 28, C.paper, 4, { 'stroke-width': 2 }); K.circle(lev, 0, 0, 8, C.paper);
      var p1 = K.circle(g, 0, 0, 6, C.steel, { 'stroke-width': 2 }), p2 = K.circle(ram, HX, PY, 6, C.steel, { 'stroke-width': 2 }), bang = K.group(g, HX, 242), bar = K.rod(g, { w: 11 }); K.path(bang, 'M-38 -4L-58 -14M-40 8H-62M38 -4L58 -14M40 8H62', 'none', { stroke: C.red, 'stroke-width': 5 });
      var work = null, bits = null;
      if (pound) { // 절구(공이가 속으로 들어가게 맨 앞에 그린다)
        var grain = look === 'tteok' ? null : [0, 1, 2, 3, 4, 5, 6].map(function (k) { return K.ellipse(g, HX - 36 + k * 12, 236, 4, 5.5, '#e9b949', { 'stroke-width': 1.5 }); });
        if (!grain) work = K.path(g, '', '#fffdf6');
        bits = grain;
        K.path(g, 'M' + (HX - 54) + ' 238Q' + (HX - 54) + ' 276 ' + (HX - 24) + ' 282L' + (HX - 34) + ' 298H' + (HX + 34) + 'L' + (HX + 24) + ' 282Q' + (HX + 54) + ' 276 ' + (HX + 54) + ' 238Z', look === 'tteok' ? C.stone : C.woodD);
        K.path(g, 'M' + (HX - 53) + ' 250H' + (HX + 53), 'none', { 'stroke-width': 3 });
      } else if (smith) { // 모루와 벌겋게 달군 쇠
        K.path(g, 'M' + (HX - 56) + ' 256H' + (HX + 40) + 'Q' + (HX + 76) + ' 258 ' + (HX + 78) + ' 262Q' + (HX + 54) + ' 272 ' + (HX + 22) + ' 272L' + (HX + 30) + ' 298H' + (HX - 30) + 'L' + (HX - 22) + ' 272Q' + (HX - 46) + ' 270 ' + (HX - 56) + ' 256Z', C.steelD);
        if (look === 'wheel') { // 눕혀 놓은 기차 바퀴
          work = K.group(g); K.ellipse(work, 0, 0, 52, 10, '#ff9a2e'); K.ellipse(work, 0, 0, 36, 6, '#ffd24d', { 'stroke-width': 2 });
          K.path(work, 'M-36 0H36M-18 -5L18 5M-18 5L18 -5', 'none', { stroke: '#e2604a', 'stroke-width': 3 }); K.ellipse(work, 0, 0, 9, 3, C.steelD, { 'stroke-width': 2 });
        } else { work = K.group(g); K.rect(work, -46, -6, 92, 12, '#ff9a2e', 4); K.path(work, 'M-30 -1H30', 'none', { stroke: '#ffd24d', 'stroke-width': 4 }); K.path(g, 'M' + (HX + 46) + ' 250L' + (HX + 110) + ' 236', 'none', { 'stroke-width': 6 }); }
        bits = K.particles(g, 12, '#ffb020', 3.2, function (u, i) { var k = i % 2 ? 1 : -1; return [HX + k * (44 + 50 * u), 250 - (20 + i * 3) * u + 60 * u * u]; }, 2.4);
      }
      var hits = 0, hi = false, at = -9;
      return { update: function (t, a, o, s) {
        // 지레 팔의 홈: 막대가 x 만큼 밀면 망치 핀은 110·x/88 만큼 올라간다. 가장 낮은 자세(lo)에서 판에 닿는다
        var f = s.in / 88, low = Math.min(s.lo, s.in) / 88, lift = 110 * (f - low), first;
        if (t === 0) { hits = 0; hi = false; at = -9; }
        K.place(lev, PX, PY, -Math.atan(f)); K.place(ram, 0, 12 - lift); K.set(p2, { cy: PY - 12 - 110 * low }); K.set(p1, { cx: PX + s.in, cy: 150 }); bar(PX - 24 + s.in, 150, PX + s.in, 150);
        if (s.mode === 'run') { if (lift > 25) hi = true; if (hi && lift < 4) { hi = false; hits++; at = t; } }
        bang.setAttribute('opacity', t - at < 0.2 ? 1 : 0);
        var q2 = t - at < 0.18 ? 1 : 0;
        if (pound) { // 찧을 때 곡식이 튀고, 떡은 납작해진다
          if (bits) bits.forEach(function (n, k) { n.setAttribute('cy', 236 - (q2 ? 10 + (k % 3) * 7 : (k % 2) * 3)); });
          else { var w2 = q2 ? 50 : 42, h2 = q2 ? 6 : 14; work.setAttribute('d', 'M' + (HX - w2) + ' 238Q' + (HX - w2) + ' ' + (238 - h2) + ' ' + HX + ' ' + (238 - h2) + 'Q' + (HX + w2) + ' ' + (238 - h2) + ' ' + (HX + w2) + ' 238Z'); }
        } else if (smith) { K.place(work, HX, 250); bits(t, s.mode === 'run' && hits > 0 && t - at < 0.25); }
        var sh = hits ? hits - 1 + K.ease((t - at - 0.12) / 0.4) : 0; first = Math.floor(sh) - 1;
        plates.forEach(function (q, i) { var k = first + i, X = HX + (sh - k) * 72; K.place(q.g, X, 0); q.g.setAttribute('opacity', K.clamp(Math.min(X - 116, 334 - X) / 22, 0, 1)); q.st.setAttribute('opacity', k < hits ? 1 : 0); });
      } };
    } });

  add({ id: 'saw', name: '통나무 톱', looks: { board: '실톱' }, need: { kind: 'recip', speedMax: 4, forceMin: 2 }, ports: { in: { x: 24, y: 150 } },
    draw: function (c) {
      var g = c.g, i, LX = 192, thin = lookOf(c) === 'board', R = thin ? 13 : 50, CUT = thin ? 22 : 46, d = 'M0 0';
      var log = K.group(K.clip(g, 90, 40, 210, 252));
      if (thin) { // 받침대 위에 올린 얇은 나무판
        K.rect(log, LX - 8, 40, 16, 60, C.steel); K.rect(log, LX - 66, 13, 132, 12, C.woodD, 2); K.rect(log, LX - 56, 25, 12, 30, C.woodD, 2); K.rect(log, LX + 44, 25, 12, 30, C.woodD, 2);
        K.rect(log, LX - 78, -13, 156, 26, '#eec48f', 2); K.path(log, 'M' + (LX - 66) + ' -4q30 -5 62 0t70 1M' + (LX - 60) + ' 5q40 4 74 0t50 0', 'none', { 'stroke-width': 1.5, stroke: C.wood });
      } else { K.rect(log, LX - 8, 60, 16, 60, C.steel); K.path(log, 'M' + (LX - 64) + ' 62H' + (LX + 64) + 'L' + (LX + 48) + ' 40H' + (LX - 48) + 'Z', C.woodD); K.circle(log, LX, 0, R, C.woodD); K.circle(log, LX, 0, R - 8, '#eec48f', { 'stroke-width': 2 }); [30, 19, 9].forEach(function (q) { K.circle(log, LX, 0, q, 'none', { 'stroke-width': 1.5, stroke: C.wood }); }); }
      var kerf = K.path(g, '', '#5b3d22', { 'stroke-width': 1.5, 'fill-opacity': 0.45 }); K.rect(g, LX - 34, 286, 68, 14, C.wood, 3);
      K.rect(g, 34, 136, 34, 28, C.steelD, 4); K.rect(g, 45, 164, 12, 136, C.steel);
      var saw = K.group(g); d = thin ? 'M82 146H302V151' : 'M82 146H302V157'; for (i = 0; i < (thin ? 44 : 22); i++) d += thin ? 'l-2.5 4l-2.5 -4' : 'l-5 8l-5 -8';
      [[13, C.ink], [8, C.teal]].forEach(function (q) { K.path(saw, 'M84 150V104Q192 72 300 104V150', 'none', { 'stroke-width': q[0], stroke: q[1] }); });
      K.path(saw, d + 'Z', C.steel, { 'stroke-width': 2 }); K.rect(saw, 10, 144, 78, 12, C.steel, 2);
      var dust = K.particles(g, 10, C.woodD, 3, function (u, i) { return [LX + (i % 2 ? 1 : -1) * (36 + 24 * u + i * 2), 162 + 120 * u * u]; });
      return { update: function (t, a, o, s) {
        K.place(saw, s.in, 0); var m = s.mem, going = m.px !== undefined && Math.abs(s.in - m.px) > 0.02; m.px = s.in; // 톱날이 움직일 때만 잘린다
        if (!s.ok || t < 0.05) m.cut = 0; else if (going && t > 0.5) m.cut = Math.min(CUT, (m.cut || 0) + s.dt * (thin ? 3.5 : 7));
        var cut = s.ok ? m.cut || 0 : 0, cy = 164 + R - cut, h = Math.sqrt(Math.max(0, R * R - Math.pow(cy - 164, 2)));
        K.place(log, 0, cy); kerf.setAttribute('d', cut <= 0 ? '' : thin ? 'M' + (LX - 78) + ' ' + (164 - cut) + 'h156v' + cut + 'h-156Z' : 'M' + (LX - h) + ' 164A' + R + ' ' + R + ' 0 0 1 ' + (LX + h) + ' 164Z'); dust(t, going && cut > 0 && cut < CUT);
      } };
    } });

  add({ id: 'drill', name: '드릴 기계', looks: { steel: '드릴 기계' }, need: { kind: 'rot', axis: 'v', dir: 1, speedMin: 1 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 150, y: 46 } : { x: 150, y: 58 } }; },
    draw: function (c) {
      var g = c.g, i, X = 150, iron = lookOf(c) === 'steel', h = c.inSig && c.inSig.axis === 'h', marks = [], hi = null, lo = null;
      K.rect(g, 232, 30, 30, 262, C.steel, 3); K.rect(g, 110, 282, 190, 16, C.steelD, 4); K.rect(g, 82, 236, 160, 14, C.steelD, 4); K.path(g, 'M200 250L232 276V250Z', C.steel);
      var chips = K.particles(g, 8, iron ? '#eef3f6' : C.wood, 3.5, function (u, i) { var k = i % 2 ? 1 : -1; return [X + k * (12 + 40 * u), 190 - 50 * u + 90 * u * u]; }, 1.5);
      var spin = K.group(g); K.rect(spin, X - 8, 30, 16, 110, C.steel, 2); K.path(spin, 'M' + (X - 17) + ' 132H' + (X + 17) + 'L' + (X + 9) + ' 154H' + (X - 9) + 'Z', C.brass); K.path(spin, 'M' + (X - 6) + ' 154H' + (X + 6) + 'V196L' + X + ' 206L' + (X - 6) + ' 196Z', C.steelD, { 'stroke-width': 2 });
      var cl = K.clip(spin, X - 7, 154, 14, 48); for (i = 0; i < 6; i++) marks.push(K.path(cl, '', 'none', { 'stroke-width': 3.5 }));
      var wood = K.group(g); K.rect(wood, X - 52, 196, 104, 40, iron ? '#8c9aa6' : C.wood, 3); K.path(wood, 'M' + (X - 44) + ' 210h30M' + (X + 12) + ' 222h32', 'none', { stroke: iron ? '#eef3f6' : C.woodD, 'stroke-width': 2.5 }); var hole = K.rect(g, X - 6, 197, 12, 1, iron ? '#34526c' : '#5b3d22', 0, { 'stroke-width': 1.5 });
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

  /* ---------- 세로축 회전판: 레벨의 look 에 따라 올려놓는 것만 달라진다 ----------
   * '' / 'carousel' 회전목마, 'pottery' 박물관 도자기 진열대, 'cake' 케이크 돌림판,
   * 'choco' 초콜릿 틀 작업대, 'paint' 장난감 색칠 작업대, 'dolls' 인형 색칠 작업대 */
  function standTable(c, col) {
    var g = c.g, i, look = lookOf(c), work = look === 'choco' || look === 'paint' || look === 'dolls', merry = look === '' || look === 'carousel';
    K.rect(g, 90, 284, 160, 14, C.steelD, 4); K.path(g, 'M110 284V206M230 284V206', 'none', { 'stroke-width': 9, stroke: C.woodD }); K.shaft(g, 170, 190, 170, 284, 16);
    K.path(g, 'M50 170V188A120 38.4 0 0 0 290 188V170Z', look === 'pottery' ? '#7d2f3a' : look === 'cake' ? C.steelD : C.woodD);
    K.ellipse(g, 170, 170, 120, 38.4, look === 'pottery' ? '#a8434f' : look === 'cake' ? C.steel : C.wood);
    K.ellipse(g, 170, 170, 106, 33, look === 'pottery' ? '#c25a64' : look === 'cake' ? '#eef6fb' : '#e6b27d', { 'stroke-width': 1.5 });
    if (merry) { K.path(g, 'M170 170V60', 'none', { 'stroke-width': 10 }); K.path(g, 'M170 170V60', 'none', { stroke: C.brass, 'stroke-width': 5 }); }
    var marks = []; // 판이 도는 것이 보이는 바닥 표시
    if (!merry) for (i = 0; i < 8; i++) marks.push(K.ellipse(g, 0, 0, work ? 22 : 4, work ? 8 : 2, work ? C.paper : C.ink, { 'stroke-width': work ? 2 : 0 }));
    var layer = K.group(g), items = [], face = !(c.inSig && c.inSig.dir < 0); // 목마는 도는 쪽을 바라본다
    function item(a, rx, ry, flip) { var d = K.group(layer), s1 = K.group(d); items.push({ g: d, a: a, rx: rx, ry: ry, flip: flip }); return s1; }
    var pour = null, tool = null, paints = [];
    if (merry) {
      for (i = 0; i < 5; i++) { var s1 = item(i * TAU / 5, 88, 28, true); K.path(s1, 'M0 4V-94', 'none', { 'stroke-width': 3 });
        K.path(s1, 'M-22 -12V2M-12 -12V2M10 -12V2M19 -12V2', 'none', { 'stroke-width': 5 }); K.path(s1, 'M-26 -26Q-4 -20 8 -28L16 -48L32 -40L30 -32L22 -32L24 -12Q0 -4 -24 -10Z', col[i]); K.circle(s1, 22, -39, 1.8, C.ink); K.path(s1, 'M-26 -24q-10 4 -8 16', 'none', { 'stroke-width': 4 }); }
    } else if (look === 'pottery') { // 모양이 다른 도자기 네 점
      var shapes = [
        ['M-10 -58H10L7 -48Q26 -36 22 -18Q18 -2 10 0H-10Q-18 -2 -22 -18Q-26 -36 -7 -48Z', '#8fc4b2', 'M-21 -24Q0 -16 21 -24'],
        ['M-13 -74H13L8 -64V-48Q24 -34 16 -12L11 0H-11L-16 -12Q-24 -34 -8 -48V-64Z', '#f4efe2', 'M-19 -30Q0 -22 19 -30M-17 -20Q0 -12 17 -20'],
        ['M-26 -34H26Q26 -6 10 -4L12 0H-12L-10 -4Q-26 -6 -26 -34Z', '#c98d54', 'M-23 -24l8 6 8 -6 7 6 8 -6 8 6 7 -6'],
        ['M-7 -54H7L5 -46Q30 -34 24 -18Q20 -2 8 0H-8Q-20 -2 -24 -18Q-30 -34 -5 -46Z', '#6f9fd0', 'M-25 -25H25']];
      shapes.forEach(function (q, i) { var s1 = item(i * TAU / 4 + 0.5, 78, 25); K.path(s1, q[0], q[1]); K.path(s1, q[2], 'none', { stroke: i === 1 ? '#3d6ea8' : '#fff8e6', 'stroke-width': 3.5 }); K.path(s1, 'M-9 -38q-6 8 -4 18', 'none', { stroke: '#fff', 'stroke-width': 3, opacity: 0.7 }); });
    } else if (look === 'cake') {
      K.path(g, 'M98 120V166A72 22 0 0 0 242 166V120Z', '#f2c98c'); K.path(g, 'M98 142A72 22 0 0 0 242 142', 'none', { stroke: '#e2604a', 'stroke-width': 7 });
      K.ellipse(g, 170, 120, 72, 22, '#fff8ee');
      K.path(g, 'M98 120V130q6 12 13 2q5 22 15 6q6 14 16 5q8 22 19 4q8 12 17 1q8 20 19 2q8 14 16 -1q7 16 15 -5q8 6 12 -12V120A72 22 0 0 1 98 120Z', '#fff8ee', { 'stroke-width': 2 });
      for (i = 0; i < 6; i++) { var b = item(i * TAU / 6, 52, 15); K.ellipse(b, 0, -45, 10, 4, '#fff', { 'stroke-width': 1.5 }); K.path(b, 'M-8 -54Q-9 -62 0 -62Q9 -62 8 -54Q5 -46 0 -44Q-5 -46 -8 -54Z', C.red, { 'stroke-width': 2 }); K.path(b, 'M-5 -62L0 -58L5 -62', 'none', { stroke: '#3f8f4f', 'stroke-width': 3 }); }
      // 크림을 바르는 주걱
      tool = K.group(g); K.path(tool, 'M244 118L252 116L254 172L246 174Z', C.steel, { 'stroke-width': 2 }); K.path(tool, 'M250 116L272 82', 'none', { 'stroke-width': 13 }); K.path(tool, 'M250 116L272 82', 'none', { stroke: C.woodD, 'stroke-width': 8 });
    } else { // 여덟 칸 작업대: 멈춘 칸 위에서 일한다(간헐 기어 한 칸 = 45°)
      for (i = 0; i < 8; i++) {
        var w = item(i * TAU / 8 + TAU / 16, 88, 29), fill = [];
        if (look === 'choco') { K.path(w, 'M-19 -9H19L15 4H-15Z', C.steel, { 'stroke-width': 2 }); var ch = K.path(w, 'M-15 -9Q-14 -19 0 -19Q14 -19 15 -9Z', '#6b3f28', { 'stroke-width': 2, opacity: 0 }); fill.push(ch); }
        else if (look === 'paint') { // 장난감 오리·자동차 대신 알아보기 쉬운 곰 인형
          fill.push(K.circle(w, -8, -31, 5, '#e8e4da', { 'stroke-width': 2 }), K.circle(w, 8, -31, 5, '#e8e4da', { 'stroke-width': 2 }), K.ellipse(w, 0, -8, 11, 11, '#e8e4da', { 'stroke-width': 2 }), K.circle(w, 0, -24, 10, '#e8e4da', { 'stroke-width': 2 }));
          K.circle(w, -3.5, -25, 1.5, C.ink, { stroke: 'none' }); K.circle(w, 3.5, -25, 1.5, C.ink, { stroke: 'none' }); K.ellipse(w, 0, -20, 3.5, 2.5, '#fff', { 'stroke-width': 1 });
        } else { // 인형
          fill.push(K.path(w, 'M-11 0L-5 -20H5L11 0Z', '#e8e4da', { 'stroke-width': 2 }));
          K.circle(w, 0, -27, 9, C.skin, { 'stroke-width': 2 }); K.path(w, 'M-9 -27C-10 -41 10 -41 9 -27C4 -33 -4 -33 -9 -27Z', '#4b3528', { 'stroke-width': 1.5 }); K.circle(w, -3, -26, 1.4, C.ink, { stroke: 'none' }); K.circle(w, 3, -26, 1.4, C.ink, { stroke: 'none' });
        }
        paints.push({ fill: fill, col: col[i % 6], on: false });
      }
      K.path(g, 'M318 300V44Q318 34 308 34H178', 'none', { 'stroke-width': 11 }); K.path(g, 'M318 300V44Q318 34 308 34H178', 'none', { stroke: C.steel, 'stroke-width': 6 });
      if (look === 'choco') {
        pour = K.path(g, '', 'none', { stroke: '#6b3f28', 'stroke-width': 8 });
        K.path(g, 'M171 34V68', 'none', { 'stroke-width': 10 }); K.path(g, 'M171 34V68', 'none', { stroke: C.steel, 'stroke-width': 5 });
        K.path(g, 'M152 66H190L182 102H160Z', C.brass); K.ellipse(g, 171, 66, 19, 5, '#6b3f28', { 'stroke-width': 2 }); K.rect(g, 164, 102, 14, 12, C.steelD, 2);
      } else {
        tool = K.group(g); K.path(tool, 'M170 34V116', 'none', { 'stroke-width': 10 }); K.path(tool, 'M170 34V116', 'none', { stroke: C.woodD, 'stroke-width': 5 });
        K.rect(tool, 163, 112, 14, 12, C.steel, 2); var tip = K.path(tool, 'M163 124Q160 138 170 146Q180 138 177 124Z', C.red, { 'stroke-width': 2 });
      }
    }
    if (merry) { K.path(g, 'M60 66Q170 4 280 66Q264 82 246 68Q226 84 208 69Q188 86 170 70Q152 86 132 69Q114 84 94 68Q76 82 60 66Z', C.red); K.circle(g, 170, 30, 7, C.brass); }
    if (look === 'pottery') { // 전시 조명
      K.path(g, 'M170 2V18', 'none', { 'stroke-width': 5 }); K.path(g, 'M148 40Q150 18 170 18Q190 18 192 40Z', C.teal); K.ellipse(g, 170, 40, 22, 5, '#ffe08a', { 'stroke-width': 2 });
      K.path(g, 'M150 46L126 96M170 49V92M190 46L214 96', 'none', { stroke: '#f2c14e', 'stroke-width': 3, 'stroke-dasharray': '6 9', opacity: 0.8 });
      K.rect(g, 238, 250, 60, 24, C.paper, 4, { 'stroke-width': 2 }); var pl = K.label(g, 268, 268, '도자기'); pl.setAttribute('style', 'font-size:15px');
    }
    goal(c, 170, 196, 134, true);
    var prev = null, prevT = 0, idle = 1;
    return { update: function (t, a, o, s) {
      if (t === 0 || t < prevT) { paints.forEach(function (p) { p.on = false; }); prev = null; idle = 0; }
      var moved = prev === null ? 1 : Math.abs(s.in - prev); idle = moved < 0.002 ? idle + Math.max(0, t - prevT) : 0; prev = s.in; prevT = t;
      marks.forEach(function (m, i) { var q = s.in + i * TAU / 8 + (work ? TAU / 16 : 0); K.set(m, { cx: (170 + (work ? 88 : 96) * Math.cos(q)).toFixed(1), cy: (170 + (work ? 29 : 30) * Math.sin(q)).toFixed(1) }); });
      var l = items.map(function (d, i) { var q = s.in + d.a; return { d: d, i: i, x: 170 + d.rx * Math.cos(q), y: 170 + d.ry * Math.sin(q), z: Math.sin(q) }; });
      // 작업: 간헐 운동이 멈춘 동안 앞쪽 칸에 붓거나 칠한다
      var busy = false;
      if (work && s.mode === 'run' && s.ok && idle > 0.05) l.forEach(function (p) { if (p.z > 0.97) { busy = true; paints[p.i].on = true; } });
      paints.forEach(function (p) { p.fill.forEach(function (n) { if (look === 'choco') n.setAttribute('opacity', p.on ? 1 : 0); else n.setAttribute('fill', p.on ? p.col : '#e8e4da'); }); });
      if (pour) pour.setAttribute('d', busy ? 'M171 114V187' : '');
      // 붓 끝은 지금 칠하는(다음에 칠할) 인형과 같은 색
      if (tip) { var near = l.reduce(function (m, p) { return p.z > m.z ? p : m; }); tip.setAttribute('fill', paints[near.i].col); }
      if (look === 'paint' || look === 'dolls') K.place(tool, busy ? Math.sin(t * 16) * 6 : 0, busy ? 22 : 0);
      if (look === 'cake') K.place(tool, s.mode === 'run' && s.ok ? Math.sin(t * 5) * 2 : 0, 0);
      l.sort(function (p, q) { return p.z - q.z; }).forEach(function (o, i) { var k = 0.86 + 0.14 * o.z; o.d.g.setAttribute('transform', 'translate(' + o.x.toFixed(1) + ' ' + o.y.toFixed(1) + ') scale(' + (o.d.flip && (o.z < 0) !== face ? -k : k).toFixed(3) + ' ' + k.toFixed(3) + ')'); if (layer.children[i] !== o.d.g) layer.insertBefore(o.d.g, layer.children[i]); });
    } };
  }

  /* 세로축이면 눕힌 회전 무대, 가로축이면 정면으로 보이는 회전판 */
  add({ id: 'turntable', name: '회전판', looks: { carousel: '회전 무대', pottery: '진열대', cake: '케이크 돌림판', choco: '작업대', paint: '작업대', dolls: '작업대', wheel: '돌림판' }, need: { kind: 'rot', axis: 'v', speedMax: 2 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 170, y: 142 } : { x: 170, y: 246 } }; },
    draw: function (c) {
      var g = c.g, i, h = c.inSig && c.inSig.axis === 'h', col = [C.red, C.brass, C.teal, '#4a8fd0', '#b58bd6', '#8fbf78'];
      if (h) {
        K.path(g, 'M160 142L120 298H220L180 142Z', C.woodD); var w = K.group(g); K.circle(w, 0, 0, 112, C.paper, { 'stroke-width': 5 });
        for (i = 0; i < 6; i++) { var a0 = i * PI / 3, a1 = a0 + PI / 3; K.path(w, 'M0 0L' + 104 * Math.cos(a0) + ' ' + 104 * Math.sin(a0) + 'A104 104 0 0 1 ' + 104 * Math.cos(a1) + ' ' + 104 * Math.sin(a1) + 'Z', col[i], { 'stroke-width': 2 }); var q = K.group(w, 72 * Math.cos(a0 + PI / 6), 72 * Math.sin(a0 + PI / 6)); K.path(q, 'M0 -13l3.8 8.4 9.2 1-6.9 6.2 1.9 9L0 7l-8 4.6 1.9-9-6.9-6.2 9.2-1Z', '#fff', { 'stroke-width': 1.5 }); }
        K.circle(w, 0, 0, 20, C.steel); K.hub(w, 10); K.path(g, 'M170 22L158 4H182Z', C.ink); goal(c, 170, 142, 127);
        return { update: function (t, a, o, s) { K.place(w, 170, 142, s.in); } };
      }
      return standTable(c, col);
    } });
})(window.G507);
