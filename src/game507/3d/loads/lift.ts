// 들어 올리는 부하: 크레인·우물 두레박·승강기 (2D: public/game507/js/loads.js, loads3.js)
import { B, C, clamp, grp, M, person, plate, type P2, S, sign, spray, strut, T, U, V } from '../kit';
import { crate, forceSign, ropeLift } from '../loadkit';
import type { Ctx, Model, ModelMap } from '../types';
import * as THREE from 'three';

const pulls = (c: Ctx): boolean => c.ropeIn || (c.inSig.dir < 0 && c.need.dir !== 1);
/** px 좌표 도우미 */
const at = (oy: number) => ({ X: (x: number): number => (x - 20) * U, Y: (y: number): number => (oy - y) * U });

export default {
  crane_hook: {
    build(c): Model {
      const g = grp();
      const oy = pulls(c) ? 150 : 156;
      const { X, Y } = at(oy);
      const fl = (300 - oy) * U;
      // 트러스 탑과 팔(줄 뒤쪽)
      const z = -0.5; const w = 0.17; const m = M.brass();
      const tx = X(96); const top = Y(12); // 탑은 팔(by) 밑면까지 닿는다
      const st = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022): void => { const q = strut(r, m); q.set(a, b); g.add(q.o); };
      for (const dx of [-w, w]) for (const dz of [-w, w]) g.add(B(0.05, top + fl, 0.05, m, tx + dx, (top - fl) / 2, z + dz));
      const n = 8; const hh = (top + fl) / n;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const y = -fl + i * hh; const k = i % 2 ? 1 : -1; st(V(tx - w * k, y, z + s * w), V(tx + w * k, y + hh, z + s * w)); st(V(tx + s * w, y, z - w * k), V(tx + s * w, y + hh, z + w * k)); }
      const x0 = X(26); const x1 = X(300); const by = Y(12);
      for (const [dy, dz] of [[0, -w], [0, w], [0.24, 0]] as P2[]) g.add(B(x1 - x0, 0.05, 0.05, m, (x0 + x1) / 2, by + dy, z + dz));
      const k = Math.round((x1 - x0) / 0.3);
      for (let i = 0; i < k; i++) { const a = x0 + ((x1 - x0) * i) / k; const b = x0 + ((x1 - x0) * (i + 1)) / k; const mx = (a + b) / 2; for (const s of [-w, w]) { st(V(a, by, z + s), V(mx, by + 0.24, z), 0.016); st(V(mx, by + 0.24, z), V(b, by, z + s), 0.016); } }
      g.add(B(0.3, 0.4, 0.4, M.stoneD(), x0 + 0.1, by + 0.02, z), B(0.7, 0.1, 0.7, M.iron(), tx, -fl + 0.05, z));
      // 짐
      const load = grp(g);
      const b = grp(load);
      load.add(C('y', 0.03, 0.12, M.steelD(), 0, -0.05), T('z', 0.05, 0.085, 0.04, M.steelD(), 0, -0.16));
      const sl = 0.4; // 짐의 반폭
      for (const s of [-1, 1]) { const q = strut(0.016, M.steelD()); q.set(V(0, -0.24, 0), V(s * sl, -0.53, 0)); load.add(q.o); }
      let hN = 0.86;
      if (c.look === 'piano') {
        const pm = M.paint(0x3d2b2b);
        b.add(B(1.05, 0.7, 0.3, pm, 0, -0.88, -0.1), B(1.1, 0.06, 0.38, M.paint(0x5a3f38), 0, -0.52, -0.08), B(1.05, 0.1, 0.24, pm, 0, -1.0, 0.16), B(0.98, 0.03, 0.17, M.white(), 0, -0.94, 0.18), B(0.06, 0.24, 0.06, pm, -0.46, -1.13, 0.22), B(0.06, 0.24, 0.06, pm, 0.46, -1.13, 0.22));
        for (let i = 1; i < 14; i++) b.add(B(0.006, 0.032, 0.17, M.black(), -0.49 + i * 0.07, -0.94, 0.18));
        for (const i of [1, 2, 4, 5, 6, 8, 9, 11, 12, 13]) b.add(B(0.035, 0.03, 0.1, M.black(), -0.49 + i * 0.07, -0.92, 0.15));
        hN = 0.7;
      } else if (c.look === 'stone') {
        const q = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.95, flatShading: true }));
        const p = q.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const f = 1 + 0.13 * Math.sin(v.x * 9 + v.y * 13) * Math.cos(v.z * 11); p.setXYZ(i, v.x * f * 1.05, v.y * f * 0.72, v.z * f * 0.85); }
        q.geometry.computeVertexNormals(); q.castShadow = true; q.position.y = -0.86; b.add(q);
        for (const x of [-0.25, 0.25]) { const t = T('x', 0.36, 0.385, 0.05, M.rope(), x, -0.86); t.scale.z = 1.12; b.add(t); }
        hN = 0.84;
      } else { const q = crate(0.92, 0.66, 0.6); q.position.y = -0.86; b.add(q); }
      const sg = forceSign(c.need.forceMin ?? 1, 0.56); sg.position.set(0, -hN, c.look === 'stone' ? 0.46 : c.look === 'piano' ? 0.065 : 0.33); b.add(sg);
      const lift = ropeLift(g, c, { top: 46, x: 246, y0: 196, travel: 110, load, half: c.look === 'piano' ? 46 : c.look === 'stone' ? 44 : 40 });
      for (const px of lift.tops) g.add(B(0.08, 0.1, 0.62, M.iron(), X(px), by - 0.08, z + 0.2), B(0.07, by - Y(46), 0.05, M.iron(), X(px), (by + Y(46)) / 2, -0.12));
      return { group: g, ropeIn: lift.pull, floor: fl, update: (_t, s) => { lift.set(s); } };
    }
  },
  bucket_well: {
    build(c): Model {
      const g = grp();
      const oy = pulls(c) ? 150 : 156;
      const { X, Y } = at(oy);
      const fl = (300 - oy) * U;
      const cx = X(246);
      const top = Y(22);
      // 지붕틀
      for (const x of [X(178), X(314)]) g.add(B(0.13, top + 0.17 + fl, 0.13, M.wood(), x, (top + 0.17 - fl) / 2, -0.1)); // 기둥은 지붕 밑면까지
      g.add(B(X(330) - X(30), 0.15, 0.3, M.wood(), (X(330) + X(30)) / 2, top, -0.25), // 들보는 앞 기둥에 물린다
        B(0.1, top + fl, 0.1, M.wood(), X(30), (top - fl) / 2, -0.3), B(0.3, 0.1, 0.34, M.wood(), cx, top, -0.14));
      const rf: P2[] = [[-1.05, 0], [0, 0.5], [1.05, 0], [1.05, 0.08], [0, 0.6], [-1.05, 0.08]];
      g.add(plate(rf, 1.3, M.red(), cx, top + 0.07, -0.1)); // 처마가 들보 위에 얹힌다
      // 우물
      const wy = Y(208);
      const q = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.64, wy + fl, 40, 1, true, Math.PI * 0.32, Math.PI * 1.36), new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.95, side: THREE.DoubleSide }));
      q.position.set(cx, (wy - fl) / 2, 0); q.castShadow = true; // 앞쪽을 터서 속이 보인다
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 10, 44), M.stoneD()); rim.rotation.x = Math.PI / 2; rim.position.set(cx, wy, 0);
      g.add(q, rim, C('y', 0.56, 0.3, M.waterSolid(), cx, -fl + 0.16), C('y', 0.66, 0.05, M.stoneD(), cx, -fl + 0.02));
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const a = Math.PI * 0.36 + ((i + (r % 2) * 0.5) / 9) * Math.PI * 1.28; const k = B(0.02, 0.2, 0.02, M.stoneD(), cx + 0.625 * Math.sin(a), -fl + 0.15 + r * 0.27, 0.625 * Math.cos(a)); g.add(k); }
      const load = grp(g);
      const hp = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 8, 28, Math.PI), M.steelD()); hp.position.y = -0.27;
      load.add(hp, C('y', 0.2, 0.42, M.wood(), 0, -0.48, 0, 0.26), T('y', 0.235, 0.262, 0.05, M.steelD(), 0, -0.36), T('y', 0.205, 0.235, 0.05, M.steelD(), 0, -0.6), C('y', 0.23, 0.02, M.waterSolid(), 0, -0.265));
      const drop = spray(9, 0x4fa8e0, 1.4, (u, k, p) => { p.set(load.position.x + (k - 0.5) * 0.35, load.position.y - 0.7 - 0.75 * u * u, 0.1 * Math.sin(k * 30)); return 0.03; });
      g.add(drop.o);
      const lift = ropeLift(g, c, { top: 46, x: 246, y0: 226, travel: 110, load });
      g.add(B(0.07, top - Y(46) + 0.04, 0.05, M.iron(), X(lift.tops[lift.tops.length - 1]!), (top + Y(46)) / 2 - 0.02, -0.12)); // 위 도르래 축을 들보에 매단다
      return { group: g, ropeIn: lift.pull, floor: fl, update: (_t, s) => { const up = lift.set(s); drop.set(s.dt, s.mode === 'run' && up > 30); } };
    }
  },
  elevator: {
    build(c): Model {
      const g = grp();
      const oy = pulls(c) ? 150 : 156;
      const { X, Y } = at(oy);
      const fl = (300 - oy) * U;
      const mine = c.look === 'mine';
      const cx = X(246);
      const top = Y(18);
      const H = top + fl;
      const w = 1.3; const z0 = -0.5;
      // 통로: 뒷벽과 레일, 층마다 발판
      g.add(B(w + 0.1, H, 0.08, mine ? M.soil() : M.paint(0xdfe8ee), cx, (top - fl) / 2, z0), B(0.07, H, 0.07, M.steelD(), cx - 0.56, (top - fl) / 2, -0.3), B(0.07, H, 0.07, M.steelD(), cx + 0.56, (top - fl) / 2, -0.3), B(X(326) - X(28), 0.14, 0.3, M.iron(), (X(326) + X(28)) / 2, top + 0.02, -0.26));
      const FL = mine ? ['B2', 'B1', '1'] : ['1', '2', '3'];
      const sx = cx + 1.0;
      const y3 = [0, 1, 2].map((i) => Y(188 + 112) + i * 65 * U);
      if (mine) { g.add(B(0.9, H - 0.5, 1.0, M.soil(), sx, -fl + (H - 0.5) / 2, -0.06)); for (const [a, b, r] of [[-0.3, -1.3, 0.13], [0.2, -0.7, 0.1], [0.1, 0.4, 0.14], [-0.2, 0.05, 0.08]] as number[][]) g.add(S(r!, M.stone(), sx + a!, b!, 0.45, 0.7)); } else g.add(B(0.1, H, 0.9, M.cream(), sx + 0.38, (top - fl) / 2, -0.06));
      y3.forEach((y, i) => { const k = B(0.9, 0.08, 1.0, mine ? M.woodD() : M.stone(), sx, y + 0.02, mine ? 0.02 : -0.06); g.add(k); const q = sign(FL[i]!, 0.34, 0.26); q.position.set(sx, y + 0.3, mine ? 0.5 : 0.36); g.add(q); });
      // 승강기 칸
      const load = grp(g);
      const car = grp(load, 0, -0.12);
      const cw = 1.0; const ch = 1.28; const m = mine ? M.iron() : M.brass();
      car.add(C('y', 0.05, 0.14, M.steelD(), 0, 0.05), B(cw, 0.07, 0.72, m, 0, -0.04), B(cw, 0.07, 0.72, m, 0, -ch), B(0.05, ch, 0.72, m, -cw / 2, -ch / 2), B(0.05, ch, 0.72, m, cw / 2, -ch / 2), B(cw, ch, 0.04, M.cream(), 0, -ch / 2, -0.34));
      const base = -ch + 0.04;
      let ps: ReturnType<typeof person>[] = [];
      if (c.look === 'cargo') for (const [x, y, s] of [[-0.23, 0.2, 0.4], [0.22, 0.18, 0.36], [-0.05, 0.56, 0.34]] as number[][]) { const q = crate(s!, s!, s!); q.position.set(x!, base + y!, 0); car.add(q); }
      else if (mine) for (const [x, k] of [[-0.24, 0], [0.22, 1]] as P2[]) { const p = person(k ? M.blue() : M.teal(), 0.35, 0.95); p.o.position.set(x, base, 0); const h = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.yellow()); h.position.y = 0.82; p.o.add(h, S(0.03, M.white(), 0.05, 0.86, 0.11)); car.add(p.o); ps.push(p); }
      else { const p = person(M.teal(), 0.4, 1.0); p.o.position.set(0, base, 0); car.add(p.o); ps = [p]; }
      const dL = B(1, ch - 0.1, 0.02, M.glass(), 0, -ch / 2, 0.35); const dR = dL.clone(); dL.castShadow = dR.castShadow = false;
      const eL = B(0.03, ch - 0.1, 0.03, M.tealD(), 0, -ch / 2, 0.36); const eR = eL.clone(); car.add(dL, dR, eL, eR);
      const lift = ropeLift(g, c, { top: 36, x: 246, y0: 188, travel: 130, load, half: 43 });
      g.add(B(0.07, top - Y(36) + 0.04, 0.05, M.iron(), X(lift.tops[lift.tops.length - 1]!), (top + Y(36)) / 2 - 0.02, -0.13)); // 위 도르래 축을 들보에 매단다
      return {
        group: g, ropeIn: lift.pull, floor: fl,
        update(t, s) {
          lift.set(s);
          const ar = s.ok && s.p > 0.96;
          const gap = ar ? 1 : clamp(1 - s.p * 5, 0, 1); // 아래층에서 타고, 도착하면 열린다
          const wd = 0.48 - 0.33 * gap;
          dL.scale.x = dR.scale.x = wd; dL.position.x = -0.48 + wd / 2; dR.position.x = 0.48 - wd / 2; eL.position.x = -0.48 + wd; eR.position.x = 0.48 - wd;
          for (const p of ps) p.hand(1, ar ? 0.28 + 0.05 * Math.sin(t * 12) : 0.1, ar ? 0.9 : 0.36, ar ? 0.22 : 0.2);
        }
      };
    }
  }
} satisfies ModelMap;
