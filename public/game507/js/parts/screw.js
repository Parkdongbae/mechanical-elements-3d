/* 기계공방 507 — 나사 부품 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI, TAU = PI * 2;
  var LEAD = 2.5, PITCH = LEAD * TAU; // 1rad 에 2.5px = 한 바퀴에 나사산 한 칸(15.7px)
  G.registerPart({ id: 'screw_nut', name: '나사와 너트', cat: 'screw', movementNo: 102, accepts: ['rot', 'interm', 'osc'],
    desc: '나사가 한 바퀴 돌면 너트는 나사산 한 칸만 나아가요. 16배 느린 대신 16배 세고, 손을 놓아도 풀리지 않아요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h', speed: s.speed / 16, force: s.force * 16, traits: { selfLock: true } }); },
    motion: function (x) { return x * LEAD; }, maxIn: function (s) { return (s.dir < 0 ? 24 : 50) / LEAD; },
    ports: { in: { x: 32, y: 100 }, out: { x: 180, y: 100 } },
    draw: function (c) {
      var g = c.g, d = c.inSig && c.inSig.dir < 0 ? -1 : 1, i, R = 12, x0 = d > 0 ? 106 : 134, L = 76, E = d > 0 ? 176 : 150, th = [];
      K.stand(g, 32, 100, 200); K.stand(g, 84, 100, 200, 14); K.stand(g, 172, 100, 200, 12);
      var big = K.gear(g, { x: 32, y: 100, m: 3.25, N: 16, fill: C.redL, dark: C.red });
      var bg = K.group(g); bg.setAttribute('transform', 'translate(61 100) rotate(-90)'); var bev = K.bevelSide(bg, { x: 0, y: 0, r: 27, h: 11, N: 16 });
      K.rect(g, L, 100 - R + 3, E - L, 2 * R - 6, C.steel, 2);
      var cl = K.clip(g, L, 84, E - L, 32); for (i = 0; i < 9; i++) { th.push(K.path(cl, '', 'none', { 'stroke-width': 7.5 })); th.push(K.path(cl, '', 'none', { stroke: C.steelD, 'stroke-width': 3.5 })); }
      K.rect(g, 77, 82, 14, 36, C.steelD, 3, { 'stroke-width': 2 });
      var nut = K.group(g), tube = K.rect(g, 0, 86, 10, 28, C.teal, 3); K.rect(nut, -11, -24, 22, 48, C.brass, 4); K.path(nut, 'M-11 -9H11M-11 9H11', 'none', { 'stroke-width': 2 });
      K.rect(g, 164, 82, 16, 36, C.steelD, 3, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var x = x0 + s.in * LEAD, o = K.mod(s.in * LEAD, PITCH); big.turn(s.in); bev.turn(-s.in); K.place(nut, x, 100); K.set(tube, { x: (x + 9).toFixed(1), width: Math.max(4, 180 + s.in * LEAD - x - 9).toFixed(1) });
        th.forEach(function (n, j) { var p = L + o + (Math.floor(j / 2) - 1) * PITCH; n.setAttribute('d', 'M' + p.toFixed(1) + ' ' + (100 - R) + 'L' + (p + PITCH / 2).toFixed(1) + ' ' + (100 + R)); });
      } };
    } });
})(window.G507);
