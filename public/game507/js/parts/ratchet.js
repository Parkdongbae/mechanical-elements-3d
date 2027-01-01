/* 기계공방 507 — 래칫 부품 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, TAU = Math.PI * 2;
  var N = 14, RO = 54, H = 11, STEP = TAU / N, X = 100, Y = 112, P = { x: 40, y: 52 }, PL = 53; // P: 폴의 축, PL: 폴의 길이
  // 바퀴가 rot 만큼 돌았을 때의 이 높이: 이마다 가파른 면에서 시계 방향으로 비스듬히 낮아진다
  function tooth(a) { return RO - H * K.mod(a / STEP, 1); }
  // 폴을 위에서 내려 이에 처음 닿는 각을 찾는다
  function touch(rot) { for (var q = -0.1; q < 0.6; q += 0.004) { var x = P.x + PL * Math.cos(q) - X, y = P.y + PL * Math.sin(q) - Y; if (Math.hypot(x, y) <= tooth(Math.atan2(y, x) - rot) + 0.8) return q; } return 0.6; }
  var dd = Math.hypot(X - P.x, Y - P.y), q0 = Math.atan2(Y - P.y, X - P.x) - Math.acos((PL * PL + dd * dd - (RO - H) * (RO - H)) / (2 * PL * dd));
  var OFF = Math.atan2(P.y + PL * Math.sin(q0) - Y, P.x + PL * Math.cos(q0) - X) - STEP * 0.95; // 처음에는 폴이 이뿌리에 꽉 걸려 있다
  G.registerPart({ id: 'ratchet', name: '래칫과 폴', cat: 'ratchet', movementNo: 225, accepts: ['rot', 'interm', 'osc'],
    desc: '비스듬한 이에 폴(걸쇠)이 딸깍딸깍 걸려요. 시계 방향으로만 돌고, 손을 놓아도 거꾸로 돌아가지 않아요.',
    transform: function (s) {
      if (s.kind !== 'osc' && s.dir < 0) return { fail: '폴(걸쇠)이 톱니에 걸려 꼼짝하지 않아요. 이 래칫은 시계 방향으로만 돌 수 있는데, 시계 반대 방향 회전이 들어왔어요.', show: 'jam' };
      return sig(s, { kind: s.kind === 'osc' ? 'interm' : s.kind, dir: 1, traits: { oneWay: true, held: true } });
    },
    // 앞으로 돈 만큼만 쌓인다(흔들리는 입력이면 갈 때만 돌고, 올 때는 멈춰 있다)
    motion: function (x, q) { var m = q.mem; if (m.last === undefined) { m.last = x; m.sum = x; } if (x > m.last) m.sum += x - m.last; m.last = x; return m.sum; },
    ports: { in: { x: X, y: Y }, out: { x: X, y: Y, behind: true } },
    draw: function (c) {
      var g = c.g, i, pts = [], w, pawl, spring;
      K.stand(g, X, Y, 200, 22); K.path(g, 'M12 200V8H80V20H28V44H50V60H28V200Z', C.steel, { 'stroke-width': 2 });
      for (i = 0; i < N; i++) { var a = i * STEP; [[a, RO - H], [a, RO], [a + STEP * 0.5, RO - H * 0.5]].forEach(function (q) { pts.push([q[1] * Math.cos(q[0]), q[1] * Math.sin(q[0])]); }); }
      w = K.group(g); K.path(w, K.toPath(pts), C.brass, { 'stroke-width': 2 }); K.circle(w, 0, 0, RO - H - 7, C.brassD, { 'stroke-width': 2 });
      for (i = 0; i < 5; i++) K.circle(w, 23 * Math.cos(i * TAU / 5), 23 * Math.sin(i * TAU / 5), 7, C.hole, { 'stroke-width': 2 }); K.hub(w, 10);
      spring = K.path(g, '', 'none', { stroke: C.tealD, 'stroke-width': 3 }); pawl = K.group(g);
      K.path(pawl, 'M0 -9L34 -9L53 -4V0L30 6L0 9A9 9 0 0 1 0 -9Z', C.red, { 'stroke-width': 2 }); K.circle(pawl, 0, 0, 4.5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var osc = a && a.kind === 'osc', back = a && a.dir < 0 && !osc, ang = back ? K.clamp(s.in, -0.02, 0) : osc ? s.out : s.in, q, mx, my, z = 'M70 20', j;
        K.place(w, X, Y, ang + OFF); q = touch(ang + OFF); K.place(pawl, P.x, P.y, q); // 천천히 올라타다가 톡 떨어진다
        mx = P.x + 30 * Math.cos(q) + 8 * Math.sin(q); my = P.y + 30 * Math.sin(q) - 8 * Math.cos(q);
        for (j = 1; j < 7; j++) z += 'L' + (70 + (mx - 70) * j / 7 + (j % 2 ? 6 : -6)).toFixed(1) + ' ' + (20 + (my - 20) * j / 7).toFixed(1); spring.setAttribute('d', z + 'L' + mx.toFixed(1) + ' ' + my.toFixed(1));
      } };
    } });
})(window.G507);
