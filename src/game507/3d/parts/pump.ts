// 펌프·물·공기 묶음 (2D: public/game507/js/parts/pump.js)
import * as THREE from 'three';
import { lathe, mesh } from '../../../models/parts/geom';
import { bevelGear } from '../../../mm507/kit/gear';
import { B, C, clamp, flange, grp, M, mod, type P2, type P3, pin, Pipe, plate, Rope, S, sheave, sign, spray, T, TAU, U, V } from '../kit';
import { elbow, glassTube, topDrive, trend, tub } from '../shared';
import type { Ctx, ModelMap } from '../types';

const EK = 0.65;
const PI = Math.PI;
const clearWater = (w: number, h: number, d: number, x: number, y: number, z = 0): THREE.Mesh => { const o = B(w, h, d, M.water(), x, y, z); o.castShadow = false; return o; };

/** 나선 날개(축 y, 길이 L 아래로). hand 1 = 오른나사 */
function helix(r: number, r0: number, pitch: number, L: number, hand: number, m: THREE.Material): THREE.Group {
  const g = grp();
  const n = Math.round((L / pitch) * 28);
  const pos: number[] = []; const idx: number[] = []; const rim: P3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / 28) * TAU;
    const y = -L + (i / 28) * pitch;
    const c = Math.cos(a); const s = -Math.sin(a) * hand;
    pos.push(r0 * c, y, r0 * s, r * c, y, r * s);
    if (i % 2 === 0) rim.push([r * c, y, r * s]);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals();
  const mm = (m as THREE.MeshStandardMaterial).clone(); mm.side = THREE.DoubleSide; mm.userData = {};
  g.add(mesh(q, mm), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.map((p) => V(...p))), n * 2, 0.02, 8, false), m));
  return g;
}
const isPull = (c: Ctx): boolean => c.ropeIn || (c.inSig.kind === 'lin' && c.inSig.dir < 0);

export default {
  piston_pump: {
    build(c) {
      const g = grp();
      const v = c.inSig.axis === 'v';
      const ox = v ? 26 : 18;
      const X = (x: number): number => (x - ox) * U;
      // 실린더 뒤 뚜껑(66px)은 그대로 두고 그 안쪽을 30px 늘렸다: 피스톤이 가장 물러나도 뒤 뚜껑을 뚫지 않는다
      const Xc = (x: number): number => X(x + 30);
      const el = v ? elbow(g, c, 1) : null;
      const Y = el ? el.y : 0;
      const R = 0.22;
      const fl = -1.3; // 물통 바닥
      g.add(glassTube(R, X(66), Xc(158), Y), T('x', 0.07, R + 0.08, 0.14, M.brass(), X(64), Y));
      const wt = mesh(new THREE.CylinderGeometry(R - 0.01, R - 0.01, 1, 30).rotateZ(PI / 2), M.water()); wt.castShadow = false;
      const pl = grp(g, 0, Y);
      pl.add(C('x', R - 0.005, 0.4, M.red(), -0.2), T('x', R - 0.03, R, 0.03, M.black(), -0.12), T('x', R - 0.03, R, 0.03, M.black(), -0.26));
      const rod = C('x', 0.055, 1, M.chrome(), 0, Y);
      const pn = pin(0, Y, 0, 0.045, 0.26);
      g.add(wt, rod, pn);
      const t = tub(Xc(108), Xc(186), fl, 0.5, 0.8, 0.38); g.add(t);
      const up = new Pipe([[Xc(142), fl + 0.14, 0], [Xc(142), Y - R, 0]], 'water', 0.11);
      const out = new Pipe(Y ? [[Xc(154), Y, 0], [Xc(172), Y, 0], [Xc(172), 0, 0], [Xc(188), 0, 0]] : [[Xc(154), 0, 0], [Xc(188), 0, 0]], 'water', 0.12);
      g.add(up.group, out.group);
      // 빨아들이는 밸브 상자
      const vy = -0.62;
      const box = B(0.34, 0.26, 0.34, M.glass(), Xc(142), vy); box.castShadow = false;
      g.add(box, T('y', 0.09, 0.21, 0.05, M.steelD(), Xc(142), vy - 0.14), T('y', 0.1, 0.21, 0.05, M.steelD(), Xc(142), vy + 0.14));
      const flap = grp(g, Xc(133), vy - 0.1); flap.add(C('y', 0.11, 0.035, M.red(), 0.11, 0), C('z', 0.025, 0.24, M.steelD()));
      c.stand(X(92), Y - R - 0.06, 0, 'leg', 0.16); g.add(B(0.18, 0.1, 0.4, M.iron(), X(92), Y - R - 0.04)); // 받침은 실린더 밑면에 닿는다
      const k = trend();
      let suck = 0; let last: number | null = null; let sum = 0; let prevOut = 0;
      return {
        group: g, out: [Xc(188), 0, 0], floor: -fl,
        update(_t, s) {
          const e = el ? el.at(s.in) : s.in * U;
          const face = Xc(103) + (el ? s.in * EK * U : s.in * U);
          const d = k(s.in, s.dt);
          const run = s.mode === 'run';
          rod.scale.x = face - 0.3 - e; rod.position.x = (face - 0.3 + e) / 2; pn.position.x = e;
          pl.position.x = face;
          wt.scale.x = Xc(158) - face; wt.position.set((Xc(158) + face) / 2, Y, 0);
          // 나가는 물이 되돌아온 적이 있으면 뒤에 밸브가 없는 것이다
          if (run && s.out < prevOut - 0.01) sum = 1; if (!run) sum = 0; prevOut = s.out;
          const valve = sum === 0;
          if (last !== null && run && valve && s.in < last) suck += last - s.in; last = s.in;
          up.set(suck * 1.5); out.set(s.out);
          flap.rotation.z = valve && run ? 1.05 * Math.max(0, -d) : 0;
        }
      };
    }
  },
  check_valve: {
    build(c) {
      const g = grp();
      const X = 80 * U;
      const R = 0.5;
      const p1 = new Pipe([[0, 0, 0], [X - 0.38, 0, 0]], 'water', 0.17);
      const p2 = new Pipe([[X + 0.38, 0, 0], [2, 0, 0]], 'water', 0.17);
      const pro: P2[] = [[0.2, -0.62], [0.24, -0.56], [0.42, -0.4], [R, -0.18], [R, 0.18], [0.42, 0.4], [0.24, 0.56], [0.2, 0.62]];
      const body = mesh(lathe(pro, 44).rotateZ(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x7cc4ec, roughness: 0.1, transparent: true, opacity: 0.4, depthWrite: false })); body.position.x = X; body.castShadow = false;
      const hinge = V(X + 0.06, 0.36);
      const seat = grp(g, hinge.x, hinge.y); seat.rotation.z = -0.1;
      seat.add(T('x', 0.24, 0.44, 0.07, M.brass(), -0.1, -0.36));
      const flap = grp(g, hinge.x, hinge.y);
      const fd = grp(flap); fd.rotation.z = -0.1;
      fd.add(C('x', 0.29, 0.06, M.red(), -0.03, -0.36), B(0.05, 0.3, 0.12, M.red(), -0.01, -0.12), C('z', 0.045, 0.4, M.steelD()));
      g.add(p1.group, p2.group, body, T('x', 0.17, 0.33, 0.09, M.brass(), X - 0.6), T('x', 0.17, 0.33, 0.09, M.brass(), X + 0.6), C('y', 0.3, 0.1, M.brassD(), X + 0.02, 0.5), T('z', R, R + 0.05, 0.1, M.brassD(), X, 0));
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = (i * TAU) / 6; g.add(C('x', 0.03, 0.05, M.steelD(), X + s * 0.66, 0.26 * Math.sin(a), 0.26 * Math.cos(a))); }
      c.stand(X, -R - 0.02, 0, 'leg', 0.2);
      const dots = spray(12, 0xffffff, 0.9, (u, k, p) => { const a = k * TAU * 5; const w = Math.sin(PI * u) * 0.28; p.set(X - 0.5 + u, w * Math.sin(a) * 0.8 - 0.05, w * Math.cos(a)); return 0.03; }, 0.9);
      g.add(dots.o);
      const k = trend();
      let o = 0;
      return {
        group: g, out: [2, 0, 0],
        update(_t, s) {
          const d = k(s.in, s.dt);
          const run = s.mode === 'run';
          if (!run) o = 0; else o += (clamp(d * 1.4) - o) * Math.min(1, s.dt * 12);
          flap.rotation.z = 0.95 * o;
          p1.set(s.in); p2.set(s.out); dots.set(s.dt * o, run && o > 0.2);
        }
      };
    }
  },
  archimedes_screw: {
    axisAware: true,
    build(c) {
      const g = grp();
      const v = c.inSig.axis === 'v';
      const y0 = v ? 0.8 : 0;
      const hand = c.inSig.dir < 0 ? -1 : 1; // 도는 방향에 맞는 감김: 물은 늘 위로
      const SP = 34 * U; const SR = 0.25; const SL = 1.7;
      const r = 0.2; const N = 12;
      const P = V(1.6, y0);
      const q = grp(g, P.x, P.y); q.rotation.z = -PI / 4; // 안쪽 좌표의 y 가 오른쪽 위를 향한다
      const top = -r - 0.2;
      const scr = grp(q);
      scr.add(helix(SR - 0.02, 0.05, SP, SL, hand, M.brass()), C('y', 0.05, SL + 0.3, M.steel(), 0, -SL / 2 + 0.02));
      scr.position.y = top;
      const sh = mesh(new THREE.CylinderGeometry(SR + 0.02, SR + 0.02, SL, 36, 1, true), M.glass()); sh.position.y = top - SL / 2; sh.castShadow = false;
      q.add(sh, T('y', SR, SR + 0.05, 0.06, M.steelD(), 0, top - 0.03), T('y', SR, SR + 0.05, 0.06, M.steelD(), 0, top - SL + 0.03), T('y', SR, SR + 0.05, 0.05, M.steelD(), 0, top - SL * 0.5));
      const mk = (): THREE.Group => bevelGear(N, (2 * r) / N, { width: 0.1, bore: 0.05 });
      const ring = mk(); const rg = grp(q, 0, -r); rg.rotation.x = -PI / 2; rg.add(ring);
      const pg = grp(g, P.x, P.y, r); pg.rotation.y = PI; const pi = mk(); pg.add(pi);
      g.add(C('z', 0.05, 0.5, M.steel(), P.x, P.y, r + 0.2));
      c.stand(P.x + 0.2, P.y - 0.02, 0.36, 'leg', 0.1); g.add(B(0.34, 0.08, 0.1, M.iron(), P.x + 0.08, P.y, 0.36));
      const drive = topDrive(g, v, P.x, y0);
      // 칸에 담긴 물
      const blobs = Array.from({ length: 6 }, () => { const b = S(1, M.waterSolid()); b.scale.set(0.11, 0.13, 0.17); b.castShadow = false; q.add(b); return b; });
      const oy = y0 - 0.8;
      g.add(tub(-0.35, 0.72, oy - 1.24, 0.66, 0.85, 0.5));
      const tx = P.x + (top - 0.02) * Math.SQRT1_2;
      g.add(B(0.62, 0.05, 0.5, M.steel(), tx + 0.28, oy - 0.16), B(0.05, 0.3, 0.5, M.steel(), tx - 0.02, oy - 0.03), B(0.05, 0.3, 0.5, M.steel(), tx + 0.57, oy - 0.03), B(0.62, 0.3, 0.04, M.steel(), tx + 0.28, oy - 0.03, -0.24), clearWater(0.54, 0.16, 0.44, tx + 0.28, oy - 0.05));
      const gl = B(0.62, 0.3, 0.03, M.glass(), tx + 0.28, oy - 0.03, 0.24); gl.castShadow = false; g.add(gl);
      c.stand(tx + 0.3, oy - 0.18, 0, 'leg', 0.16);
      const p = new Pipe([[tx + 0.5, oy, 0], [154 * U, oy, 0]], 'water', 0.11); g.add(p.group);
      const fall = spray(14, 0x4fa8e0, 1.6, (u, k, w) => { w.set(tx + 0.06 + 0.14 * u + 0.05 * k, P.y + top * Math.SQRT1_2 - 0.1 - 0.35 * u * u, 0.14 * Math.sin(k * 30)); return 0.04; });
      g.add(fall.o);
      return {
        group: g, out: [154 * U, oy, 0], floor: 1.24 - oy, nose: 0.3, front: 0.3,
        update(_t, s) {
          drive(s.in); pi.rotation.z = s.in + PI / N; ring.rotation.z = -s.in; // 이가 맞물려 비스듬한 축이 1:1 로 돈다
          scr.rotation.y = -s.in;
          const ph = mod(Math.abs(s.in) / TAU, 1);
          blobs.forEach((b, i) => { const y = top - SL + (i + ph) * SP; b.visible = y > top - SL + 0.05 && y < top - 0.05; b.position.set(0.11, y - 0.02, 0); });
          p.set(s.out); fall.set(s.dt, s.mode === 'run');
        }
      };
    }
  },
  chain_pump: {
    axisAware: true,
    build(c) { // 둥근 판을 매단 사슬이 관 속으로 물을 끌어 올린다
      const g = grp();
      const v = c.inSig.axis === 'v';
      const d = c.inSig.dir < 0 ? -1 : 1;
      const X = v ? 82 * U : 0; const Y = v ? 0.6 : 0;
      const R = 28 * U; const H = 112 * U;
      const L = 2 * H + TAU * R;
      const n = 10; const gap = L / n;
      const drive = v ? topDrive(g, true, X, Y) : null;
      const wheel = (y: number, r: number, m: THREE.Material): THREE.Group => { const w = sheave(r, m, 0.1); w.position.set(X, y, 0); g.add(w); return w; };
      const top = wheel(Y, R - 0.05, M.brass());
      const bot = wheel(Y - H, R - 0.1, M.steel());
      const tx = X - d * R;
      const fl = Y - H - 0.52;
      g.add(tub(X - 0.62, X + 0.62, fl, 0.72, 0.8, 0.6));
      const ty0 = Y - H + 0.34; const ty1 = Y - 0.42; // 관은 아래 바퀴 위에서 시작한다
      const tube = mesh(new THREE.CylinderGeometry(0.15, 0.15, ty1 - ty0, 28, 1, true), M.glass()); tube.position.set(tx, (ty0 + ty1) / 2, 0); tube.castShadow = false;
      g.add(tube, T('y', 0.14, 0.19, 0.06, M.steelD(), tx, ty1), T('y', 0.14, 0.19, 0.06, M.steelD(), tx, ty0));
      for (const x of [-0.16, 0.16]) g.add(C('z', 0.045, 0.34, M.steelD(), X + x * 0, Y - H, -0.2));
      c.stand(X, Y, -0.36, 'leg', 0.14); g.add(C('z', 0.05, 0.4, M.steel(), X, Y, -0.18), B(0.14, 0.14, 0.1, M.iron(), X, Y - H, -0.36));
      const discs = Array.from({ length: n }, () => { const q = grp(g); q.add(C('y', 0.13, 0.05, M.brass()), C('y', 0.03, 0.12, M.steelD())); return q; });
      const slug = Array.from({ length: n }, () => { const o = C('y', 0.13, gap - 0.1, M.waterSolid()); o.castShadow = false; g.add(o); return o; });
      const loop = new Rope(0.022, 70, M.steelD(), L / 17); // 표식 간격: 한 바퀴에 딱 맞게(이음매에서 튀지 않는다)
      g.add(loop.group);
      const oy = -48 * U + Y;
      // 넘친 물을 받는 그릇 → 앞쪽 관으로
      // 그릇 바닥: 관이 지나가는 자리는 뚫려 있다
      g.add(B(0.52, 0.05, 0.26, M.steel(), tx, oy - 0.16, 0.32), B(0.07, 0.05, 0.4, M.steel(), tx - 0.225, oy - 0.16, -0.01), B(0.07, 0.05, 0.4, M.steel(), tx + 0.225, oy - 0.16, -0.01), T('y', 0.15, 0.2, 0.05, M.steel(), tx, oy - 0.16), B(0.05, 0.32, 0.66, M.steel(), tx - 0.25, oy - 0.02, 0.12), B(0.05, 0.32, 0.66, M.steel(), tx + 0.25, oy - 0.02, 0.12), B(0.5, 0.32, 0.04, M.steel(), tx, oy - 0.02, -0.19), clearWater(0.46, 0.18, 0.6, tx, oy - 0.04, 0.12));
      const gl = B(0.5, 0.32, 0.03, M.glass(), tx, oy - 0.02, 0.44); gl.castShadow = false; g.add(gl);
      const ox = v ? 154 * U : 0.95;
      const p = new Pipe([[tx + 0.2, oy, 0.3], [ox, oy, 0.3]], 'water', 0.11); g.add(p.group);
      c.stand(tx + 0.3, oy - 0.1, 0.3, 'leg', 0.1);
      const at = (s0: number): { x: number; y: number; a: number } => {
        let s = mod(s0, L);
        if (s < H) return { x: X - R, y: Y - H + s, a: 0 }; s -= H;
        if (s < PI * R) { const a = s / R; return { x: X - R * Math.cos(a), y: Y + R * Math.sin(a), a: -a }; } s -= PI * R;
        if (s < H) return { x: X + R, y: Y - s, a: PI }; s -= H;
        const a = s / R; return { x: X + R * Math.cos(a), y: Y - H - R * Math.sin(a), a: PI - a };
      };
      return {
        group: g, out: [ox, oy, 0.3], floor: -fl, front: 0.28, nose: 0.12,
        update(_t, s) {
          top.rotation.z = bot.rotation.z = -s.in; drive?.(s.in);
          p.set(s.out);
          const path: THREE.Vector3[] = [];
          for (let i = 0; i <= 60; i++) { const q = at((i / 60) * L); path.push(V(q.x, q.y)); }
          loop.set(path, s.in * R); // 표식도 둥근 판과 같이 사슬을 따라 돈다
          for (let i = 0; i < n; i++) {
            const q = at(s.in * R + i * gap);
            discs[i]!.position.set(q.x, q.y, 0); discs[i]!.rotation.z = q.a;
            const o = slug[i]!; const y = q.y + gap / 2;
            o.visible = Math.abs(q.x - tx) < 0.01 && y > ty0 && y < ty1 - 0.1; // 물기둥은 관 안에서만 보인다(위 바퀴에 닿기 전에 쏟아진다)
            o.position.set(tx, y, 0);
          }
        }
      };
    }
  },
  centrifugal_pump: {
    build(c) {
      const g = grp();
      const neg = c.inSig.dir < 0;
      const m = grp(g); if (neg) m.scale.y = -1; // 반대로 돌면 출구가 아래쪽
      const snail = (k: number): THREE.Vector2[] => { const q: THREE.Vector2[] = []; for (let j = 0; j <= 48; j++) { const a = PI / 2 - (TAU * j) / 48; const r = (50 + (20 * j) / 48 - k) * U; q.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); } return q; };
      const EX = 1.1;
      const P = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x * U, y * U);
      const outer = [...snail(0).slice(4), new THREE.Vector2(EX, 70 * U), new THREE.Vector2(EX, 44 * U)];
      const inner = (ex: number): THREE.Vector2[] => [...snail(6), new THREE.Vector2(ex, 64 * U), new THREE.Vector2(ex, 50 * U), P(-3, 53)];
      const wall = new THREE.Shape([...outer.slice(0, -1), new THREE.Vector2(EX, 64 * U), ...snail(6).reverse(), P(-3, 53), new THREE.Vector2(EX, 50 * U), new THREE.Vector2(EX, 44 * U)]); // 출구가 트인 한 줄 벽
      const back = plate(new THREE.Shape(outer), 0.06, M.steelD(), 0, 0, -0.2);
      const front = mesh(new THREE.ShapeGeometry(new THREE.Shape(outer)), M.glass()); front.position.z = 0.2; front.castShadow = false;
      const wt = mesh(new THREE.ExtrudeGeometry(new THREE.Shape(inner(EX - 0.03)), { depth: 0.3, bevelEnabled: false }), M.water()); wt.position.z = -0.16; wt.castShadow = false;
      m.add(mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.38, bevelEnabled: false }).translate(0, 0, -0.19), M.steel()), back, wt, front);
      const imp = grp(m);
      imp.add(C('z', 40 * U, 0.03, M.brass(), 0, 0, -0.12), C('z', 0.17, 0.3, M.red()), C('z', 0.03, 0.02, M.yellow(), 0, 0.12, 0.155));
      const bl = new THREE.Shape();
      bl.moveTo(0.12, -0.02); bl.quadraticCurveTo(0.34, 0.03, 37 * U, 22 * U); bl.lineTo(37 * U - 0.06, 22 * U + 0.03); bl.quadraticCurveTo(0.3, 0.1, 0.12, 0.04); bl.closePath();
      for (let i = 0; i < 6; i++) { const b = plate(bl, 0.22, M.brass(), 0, 0, 0); b.rotation.z = (i * TAU) / 6; imp.add(b); }
      const OX = 94 * U; const OY = (neg ? -57 : 57) * U;
      g.add(flange('x', 0.12, OX - 0.06, OY), C('x', 0.12, 0.1, M.steel(), OX - 0.05, OY));
      c.stand(-0.4, -0.5, -0.1, 'leg', 0.2); c.stand(0.4, -0.5, -0.1, 'leg', 0.2); g.add(B(1.2, 0.12, 0.44, M.iron(), 0, -0.74, -0.05));
      let on = false;
      const dots = spray(40, 0xffffff, 0.9, (u, k, p) => {
        if (u < 0.72) { const q = u / 0.72; const r = (15 + 42 * Math.sqrt(q)) * U; const w = PI / 2 + 2 * TAU * 0.62 * (1 - q) + k * 0.4; p.set(r * Math.cos(w), r * Math.sin(w), 0.12); } else p.set(((u - 0.72) / 0.28) * 92 * U, 57 * U + (k - 0.5) * 0.12, 0.05);
        return 0.032;
      });
      m.add(dots.o);
      return {
        group: g, out: [OX, OY, 0], nose: 0.1, back: 0.34,
        update(_t, s) {
          on = s.mode === 'run' && !s.show;
          imp.rotation.z = neg ? s.in : -s.in;
          wt.visible = on || s.mode !== 'run';
          dots.set(s.dt, on);
        }
      };
    }
  },
  water_wheel: {
    build(c) { // 위에서 물을 받는 물레방아
      const g = grp();
      const X = 80 * U; const Y = -54 * U; const R = 41 * U; const N = 10; const D = 0.34;
      const w = grp(g, X, Y);
      const mw = M.wood(); const md = M.woodD();
      for (const z of [-D / 2, D / 2]) w.add(T('z', R - 0.19, R - 0.04, 0.05, md, 0, 0, z));
      w.add(T('z', R - 0.22, R - 0.19, D, mw), C('z', 0.11, D + 0.14, M.steelD()), C('z', 0.03, 0.02, M.yellow(), 0, 0.4, D / 2 + 0.03));
      for (let i = 0; i < 5; i++) for (const z of [-D / 2, D / 2]) { const b = B(0.06, 0.4, 0.05, md, 0, 0.2, z); const h = grp(w); h.rotation.z = (i * TAU) / 5; h.add(b); }
      const cells = Array.from({ length: N }, (_, i) => {
        const h = grp(w); h.rotation.z = (-i * TAU) / N;
        const v1 = B(0.2, 0.03, D, mw, R - 0.1, 0.01); const v2 = B(0.17, 0.03, D, mw, R + 0.03, 0.09); v2.rotation.z = 1.05;
        const wt = B(0.16, 0.14, D - 0.08, M.waterSolid(), R - 0.1, 0.09); wt.castShadow = false;
        h.add(v1, v2, wt);
        return wt;
      });
      w.add(C('z', 0.055, 0.75, M.steel(), 0, 0, 0));
      c.stand(X, Y, -0.36);
      // 물길
      const L = X + 0.04;
      g.add(B(L, 0.05, 0.42, mw, L / 2, -0.1), B(L, 0.24, 0.04, mw, L / 2, 0, -0.2), B(L, 0.24, 0.04, mw, L / 2, 0, 0.2), clearWater(L - 0.02, 0.12, 0.36, L / 2, 0));
      c.stand(0.28, -0.12, -0.12, 'leg', 0.1); c.stand(0.28, -0.12, 0.14, 'leg', 0.1);
      const fl = new Pipe([[0, 0, 0], [0.24, 0, 0]], 'water', 0.12); g.add(fl.group);
      // 방앗간과 물웅덩이
      const fd = -110 * U; // 물웅덩이 바닥: 바퀴 날개 끝(−1.30)이 물낯에 스칠 만큼 아래
      const hz = -1.0;
      g.add(B(1.5, 1.5, 0.7, M.cream(), X, fd + 0.75, hz), B(0.3, 0.28, 0.02, M.paint(0x9fd2ee), X + 0.35, fd + 1.05, hz + 0.36), B(0.36, 0.05, 0.05, md, X + 0.35, fd + 0.88, hz + 0.37));
      const rf = new THREE.Shape(); rf.moveTo(-0.95, 0); rf.lineTo(0, 0.55); rf.lineTo(0.95, 0); rf.closePath();
      g.add(plate(rf, 0.9, M.red(), X, fd + 1.5, hz));
      g.add(B(1.9, 0.05, 1.1, M.stone(), X, fd + 0.02, 0.05)); const pond = B(1.7, 0.05, 0.9, M.waterSolid(), X, fd + 0.05, 0.05); g.add(pond);
      const run1 = spray(14, 0xffffff, 1.0, (u, k, p) => { p.set(u * L, 0.05, (k - 0.5) * 0.28); return 0.022; });
      const jet = spray(20, 0x4fa8e0, 2.2, (u, k, p) => { p.set(L + 0.12 * u, -0.02 - 0.22 * u * u, (k - 0.5) * 0.26); return 0.045; });
      const drop = spray(18, 0x4fa8e0, 1.3, (u, k, p) => { p.set(X + R * 0.85 + 0.1 * Math.sin(k * 9), Y - 0.1 - 0.52 * u * u, (k - 0.5) * 0.3); return 0.03; });
      g.add(run1.o, jet.o, drop.o);
      return {
        group: g, out: [X, Y, 0.3], floor: -fd, ownShaft: true,
        update(_t, s) {
          const run = s.mode === 'run';
          w.rotation.z = -s.out;
          fl.set(s.in);
          cells.forEach((wt, i) => { // 꼭대기를 지난 칸부터 담기고 아래로 가면서 쏟아진다
            const q = mod(s.out + (i * TAU) / N + PI / 2, TAU);
            const a = q < 0.1 || q > 2.7 ? 0 : q < 0.45 ? (q - 0.1) / 0.35 : q < 1.7 ? 1 : 1 - (q - 1.7);
            wt.visible = a > 0.05; wt.scale.set(clamp(a, 0.05), 1, 1); wt.position.x = R - 0.18 + 0.08 * clamp(a);
          });
          run1.set(s.dt, run); jet.set(s.dt, run); drop.set(s.dt, run);
        }
      };
    }
  },
  hydraulic_press: {
    build(c) { // 작은 피스톤 → 20배 넓은 큰 피스톤: 힘 20배, 거리 1/20
      const g = grp();
      const v = c.inSig.axis === 'v';
      const rec = c.inSig.kind === 'recip';
      const pl = isPull(c) && !c.thumb;
      const rope = c.ropeIn && !v;
      const [ox, oy] = v ? [26, 100] : pl ? [rope ? 14 : 66, 84] : [14, 100];
      const X0 = (x: number): number => (x - ox) * U;
      // 당김 지레가 있으면 실린더를 22px 더 오른쪽에 둔다: 지레 아래 끝이 실린더 뚜껑까지 가지 않는다
      const SH = pl && !v ? 22 : 0;
      const X = (x: number): number => X0(x + SH);
      const Yy = (y: number): number => (oy - y) * U;
      const el = v ? elbow(g, c, pl ? -1 : 1) : null;
      const y = el ? el.y : Yy(pl ? 136 : 100);
      const by = Yy(100);
      const r = 0.138; const R = 0.615;
      g.add(glassTube(r, X(70), X(134), y), glassTube(R, X(134), X(176), by));
      const w1 = mesh(new THREE.CylinderGeometry(r - 0.005, r - 0.005, 1, 26).rotateZ(PI / 2), M.water());
      const w2 = mesh(new THREE.CylinderGeometry(R - 0.01, R - 0.01, 1, 44).rotateZ(PI / 2), M.water());
      w1.castShadow = w2.castShadow = false;
      const big = grp(g, 0, by);
      big.add(C('x', R - 0.005, 0.13, M.brass(), 0.065), C('x', 0.2, 0.34, M.brass(), 0.28), C('x', 0.06, 0.12, M.steel(), (184 - 151) * U - 0.04));
      const small = grp(g, 0, y);
      small.add(C('x', r - 0.004, 0.12, M.red(), -0.06), T('x', r - 0.02, r, 0.02, M.black(), -0.06));
      const rod = C('x', 0.05, 1, M.chrome(), 0, y);
      g.add(w1, w2, rod);
      c.stand(X(155), by - R - 0.08, 0, 'leg', 0.3); c.stand(X(90), y - r - 0.06, 0, 'leg', 0.14); g.add(B(0.4, 0.12, 0.7, M.iron(), X(155), by - R - 0.06));
      const s1 = sign('×1', 0.28, 0.2, '#fffdf7', '#c93a2b'); s1.position.set(X(100), y + 0.34, 0);
      const s2 = sign('×20', 0.4, 0.26, '#fffdf7', '#9a6a14'); s2.position.set(X(155), by + R + 0.3, 0);
      g.add(s1, s2);
      const arrows = [-0.36, 0.36].map((q) => { const o = mesh(new THREE.ConeGeometry(0.07, 0.16, 14).rotateZ(-PI / 2), M.yellow()); o.position.set(X(144), by + q, 0); g.add(o); return o; });
      let lev: THREE.Group | null = null;
      let line: Rope | null = null;
      let pt: THREE.Mesh | null = null; let pb: THREE.Mesh | null = null;
      if (pl && !v) {
        // 긴 홈이 난 지레: 줄 끝 핀과 막대 끝 핀은 곧게 움직이고, 지레는 홈으로 그 핀을 잡은 채 기운다
        lev = grp(g, X0(50), Yy(110));
        const sh = new THREE.Shape();
        sh.absarc(0, 0.5, 0.075, 0, PI, false); sh.absarc(0, -0.5, 0.075, PI, TAU, false); sh.closePath();
        for (const k of [1, -1]) { const h = new THREE.Path(); h.absarc(0, k > 0 ? 0.49 : -0.29, 0.042, 0, PI, false); h.absarc(0, k > 0 ? 0.29 : -0.49, 0.042, PI, TAU, false); h.closePath(); sh.holes.push(h); }
        lev.add(plate(sh, 0.09, M.red(), 0, 0, 0.1), C('z', 0.05, 0.4, M.steelD()));
        pt = C('z', 0.035, 0.26, M.steelD(), 0, 0, 0.06); pb = C('z', 0.035, 0.26, M.steelD(), 0, y, 0.06);
        g.add(pt, pb);
        c.stand(X0(50), Yy(110), -0.2);
        if (rope) { line = new Rope(); g.add(line.group); }
      }
      let up: Pipe | null = null;
      if (rec) { up = new Pipe([[X(114), y - 0.95, 0], [X(114), y - r, 0]], 'water', 0.08); g.add(up.group, tub(X(98), X(132), y - 1.12, 0.42, 0.5, 0.32)); }
      const k = trend();
      let suck = 0; let last: number | null = null;
      return {
        group: g, out: [X(184), by, 0], ropeIn: rope,
        update(_t, s) {
          const run = s.mode === 'run';
          let x = pl && !rec ? -Math.abs(s.in) : s.in;
          let e: number; let face: number;
          if (el) { e = el.at(x); face = X(rec ? 105 : 84) + (e - 34 * U); }
          else if (lev) {
            const k2 = clamp(16 + x, -30, 30); // 핀이 받침점에서 옆으로 벗어난 거리(px)
            lev.rotation.z = -Math.atan(k2 / 26);
            e = X0(50 - k2); face = X(87 + (rec ? Math.max(0, -x) : Math.abs(x)));
            pt!.position.x = X0(50 + k2); pb!.position.x = e;
            line?.set([V(0, 0), V(X0(50 + k2), 0)], s.in * U);
          } else { e = x * U; face = X((rec ? 102 : 86) + x); }
          const d = k(pl ? -x : x, s.dt);
          rod.scale.x = face - 0.1 - e; rod.position.x = (face - 0.1 + e) / 2;
          small.position.x = face;
          big.position.x = X(151 + s.out);
          w1.scale.x = X(136) - face; w1.position.set((X(136) + face) / 2, y, 0);
          const b0 = X(135); const b1 = X(151 + s.out); w2.scale.x = b1 - b0; w2.position.set((b0 + b1) / 2, by, 0);
          if (last !== null && run && s.in < last) suck += last - s.in; last = s.in;
          up?.set(suck);
          for (const a of arrows) a.visible = run && d > 0.2;
          x = 0;
        }
      };
    }
  },
  bellows: {
    build(c) {
      const g = grp();
      const v = c.inSig.axis === 'v';
      const ox = v ? 26 : 20;
      const X = (x: number): number => (x - ox) * U;
      const el = v ? elbow(g, c, 1) : null;
      const y = el ? el.y : 0;
      const H = 0.62; const D = 0.42; const n = 5;
      const R = X(132);
      g.add(B(0.14, 2 * H + 0.14, 2 * D + 0.14, M.wood(), R + 0.07, y));
      const geo = new THREE.LatheGeometry([new THREE.Vector2(0.8, 0), new THREE.Vector2(1, 0.5), new THREE.Vector2(0.8, 1)], 4, PI / 4).toNonIndexed();
      geo.rotateZ(-PI / 2); geo.scale(1, Math.SQRT2 * H, Math.SQRT2 * D); geo.computeVertexNormals();
      const lm = new THREE.MeshStandardMaterial({ color: 0xb5683f, roughness: 0.8, side: THREE.DoubleSide, flatShading: true });
      const folds = Array.from({ length: n }, () => { const f = mesh(geo, lm); f.position.y = y; g.add(f); return f; });
      const board = grp(g, 0, y);
      board.add(B(0.12, 2 * H + 0.1, 2 * D + 0.1, M.wood(), -0.06, 0), C('x', 0.13, 0.02, M.black(), -0.125, -0.32));
      const flap = grp(board, -0.14, -0.18); flap.add(B(0.03, 0.3, 0.28, M.red(), 0, -0.14));
      const rod = C('x', 0.055, 1, M.red(), 0, y);
      const pn = pin(0, y, 0, 0.045, 0.24);
      g.add(rod, pn);
      const noz = C('x', 0.28, 0.42, M.brass(), R + 0.34, y, 0, 0.11); g.add(noz);
      const p = new Pipe([[R + 0.5, y, 0], [X(172), y * 0.3, 0], [X(182), 0, 0]], 'steam', 0.1); g.add(p.group, flange('x', 0.1, X(180), 0));
      c.stand(R + 0.07, y - H, 0.25, 'leg', 0.14); c.stand(R + 0.07, y - H, -0.25, 'leg', 0.14);
      g.add(B(0.9, 0.07, 0.5, M.woodD(), R - 0.45, y - H - 0.12)); c.stand(R - 0.8, y - H - 0.14, 0, 'leg', 0.14);
      const k = trend();
      let bx = 0;
      const inn = spray(14, 0xffffff, 1.4, (u, s, q) => { q.set(bx - 0.5 + 0.5 * u, y - 0.32 + (s - 0.5) * 0.4 * (1 - u), (s * 7 % 1 - 0.5) * 0.4 * (1 - u)); return 0.035; }, 0.85);
      g.add(inn.o);
      return {
        group: g, out: [X(182), 0, 0],
        update(_t, s) {
          const e = el ? el.at(s.in) : s.in * U;
          const x = X((el ? 96 : 74) + (el ? s.in * EK : s.in));
          const d = k(s.in, s.dt);
          const run = s.mode === 'run';
          bx = x - 0.12;
          rod.scale.x = bx - e; rod.position.x = (bx + e) / 2; pn.position.x = e;
          board.position.x = x;
          const w = (R - x) / n;
          folds.forEach((f, i) => { f.scale.x = w; f.position.x = x + i * w; });
          flap.rotation.z = run ? -0.7 * Math.max(0, -d) : 0; // 판자를 뚫지 않게 바깥쪽으로 열린다
          inn.set(s.dt, run && d < -0.3);
          p.set(s.out);
        }
      };
    }
  }
} satisfies ModelMap;
