/* 기계공방 507 — 기어 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'gear'; d.accepts = d.accepts || ROT; G.registerPart(d); }
  // 속도비 k(출력/입력)와 방향 dir 만 바꾸는 부품
  function ratio(k, dir, more) { return function (s) { return sig(s, merge({ speed: s.speed * k, force: s.force / k, dir: s.dir * dir }, more)); }; }
  function merge(a, b) { for (var q in b || {}) a[q] = b[q]; return a; }

  /* 정면 기어 여러 개가 한 줄로 맞물린 기어열. list: [{x, m, N, fill, dark}] */
  function train(cell, list) {
    list.forEach(function (o) { K.stand(cell.g, o.x, 100, 200); });
    var gs = list.map(function (o, i) { return K.gear(cell.g, { x: o.x, y: 100, m: o.m, N: o.N, fill: o.fill || (i === 0 ? C.redL : C.brass), dark: o.dark || (i === 0 ? C.red : C.brassD) }); });
    return { update: function (t, a, b, s) {
      var ang = s.in; gs[0].turn(ang);
      for (var i = 1; i < gs.length; i++) { ang = K.mesh(gs[i - 1], ang, gs[i]); gs[i].turn(ang); }
    } };
  }

  add({ id: 'spur_pair', name: '평기어 2개', movementNo: 24, desc: '똑같은 기어 두 개가 맞물려 돌아요. 빠르기는 그대로이고 방향은 반대가 돼요.',
    transform: ratio(1, -1), ports: { in: { x: 60, y: 100 }, out: { x: 140, y: 100 } },
    draw: function (c) { return train(c, [{ x: 60, m: 5, N: 16 }, { x: 140, m: 5, N: 16 }]); } });

  add({ id: 'idler_train', name: '중간 기어', movementNo: 24, desc: '기어 세 개가 나란히 맞물려요. 방향이 두 번 바뀌어 처음과 같은 방향으로 돌아요.',
    transform: ratio(1, 1), ports: { in: { x: 46, y: 100 }, out: { x: 154, y: 100 } },
    draw: function (c) { return train(c, [{ x: 46, m: 4.5, N: 12 }, { x: 100, m: 4.5, N: 12, fill: C.tealL, dark: C.teal }, { x: 154, m: 4.5, N: 12 }]); } });

  add({ id: 'gear_reduce', name: '감속 기어', movementNo: 24, desc: '작은 기어가 큰 기어를 돌려요. 4배 느려지는 대신 힘은 4배 세지고, 방향은 반대가 돼요.',
    transform: ratio(1 / 4, -1), ports: { in: { x: 30, y: 100 }, out: { x: 118, y: 100 } },
    draw: function (c) { return train(c, [{ x: 30, m: 3.52, N: 10 }, { x: 118, m: 3.52, N: 40 }]); } });

  add({ id: 'gear_increase', name: '증속 기어', movementNo: 24, desc: '큰 기어가 작은 기어를 돌려요. 4배 빨라지는 대신 힘은 4배 약해지고, 방향은 반대가 돼요.',
    transform: ratio(4, -1), ports: { in: { x: 82, y: 100 }, out: { x: 170, y: 100 } },
    draw: function (c) { return train(c, [{ x: 82, m: 3.52, N: 40 }, { x: 170, m: 3.52, N: 10 }]); } });

  add({ id: 'internal_gear', name: '내접 기어', movementNo: 34, desc: '큰 고리 안쪽의 이에 작은 기어가 맞물려요. 같은 방향으로 돌면서 2배 느리고 2배 세져요.',
    transform: ratio(1 / 2, 1), ports: { in: { x: 66, y: 100 }, out: { x: 102, y: 100, behind: true } },
    draw: function (c) {
      var g = c.g; K.stand(g, 102, 100, 200, 20);
      K.circle(g, 102, 100, 70, '#e9dfc4', { 'stroke-width': 2 });
      var ring = K.ringGear(g, { x: 102, y: 100, m: 4.5, N: 32, rim: 7 }), pin = K.gear(g, { x: 66, y: 100, m: 4.5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { pin.turn(s.in); ring.turn(K.innerMesh(pin, s.in, ring)); } };
    } });

  add({ id: 'planetary', name: '유성 기어', movementNo: 505, desc: '가운데 태양 기어를 돌리면 유성 기어 세 개가 둘레를 돌며 팔을 끌고 가요. 4배 느리고 4배 세져요. 팔의 회전은 청록색 바퀴로 나와요.',
    transform: ratio(1 / 4, 1), ports: { in: { x: 100, y: 100 }, out: { x: 178, y: 176 } },
    draw: function (c) {
      var g = c.g, m = 4.2, d = m * 12, i, carrier, sun, pl = [], hubP, outP, outMv;
      K.path(g, 'M50 160L36 200H164L150 160Z', C.steelD);
      K.circle(g, 100, 100, 76, '#dfe8ee', { 'stroke-width': 2 });
      var ring = K.ringGear(g, { x: 100, y: 100, m: m, N: 36, rim: 8, fill: C.steel });
      // 출력: 청록색 팔(캐리어)의 축에서 같은 색 벨트로 오른쪽 아래 출력 바퀴까지 1:1 로 꺼낸다 — 다음 부품은 이 바퀴에 이어진다
      K.stand(g, 178, 176, 200);
      hubP = K.pulley(g, { x: 100, y: 100, r: 15, fill: C.tealL, dark: C.teal }); outP = K.pulley(g, { x: 178, y: 176, r: 15, fill: C.tealL, dark: C.teal });
      outMv = K.belt(g, hubP, outP, {});
      carrier = K.group(g);
      for (i = 0; i < 3; i++) K.path(carrier, 'M0 0L' + d * Math.cos(i * TAU / 3) + ' ' + d * Math.sin(i * TAU / 3), 'none', { 'stroke-width': 21 });
      for (i = 0; i < 3; i++) K.path(carrier, 'M0 0L' + d * Math.cos(i * TAU / 3) + ' ' + d * Math.sin(i * TAU / 3), 'none', { stroke: C.teal, 'stroke-width': 16 });
      for (i = 0; i < 3; i++) pl.push(K.gear(g, { x: 0, y: 0, m: m, N: 12, hub: 7 }));
      sun = K.gear(g, { x: 100, y: 100, m: m, N: 12, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) {
        var ca = s.in / 4; sun.turn(s.in); K.place(carrier, 100, 100, ca); hubP.turn(ca); outP.turn(ca); outMv(ca * 15);
        pl.forEach(function (p, i) {
          var q = ca + i * TAU / 3, me = { x: 100 + d * Math.cos(q), y: 100 + d * Math.sin(q), N: 12 }, pa = q + PI - PI / 12 + (q - s.in);
          K.place(p.g, me.x, me.y, pa);
          if (i === 0) { var step = TAU / 36, ra = q - (q - pa) * 12 / 36; ring.turn(ra - Math.round(ra / step) * step); } // 고리는 고정: 이의 위상만 맞춘다
        });
      } };
    } });

  add({ id: 'bevel', name: '베벨기어', axisAware: true, movementNo: 25, desc: '원뿔 모양 기어 두 개가 직각으로 맞물려, 도는 축을 90° 꺾어 줘요. 빠르기는 그대로예요.',
    transform: function (s) { return sig(s, { axis: s.axis === 'h' ? 'v' : 'h' }); },
    ports: function (s) { var h = { x: 100, y: 64 }, v = { x: 100, y: 168 }; return s && s.axis === 'v' ? { in: v, out: h } : { in: h, out: v }; },
    draw: function (c) {
      var g = c.g;
      K.path(g, 'M30 198V40H170V198H152V58H48V198Z', C.steel, { 'stroke-width': 2 }); K.rect(g, 48, 176, 104, 12, C.steel, 0, { 'stroke-width': 2 });
      K.shaft(g, 100, 110, 100, 190, 14);
      var low = K.bevelSide(g, { x: 100, y: 108, r: 44, h: 17, N: 16 }); K.rect(g, 82, 140, 36, 14, C.steelD, 3);
      var hi = K.gear(g, { x: 100, y: 64, m: 5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { hi.turn(s.in); low.turn(s.in); } };
    } });

  add({ id: 'worm', name: '웜과 웜기어', axisAware: true, movementNo: 31, desc: '나사 모양 웜이 한 바퀴 돌면 웜기어는 이 하나만큼만 돌아요. 16배 느리고 16배 세지며 축이 90° 바뀌고, 거꾸로는 돌지 않아요.',
    transform: function (s) { return sig(s, { speed: s.speed / 16, force: s.force * 16, axis: s.axis === 'h' ? 'v' : 'h', traits: { selfLock: true } }); },
    ports: function (s) { return s && s.axis === 'v' ? { in: { x: 46, y: 176 }, out: { x: 116, y: 100 } } : { in: { x: 26, y: 134 }, out: { x: 118, y: 166 } }; },
    draw: function (c) {
      var g = c.g, i, N = 16;
      if (c.inSig && c.inSig.axis === 'v') { // 세로로 선 웜 + 정면 웜기어
        var m = 6.6, p = PI * m, r = m * N / 2, X = 46, R = 17, cy = 100;
        K.stand(g, 116, 100, 200); var wheel = K.gear(g, { x: X + R + r, y: cy, m: m, N: N });
        K.shaft(g, X, 14, X, 192, 12); K.rect(g, X - R + 4, 40, 2 * R - 8, 120, C.redL, 3);
        var cl = K.clip(g, X - R - 6, 40, 2 * R + 12, 120), th = [];
        for (i = 0; i < 10; i++) { th.push(K.path(cl, '', 'none', { 'stroke-width': 10 })); th.push(K.path(cl, '', 'none', { stroke: C.red, 'stroke-width': 5.5 })); }
        K.rect(g, X - 15, 30, 30, 10, C.steelD, 2); K.rect(g, X - 15, 160, 30, 10, C.steelD, 2);
        return { update: function (t, a, b, s) {
          wheel.turn(PI - PI / N + s.in / N);
          var o = -p * K.mod(s.in / TAU, 1);
          th.forEach(function (n, j) { var y = cy + o + (Math.floor(j / 2) - 4) * p; n.setAttribute('d', 'M' + (X - R) + ' ' + (y + p / 2).toFixed(1) + 'L' + (X + R) + ' ' + y.toFixed(1)); });
        } };
      }
      // 앞에서 뒤로 누운 웜(비스듬히 본 모습) + 세로축 웜기어
      var dx = 0.66, dy = -0.52, m2 = 5.6, p2 = PI * m2, r2 = m2 * N / 2, Rw = 17, L = 92, cx = 26 + dx * L / 2, c0 = 134 + dy * L / 2;
      var wx = cx + Rw + r2, pr = function (x, z) { return [x + dx * z, dy * z]; };
      K.shaft(g, wx, c0 + 6, wx, 192, 14);
      K.path(g, 'M' + (wx - 30) + ' 182h60v16h-60z', C.steelD, { 'stroke-width': 2 });
      var gear = K.flatGear(g, { x: wx, y: c0, m: m2, N: N, h: 14, proj: pr });
      var ax = 'M26 134L' + (26 + dx * L) + ' ' + (134 + dy * L);
      K.path(g, ax, 'none', { 'stroke-width': 2 * Rw - 2 }); K.path(g, ax, 'none', { stroke: C.redL, 'stroke-width': 2 * Rw - 7 });
      var lines = []; for (i = 0; i < 8; i++) { lines.push(K.path(g, '', 'none', { 'stroke-width': 9 })); lines.push(K.path(g, '', 'none', { stroke: C.red, 'stroke-width': 5 })); }
      var end = K.group(g, 26, 134); K.circle(end, 0, 0, Rw - 1, C.redL); var endM = K.group(end); K.hub(endM, 8);
      return { update: function (t, a, b, s) {
        gear.turn(PI - PI / N + s.in / N); K.place(endM, 0, 0, s.in);
        var ph = K.mod(s.in / TAU, 1);
        lines.forEach(function (n, j) { // 나사산: 겉면을 따라 뒤로 나아간다
          var k = Math.floor(j / 2), d = '', q, th, z, x, y;
          for (q = 0; q <= 8; q++) {
            th = -PI * 0.71 + PI * q / 8; z = (k + ph - th / TAU) * p2 + (L / 2) % p2 - p2; if (z < 4 || z > L) continue;
            x = 26 + dx * z + Rw * Math.cos(th); y = 134 + dy * z + Rw * Math.sin(th); d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
          }
          n.setAttribute('d', d);
        });
      } };
    } });

  add({ id: 'rack_pinion', name: '랙과 피니언', movementNo: 113, accepts: ['rot', 'interm', 'osc', 'lin'], desc: '둥근 기어(피니언)가 돌면 곧은 톱니 막대(랙)가 밀려 나가요. 회전을 직선 운동으로(또는 반대로) 바꿔요.',
    transform: function (s) { return s.kind === 'lin' ? sig(s, { kind: 'rot', axis: 'h' }) : sig(s, { kind: 'lin', axis: 'h' }); },
    motion: function (x, q) { return q.in.kind === 'lin' ? x / 40 : x * 40; },
    maxIn: function (s) { return s.kind === 'lin' ? 110 : 2.75; },
    ports: function (s) { return s && s.kind === 'lin' ? { in: { x: 34, y: 88 }, out: { x: 100, y: 140 } } : { in: { x: 100, y: 140 }, out: { x: 166, y: 88 } }; },
    draw: function (c) {
      var g = c.g, lin = c.inSig && c.inSig.kind === 'lin', d = (c.inSig || {}).dir || 1;
      K.stand(g, 100, 140, 200, 16); K.rect(g, 46, 66, 108, 12, C.steelD, 3); K.path(g, 'M52 78V92M148 78V92', 'none', { 'stroke-width': 5 });
      var rk = K.rack(g, { m: 5, from: d > 0 ? -24 : 22, to: d > 0 ? 180 : 224, x0: 100 + PI * 2.5, h: 13, fill: C.brass });
      var pin = K.gear(g, { x: 100, y: 140, m: 5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { var x = lin ? s.in : s.in * 40; K.place(rk, x, 100); pin.turn(x / 40); } };
    } });

  /* 한 톱니 간헐 기어: 구동 바퀴가 1회전하면 8칸 바퀴가 1칸(45°) 돈다 */
  var IN = 8, HALF = 0.347, EPS = PI / IN; // HALF: 맞물려 있는 구간(구동각), EPS: 그동안 한쪽으로 도는 각
  function indexAngle(x) { // 구동각 x → 종동각(반대 방향)
    var d = x / TAU, k = Math.floor(d + 0.5), r = (d - k) * TAU, e = Math.abs(r) >= HALF ? EPS * (r > 0 ? 1 : -1) : Math.asin(45 * Math.sin(r) / 40);
    return -(k * 2 * EPS + e);
  }
  add({ id: 'intermittent_gear', name: '한 톱니 간헐 기어', movementNo: 68, accepts: ['rot'], desc: '이가 하나뿐인 바퀴가 한 바퀴 돌 때마다 옆 바퀴를 한 칸만 돌려요. 돌다 멈추다를 되풀이하고, 방향은 반대예요.',
    transform: function (s) { return sig(s, { kind: 'interm', dir: -s.dir, speed: s.speed / IN, force: s.force * IN }); },
    motion: function (x) { return indexAngle(x - PI); },
    ports: { in: { x: 56, y: 100 }, out: { x: 136, y: 100 } },
    draw: function (c) {
      var g = c.g, i, a, pts = [];
      K.stand(g, 56, 100, 200); K.stand(g, 136, 100, 200);
      var drv = K.group(g), big = K.group(g);
      K.path(drv, 'M28 -8L44 -5Q50 0 44 5L28 8Z', C.red); K.circle(drv, 0, 0, 35, C.redL); K.circle(drv, 0, 0, 24, C.red, { 'stroke-width': 2 }); K.hub(drv, 9);
      for (i = 0; i < IN; i++) [[0.17, 26], [0.2, 42.5], [TAU / IN - 0.2, 42.5], [TAU / IN - 0.17, 26]].forEach(function (q) { a = i * TAU / IN + q[0]; pts.push([q[1] * Math.cos(a), q[1] * Math.sin(a)]); });
      K.path(big, K.toPath(pts), C.brass); K.circle(big, 0, 0, 20, C.brassD, { 'stroke-width': 2 }); K.hub(big, 9); K.circle(big, 0, -33, 3.5, C.ink, { stroke: 'none' });
      // 톱니 홈(각도 0 방향)이 구동 바퀴 쪽(π)을 향할 때가 맞물림의 한가운데
      return { update: function (t, x, y, s) { K.place(drv, 56, 100, s.in - PI); K.place(big, 136, 100, indexAngle(s.in - PI) + PI); } };
    } });
})(window.G507);
