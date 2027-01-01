/* 기계공방 507 — 동력원. 칸 160×200, 바닥(작업대 위) y=200 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI;
  function add(d) { G.registerSource(d); }

  add({ id: 'hand_crank', name: '손 크랭크', signal: { kind: 'rot', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 116, y: 104 } },
    draw: function (c) {
      var g = c.g; K.person(g, 36, 200, C.teal); K.stand(g, 116, 104, 200, 18);
      var w = K.group(g); K.circle(w, 0, 0, 16, C.redL); K.path(w, 'M-7 0L-5 -36H5L7 0Z', C.red); K.hub(w, 8); var knob = K.circle(g, 0, 0, 8, C.wood), arm = K.arm(g, 50, 96, 38);
      return { update: function (t, a, b, s) { var q = s.out - PI / 2, x = 116 + 34 * Math.cos(q), y = 104 + 34 * Math.sin(q); K.place(w, 116, 104, s.out); K.set(knob, { cx: x, cy: y }); arm(x, y); } };
    } });

  add({ id: 'motor', name: '모터', signal: { kind: 'rot', dir: 1, speed: 8, force: 1, axis: 'h' }, ports: { out: { x: 84, y: 104 } },
    draw: function (c) {
      var g = c.g, i; K.path(g, 'M34 178H134L146 200H22Z', C.steelD); K.circle(g, 84, 104, 74, C.red);
      for (i = 0; i < 16; i++) K.path(g, 'M0 -74V-62', 'none', { transform: 'translate(84 104) rotate(' + i * 22.5 + ')', 'stroke-width': 2.5, opacity: 0.55 });
      K.circle(g, 84, 104, 54, C.redL, { 'stroke-width': 2 }); for (i = 0; i < 6; i++) K.circle(g, 84 + 42 * Math.cos(i * PI / 3 + 0.5), 104 + 42 * Math.sin(i * PI / 3 + 0.5), 4, C.steel, { 'stroke-width': 1.5 });
      K.rect(g, 58, 18, 52, 16, C.steelD, 4); K.path(g, 'M60 146l-8 14h9l-5 13 16-18h-9l5-9Z', '#ffe08a', { 'stroke-width': 2 });
      var r = K.group(g); K.circle(r, 0, 0, 22, C.steel); K.path(r, 'M0 -20V-12', 'none', { 'stroke-width': 4 }); K.hub(r, 9); K.rotArrow(g, 84, 104, 36, 150, 100, C.ink);
      return { update: function (t, a, b, s) { K.place(r, 84, 104, s.out); } };
    } });

  /* 줄을 몸 쪽(왼쪽·아래)으로 당긴다 → dir -1 */
  add({ id: 'hand_pull', name: '손으로 당기기', signal: { kind: 'lin', dir: -1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 128, y: 104, link: 'rope' } },
    draw: function (c) {
      var g = c.g; K.person(g, 36, 200, C.teal); K.path(g, 'M62 104Q52 150 66 196q10 6 22 -2q-16 4 -12 -6', 'none', { stroke: C.rope, 'stroke-width': 5 }); K.path(g, 'M62 104H128', 'none', { stroke: C.rope, 'stroke-width': 5 });
      K.arrow(g, 126, 66, 84, 66, C.red); var a1 = K.arm(g, 48, 96, 34), a2 = K.arm(g, 52, 100, 36);
      return { update: function (t, a, b, s) { var u = Math.abs(s.out); function hx(o) { var v = K.mod(u + o, 56); return v < 42 ? 116 - v : 74 + (v - 42) * 3; } a1(hx(28), 104); a2(hx(0), 104); } };
    } });

  add({ id: 'foot_treadle', name: '발판', signal: { kind: 'recip', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 126, y: 104 } },
    draw: function (c) {
      var g = c.g; // 받침점(104,170)을 중심으로 발판과 기둥이 함께 까딱인다: 발끝을 누르면 기둥 위쪽이 오른쪽으로
      K.path(g, 'M104 166L120 200H88Z', C.steelD); var r = K.group(g); K.path(r, 'M-5 0L-4 -72H5L6 0Z', C.steel); K.rect(r, -62, -7, 84, 11, C.wood, 4); K.circle(r, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.rect(g, -2, 150, 34, 12, C.woodD, 3); K.path(g, 'M4 162V200M26 162V200', 'none', { 'stroke-width': 6 });
      var body = K.group(g, 14, 212); K.rect(body, -21, -124, 42, 62, C.teal, 13); K.circle(body, 0, -146, 22, C.skin); K.path(body, 'M-22 -148C-24 -176 24 -176 22 -148C12 -158 -8 -160 -22 -148Z', '#4b3528'); K.circle(body, -4, -143, 2.2, C.ink, { stroke: 'none' }); K.circle(body, 11, -143, 2.2, C.ink, { stroke: 'none' }); K.path(body, 'M-2 -134q5 5 10 0', 'none', { 'stroke-width': 2 });
      var leg = K.path(g, '', 'none', { 'stroke-width': 13 }), foot = K.path(g, '', 'none', { stroke: C.red, 'stroke-width': 10 }), bar = K.rod(g, { w: 12 });
      return { update: function (t, a, b, s) {
        var q = Math.asin(K.clamp(s.out / 66, -1, 1)), cx = Math.cos(q), sx = Math.sin(q), fx = 104 - 48 * cx + 12 * sx, fy = 170 - 48 * sx - 14 * cx; K.place(r, 104, 170, q);
        leg.setAttribute('d', 'M20 148L' + (56) + ' ' + (122 + (fy - 156) * 0.3).toFixed(1) + 'L' + fx.toFixed(1) + ' ' + fy.toFixed(1)); foot.setAttribute('d', 'M' + fx.toFixed(1) + ' ' + fy.toFixed(1) + 'l' + (17 * cx).toFixed(1) + ' ' + (17 * sx).toFixed(1)); bar(104 + s.out, 104, 126 + s.out, 104);
      } };
    } });

  /* 추가 내려가면 줄이 왼쪽(몸 쪽)으로 끌려온다 → dir -1 */
  add({ id: 'weight', name: '무거운 추', signal: { kind: 'lin', dir: -1, speed: 1, force: 2, axis: 'h' }, ports: { out: { x: 124, y: 46, link: 'rope' } },
    draw: function (c) {
      var g = c.g; K.rect(g, 10, 4, 12, 196, C.wood, 2); K.rect(g, 4, 2, 84, 12, C.wood, 3); K.path(g, 'M68 14V66', 'none', { 'stroke-width': 8 });
      var p = K.pulley(g, { x: 68, y: 68, r: 20 }), rp = K.rope(g), w = K.group(g); K.path(w, 'M-5 0a8 8 0 1 1 10 0M-16 8H16L24 52H-24Z', C.steelD); K.label(w, 0, 38, '추');
      return { update: function (t, a, b, s) { var y = 76 + Math.min(Math.abs(s.out), 64); p.turn(s.out / 20); rp('M124 46H68A22 22 0 0 0 46 68V' + y); K.place(w, 46, y + 8); } };
    } });

  add({ id: 'river', name: '강물', signal: { kind: 'flow', dir: 1, speed: 1, force: 6, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g, i, w = []; K.path(g, 'M4 200V86Q40 76 78 88L104 92V116L96 200Z', C.water); K.path(g, 'M4 200V150Q30 140 52 158T98 180V200Z', C.stone); K.circle(g, 26, 64, 20, '#7fb069'); K.rect(g, 22, 76, 8, 20, C.woodD); K.circle(g, 52, 72, 13, '#8fbf78');
      for (i = 0; i < 3; i++) w.push(K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 })); K.rect(g, 96, 84, 14, 116, C.stoneD, 2); var fl = K.pipe(g, 'M98 104H134', { w: 24 });
      return { update: function (t, a, b, s) { fl(s.out); w.forEach(function (n, i) { var x = 8 + K.mod(s.out * 0.7 + i * 27, 66); n.setAttribute('d', 'M' + x.toFixed(1) + ' ' + (100 + i * 14) + 'q7 -6 14 0'); }); } };
    } });

  function flames(g, x, y, k) { var f = [0, 1, 2].map(function (i) { return K.path(g, 'M0 0C-18 -14 -14 -34 -2 -58C2 -42 18 -36 14 -14C12 -4 6 0 0 0Z', i === 1 ? '#ffd24d' : C.fire, { 'stroke-width': 2 }); });
    return function (t) { f.forEach(function (n, i) { n.setAttribute('transform', 'translate(' + (x + (i - 1) * 24 * k) + ' ' + y + ') scale(' + k + ' ' + (k * (1 + 0.16 * Math.sin(t * 9 + i * 2))).toFixed(3) + ')'); }); }; }
  add({ id: 'fire', name: '불', signal: { kind: 'heat', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g; K.path(g, 'M14 200V70Q66 30 118 70V200Z', '#c77b5c'); K.path(g, 'M14 100H118M14 130H118M40 70V100M84 100V130', 'none', { 'stroke-width': 1.5, opacity: 0.45 }); K.path(g, 'M32 188V112Q66 84 100 112V188Z', '#3a2a26');
      var fl = flames(g, 66, 180, 1); K.path(g, 'M40 186L92 176M42 176L94 187', 'none', { stroke: C.woodD, 'stroke-width': 9 }); var p = K.pipe(g, 'M112 104H134', { fluid: C.fire, mark: '#ffe08a' });
      return { update: function (t, a, b, s) { fl(t); p(s.out); } };
    } });

  add({ id: 'steam_supply', name: '증기 탱크', signal: { kind: 'steam', dir: 1, speed: 1, force: 4, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g, i; K.path(g, 'M26 180V200M98 180V200', 'none', { 'stroke-width': 11 }); K.rect(g, 12, 42, 100, 144, C.steel, 34); K.path(g, 'M12 76H112M12 152H112', 'none', { 'stroke-width': 2 }); for (i = 0; i < 6; i++) { K.circle(g, 20 + i * 17, 82, 2, C.ink); K.circle(g, 20 + i * 17, 146, 2, C.ink); }
      K.circle(g, 56, 114, 23, '#fff'); var n = K.path(g, 'M0 0V-17', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.rect(g, 52, 22, 16, 22, C.brass, 3); var puff = K.particles(g, 4, '#fff', 8, function (u, i) { return [60 + (i - 1.5) * 12 * u, 18 - 22 * u]; }, 0.7), p = K.pipe(g, 'M108 104H134', { fluid: C.steam, mark: C.steelD });
      return { update: function (t, a, b, s) { K.place(n, 56, 114, 0.9 + 0.06 * Math.sin(t * 11)); puff(t, s.mode === 'run'); p(s.out); } };
    } });

  add({ id: 'windmill', name: '풍차', signal: { kind: 'rot', dir: 1, speed: 2, force: 2, axis: 'h' }, ports: { out: { x: 80, y: 88 } },
    draw: function (c) {
      var g = c.g, i, w; K.path(g, 'M62 74L44 200H116L98 74Q80 52 62 74Z', '#f6e3c4'); K.rect(g, 70, 164, 20, 36, C.woodD, 2); K.rect(g, 72, 124, 16, 18, '#9fd2ee', 2); w = K.group(g);
      for (i = 0; i < 4; i++) { var b = K.group(w); b.setAttribute('transform', 'rotate(' + (i * 90 + 20) + ')'); K.path(b, 'M4 -12L22 -20V-78H4Z', C.paper, { 'stroke-width': 2 }); K.path(b, 'M4 -34H22M4 -49H22M4 -64H22', 'none', { 'stroke-width': 1.5 }); K.path(b, 'M0 0V-80', 'none', { stroke: C.woodD, 'stroke-width': 6 }); }
      K.circle(w, 0, 0, 13, C.red); K.hub(w, 7);
      return { update: function (t, a, b, s) { K.place(w, 80, 88, s.out); } };
    } });
})(window.G507);
