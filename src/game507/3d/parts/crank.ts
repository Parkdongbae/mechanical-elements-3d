// 크랭크 묶음 (2D: public/game507/js/parts/crank.js)
import { B, C, grp, link, M, pin, type P2, plate, T, TAU, U } from '../kit';
import { crankDisc, guide } from '../shared';
import type { ModelMap } from '../types';

const PI = Math.PI;
const R = 28 * U;
const L = 84 * U;
const slide = (a: number): number => R * Math.cos(a) + Math.sqrt(L * L - R * R * Math.sin(a) ** 2) - L;

export default {
  crank_slider: {
    build(c) {
      const g = grp();
      const disc = crankDisc(41 * U, R, M.red(), 0.24);
      disc.position.z = -0.22;
      const rod = link(L, 0.13, 0.07, M.brass());
      const block = grp(g);
      block.add(B(0.36, 0.3, 0.1, M.steel(), 0, 0, -0.07), pin(0, 0, 0, 0.055, 0.14), C('x', 0.055, (116 * U - L), M.steel(), (116 * U - L) / 2 + 0.05, 0, -0.07));
      g.add(disc, rod.o);
      guide(g, c, 0.64, 1.42, 0, 0.38, -0.03);
      return {
        group: g, out: [116 * U, 0, -0.07], nose: -0.15,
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
      const X = 108 * U;
      const rot = grp(g, X);
      rot.add(T('z', 0.6, 0.83, 0.2, M.steelD(), 0, 0, -0.34), C('z', 0.15, 0.26, M.brass(), 0, 0, -0.34), C('z', 0.055, 0.5, M.steel(), 0, 0, -0.4));
      for (let i = 0; i < 6; i++) { const q = grp(rot); q.rotation.z = (i * TAU) / 6; q.add(B(0.5, 0.1, 0.09, M.steel(), 0.36, 0, -0.34)); }
      rot.add(C('z', 0.045, 0.02, M.yellow(), 0.72, 0, -0.235));
      const web: P2[] = [[-0.2, -0.13], [0.02, -0.14], [R, -0.1], [R + 0.1, 0], [R, 0.1], [0.02, 0.14], [-0.2, 0.13]];
      for (const z of [-0.14, 0.14]) rot.add(plate(web, 0.1, M.red(), 0, 0, z, 0.01));
      rot.add(pin(R, 0, 0, 0.055, 0.3, M.steel()));
      const rod = link(L, 0.13, 0.07, M.brass());
      const block = grp(g);
      block.add(B(0.32, 0.28, 0.1, M.steel(), 0, 0, -0.06), pin(0, 0, 0, 0.055, 0.14), C('x', 0.05, 0.62, M.steel(), -0.3, 0, -0.06));
      g.add(rod.o);
      guide(g, c, -0.2, 0.72, 0, 0.36, -0.03);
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

