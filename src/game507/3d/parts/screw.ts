// 나사와 너트 (2D: public/game507/js/parts/screw.js). 베벨기어로 축을 눕혀 나사를 돌린다
import * as THREE from 'three';
import { bevelGear } from '../../../mm507/kit/gear';
import { B, C, grp, M, screwRod, T, TAU, U } from '../kit';
import { bushing } from '../shared';
import type { ModelMap } from '../types';

const LEAD = 2.5; // px/rad
export default {
  screw_nut: {
    build(c) {
      const g = grp();
      const N = 16;
      const R = 26 * U;
      const d = c.inSig.dir < 0 ? -1 : 1;
      const wheel = (m: THREE.Material): THREE.Group => { const q = bevelGear(N, (2 * R) / N, { width: 0.14, bore: 0.05 }); q.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; }); q.add(C('z', 0.09, 0.16, M.steelD(), 0, 0, -0.1), C('z', 0.025, 0.02, M.yellow(), R * 0.62, 0, -0.105)); return q; };
      const a = wheel(M.red());
      const b = wheel(M.brass());
      const hold = grp(g, R, 0, R);
      hold.rotation.y = -Math.PI / 2; // 이가 왼쪽(꼭짓점)을 본다
      hold.add(b);
      const E = (d > 0 ? 176 : 150) * U - 32 * U;
      const L = 44 * U;
      const rod = grp(g, 0, 0, R);
      const spin = grp(rod);
      const th = screwRod(0.16, LEAD * TAU * U, L, E, M.steel());
      spin.add(th, C('y', 0.06, L - R, M.steel(), 0, (L + R) / 2));
      rod.rotation.z = -Math.PI / 2;
      const nut = grp(g, 0, 0, R);
      nut.add(B(0.28, 0.58, 0.44, M.brass()), B(0.3, 0.24, 0.46, M.brassD()));
      const tube = T('x', 0.17, 0.21, 1, M.glass(), 0, 0, R);
      g.add(a, tube, B(1.34, 0.06, 0.1, M.iron(), 1.25, -0.36, R)); // 너트가 돌지 않게 잡는 길(베벨기어 오른쪽에서 시작)
      c.stand(0.7, -0.39, R, 'leg', 0.1);
      bushing(g, c, 1.88, 0, R, 0.215);
      const x0 = ((d > 0 ? 106 : 134) - 32) * U;
      return {
        group: g, out: [148 * U + 0.2, 0, R], nose: 0.05,
        update(_t, s) {
          const m = s.in * LEAD * U;
          a.rotation.z = -s.in;
          b.rotation.z = s.in + Math.PI / N; // 눕힌 바퀴는 제 축(왼쪽을 본다)에서 보면 반대로 돌아야 이가 함께 내려간다
          spin.rotation.y = -s.in;
          nut.position.x = x0 + m;
          const x1 = 148 * U + 0.2 + m;
          const from = x0 + m + 0.13;
          tube.scale.x = x1 - from;
          tube.position.x = (x1 + from) / 2;
        }
      };
    }
  }
} satisfies ModelMap;
