// 기계·자연의 힘: 모터·무거운 추·풍차·강물·불·증기 탱크 (2D: public/game507/js/sources.js). 원점 = 나가는 포트
import * as THREE from 'three';
import { extrude, merge, mesh, shapeFrom } from '../../../models/parts/geom';
import { B, C, flames, flange, grp, M, mod, type P2, Pipe, Rope, S, sheave, sign, spray, spun, T, TAU, tr, U, V } from '../kit';
import { BEND } from '../parts/belt';
import type { ModelMap } from '../types';

export default {
  motor: {
    build(c) {
      const g = grp();
      const q = grp(g); // 유니버설 조인트로 이어지는 모터는 비스듬히 놓인다
      if (c.outSig?.traits.bent) { const J = 0.9; q.rotation.y = BEND; q.position.set(-J * Math.sin(BEND), 0, J - J * Math.cos(BEND)); } // J = 이음매 십자까지의 거리
      const R = 0.5;
      const body = M.red();
      const fins: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 28; i++) { const b = new THREE.BoxGeometry(0.032, 0.08, 0.84); b.translate(0, R + 0.025, 0); b.rotateZ((i * TAU) / 28); b.translate(0, 0, -0.95); fins.push(b); }
      q.add(C('z', R, 0.9, body, 0, 0, -0.95), mesh(merge(fins), body), C('z', R + 0.06, 0.14, M.steel(), 0, 0, -0.47), C('z', R + 0.06, 0.16, M.steel(), 0, 0, -1.43), C('z', 0.18, 0.12, M.steel(), 0, 0, -0.36), C('z', 0.1, 0.1, M.steelD(), 0, 0, -0.28));
      for (let i = 0; i < 6; i++) { const t = (i * TAU) / 6 + 0.3; q.add(C('z', 0.036, 0.04, M.chrome(), Math.cos(t) * 0.43, Math.sin(t) * 0.43, -0.385)); }
      q.add(B(0.4, 0.22, 0.38, M.iron(), 0, R + 0.16, -0.95));
      const bolt = mesh(extrude(shapeFrom([[0.03, 0.09], [-0.06, -0.01], [-0.005, -0.01], [-0.03, -0.09], [0.06, 0.015], [0.005, 0.015]] as P2[]), 0.01), M.yellow());
      bolt.position.set(0, R + 0.16, -0.755);
      const w = grp(q, 0, 0, -0.3);
      w.add(C('z', 0.055, 0.34, M.steel(), 0, 0, 0.15), B(0.05, 0.16, 0.02, M.yellow(), 0, 0.09, 0.062), C('z', 0.17, 0.02, M.steelD(), 0, 0, 0.045));
      q.add(bolt, B(0.34, 0.14, 1.0, M.iron(), -0.26, -R - 0.02, -0.95), B(0.34, 0.14, 1.0, M.iron(), 0.26, -R - 0.02, -0.95), B(1.1, 0.08, 1.14, M.iron(), 0, -R - 0.12, -0.95));
      return { group: g, front: 0.3, floor: R + 0.16, update: (_t, s) => { w.rotation.z = -s.out; } };
    }
  },
  weight: {
    build(c) { // 추가 내려가면 줄이 왼쪽으로 끌려온다
      const g = grp();
      const fl = 154 * U; const X = -56 * U; const Y = -22 * U; const R = 20 * U;
      const px = -106 * U;
      g.add(B(0.14, fl + 0.5, 0.14, M.wood(), px, (0.5 - fl) / 2, -0.3), B(1.05, 0.13, 0.14, M.wood(), px + 0.46, 0.46, -0.3), B(0.6, 0.08, 0.7, M.woodD(), px + 0.16, -fl + 0.04, -0.2), B(0.1, 0.78, 0.07, M.iron(), X, 0.1, -0.2));
      const st = B(0.1, 0.7, 0.1, M.wood(), px + 0.27, 0.22, -0.3); st.rotation.z = -0.8; g.add(st);
      const p = sheave(R, M.brass()); p.position.set(X, Y, 0); g.add(p, C('z', 0.05, 0.4, M.steelD(), X, Y, -0.1));
      const w = grp(g, X - R, 0);
      w.add(spun([[0, -0.72], [0.28, -0.72], [0.28, -0.66], [0.21, -0.16], [0.17, -0.12], [0, -0.12]], M.iron()), T('z', 0.045, 0.075, 0.03, M.steel(), 0, -0.05));
      const tag = sign(tr('추'), 0.26, 0.24, '#4d6076', '#ffffff'); tag.position.set(0, -0.45, 0.27); w.add(tag);
      const rope = new Rope(); g.add(rope.group);
      void c;
      const route = (y: number): THREE.Vector3[] => {
        const pts = [V(0, 0, 0)];
        for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * (Math.PI / 2); pts.push(V(X + (R + 0.02) * Math.cos(a), Y + (R + 0.02) * Math.sin(a), 0)); }
        pts.push(V(X - R, y, 0));
        return pts;
      };
      const cumOf = (pts: THREE.Vector3[]): number[] => { const q = [0]; for (let i = 1; i < pts.length; i++) q.push(q[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!)); return q; };
      const L0 = cumOf(route((46 - 84) * U)).pop()!;
      let pa = 0; let pk = 1; let th = 0;
      return {
        group: g, ropeOut: true, floor: fl,
        update(_t, s) {
          const d = Math.min(Math.abs(s.out), 64) * U;
          const y = (46 - 84) * U - d;
          w.position.y = y;
          const pts = route(y);
          const cum = cumOf(pts);
          // 줄은 나가는 쪽(원점)에서 끌려 들어온 만큼 흘러오고, 추 쪽 끝은 추에 묶여 있다. 추는 바닥까지만 내려가므로
          // 두 거리가 다를 때는 표식 간격을 줄여서 두 끝 모두 그 끝과 같이 가게 한다(추가 멈추면 추 쪽 표식도 멈춘다)
          const a = Math.abs(s.out) * U;
          const k = cum[cum.length - 1]! / (L0 + a);
          rope.set(pts, a * k, k);
          // 도르래는 그 위를 지나는 표식과 같은 쪽·같은 빠르기로 돈다(윗줄이 왼쪽으로 = 반시계 +)
          const sk = cum[6]!;
          th = s.mode === 'run' ? th + (sk - (sk / k - a + pa) * pk) / (R + 0.02) : 0;
          p.rotation.z = th;
          pa = a; pk = k;
        }
      };
    }
  },
  windmill: {
    build() {
      const g = grp();
      const fl = 112 * U;
      const Z = -0.5;
      const k = 8;
      const tower = mesh(new THREE.CylinderGeometry(0.34, 0.62, fl + 0.25, k).rotateY(Math.PI / k), M.cream()); tower.position.set(0, (0.25 - fl) / 2, Z - 0.48);
      const cap = mesh(new THREE.ConeGeometry(0.46, 0.5, k).rotateY(Math.PI / k), M.red()); cap.position.set(0, 0.5, Z - 0.48);
      g.add(tower, cap, B(0.3, 0.42, 0.06, M.woodD(), 0, -fl + 0.21, Z + 0.11), B(0.22, 0.24, 0.05, M.paint(0x9fd2ee), 0, -fl + 0.75, Z + 0.03));
      const w = grp(g, 0, 0, Z + 0.18);
      for (let i = 0; i < 4; i++) {
        const b = grp(w); b.rotation.z = (-(i * 90 + 20) * Math.PI) / 180;
        b.add(C('y', 0.035, 1.04, M.woodD(), 0, 0.52), B(0.24, 0.8, 0.02, i ? M.white() : M.yellow(), 0.16, 0.58, 0));
        for (const y of [0.2, 0.42, 0.62, 0.82, 0.98]) b.add(B(0.25, 0.02, 0.035, M.woodD(), 0.16, y));
      }
      w.add(C('z', 0.15, 0.16, M.red()), C('z', 0.055, 0.4, M.steel(), 0, 0, 0.16), C('z', 0.055, 0.34, M.steelD(), 0, 0, -0.16));
      const wind = spray(16, 0xffffff, 0.35, (u, s, p) => { p.set(-1.0 + 2 * s, -0.7 + 1.5 * ((s * 7) % 1), 1.0 - 1.2 * u); return 0.03 * Math.sin(Math.PI * u); }, 0.6);
      g.add(wind.o);
      return { group: g, front: 0.34, floor: fl, update: (_t, s) => { w.rotation.z = -s.out; wind.set(s.dt, s.mode === 'run'); } };
    }
  },
  river: {
    build() { // 둑 위의 강에서 물이 관으로 흘러나온다
      const g = grp();
      const fl = 96 * U;
      const x0 = -1.65; const x1 = -0.3; const W = x1 - x0; const cx = (x0 + x1) / 2;
      g.add(B(W, fl - 0.2, 1.3, M.soil(), cx, -fl + (fl - 0.2) / 2, 0), B(W, 0.42, 0.3, M.grass(), cx, 0.02, -0.52), B(W, 0.36, 0.14, M.grass(), cx, -0.01, 0.58), B(0.14, fl + 0.24, 1.3, M.stoneD(), x1, (0.24 - fl) / 2, 0));
      const wt = B(W - 0.02, 0.24, 0.9, M.waterSolid(), cx, -0.07, 0.06); g.add(wt);
      for (const [x, y, z, r] of [[-1.42, 0.55, -0.52, 0.24], [-0.95, 0.5, -0.55, 0.19]] as number[][]) g.add(C('y', 0.045, 0.34, M.woodD(), x, y! - 0.25, z), S(r!, M.grass(), x, y, z), S(r! * 0.7, M.paint(0x8fbf78), x! + 0.1, y! + 0.12, z! + 0.05));
      for (const [x, z] of [[-1.3, 0.3], [-0.7, -0.2], [-0.55, 0.38]] as number[][]) g.add(S(0.09, M.stone(), x, 0.03, z, 0.6));
      const p = new Pipe([[x1 + 0.03, 0, 0], [0, 0, 0]], 'water', 0.14); g.add(p.group, T('x', 0.14, 0.23, 0.08, M.steelD(), x1 + 0.1, 0));
      const waves = Array.from({ length: 9 }, (_, i) => { const o = B(0.16, 0.012, 0.025, M.white(), 0, 0.055, -0.3 + (i % 3) * 0.32); o.castShadow = false; g.add(o); return o; });
      return { group: g, floor: fl, update: (_t, s) => { p.set(s.out); waves.forEach((o, i) => { o.position.x = x0 + 0.1 + mod(s.out * 0.7 * U + i * 0.41, W - 0.3); }); } };
    }
  },
  fire: {
    build() {
      const g = grp();
      const fl = 96 * U; const X = -66 * U;
      const bm = M.brick();
      const H = fl + 0.3; const y = (0.3 - fl) / 2;
      g.add(B(1.3, H, 0.1, bm, X, y, -0.46), B(0.2, H, 1.0, bm, X - 0.55, y), B(0.2, H, 1.0, bm, X + 0.55, y), B(1.3, 0.24, 1.0, bm, X, 0.3), B(1.44, 0.1, 1.12, M.stoneD(), X, 0.47), B(1.3, 0.14, 1.0, M.stoneD(), X, -fl + 0.07), B(0.94, 0.9, 0.02, M.black(), X, -0.4, -0.4));
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.add(B(0.2, 0.012, 0.01, M.cream(), X + s * 0.55, -fl + 0.25 + k * 0.22, 0.503));
      for (let i = 0; i < 4; i++) { const l = C('x', 0.07, 0.8, M.woodD(), X, -fl + 0.22 + (i > 1 ? 0.11 : 0), i % 2 ? 0.16 : -0.14); l.rotation.y = i > 1 ? 0.7 : -0.25 + i * 0.5; g.add(l); }
      const fs = [-0.24, 0, 0.24].map((x, i) => { const f = flames(5, i === 1 ? 1.5 : 1.1); f.o.position.set(X + x, -fl + 0.3, 0); g.add(f.o); return f; });
      const p = new Pipe([[X + 0.6, 0, 0], [0, 0, 0]], 'heat', 0.13); g.add(p.group);
      return { group: g, floor: fl, update: (t, s) => { fs.forEach((f, i) => f.set(t + i, s.mode === 'run' ? 1.15 : 0.8)); p.set(s.out); } };
    }
  },
  steam_supply: {
    build() {
      const g = grp();
      const fl = 96 * U; const X = -70 * U;
      const R = 0.52;
      g.add(spun([[0, -0.98], [0.3, -0.94], [R - 0.04, -0.8], [R, -0.68], [R, 0.52], [R - 0.04, 0.64], [0.3, 0.78], [0, 0.82]], M.steel(), 48, X, 0, 0), T('y', R, R + 0.03, 0.09, M.brass(), X, 0.4), T('y', R, R + 0.03, 0.09, M.brass(), X, -0.56), C('y', 0.1, 0.2, M.brass(), X, 0.88), C('y', 0.15, 0.06, M.brassD(), X, 0.98));
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * TAU) / 4; g.add(C('y', 0.06, 0.5, M.iron(), X + 0.38 * Math.cos(a), -fl + 0.25, 0.38 * Math.sin(a))); }
      const d = grp(g, X, 0, R + 0.03);
      d.add(T('z', 0.2, 0.25, 0.1, M.brass()), C('z', 0.21, 0.04, M.white()));
      const n = grp(d, 0, 0, 0.03); n.add(B(0.025, 0.2, 0.012, M.red(), 0, 0.07), C('z', 0.03, 0.03, M.black()));
      const puff = spray(10, 0xffffff, 0.6, (u, k, p) => { p.set(X + (k - 0.5) * 0.3 * u, 1.02 + 0.35 * u, 0.1 * Math.sin(k * 20) * u); return 0.03 + 0.06 * u * (1.2 - u); }, 0.7);
      const p = new Pipe([[X + R - 0.03, 0, 0], [0, 0, 0]], 'steam', 0.13); g.add(puff.o, p.group, flange('x', 0.13, X + R + 0.06, 0));
      return { group: g, floor: fl, update: (t, s) => { n.rotation.z = -0.9 - 0.06 * Math.sin(t * 11); puff.set(s.dt, s.mode === 'run'); p.set(s.out); } };
    }
  }
} satisfies ModelMap;
