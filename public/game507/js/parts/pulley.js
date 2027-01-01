/* 기계공방 507 — 도르래·드럼 부품 묶음
 * 줄은 당길 수만 있으므로, 들어오는 직선 운동의 방향(dir)에 따라 그림의 배치를 바꾼다.
 *   dir -1: 왼쪽에서 줄을 당긴다(손으로 당기기·추)   dir +1: 왼쪽에서 막대가 밀고 들어온다 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, LIN = ['lin'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = 'pulley'; d.accepts = d.accepts || LIN; G.registerPart(d); }
  function dirOf(s) { return s && s.dir > 0 ? 1 : -1; }
  function drawDir(c) { return c.icon ? -1 : dirOf(c.inSig); }
  function r1(v) { return Math.round(v * 10) / 10; }
  // 무늬가 있는 줄. 경로는 '줄에 붙어 움직이지 않는 끝'에서 시작해야 무늬가 줄과 함께 움직인다
  function cord(p) {
    var a = K.path(p, '', 'none', { stroke: C.ink, 'stroke-width': 7.5 }), b = K.path(p, '', 'none', { stroke: C.rope, 'stroke-width': 5 }), m = K.path(p, '', 'none', { stroke: '#f3dcb6', 'stroke-width': 2.4, 'stroke-dasharray': '7 11', 'stroke-linecap': 'butt' });
    return function (d) { a.setAttribute('d', d); b.setAttribute('d', d); m.setAttribute('d', d); };
  }
  // 좌우를 뒤집은 그룹
  function mirror(g) { var q = K.group(g); q.setAttribute('transform', 'translate(200 0) scale(-1 1)'); return q; }
  function rail(g, x1, x2, y) { [x1 + 8, x2 - 8].forEach(function (x) { K.path(g, 'M' + x + ' ' + y + 'V200', 'none', { 'stroke-width': 7 }); K.path(g, 'M' + x + ' ' + y + 'V199', 'none', { stroke: C.steelD, 'stroke-width': 3 }); }); K.rect(g, x1, y, x2 - x1, 8, C.steelD, 2, { 'stroke-width': 2 }); }
  function roller(g, x, y) { K.circle(g, x, y, 6, C.steel, { 'stroke-width': 2 }); K.circle(g, x, y, 1.6, C.ink, { stroke: 'none' }); }
  // 줄의 자유로운 끝: 높이 T 의 가로줄이 왼쪽 모서리 도르래를 돌아 (10, y) 로 나간다
  function tail(T, y) { return 'H26A8 8 0 0 0 18 ' + (T + 8) + 'V' + (y - 8) + 'A8 8 0 0 1 10 ' + y; }
  function tailRollers(g, T, y) { K.path(g, 'M26 ' + (T + 8) + 'V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M26 ' + (T + 8) + 'V199', 'none', { stroke: C.steel, 'stroke-width': 5 }); K.path(g, 'M10 ' + (y - 8) + 'H26', 'none', { 'stroke-width': 5 }); roller(g, 26, T + 8); roller(g, 10, y - 8); }

  /* ---------- 고정 도르래: 줄이 바퀴를 반 바퀴 감아 방향만 바뀐다 ---------- */
  var FX = 72;
  add({ id: 'fixed_pulley', name: '고정 도르래', movementNo: 12, desc: '제자리에 고정된 바퀴에 줄을 걸어요. 힘은 그대로이고, 당기는 방향만 반대로 바꿔 줘요.',
    transform: function (s) { return sig(s, { dir: -s.dir }); }, maxIn: FX,
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 176, y: 106 } } : { in: { x: 24, y: 104 }, out: { x: 190, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var d = drawDir(c), g = d < 0 ? c.g : mirror(c.g), yr = d < 0 ? 104 : 100, yb = d < 0 ? 106 : 104, X = 146, Y = 62, R = 26;
      K.stand(g, X, Y, 200, 16); rail(g, 32, 136, 118); tailRollers(g, Y - R, yr);
      var bar = K.rod(g, { w: 12 }), p = K.pulley(g, { x: X, y: Y, r: R }), line = cord(g), sled = K.group(g);
      K.rect(sled, -9, 82, 18, 36, C.redL, 4); K.circle(sled, 0, 88, 3.5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var u0 = d < 0 ? 0 : FX, u = d < 0 ? -s.in : FX - s.in, x = 46 + u; if (c.icon) u = u0 = 0, x = 62;
        K.place(sled, x, 0); bar(x, yb, 176 + u - u0, yb); p.turn(-u / R);
        line('M' + r1(x) + ' ' + (Y + R) + 'H' + X + 'A' + R + ' ' + R + ' 0 0 0 ' + X + ' ' + (Y - R) + tail(Y - R, yr));
      } };
    } });

  /* ---------- 움직도르래: 바퀴가 짐과 함께 움직인다. 줄 두 가닥이 나누어 당긴다 ---------- */
  add({ id: 'movable_pulley', name: '움직도르래', movementNo: 13, desc: '바퀴가 짐과 함께 움직여요. 줄 두 가닥이 짐을 나누어 당겨서 힘이 2배가 되고, 짐은 줄의 절반 빠르기로 움직여요.',
    transform: function (s) { return sig(s, { speed: s.speed / 2, force: s.force * 2 }); }, maxIn: 88,
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 186, y: 100, link: 'rope' } } : { in: { x: 20, y: 124 }, out: { x: 180, y: 82 } }; },
    draw: function (c) {
      var g = c.g, d = drawDir(c), R = 22, Y = 82, p, line, cart, out, bar, lug;
      if (d < 0) {
        rail(g, 42, 190, 150); K.stand(g, 24, 46, 200, 12); K.rect(g, 14, 50, 20, 20, C.red, 3); // 줄의 한쪽 끝은 기둥에 묶여 있다
        out = cord(g); cart = K.group(g); K.path(cart, 'M-12 -4L-22 54H46V10L10 -12Z', C.teal); K.circle(cart, -8, 60, 7, C.steel, { 'stroke-width': 2 }); K.circle(cart, 32, 60, 7, C.steel, { 'stroke-width': 2 }); K.circle(cart, 46, 18, 5, C.paper, { 'stroke-width': 2 });
        p = K.pulley(g, { x: 0, y: Y, r: R }); line = cord(g); K.circle(g, 26, 60, 4.5, C.paper, { 'stroke-width': 2 });
        return { update: function (t, a, b, s) {
          var x = 124 + s.in / 2; K.place(cart, x, Y); K.place(p.g, x, Y, -s.in / 2 / R);
          line('M26 60H' + r1(x) + 'A' + R + ' ' + R + ' 0 0 1 ' + r1(x) + ' 104H10'); out('M' + r1(x + 48) + ' 100H190');
        } };
      }
      K.stand(g, 182, 46, 200, 12); K.rect(g, 172, 50, 20, 20, C.red, 3); K.stand(g, 30, 124, 200, 12);
      bar = K.rod(g, { w: 12 }); out = K.rod(g, { w: 12, color: C.tealL }); p = K.pulley(g, { x: 0, y: Y, r: R }); line = cord(g); lug = K.group(g); K.rect(lug, -7, 97, 14, 35, C.redL, 3); K.circle(lug, 0, 104, 3.5, C.paper, { 'stroke-width': 2 });
      K.circle(g, 174, 60, 4.5, C.paper, { 'stroke-width': 2 }); K.rect(g, 22, 114, 16, 20, C.steelD, 3, { 'stroke-width': 2 });
      var hub = K.circle(g, 0, Y, 7, C.tealL, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var x = 42 + s.in / 2, f = 84 + s.in; K.place(p.g, x, Y, s.in / 2 / R); K.set(hub, { cx: r1(x) }); K.place(lug, f, 0); bar(20 + s.in, 124, f, 124); out(x, Y, 180 + s.in / 2, Y);
        line('M174 60H' + r1(x) + 'A' + R + ' ' + R + ' 0 0 0 ' + r1(x) + ' 104H' + r1(f));
      } };
    } });

  /* ---------- 복활차: 고정 블록과 움직이는 블록 사이를 줄 4가닥이 오간다 ---------- */
  var BF = [28, 14], BM = [21, 8], BX = 156, BY = 62; // 고정/움직 블록의 바퀴 반지름
  function reeve(xm, k) { // 고정 블록의 고리(매인 끝)에서 시작해 자유로운 끝으로
    var w = k > 0 ? 0 : 1;
    function A(r, x, y) { return 'A' + r + ' ' + r + ' 0 0 ' + w + ' ' + x + ' ' + y; }
    return 'M' + BX + ' ' + BY + 'L' + xm + ' ' + (BY - 8 * k) + A(8, xm, BY + 8 * k) + 'L' + BX + ' ' + (BY + 14 * k) + A(14, BX, BY - 14 * k) + 'L' + xm + ' ' + (BY - 21 * k) + A(21, xm, BY + 21 * k) + 'L' + BX + ' ' + (BY + 28 * k) + A(28, BX, BY - 28 * k);
  }
  add({ id: 'block_tackle', name: '복활차', movementNo: 14, desc: '고정 도르래와 움직도르래를 여러 개 묶었어요. 줄 네 가닥이 함께 당겨 힘이 4배! 대신 4배 느리고 방향은 반대예요.',
    transform: function (s) { return sig(s, { dir: -s.dir, speed: s.speed / 4, force: s.force * 4 }); },
    maxIn: function (s) { return dirOf(s) < 0 ? 148 : 104; },
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 176, y: 106 } } : { in: { x: 20, y: 110 }, out: { x: 192, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var d = drawDir(c), g = d < 0 ? c.g : mirror(c.g), k = d < 0 ? 1 : -1, bar, sled, out;
      K.stand(g, BX, BY, 200, 18); rail(g, 30, 140, 118);
      if (d < 0) tailRollers(g, BY - 28, 104);
      bar = K.rod(g, { w: 12 });
      var f1 = K.pulley(g, { x: BX, y: BY, r: BF[0] }), f2 = K.pulley(g, { x: BX, y: BY, r: BF[1], fill: C.redL, dark: C.red });
      if (d > 0) { K.path(g, 'M22 70V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M22 70V199', 'none', { stroke: C.steel, 'stroke-width': 5 }); K.path(g, 'M8 92H22', 'none', { 'stroke-width': 5 }); roller(g, 22, 70); roller(g, 8, 92); out = cord(g); } // 나가는 줄의 안내 도르래
      sled = K.group(g); if (d < 0) { K.path(sled, 'M-8 0L-10 56H10L8 0Z', C.teal); }
      var m1 = K.pulley(g, { x: 0, y: BY, r: BM[0], fill: C.tealL, dark: C.teal }), m2 = K.pulley(g, { x: 0, y: BY, r: BM[1], fill: C.redL, dark: C.red }), line = cord(g), lug = K.group(g);
      if (d > 0) { K.rect(lug, -7, 84, 14, 34, C.redL, 3); K.circle(lug, 0, 90, 3.5, C.paper, { 'stroke-width': 2 }); }
      K.circle(g, BX, BY, 4, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var m = d < 0 ? -s.in / 4 : s.in / 4, xm = r1((d < 0 ? 52 : 54) + (c.icon ? 8 : m)), q = -k * m / 7, fx;
        f1.turn(4 * -k * m / 28); f2.turn(q); K.place(m1.g, xm, BY, q); K.place(m2.g, xm, BY, -k * m / 8); K.place(sled, xm, BY);
        if (d < 0) { bar(xm, 106, 176 + m, 106); line(reeve(xm, k) + tail(BY - 28, 104)); }
        else { fx = 130 - s.in; K.place(lug, fx, 0); bar(fx, 110, 180 - s.in, 110); line(reeve(xm, k) + 'H' + r1(fx)); out('M' + xm + ' ' + BY + 'H22A8 8 0 0 0 14 70V92A8 8 0 0 1 6 100'); }
      } };
    } });

  /* ---------- 드럼과 밧줄: 돌면 밧줄이 감긴다 ---------- */
  var DR = 24;
  add({ id: 'winch_drum', name: '드럼과 밧줄', movementNo: 134, accepts: ['rot', 'interm', 'osc'], desc: '둥근 통(드럼)이 돌면서 밧줄을 감아요. 회전을 잡아당기는 직선 운동으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h' }); },
    motion: function (x) { return x * DR; },
    maxIn: function (s) { return dirOf(s) > 0 ? 66 / DR : 104 / DR; },
    ports: function (s) { return dirOf(s) > 0 ? { in: { x: 38, y: 92 }, out: { x: 178, y: 72 } } : { in: { x: 52, y: 124 }, out: { x: 186, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var g = c.g, d = dirOf(c.inSig), X = d > 0 ? 38 : 52, Y = d > 0 ? 92 : 124, i, bar, sled, p, line, drum;
      K.stand(g, X, Y, 200, 18); if (d > 0) { K.stand(g, 158, 102, 200, 14); K.stand(g, 176, 72, 200, 10); bar = K.rod(g, { w: 12 }); p = K.pulley(g, { x: 158, y: 102, r: 14, fill: C.steel, dark: C.steelD }); }
      drum = K.group(g); K.circle(drum, 0, 0, DR + 9, C.woodD); K.circle(drum, 0, 0, DR + 4, C.rope, { 'stroke-width': 2 }); K.circle(drum, 0, 0, DR, 'none', { stroke: '#f3dcb6', 'stroke-width': 2.4, 'stroke-dasharray': '7 11' });
      line = cord(g); var face = K.group(g); K.circle(face, 0, 0, DR - 5, C.wood, { 'stroke-width': 2 });
      for (i = 0; i < 4; i++) K.circle(face, 11.5 * Math.cos(i * TAU / 4 + PI / 4), 11.5 * Math.sin(i * TAU / 4 + PI / 4), 3, C.hole, { 'stroke-width': 1.5 }); K.hub(face, 6);
      if (d > 0) { sled = K.group(g); K.rect(sled, -8, 64, 16, 30, C.redL, 3); K.circle(sled, 0, 88, 3.5, C.paper, { 'stroke-width': 2 }); K.rect(g, 168, 62, 16, 20, C.steelD, 3, { 'stroke-width': 2 }); }
      return { update: function (t, a, b, s) {
        var x = s.in * DR; K.place(drum, X, Y, s.in); K.place(face, X, Y, s.in);
        // 시계 방향: 아래쪽으로 감기며, 오른쪽 도르래를 돌아온 줄이 붉은 물림쇠를 오른쪽으로 끈다
        if (d > 0) { var k = 80 + x; K.place(sled, k, 0); bar(k, 72, 178 + x, 72); p.turn(x / 14); line('M' + r1(k) + ' 88H158A14 14 0 0 1 158 116H' + X); }
        else line('M' + r1(190 + x + 110) + ' 100H190H' + X); // 반시계 방향: 위쪽으로 감기며 줄을 왼쪽으로 당긴다
      } };
    } });
})(window.G507);
