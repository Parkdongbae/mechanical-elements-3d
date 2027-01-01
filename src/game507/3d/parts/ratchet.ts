// 래칫과 폴 (2D: public/game507/js/parts/ratchet.js — 같은 이 모양·같은 폴 길이)
import { B, C, clamp, grp, M, mod, type P2, plate, TAU, U } from '../kit';
import type { ModelMap } from '../types';

const N = 14; const RO = 54; const H = 11; const STEP = TAU / N; const X = 100; const Y = 112; const P = { x: 40, y: 52 }; const PL = 53;
const tooth = (a: number): number => RO - H * mod(a / STEP, 1);
function touch(rot: number): number { // 폴이 이에 처음 닿는 각
  for (let q = -0.1; q < 0.6; q += 0.004) { const x = P.x + PL * Math.cos(q) - X; const y = P.y + PL * Math.sin(q) - Y; if (Math.hypot(x, y) <= tooth(Math.atan2(y, x) - rot) + 0.8) return q; }
  return 0.6;
}
const dd = Math.hypot(X - P.x, Y - P.y);
const q0 = Math.atan2(Y - P.y, X - P.x) - Math.acos((PL * PL + dd * dd - (RO - H) ** 2) / (2 * PL * dd));
const OFF = Math.atan2(P.y + PL * Math.sin(q0) - Y, P.x + PL * Math.cos(q0) - X) - STEP * 0.95;

export default {
  ratchet: {
    build(c) {
      const g = grp();
      const pts: P2[] = [];
      for (let i = 0; i < N; i++) for (const [a, r] of [[i * STEP, RO - H], [i * STEP, RO], [(i + 0.5) * STEP, RO - H * 0.5]] as P2[]) pts.push([r * U * Math.cos(a), -r * U * Math.sin(a)]);
      const w = grp(g);
      w.add(plate(pts.reverse(), 0.16, M.brass()), C('z', 36 * U, 0.2, M.brassD()), C('z', 0.11, 0.3, M.steelD()), C('z', 0.045, 0.02, M.yellow(), 0.34, 0, 0.11));
      for (let i = 0; i < 5; i++) w.add(C('z', 0.075, 0.21, M.iron(), 0.24 * Math.cos(((i + 0.5) * TAU) / 5), 0.24 * Math.sin(((i + 0.5) * TAU) / 5)));
      const px = (P.x - X) * U;
      const py = (Y - P.y) * U;
      const pawl = grp(g, px, py);
      const u = U;
      pawl.add(plate(([[0, 9], [34, 9], [53, 4], [53, 0], [30, -6], [0, -9], [-8, 0]] as P2[]).map(([x, y]): P2 => [x * u, y * u]).reverse(), 0.12, M.red()), C('z', 0.055, 0.3, M.steelD(), 0, 0, -0.05), B(0.5, 0.04, 0.03, M.tealD(), 0.22, 0.13, 0));
      g.add(B(0.16, 0.16, 0.1, M.iron(), px, py, -0.16));
      c.stand(px, py, -0.16, 'leg', 0.14);
      return {
        group: g, out: [0, 0, 0],
        update(_t, s) {
          const back = s.show === 'jam';
          const a = back ? clamp(s.in, -0.02, 0) : s.out || s.in;
          w.rotation.z = -(a + OFF);
          pawl.rotation.z = -touch(a + OFF); // 천천히 올라타다가 톡 떨어진다
        }
      };
    }
  }
} satisfies ModelMap;
