// 크랭크 묶음 (2D: public/game507/js/parts/crank.js)
import { B, C, grp, link, M, pin, type P2, plate, T, TAU, U } from '../kit';
import { crankDisc } from '../shared';
import type { Ctx, ModelMap } from '../types';
import type * as THREE from 'three';

const PI = Math.PI;
const R = 28 * U;
const L = 84 * U;
const slide = (a: number): number => R * Math.cos(a) + Math.sqrt(L * L - R * R * Math.sin(a) ** 2) - L;
const GZ0 = -0.2; // 미끄럼 안내의 뒤·앞(z). 연결봉(z ≈ 0)은 레일 앞을 지나가므로 기울어도 레일을 뚫지 않는다
const GZ1 = -0.04;
/** 미끄럼 안내: 위·아래 레일이 블록만 잡고, 연결봉이 지나는 앞쪽은 비워 둔다 */
function rails(g: THREE.Group, c: Ctx, x0: number, x1: number, h: number): void {
  const m = M.iron();
  const cx = (x0 + x1) / 2;
  const d = GZ1 - GZ0;
  const z = (GZ0 + GZ1) / 2;
  g.add(B(x1 - x0, 0.06, d, m, cx, h / 2 + 0.03, z), B(x1 - x0, 0.06, d, m, cx, -h / 2 - 0.03, z), B(x1 - x0, h + 0.12, 0.03, m, cx, 0, GZ0 - 0.015));
  for (const x of [x0 + 0.1, x1 - 0.1]) c.stand(x, -h / 2 - 0.03, z, 'leg', 0.1);
}
const BZ = (GZ0 + GZ1) / 2 + 0.005; // 미끄럼 블록의 가운데
const BD = GZ1 - GZ0 - 0.02;

export default {
  crank_slider: {
    build(c) {
      const g = grp();
      const disc = crankDisc(41 * U, R, M.red(), 0.27);
      disc.position.z = -0.22;
      const rod = link(L, 0.13, 0.07, M.brass(), 0.015);
      const block = grp(g);
      const OX = 128 * U; // 블록이 가장 멀리 가도 나가는 포트를 넘지 않는다
      block.add(B(0.36, 0.3, BD, M.steel(), 0, 0, BZ), pin(0, 0, -0.02, 0.055, 0.18), C('x', 0.055, OX - L, M.steel(), (OX - L) / 2 + 0.05, 0, -0.07));
      g.add(disc, rod.o);
      rails(g, c, 0.54, 1.6, 0.3);
      return {
        group: g, out: [OX, 0, -0.07], nose: -0.15,
        update(_t, s) {
          const a = s.in - PI / 2; // 작동 전 핀은 맨 위
          const px = R * Math.cos(a);
          const py = -R * Math.sin(a);
          const sx = L + slide(a);
          disc.rotation.z = -a;
          rod.set([px, py], [sx, 0]);
          block.position.x = sx;
        }
      };
    }
  },
  crank_flywheel: {
    build(c) { // 가운데가 꺾인 크랭크축: 연결봉이 두 팔 사이를 지나므로 축은 앞으로도 뒤로도 나갈 수 있다
      const g = grp();
      const X = 128 * U; // 블록이 들어오는 포트 오른쪽에서만 오간다(앞 칸으로 넘어가지 않는다)
      const IN = X - (L + Math.sqrt(L * L - R * R)) / 2; // 들어오는 막대의 길이: 끝이 늘 포트 이음쇠 안에 있다
      const rot = grp(g, X);
      rot.add(T('z', 0.6, 0.83, 0.2, M.steelD(), 0, 0, -0.34), C('z', 0.15, 0.26, M.brass(), 0, 0, -0.34), C('z', 0.055, 0.5, M.steel(), 0, 0, -0.4));
      for (let i = 0; i < 6; i++) { const q = grp(rot); q.rotation.z = (i * TAU) / 6; q.add(B(0.5, 0.1, 0.09, M.steel(), 0.36, 0, -0.34)); }
      rot.add(C('z', 0.045, 0.02, M.yellow(), 0.72, 0, -0.235));
      const web: P2[] = [[-0.2, -0.13], [0.02, -0.14], [R, -0.1], [R + 0.1, 0], [R, 0.1], [0.02, 0.14], [-0.2, 0.13]];
      for (const z of [-0.14, 0.14]) rot.add(plate(web, 0.1, M.red(), 0, 0, z, 0.01));
      rot.add(pin(R, 0, 0, 0.055, 0.3, M.steel()));
      const rod = link(L, 0.13, 0.07, M.brass(), 0.02);
      const block = grp(g);
      block.add(B(0.32, 0.28, BD, M.steel(), 0, 0, BZ), pin(0, 0, -0.02, 0.055, 0.18), C('x', 0.045, IN - 0.04, M.steel(), -IN / 2 - 0.02, 0, 0)); // 포트 축(z = 0) 위에 있다
      g.add(rod.o);
      rails(g, c, 0.02, 1.08, 0.28);
      c.stand(X, 0, -0.56);
      return {
        group: g, out: [X, 0, 0.5], ownShaft: true,
        update(_t, s) {
          const a = s.mode === 'run' ? s.phase : -PI / 2;
          const px = X + R * Math.cos(a);
          const py = -R * Math.sin(a);
          const sx = px - Math.sqrt(L * L - py * py);
          rot.rotation.z = -a;
          rod.set([sx, 0], [px, py]);
          block.position.x = sx;
        }
      };
    }
  }
} satisfies ModelMap;

