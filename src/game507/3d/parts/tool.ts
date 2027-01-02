// 지레·링크 묶음: 직선·왕복 → 직선·왕복 (2D: public/game507/js/parts/tool.js)
import * as THREE from 'three';
import { B, C, clamp, grp, link, M, type P2, pin, plate, sign, T, U } from '../kit';
import { bushing } from '../shared';
import type { Ctx, Model, ModelMap } from '../types';

/** 직선 운동은 한쪽으로 기울인 자세에서 시작해 반대쪽까지 쓴다. 왕복은 가운데에서 시작 */
const start = (c: Ctx, half: number): number => (c.inSig.kind === 'lin' ? -half * (c.inSig.dir < 0 ? -1 : 1) : 0);

const hole = (s: THREE.Shape, x: number, y: number, w: number, h: number): void => {
  const p = new THREE.Path();
  const r = Math.min(w, h) / 2;
  if (h > w) { p.absarc(x, y + h / 2 - r, r, 0, Math.PI, false); p.absarc(x, y - h / 2 + r, r, Math.PI, 2 * Math.PI, false); } else { p.absarc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2, false); p.absarc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5, false); }
  p.closePath();
  s.holes.push(p);
};

const TL = 55; const TH = 17.45; const TX = 28;
const bend = (x: number): { h: number; d: number } => { const h = TH * (1 - clamp((x + TX) / (2 * TX))); return { h, d: 2 * (TL - Math.sqrt(TL * TL - h * h)) }; };

export default {
  lever: {
    build(c): Model {
      const g = grp();
      const L1 = 57; const L2 = 19;
      const x0 = start(c, 30);
      const PX = 78 * U;
      const PY = L1 * U;
      const sh = new THREE.Shape();
      sh.absarc(0, 30 * U, 0.12, 0, Math.PI, false); sh.lineTo(-0.14, 0); sh.absarc(0, -76 * U, 0.12, Math.PI, 2 * Math.PI, false); sh.lineTo(0.14, 0); sh.closePath();
      hole(sh, 0, -62 * U, 0.125, 0.34); hole(sh, 0, 21 * U, 0.125, 0.22);
      const lev = grp(g, PX, PY);
      lev.add(plate(sh, 0.12, M.wood()), C('z', 0.11, 0.2, M.red()), C('z', 0.05, 0.5, M.steelD()));
      const a = C('x', 0.055, 1, M.steel(), 0, 0, 0.12);
      const b = C('x', 0.055, 1, M.teal(), 0, PY + L2 * U, 0.12);
      const p1 = pin(0, 0, 0.06, 0.055, 0.3);
      const p2 = pin(0, PY + L2 * U, 0.06, 0.055, 0.3);
      g.add(a, b, p1, p2);
      for (const z of [-0.2]) c.stand(PX, PY, z);
      // 받침은 지레 머리(≤ 1.23)와 포트 이음쇠가 가장 들어오는 자리(≥ 1.6) 사이에만 둔다. 들어오는 쪽은 이음쇠가 지나다니므로 비운다
      bushing(g, c, 122 * U, PY + L2 * U, 0.12); // 아래 핀(≤ 1.41)이 받침 다리에 닿지 않는 자리
      const len = (m: THREE.Mesh, x1: number, x2: number): void => { m.scale.x = x2 - x1; m.position.x = (x1 + x2) / 2; };
      return {
        group: g, out: [156 * U, PY + L2 * U, 0.12], back: 0.28,
        update(_t, s) {
          const x = x0 + s.in;
          lev.rotation.z = Math.atan(x / L1);
          p1.position.x = PX + x * U;
          p2.position.x = PX - (x / 3) * U;
          len(a, s.in * U, PX + x * U);
          len(b, PX - (x / 3) * U, (156 - s.in / 3) * U);
          a.position.z = 0.12;
        }
      };
    }
  },
  bell_crank: {
    build(c): Model { // ㄱ자 지레
      const g = grp();
      const BA = 54;
      const v = c.inSig.axis === 'v';
      const x0 = start(c, 28);
      const arm = (pts: P2[]): THREE.Shape => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath(); return s; };
      const A = BA * U;
      const w = 0.11;
      const e = 0.15;
      const cr = grp(g, v ? A : 102 * U - A, v ? -A : A);
      const sh = v ? arm([[w, w - 0.02], [w, A + e], [-w, A + e], [-w, w], [-A - e, w], [-A - e, -w], [w, -w]]) : arm([[-w, w], [-w, -A - e], [w, -A - e], [w, -w], [A + e, -w], [A + e, w]]);
      hole(sh, v ? -A : A, 0, 0.26, 0.12); hole(sh, 0, v ? A : -A, 0.12, 0.26);
      cr.add(plate(sh, 0.12, M.brass()), C('z', 0.1, 0.2, M.red()), C('z', 0.05, 0.46, M.steelD()));
      const h = C('x', 0.055, 1, v ? M.teal() : M.steel());
      const u = C('y', 0.055, 1, v ? M.steel() : M.teal());
      const p1 = pin(0, 0, 0.06, 0.055, 0.3);
      const p2 = pin(0, 0, 0.06, 0.055, 0.3);
      g.add(h, u, p1, p2);
      c.stand(cr.position.x, cr.position.y, -0.2);
      const lx = (x1: number, x2: number, y: number): void => { h.scale.x = x2 - x1; h.position.set((x1 + x2) / 2, y, 0.12); };
      const ly = (y1: number, y2: number, x: number): void => { u.scale.y = y2 - y1; u.position.set(x, (y1 + y2) / 2, 0.12); };
      // 나가는 포트의 이음쇠가 오가는 거리(앞·뒤). 받침은 그 바깥에 둔다
      const lin = c.inSig.kind === 'lin';
      const fwd = lin ? (c.inSig.dir < 0 ? 0 : 56 * U) : 28 * U;
      const bwd = lin ? (c.inSig.dir < 0 ? 56 * U : 0) : 28 * U;
      if (v) {
        const OX = 1.42 + 0.34 + bwd;
        bushing(g, c, 1.42, 0, 0.12);
        return { group: g, out: [OX, 0, 0.12], update(_t, s) { const x = (x0 + s.in) * U; cr.rotation.z = -Math.atan(x / A); p1.position.y = x; p2.position.set(A + x, 0, 0.06); ly(s.in * U, x, 0); lx(A + x, OX + s.in * U, 0); } };
      }
      const X = 102 * U;
      const down = 0.9 + fwd; // 세로 막대는 팔 끝에서 아래로 내려간다
      g.add(T('y', 0.06, 0.16, 0.16, M.iron(), X, 0, 0.12));
      c.stand(X + 0.18, 0, 0.12, 'leg', 0.1);
      return {
        group: g, out: [X, A - down, 0.12],
        update(_t, s) { const x = (x0 + s.in) * U; const y0 = x0 * U; cr.rotation.z = Math.atan(x / A); p1.position.set(X - A + x, 0, 0.06); p2.position.set(X, A + x, 0.06); lx(s.in * U, X - A + x, 0); ly(A - down + x - y0, A + x, X); }
      };
    }
  },
  toggle_joint: {
    build(c): Model { // 비스듬한 홈판이 무릎을 들어 올려 두 팔을 편다
      const g = grp();
      const x0 = start(c, TX);
      const AX = 23 * U; // 왼쪽 팔의 고정점
      const Y = 36 * U;
      const sh = new THREE.Shape();
      sh.moveTo(-46 * U, 21 * U); sh.lineTo(46 * U, -7 * U); sh.lineTo(46 * U, -50 * U); sh.lineTo(-46 * U, -50 * U); sh.closePath();
      const sl = new THREE.Path();
      const an = Math.atan2(-TH, 2 * TX);
      const r = 0.085;
      sl.absarc(TX * U, -TH * U, r, an - Math.PI / 2, an + Math.PI / 2, false); sl.absarc(-TX * U, 0, r, an + Math.PI / 2, an + Math.PI * 1.5, false); sl.closePath();
      sh.holes.push(sl);
      const pl = grp(g, 0, Y, -0.12);
      pl.add(plate(sh, 0.08, M.red()));
      const l1 = link(TL * U, 0.17, 0.08, M.brass(), 0.05);
      const l2 = link(TL * U, 0.17, 0.08, M.brassD(), 0.14);
      const knee = pin(0, 0, 0, 0.075, 0.42, M.steelD());
      const head = grp(g, 0, Y, 0.05);
      // 머리 블록은 홈판(뒤)과 오른팔(앞) 사이에만 있고, 가장 나와도 받침(1.77~)에 닿지 않는다
      head.add(B(0.24, 0.38, 0.16, M.teal(), -0.03, 0, -0.04), pin(0, 0, 0.06, 0.06, 0.26), C('x', 0.075, 0.63, M.teal(), 0.365));
      const inb = C('x', 0.055, 1, M.steel(), 0, 0, -0.12);
      // 왼쪽 팔의 고정 블록: 홈판이 그 뒤로 지나가므로, 뒤 기둥에서 홈판 위를 넘어 온 팔에 매단다
      g.add(l1.o, l2.o, knee, inb, B(0.24, 0.56, 0.07, M.iron(), AX - 0.04, Y + 0.13, -0.035), pin(AX, Y, 0.03, 0.06, 0.2), B(0.16, 0.1, 0.46, M.iron(), AX - 0.05, Y + 0.38, -0.15), B(2, 0.08, 0.3, M.iron(), 1.05, -0.2, -0.12));
      c.stand(AX - 0.05, Y + 0.38, -0.3, 'leg', 0.16); c.stand(0.5, -0.22, -0.12, 'leg', 0.1); c.stand(1.9, -0.22, -0.12, 'leg', 0.1);
      bushing(g, c, 186 * U - 0.28, Y, 0.05, 0.085); // 홈판의 오른쪽 끝(≤ 1.90)이 닿지 않는 자리
      const tag = sign('×10', 0.5, 0.26, '#fffdf7', '#c93a2b');
      tag.position.set(1.1, Y + 0.48, 0.05); g.add(tag);
      return {
        group: g, out: [186 * U, Y, 0.05], back: 0.3,
        update(_t, s) {
          const x = x0 + s.in;
          const b = bend(x);
          const sx = 23 + 2 * TL - b.d;
          const kx = (23 + sx) / 2;
          pl.position.x = (kx + clamp(x, -TX, TX)) * U;
          inb.scale.x = (kx + x - 46 + 4 - s.in) * U; inb.position.x = ((kx + x - 42 + s.in) / 2) * U;
          const k: P2 = [kx * U, Y - b.h * U];
          l1.set([AX, Y], k); l2.set(k, [sx * U, Y]);
          knee.position.set(k[0], k[1], 0);
          head.position.x = sx * U;
        }
      };
    }
  }
} satisfies ModelMap;
