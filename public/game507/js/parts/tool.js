/* 기계공방 507 — 지레·링크 부품 묶음 (직선/왕복 → 직선/왕복) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI;
  function add(d) { d.cat = 'tool'; d.accepts = ['lin', 'recip']; G.registerPart(d); }
  // 직선 운동은 한쪽으로 기울인 자세에서 시작해 반대쪽까지 쓴다. 왕복은 가운데에서 시작
  function start(s, half) { return s && s.kind === 'lin' ? -half * (s.dir < 0 ? -1 : 1) : 0; }
  function guide(g, x, y) { K.rect(g, x - 8, y - 13, 16, 26, C.steelD, 3, { 'stroke-width': 2 }); }
  function vguide(g, x, y) { K.rect(g, x - 14, y - 8, 28, 16, C.steelD, 3, { 'stroke-width': 2 }); }
  function pin(g) { return K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }); }
  function put(p, x, y) { K.set(p, { cx: x.toFixed(2), cy: y.toFixed(2) }); }
  function slot(g, x, y, w, h) { K.rect(g, x - w / 2, y - h / 2, w, h, C.hole, Math.min(w, h) / 2, { 'stroke-width': 2 }); }

  /* ---------- 지레: 긴 팔(57) 아래쪽을 밀면 짧은 팔(19) 위쪽이 반대로 세게 움직인다 ---------- */
  var L1 = 57, L2 = 19, LH = 30;
  add({ id: 'lever', name: '지레', movementNo: 457, desc: '받침점에서 먼 쪽을 밀면 가까운 쪽이 반대로 움직여요. 3배 적게 움직이는 대신 힘이 3배 세져요.',
    transform: function (s) { return sig(s, { dir: -s.dir, speed: s.speed / 3, force: s.force * 3 }); },
    motion: function (x, q) { return { x: -x / 3, phase: q.phase + (q.in.kind === 'recip' ? PI : 0) }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * LH : Infinity; },
    ports: { in: { x: 22, y: 84 + L1 }, out: { x: 178, y: 84 - L2 } },
    draw: function (c) {
      var g = c.g, x0 = start(c.inSig, LH), Y = 84;
      K.stand(g, 30, Y + L1, 200, 12); K.path(g, 'M92 ' + Y + 'L78 200H122L108 ' + Y + 'Z', C.steel, { 'stroke-width': 2 }); K.stand(g, 158, Y - L2, 200, 14);
      var a = K.rod(g, { w: 12 }), b = K.rod(g, { w: 12, color: C.tealL }), lev = K.group(g);
      K.path(lev, 'M-9 -28A9 9 0 0 1 9 -28L11 0L9 72A9 9 0 0 1 -9 72L-11 0Z', C.wood); slot(lev, 0, L1 + 5, 10, 24); slot(lev, 0, -L2 - 2, 10, 16); K.circle(lev, 0, 0, 9, C.red); K.circle(lev, 0, 0, 3, C.paper, { 'stroke-width': 1.5 });
      var p1 = pin(g), p2 = pin(g); guide(g, 30, Y + L1); guide(g, 158, Y - L2);
      return { update: function (t, i, o, s) {
        var x = x0 + s.in; K.place(lev, 100, Y, -Math.atan(x / L1)); put(p1, 100 + x, Y + L1); put(p2, 100 - x / 3, Y - L2); a(22 + s.in, Y + L1, 100 + x, Y + L1); b(100 - x / 3, Y - L2, 178 - s.in / 3, Y - L2);
      } };
    } });

  /* ---------- 벨 크랭크: ㄱ자 지레. 오른쪽 ↔ 위쪽 ---------- */
  var BA = 54, BH = 28;
  add({ id: 'bell_crank', name: '벨 크랭크', movementNo: 126, desc: 'ㄱ자로 꺾인 지레예요. 옆으로 밀거나 당기는 움직임을 위아래 움직임으로(또는 반대로) 90° 꺾어 줘요.',
    transform: function (s) { return sig(s, { axis: s.axis === 'h' ? 'v' : 'h' }); },
    motion: function (x, q) { return { x: x, phase: q.phase }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * BH : Infinity; },
    ports: function (s) { return s && s.axis === 'v' ? { in: { x: 76, y: 100 }, out: { x: 176, y: 100 } } : { in: { x: 22, y: 100 }, out: { x: 124, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', x0 = start(c.inSig, BH), PX = v ? 76 + BA : 124 - BA, PY = v ? 100 + BA : 100 - BA, VX = v ? 76 : 124, h, u, cr, p1, p2;
      if (v) { K.path(g, 'M' + (PX - 12) + ' ' + PY + 'L' + (PX - 22) + ' 200H' + (PX + 22) + 'L' + (PX + 12) + ' ' + PY + 'Z', C.steel, { 'stroke-width': 2 }); K.stand(g, 162, 100, 200, 12); K.path(g, 'M26 200V48H62V64H42V200Z', C.steel, { 'stroke-width': 2 }); }
      else { K.path(g, 'M44 200V' + (PY - 8) + 'H' + PX + 'V' + (PY + 8) + 'H58V200Z', C.steel, { 'stroke-width': 2 }); K.stand(g, VX, 140, 200, 16); }
      h = K.rod(g, { w: 12 }); u = K.rod(g, { w: 12, color: C.tealL }); cr = K.group(g);
      if (v) { K.path(cr, 'M-' + (BA + 12) + ' -9H-9V-' + (BA + 12) + 'H9V0A9 9 0 0 1 0 9H-' + (BA + 12) + 'Z', C.brass); slot(cr, -BA - 2, 0, 20, 10); slot(cr, 0, -BA - 2, 10, 20); }
      else { K.path(cr, 'M0 -9H' + (BA + 12) + 'V9H9V' + (BA + 12) + 'H-9V0A9 9 0 0 1 0 -9Z', C.brass); slot(cr, BA + 2, 0, 20, 10); slot(cr, 0, BA + 2, 10, 20); }
      K.circle(cr, 0, 0, 7, C.red, { 'stroke-width': 2 }); p1 = pin(g); p2 = pin(g); if (v) { vguide(g, VX, 56); guide(g, 162, 100); } else { vguide(g, VX, 140); K.stand(g, 30, 113, 200, 8); guide(g, 30, 100); }
      return { update: function (t, i, o, s) {
        var x = x0 + s.in; // 세로 막대는 위가 +
        if (v) { K.place(cr, PX, PY, Math.atan(x / BA)); put(p1, PX - BA, PY - x); put(p2, PX + x, PY - BA); u(VX, PY - x, VX, 24 - x); h(PX + x, 100, 176 + s.in, 100); }
        else { K.place(cr, PX, PY, -Math.atan(x / BA)); put(p1, PX + x, 100); put(p2, VX, PY - x); h(22 + s.in, 100, PX + x, 100); u(VX, PY - x, VX, 174 - x); }
      } };
    } });

  /* ---------- 토글 조인트: 굽은 무릎이 펴질수록 아주 조금, 아주 세게 민다 ----------
   * 비스듬한 홈판이 56 나아가는 동안 무릎이 18 올라가 두 팔이 곧게 펴지고, 머리는 평균 1/10 만큼 나아간다 */
  var TL = 55, TH = 17.45, TX = 28, KX = 92, TY = 82;
  function bend(x) { var h = TH * (1 - K.clamp((x + TX) / (2 * TX), 0, 1)); return { h: h, d: 2 * (TL - Math.sqrt(TL * TL - h * h)) }; }
  var D0 = bend(-TX).d;
  add({ id: 'toggle_joint', name: '토글 조인트', movementNo: 140, desc: '무릎처럼 굽은 두 팔을 곧게 펴면서 밀어요. 움직임은 10배 작아지지만 힘은 10배나 세져요.',
    transform: function (s) { return sig(s, { speed: s.speed / 10, force: s.force * 10 }); },
    motion: function (x, q) { var s = q.in; return { x: s.kind === 'lin' ? bend(start(s, TX)).d - bend(start(s, TX) + x).d : D0 / 2 - bend(x).d, phase: q.phase }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * TX : Infinity; },
    ports: { in: { x: 14, y: 118 }, out: { x: 180, y: TY } },
    draw: function (c) {
      var g = c.g, x0 = start(c.inSig, TX), lin = c.inSig && c.inSig.kind === 'lin', AX = KX - TL; // 왼쪽 팔의 고정점
      K.path(g, 'M8 200V58H' + (AX + 8) + 'V' + (TY + 12) + 'H' + (AX - 12) + 'V74H22V200Z', C.steel, { 'stroke-width': 2 });
      K.path(g, 'M36 138H186V146H36Z', C.steelD, { 'stroke-width': 2 }); K.path(g, 'M48 146V199M174 146V199', 'none', { 'stroke-width': 7 }); K.path(g, 'M48 146V198M174 146V198', 'none', { stroke: C.steelD, 'stroke-width': 3 }); K.stand(g, 166, TY, 138, 12);
      var bar = K.rod(g, { w: 12 }), plate = K.group(g), out = K.rod(g, { w: 14, color: C.tealL });
      // 홈: 판이 가장 왼쪽(x=-28)일 때 무릎은 홈의 오른쪽 아래 끝, 가장 오른쪽일 때 왼쪽 위 끝
      K.path(plate, 'M-46 ' + (TY - 21) + 'L46 ' + (TY + 7) + 'V138H-46Z', C.redL);
      K.path(plate, 'M' + -TX + ' ' + TY + 'L' + TX + ' ' + (TY + TH), 'none', { 'stroke-width': 17 }); K.path(plate, 'M' + -TX + ' ' + TY + 'L' + TX + ' ' + (TY + TH), 'none', { stroke: C.hole, 'stroke-width': 12 });
      var l1 = K.rod(g, { w: 14, color: C.brass }), l2 = K.rod(g, { w: 14, color: C.brass }), knee = K.circle(g, 0, 0, 6, C.red, { 'stroke-width': 2 }), head = K.group(g); K.circle(g, AX, TY, 5, C.paper, { 'stroke-width': 2 });
      K.rect(head, -10, -14, 22, 28, C.teal, 4); K.circle(head, 0, 0, 5, C.paper, { 'stroke-width': 2 }); guide(g, 168, TY);
      return { update: function (t, i, o, s) {
        var x = x0 + s.in, b = bend(x), sx = AX + 2 * TL - b.d, kx = (AX + sx) / 2, ky = TY + b.h, y = lin ? bend(x0).d - b.d : D0 / 2 - b.d;
        K.place(plate, kx + K.clamp(x, -TX, TX), 0); bar(14 + s.in, 118, kx + x - 40, 118); l1(AX, TY, kx, ky); l2(kx, ky, sx, TY); put(knee, kx, ky); K.place(head, sx, TY); out(sx, TY, 180 + y, TY);
      } };
    } });
})(window.G507);
