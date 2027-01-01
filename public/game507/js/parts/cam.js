/* 기계공방 507 — 캠·편심·요크 부품 묶음 (회전 → 왕복) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI, TAU = PI * 2, A0 = -PI / 2;
  function add(d) { d.cat = 'cam'; d.accepts = ['rot']; G.registerPart(d); }
  function recip(trait) { return function (s) { var t = {}; t[trait] = true; return sig(s, { kind: 'recip', axis: 'h', dir: 1, traits: t }); }; }
  function sgn(s) { return s && s.dir < 0 ? -1 : 1; }
  function guide(g, x, y) { K.rect(g, x - 9, y - 14, 18, 28, C.steelD, 3, { 'stroke-width': 2 }); }

  /* ---------- 판 캠 공통: 캠 축 (58,100), 굴림대(롤러) 종동절이 오른쪽에서 닿는다 ----------
   * lift(φ): 회전수의 소수 부분 φ(0~1) → -22~22. rest(φ): 롤러가 실제로 캠에 닿아 있는 구간인가 */
  var CX = 58, MID = 42, RHO = 6, STROKE = 22;
  // 롤러가 지나가고 남는 모양이 곧 캠의 윤곽이다(광선마다 가장 안쪽 롤러 표면을 찾는다)
  function outline(lift, rest, dir) {
    var pts = [], n = 360, m = 1440, D = [], i, j;
    for (i = 0; i < m; i++) D.push(rest(i / m) ? MID + lift(i / m) : 0);
    for (i = 0; i < n; i++) {
      var best = Infinity;
      for (j = -150; j <= 150; j++) {
        var d = D[K.mod(i * 4 + j, m)], q = j * TAU / m, h = d * Math.sin(q); if (!d || Math.abs(h) >= RHO) continue;
        best = Math.min(best, d * Math.cos(q) - Math.sqrt(RHO * RHO - h * h));
      }
      if (best === Infinity) best = MID - STROKE - RHO;
      pts.push([best * Math.cos(-dir * i * TAU / n), best * Math.sin(-dir * i * TAU / n)]);
    }
    return K.toPath(pts);
  }
  function plateCam(o) {
    add({ id: o.id, name: o.name, movementNo: o.no, desc: o.desc, transform: recip(o.trait),
      motion: function (x, q) { var u = x * sgn(q.in); return { x: o.lift(K.mod(u / TAU + o.start, 1)), phase: u + A0 }; },
      ports: { in: { x: CX, y: 100 }, out: { x: 178, y: 100 } },
      draw: function (c) {
        var g = c.g, d = sgn(c.inSig), cam, roll, spring, bar, head;
        K.stand(g, CX, 100, 200); K.stand(g, 165, 100, 200, 16);
        cam = K.group(g); K.path(cam, outline(o.lift, o.rest, d), C.redL); K.circle(cam, 0, 0, 12, C.red, { 'stroke-width': 2 }); K.hub(cam, 8);
        bar = K.rod(g, { w: 11 }); spring = K.path(g, '', 'none', { stroke: C.tealD, 'stroke-width': 3 });
        head = K.group(g); K.path(head, 'M0 -6H16V-13H22V13H16V6H0Z', C.brass, { 'stroke-width': 2 }); roll = K.group(g); K.circle(roll, 0, 0, RHO, C.steel); K.path(roll, 'M0 0V-5', 'none', { 'stroke-width': 2 });
        guide(g, 165, 100);
        return { update: function (t, a, b, s) {
          var f = K.mod(s.in * d / TAU + o.start, 1), y = o.lift(f), x = CX + MID + y, i, x1 = x + 22, x2 = 156, p = 'M' + x1.toFixed(1) + ' 100';
          K.place(cam, CX, 100, s.in + d * o.start * TAU); K.place(head, x, 100); K.place(roll, x, 100, -s.in * 4); bar(x + 10, 100, 178 + y, 100);
          for (i = 0; i < 6; i++) p += 'L' + (x1 + (x2 - x1) * (i + 0.5) / 6).toFixed(1) + ' ' + (i % 2 ? 110 : 90); spring.setAttribute('d', p + 'L' + x2 + ' 100');
        } };
      } });
  }
  // 낙하 캠: 한 바퀴 동안 천천히 밀려 올라갔다가 턱에서 뚝 떨어진다
  var FALL = 0.07;
  function snail(f) { return Math.max(-STROKE + 2 * STROKE * f, f < FALL ? STROKE - 2 * STROKE * (f / FALL) * (f / FALL) : -STROKE); }
  plateCam({ id: 'cam_snail', name: '낙하 캠', no: 85, trait: 'drop', start: 0.5, lift: snail, rest: function (f) { return f > FALL || f === 0; },
    desc: '달팽이 모양 캠이에요. 막대를 천천히 밀어 올렸다가 턱에서 뚝 떨어뜨려요. 회전을 왕복 운동으로 바꿔요.' });
  // 하트 캠: 반 바퀴는 일정하게 밀고, 반 바퀴는 일정하게 돌아온다
  plateCam({ id: 'cam_heart', name: '하트 캠', no: 96, trait: 'uniform', start: 0.25, lift: function (f) { return f < 0.5 ? -STROKE + 4 * STROKE * f : 3 * STROKE - 4 * STROKE * f; }, rest: function () { return true; },
    desc: '하트 모양 캠이에요. 막대가 처음부터 끝까지 똑같은 빠르기로 오가게 해요. 회전을 왕복 운동으로 바꿔요.' });

  /* ---------- 편심: 중심이 어긋난 원판을 고리(스트랩)가 감싼다 ---------- */
  var E = 8, EL = 72;
  function ecc(a) { return E * Math.cos(a) + Math.sqrt(EL * EL - E * E * Math.sin(a) * Math.sin(a)) - EL; }
  add({ id: 'eccentric', name: '편심', movementNo: 89, desc: '축이 가운데에서 살짝 비켜난 원판이에요. 돌면 막대가 아주 짧게 앞뒤로 오가요.',
    transform: recip('short'), motion: function (x) { return { x: ecc(x + A0), phase: x + A0 }; }, ports: { in: { x: 56, y: 100 }, out: { x: 178, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 56, 100, 200); K.stand(g, 160, 100, 200, 16);
      var bar = K.rod(g, { w: 12 }), strap = K.group(g), disc = K.group(g), block = K.group(g);
      K.path(strap, 'M26 -24L' + (EL - 4) + ' -6A7 7 0 0 1 ' + (EL - 4) + ' 6L26 24Z', C.brass); K.circle(strap, 0, 0, 40, C.brass); K.path(strap, 'M0 -40V-50M0 40V50', 'none', { 'stroke-width': 9 }); K.path(strap, 'M0 -40V-49M0 40V49', 'none', { stroke: C.brassD, 'stroke-width': 5 });
      K.circle(disc, E, 0, 31, C.redL); K.path(disc, 'M' + (E + 9) + ' -19A21 21 0 0 1 ' + (E + 9) + ' 19A30 30 0 0 0 ' + (E + 9) + ' -19Z', C.red, { 'stroke-width': 2 }); K.circle(disc, E, 0, 2.5, C.ink, { stroke: 'none' }); K.hub(disc, 9);
      K.rect(block, -11, -15, 22, 30, C.steel, 4); K.circle(block, 0, 0, 5, C.paper, { 'stroke-width': 2 }); guide(g, 160, 100);
      return { update: function (t, i, o, s) {
        var a = s.in + A0, cx = 56 + E * Math.cos(a), cy = 100 + E * Math.sin(a), sx = 56 + EL + ecc(a);
        K.place(disc, 56, 100, a); K.place(strap, cx, cy, Math.atan2(100 - cy, sx - cx)); K.place(block, sx, 100); bar(sx, 100, 178 + ecc(a), 100);
      } };
    } });

  /* ---------- 홈 요크: 핀이 세로 홈 안에서 오르내리며 틀을 좌우로 민다 ---------- */
  var YR = 28;
  add({ id: 'scotch_yoke', name: '홈 요크 크랭크', movementNo: 93, desc: '도는 핀이 세로 홈 속에서 미끄러지며 틀을 밀어요. 덜컥거림 없이 부드럽게 왕복해요.',
    transform: recip('smooth'), motion: function (x) { return { x: YR * Math.cos(x + A0), phase: x + A0 }; }, ports: { in: { x: 56, y: 100 }, out: { x: 178, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 56, 100, 200); K.stand(g, 124, 100, 200, 12); K.stand(g, 162, 100, 200, 12);
      var disc = K.group(g); K.circle(disc, 0, 0, 42, C.redL); K.circle(disc, 0, 0, 34, C.red, { 'stroke-width': 2 }); K.hub(disc, 9);
      var bar = K.rod(g, { w: 13, color: C.brass }), yoke = K.group(g);
      K.path(yoke, 'M-14 -36A14 14 0 0 1 14 -36V36A14 14 0 0 1 -14 36ZM-7.5 -34V34A7.5 7.5 0 0 0 7.5 34V-34A7.5 7.5 0 0 0 -7.5 -34Z', C.brass, { 'fill-rule': 'evenodd' });
      var pin = K.circle(g, 0, 0, 7, C.paper); guide(g, 124, 100); guide(g, 162, 100);
      return { update: function (t, i, o, s) {
        var a = s.in + A0, x = YR * Math.cos(a); K.place(disc, 56, 100, a + PI / 2); K.place(yoke, 56 + x, 100); K.set(pin, { cx: (56 + x).toFixed(2), cy: (100 + YR * Math.sin(a)).toFixed(2) }); bar(56 + x + 15, 100, 178 + x, 100);
      } };
    } });

  /* ---------- 급속 귀환: 크랭크 핀이 흔들이 팔의 홈을 타고 돈다 ----------
   * 핀이 받침점에서 먼 쪽을 지날 때 팔은 천천히 오른쪽으로(240°), 가까운 쪽을 지날 때 빨리 왼쪽으로(120°) 움직인다.
   * 도는 방향이 반대면 받침점을 위쪽에 두어 '천천히 앞으로, 빨리 뒤로' 를 지킨다. 아래 계산은 받침점이 아래인 기준 */
  var QX = 60, QR = 42, QD = 84, EX = 20, EY = 46, QL = 52, QY = EY;
  function rocker(u) { // u: 가장 먼 점에서부터 돈 각
    var px = QR * Math.sin(u), py = QD + QR * Math.cos(u), b = Math.atan2(px, py), ex = EX * Math.cos(b) + EY * Math.sin(b), ey = EY * Math.cos(b) - EX * Math.sin(b);
    return { px: px, py: py, b: b, ex: ex, ey: ey, sx: ex + Math.sqrt(QL * QL - (ey - QY) * (ey - QY)) };
  }
  var qlo = 1e9, qhi = -1e9; for (var qi = 0; qi < 720; qi++) { var qv = rocker(qi * TAU / 720).sx; qlo = Math.min(qlo, qv); qhi = Math.max(qhi, qv); }
  var QM = (qlo + qhi) / 2;
  add({ id: 'quick_return', name: '급속 귀환 크랭크', movementNo: 100, desc: '크랭크 핀이 흔들리는 팔의 홈을 타고 돌아요. 나아갈 때는 천천히, 돌아올 때는 2배 빠르게 움직여요.',
    transform: recip('quickReturn'),
    motion: function (x, q) { var u = x * sgn(q.in); return { x: rocker(u).sx - QM, phase: u + A0 }; },
    ports: function (s) { return { in: { x: QX, y: 100 }, out: { x: 186, y: 100 + sgn(s) * (QD - QY) } }; },
    draw: function (c) {
      var g = c.g, v = sgn(c.inSig), PY = 100 + v * QD, OY = PY - v * QY, arm, disc, link, bar, block, slide, pin, p2, p3;
      if (v < 0) { K.path(g, 'M8 200V6H74V18H20V200Z', C.steel, { 'stroke-width': 2 }); } else K.path(g, 'M36 200L48 180H72L84 200Z', C.steel, { 'stroke-width': 2 });
      K.stand(g, QX, 100, 200); K.stand(g, 174, OY, 200, 14);
      disc = K.group(g); K.circle(disc, 0, 0, QR + 9, C.redL); K.circle(disc, 0, 0, QR - 11, C.red, { 'stroke-width': 2 }); K.hub(disc, 9);
      arm = K.group(g); K.path(arm, 'M-12 0A12 12 0 0 0 12 0V-32L26 -38A9 9 0 0 0 26 -54L13 -60V-132A13 13 0 0 0 -13 -132ZM-6 -36V-130A6 6 0 0 0 6 -130V-36A6 6 0 0 0 -6 -36Z', C.brass, { 'fill-rule': 'evenodd' }); K.circle(arm, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      slide = K.group(g); K.rect(slide, -6, -10, 12, 20, C.steel, 2, { 'stroke-width': 2 }); pin = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 });
      bar = K.rod(g, { w: 12 }); block = K.group(g); K.rect(block, -11, -13, 22, 26, C.steel, 4); link = K.rod(g, { w: 11, color: C.tealL }); p2 = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 }); p3 = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 }); guide(g, 174, OY);
      return { update: function (t, i, o, s) {
        var q = rocker(s.in * v), x = QX + q.px, y = PY - v * q.py, ex = QX + q.ex, ey = PY - v * q.ey, sx = QX + q.sx;
        K.place(disc, QX, 100, s.in); arm.setAttribute('transform', 'translate(' + QX + ' ' + PY + ') scale(1 ' + v + ') rotate(' + (q.b * 180 / PI).toFixed(2) + ')'); K.place(slide, x, y, v * q.b); K.set(pin, { cx: x.toFixed(2), cy: y.toFixed(2) });
        link(ex, ey, sx, OY); K.place(block, sx, OY); bar(sx, OY, 186 + q.sx - QM, OY); K.set(p2, { cx: ex.toFixed(2), cy: ey.toFixed(2) }); K.set(p3, { cx: sx.toFixed(2), cy: OY });
      } };
    } });
})(window.G507);
