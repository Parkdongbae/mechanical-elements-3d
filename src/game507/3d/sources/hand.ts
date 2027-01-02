// 사람 힘: 손 크랭크·손으로 당기기·발판 (2D: public/game507/js/sources.js). 원점 = 나가는 포트
import { B, C, clamp, grp, M, mod, person, plate, Rope, S, strut, T, U, V } from '../kit';
import type { ModelMap } from '../types';

const FLOOR = 96 * U; // 2D 의 바닥(y=200)까지
export default {
  hand_crank: {
    build(c) {
      const g = grp();
      const z = -0.5; // 손잡이가 도는 면
      const R = 34 * U;
      // 사람은 손잡이 뒤에서 앞(+z)을 보고 선다. 오른쪽 어깨가 축과 같은 높이·같은 줄에 오게 발판에 올라서면 한 바퀴 내내 손이 손잡이에 닿는다
      const k = 1.55 / 1.5;
      const lift = FLOOR - 0.98 * k; // 어깨 높이 = 축 높이
      const px = -0.19 * k; const py = -FLOOR + lift; const pz = z - 0.15 - 0.39 - 0.02 * k;
      const p = person(M.teal(), 0, 1.55);
      p.o.position.set(px, py, pz);
      g.add(p.o, B(0.62, lift, 0.5, M.wood(), px, -FLOOR + lift / 2, pz));
      const w = grp(g, 0, 0, z);
      w.add(B(0.13, R + 0.16, 0.07, M.red(), 0, R / 2), C('z', 0.16, 0.11, M.red()), C('z', 0.07, 0.5, M.steelD(), 0, 0, 0.22), C('z', 0.05, 0.26, M.wood(), 0, R, -0.14), S(0.055, M.woodD(), 0, R, -0.27));
      g.add(T('z', 0.06, 0.15, 0.16, M.iron(), 0, 0, -0.14)); c.stand(0, -0.1, -0.14, 'leg', 0.17);
      p.hand(1, -0.27 * k, 0.62 * k, 0.1); // 왼손은 허리 옆에
      return {
        group: g, floor: FLOOR,
        update(_t, s) {
          w.rotation.z = -s.out;
          p.hand(0, R * Math.sin(s.out) - px, R * Math.cos(s.out) - py, z - 0.15 - pz);
        }
      };
    }
  },
  hand_pull: {
    build() {
      const g = grp();
      const p = person(M.teal(), Math.PI / 2, 1.55);
      p.o.position.set(-1.18, -FLOOR, 0.02);
      const rope = new Rope();
      const coil = grp(g, -0.72, -FLOOR, 0.1);
      for (let i = 0; i < 3; i++) coil.add(T('y', 0.16 - i * 0.02, 0.22 - i * 0.02, 0.06, M.rope(), 0, 0.03 + i * 0.05));
      g.add(p.o, rope.group);
      return {
        group: g, ropeOut: true, floor: FLOOR,
        update(_t, s) {
          const u = Math.abs(s.out); // 두 손이 번갈아 줄을 잡아당긴다
          const hx = (o: number): number => { const v = mod(u + o, 56); return (v < 42 ? 116 - v : 74 + (v - 42) * 3) * U - 128 * U; };
          p.hand(1, hx(28) + 1.18, FLOOR, 0.02); p.hand(0, hx(0) + 1.18, FLOOR, -0.04);
          rope.set([V(0, 0, 0), V(-0.64, 0, 0), V(-0.7, -0.12, 0.02), V(-0.72, -0.5, 0.06), V(-0.66, -FLOOR + 0.16, 0.12)], -s.out * U);
        }
      };
    }
  },
  foot_treadle: {
    build(c) { // 발끝을 누르면 기둥 위쪽이 오른쪽으로 간다. 받침점은 원점에서 아래로 66px
      const g = grp();
      const H = 66 * U; const X = -22 * U;
      const base = plate([[-0.24, -0.37], [0.24, -0.37], [0.05, 0.06], [-0.05, 0.06]], 0.06, M.iron(), X, -H, 0.16);
      const b2 = base.clone(); b2.position.z = -0.16; g.add(base, b2, C('z', 0.045, 0.5, M.steelD(), X, -H, 0));
      const r = grp(g, X, -H);
      r.add(plate([[-0.06, 0], [-0.05, H + 0.07], [0.05, H + 0.07], [0.06, 0]], 0.09, M.steel()), B(1.02, 0.07, 0.3, M.wood(), -0.28, 0.02), B(0.3, 0.03, 0.26, M.rubber(), -0.58, 0.07), C('z', 0.04, 0.2, M.steelD(), 0, H, 0.06));
      const p = person(M.teal(), Math.PI / 2, 1.5, -1); // 오른 다리는 발판을 밟는 다리로 따로 그린다
      const sx = -104 * U - 0.12;
      p.o.position.set(sx - 0.1, -FLOOR - 0.0, 0.3);
      g.add(p.o);
      // 밟는 다리
      const th = strut(0.085, M.paint(0x3b5068)); const sh = strut(0.07, M.paint(0x3b5068));
      const shoe = B(0.26, 0.08, 0.13, M.red());
      g.add(th.o, sh.o, shoe);
      const bar = C('x', 0.05, 1, M.steel(), 0, 0, 0.0);
      g.add(bar, B(0.1, 0.03, 0.12, M.iron(), -0.06, -0.09)); c.stand(-0.06, -0.1, 0, 'leg', 0.09); // 막대 밑 받침(이음쇠가 지나가도 닿지 않는 높이)
      p.hand(0, 0.1, 0.62, -0.27); p.hand(1, 0.1, 0.62, 0.27); // 두 손은 허리 옆에
      return {
        group: g, floor: FLOOR,
        update(_t, s) {
          const q = Math.asin(clamp(s.out / 66, -1, 1));
          r.rotation.z = -q;
          const fx = X - 48 * U * Math.cos(q); const fy = -H + 48 * U * Math.sin(q) + 0.14;
          const hip = V(sx - 0.08, -FLOOR + 0.6, 0.21); const ft = V(fx, fy, 0.04);
          const kn = hip.clone().add(ft).multiplyScalar(0.5); kn.y += 0.2; kn.x += 0.08;
          th.set(hip, kn); sh.set(kn, ft);
          shoe.position.set(fx + 0.06, fy - 0.01, 0.04); shoe.rotation.z = -q;
          bar.scale.x = 22 * U + 0.06; bar.position.x = s.out * U - 11 * U + 0.03;
        }
      };
    }
  }
} satisfies ModelMap;
