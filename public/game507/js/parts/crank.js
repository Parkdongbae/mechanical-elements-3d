/* 기계공방 507 — 크랭크·링크 부품 묶음 (새 부품은 맨 아래 '여기에 추가' 자리에 이어서 쓴다) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI;
  function add(d) { d.cat = d.cat || 'crank'; G.registerPart(d); }

  /* 크랭크 핀 반지름 R, 연결봉 길이 L. 크랭크 각 a 일 때 미끄럼 블록이 가운데에서 벗어난 거리 */
  var R = 28, L = 84;
  function slide(a) { return R * Math.cos(a) + Math.sqrt(L * L - R * R * Math.sin(a) * Math.sin(a)) - L; }
  function counterDisc(g, r, f, d) { var q = K.group(g); K.circle(q, 0, 0, r, f); K.path(q, 'M-' + (r - 3) + ' 0A' + (r - 3) + ' ' + (r - 3) + ' 0 0 1 -8 -' + (r - 4) + 'L-8 ' + (r - 4) + 'A' + (r - 3) + ' ' + (r - 3) + ' 0 0 1 -' + (r - 3) + ' 0Z', d, { 'stroke-width': 2 }); K.hub(q, 9); return q; }
  var A0 = -PI / 2; // 작동 전 크랭크 핀은 맨 위

  add({ id: 'crank_slider', name: '크랭크와 연결봉', accepts: ['rot'], movementNo: 92, desc: '도는 원판의 핀이 연결봉을 밀고 당겨요. 회전을 앞뒤로 오가는 왕복 운동으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'recip', axis: 'h', dir: 1 }); },
    motion: function (x) { return { x: slide(x + A0), phase: x + A0 }; },
    ports: { in: { x: 48, y: 100 }, out: { x: 164, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 48, 100, 200); K.path(g, 'M96 126H186V134H96ZM104 134V200M178 134V200', C.steelD); K.path(g, 'M96 66H186V74H96Z', C.steelD);
      var disc = counterDisc(g, 41, C.redL, C.red), bar = K.rod(g, { w: 12 }), block = K.group(g), rod = K.rod(g, { w: 15, color: C.brass }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 }), pin2;
      K.rect(block, -15, -24, 30, 48, C.steel, 4); pin2 = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      return { update: function (t, i, o, s) {
        var a = s.in + A0, px = 48 + R * Math.cos(a), py = 100 + R * Math.sin(a), sx = 48 + L + slide(a);
        K.place(disc, 48, 100, a); rod(px, py, sx, 100); K.place(block, sx, 100); bar(sx, 100, 164 + slide(a), 100);
        K.set(pin, { cx: px, cy: py }); K.set(pin2, { cx: sx, cy: 100 });
      } };
    } });

  add({ id: 'crank_flywheel', name: '크랭크와 플라이휠', accepts: ['recip'], movementNo: 145, desc: '왕복하는 막대가 크랭크를 밀어 무거운 바퀴를 돌려요. 바퀴의 관성이 사점을 넘겨 줘서 계속 고르게 돌아요.',
    transform: function (s) { return sig(s, { kind: 'rot', axis: 'h', dir: 1, traits: { smooth: true } }); },
    motion: function (x, q) { return q.phase + PI / 2; }, // 왕복 위상 = 크랭크 각
    ports: { in: { x: 22, y: 100 }, out: { x: 130, y: 100, behind: true } },
    draw: function (c) {
      var g = c.g, X = 130, i; K.stand(g, X, 100, 200, 22);
      K.path(g, 'M6 124H80V132H6ZM6 68H80V76H6Z', C.steelD); K.path(g, 'M16 132V200M70 132V200', 'none', { stroke: C.ink, 'stroke-width': 8 });
      var w = K.group(g); K.path(w, 'M66 0A66 66 0 1 1 -66 0A66 66 0 1 1 66 0ZM50 0A50 50 0 1 0 -50 0A50 50 0 1 0 50 0Z', C.steelD, { 'fill-rule': 'evenodd' });
      for (i = 0; i < 6; i++) K.path(w, 'M10 -4H51V4H10Z', C.steel, { transform: 'rotate(' + i * 60 + ')', 'stroke-width': 2 });
      K.path(w, 'M-12 0A12 12 0 0 0 0 12L30 8A8 8 0 0 0 30 -8L0 -12A12 12 0 0 0 -12 0Z', C.redL); K.hub(w, 8);
      var bar = K.rod(g, { w: 12 }), block = K.group(g), rod = K.rod(g, { w: 14, color: C.brass }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 }), pin2;
      K.rect(block, -13, -22, 26, 44, C.steel, 4); pin2 = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a1, b1, s) {
        var a = s.mode === 'run' ? s.phase : A0, px = X + R * Math.cos(a), py = 100 + R * Math.sin(a), sx = px - Math.sqrt(L * L - Math.pow(py - 100, 2));
        K.place(w, X, 100, a); rod(sx, 100, px, py); K.place(block, sx, 100); bar(22 + s.in - 10, 100, sx, 100); K.set(pin, { cx: px, cy: py }); K.set(pin2, { cx: sx, cy: 100 });
      } };
    } });

  /* ===== 여기에 추가 ===== */
})(window.G507);
