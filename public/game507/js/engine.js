/* 기계공방 507 — 퍼즐 엔진
 * 새 레벨의 기구를 추가하려면 renderers 에 함수를 하나 추가한다.
 *   renderers.이름 = function (g, st) { ...정적 그림...; return function tick(t, dt) { ...움직임... }; };
 *   renderers.이름.slots = { s1: { x, y, r } 또는 { x, y, w, h } };
 * st = { slots: {s1: partId|null}, running: bool, correct: bool }
 * 각도는 라디안이며 화면 좌표(y가 아래)라서 +가 시계 방향이다. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', PI = Math.PI, TAU = PI * 2, geo = G507.geo;
  var C = { ink: '#22384d', brass: '#f2bd4e', brassD: '#d99a2b', steel: '#c3d0db', steelD: '#93a7b8', wood: '#c98d54', woodD: '#a9713f',
    red: '#e2604a', teal: '#46ab9f', tealD: '#2f8379', paper: '#fffdf7', rope: '#a9713f', green: '#2e9e5b', bad: '#d23f31' };

  /* ================= 그리기 도구 ================= */
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    set(n, attrs || {});
    if (parent) parent.appendChild(n);
    return n;
  }
  function set(n, attrs) { for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function grp(p, x, y) { return el('g', x === undefined ? {} : { transform: 'translate(' + x + ' ' + y + ')' }, p); }
  function rot(n, x, y, a) { n.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + (a * 180 / PI) + ')'); }
  function move(n, x, y) { n.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); }
  function circ(p, x, y, r, fill, extra) { return set(el('circle', { cx: x, cy: y, r: r, fill: fill, stroke: C.ink, 'stroke-width': 2.5 }, p), extra || {}); }
  function rect(p, x, y, w, h, fill, rx, extra) { return set(el('rect', { x: x, y: y, width: w, height: h, rx: rx || 0, fill: fill, stroke: C.ink, 'stroke-width': 2.5 }, p), extra || {}); }
  function path(p, d, fill, extra) { return set(el('path', { d: d, fill: fill || 'none', stroke: C.ink, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, p), extra || {}); }
  function label(p, x, y, text, extra) { var n = el('text', { x: x, y: y, 'class': 'eng-label', 'text-anchor': 'middle' }, p); n.textContent = text; return set(n, extra || {}); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  // 왕복 진행도: up초 동안 0→1, hold초 유지, down초 동안 1→0 반복
  function pingpong(t, up, hold, down) {
    var c = t % (up + hold + down + 0.5);
    return c < up ? ease(c / up) : c < up + hold ? 1 : ease(1 - (c - up - hold) / down);
  }
  // 서서히 출발하는 회전각
  function spin(t, w) { var r = 0.5; return t < r ? w * t * t / (2 * r) : w * (t - r / 2); }

  // 원점 중심의 기어 그룹
  function gear(p, m, N, fill, dark) {
    var g = grp(p), r = m * N / 2;
    path(g, geo.toPath(geo.gearPoints(m, N)), fill);
    if (r > 34) {
      circ(g, 0, 0, r - 2.1 * m, dark, { 'stroke-width': 2 });
      var n = r > 70 ? 6 : 5, rr = (r - 2.1 * m + 13) / 2, hr = Math.min((r - 2.1 * m - 13) / 2 - 3, rr * Math.sin(PI / n) - 3);
      if (hr > 4) for (var i = 0; i < n; i++) circ(g, rr * Math.cos(i * TAU / n), rr * Math.sin(i * TAU / n), hr, '#f3f8fb', { 'stroke-width': 2 });
    }
    hub(g, r > 34 ? 11 : 8);
    return g;
  }
  function hub(g, r) {
    circ(g, 0, 0, r, C.paper, { 'stroke-width': 2 });
    path(g, 'M0 0V' + (-r), 'none', { 'stroke-width': 2.5 });
  }
  // A(ax,ay)의 회전각 a 가 주어질 때, 맞물린 B의 회전각
  function mesh(ax, ay, Na, a, bx, by, Nb) {
    var th = Math.atan2(by - ay, bx - ax);
    return th + PI - PI / Nb + (th - a) * Na / Nb;
  }
  function pulley(p, r) {
    var g = grp(p);
    circ(g, 0, 0, r + 5, C.brass); circ(g, 0, 0, r - 3, C.brassD, { 'stroke-width': 2 });
    for (var i = 0; i < 4; i++) circ(g, (r + 6) / 2 * Math.cos(i * PI / 2), (r + 6) / 2 * Math.sin(i * PI / 2), r * 0.19, '#f3f8fb', { 'stroke-width': 2 });
    hub(g, r * 0.2);
    return g;
  }
  // 회전 방향 화살표. from/sweep 은 도(°), sweep>0 이면 시계 방향
  function rotArrow(p, x, y, r, from, sweep, color, dashed) {
    var a = from * PI / 180, b = (from + sweep) * PI / 180, s = sweep > 0 ? 1 : -1, g = grp(p, x, y);
    path(g, 'M' + r * Math.cos(a) + ' ' + r * Math.sin(a) + 'A' + r + ' ' + r + ' 0 ' + (Math.abs(sweep) > 180 ? 1 : 0) + ' ' + (s > 0 ? 1 : 0) + ' ' + r * Math.cos(b) + ' ' + r * Math.sin(b),
      'none', { stroke: color, 'stroke-width': 5, 'stroke-dasharray': dashed ? '9 9' : 'none' });
    var h = grp(g); rot(h, r * Math.cos(b), r * Math.sin(b), b + s * PI / 2);
    path(h, 'M13 0L-6 -10V10Z', color, { stroke: color, 'stroke-width': 2 });
    return g;
  }
  function straightArrow(p, x1, y1, x2, y2, color, dashed) {
    var g = grp(p), a = Math.atan2(y2 - y1, x2 - x1);
    path(g, 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2, 'none', { stroke: color, 'stroke-width': 5, 'stroke-dasharray': dashed ? '9 9' : 'none' });
    var h = grp(g); rot(h, x2, y2, a);
    path(h, 'M13 0L-6 -10V10Z', color, { stroke: color, 'stroke-width': 2 });
    return g;
  }
  function motor(p, x, y, w, h) {
    var g = grp(p);
    rect(g, x - w / 2 + 6, y + h / 2 - 4, w - 12, 16, C.steelD, 3);
    rect(g, x - w / 2, y - h / 2, w, h, C.red, 12);
    for (var i = 0; i < 4; i++) path(g, 'M' + (x - w / 2 + 12) + ' ' + (y - h / 2 + 12 + i * 8) + 'h' + (w - 24), 'none', { 'stroke-width': 2, opacity: 0.45 });
    return g;
  }
  // 학생 캐릭터(몸통). 팔은 따로 그린다.
  function person(p, x, ground, shirt) {
    var g = grp(p, x, ground);
    path(g, 'M-9 -62V-4M9 -62V-4', 'none', { stroke: C.ink, 'stroke-width': 13 });
    path(g, 'M-12 -3h-5M12 -3h5', 'none', { 'stroke-width': 8 });
    rect(g, -21, -124, 42, 66, shirt, 13);
    circ(g, 0, -146, 22, '#ffd9b3');
    path(g, 'M-22 -148C-24 -176 24 -176 22 -148C12 -158 -8 -160 -22 -148Z', '#4b3528');
    circ(g, -8, -143, 2.2, C.ink, { stroke: 'none' }); circ(g, 7, -143, 2.2, C.ink, { stroke: 'none' });
    path(g, 'M-6 -134q5 5 10 0', 'none', { 'stroke-width': 2 });
    return g;
  }
  function elbow(sx, sy, hx, hy, L) {
    var dx = hx - sx, dy = hy - sy, d = Math.min(Math.hypot(dx, dy), 2 * L - 0.5), k = Math.sqrt(L * L - d * d / 4), D = Math.hypot(dx, dy) || 1;
    return [(sx + hx) / 2 + dy / D * k, (sy + hy) / 2 - dx / D * k];
  }
  // 아이콘 그림을 그대로 크게 얹기(레벨 전용 그림이 없는 조합용). 중심이 원점
  function iconPart(p, id, size) {
    var g = grp(p), k = size / 64, inner = el('g', { transform: 'scale(' + k + ') translate(-32 -32)', fill: 'none', stroke: C.ink, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    inner.innerHTML = G507.parts[id].icon.replace(/^<svg[^>]*>|<\/svg>$/g, '');
    return g;
  }
  function floor(p, y, fill) { rect(p, -10, y, 820, 470 - y, fill || C.wood); }

  /* ================= 레벨별 기구 ================= */
  var R = {};

  /* 1. 우물 + 고정 도르래 */
  R.well = function (g, st) {
    var part = st.slots.s1, X = 400, Y = 122, r = 40, REST = 362, HAND = 162;
    rect(g, -10, 345, 820, 120, '#b98a5e'); rect(g, -10, 338, 820, 12, '#7fb069');
    rect(g, 236, 60, 18, 282, C.wood, 3); rect(g, 620, 60, 18, 282, C.wood, 3); rect(g, 220, 44, 434, 24, C.wood, 5);
    path(g, 'M254 110L296 68M620 110L578 68', 'none', { stroke: C.woodD, 'stroke-width': 9 });
    // 우물 단면
    rect(g, 292, 276, 136, 190, C.steelD); rect(g, 310, 270, 100, 196, '#34526c');
    for (var i = 0; i < 6; i++) path(g, 'M292 ' + (306 + i * 28) + 'h18M410 ' + (306 + i * 28) + 'h18', 'none', { 'stroke-width': 2 });
    rect(g, 311.5, 415, 97, 60, '#5fb0e0', 0, { stroke: 'none' });
    rect(g, 284, 266, 26, 14, C.steel, 3); rect(g, 410, 266, 26, 14, C.steel, 3);
    straightArrow(g, 330, 250, 330, 180, C.green, true); label(g, 290, 224, '목표');
    // 사람
    person(g, 520, 340, C.teal);
    var rope = path(g, '', 'none', { stroke: C.rope, 'stroke-width': 5 });
    var partG = grp(g), spinG = null, bar = null;
    if (part === 'fixedPulley') { spinG = pulley(partG, r); g.insertBefore(partG, rope); }
    else if (part === 'spurGear') { spinG = gear(partG, 7, 11, C.brass, C.brassD); g.insertBefore(partG, rope); }
    else if (part === 'lever') { bar = grp(partG); rect(bar, -50, -7, 100, 14, C.wood, 5); g.insertBefore(partG, rope); }
    if (part) { var br = grp(g); path(br, 'M' + (X - 8) + ' 68h16V' + (Y + 4) + 'a8 8 0 0 1 -16 0Z', C.steel, { opacity: 0.95 }); circ(br, X, Y, 4, C.ink); }
    // 두레박
    var bucket = grp(g);
    path(bucket, 'M-24 20Q0 -18 24 20', 'none', { 'stroke-width': 3 });
    path(bucket, 'M-28 18H28L21 54H-21Z', C.wood); path(bucket, 'M-25.5 30H25.5M-23 43H23', 'none', { stroke: C.woodD, 'stroke-width': 4 });
    var water = el('ellipse', { cx: 0, cy: 18, rx: 26, ry: 4, fill: '#8fd0f2', stroke: C.ink, 'stroke-width': 2 }, bucket);
    var arm = path(g, '', 'none', { stroke: '#ffd9b3', 'stroke-width': 11 }), hand = circ(g, 0, 0, 8, '#ffd9b3');
    var fallV = 0, slipped = 0;
    return function (t, dt) {
      var lift = 0, pull = null, ropeD, xl = X - r, xr = X + r, yl = Y, yr = Y;
      if (st.running && part === 'fixedPulley') lift = 130 * pingpong(t, 2.6, 1.3, 1.5);
      if (bar) {
        var a = st.running ? 0.5 * ease(t / 0.9) + (t > 0.9 ? 0.02 * Math.sin(t * 40) * Math.max(0, 1.9 - t) : 0) : 0;
        rot(bar, X, Y, a);
        xl = X - r * Math.cos(a); xr = X + r * Math.cos(a); yl = Y - r * Math.sin(a); yr = Y + r * Math.sin(a); lift = r * Math.sin(a);
      }
      if (part === 'spurGear' && st.running) {
        if (t < 1) { lift = 26 * ease(t); slipped = lift; }
        else { fallV += 900 * dt; slipped = Math.max(0, slipped - fallV * dt); lift = slipped; pull = 26 + 40 * ease((t - 1) * 3); }
      }
      if (pull === null) pull = lift;
      var by = REST - lift, hy = HAND + pull;
      if (part === 'spurGear' && st.running && t >= 1) {
        // 벗겨진 줄: 두레박에서 우물 턱을 지나 손까지 늘어진다
        var u = ease((t - 1) * 2.5), top = Y - 40 + u * 170;
        ropeD = 'M' + xl + ' ' + by + 'C' + xl + ' ' + top + ' ' + (xl + 40) + ' ' + top + ' ' + (X + 18) + ' ' + (top + 18) + 'S' + xr + ' ' + (hy + 50 * u) + ' ' + xr + ' ' + hy;
      } else if (part && !bar) ropeD = 'M' + xl + ' ' + by + 'V' + Y + 'A' + r + ' ' + r + ' 0 0 1 ' + xr + ' ' + Y + 'V' + (hy + 26);
      else ropeD = 'M' + xl + ' ' + by + 'V' + yl + 'M' + xr + ' ' + yr + 'V' + (hy + 26);
      rope.setAttribute('d', ropeD);
      if (spinG) rot(spinG, X, Y, Math.min(pull, lift || pull) / r);
      move(bucket, xl, by);
      var sx = 508, sy = 232, e = elbow(sx, sy, xr + 2, hy, 56);
      arm.setAttribute('d', 'M' + sx + ' ' + sy + 'L' + e[0] + ' ' + e[1] + 'L' + (xr + 2) + ' ' + hy);
      set(hand, { cx: xr + 2, cy: hy });
      water.setAttribute('opacity', 1);
    };
  };
  R.well.slots = { s1: { x: 400, y: 122, r: 47 } };

  /* 2. 모터 - ? - 환풍기 */
  R.fan = function (g, st) {
    var part = st.slots.s1, m = 8, Y = 215, MX = 210, SX = 346, OX = 510, NM = 14, NO = 21;
    floor(g, 385);
    rect(g, 110, 330, 560, 18, C.wood, 4); rect(g, 140, 348, 20, 40, C.woodD); rect(g, 620, 348, 20, 40, C.woodD);
    rect(g, MX - 34, Y + 60, 68, 57, C.steelD, 3); motor(g, MX, Y, 116, 132);
    rect(g, OX - 9, Y, 18, 117, C.steel);
    circ(g, OX, Y, 126, '#e3f1f4', { 'stroke-width': 4 });
    var blades = grp(g);
    for (var i = 0; i < 4; i++) path(blades, 'M0 0C26 -40 54 -84 20 -116C-10 -118 -24 -84 0 0Z', C.teal, { transform: 'rotate(' + i * 90 + ')' });
    var out = gear(g, m, NO, '#8fd3ca', C.teal), mg = gear(g, m, NM, '#f0907e', C.red), mid = [], rat = null;
    if (part === 'idlerGear') mid = [{ n: gear(g, m, 20, C.brass, C.brassD), x: SX, N: 20 }];
    if (part === 'twinGear') mid = [{ n: gear(g, m, 10, C.brass, C.brassD), x: MX + 96, N: 10 }, { n: gear(g, m, 10, C.brass, C.brassD), x: MX + 176, N: 10 }];
    if (part === 'ratchet') { rat = grp(g); path(rat, geo.toPath(geo.ratchetPoints(83, 18, 17)), C.brass); circ(rat, 0, 0, 52, C.brassD, { 'stroke-width': 2 }); hub(rat, 11); }
    rotArrow(g, MX, Y, 88, -130, 84, C.red);
    label(g, MX, 370, '모터'); label(g, OX, 370, '환풍기');
    rotArrow(g, OX, Y, 144, -58, 62, C.green, true); label(g, OX + 180, 130, '목표 방향');
    var real = null, jam = null;
    if (st.running) {
      if (part === 'ratchet') jam = label(g, SX, 112, '덜컥!', { fill: C.bad, 'class': 'eng-label eng-label-big' });
      else {
        real = rotArrow(g, OX, Y, 144, st.correct ? 18 : 62, st.correct ? 44 : -44, st.correct ? C.green : C.bad);
        label(g, OX + 184, 320, st.correct ? '같은 방향!' : '반대 방향!', { fill: st.correct ? C.green : C.bad });
      }
    }
    return function (t) {
      var a = st.running ? spin(t, 2.4) : 0;
      if (rat && st.running) a = 0.07 * Math.abs(Math.sin(t * 16)) * (t % 1.1 < 0.7 ? 1 : 0);
      rot(mg, MX, Y, a);
      var x = MX, N = NM, ang = a;
      mid.forEach(function (q) { ang = mesh(x, Y, N, ang, q.x, Y, q.N); rot(q.n, q.x, Y, ang); x = q.x; N = q.N; });
      if (rat) { rot(rat, SX, Y, -a * 0.4); jam && jam.setAttribute('opacity', t > 0.3 ? 1 : 0); }
      var b = mid.length ? mesh(x, Y, N, ang, OX, Y, NO) : 0;
      rot(out, OX, Y, b); rot(blades, OX, Y, b);
    };
  };
  R.fan.slots = { s1: { x: 346, y: 215, r: 70 } };

  /* 3. 미닫이 교문 */
  R.gate = function (g, st) {
    var part = st.slots.s1, X = 450, Y = 120, m = 8, N = 10, r = 40, GX = 440, GW = 276;
    // 배경: 학교와 길
    rect(g, 500, 176, 190, 190, '#f6e3c4'); path(g, 'M490 178L595 128L700 178Z', C.red);
    for (var i = 0; i < 6; i++) rect(g, 518 + (i % 3) * 58, 200 + (i > 2 ? 50 : 0), 36, 30, '#9fd2ee', 2);
    rect(g, -10, 366, 820, 100, '#9fb0bd'); path(g, 'M0 384H800', 'none', { stroke: C.steelD, 'stroke-width': 7 });
    var kid = person(g, 610, 364, C.teal), wave = path(g, '', 'none', { stroke: '#ffd9b3', 'stroke-width': 10 });
    // 담장, 기둥
    rect(g, -10, 226, 442, 142, '#d98f74');
    for (i = 0; i < 4; i++) path(g, 'M0 ' + (254 + i * 28) + 'H430', 'none', { 'stroke-width': 1.5, opacity: 0.35 });
    rect(g, -10, 214, 446, 14, C.steel, 3);
    rect(g, 430, 92, 40, 276, C.steel, 4); rect(g, 716, 150, 40, 218, C.steel, 4); rect(g, 710, 138, 52, 16, C.steelD, 4);
    var lamp = circ(g, 736, 176, 11, C.red);
    // 문
    var gate = grp(g);
    rect(gate, GX, 176, GW, 12, C.tealD, 3); rect(gate, GX, 352, GW, 14, C.tealD, 3);
    for (i = 0; i < 10; i++) rect(gate, GX + 4 + i * 28.8, 188, 9, 164, C.teal, 2, { 'stroke-width': 2 });
    path(gate, 'M' + (GX + 12) + ' 346L' + (GX + GW - 12) + ' 194', 'none', { stroke: C.ink, 'stroke-width': 9 });
    path(gate, 'M' + (GX + 12) + ' 346L' + (GX + GW - 12) + ' 194', 'none', { stroke: C.teal, 'stroke-width': 5 });
    circ(gate, GX + 36, 374, 9, C.steel); circ(gate, GX + GW - 36, 374, 9, C.steel);
    if (part === 'rackPinion') {
      var p = PI * m, yT = Y + r - 0.9 * m, yR = Y + r + 1.15 * m, d = 'M' + GX + ' 180V' + yR, tan = Math.tan(PI / 9), ht = PI * m / 4 - 0.9 * m * tan, hr = PI * m / 4 + 1.0 * m * tan;
      // 회전각 0 일 때 피니언 이와 맞물리는 래크 이 위치
      var x0 = X + r * PI / 2 + p / 2, k0 = Math.ceil((GX + hr - x0) / p);
      for (var k = k0; x0 + k * p + hr <= GX + GW; k++) { var c = x0 + k * p; d += 'L' + (c - hr) + ' ' + yR + 'L' + (c - ht) + ' ' + yT + 'L' + (c + ht) + ' ' + yT + 'L' + (c + hr) + ' ' + yR; }
      path(gate, d + 'L' + (GX + GW) + ' ' + yR + 'V180Z', C.brass, { 'stroke-width': 2 });
    }
    if (!st.running) { straightArrow(g, 400, 196, 318, 196, C.green, true); label(g, 352, 172, '목표: 열기'); }
    // 손잡이(크랭크)와 부품
    var crank = grp(g), partG = grp(g), spinG = null, teeth = [], shaft = null;
    rect(crank, -6, -78, 12, 80, C.red, 5); circ(crank, 0, -74, 11, C.woodD);
    circ(g, X, Y, 7, C.paper); g.insertBefore(partG, crank);
    if (part === 'rackPinion') spinG = gear(partG, m, N, C.brass, C.brassD);
    if (part === 'fixedPulley') spinG = pulley(partG, 48);
    if (part === 'bevelGears') {
      shaft = grp(partG);
      rect(shaft, X - 6, 156, 12, 20, C.steel); rect(shaft, X - 16, 168, 32, 10, C.steelD, 3);
      path(shaft, 'M' + (X - 21) + ' 138H' + (X + 21) + 'L' + (X + 34) + ' 158H' + (X - 34) + 'Z', C.brassD);
      for (i = 0; i < 12; i++) teeth.push(path(shaft, '', 'none', { 'stroke-width': 2 }));
      spinG = gear(partG, 4.6, 12, C.brass, C.brassD);
    }
    if (st.running) {
      if (part === 'bevelGears') { var q = grp(g, X, 166); path(q, 'M34 -4C46 14 -40 18 -42 2', 'none', { stroke: C.bad, 'stroke-width': 4 }); path(q, 'M-42 -8L-50 6H-34Z', C.bad, { stroke: C.bad }); }
      if (!st.correct) label(g, 590, 84, part === 'bevelGears' ? '세로축만 빙글빙글~' : '미끌미끌~', { fill: C.bad, 'class': 'eng-label eng-label-big' });
    }
    return function (t) {
      var a = 0;
      if (st.running) a = st.correct ? 240 / r * pingpong(t, 3.4, 1.6, 2.2) : spin(t, 2.6);
      rot(crank, X, Y, a);
      if (spinG) rot(spinG, X, Y, a);
      var gx = part === 'rackPinion' ? -r * a : 0;
      move(gate, gx, 0);
      teeth.forEach(function (n, i) {
        var q = -a + i * TAU / 12, v = Math.cos(q) > 0;
        n.setAttribute('d', v ? 'M' + (X + 21 * Math.sin(q)) + ' 138L' + (X + 34 * Math.sin(q)) + ' 158' : '');
      });
      var open = gx < -225;
      lamp.setAttribute('fill', open ? '#4fd07f' : C.red);
      move(kid, 610, 364 - (open ? Math.abs(Math.sin(t * 7)) * 9 : 0));
      wave.setAttribute('d', open ? 'M626 256L648 232L' + (654 + 8 * Math.sin(t * 12)) + ' 204' : 'M627 256L636 282L634 306');
    };
  };
  R.gate.slots = { s1: { x: 450, y: 120, r: 37 } };

  /* 4. 캠 망치 */
  R.stamp = function (g, st) {
    var part = st.slots.s1, X = 300, Y = 296, HX = 570, BASE = 36, LIFT = 54, RR = 13, W = TAU / 2.3, A0 = -PI / 2;
    var REST = Y - BASE - RR; // 종동절 바퀴 중심의 가장 낮은 높이
    floor(g, 404);
    rect(g, 190, 120, 16, 286, C.wood, 3); rect(g, 676, 120, 16, 286, C.wood, 3); rect(g, 176, 150, 530, 20, C.wood, 4);
    // 컨베이어와 받침
    rect(g, 436, 366, 276, 20, C.steelD, 10); circ(g, 448, 376, 6, C.paper, { 'stroke-width': 2 }); circ(g, 700, 376, 6, C.paper, { 'stroke-width': 2 });
    rect(g, HX - 30, 384, 60, 22, C.steel);
    // 계속 도는 축
    motor(g, 110, Y, 84, 84); label(g, 110, 388, '모터', { fill: '#fff' });
    var mp = grp(g); 
    path(g, 'M110 ' + (Y - 18) + 'H' + X + 'M110 ' + (Y + 18) + 'H' + X, 'none', { 'stroke-width': 4 });
    var belt = path(g, 'M110 ' + (Y - 18) + 'H' + X + 'A18 18 0 0 1 ' + X + ' ' + (Y + 18) + 'H110A18 18 0 0 1 110 ' + (Y - 18), 'none', { stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '8 10' });
    circ(mp, 0, 0, 17, C.steel); hub(mp, 7);
    rect(g, X - 9, Y, 18, 110, C.steel);
    var sp = grp(g); circ(sp, 0, 0, 17, C.steel); hub(sp, 7);
    rotArrow(g, 110, Y, 62, -132, 88, C.red);
    // 부품
    var partG = grp(g), pts = null, n;
    if (part === 'cam') { pts = geo.camPoints(BASE, LIFT); n = path(partG, geo.toPath(pts), C.brass); circ(partG, 0, 0, 24, C.brassD, { 'stroke-width': 2 }); }
    if (part === 'roundDisc') { pts = geo.camPoints(50, 0); path(partG, geo.toPath(pts), C.brass); circ(partG, 0, 0, 40, C.brassD, { 'stroke-width': 2 }); for (n = 0; n < 5; n++) circ(partG, 27 * Math.cos(n * TAU / 5), 27 * Math.sin(n * TAU / 5), 8, '#f3f8fb', { 'stroke-width': 2 }); }
    if (part === 'spurGear') {
      var gp = geo.gearPoints(7, 14); pts = [];
      gp.forEach(function (q, i) { var w = gp[(i + 1) % gp.length]; for (var k = 0; k < 8; k++) pts.push([q[0] + (w[0] - q[0]) * k / 8, q[1] + (w[1] - q[1]) * k / 8]); });
      gear(partG, 7, 14, C.brass, C.brassD);
    }
    if (part) hub(partG, 11);
    // 금속판
    var plates = [0, 1, 2, 3, 4].map(function () {
      var q = grp(g); rect(q, -28, 344, 56, 22, C.steel, 3);
      var s = grp(q); path(s, 'M0 346l2.6 5.8 6.3 .7-4.7 4.2 1.3 6.2L0 359.8l-5.5 3.1 1.3-6.2-4.7-4.2 6.3-.7Z', C.red, { 'stroke-width': 1 });
      return { g: q, star: s };
    });
    // 위아래로 움직이는 틀 + 망치
    var ram = grp(g);
    rect(ram, X - 7, -128, 14, 118, C.steel, 2, { transform: 'translate(0 ' + REST + ')' });
    rect(ram, X - 16, REST - 142, HX - X + 32, 18, C.steel, 5);
    rect(ram, HX - 7, REST - 125, 14, 170, C.steel, 2);
    circ(ram, X, REST, RR, C.teal); circ(ram, X, REST, 4, C.paper, { 'stroke-width': 2 });
    rect(ram, HX - 32, 283, 64, 46, C.red, 6); rect(ram, HX - 24, 329, 48, 15, C.steelD, 3);
    rect(g, X - 20, 146, 40, 28, C.woodD, 4); rect(g, HX - 20, 146, 40, 28, C.woodD, 4);
    straightArrow(g, 636, 318, 636, 262, C.green, true); 
    label(g, 740, 290, '올렸다가'); label(g, 740, 320, '쿵!');
    label(g, 326, 202, '종동절', { 'text-anchor': 'start' });
    var bang = grp(g, HX, 350); path(bang, 'M-44 -8L-66 -20M-46 4H-72M44 -8L60 -18M46 4H64', 'none', { stroke: C.red, 'stroke-width': 5 });
    if (st.running && !st.correct) label(g, 452, 246, part === 'spurGear' ? '덜덜덜…' : '높이가 그대로!', { fill: C.bad, 'class': 'eng-label eng-label-big' });
    var y = null, vy = 0, hitT = -9, wasHigh = false;
    function contact(a) { // 종동절 바퀴가 윤곽에 얹히는 높이를 실제로 계산
      var ca = Math.cos(a), sa = Math.sin(a), best = 1e9;
      pts.forEach(function (q) { var x = q[0] * ca - q[1] * sa; if (Math.abs(x) < RR) best = Math.min(best, Y + q[0] * sa + q[1] * ca - Math.sqrt(RR * RR - x * x)); });
      return best;
    }
    return function (t, dt) {
      var rev = st.running ? spin(t, W) : 0, a = A0 + rev;
      rot(mp, 110, Y, rev); rot(sp, X, Y, rev); belt.setAttribute('stroke-dashoffset', -rev * 18);
      rot(partG, X, Y, a);
      var c = pts ? Math.min(contact(a), REST) : REST;
      if (y === null) y = c;
      vy += 2600 * dt; y += vy * dt;
      if (y >= c) { y = c; vy = 0; }
      if (REST - y > 25) wasHigh = true;
      if (wasHigh && REST - y < 3) { wasHigh = false; hitT = t; }
      move(ram, 0, y - REST);
      bang.setAttribute('opacity', t - hitT < 0.25 ? 1 : 0);
      var s = part === 'cam' ? rev / TAU : 0, cyc = Math.floor(s), sh = (cyc + ease((s - cyc - 0.35) / 0.35)) * 80;
      if (s < 1) sh = 0; else sh -= 80; // 첫 판은 첫 타격까지 제자리
      var first = Math.floor(sh / 80) - 1;
      plates.forEach(function (q, i) {
        var k = first + i, x = HX + sh - k * 80;
        move(q.g, x, 0);
        q.g.setAttribute('opacity', clamp(Math.min(x - 458, 692 - x) / 26, 0, 1));
        q.star.setAttribute('opacity', s > k + 0.95 && k >= 0 ? 1 : 0);
      });
    };
  };
  R.stamp.slots = { s1: { x: 300, y: 296, r: 33 } };

  /* 5. 감속 기어 + 크랭크 톱 */
  R.saw = function (g, st) {
    var A = st.slots.s1, B = st.slots.s2, Y = 205, MX = 92, S2 = 202, KX = 392, m = 5, CR = 38, ROD = 122, PR = 14;
    floor(g, 385);
    rect(g, 40, 330, 410, 16, C.wood, 4); rect(g, 158, 346, 18, 42, C.woodD); rect(g, 400, 346, 18, 42, C.woodD);
    motor(g, MX, Y, 84, 100); rect(g, MX - 12, Y + 62, 24, 64, C.steel);
    rect(g, S2 - 8, Y, 16, 126, C.steel); rect(g, KX - 8, Y, 16, 126, C.steel);
    label(g, MX - 4, 372, '빠른 모터');
    // 나무와 받침(무게추가 밀어 올림)
    var log = grp(g);
    rect(log, 632, 342, 16, 90, C.steel); path(log, 'M570 342H710L694 322H586Z', C.woodD);
    circ(log, 640, 276, 55, C.woodD); circ(log, 640, 276, 47, '#eec48f', { 'stroke-width': 2 });
    [34, 22, 10].forEach(function (q) { circ(log, 640, 276, q, 'none', { 'stroke-width': 1.5, stroke: C.wood }); });
    var kerf = path(g, '', '#5b3d22', { 'stroke-width': 1.5, 'fill-opacity': 0.45 }); // 이미 잘린 부분
    rect(g, 600, 385, 80, 26, C.wood, 3);
    // 톱(왕복)
    rect(g, 456, Y - 13, 112, 26, C.steelD, 5); rect(g, 462, Y + 13, 12, 120, C.steel); rect(g, 440, 333, 60, 14, C.steel, 2);
    var saw = grp(g), d = 'M28 ' + (Y - 4) + 'H238V' + (Y + 7);
    for (var i = 0; i < 21; i++) d += 'l-5 8l-5 -8';
    path(saw, 'M30 ' + Y + 'V' + (Y - 52) + 'Q134 ' + (Y - 78) + ' 236 ' + (Y - 52) + 'V' + Y, 'none', { 'stroke-width': 13 });
    path(saw, 'M30 ' + Y + 'V' + (Y - 52) + 'Q134 ' + (Y - 78) + ' 236 ' + (Y - 52) + 'V' + Y, 'none', { stroke: C.teal, 'stroke-width': 8 });
    path(saw, d + 'Z', C.steel, { 'stroke-width': 2 }); rect(saw, 0, Y - 6, 32, 12, C.steel, 2);
    circ(saw, 0, Y, 9, C.paper);
    var aim = grp(g); straightArrow(aim, 612, 98, 558, 98, C.green, true); straightArrow(aim, 658, 98, 712, 98, C.green, true); label(aim, 635, 76, '목표: 느리고 힘차게');
    // A 자리
    var ga = null, gb = null, Na = 10, Nb = 34, idle = null;
    if (A === 'reduceGears' || A === 'speedupGears') {
      if (A === 'speedupGears') { Na = 34; Nb = 10; }
      gb = gear(g, m, Nb, C.brass, C.brassD); ga = gear(g, m, Na, '#f0907e', C.red);
    } else {
      ga = grp(g); circ(ga, 0, 0, 10, C.steel); hub(ga, 7);
      gb = grp(g); circ(gb, 0, 0, 10, C.steel); hub(gb, 7);
      if (A === 'idlerGear') { idle = gear(g, m, 15, C.brass, C.brassD); rot(idle, 147, Y, 0); }
      else if (A === 'fixedPulley') { idle = pulley(g, 34); rot(idle, 147, Y, 0); }
      else if (A) move(iconPart(g, A, 100), 147, Y);
    }
    // 축 2 → 크랭크축 벨트(1:1)
    path(g, 'M' + S2 + ' ' + (Y - PR) + 'H' + KX + 'A14 14 0 0 1 ' + KX + ' ' + (Y + PR) + 'H' + S2 + 'A14 14 0 0 1 ' + S2 + ' ' + (Y - PR), 'none', { 'stroke-width': 6 });
    var belt = path(g, 'M' + S2 + ' ' + (Y - PR) + 'H' + KX + 'A14 14 0 0 1 ' + KX + ' ' + (Y + PR) + 'H' + S2 + 'A14 14 0 0 1 ' + S2 + ' ' + (Y - PR), 'none', { stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '8 9.6' });
    var p2 = grp(g); circ(p2, 0, 0, PR - 2, C.steel); hub(p2, 6);
    // B 자리
    var disc = null, rod = null, pinN = null, bPart = null, k3 = grp(g); circ(k3, 0, 0, PR - 2, C.steel); hub(k3, 6);
    if (B === 'crankRod') {
      disc = grp(g); circ(disc, 0, 0, 52, C.brass); path(disc, 'M-50 0A50 50 0 0 1 -10 -49L-10 49A50 50 0 0 1 -50 0Z', C.brassD, { 'stroke-width': 2 }); hub(disc, 11);
      rod = path(g, '', 'none', { 'stroke-width': 17 }); pinN = path(g, '', 'none', { stroke: C.steel, 'stroke-width': 12 });
      var e1 = circ(g, 0, 0, 7, C.paper), e2 = circ(g, 0, 0, 7, C.paper);
    } else if (B === 'idlerGear') bPart = gear(g, m, 16, C.brass, C.brassD);
    else if (B === 'fixedPulley') bPart = pulley(g, 38);
    else if (B) { bPart = iconPart(g, B, 104); }
    rotArrow(g, MX, Y, 64, -235, 75, C.red);
    var dust = []; for (i = 0; i < 10; i++) dust.push(el('circle', { r: 3, fill: C.woodD, opacity: 0 }, g));
    var note = null;
    if (st.running && !st.correct) {
      var txt = A === 'speedupGears' ? '너무 빨라… 힘이 없어!' : A !== 'reduceGears' ? '힘이 전달되지 않아요' : '톱이 움직이지 않아요';
      note = label(g, 330, 84, txt, { fill: C.bad, 'class': 'eng-label eng-label-big' });
    }
    return function (t) {
      var wm = 7.5, am = st.running ? spin(t, wm) : 0;
      if (A === 'speedupGears' && st.running) { var T = 1.3; if (t > T) am = spin(T, wm) + 0.03 * Math.sin(t * 45); }
      var b = 0;
      rot(ga, MX, Y, am);
      if (A === 'reduceGears' || A === 'speedupGears') { b = mesh(MX, Y, Na, am, S2, Y, Nb) - mesh(MX, Y, Na, 0, S2, Y, Nb); rot(gb, S2, Y, mesh(MX, Y, Na, am, S2, Y, Nb)); }
      else rot(gb, S2, Y, 0);
      rot(p2, S2, Y, b); rot(k3, KX, Y, b); belt.setAttribute('stroke-dashoffset', -b * PR);
      var a = b - 0.9, px = KX + CR * Math.cos(a), py = Y + CR * Math.sin(a), sx = px + Math.sqrt(ROD * ROD - (py - Y) * (py - Y));
      if (disc) {
        rot(disc, KX, Y, a);
        rod.setAttribute('d', 'M' + px + ' ' + py + 'L' + sx + ' ' + Y); pinN.setAttribute('d', 'M' + px + ' ' + py + 'L' + sx + ' ' + Y);
        set(e1, { cx: px, cy: py }); set(e2, { cx: sx, cy: Y });
      } else sx = KX + ROD;
      if (bPart) {
        if (B === 'governor') bPart.setAttribute('transform', 'translate(' + KX + ' ' + (Y - 4) + ') scale(' + (b ? 0.45 + 0.55 * Math.abs(Math.cos(b * 1.5)) : 1) + ' 1)');
        else if (B === 'idlerGear' || B === 'fixedPulley') rot(bPart, KX, Y, b);
        else move(bPart, KX, Y);
      }
      move(saw, sx, 0);
      var cut = st.running && st.correct ? Math.min(46, Math.max(0, t - 0.3) * 4.2) : 0;
      move(log, 0, -cut);
      var cy = 276 - cut, dy = cy - (Y + 12), half = Math.sqrt(Math.max(0, 55 * 55 - dy * dy));
      kerf.setAttribute('d', cut > 0 && half > 0 ? 'M' + (640 - half) + ' ' + (Y + 12) + 'A55 55 0 0 1 ' + (640 + half) + ' ' + (Y + 12) + 'Z' : '');
      dust.forEach(function (n, i) {
        if (!(cut > 0 && cut < 46)) { n.setAttribute('opacity', 0); return; }
        var u = (t * 1.3 + i / 10) % 1, side = i % 2 ? 1 : -1;
        set(n, { cx: 640 + side * (38 + 26 * u + i * 2), cy: Y + 14 + 130 * u * u, opacity: 1 - u });
      });
    };
  };
  R.saw.slots = { s1: { x: 147, y: 205, w: 184, h: 136 }, s2: { x: 392, y: 205, w: 112, h: 112 } };

  /* ================= 엔진 본체 ================= */
  var cur = null; // 현재 마운트된 게임

  function h(tag, cls, parent, text) {
    var n = document.createElement(tag); if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    if (parent) parent.appendChild(n); return n;
  }

  // 받침에 따라 을/를 붙이기 (숫자·기호로 끝나면 마지막 한글 기준: '2개' 등은 한글로 끝남)
  function josa(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '을' : '를'); }

  function mount(container, level, opts) {
    unmount();
    var renderer = R[level.renderer];
    var S = { slots: {}, selected: null, mode: 'idle', attempts: 0, hints: 0, start: performance.now(), t: 0, last: 0, raf: 0, sent: false, shown: false, wrong: false, timeSec: 0 };
    var offs = [], dragged = false, drag = null;
    function on(n, ev, fn, o) { n.addEventListener(ev, fn, o); offs.push(function () { n.removeEventListener(ev, fn, o); }); }
    level.slots.forEach(function (s) { S.slots[s.id] = null; });

    /* --- 화면 뼈대 --- */
    var root = h('div', 'eng-root', container);
    var head = h('div', 'eng-head', root);
    h('span', 'eng-tag', head, level.category);
    h('h2', 'eng-title', head, level.title);
    h('p', 'eng-story', head, level.story);
    var goal = h('p', 'eng-goal', head); h('b', 'eng-goal-tag', goal, '목표'); goal.appendChild(document.createTextNode(level.goal));
    var stage = h('div', 'eng-stage', root);
    var svg = el('svg', { viewBox: '0 0 800 450', 'class': 'eng-svg', role: 'group', 'aria-label': level.title + ' 기계 그림' }, stage);
    var scene = el('g', {}, svg), over = el('g', {}, svg);
    var msg = h('div', 'eng-msg', root); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    var bench = h('div', 'eng-bench', root), tray = h('div', 'eng-tray', bench);
    var btns = h('div', 'eng-btns', bench);
    var bHint = h('button', 'eng-btn eng-btn-hint', btns, '힌트'), bReset = h('button', 'eng-btn', btns, '다시'), bRun = h('button', 'eng-btn eng-btn-run', btns, '작동!');
    [bHint, bReset, bRun].forEach(function (b) { b.type = 'button'; });
    var panel = h('div', 'eng-panel', root); panel.hidden = true;

    function say(text, kind) { msg.textContent = text; msg.className = 'eng-msg' + (kind ? ' eng-msg-' + kind : ''); }

    /* --- 부품 상자 --- */
    var items = {};
    level.tray.forEach(function (id) {
      var P = G507.parts[id], b = h('button', 'eng-part', tray); b.type = 'button'; b.dataset.part = id;
      var ic = h('span', 'eng-part-icon', b); ic.innerHTML = P.icon; h('span', 'eng-part-name', b, P.name);
      items[id] = b;
      on(b, 'click', function () {
        if (dragged) { dragged = false; return; }
        if (S.mode === 'success') return;
        stopFail();
        S.selected = S.selected === id ? null : id;
        if (S.selected) say(P.name + ': ' + P.desc + ' 빈칸을 눌러 끼우세요.');
        else say('부품을 골라 빈칸에 끼우세요.');
        paint();
      });
      on(b, 'pointerdown', function (e) {
        dragged = false;
        if (S.mode === 'success' || (e.pointerType === 'mouse' && e.button !== 0)) return;
        drag = { id: id, x: e.clientX, y: e.clientY, pid: e.pointerId, ghost: null };
      });
    });
    function slotAt(x, y) {
      var best = null, bd = 1e9;
      level.slots.forEach(function (s) {
        var q = slotEls[s.id].hit.getBoundingClientRect(), pad = 24;
        if (x < q.left - pad || x > q.right + pad || y < q.top - pad || y > q.bottom + pad) return;
        var d = Math.hypot(x - (q.left + q.right) / 2, y - (q.top + q.bottom) / 2);
        if (d < bd) { bd = d; best = s.id; }
      });
      return best;
    }
    on(window, 'pointermove', function (e) {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        stopFail();
        drag.ghost = h('div', 'eng-ghost', root); drag.ghost.innerHTML = G507.parts[drag.id].icon;
        S.selected = drag.id; say(G507.parts[drag.id].name + ': ' + G507.parts[drag.id].desc); paint();
      }
      drag.ghost.style.transform = 'translate(' + (e.clientX - 40) + 'px,' + (e.clientY - 40) + 'px)';
      var over = slotAt(e.clientX, e.clientY);
      level.slots.forEach(function (s) { slotEls[s.id].g.classList.toggle('eng-slot-over', s.id === over); });
    });
    // 빠르게 끌어 놓은 직후의 탭을 브라우저가 '스크롤 멈춤'으로 삼키지 않도록 제스처를 막는다
    on(tray, 'touchmove', function (e) { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
    function endDrag(e, drop) {
      if (!drag || e.pointerId !== drag.pid) return;
      var d = drag; drag = null;
      if (!d.ghost) return;
      d.ghost.remove();
      dragged = true; // 드래그 뒤 따라오는 click 은 무시
      setTimeout(function () { dragged = false; }, 0);
      var s = drop ? slotAt(e.clientX, e.clientY) : null;
      if (s) place(s, d.id); else { S.selected = null; paint(); }
    }
    on(window, 'pointerup', function (e) { endDrag(e, true); });
    on(window, 'pointercancel', function (e) { endDrag(e, false); });

    /* --- 빈칸 --- */
    var slotEls = {};
    level.slots.forEach(function (s) {
      var q = renderer.slots[s.id], g = el('g', { 'class': 'eng-slot', role: 'button', tabindex: 0, 'data-slot': s.id }, over);
      var ring = q.r ? { cx: q.x, cy: q.y, r: q.r } : { x: q.x - q.w / 2, y: q.y - q.h / 2, width: q.w, height: q.h, rx: 18 };
      var hit = q.r ? { cx: q.x, cy: q.y, r: Math.max(q.r, 56) } : ring;
      el(q.r ? 'circle' : 'rect', Object.assign({ 'class': 'eng-slot-ring' }, ring), g);
      var tx = el('text', { x: q.x, y: q.y, 'class': 'eng-slot-text', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); tx.textContent = s.label;
      var ht = el(q.r ? 'circle' : 'rect', Object.assign({ 'class': 'eng-slot-hit' }, hit), g);
      slotEls[s.id] = { g: g, hit: ht };
      function act() {
        if (S.mode === 'success') return;
        stopFail();
        if (S.selected) place(s.id, S.selected);
        else if (S.slots[s.id]) { S.slots[s.id] = null; say('부품을 뺐어요. 다른 부품을 골라 보세요.'); rebuild(); }
        else say('먼저 아래 상자에서 부품을 고르세요.');
      }
      on(g, 'click', act);
      on(g, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    });
    function place(slot, id) {
      for (var k in S.slots) if (S.slots[k] === id) S.slots[k] = null;
      S.slots[slot] = id; S.selected = null;
      var left = level.slots.filter(function (s) { return !S.slots[s.id]; }).length;
      say(josa(G507.parts[id].name) + ' 끼웠어요. ' + (left ? '남은 빈칸도 채워 보세요.' : '작동! 버튼을 눌러 확인해 보세요.'));
      rebuild();
    }

    /* --- 상태 그리기 --- */
    var tick = function () {};
    function rebuild() {
      scene.textContent = '';
      tick = renderer(scene, { slots: S.slots, running: S.mode !== 'idle', correct: S.mode === 'success' });
      tick(0, 0); paint();
    }
    function paint() {
      var used = {};
      level.slots.forEach(function (s) {
        var id = S.slots[s.id]; if (id) used[id] = 1;
        var g = slotEls[s.id].g;
        g.setAttribute('class', 'eng-slot' + (id ? ' eng-slot-filled' : '') + (S.selected ? ' eng-slot-ready' : '') + (S.mode !== 'idle' ? ' eng-slot-run' : ''));
        g.setAttribute('aria-label', '빈칸 ' + s.label + (id ? ': ' + G507.parts[id].name : ''));
      });
      level.tray.forEach(function (id) {
        items[id].classList.toggle('eng-part-sel', S.selected === id);
        items[id].classList.toggle('eng-part-used', !!used[id]);
        items[id].setAttribute('aria-pressed', S.selected === id);
      });
    }

    /* --- 작동 --- */
    function stopFail() { if (S.mode === 'fail') { S.mode = 'idle'; cancelAnimationFrame(S.raf); stage.classList.remove('eng-stage-bad'); rebuild(); } }
    function reasons() {
      var out = [];
      level.slots.forEach(function (s) {
        var id = S.slots[s.id]; if (id === level.answer[s.id]) return;
        var sr = level.slotReasons && level.slotReasons[s.id] && level.slotReasons[s.id][id];
        out.push((level.slots.length > 1 ? s.label + ' — ' : '') + (sr || level.wrongReasons[id] || '이 부품으로는 기계가 움직이지 않아요.'));
      });
      return out;
    }
    on(bRun, 'click', function () {
      if (S.mode === 'success') return;
      stopFail();
      if (level.slots.some(function (s) { return !S.slots[s.id]; })) { say('빈칸에 부품을 모두 끼운 다음 작동해 보세요.', 'warn'); return; }
      S.attempts++; S.selected = null;
      S.why = reasons();
      S.mode = S.why.length ? 'fail' : 'success';
      if (S.mode === 'success') { S.timeSec = Math.round((performance.now() - S.start) / 1000); [bHint, bReset, bRun].forEach(function (b) { b.disabled = true; }); }
      S.t = 0; S.last = 0; S.shown = false; say('기계를 작동하는 중…');
      rebuild();
      if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
      S.raf = requestAnimationFrame(loop);
    });
    function loop(now) {
      var dt = S.last ? Math.min(0.05, (now - S.last) / 1000) : 0; S.last = now; S.t += dt;
      tick(S.t, dt);
      if (S.mode === 'fail') {
        if (!S.shown && S.t > 1.3) { S.shown = true; stage.classList.add('eng-stage-bad'); say(S.why.join('\n'), 'bad'); }
        if (S.t > 3.6) { S.mode = 'idle'; stage.classList.remove('eng-stage-bad'); rebuild(); return; }
      } else {
        if (!S.shown && S.t > 2.4) { S.shown = true; celebrate(); say('성공! 기계가 제대로 움직여요.', 'good'); }
        if (panel.hidden && S.t > 4.8) explain();
      }
      S.raf = requestAnimationFrame(loop);
    }
    function celebrate() {
      var b = h('div', 'eng-cheer', stage); h('span', 'eng-cheer-text', b, '성공!');
      var col = ['#f2bd4e', '#e2604a', '#46ab9f', '#4a8fd0'];
      for (var i = 0; i < 22; i++) {
        var c = h('i', 'eng-confetti', b), a = i / 22 * TAU, d = 110 + (i * 37 % 90);
        c.style.background = col[i % 4]; c.style.setProperty('--dx', Math.cos(a) * d * 1.4 + 'px'); c.style.setProperty('--dy', Math.sin(a) * d * 0.8 + 'px');
      }
    }
    function explain() {
      bench.hidden = true; panel.hidden = false;
      h('h3', 'eng-panel-title', panel, '왜 움직였을까요?');
      h('p', 'eng-panel-text', panel, level.explain);
      model3d();
      var row = h('div', 'eng-panel-row', panel);
      h('span', 'eng-panel-ref', row, panel.querySelector('.eng-model') ? '' : level.movementRef);
      var nx = h('button', 'eng-btn eng-btn-run eng-next', row, '다음'); nx.type = 'button';
      on(nx, 'click', function () {
        if (S.sent) return; S.sent = true; nx.disabled = true;
        if (opts && opts.onResult) opts.onResult({ levelId: level.id, correct: true, attempts: S.attempts, hintsUsed: S.hints, timeSec: S.timeSec });
      });
      nx.focus({ preventScroll: true }); panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    // 실제 3D 모델(별도 뷰어)을 iframe 으로 보여 준다. 설명 패널이 열릴 때에만 만들고, unmount 때 함께 지워진다.
    function model3d() {
      var url = G507.config && G507.config.VIEWER_URL;
      if (!url || !level.movementNo) return;
      var name = level.movementRef || '507 기계 운동 #' + level.movementNo;
      var box = h('div', 'eng-model', panel);
      h('h4', 'eng-model-title', box, '실제 3D 모델로 보기 — ' + name);
      var frame = h('iframe', 'eng-model-frame', box);
      frame.title = name + ' 3D 모델';
      frame.setAttribute('loading', 'lazy');
      frame.src = url + '?n=' + level.movementNo;
      h('p', 'eng-model-caption', box, '드래그하면 돌려 볼 수 있어요');
    }
    on(bHint, 'click', function () { if (S.mode === 'success') return; stopFail(); S.hints = 1; say('힌트: ' + level.hint, 'hint'); });
    on(bReset, 'click', function () {
      if (S.mode === 'success') return;
      stopFail(); for (var k in S.slots) S.slots[k] = null; S.selected = null; say('부품을 골라 빈칸에 끼우세요.'); rebuild();
    });

    /* --- 좁은 화면에서는 그림 속 글자를 키운다 --- */
    var ro = null;
    function fit() { root.classList.toggle('eng-narrow', stage.clientWidth < 560); }
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(stage); } else on(window, 'resize', fit);
    fit();

    say('부품을 골라 빈칸에 끼우세요. 끌어다 놓아도 돼요.');
    rebuild();
    cur = { root: root, stop: function () { cancelAnimationFrame(S.raf); S.mode = 'dead'; if (ro) ro.disconnect(); offs.forEach(function (fn) { fn(); }); container.textContent = ''; } };
  }

  function unmount() { if (cur) { var c = cur; cur = null; c.stop(); } }

  G507.engine = { mount: mount, unmount: unmount, renderers: R };
})(window.G507);
