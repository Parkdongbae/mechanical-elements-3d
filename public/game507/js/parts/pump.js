/* 기계공방 507 — 펌프·물·공기 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'pump'; G.registerPart(d); }
  function f(v) { return v.toFixed(1); }
  function flowSig(s, traits, more) { var c = { kind: 'flow', axis: 'h', dir: 1, traits: traits || {} }; for (var k in more || {}) c[k] = more[k]; return sig(s, c); }
  var NOLINE = { stroke: 'none' };

  // 앞으로 간 만큼만 쌓는다(밸브가 되돌아오는 흐름을 막는다)
  function forward(mem, x) { if (mem.last === undefined) { mem.last = x; mem.sum = 0; } if (x > mem.last) mem.sum += x - mem.last; mem.last = x; return mem.sum; }
  // 그림용: 들어오는 값이 커지는 중(+1)인지 작아지는 중(-1)인지를 부드럽게 따라간다
  function trend() { var last = null, v = 0; return function (x, dt) { var d = last === null ? 0 : x - last; last = x; if (dt) v += ((Math.abs(d) < 0.02 ? 0 : d > 0 ? 1 : -1) - v) * Math.min(1, dt * 14); return v; }; }

  /* 체크 밸브로 들어간 흐름 신호를 기억한다. 피스톤 펌프가 '뒤에 밸브가 있는지' 를 알아야 그림이 맞다:
     밸브가 있으면 피스톤이 물러날 때 통의 물을 새로 빨아들이고, 없으면 밀어낸 물이 도로 돌아온다. 판정에는 쓰지 않는다. */
  var VALVED = typeof WeakSet === 'function' ? new WeakSet() : { add: function () {}, has: function () { return false; } };

  /* 위아래로 움직이는 막대(axis 'v')를 좌우 움직임으로 바꿔 주는 꺾인 지레. side 1: 올라가면 오른쪽, -1: 내려가면 오른쪽 */
  var EK = 0.65;
  function elbow(g, side) {
    var r = K.group(g), L = 34, S = L * EK;
    K.path(r, 'M-' + L + ' 0H0V' + (-side * S), 'none', { 'stroke-width': 13 }); K.path(r, 'M-' + L + ' 0H0V' + (-side * S), 'none', { stroke: C.redL, 'stroke-width': 8 });
    K.circle(r, 0, 0, 7, C.paper, { 'stroke-width': 2 }); K.circle(r, -L, 0, 5, C.paper, { 'stroke-width': 2 });
    return { y: 100 - side * S, at: function (x) { var a = Math.asin(K.clamp(x / L, -0.95, 0.95)); K.place(r, 60, 100, a); return 60 + side * S * Math.sin(a); } };
  }

  /* 세로축으로 들어온 회전을 가로축 바퀴(tx,ty)로 이어 주는 작은 베벨기어와 벨트. 가로축이면 벨트만. 모두 1:1 */
  var PORT_H = { x: 28, y: 36 }, PORT_V = { x: 28, y: 100 };
  function topDrive(g, vertical, tx, ty) {
    var low = null, a = { x: 28, y: 36, r: 11 }, b = { x: tx, y: ty, r: 11 }, hi, mv;
    if (vertical) { K.shaft(g, 28, 60, 28, 104, 10); low = K.bevelSide(g, { x: 28, y: 58, r: 22, h: 9, N: 16 }); hi = K.gear(g, { x: 28, y: 36, m: 2.5, N: 16, fill: C.redL, dark: C.red, hub: 7 }); }
    else { hi = K.pulley(g, { x: 28, y: 36, r: 14, fill: C.redL, dark: C.red }); }
    mv = K.belt(g, a, b, { w: 6 });
    return function (q) { hi.turn(q); if (low) low.turn(q); mv(q * 11); };
  }

  // 물통
  function tub(g, x, y, w, h) { K.rect(g, x, y, w, h, C.waterL, 3); K.rect(g, x + 1.5, y + 10, w - 3, h - 11, C.water, 2, NOLINE); var s = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 2.5 });
    return function (v) { var d = '', i, n = Math.max(1, Math.floor((w - 8) / 22)); for (i = 0; i < n; i++) d += 'M' + f(x + 4 + i * 22 + 3 * Math.sin(v / 20)) + ' ' + (y + 14) + 'q5 -4 10 0'; s.setAttribute('d', d); }; }

  /* ---------- 피스톤 펌프 ---------- */
  function pumpY(s) { return s && s.axis === 'v' ? 100 - 34 * EK : 100; }
  add({ id: 'piston_pump', name: '피스톤 펌프', accepts: ['recip'], movementNo: 450, desc: '피스톤이 왕복하며 물을 밀어내요. 밀 때는 물이 나가지만, 나가는 쪽에 밸브가 없으면 당길 때 물이 도로 돌아와요.',
    transform: function (s) { return flowSig(s); },
    motion: function (x, q) { return VALVED.has(q.out) ? forward(q.mem, x) * 1.5 : x * 1.5; },
    ports: function (s) { return { in: { x: s && s.axis === 'v' ? 26 : 22, y: 100 }, out: { x: 180, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', Y = pumpY(c.inSig), hasValve = !!c.outSig && VALVED.has(c.outSig), tr = trend(), suck = 0, last = null;
      K.path(g, 'M72 ' + (Y + 20) + 'V200M90 ' + (Y + 20) + 'V200', 'none', { 'stroke-width': 8 }); K.path(g, 'M72 ' + (Y + 20) + 'V200M90 ' + (Y + 20) + 'V200', 'none', { stroke: C.steelD, 'stroke-width': 4 });
      var wave = tub(g, 100, 160, 78, 39);
      var up = K.pipe(g, 'M134 188V' + (Y + 16), { w: 20 });
      var out = K.pipe(g, Y === 100 ? 'M148 100H180' : 'M148 ' + Y + 'H164V100H180', { w: 20 });
      K.rect(g, 64, Y - 22, 88, 44, C.steel, 4); K.rect(g, 69, Y - 17, 78, 34, C.water, 1, { 'stroke-width': 1.5 });
      K.rect(g, 125.5, Y + 15, 17, 8, C.water, 0, NOLINE); K.rect(g, 145, Y - 7.5, 9, 15, C.water, 0, NOLINE);
      // 빨아들이는 밸브: 열리면 위로 젖혀진다
      K.rect(g, 118, 137, 32, 22, C.steel, 4); K.rect(g, 124, 133, 20, 29, C.water, 0, NOLINE); K.path(g, 'M124 154H129M139 154H144', 'none', { 'stroke-width': 5 });
      var flap = K.group(g); K.path(flap, 'M0 0H17', 'none', { 'stroke-width': 7 }); K.path(flap, 'M0 0H17', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.circle(flap, 0, 0, 3, C.paper, { 'stroke-width': 1.5 });
      var rod = K.rod(g, { w: 12 }), cl = K.clip(g, 30, Y - 18, 117, 36), pl = K.group(cl); K.rect(pl, -36, -15.5, 36, 31, C.redL, 3); K.path(pl, 'M-9 -15V15M-16 -15V15', 'none', { 'stroke-width': 2 });
      K.rect(g, 58, Y - 25, 12, 50, C.brass, 3); // 물이 새지 않게 막는 패킹
      var el = v ? elbow(g, 1) : null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }), ar = K.group(g); K.arrow(ar, 0, 0, 20, 0, C.red);
      return { update: function (t, a, b, s) {
        var e = el ? el.at(s.in) : 22 + s.in, face = 103 + (el ? s.in * EK : s.in), k = tr(s.in, s.dt), run = s.mode === 'run';
        rod(e, Y, face - 30, Y); K.set(pin, { cx: f(e), cy: f(Y) }); K.place(pl, face, Y);
        if (last !== null && run && hasValve && s.in < last) suck += last - s.in; last = s.in;
        up(suck * 1.5); wave(suck); out(s.out); K.place(flap, 126, 152, hasValve && run ? -1.05 * Math.max(0, -k) : 0);
        ar.setAttribute('transform', 'translate(' + (k < 0 ? 176 : 154) + ' ' + (Y === 100 ? 74 : 54) + ') scale(' + (k < 0 ? -1 : 1) + ' 1)'); ar.setAttribute('opacity', run && !(hasValve && k < 0) ? f(Math.min(1, Math.abs(k))) : 0);
      } };
    } });

  /* ---------- 체크 밸브 ---------- */
  add({ id: 'check_valve', name: '체크 밸브', accepts: ['flow'], desc: '물이 앞으로 갈 때만 열리는 문이에요. 되돌아오려고 하면 물이 문을 밀어 닫아서 막아 줘요.',
    transform: function (s) { VALVED.add(s); return sig(s, { traits: { held: true } }); },
    motion: function (x, q) { return forward(q.mem, x); },
    ports: { in: { x: 20, y: 100 }, out: { x: 180, y: 100 } },
    draw: function (c) {
      var g = c.g, tr = trend(), o = 0, i;
      K.stand(g, 100, 136, 200, 26);
      var p1 = K.pipe(g, 'M20 100H64', { w: 28 }), p2 = K.pipe(g, 'M140 100H180', { w: 28 });
      K.path(g, 'M52 82C66 82 66 48 84 48H116C138 48 136 82 150 82V118C136 118 138 146 116 146H84C66 146 66 118 52 118Z', C.brass);
      K.path(g, 'M50 90C72 90 74 57 88 57H113C130 57 128 90 152 90V110C128 110 130 137 113 137H88C74 137 72 110 50 110Z', C.water, { 'stroke-width': 1.5 });
      // 밸브 자리(기울어진 벽, 가운데가 뚫려 있다)
      K.path(g, 'M90 57L87 78M82 117L79 137', 'none', { 'stroke-width': 9 }); K.path(g, 'M90 57L87 78M82 117L79 137', 'none', { stroke: C.steelD, 'stroke-width': 4.5 });
      var dots = []; for (i = 0; i < 6; i++) dots.push(K.circle(g, 0, 0, 3.4, '#fff', NOLINE));
      var flap = K.group(g); K.path(flap, 'M0 0L-8 56', 'none', { 'stroke-width': 12 }); K.path(flap, 'M0 0L-8 56', 'none', { stroke: C.red, 'stroke-width': 7 }); K.circle(flap, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.rect(g, 74, 38, 50, 12, C.brassD, 3); for (i = 0; i < 2; i++) K.circle(g, 83 + i * 32, 44, 2.5, C.ink);
      var bk = K.group(g); K.arrow(bk, 146, 166, 116, 166, C.water); K.path(bk, 'M100 156V176', 'none', { stroke: C.bad, 'stroke-width': 6 });
      return { update: function (t, a, b, s) {
        var k = tr(s.in, s.dt), run = s.mode === 'run', want = run ? K.clamp(k * 1.4, 0, 1) : 0; if (!run) o = 0; else o += (want - o) * Math.min(1, s.dt * 12);
        K.place(flap, 98, 66, -0.95 * o); p1(s.in); p2(s.out); bk.setAttribute('opacity', run ? f(1 - K.clamp(o * 2, 0, 1)) : 0);
        dots.forEach(function (n, j) { var u = K.mod(s.out + j * 15, 90) / 90, x = 56 + 90 * u, y = 100 + 22 * Math.sin(PI * u) * (j % 2 ? 1 : 0.35); K.set(n, { cx: f(x), cy: f(y), opacity: 0.9 }); });
      } };
    } });

  /* ---------- 아르키메데스 나사 ---------- */
  // 통 위쪽 끝 T, 45° 기울기. 안쪽 좌표: x = 축을 따라 위로, y = 아래쪽 벽 방향. 한 바퀴에 피치 P 만큼 물이 올라간다
  var SP = 34, SR = 19, SL = 136;
  add({ id: 'archimedes_screw', name: '아르키메데스 나사', accepts: ROT, axisAware: true, movementNo: 443, desc: '비스듬한 통 속의 나사를 돌리면 나사 칸에 담긴 물이 한 칸씩 위로 올라가요. 천천히 돌려도 물을 올릴 수 있어요.',
    transform: function (s) { return flowSig(s, { held: true }); },
    motion: function (x) { return Math.abs(x) * SP; },
    ports: function (s) { return { in: s && s.axis === 'v' ? PORT_V : PORT_H, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', h = (c.inSig || {}).dir < 0 ? -1 : 1, i, back = [], front = [], pk = [], N = 6; // h: 도는 방향에 맞는 나사 감김(물은 늘 위로)
      if (!v) K.stand(g, 28, 36, 200, 10);
      var wave = tub(g, 4, 146, 92, 53);
      K.stand(g, 160, 34, 200, 12);
      
      K.path(g, 'M132 84V112H176V84', C.steel); K.rect(g, 134.5, 92, 39, 17.5, C.water, 0, NOLINE); var p = K.pipe(g, 'M170 100H182', { w: 20 });
      var q = K.el('g', { transform: 'translate(132 62) rotate(-45)' }, g); // +x = 오른쪽 위
      K.shaft(q, -SL - 6, 0, 40, 0, 9);
      K.rect(q, -SL, -SR, SL, 2 * SR, '#eef6fa', 2);
      var cl = K.clip(q, -SL, -SR + 1, SL, 2 * SR - 2);
      for (i = 0; i < N; i++) back.push(K.path(cl, '', 'none', { stroke: C.brassD, 'stroke-width': 3.5, opacity: 0.55 }));
      for (i = 0; i < N; i++) pk.push(K.path(cl, '', C.water, { stroke: '#3f8fc4', 'stroke-width': 1.5 }));
      K.shaft(cl, -SL - 6, 0, 10, 0, 9);
      for (i = 0; i < N; i++) { front.push(K.path(cl, '', 'none', { 'stroke-width': 8 })); front.push(K.path(cl, '', 'none', { stroke: C.brass, 'stroke-width': 4.5 })); }
      K.path(q, 'M' + -SL + ' ' + -SR + 'H0M' + -SL + ' ' + SR + 'H0', 'none', { 'stroke-width': 3.5 });
      var bev = K.el('g', { transform: 'translate(17 0) rotate(90)' }, q), ring = K.bevelSide(bev, { x: 0, y: 0, r: 20, h: 8, N: 16 });
      K.path(g, 'M4 156L96 156L96 199H4Z', C.water, { stroke: 'none', opacity: 0.45 });
      var drive = topDrive(g, v, 160, 34), pin = K.gear(g, { x: 160, y: 34, m: 2.5, N: 16, fill: C.redL, dark: C.red, hub: 6 });
      var fall = []; for (i = 0; i < 5; i++) fall.push(K.circle(g, 0, 0, 4, C.water, { 'stroke-width': 1 }));
      function curve(z, from) { var d = '', j, a; for (j = 0; j <= 8; j++) { a = from + PI * j / 8; d += (j ? 'L' : 'M') + f(z + a / TAU * SP) + ' ' + f(-SR * Math.sin(a) * h); } return d; }
      return { update: function (t, a, b, s) {
        var go = Math.abs(s.in) / TAU, ph = K.mod(go, 1) * SP, run = s.mode === 'run'; drive(s.in); pin.turn(s.in); ring.turn(s.in); p(s.out); wave(s.out);
        for (i = 0; i < N; i++) {
          var z = -SL - SP * 0.9 + i * SP + ph, z0 = z - h * SP / 4, d = curve(z, -PI / 2);
          front[2 * i].setAttribute('d', d); front[2 * i + 1].setAttribute('d', d); back[i].setAttribute('d', curve(z, PI / 2));
          var H = 27, x0 = z0 + 3; pk[i].setAttribute('d', 'M' + f(x0) + ' ' + SR + 'H' + f(x0 + H) + 'L' + f(x0) + ' ' + (SR - H) + 'Z');
          
        }
        fall.forEach(function (n, j) { var u = K.mod(s.out / 46 + j / 5, 1); K.set(n, { cx: f(146 + 6 * u), cy: f(74 + 24 * u), opacity: run ? 1 : 0 }); });
      } };
    } });

  /* ---------- 체인 펌프 ---------- */
  var CR = 28, CT = 52, CB = 164; // 위아래 사슬바퀴의 반지름과 높이
  add({ id: 'chain_pump', name: '체인 펌프', accepts: ROT, axisAware: true, movementNo: 462, desc: '둥근 판을 매단 사슬이 관 속을 지나며 판 사이에 갇힌 물을 끌어 올려요. 바퀴를 천천히 계속 돌리면 물이 계속 올라와요.',
    transform: function (s) { return flowSig(s, { held: true }); },
    motion: function (x) { return Math.abs(x) * CR; },
    ports: function (s) { var v = s && s.axis === 'v'; return { in: v ? PORT_V : { x: 110, y: CT }, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', d = (c.inSig || {}).dir < 0 ? -1 : 1, X = 110, H = CB - CT, L = 2 * H + TAU * CR, n = 10, gap = L / n, i, tx = X - d * CR, discs = [], slugs = [];
      var wave = tub(g, 62, 158, 100, 41);
      K.stand(g, X, CT, 160, 10);
      K.path(g, 'M' + (X + d * CR) + ' ' + CT + 'V' + CB, 'none', { stroke: C.belt, 'stroke-width': 4 });
      // 관(물이 올라가는 쪽)
      K.rect(g, tx - 14, 88, 28, 92, C.steel, 2); K.rect(g, tx - 10.5, 88, 21, 92, '#eef6fa', 0, NOLINE);
      var cl = K.clip(g, tx - 10.5, 84, 21, 98); for (i = 0; i < n; i++) slugs.push(K.rect(cl, tx - 10.5, 0, 21, gap - 8, C.water, 0, NOLINE));
      K.path(g, 'M' + tx + ' ' + CB + 'V' + CT, 'none', { stroke: C.belt, 'stroke-width': 4 });
      var loop = K.path(g, 'M' + (X - CR) + ' ' + CT + 'A' + CR + ' ' + CR + ' 0 0 1 ' + (X + CR) + ' ' + CT + 'M' + (X - CR) + ' ' + CB + 'A' + CR + ' ' + CR + ' 0 0 0 ' + (X + CR) + ' ' + CB, 'none', { stroke: C.belt, 'stroke-width': 4 });
      for (i = 0; i < n; i++) { var q = K.group(g); K.rect(q, -10, -4, 20, 8, C.brass, 2, { 'stroke-width': 2 }); discs.push(q); }
      var bot = K.pulley(g, { x: X, y: CB, r: CR - 9, fill: C.steel, dark: C.steelD });
      K.rect(g, 62, 159.5, 100, 39, C.water, 2, { stroke: 'none', opacity: 0.45 });
      // 위로 넘친 물을 받는 물받이
      var x0 = tx - 18; K.path(g, 'M' + x0 + ' 82V112H172V82', C.steel); K.rect(g, x0 + 3, 91, 166 - x0, 18, C.water, 0, NOLINE);
      var mk = K.path(g, 'M' + (x0 + 6) + ' 100H172', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '10 16', opacity: 0.9 }), p = K.pipe(g, 'M166 100H182', { w: 20 });
      var top = K.pulley(g, { x: X, y: CT, r: CR - 5 }), drive = v ? topDrive(g, true, X, CT) : null;
      if (!v) { var hb = K.group(g); K.hub(hb, 7); }
      function at(s) { s = K.mod(s, L); var a; // 왼쪽 아래에서 출발해 시계 방향으로 한 바퀴
        if (s < H) return [X - CR, CB - s, 0]; s -= H; if (s < PI * CR) { a = s / CR; return [X - CR * Math.cos(a), CT - CR * Math.sin(a), a]; } s -= PI * CR;
        if (s < H) return [X + CR, CT + s, PI]; s -= H; a = s / CR; return [X + CR * Math.cos(a), CB + CR * Math.sin(a), PI + a]; }
      return { update: function (t, a, b, s) {
        top.turn(s.in); bot.turn(s.in); if (drive) drive(s.in); else K.place(hb, X, CT, s.in); p(s.out); wave(s.out); mk.setAttribute('stroke-dashoffset', f(-s.out));
        for (i = 0; i < n; i++) { var u = at(s.in * CR + i * gap); K.place(discs[i], u[0], u[1], u[2]); var on = Math.abs(u[0] - tx) < 0.5 && u[1] > 60; K.set(slugs[i], { y: f(u[1] - gap + 4), opacity: on || (Math.abs(u[0] - X) < CR - 0.5 && u[1] > CB) || (on && u[1] < 92) ? 1 : 0 }); }
      } };
    } });

  /* ---------- 원심 펌프 ---------- */
  add({ id: 'centrifugal_pump', name: '원심 펌프', accepts: ROT, movementNo: 497, desc: '날개바퀴가 빠르게 돌면 물(공기)이 바깥으로 밀려나 관으로 뿜어져요. 빠르기가 8 이상이어야 힘차게 나와요.',
    transform: function (s) { return s.speed < 7.999 ? { fail: '날개바퀴가 너무 느리게 돌아 물을 바깥으로 밀어내지 못해요. 원심 펌프는 빠르기가 8 이상이어야 해요.', show: 'idle' } : flowSig(s); },
    motion: function (x) { return Math.abs(x) * 12; },
    ports: function (s) { return { in: { x: 88, y: 102 }, out: { x: 182, y: s && s.dir < 0 ? 159 : 45 } }; },
    draw: function (c) {
      var g = c.g, neg = (c.inSig || {}).dir < 0, i, dots = [], X = 88, Y = 102;
      K.path(g, 'M50 160L36 200H140L126 160Z', C.steelD);
      var m = neg ? K.el('g', { transform: 'matrix(1 0 0 -1 0 ' + 2 * Y + ')' }, g) : K.group(g); // 시계 반대로 돌면 출구가 아래쪽
      // 달팽이 모양 통: 출구로 갈수록 넓어진다
      function snail(k) { var pts = [], j, a, r; for (j = 0; j <= 48; j++) { a = -PI / 2 + TAU * j / 48; r = 50 + 20 * j / 48 - k; pts.push(f(X + r * Math.cos(a)) + ' ' + f(Y + r * Math.sin(a))); } return pts; }
      K.path(m, 'M' + snail(0).join('L') + 'H182V58H' + (X + 20) + 'Z', C.steel); K.path(m, 'M' + snail(6).join('L') + 'H182V53H' + (X + 16) + 'Z', C.waterL, { 'stroke-width': 1.5 });
      var full = K.path(m, 'M' + snail(6).join('L') + 'H182V53H' + (X + 16) + 'Z', C.water, NOLINE);
      var imp = K.group(m, X, Y); K.circle(imp, 0, 0, 40, C.brass, { 'stroke-width': 2, opacity: 0.55 });
      for (i = 0; i < 6; i++) K.path(imp, 'M12 0C24 -2 34 -10 37 -22', 'none', { stroke: C.brassD, 'stroke-width': 7, transform: 'rotate(' + i * 60 + ')' });
      for (i = 0; i < 6; i++) K.path(imp, 'M12 0C24 -2 34 -10 37 -22', 'none', { 'stroke-width': 2.5, transform: 'rotate(' + i * 60 + ')' });
      K.circle(imp, 0, 0, 14, C.redL); K.circle(imp, 0, -31, 3, C.red, { 'stroke-width': 1 });
      for (i = 0; i < 18; i++) dots.push(K.circle(m, 0, 0, 3.2, '#fff', { stroke: '#3f8fc4', 'stroke-width': 1 }));
      return { update: function (t, a, b, s) {
        var q = neg ? -s.in : s.in, run = s.mode === 'run', on = run && !s.show; K.place(imp, X, Y, q); full.setAttribute('opacity', s.show ? 0.25 : 1);
        dots.forEach(function (n, j) { // 가운데에서 바깥으로 감겨 나가 출구로
          var u = K.mod(Math.abs(s.in) / 11 + j / 18, 1), r, w, x, y;
          if (u < 0.72) { var k = u / 0.72; r = 15 + 42 * Math.sqrt(k); w = -PI / 2 - 2.0 * TAU * 0.62 * (1 - k) + (j % 3) * 0.02; x = X + r * Math.cos(w); y = Y + r * Math.sin(w); } else { x = X + (u - 0.72) / 0.28 * 92; y = Y - 57 + (j % 3 - 1) * 3; }
          K.set(n, { cx: f(x), cy: f(y), opacity: on || !run ? (run ? 1 : 0.5) : 0 });
        });
      } };
    } });

  /* ---------- 물레방아(위에서 물을 받는 방식) ---------- */
  add({ id: 'water_wheel', name: '물레방아', accepts: ['flow'], movementNo: 430, desc: '물이 바퀴 칸에 담기면 물의 무게로 바퀴가 돌아요. 흐르는 물을 느리지만 힘센 회전(빠르기 1, 힘 6)으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'rot', axis: 'h', dir: 1, speed: 1, force: 6 }); },
    ports: { in: { x: 20, y: 104 }, out: { x: 100, y: 158, behind: true } },
    draw: function (c) {
      var g = c.g, X = 100, Y = 158, R = 41, N = 10, i, fills = [], drops = [];
      K.path(g, 'M34 200V62L100 22L166 62V200Z', '#f0dcb8', { 'stroke-width': 2 }); K.path(g, 'M22 70L100 20L178 70', 'none', { 'stroke-width': 11 }); K.path(g, 'M22 70L100 20L178 70', 'none', { stroke: C.red, 'stroke-width': 6 }); // 방앗간
      K.rect(g, 84, 50, 32, 28, '#9fd2ee', 2, { 'stroke-width': 2 }); K.path(g, 'M100 50V78M84 64H116', 'none', { 'stroke-width': 2 });
      K.path(g, 'M6 192H194V200H6Z', C.water, { 'stroke-width': 2 });
      var w = K.group(g); K.circle(w, 0, 0, R - 3, C.woodD, { 'stroke-width': 2 }); K.circle(w, 0, 0, R - 15, C.wood, { 'stroke-width': 2 }); K.circle(w, 0, 0, R - 19, '#f0dcb8', { 'stroke-width': 2 });
      for (i = 0; i < 5; i++) K.path(w, 'M0 -8V-24', 'none', { stroke: C.woodD, 'stroke-width': 5, transform: 'rotate(' + i * 72 + ')' });
      var wat = K.group(g), ves = K.group(g);
      for (i = 0; i < N; i++) { fills.push(K.path(wat, '', C.water, NOLINE)); }
      for (i = 0; i < N; i++) K.path(ves, 'M25 0L36 -3L42 -13', 'none', { 'stroke-width': 3.5, transform: 'rotate(' + i * 360 / N + ')' });
      K.hub(w, 8);
      // 물길(바퀴 꼭대기 바로 앞까지)
      K.path(g, 'M44 112V200', 'none', { 'stroke-width': 8 }); K.path(g, 'M44 112V200', 'none', { stroke: C.woodD, 'stroke-width': 4 });
      K.path(g, 'M20 92H100V97H104V112H20Z', C.wood, { 'stroke-width': 2 }); var fl = K.pipe(g, 'M18 104H40', { w: 20 }); K.rect(g, 38, 96, 64, 11, C.water, 0, NOLINE);
      var mk = K.path(g, 'M40 102H100', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '10 16', opacity: 0.9 }), jet = K.path(g, 'M102 101Q112 102 113 120', 'none', { stroke: C.water, 'stroke-width': 8, 'stroke-linecap': 'butt' });
      for (i = 0; i < 6; i++) drops.push(K.circle(g, 0, 0, 3, C.water, { 'stroke-width': 1 }));
      return { update: function (t, a, b, s) {
        K.place(w, X, Y, s.out); K.place(ves, X, Y, s.out); fl(s.in); mk.setAttribute('stroke-dashoffset', f(-s.in));
        for (i = 0; i < N; i++) { // 꼭대기를 지난 칸부터 물이 담기고 아래로 가면서 쏟아진다
          var q = K.mod(s.out + i * TAU / N + PI / 2, TAU), amt = q < 0.2 || q > 2.7 ? 0 : q < 0.55 ? (q - 0.2) / 0.35 : q < 1.7 ? 1 : 1 - (q - 1.7), r0 = 26, r1 = 26 + 13 * K.clamp(amt, 0, 1), a0 = q - PI / 2 - 0.5, a1 = q - PI / 2 - 0.04;
          fills[i].setAttribute('d', amt > 0.03 ? 'M' + [[r0, a0], [r1, a0], [r1 + 1, (a0 + a1) / 2], [r1, a1], [r0, a1]].map(function (v) { return f(X + v[0] * Math.cos(v[1])) + ' ' + f(Y + v[0] * Math.sin(v[1])); }).join('L') + 'Z' : '');
        }
        drops.forEach(function (n, j) { var u = K.mod(s.in / 60 + j / 6, 1); K.set(n, { cx: f(X + 34 + (j % 3) * 5), cy: f(174 + 20 * u), opacity: s.mode === 'run' ? 1 : 0 }); });
      } };
    } });

  /* ---------- 수압 프레스 ---------- */
  // 작은 피스톤 지름 22, 큰 피스톤 지름 98.4 → 넓이 20배 → 힘 20배, 움직이는 거리 1/20
  function pull(s, ropeIn) { return ropeIn || !!(s && s.kind === 'lin' && s.dir < 0); }
  add({ id: 'hydraulic_press', name: '수압 프레스', accepts: ['lin', 'recip'], movementNo: 466, desc: '작은 피스톤을 누르면 물의 압력이 20배 넓은 큰 피스톤을 밀어요. 20배 세지는 대신 움직이는 거리는 1/20이 돼요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h', dir: 1, speed: s.speed / 20, force: s.force * 20, traits: { held: true } }); },
    motion: function (x, q) { return (q.in.kind === 'recip' ? forward(q.mem, x) : Math.abs(x)) / 20; },
    maxIn: function (s) { return s.kind === 'recip' ? Infinity : s.axis === 'v' ? 30 : 42; },
    ports: function (s, need, ropeIn) { var v = s && s.axis === 'v'; return { in: v ? { x: 26, y: 100 } : pull(s, ropeIn) ? { x: ropeIn ? 14 : 66, y: 84, link: ropeIn ? 'rope' : undefined } : { x: 20, y: 100 }, out: { x: 184, y: 100 } }; },
    draw: function (c) {
      var g = c.g, s0 = c.inSig || {}, v = s0.axis === 'v', rec = s0.kind === 'recip', pl = pull(s0, c.ropeIn), side = pl ? -1 : 1, Y = v ? 100 - side * 34 * EK : pl ? 136 : 100, tr = trend(), i, last = null, suck = 0;
      K.path(g, 'M132 148L124 200H182L174 148Z', C.steelD, { 'stroke-width': 2 }); K.path(g, 'M84 ' + (Y + 12) + 'V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M84 ' + (Y + 12) + 'V200', 'none', { stroke: C.steelD, 'stroke-width': 5 });
      var up = null, wave = null, f1 = null, f2;
      if (rec) { wave = tub(g, 94, 164, 30, 35); up = K.pipe(g, 'M114 190V' + (Y + 10), { w: 15 }); }
      // 큰 통과 작은 통이 물로 이어져 있다
      K.rect(g, 134, 45, 42, 110, C.steel, 4); K.rect(g, 70, Y - 16, 68, 32, C.steel, 3);
      K.rect(g, 139, 50.8, 32, 98.4, C.water, 0, { 'stroke-width': 1.5 }); K.rect(g, 74, Y - 11, 66, 22, C.water, 0, { 'stroke-width': 1.5 }); K.rect(g, 130, Y - 10, 14, 20, C.water, 0, NOLINE);
      if (rec) K.rect(g, 110, Y + 8, 8, 9, C.water, 0, NOLINE);
      function flap(x, y, r) { var q = K.group(g); K.path(q, 'M0 0V' + r, 'none', { 'stroke-width': 6 }); K.path(q, 'M0 0V' + r, 'none', { stroke: C.red, 'stroke-width': 3 }); return function (a) { K.place(q, x, y, a); }; }
      f2 = flap(135, Y - 9, 18); if (rec) f1 = flap(109, Y + 13, 10);
      var big = K.group(g); K.rect(big, 0, -49.2, 12, 98.4, C.brass, 0); K.rect(big, 12, -17, 26, 34, C.brass, 2);
      var arrows = []; [-32, 32].forEach(function (y) { arrows.push(K.path(g, 'M141.5 ' + (93 + y) + 'L149.5 ' + (100 + y) + 'L141.5 ' + (107 + y) + 'Z', '#fff', { 'stroke-width': 1.5 })); });
      var rod = K.rod(g, { w: 11 }), small = K.group(g); K.rect(small, -10, -11, 10, 22, C.redL, 0);
      var el = v ? elbow(g, side) : null, lev = null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      var line = c.ropeIn && !v ? K.rope(g) : null;
      if (pl && !v) { K.path(g, 'M44 110L34 200H54Z', C.steelD, { 'stroke-width': 2 }); lev = K.group(g); K.path(lev, 'M0 -27V27', 'none', { 'stroke-width': 13 }); K.path(lev, 'M0 -27V27', 'none', { stroke: C.redL, 'stroke-width': 8 }); K.circle(lev, 0, 0, 6, C.paper, { 'stroke-width': 2 }); [-26, 26].forEach(function (y) { K.circle(lev, 0, y, 4.5, C.paper, { 'stroke-width': 2 }); }); }
      var n1 = K.label(g, 104, Y - 24, '×1', { 'font-size': 17, fill: C.red }), n2 = K.label(g, 155, 38, '×20', { 'font-size': 19, fill: C.brassD });
      return { update: function (t, a, b, s) {
        var x = pl ? -Math.abs(s.in) : s.in, e, face, k = tr(pl ? -x : x, s.dt), run = s.mode === 'run'; if (pl && rec) x = s.in;
        if (v) { e = el.at(x); face = (rec ? 105 : 84) + (e - 60); }
        else if (pl) { var q = Math.asin(K.clamp((16 + x) / 26, -0.99, 1)); K.place(lev, 50, 110, q); e = 50 - 26 * Math.sin(q); face = 87 + Math.abs(x); K.set(pin, { opacity: 0 }); if (line) line('M14 84H' + f(50 + 26 * Math.sin(q))); }
        else { e = 20 + x; face = (rec ? 102 : 86) + x; }
        rod(e, pl && !v ? 110 + 26 * Math.cos(Math.asin((e - 50) / 26)) : Y, face - 6, Y); K.set(pin, { cx: f(e), cy: f(Y) }); K.place(small, face, Y); K.place(big, 151 + s.out, 100);
        if (last !== null && run && s.in < last) suck += last - s.in; last = s.in;
        f2(run && k > 0 ? -0.9 * k : 0); if (rec) { f1(-PI / 2 - (run && k < 0 ? 0.9 * -k : 0)); up(suck); wave(suck); }
        arrows.forEach(function (n) { n.setAttribute('opacity', run && k > 0.2 ? 1 : 0); });
      } };
    } });

  /* ---------- 풀무 ---------- */
  add({ id: 'bellows', name: '풀무', accepts: ['recip'], movementNo: 453, desc: '주름진 주머니를 벌리면 공기가 들어오고, 누르면 좁은 주둥이로 바람이 세게 나가요.',
    transform: function (s) { return flowSig(s, { air: true }); },
    motion: function (x, q) { return forward(q.mem, x) * 2; },
    ports: function (s) { return { in: { x: s && s.axis === 'v' ? 26 : 20, y: 100 }, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', Y = pumpY(c.inSig), R = 132, h = 50, n = 5, tr = trend(), inn = [], out = [], i, take = 0, last = null;
      K.path(g, 'M50 166H150V176H50ZM62 176V200M138 176V200', C.woodD); K.path(g, 'M62 176V200M138 176V200', 'none', { 'stroke-width': 9 });
      K.rect(g, 118, 146 - (100 - Y), 12, 26 + (100 - Y), C.woodD, 0, { 'stroke-width': 2 });
      var bag = K.path(g, '', '#b5683f'), air = K.path(g, '', C.waterL, { 'stroke-width': 1.5 }), folds = K.path(g, '', 'none', { 'stroke-width': 2 });
      for (i = 0; i < 6; i++) inn.push(K.circle(g, 0, 0, 3.6, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      K.path(g, 'M' + R + ' ' + (Y - h - 6) + 'H' + (R + 11) + 'V' + (Y + h + 6) + 'H' + R + 'Z', C.wood);
      K.path(g, 'M' + (R + 11) + ' ' + (Y - 22) + 'L172 90V110L' + (R + 11) + ' ' + (Y + 22) + 'Z', C.brass); var p = K.pipe(g, 'M164 100H182', { w: 20, fluid: C.waterL }); K.path(g, 'M172 86V114', 'none', { 'stroke-width': 5 });
      for (i = 0; i < 4; i++) out.push(K.circle(g, 0, 0, 3, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      var board = K.group(g); K.rect(board, -11, -h - 6, 11, 2 * h + 12, C.wood, 2); K.rect(board, -11, 18, 11, 22, C.hole, 0, { 'stroke-width': 2 });
      var flap = K.group(board, 2, 17); K.path(flap, 'M0 0V23', 'none', { 'stroke-width': 7 }); K.path(flap, 'M0 0V23', 'none', { stroke: C.red, 'stroke-width': 3.5 });
      var rod = K.rod(g, { w: 12, color: C.redL }), el = v ? elbow(g, 1) : null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var e = el ? el.at(s.in) : 20 + s.in, x = (el ? 96 : 74) + (el ? s.in * EK : s.in), w = (R - x) / n, k = tr(s.in, s.dt), run = s.mode === 'run', up = '', dn = '', fo = '', j;
        for (j = 0; j < n; j++) { var x1 = x + j * w; up += 'L' + f(x1 + w / 2) + ' ' + (Y - h) + 'L' + f(x1 + w) + ' ' + (Y - h + 13); dn = 'L' + f(x1 + w / 2) + ' ' + (Y + h) + 'L' + f(x1) + ' ' + (Y + h - 13) + dn; fo += 'M' + f(x1 + w / 2) + ' ' + (Y - h) + 'V' + (Y - h + 20) + 'M' + f(x1 + w / 2) + ' ' + (Y + h) + 'V' + (Y + h - 20); }
        bag.setAttribute('d', 'M' + f(x) + ' ' + (Y - h + 13) + up + 'V' + (Y + h - 13) + dn + 'Z'); folds.setAttribute('d', fo);
        air.setAttribute('d', 'M' + f(x) + ' ' + (Y - h + 21) + 'H' + R + 'V' + (Y + h - 21) + 'H' + f(x) + 'Z');
        K.place(board, x, Y); rod(e, Y, x - 11, Y); K.set(pin, { cx: f(e), cy: f(Y) }); flap.setAttribute('transform', 'translate(2 17) rotate(' + (run ? f(-55 * Math.max(0, -k)) : 0) + ')'); p(s.out);
        if (last !== null && s.in < last) take += last - s.in; last = s.in;
        inn.forEach(function (q, j) { var u = K.mod(take / 60 + j / 6, 1); K.set(q, { cx: f(x - 22 + 50 * u), cy: f(Y + 30 - 14 * u * u + (j % 3 - 1) * 5), opacity: run && k < -0.2 ? f(1 - u * 0.5) : 0 }); });
        out.forEach(function (q, j) { var u = K.mod(s.out / 70 + j / 4, 1); K.set(q, { cx: f(R + 10 + 36 * u), cy: f(Y + (100 - Y) * u + (j % 2 ? 1 : -1) * 9 * (1 - u)), opacity: run && k > 0.2 ? 1 : 0 }); });
      } };
    } });
})(window.G507);
