/* 기계공방 507 — 추가 부하 묶음 2. 340×300, 바닥 y=300, 기본 입력 높이 y=150 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function add(d) { G.registerLoad(d); }
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름

  /* ---------- 공통 ---------- */
  function mid(s) { return (s.hi + s.lo) / 2; }
  function half(s) { return (s.hi - s.lo) / 2; }
  // 왕복 운동에서 지금 위치: -1(뒤) ~ 1(앞). 폭이 없으면 0
  function swing(s) { var h = half(s); return h > 0.5 ? K.clamp((s.in - mid(s)) / h, -1, 1) : 0; }
  // 누르는 깊이 0~1: 직선 운동은 진행도, 왕복 운동은 앞으로 간 정도. 힘이 모자라면 조금만 내려간다
  function depth(c, s) {
    if (c.inSig && c.inSig.kind === 'lin') return K.clamp(s.p, 0, 1);
    if (s.mode !== 'run' || half(s) <= 0.5) return 0;
    return (swing(s) + 1) / 2 * (s.show === 'weak' ? 0.4 : 1);
  }
  // 입력 막대 끝이 움직이는 거리(화면 안에 머물게)
  // 지레를 쓰는 기계: 막대가 뒤로 갈 때(또는 당길 때) 누른다. 밀기만 하는 직선 입력은 예외
  function leverBack(c) { return !(linIn(c) && c.inSig.dir > 0); }
  function leverDepth(c, s) { var d = depth(c, s); return linIn(c) || s.mode !== 'run' || half(s) <= 0.5 ? d : (1 - swing(s)) / 2 * (s.show === 'weak' ? 0.4 : 1); }
  function linIn(c) { return !!c.inSig && c.inSig.kind === 'lin'; }
  function push(c, s) { return c.inSig && c.inSig.kind === 'lin' ? (c.inSig.dir < 0 ? -1 : 1) * 34 * K.clamp(s.p, 0, 1) : K.clamp(s.in, -36, 36); }
  // 한 번 눌렀다 뗄 때마다 1씩 센다(성공할 때만). 반환 f(t, d, ok) → { n, at }
  function counter() {
    var r = { n: 0, at: -9 }, armed = true, last = -1;
    return function (t, d, ok) {
      if (t === 0 || t < last) { r.n = 0; r.at = -9; armed = true; }
      last = t;
      if (ok && armed && d > 0.88) { armed = false; r.n++; r.at = t; }
      if (d < 0.35) armed = true;
      return r;
    };
  }
  // ㄱ자 지레: 막대가 오른쪽으로 밀면 위쪽 팔 끝이 내려가 공구를 누른다. 반환 f(민 거리)
  function bellCrank(g) {
    var PX = 62, PY = 66, bar = K.rod(g, { w: 11 });
    K.path(g, 'M' + (PX - 12) + ' 300V' + PY + 'H' + (PX + 12) + 'V300Z', C.wood);
    var lev = K.group(g); K.path(lev, 'M-9 -9H112V9H9V88H-9Z', C.brass); K.circle(lev, 0, 0, 8, C.paper);
    var pin = K.circle(g, 0, 0, 6, C.steel, { 'stroke-width': 2 });
    var link = K.rod(g, { w: 11, color: C.brass }), p1 = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }), p2 = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
    return function (x, rx, ry, sx, back) { // back: 지레 아래 끝이 막대를 따라가는 쪽으로 기운다(당기거나 뒤로 갈 때 누른다)
      if (back) x = -x;
      // x: 지레가 받은 거리, (rx, ry): 공구 막대의 연결점, sx: 들어오는 막대 끝이 실제로 움직인 거리(생략하면 x). 막대는 앞 부품의 이음(20 + sx)에서 지레 끝까지 이어진다
      var a = Math.atan(x / 84), ex = PX - 84 * Math.sin(a), ey = PY + 84 * Math.cos(a), tx = PX + 108 * Math.cos(a), ty = PY + 108 * Math.sin(a);
      K.place(lev, PX, PY, a); bar(20 + (sx === undefined ? (back ? -x : x) : sx), 150, ex, ey); K.set(pin, { cx: ex, cy: ey });
      link(tx, ty, rx, ry); K.set(p1, { cx: tx, cy: ty }); K.set(p2, { cx: rx, cy: ry });
    };
  }
  function burst(g, x, y) {
    var q = K.group(g, x, y); K.path(q, 'M-44 -4L-66 -16M-46 8H-70M44 -4L66 -16M46 8H70', 'none', { stroke: C.red, 'stroke-width': 5 });
    return function (on) { q.setAttribute('opacity', on ? 1 : 0); };
  }

  /* ---------- 선반: 물린 나무가 빠르게 돌며 깎인다 ---------- */
  add({ id: 'lathe', name: '선반', need: { kind: 'rot', axis: 'h', speedMin: 3 }, ports: { in: { x: 132, y: 150, behind: true } },
    draw: function (c) {
      var g = c.g, i, X = 132, Y = 150, dir = c.inSig && c.inSig.dir < 0 ? -1 : 1;
      K.rect(g, 50, 268, 276, 20, C.steelD, 4); K.path(g, 'M72 288V300M304 288V300', 'none', { 'stroke-width': 14 }); K.path(g, 'M' + (X - 42) + ' 268L' + (X - 22) + ' 196H' + (X + 22) + 'L' + (X + 42) + ' 268Z', C.teal);
      var w = K.group(g); K.circle(w, 0, 0, 90, C.steel, { 'stroke-width': 4 });
      for (i = 0; i < 3; i++) { var j = K.group(w); j.setAttribute('transform', 'rotate(' + i * 120 + ')'); K.rect(j, -14, -88, 28, 30, C.steelD, 3); }
      K.circle(w, 0, 0, 66, C.wood); K.circle(w, 0, 0, 44, 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.circle(w, 0, 0, 24, 'none', { stroke: C.woodD, 'stroke-width': 3 }); K.path(w, 'M10 -6L60 -22M-30 34L-42 50', 'none', { stroke: C.woodD, 'stroke-width': 6 }); K.circle(w, 0, -50, 6, C.red, { 'stroke-width': 2 }); K.hub(w, 11);
      var groove = K.circle(g, X, Y, 55, 'none', { stroke: '#fbe0b8', 'stroke-width': 1 });
      var blur = [0, 1].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4, opacity: 0 }); });
      K.rect(g, 268, 180, 30, 90, C.steelD, 3); var tool = K.group(g); K.rect(tool, 30, -12, 78, 24, C.red, 5); K.path(tool, 'M0 0L30 -9V9Z', C.brass, { 'stroke-width': 2 }); K.circle(tool, 92, 0, 10, C.paper, { 'stroke-width': 2 });
      var chips = [0, 1, 2, 3, 4, 5, 6].map(function () { return K.path(g, 'M0 0q10 -12 16 0t-6 7', 'none', { stroke: C.woodD, 'stroke-width': 3.5 }); });
      if (c.need.dir) K.rotArrow(g, X, Y, 108, c.need.dir > 0 ? -62 : -118, 52 * c.need.dir, C.green, true);
      return { update: function (t, a, o, s) {
        K.place(w, X, Y, s.in);
        var cut = s.ok ? K.clamp((t - 0.4) / 2, 0, 1) : 0, on = s.mode === 'run' && Math.abs(s.in) > 0.5;
        K.place(tool, X + 82 - 24 * K.clamp(cut * 4, 0, 1), Y);
        groove.setAttribute('stroke-width', 1 + 12 * cut); groove.setAttribute('opacity', cut > 0.05 ? 0.9 : 0);
        blur.forEach(function (n, k) { var q = s.in + k * PI, r = 78; n.setAttribute('d', 'M' + (X + r * Math.cos(q)) + ' ' + (Y + r * Math.sin(q)) + 'A' + r + ' ' + r + ' 0 0 ' + (dir > 0 ? 0 : 1) + ' ' + (X + r * Math.cos(q - dir * 0.8)) + ' ' + (Y + r * Math.sin(q - dir * 0.8))); n.setAttribute('opacity', on ? 0.85 : 0); });
        chips.forEach(function (n, k) { var u = K.mod(t * 1.5 + k / 7, 1); K.place(n, X + 60 + (26 + k * 6) * u, Y + dir * (10 + (40 + k * 5) * u) + 70 * u * u, u * 9 + k); n.setAttribute('opacity', s.ok && cut > 0.2 ? (1 - u).toFixed(2) : 0); });
      } };
    } });

  /* ---------- 맷돌: 세로축이 천천히, 세게 돌며 곡식을 간다 ---------- */
  add({ id: 'mill_stone', name: '맷돌 방아', need: { kind: 'rot', axis: 'v', speedMax: 3, forceMin: 2 },
    ports: function (s, need) { return (s ? s.axis : need.axis) === 'h' ? { in: { x: 170, y: 150, behind: true } } : { in: { x: 170, y: 262 } }; },
    draw: function (c) {
      var g = c.g, i, h = c.inSig && c.inSig.axis === 'h', turn;
      var pile = [K.path(g, '', C.paper, { 'stroke-width': 2 }), K.path(g, '', C.paper, { 'stroke-width': 2 })];
      if (h) { // 가로축: 통 안에서 굴러가는 커다란 맷돌 바퀴
        K.path(g, 'M158 150L128 270H212L182 150Z', C.woodD);
        var w = K.group(g); K.circle(w, 0, 0, 100, C.stone, { 'stroke-width': 4 }); K.circle(w, 0, 0, 86, 'none', { 'stroke-width': 1.5, opacity: 0.45 });
        for (i = 0; i < 8; i++) K.path(w, 'M0 -34L0 -82', 'none', { stroke: C.stoneD, 'stroke-width': 8, transform: 'rotate(' + i * 45 + ')' });
        K.rect(w, -18, -18, 36, 36, C.wood, 3); K.hub(w, 10);
        K.path(g, 'M48 250H292L270 296H70Z', C.wood); turn = function (a) { K.place(w, 170, 150, a); };
        if (c.need.dir) K.rotArrow(g, 170, 150, 116, c.need.dir > 0 ? -62 : -118, 52 * c.need.dir, C.green, true);
      } else {
        K.path(g, 'M96 222V300M244 222V300', 'none', { 'stroke-width': 14 }); K.path(g, 'M96 222V300M244 222V300', 'none', { stroke: C.woodD, 'stroke-width': 9 });
        K.shaft(g, 170, 214, 170, 262, 18);
        K.rect(g, 66, 210, 208, 16, C.wood, 4);
        K.path(g, 'M74 182V196A96 26 0 0 0 266 196V182Z', C.stoneD); K.ellipse(g, 170, 182, 96, 26, C.stone);
        K.path(g, 'M86 136V168A84 24 0 0 0 254 168V136Z', C.stone);
        var ms = []; for (i = 0; i < 10; i++) ms.push(K.path(g, '', 'none', { stroke: C.stoneD, 'stroke-width': 6 }));
        K.ellipse(g, 170, 136, 84, 24, '#d6d2c8'); K.ellipse(g, 170, 136, 18, 6, '#5b3d22');
        var spokes = K.path(g, '', 'none', { stroke: C.stoneD, 'stroke-width': 4 }), pegB = K.path(g, '', 'none', { 'stroke-width': 11 }), pegA = K.path(g, '', 'none', { stroke: C.woodD, 'stroke-width': 6 }), knob = K.circle(g, 0, 0, 8, C.red);
        turn = function (a) {
          ms.forEach(function (n, k) { var q = a + k * TAU / 10, y = Math.sin(q); n.setAttribute('d', y > -0.05 ? 'M' + (170 + 84 * Math.cos(q)).toFixed(1) + ' ' + (142 + 24 * y).toFixed(1) + 'v22' : ''); });
          var d = ''; for (var k = 0; k < 4; k++) { var q = a + k * PI / 2; d += 'M' + (170 + 24 * Math.cos(q)).toFixed(1) + ' ' + (136 + 7 * Math.sin(q)).toFixed(1) + 'L' + (170 + 72 * Math.cos(q)).toFixed(1) + ' ' + (136 + 20 * Math.sin(q)).toFixed(1); }
          spokes.setAttribute('d', d);
          var x = 170 + 66 * Math.cos(a + 0.6), y = 136 + 19 * Math.sin(a + 0.6), p = 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'v-30';
          pegA.setAttribute('d', p); pegB.setAttribute('d', p); K.set(knob, { cx: x, cy: y - 32 });
        };
        // 곡식 통
        K.path(g, 'M134 34H206L184 86H156Z', C.wood); K.ellipse(g, 170, 34, 36, 8, '#e9b949', { 'stroke-width': 2 }); K.path(g, 'M136 52H112V16H300', 'none', { 'stroke-width': 7, stroke: C.woodD });
        if (c.need.dir) K.flatArrow(g, 170, 168, 112, c.need.dir, C.green, true);
      }
      var grain = [0, 1, 2, 3, 4].map(function () { return K.ellipse(g, 0, 0, 3, 4.5, '#e9b949', { 'stroke-width': 1 }); });
      var flour = K.particles(g, 14, '#fff', 3.6, function (u, i) { var k = i % 2 ? 1 : -1; return [170 + k * ((h ? 78 : 96) + (i % 4) * 6 + 14 * u), (h ? 250 : 188) + (h ? 30 : 90) * u * u]; }, 1.1);
      return { update: function (t, a, o, s) {
        turn(s.in);
        var on = s.ok && Math.abs(s.in) > 0.15, q = s.ok ? K.clamp(t / 4, 0, 1) : 0;
        grain.forEach(function (n, k) { var u = K.mod(Math.abs(s.in) * 0.5 + k / 5, 1); K.set(n, { cx: 170 + (k % 3 - 1) * 5, cy: h ? 20 + 28 * u : 86 + 48 * u, opacity: on ? 1 : 0 }); });
        flour(t, on);
        pile.forEach(function (n, k) { var x = k ? (h ? 312 : 296) : (h ? 28 : 44), w = 10 + 24 * q; n.setAttribute('d', q > 0.02 ? 'M' + (x - w) + ' 299Q' + x + ' ' + (299 - 46 * q) + ' ' + (x + w) + ' 299Z' : ''); });
      } };
    } });

  /* ---------- 형삭기: 천천히 깎고 빨리 돌아오는 공구 ---------- */
  add({ id: 'shaper', name: '형삭기', need: { kind: 'recip', traits: ['quickReturn'] }, ports: { in: { x: 26, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.path(g, 'M34 300L48 176H112L124 300Z', C.teal); K.rect(g, 120, 246, 212, 54, C.steelD, 4); K.path(g, 'M124 262H328', 'none', { 'stroke-width': 2 });
      var bar = K.rod(g, { w: 12 });
      K.rect(g, 38, 130, 106, 46, C.tealD, 6);
      var metal = K.rect(g, 148, 208, 170, 38, C.steel, 2); void metal; K.path(g, 'M140 240V252M326 240V252', 'none', { 'stroke-width': 12 });
      var shine = K.rect(g, 148, 208, 0, 9, '#eef6fb', 0, { 'stroke-width': 2 });
      var ram = K.group(g); K.rect(ram, -74, 136, 128, 30, C.red, 6); K.rect(ram, 40, 130, 26, 50, C.brass, 4); K.path(ram, 'M46 180H62V200L48 210Z', C.steelD);
      var chips = [0, 1, 2, 3].map(function () { return K.path(g, 'M0 0q9 -12 15 -1t-7 7', 'none', { stroke: C.steelD, 'stroke-width': 4 }); });
      var tag = K.label(g, 206, 92, '', { 'font-size': 20 });
      K.path(g, 'M148 276H300', 'none', { stroke: C.paper, 'stroke-width': 10 }); var dot = K.circle(g, 148, 276, 9, C.brass);
      var last = null, sp = [0, 0], cut = 1, far = 0, prevT = 0;
      return { update: function (t, a, o, s) {
        var u = swing(s), run = s.mode === 'run', v = 0;
        if (t === 0 || t < prevT) { last = null; sp = [0, 0]; far = 0; }
        if (run && last !== null && t > prevT) { v = (u - last) / (t - prevT); var k = v > 0 ? 0 : 1; sp[k] = Math.max(sp[k] * 0.999, Math.abs(v)); }
        if (Math.abs(v) > 0.01) cut = sp[1] > 0 && sp[0] > sp[1] * 1.3 ? -1 : 1; // 느린 쪽이 깎는 방향
        last = u; prevT = t;
        var x = 146 + 100 * (u + 1) / 2, cutting = run && s.ok && v * cut > 0.01;
        K.place(ram, x, 0); bar(26 + K.clamp(s.in, -20, 20), 150, x - 70, 150);
        if (cutting) far = Math.max(far, K.clamp(x + 54 - 148, 0, 170));
        shine.setAttribute('width', far); shine.setAttribute('opacity', far > 1 ? 1 : 0);
        chips.forEach(function (n, k) { var q = K.mod(t * 2 + k / 4, 1); K.place(n, x + 58 + cut * 34 * q, 204 - 46 * q + 70 * q * q, q * 8 + k); n.setAttribute('opacity', cutting ? (1 - q).toFixed(2) : 0); });
        var slow = run && s.ok && Math.abs(v) > 0.01 ? v * cut > 0 : null;
        tag.textContent = slow === null ? '' : slow ? '천천히 깎기' : '빨리 돌아오기!'; tag.setAttribute('fill', slow ? '#22384d' : '#d23f31');
        K.set(dot, { cx: 148 + 152 * (u + 1) / 2 });
      } };
    } });

  /* ---------- 체: 짧고 빠르게 떨어 고운 가루를 거른다 ---------- */
  add({ id: 'sieve', name: '체', need: { kind: 'recip', speedMin: 4, traits: ['short'] }, ports: { in: { x: 34, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.rect(g, 66, 18, 262, 14, C.wood, 4); K.rect(g, 312, 28, 14, 272, C.wood, 2);
      var ropes = K.path(g, '', 'none', { stroke: C.rope, 'stroke-width': 5 }), bar = K.rod(g, { w: 12 });
      K.path(g, 'M104 252H292L276 298H120Z', C.woodD); var heap = K.path(g, '', '#f0d9a0', { 'stroke-width': 2 });
      var fine = K.particles(g, 24, '#f0d9a0', 3.4, function (u, i) { return [118 + (i * 53 % 160), 182 + 86 * u * u]; }, 1.7);
      var tray = K.group(g);
      var grains = []; for (i = 0; i < 24; i++) grains.push(K.circle(tray, 0, 0, i % 3 ? 5 : 7, i % 3 ? '#d9b77a' : '#9c9a92', { 'stroke-width': 1.5 }));
      K.path(tray, 'M88 132L110 178H286L308 132', 'none', { 'stroke-width': 13 }); K.path(tray, 'M88 132L110 178H286L308 132', 'none', { stroke: C.brass, 'stroke-width': 8 });
      K.path(tray, 'M114 178H282', 'none', { stroke: C.paper, 'stroke-width': 4, 'stroke-dasharray': '3 5' });
      var spill = K.particles(g, 10, '#d9b77a', 5, function (u, i) { var k = i % 2 ? 1 : -1; return [198 + k * (110 + 24 * u), 132 - 40 * u + 190 * u * u]; }, 1.2);
      var marks = K.path(g, 'M74 196l-16 8M76 176H56M322 196l16 8M320 176h18', 'none', { stroke: C.red, 'stroke-width': 4 });
      return { update: function (t, a, o, s) {
        var x = K.clamp(s.in - mid(s), -44, 44), run = s.mode === 'run', live = run && Math.abs(s.in) > 0.01;
        K.place(tray, x, 0); bar(34 + x, 150, 96 + x, 150);
        ropes.setAttribute('d', 'M104 30L' + (100 + x) + ' 154M292 30L' + (296 + x) + ' 154');
        grains.forEach(function (n, k) { var hop = live ? Math.abs(Math.sin(s.in * 0.14 + k * 1.9)) * (s.ok ? 20 : 7) : 0; K.set(n, { cx: 120 + (k * 47 % 158), cy: 171 - (k % 4) * 7 - hop }); });
        fine(t, s.ok); spill(t, run && !s.ok && half(s) > 20); marks.setAttribute('opacity', live && s.ok ? 1 : 0);
        var q = s.ok ? K.clamp(t / 4, 0, 1) : 0; heap.setAttribute('d', q > 0.02 ? 'M' + (198 - 40 - 38 * q) + ' 253Q198 ' + (253 - 56 * q) + ' ' + (198 + 40 + 38 * q) + ' 253Z' : '');
      } };
    } });

  /* ---------- 베틀: 실 안내가 고르게 오가며 천을 짠다 ---------- */
  add({ id: 'loom', name: '베틀', need: { kind: 'recip', traits: ['uniform'] }, ports: { in: { x: 24, y: 112 } },
    draw: function (c) {
      var g = c.g, i, col = [C.red, C.brass, C.teal, '#4a8fd0'], X0 = 96, W = 196;
      K.rect(g, 62, 22, 16, 278, C.wood, 2); K.rect(g, 310, 22, 16, 278, C.wood, 2); K.rect(g, 54, 22, 280, 18, C.woodD, 4);
      var spool = K.group(g); K.circle(spool, 0, 0, 20, C.red); K.circle(spool, 0, 0, 8, C.paper, { 'stroke-width': 2 }); K.path(spool, 'M0 -20V-8M0 20V8', 'none', { 'stroke-width': 3 });
      for (i = 0; i < 15; i++) K.path(g, 'M' + (X0 + i * 14) + ' 52V262', 'none', { stroke: C.stoneD, 'stroke-width': 2.5 });
      var cloth = K.group(g), rows = [];
      for (i = 0; i < 10; i++) rows.push(K.path(cloth, '', 'none', { 'stroke-width': 9, 'stroke-linecap': 'butt' }));
      var warp = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3, opacity: 0.65 });
      K.rect(g, 66, 262, 258, 20, C.woodD, 6); K.rect(g, 80, 52, 228, 10, C.wood, 3);
      var thread = K.path(g, '', 'none', { 'stroke-width': 4 }), bar = K.rod(g, { w: 11 });
      K.path(g, 'M62 138H326', 'none', { stroke: C.steelD, 'stroke-width': 7 });
      var sh = K.group(g); K.path(sh, 'M-34 0Q0 -24 34 0Q0 24 -34 0Z', C.brass); K.ellipse(sh, 0, 0, 13, 7, C.paper, { 'stroke-width': 2 });
      var n = 0, side = 0, prevT = 0;
      return { update: function (t, a, o, s) {
        var u = swing(s), x = X0 + W / 2 + u * (W / 2 - 8), run = s.mode === 'run';
        if (t === 0 || t < prevT) { n = 0; side = 0; }
        prevT = t;
        if (s.ok) { var e = u > 0.9 ? 1 : u < -0.9 ? -1 : 0; if (e && e !== side) { if (side) n++; side = e; } }
        var now = col[Math.floor(n / 2) % 4], top = 250 - Math.min(n, 9) * 11;
        K.place(sh, x, 138); bar(24 + K.clamp(s.in, -14, 14), 112, x - 8, 130);
        K.place(spool, 288, 48, s.in / 14);
        thread.setAttribute('d', 'M288 68Q' + ((288 + x) / 2 + (run && !s.ok ? 22 * Math.sin(t * 11) : 0)).toFixed(1) + ' ' + (96) + ' ' + x.toFixed(1) + ' 132M' + x.toFixed(1) + ' 148L' + (side < 0 ? X0 : X0 + W) + ' ' + (top - 10));
        thread.setAttribute('stroke', now);
        rows.forEach(function (r, i) { var k = n - i, y = 256 - i * 11; r.setAttribute('d', i < n || i < 2 ? 'M' + X0 + ' ' + y + 'H' + (X0 + W) : ''); r.setAttribute('stroke', col[K.mod(Math.floor((k - 1) / 2), 4)]); });
        var d = '', m = Math.max(2, Math.min(n, 10)); for (var j = 0; j < 15; j += 2) d += 'M' + (X0 + j * 14) + ' ' + (261 - m * 11) + 'V261'; warp.setAttribute('d', d);
      } };
    } });

  /* ---------- 압착기: 아주 센 힘으로 눌러 무늬를 찍는다 ---------- */
  add({ id: 'press_plate', name: '압착 프레스', looks: { can: '압착 프레스', steel: '압착 프레스' }, need: { kind: ['lin', 'recip'], forceMin: 16 }, travel: 70, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, X = 188, STAR = 'M0 -20l5.6 12.4 13.6 1.5-10.2 9.2 2.8 13.4L0 9.6l-11.8 6.9 2.8-13.4-10.2-9.2 13.6-1.5Z';
      K.rect(g, 118, 24, 18, 276, C.teal, 3); K.rect(g, 292, 24, 18, 276, C.teal, 3); K.rect(g, 106, 18, 216, 30, C.tealD, 6);
      K.rect(g, 124, 262, 180, 38, C.steelD, 5);
      var pl = K.group(g); K.rect(pl, -54, 240, 108, 22, lookOf(c) === 'steel' ? C.steel : C.brass, 6); var mark = K.path(pl, STAR, C.red, { 'stroke-width': 1.5, transform: 'translate(0 251) scale(1.1 .5)' });
      var can = lookOf(c) === 'can', cans = null, low = 0;
      if (can) { // 빈 깡통 더미(누른 만큼 찌그러진다)
        pl.setAttribute('opacity', 0); cans = K.group(g);
        [[-30, 0], [0, 0], [30, 0], [-15, -33], [15, -33]].forEach(function (q, i) { var n = K.group(cans, q[0], q[1]); K.rect(n, -13, -32, 26, 32, C.steel, 4, { 'stroke-width': 2 }); K.rect(n, -13, -24, 26, 16, [C.red, C.teal, C.brass, '#4a8fd0', '#8fbf78'][i], 0, { 'stroke-width': 1.5 }); K.path(n, 'M-10 -28H10M-10 -4H10', 'none', { 'stroke-width': 1.5 }); });
      }
      var ram = K.group(g); K.rect(ram, X - 12, 40, 24, 104, C.steel, 2); K.rect(ram, X - 58, 138, 116, 40, C.red, 7); if (!can) K.path(ram, STAR, '#ffe08a', { 'stroke-width': 2, transform: 'translate(' + X + ' 158) scale(.8)' }); K.rect(ram, X - 40, 178, 80, 12, C.steelD, 3);
      var lever = bellCrank(g);
      K.label(g, 292, 88, '힘 ' + (c.need.forceMin || 1), { 'font-size': 18 });
      var bang = burst(g, X, 238), count = counter();
      return { update: function (t, a, o, s) {
        var d = leverDepth(c, s), h = count(t, d, s.ok), y = d * 50;
        lever(push(c, s), X, 66 + y, linIn(c) ? 0 : undefined, leverBack(c)); K.place(ram, 0, y);
        var since = t - h.at, lin = c.inSig && c.inSig.kind === 'lin', next = !lin && h.n > 0 && since > 0.25 && d < 0.3;
        K.place(pl, X, 0); mark.setAttribute('opacity', h.n > 0 && !next ? 1 : 0);
        if (can) { // 깡통은 한번 찌그러지면 그대로. 램 아랫면(190 + y) 아래로 납작해진다
          if (t === 0) low = 0;
          low = Math.max(low, y);
          cans.setAttribute('transform', 'translate(' + X + ' 262) scale(1 ' + Math.min(1, (262 - 190 - low) / 66).toFixed(3) + ')');
        }
        bang(h.n > 0 && since < 0.25);
      } };
    } });

  /* ---------- 펀치: 쇠띠에 구멍을 뚫는다 ---------- */
  add({ id: 'punch', name: '펀치 기계', looks: { leather: '펀치 기계' }, need: { kind: ['recip', 'lin'], forceMin: 8 }, travel: 60, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 188, GAP = 40, hide = lookOf(c) === 'leather', body = hide ? '#a9643a' : C.steel;
      K.rect(g, 150, 250, 76, 50, C.steelD, 3); K.rect(g, 176, 248, 24, 52, '#34526c');
      var view = K.clip(g, 100, 190, 236, 110), strip = K.group(view); K.rect(view, 90, 228, 260, 22, body, hide ? 8 : 0);
      if (hide) { // 가죽 허리띠: 바느질 선과 버클
        K.path(view, 'M104 232H332M104 246H332', 'none', { stroke: '#f3d7a8', 'stroke-width': 1.5, 'stroke-dasharray': '6 5' });
        K.rect(view, 104, 222, 30, 34, 'none', 5, { stroke: C.ink, 'stroke-width': 9 }); K.rect(view, 104, 222, 30, 34, 'none', 5, { stroke: C.brass, 'stroke-width': 5 }); K.path(view, 'M104 239H138', 'none', { 'stroke-width': 4 });
      }
      view.appendChild(strip);
      var holes = []; for (i = 0; i < 8; i++) holes.push(K.ellipse(strip, 0, 239, 13, 7, '#34526c', { 'stroke-width': 2.5 }));
      var slug = K.ellipse(g, X, 260, 12, 6, body, { 'stroke-width': 2, opacity: 0 });
      K.rect(g, 138, 20, 184, 28, C.tealD, 6); K.rect(g, 300, 44, 18, 184, C.teal, 2); K.rect(g, 150, 96, 22, 20, C.teal, 3); K.rect(g, 204, 96, 100, 20, C.teal, 3);
      var ram = K.group(g); K.rect(ram, X - 11, 40, 22, 118, C.steel, 2); K.rect(ram, X - 28, 142, 56, 34, C.red, 6); K.path(ram, 'M' + (X - 13) + ' 176H' + (X + 13) + 'V216L' + X + ' 222L' + (X - 13) + ' 216Z', C.steelD);
      var lever = bellCrank(g), bang = burst(g, X, 222), count = counter();
      return { update: function (t, a, o, s) {
        var d = leverDepth(c, s), h = count(t, d, s.ok), since = t - h.at;
        lever(push(c, s), X, 66 + d * 22, linIn(c) ? 0 : undefined, leverBack(c)); K.place(ram, 0, d * 22);
        var adv = h.n ? h.n - 1 + K.ease((since - 0.3) / 0.3) : 0, dx = adv * GAP;
        holes.forEach(function (q, i) { var k = Math.max(0, h.n - 8) + i; K.set(q, { cx: X - k * GAP + dx, opacity: k < h.n ? 1 : 0 }); });
        K.set(slug, { cy: 262 + Math.min(34, since * 120), opacity: h.n && since < 0.3 ? 1 : 0 });
        bang(h.n > 0 && since < 0.2);
      } };
    } });

  /* ---------- 가위: 쇠판을 싹둑싹둑 자른다 ---------- */
  add({ id: 'shears', name: '쇠판 가위', need: { kind: 'recip', forceMin: 3 }, ports: { in: { x: 22, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 128, PY = 174, X0 = 190, X1 = 322;
      K.rect(g, 106, 206, 44, 94, C.woodD, 3); K.rect(g, 76, 286, 108, 14, C.wood, 3);
      var topS = K.path(g, '', C.steel), botS = K.path(g, '', C.steel), glint = K.path(g, 'M244 126L304 126M244 222L304 222', 'none', { stroke: '#fff', 'stroke-width': 5 }); void glint;
      var low = K.group(g); K.path(low, 'M-6 -4L150 2L146 9L4 18Z', C.steelD); K.path(low, 'M0 10L-40 58', 'none', { 'stroke-width': 18 }); K.path(low, 'M0 10L-40 58', 'none', { stroke: C.tealD, 'stroke-width': 12 });
      var up = K.group(g); K.path(up, 'M-6 4L150 -2L146 -9L4 -18Z', C.steel); K.path(up, 'M0 -8V-68', 'none', { 'stroke-width': 18 }); K.path(up, 'M0 -8V-68', 'none', { stroke: C.red, 'stroke-width': 12 });
      var bar = K.rod(g, { w: 11 }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.circle(g, PX, PY, 11, C.brass); K.circle(g, PX, PY, 3, C.ink, { stroke: 'none' });
      var sparks = K.particles(g, 10, '#ffb020', 3.2, function (u, i) { return [210 + (i % 5) * 16 + 20 * u, PY + (i % 2 ? -1 : 1) * 46 * u]; }, 2.6);
      var word = K.label(g, 250, 72, '싹둑!', { fill: C.red, 'font-size': 24 }), count = counter();
      return { update: function (t, a, o, s) {
        var d = depth(c, s), h = count(t, d, s.ok), since = t - h.at, q = -0.42 * (1 - d);
        K.place(up, PX, PY, q); K.place(low, PX, PY, -q * 0.35);
        var hx = PX + 58 * Math.sin(q), hy = PY - 58 * Math.cos(q), lx = 22 + K.clamp(s.in, -14, 14);
        bar(lx, 150, hx, hy); K.set(pin, { cx: hx, cy: hy });
        var k = h.n ? (h.n - 1) % 6 : -1, L = k < 0 ? 0 : k === 5 ? X1 - X0 : (k + 1) * 24, gap = Math.min(20, L * 0.2), fall = k === 5 ? K.clamp((since - 0.15) * 90, 0, 40) : 0;
        topS.setAttribute('d', 'M' + X0 + ' ' + (108 - gap - fall) + 'H' + X1 + 'V' + (PY - fall) + 'H' + (X0 + L) + 'L' + X0 + ' ' + (PY - gap - fall) + 'Z');
        botS.setAttribute('d', 'M' + X0 + ' ' + (240 + gap + fall) + 'H' + X1 + 'V' + (PY + fall) + 'H' + (X0 + L) + 'L' + X0 + ' ' + (PY + gap + fall) + 'Z');
        sparks(t, s.ok && since < 0.25 && h.n > 0); word.setAttribute('opacity', h.n > 0 && since < 0.3 ? 1 : 0);
      } };
    } });

  /* ---------- 바이스: 꽉 조이고 풀리지 않는다 ---------- */
  add({ id: 'vise', name: '바이스', need: { kind: 'lin', forceMin: 8, traits: ['selfLock'] }, travel: 70, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.rect(g, 40, 232, 292, 24, C.wood, 4); K.path(g, 'M66 256V300M306 256V300', 'none', { 'stroke-width': 16 }); K.path(g, 'M66 256V300M306 256V300', 'none', { stroke: C.woodD, 'stroke-width': 11 });
      K.rect(g, 70, 202, 250, 20, C.steelD, 4); K.rect(g, 262, 204, 44, 30, C.tealD, 3);
      K.path(g, 'M256 108H290L304 206H256Z', C.teal); K.rect(g, 246, 104, 14, 72, C.steelD, 2);
      var work = K.group(g); K.rect(work, -40, -32, 80, 64, C.wood, 3); K.path(work, 'M-28 -14H26M-30 4H18M-16 20H30', 'none', { stroke: C.woodD, 'stroke-width': 3 });
      var screw = K.rod(g, { w: 20 }), thread = K.path(g, '', 'none', { 'stroke-width': 2.5 });
      var jaw = K.group(g); K.path(jaw, 'M-34 108H0V206H-48Z', C.teal); K.rect(jaw, -4, 104, 14, 72, C.steelD, 2);
      var lock = K.group(g, 210, 64); K.path(lock, 'M-11 -4V-14A11 11 0 0 1 11 -14V-4', 'none', { 'stroke-width': 6 }); K.rect(lock, -18, -6, 36, 28, C.brass, 5); K.circle(lock, 0, 8, 4, C.ink, { stroke: 'none' });
      var word = K.label(g, 210, 44, '꽉!', { fill: C.red, 'font-size': 24 }), squeeze = K.path(g, 'M168 96l-8 -18M180 92v-18M250 96l8 -18M238 92v-18', 'none', { stroke: C.red, 'stroke-width': 4 });
      return { update: function (t, a, o, s) {
        var p = K.clamp(s.p, 0, 1), x = 100 + 56 * p, held = s.ok && p > 0.96;
        K.place(jaw, x, 0); screw(22, 150, x - 40, 150);
        var d = '', off = K.mod(s.in, 12); for (i = 0; i < 12; i++) { var q = 24 + off + i * 12; if (q > x - 44) break; d += 'M' + q.toFixed(1) + ' 142l6 16'; } thread.setAttribute('d', d);
        // 풀림 실패: 다시 벌어지면 물건이 툭 떨어진다
        var drop = s.show === 'leak' && t > 1.4 && p < 0.5;
        K.place(work, 206, drop ? 180 : 140 + (p < 0.96 ? 10 * (1 - p) : 0), drop ? 0.16 : 0);
        lock.setAttribute('opacity', held ? 1 : 0); word.setAttribute('opacity', held ? 1 : 0); squeeze.setAttribute('opacity', held ? 1 : 0);
        lock.setAttribute('transform', 'translate(210 ' + (66 + (held ? 2 * Math.sin(t * 6) : 0)).toFixed(1) + ')');
        word.setAttribute('x', 262);
      } };
    } });
})(window.G507);
