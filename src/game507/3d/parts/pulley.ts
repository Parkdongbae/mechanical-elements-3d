// 도르래·드럼 묶음 (2D: public/game507/js/parts/pulley.js). 줄은 당길 수만 있으므로 들어오는 방향(dir)에 따라 배치가 바뀐다
import type * as THREE from 'three';
import { B, C, clamp, grp, M, Rope, sheave, T, TAU, U } from '../kit';
import { PxPath } from '../shared';
import type { Ctx, Model, ModelMap } from '../types';

const neg = (c: Ctx): boolean => c.thumb || c.inSig.dir < 0;
/** 미끄럼 레일(px) */
function rail(g: THREE.Group, c: Ctx, p: PxPath, x1: number, x2: number, y: number): void {
  const a = p.at(x1, y);
  const b = p.at(x2, y);
  g.add(B(Math.abs(b.x - a.x), 0.08, 0.26, M.iron(), (a.x + b.x) / 2, a.y - 0.05));
  for (const x of [x1 + 8, x2 - 8]) c.stand(p.at(x, y).x, a.y - 0.08, 0, 'leg', 0.09);
}
/** 높이 T 의 가로줄이 모서리 도르래 둘을 돌아 (10, y) 로 나간다 */
const tail = (p: PxPath, T0: number, y: number, z = 0): PxPath => p.arc(26, T0 + 8, 8, -90, -180, z).arc(10, y - 8, 8, 0, 90, 0);
function rollers(g: THREE.Group, c: Ctx, p: PxPath, T0: number, y: number): void {
  for (const q of [p.at(26, T0 + 8), p.at(10, y - 8)]) { const s = sheave(0.07, M.steel(), 0.12); s.position.copy(q); g.add(s, C('z', 0.03, 0.12, M.steelD(), q.x, q.y, -0.13)); }
  const a = p.at(26, T0 + 8);
  const b = p.at(10, y - 8);
  c.stand(a.x, a.y, -0.16, 'leg', 0.09);
  g.add(B(Math.abs(a.x - b.x) + 0.1, 0.06, 0.05, M.iron(), (a.x + b.x) / 2, b.y, -0.14));
}
const at = (g: THREE.Object3D, v: THREE.Vector3): void => { g.position.copy(v); };
const wheelAt = (g: THREE.Group, c: Ctx, p: PxPath, x: number, y: number, r: number, m = M.brass(), z = 0): THREE.Group => { const s = sheave(r * U, m); at(s, p.at(x, y, z)); g.add(s, C('z', 0.05, 0.4, M.steelD(), p.at(x, y).x, p.at(x, y).y, -0.1)); c.stand(p.at(x, y).x, p.at(x, y).y, -0.26); return s; };

export default {
  fixed_pulley: {
    build(c): Model {
      const g = grp();
      const d = neg(c);
      const R = 26; const X = 146; const Y = 62;
      const o: [number, number] = d ? [10, 104] : [24, 104];
      const yb = d ? 106 : 104;
      const yr = d ? 104 : 100;
      const p = new PxPath(o[0], o[1], !d);
      const s0 = d ? 1 : -1;
      rail(g, c, p, 32, 136, 118);
      rollers(g, c, p, Y - R, yr);
      const w = wheelAt(g, c, p, X, Y, R);
      const rope = new Rope();
      const sled = grp(g);
      sled.add(B(0.16, 0.4, 0.2, M.red(), 0, (o[1] - 102) * U), C('x', 0.055, 1.62, M.steel(), s0 * 0.82, (o[1] - yb) * U)); // 위 끝 86px: 가장 가까이 가도 바퀴 테두리 아래를 지난다
      g.add(rope.group);
      return {
        group: g, out: d ? [166 * U, -2 * U, 0] : [166 * U, 4 * U, 0], ropeIn: d, ropeOut: !d,
        update(_t, s) {
          const u = d ? -s.in : 72 - s.in;
          const x = 46 + clamp(u, 0, 90);
          sled.position.x = p.at(x, 0).x;
          w.rotation.z = (s0 * u) / R;
          rope.set(tail(new PxPath(o[0], o[1], !d).to(x, Y + R).arc(X, Y, R, 90, -90), Y - R, yr).pts);
        }
      };
    }
  },
  movable_pulley: {
    build(c): Model {
      const g = grp();
      const R = 22;
      const Y = 82;
      const rope = new Rope();
      if (neg(c)) { // 왼쪽에서 줄을 당긴다: 바퀴를 단 수레가 왼쪽으로 끌려온다
        const p = new PxPath(10, 104);
        rail(g, c, p, 42, 190, 150);
        const post = p.at(24, 60);
        g.add(B(0.2, 0.28, 0.38, M.red(), post.x, post.y, -0.07)); // 기둥은 뒤로 비켜 세운다: 아래 줄이 그 앞을 지나간다
        c.stand(post.x, post.y, -0.18, 'leg', 0.12);
        const cart = grp(g, 0, p.at(0, Y).y);
        cart.add(B(0.76, 0.1, 0.34, M.teal(), 0.15, -0.68), B(0.12, 0.7, 0.08, M.teal(), 0, -0.33, -0.16), B(0.12, 0.7, 0.08, M.teal(), 0, -0.33, 0.16), B(0.1, 0.5, 0.2, M.teal(), 0.55, -0.42), C('z', 0.045, 0.44, M.steelD()));
        for (const x of [-0.1, 0.42]) for (const z of [-0.14, 0.14]) cart.add(C('z', 0.085, 0.05, M.steelD(), x, -0.76, z));
        const w = sheave(R * U, M.brass());
        cart.add(w);
        const out = new Rope();
        g.add(rope.group, out.group);
        return {
          group: g, out: [176 * U, 4 * U, 0], ropeIn: true, ropeOut: true,
          update(_t, s) {
            const x = 124 + s.in / 2;
            cart.position.x = p.at(x, 0).x;
            w.rotation.z = s.in / 2 / R;
            rope.set(new PxPath(10, 104).to(26, 60).arc(x, Y, R, -90, 90).to(10, 104).pts);
            out.set(new PxPath(10, 104).to(x + 44, 100).to(186, 100).pts);
          }
        };
      }
      const p = new PxPath(20, 124); // 막대가 줄 끝을 밀고 나간다: 줄은 기둥에 묶여 있고 바퀴는 절반만 나아간다
      const post = p.at(192, 60);
      g.add(B(0.24, 0.3, 0.24, M.red(), post.x, post.y));
      c.stand(post.x, post.y, 0, 'leg', 0.13);
      rail(g, c, p, 74, 182, 134.4); // 줄 끝을 잡은 물림쇠가 미끄러지는 길(포트 이음쇠가 지나는 자리에는 받침을 두지 않는다)
      const rod = grp(g);
      rod.add(C('x', 0.055, 64 * U, M.steel(), 32 * U, 0), B(0.18, 0.475, 0.16, M.red(), 64 * U, 0.0975));
      const mv = grp(g, 0, p.at(0, Y).y);
      const w = sheave(R * U, M.brass());
      mv.add(w, C('z', 0.05, 0.4, M.steelD()), B(0.12, 0.14, 0.05, M.teal(), 0, 0, 0.17), C('x', 0.05, 138 * U, M.teal(), 69 * U, 0, 0.17));
      g.add(rope.group, T('x', 0.055, 0.12, 0.16, M.iron(), 1.55, 42 * U, 0.17));
      return {
        group: g, out: [160 * U, 42 * U, 0.17],
        update(_t, s) {
          const x = 42 + s.in / 2;
          const f = 84 + s.in;
          mv.position.x = p.at(x, 0).x;
          w.rotation.z = s.in / 2 / R; // 윗줄은 기둥에 묶여 서 있고 바퀴가 오른쪽으로 가므로 바퀴는 반시계(+)로 구른다
          rod.position.x = s.in * U;
          rope.set(new PxPath(20, 124).to(184, 60).arc(x, Y, R, -90, -270).to(f, 104).pts);
        }
      };
    }
  },
  block_tackle: {
    build(c): Model { // 고정 블록(반지름 28·14)과 움직이는 블록(21·8) 사이를 줄 네 가닥이 오간다
      const g = grp();
      const d = neg(c);
      const k = d ? 1 : -1;
      const BX = 156; const BY = 62;
      const o: [number, number] = d ? [10, 104] : [20, 110];
      const p = new PxPath(o[0], o[1], !d);
      const Z = [0.07, -0.1, 0.03, -0.14]; // 28, 14, 21, 8 바퀴의 깊이
      rail(g, c, p, 30, 140, 118);
      const f1 = wheelAt(g, c, p, BX, BY, 28, M.brass(), Z[0]);
      const f2 = sheave(14 * U, M.red(), 0.12); at(f2, p.at(BX, BY, Z[1])); g.add(f2);
      const mv = grp(g);
      mv.position.y = p.at(0, BY).y;
      const m1 = sheave(21 * U, M.teal(), 0.12); m1.position.z = Z[2]!;
      const m2 = sheave(8 * U, M.red(), 0.1); m2.position.z = Z[3]!;
      mv.add(m1, m2, C('z', 0.05, 0.5, M.steelD(), 0, 0, -0.04), B(0.16, 0.7, 0.06, M.tealD(), 0, -0.3, 0.2), B(0.16, 0.7, 0.06, M.tealD(), 0, -0.3, -0.24), B(0.24, 0.07, 0.5, M.tealD(), 0, -0.62, -0.02));
      const rope = new Rope(0.026, 130);
      const out = new Rope();
      const lug = grp(g);
      if (d) { rollers(g, c, p, BY - 28, 104); mv.add(C('x', 0.055, 124 * U, M.steel(), 62 * U, -44 * U)); }
      else {
        lug.add(B(0.18, 0.42, 0.16, M.red(), 0, 12 * U), C('x', 0.055, 50 * U, M.steel(), -25 * U, 0));
        for (const q of [p.at(22, 70), p.at(8, 92)]) { const s = sheave(0.07, M.steel(), 0.12); s.position.copy(q); g.add(s, C('z', 0.03, 0.12, M.steelD(), q.x, q.y, -0.13)); }
        const q = p.at(22, 70); const q2 = p.at(8, 92);
        c.stand(q.x, q.y, -0.16, 'leg', 0.1);
        g.add(B(Math.abs(q.x - q2.x) + 0.1, 0.06, 0.05, M.iron(), (q.x + q2.x) / 2, q2.y, -0.14)); // 아래 굴림 도르래도 다리에 붙인다
      }
      g.add(rope.group, out.group);
      const sd = (path: PxPath, x: number, r: number, left: boolean, z: number): void => { for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 10; path.to(x + (left ? -1 : 1) * r * Math.cos(a), BY + (left ? 1 : -1) * k * r * Math.sin(a), z); } };
      return {
        group: g, out: d ? [166 * U, -2 * U, 0] : [172 * U, 10 * U, 0], ropeIn: d, ropeOut: !d, front: 0.34,
        update(_t, s) {
          const m = d ? -s.in / 4 : s.in / 4;
          const xm = (d ? 52 : 54) + m;
          mv.position.x = p.at(xm, 0).x;
          const q = (k * m) / 7 * (d ? 1 : -1);
          f1.rotation.z = (4 * m) / 28 * (d ? 1 : 1); f2.rotation.z = m1.rotation.z = q; m2.rotation.z = q * 0.875; // 반지름 8 바퀴: 줄이 m 만큼 지나가므로 m / 8
          const path = new PxPath(o[0], o[1], !d).to(BX, BY, Z[3]);
          sd(path, xm, 8, true, Z[3]!); sd(path, BX, 14, false, Z[1]!); sd(path, xm, 21, true, Z[2]!); sd(path, BX, 28, false, Z[0]!);
          if (d) rope.set(tail(path, BY - 28, 104).pts);
          else {
            const fx = 130 - s.in;
            lug.position.x = p.at(fx, 0).x;
            rope.set(path.to(fx, BY + 28).pts);
            out.set(new PxPath(o[0], o[1], true).to(xm, BY).to(22, BY).arc(22, 70, 8, -90, -180).arc(6, 92, 8, 0, 90).pts);
          }
        }
      };
    }
  },
  winch_drum: {
    build(c): Model { // 시계 방향이면 아래로 감기며 돌림 도르래를 지난 줄이 물림쇠를 오른쪽으로, 반대면 위로 감기며 줄을 왼쪽으로
      const g = grp();
      const d = !c.thumb && c.inSig.dir > 0;
      const DR = 24 * U;
      const drum = grp(g);
      drum.add(C('z', DR - 0.03, 0.5, M.wood()), C('z', 33 * U, 0.05, M.woodD(), 0, 0, 0.25), C('z', 33 * U, 0.05, M.woodD(), 0, 0, -0.25), C('z', 0.1, 0.62, M.steelD()), B(0.06, 0.28, 0.02, M.yellow(), 0, 0.24, 0.285));
      for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 0) drum.add(T('z', DR - 0.05, DR + 0.02, 0.05, M.rope(), 0, 0, (i - 4) * 0.052));
      for (let i = 0; i < 4; i++) drum.add(C('z', 0.045, 0.02, M.iron(), 0.2 * Math.cos(i * TAU / 4 + 0.78), 0.2 * Math.sin(i * TAU / 4 + 0.78), 0.28));
      const rope = new Rope();
      g.add(rope.group);
      const back = 0.38;
      if (!d) return { group: g, out: [134 * U, DR, 0], ropeOut: true, front: back, back, update(_t, s) { drum.rotation.z = -s.in; rope.set(new PxPath(52, 124).to(186, 100).to(52, 100).pts, -s.out * U); } };
      const p = new PxPath(38, 92);
      const SX = 168; // 돌림 도르래: 물림쇠가 끝까지 와도 닿지 않는 자리
      const w = sheave(14 * U, M.steel()); at(w, p.at(SX, 102)); g.add(w, C('z', 0.05, 0.4, M.steelD(), p.at(SX, 102).x, p.at(SX, 102).y, -0.1)); c.stand(p.at(SX, 102).x, p.at(SX, 102).y, -0.2);
      const sled = grp(g, 0, 20 * U);
      // 물림쇠 몸은 줄(88px) 바로 위까지만 내려오고, 줄 양옆의 발이 레일을 탄다
      sled.add(B(0.16, 0.32, 0.16, M.red(), 0, -0.025), C('x', 0.055, 134 * U, M.steel(), 67 * U, 0));
      for (const z of [-0.06, 0.06]) sled.add(B(0.1, 0.13, 0.04, M.red(), 0, -0.225, z));
      const bx = p.at(194, 0).x; // 막대 받침은 도르래보다 오른쪽, 포트 이음쇠보다 왼쪽
      g.add(T('x', 0.06, 0.15, 0.2, M.iron(), bx, 20 * U, 0), B(76 * U, 0.06, 0.36, M.iron(), p.at(110, 0).x, 20 * U - 0.34 + 0.02, -0.06));
      c.stand(p.at(110, 0).x, 20 * U - 0.34, -0.18, 'leg', 0.1); // 돌아오는 아래 줄이 다리 앞을 지나간다
      c.stand(bx, 20 * U - 0.14, 0, 'leg', 0.1);
      return {
        group: g, out: [176 * U, 20 * U, 0], front: back, back,
        update(_t, s) {
          const x = s.out;
          drum.rotation.z = -s.in;
          w.rotation.z = -x / 14;
          sled.position.x = (80 - 38 + x) * U;
          rope.set(new PxPath(38, 92).to(80 + x, 88).arc(SX, 102, 14, -90, 90).to(38, 116).pts);
        }
      };
    }
  }
} satisfies ModelMap;
