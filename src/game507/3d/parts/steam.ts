// 증기 묶음 (2D: public/game507/js/parts/steam.js). 밝은 관 = 살아 있는 증기, 어두운 관 = 일을 마치고 나가는 증기
import * as THREE from 'three';
import { mesh } from '../../../models/parts/geom';
import { bevelGear } from '../../../mm507/kit/gear';
import { B, C, clamp, ease, flange, grp, M, mod, type P2, type P3, Pipe, plate, S, sign, spray, spun, strut, T, TAU, tr, U, V } from '../kit';
import { transfer } from '../shared';
import type { ModelMap } from '../types';

const LIVE = 0xffffff;
const USED = 0x8e6ad8; // 일을 마치고 나가는 증기(배기): 새 증기(흰색)와 헷갈리지 않게 보라색
const LIVE_DOT = 0xf4f8fb;
const USED_DOT = 0x6a3fc0;
/** 산 증기와 폐증기가 번갈아 지나는 길 */
function duct(g: THREE.Group, pts: P3[], r = 0.075): (live: boolean, dpx: number) => void {
  const p = new Pipe(pts, 'steam', r);
  g.add(p.group);
  let q = 0;
  return (live, d) => { q += live ? d : -d; p.set(q); p.tint(live ? LIVE : USED, live ? LIVE_DOT : USED_DOT); };
}
/** 늘어났다 줄었다 하는 방 안의 증기(축 x) */
function chamber(r: number): { o: THREE.Mesh; set(x0: number, x1: number, live: boolean): void } {
  const m = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, roughness: 0.4, depthWrite: false });
  const o = mesh(new THREE.CylinderGeometry(r, r, 1, 30).rotateZ(Math.PI / 2), m);
  o.castShadow = false;
  return { o, set: (a, b, live) => { o.scale.x = Math.max(0.001, b - a); o.position.x = (a + b) / 2; m.color.set(live ? 0xf6fbff : USED); } };
}

export default {
  boiler: {
    build(c) {
      const g = grp();
      const X = 0.85; const Y = 0.78; const R = 0.46;
      // 벽돌 아궁이
      g.add(B(1.72, 0.1, 0.98, M.brick(), X, 0.37, 0), B(1.72, 0.86, 0.1, M.brick(), X, -0.06, -0.44), B(0.14, 0.86, 0.98, M.brick(), X - 0.79, -0.06, 0), B(0.14, 0.86, 0.98, M.brick(), X + 0.79, -0.06, 0), B(1.72, 0.1, 0.98, M.stoneD(), X, -0.45, 0), B(1.44, 0.03, 0.8, M.black(), X, -0.38, 0));
      for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) g.add(B(0.02, 0.18, 0.02, M.cream(), i ? 1.66 : 0.05, -0.38 + k * 0.22, 0.485));
      // 물이 든 통: 앞이 비쳐 보인다
      const shell = mesh(new THREE.CylinderGeometry(R, R, 1.4, 44, 1, true).rotateZ(Math.PI / 2), M.glass());
      shell.position.set(X, Y, 0); shell.castShadow = false;
      const s = new THREE.Shape();
      s.absarc(0, 0, R - 0.03, Math.PI, TAU, false); s.closePath();
      const water = mesh(new THREE.ExtrudeGeometry(s, { depth: 1.38, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI / 2), M.water());
      water.position.set(X - 0.69, Y + 0.06, 0); water.castShadow = false;
      const cap: P2[] = [[0, 0.14], [0.2, 0.125], [0.38, 0.07], [R + 0.03, 0], [R + 0.03, -0.05], [0, -0.05]];
      const e1 = spun(cap, M.steelD()); e1.rotation.z = -Math.PI / 2; e1.position.set(X + 0.68, Y, 0);
      const e2 = spun(cap, M.steelD()); e2.rotation.z = Math.PI / 2; e2.position.set(X - 0.68, Y, 0);
      g.add(water, shell, e1, e2, T('x', R, R + 0.03, 0.08, M.brass(), X - 0.28, Y), T('x', R, R + 0.03, 0.08, M.brass(), X + 0.28, Y));
      g.add(C('y', 0.19, 0.2, M.brass(), X, Y + R + 0.05), S(0.19, M.brass(), X, Y + R + 0.15, 0, 0.5));
      const out = new Pipe([[X, Y + R + 0.15, 0], [X, 1.66, 0], [1.84, 1.66, 0], [1.84, 60 * U, 0], [2, 60 * U, 0]], 'steam', 0.11);
      // 불은 동력원(불)에만 있다. 아궁이 안에는 불에서 온 열기가 지나가는 관만 둔다
      const heat = new Pipe([[0, 0, 0], [0.35, 0, 0], [0.35, -0.22, 0], [0.7, -0.22, 0], [0.7, 0.12, 0], [1.05, 0.12, 0], [1.05, -0.22, 0], [1.4, -0.22, 0], [1.4, 0.12, 0]], 'heat', 0.1);
      g.add(out.group, heat.group);
      const bub = spray(22, 0xffffff, 1, (u, k, p) => { p.set(X - 0.6 + k * 1.2, Y - 0.34 + u * 0.38, 0.24 * Math.sin(k * 40)); return 0.02 + 0.03 * u; }, 0.9);
      const vap = spray(18, 0xffffff, 0.7, (u, k, p) => { p.set(X + (k - 0.5) * 1.2 * (1 - u * u), Y + 0.1 + u * 0.5, 0.2 * Math.sin(k * 50) * (1 - u)); return 0.035 + 0.05 * u * (1 - u); }, 0.55);
      g.add(bub.o, vap.o);
      void c;
      return {
        group: g, out: [160 * U, 60 * U, 0], floor: 0.5,
        update(_t, q) {
          const run = q.mode === 'run';
          out.set(q.out); heat.set(q.in);
          bub.set(q.dt, run); vap.set(q.dt, run);
        }
      };
    }
  },
  safety_valve: {
    build(c) {
      const g = grp();
      const X = 46 * U;
      const p = new Pipe([[0, 0, 0], [2, 0, 0]], 'steam', 0.15);
      g.add(p.group, flange('x', 0.15, X - 0.24, 0), flange('x', 0.15, X + 0.24, 0), flange('x', 0.15, 1.9, 0));
      c.stand(0.25, -0.16, 0, 'leg', 0.14); c.stand(1.75, -0.16, 0, 'leg', 0.14);
      g.add(C('y', 0.17, 0.5, M.brass(), X, 0.42), T('y', 0.13, 0.25, 0.08, M.brassD(), X, 0.69));
      // 지레: 왼쪽 끝이 받침점, 오른쪽 끝에 추
      const PX = 6 * U;
      const PY = 78 * U;
      g.add(B(0.1, 1.0, 0.1, M.steelD(), PX, 0.47, -0.02), C('z', 0.05, 0.3, M.steel(), PX, PY, 0.02));
      const disc = grp(g, X, 0.73);
      disc.add(C('y', 0.17, 0.07, M.red()), C('y', 0.045, 0.22, M.red(), 0, 0.14));
      const lev = grp(g, PX, PY);
      lev.add(B(1.46, 0.09, 0.1, M.brass(), 0.69, 0, 0.02), C('z', 0.07, 0.16, M.steelD(), 0, 0, 0.02), C('z', 0.03, 0.2, M.steelD(), 1.3, 0, 0.02));
      const wt = grp(g);
      wt.add(C('y', 0.02, 0.18, M.steel(), 0, -0.08, 0.02), C('y', 0.2, 0.36, M.iron(), 0, -0.34, 0.02, 0.15));
      const tag = sign(tr('추'), 0.22, 0.18, '#4d6076', '#ffffff'); tag.position.set(0, -0.35, 0.22); wt.add(tag);
      // 압력계
      const gx = 1.85;
      g.add(C('y', 0.05, 0.5, M.brass(), gx, 0.36));
      const dial = grp(g, gx, 0.82, 0.08);
      dial.rotation.y = -0.15;
      dial.add(T('z', 0.27, 0.33, 0.14, M.brass()), C('z', 0.28, 0.06, M.white(), 0, 0, -0.02));
      const zone = mesh(new THREE.RingGeometry(0.18, 0.25, 24, 1, -0.6, 1.1), M.red()); zone.position.z = 0.02; dial.add(zone);
      const nd = grp(dial, 0, 0, 0.035); nd.add(B(0.24, 0.03, 0.015, M.red(), 0.08, 0), C('z', 0.035, 0.03, M.black()));
      const jet = spray(30, 0xffffff, 1.2, (u, k, q) => { const a = k * TAU * 7; const r = 0.16 + 0.55 * u; q.set(X + Math.cos(a) * r, 0.76 + 0.2 * u + 0.5 * u * u, Math.sin(a) * r); return 0.05 + 0.1 * u * (1.2 - u); }, 0.7);
      g.add(jet.o);
      return {
        group: g, out: [2, 0, 0],
        update(_t, s) {
          const run = s.mode === 'run';
          const u = mod(s.in / 300, 1);
          const open = run ? ease((u - 0.55) / 0.07) * (1 - ease((u - 0.9) / 0.08)) : 0;
          const pr = run ? (u < 0.55 ? u / 0.55 : u < 0.9 ? 1 - (u - 0.55) * 0.9 : ((1 - u) / 0.1) * 0.68) : 0.15;
          const h = 9 * open;
          const q = h / 40;
          p.set(s.in);
          disc.position.y = 0.73 + h * U;
          lev.rotation.z = q;
          wt.position.set(PX + 1.3 * Math.cos(q), PY + 1.3 * Math.sin(q), 0);
          nd.rotation.z = Math.PI - pr * (Math.PI + 0.1);
          jet.set(s.dt, open > 0.3);
        }
      };
    }
  },
  slide_valve: {
    build(c) {
      const g = grp();
      const P = (x: number, y: number, z = 0): P3 => [(x - 18) * U, (72 - y) * U, z];
      const X = 70 * U;
      const yS = -28 * U; // 밸브가 미끄러지는 면
      // 증기 상자: 앞은 유리
      const bx = (x: number, y: number, w: number, h: number, d: number, m: THREE.Material, z = 0): void => { g.add(B(w, h, d, m, x, y, z)); };
      const m = M.steel();
      bx(X, 0.47, 1.5, 0.07, 0.56, m); bx(X - 0.72, 0.08, 0.07, 0.85, 0.56, m); bx(X + 0.72, 0.08, 0.07, 0.85, 0.56, m); bx(X, 0.08, 1.5, 0.85, 0.05, M.steelD(), -0.26);
      const gl = B(1.4, 0.76, 0.02, M.glass(), X, 0.09, 0.27); gl.castShadow = false; g.add(gl);
      // 구멍 세 개가 뚫린 바닥
      for (const [a, b] of [[28, 53], [67, 81], [95, 109], [123, 148]] as P2[]) bx(((a + b) / 2 - 18) * U, yS - 0.045, (b - a) * U, 0.09, 0.56, M.iron());
      bx(X, yS - 0.5, 1.5, 0.82, 0.06, M.iron(), -0.25);
      c.stand(X - 0.45, yS - 0.9, -0.2, 'leg', 0.18); c.stand(X + 0.45, yS - 0.9, -0.2, 'leg', 0.18);
      const o: P3 = P(182, 100);
      const A = duct(g, [P(60, 98, 0.02), P(60, 162, 0.02), P(158, 162, 0.1), [o[0] - 0.2, o[1] - 0.02, 0.09], [o[0], o[1], 0.06]], 0.085);
      const Bd = duct(g, [P(116, 98, 0.02), P(116, 136, 0.02), P(150, 136, -0.08), [o[0] - 0.22, o[1], -0.09], [o[0], o[1], -0.06]], 0.085);
      const E = duct(g, [P(88, 98, -0.02), P(88, 186, -0.02)], 0.08);
      { const q = sign(tr('배기'), 0.3, 0.17, '#fffdf7', '#6a3fc0'); q.position.set(...P(88, 176, 0.13)); g.add(q); }
      const inn = new Pipe([[0, 0, 0], [0.2, 0, 0]], 'steam', 0.13);
      g.add(inn.group, flange('x', 0.13, 0.1, 0), T('x', 0.1, 0.2, 0.08, M.steelD(), o[0] - 0.03, o[1], 0));
      for (const [t, x, y] of [['A', 60, 150], ['B', 116, 122]] as [string, number, number][]) { const q = sign(t, 0.17, 0.17, '#fffdf7', '#c93a2b'); q.position.set(...P(x, y, 0.13)); g.add(q); }
      // D 자 밸브
      const s = new THREE.Shape();
      ([[-35, 0], [-35, 30], [-27, 38], [27, 38], [35, 30], [35, 0], [20, 0], [20, 16], [14, 22], [-14, 22], [-20, 16], [-20, 0]] as P2[]).forEach(([x, y], i) => (i ? s.lineTo(x * U, y * U) : s.moveTo(x * U, y * U)));
      s.closePath();
      const val = grp(g, X, yS);
      val.add(plate(s, 0.4, M.red(), 0, 0, 0.02), C('x', 0.045, 0.6, M.chrome(), 0.7, 0.3, 0)); // 밸브 막대: 가장 멀리 나와도 다음 칸의 관에 닿지 않는 길이
      g.add(T('x', 0.05, 0.11, 0.14, M.brass(), X + 0.78, yS + 0.3, 0));
      let left = true;
      const puff = spray(16, 0xffffff, 1.1, (u, k, p) => { const tx = P(left ? 54 : 122, 0)[0]; const a = Math.min(1, u * 1.35); p.set(0.22 + (tx - 0.22) * a, u < 0.74 ? 0.2 + 0.14 * k : 0.2 + 0.14 * k - ((u - 0.74) / 0.26) * (0.6 + 0.14 * k), 0.12 * Math.sin(k * 30)); return 0.045; }, 0.8);
      g.add(puff.o);
      let last = 0;
      return {
        group: g, out: o,
        update(_t, q) {
          const k = Math.cos(q.phase);
          left = k > 0;
          val.position.x = X + 15 * k * U;
          const d = q.mode === 'run' ? q.in - last : 0;
          last = q.in;
          A(left, d); Bd(!left, d); E(false, -d); inn.set(q.in);
          puff.set(q.dt, q.mode === 'run');
        }
      };
    }
  },
  steam_cylinder: {
    build(c) {
      const g = grp();
      const valved = c.thumb || c.inSig.traits.valved === true;
      const Y = -18 * U; const R = 0.34;
      const x0 = 26 * U; const x1 = 118 * U;
      const A = duct(g, [[0, 0, 0.06], [0.14, 0, 0.06], [0.14, 0.34, 0.06], [40 * U, 0.34, 0.06], [40 * U, 0.1, 0.02]]);
      const Bd = duct(g, [[0, 0, -0.06], [0.06, 0, -0.06], [0.06, 0.56, -0.06], [104 * U, 0.56, -0.06], [104 * U, 0.1, -0.02]]);
      g.add(T('x', 0.1, 0.19, 0.08, M.steelD(), 0.03, 0));
      const L = chamber(R - 0.01);
      const Rr = chamber(R - 0.01);
      L.o.position.y = Rr.o.position.y = Y;
      const shell = mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.02, x1 - x0, 44, 1, true).rotateZ(Math.PI / 2), M.glass());
      shell.position.set((x0 + x1) / 2, Y, 0); shell.castShadow = false;
      const pis = grp(g, 0, Y);
      pis.add(C('x', R, 16 * U, M.brass()), T('x', R - 0.02, R + 0.005, 0.03, M.steelD(), -0.04), T('x', R - 0.02, R + 0.005, 0.03, M.steelD(), 0.04), C('x', 0.065, 100 * U, M.chrome(), 50 * U, 0), B(0.16, 0.42, 0.2, M.steel(), 104 * U, 0.12), C('x', 0.055, 0.125, M.steel(), 109 * U, -Y)); // 크로스헤드는 가장 깊이 들어와도 패킹 밖에 머문다
      g.add(L.o, Rr.o, shell, C('x', R + 0.1, 0.1, M.steelD(), x0 - 0.05, Y), T('x', 0.07, R + 0.1, 0.1, M.steelD(), x1 + 0.05, Y), T('x', 0.07, 0.16, 0.18, M.brassD(), x1 + 0.16, Y), C('y', 0.11, 0.1, M.steelD(), 40 * U, Y + R + 0.05), C('y', 0.11, 0.1, M.steelD(), 104 * U, Y + R + 0.05));
      for (const a of [0.8, 2.4, 3.9, 5.5]) g.add(C('x', 0.028, x1 - x0 + 0.24, M.steelD(), (x0 + x1) / 2, Y + Math.sin(a) * (R + 0.06), Math.cos(a) * (R + 0.06)));
      for (const x of [x0 + 0.08, x1 - 0.08]) { g.add(B(0.16, 0.2, 0.5, M.iron(), x, Y - R - 0.13)); c.stand(x, Y - R - 0.2, 0, 'leg', 0.16); } // 받침은 실린더 통 아래에만
      let left = true;
      let px = 0;
      const dots = spray(16, 0xffffff, 1.3, (u, k, p) => { const a = left ? x0 + 0.05 : x1 - 0.05; const b = px + (left ? -1 : 1) * 0.14; p.set(a + (b - a) * u, Y + R * 0.75 * Math.sin(k * 40), R * 0.75 * Math.cos(k * 40)); return 0.035; }, 0.95);
      g.add(dots.o);
      let last = 0;
      return {
        group: g, out: [186 * U, 0, 0],
        update(_t, s) {
          const run = s.mode === 'run';
          const x = valved ? s.out : run ? 28 * Math.sin(Math.min(s.phase, Math.PI / 2)) : 0;
          left = valved ? Math.cos(s.phase) > 0 : true;
          const stop = !valved && s.phase > Math.PI / 2;
          const d = run && !stop ? s.in - last : 0;
          last = s.in;
          px = (72 + x) * U;
          pis.position.x = px;
          L.set(x0, px - 0.1, left); Rr.set(px + 0.1, x1, !left);
          A(left, d); Bd(!left, d);
          dots.set(s.dt, run && !stop);
        }
      };
    }
  },
  governor: {
    build(c) { // 가로축을 베벨기어로 세워 공을 돌린다. 축은 그대로 앞으로 지나가 청록 벨트로 다음 칸에 넘긴다
      const g = grp();
      const v = c.inSig.axis === 'v';
      const r = 0.27;
      const N = 14;
      const mk = (): THREE.Group => bevelGear(N, (2 * r) / N, { width: 0.12, bore: 0.05 });
      const Z = v ? 0 : r;
      const spin = grp(g, 0, 0, Z); // 세운 축
      let a: THREE.Group | null = null;
      let set: (x: number) => void;
      if (v) {
        const q = grp(g); q.rotation.x = -Math.PI / 2;
        set = transfer(q, 1.5, 0.3);
      } else {
        a = mk(); g.add(a);
        const b = mk(); b.rotation.x = Math.PI / 2; b.rotation.y = Math.PI / N; b.position.y = r; spin.add(b);
        g.add(C('z', 0.055, 0.95, M.steel(), 0, 0, 0.45));
        set = transfer(g, 1.5, 0.82);
      }
      const T0 = 1.72; const A = 62 * U; const K = 38 * U;
      spin.add(C('y', 0.05, T0 - (v ? 0 : r) + 0.1, M.steel(), 0, (T0 + (v ? 0 : r) + 0.1) / 2), C('y', 0.12, 0.14, M.brassD(), 0, T0 + 0.06), B(0.3, 0.07, 0.12, M.brassD(), 0, T0));
      const arms = [1, -1].map((d) => { const u = strut(0.035, M.brass()); const l = strut(0.03, M.steel()); const b = S(0.15, M.brass()); spin.add(u.o, l.o, b); return { d, u, l, b }; });
      const sl = grp(spin);
      sl.add(C('y', 0.15, 0.2, M.teal()), T('y', 0.06, 0.19, 0.05, M.tealD(), 0, 0.1), T('y', 0.06, 0.19, 0.05, M.tealD(), 0, -0.1), B(0.03, 0.14, 0.02, M.yellow(), 0, 0, 0.15));
      // 축을 잡아 주는 팔
      const yB = v ? 0.55 : 0.52;
      g.add(T('y', 0.055, 0.13, 0.14, M.iron(), 0, yB, Z), B(0.1, 0.1, 0.5, M.iron(), 0, yB, Z - 0.34)); c.stand(0, yB + 0.04, Z - 0.6, 'leg', 0.12);
      // 공이 벌어질수록 닫히는 증기 관의 문
      const vx = 1.02;
      const vz = Z - 0.3;
      const yP = 0.3; // 증기 관 높이
      const py = 0.8; // 지레 받침점: 공이 도는 길 아래로 지레가 지나가도록 낮게 둔다
      const pipe = new Pipe([[vx - 0.45, yP, vz], [vx + 0.45, yP, vz]], 'steam', 0.16);
      const gate = grp(g, vx, 0, vz);
      gate.add(C('y', 0.03, 0.1, M.steelD(), 0, -0.045), B(0.05, 0.3, 0.3, M.red(), 0, -0.233));
      const lev = strut(0.035, M.teal());
      g.add(pipe.group, lev.o, C('y', 0.05, py - 0.34, M.steelD(), 0.62, (py + 0.38) / 2, vz - 0.05), C('z', 0.03, 0.3, M.steelD(), 0.62, py, (Z + vz) / 2 - 0.06));
      for (const z of [-0.175, 0.175]) g.add(B(0.05, 0.36, 0.03, M.brassD(), vx, yP + 0.32, vz + z)); // 문이 오르내리는 길잡이
      c.stand(0.62, 0.4, vz - 0.05, 'leg', 0.1); c.stand(vx + 0.38, yP - 0.14, vz, 'leg', 0.12);
      g.add(T('x', 0.16, 0.21, 0.07, M.steelD(), vx - 0.42, yP, vz), T('x', 0.16, 0.21, 0.07, M.steelD(), vx + 0.42, yP, vz));
      const sp = c.inSig.speed || 1;
      const TH0 = 0.4; // 멈췄을 때 팔이 벌어진 각: 아래 막대가 공 옆을 지나갈 만큼은 벌려 둔다
      const goal = TH0 + 0.04 + (0.62 * sp) / (sp + 2);
      let open = 0;
      return {
        group: g, out: v ? [1.5, 0.3, 0] : [1.5, 0, 0.82], front: 0.2, nose: 0.3,
        update(_t, s) {
          const run = s.mode === 'run';
          if (!run) open = 0; else open += (1 + 0.05 * Math.sin(s.in / 5) - open) * Math.min(1, s.dt * 2.2);
          const th = TH0 + (goal - TH0) * open;
          if (a) a.rotation.z = -s.in;
          spin.rotation.y = -s.in;
          set(s.in);
          const sy = T0 - 2 * K * Math.cos(th) - 0.1;
          for (const m of arms) {
            const x = m.d * A * Math.sin(th);
            const y = T0 - A * Math.cos(th);
            m.u.set(V(m.d * 0.06, T0, 0), V(x, y, 0));
            m.l.set(V((x * 38) / 62, T0 - K * Math.cos(th), 0), V(m.d * 0.07, sy + 0.08, 0));
            m.b.position.set(x, y, 0);
          }
          sl.position.y = sy;
          const up = clamp((sy - (T0 - 2 * K * Math.cos(TH0) - 0.1)) / 0.42);
          const gy = py - ((sy - py) * (vx - 0.62)) / 0.46; // 지레는 받침점을 지나는 곧은 막대
          lev.set(V(0.16, sy, Z), V(vx, gy, vz));
          gate.position.y = gy - 0.02 * up;
          pipe.set(Math.abs(s.in) * 10);
        }
      };
    }
  }
} satisfies ModelMap;
