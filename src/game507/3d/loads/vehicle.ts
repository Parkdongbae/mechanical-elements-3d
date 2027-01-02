// 나르고 움직이는 부하: 컨베이어·교문·자동차 잭·기관차·외륜선 (2D: public/game507/js/loads.js, loads3.js)
import * as THREE from 'three';
import { mesh } from '../../../models/parts/geom';
import { B, C, clamp, grp, M, mod, person, Pipe, plate, type P2, S, spray, T, TAU, U } from '../kit';
import { beltTo, COLORS, crate, goalArrow, live, shout } from '../loadkit';
import { openBelt } from '../shared';
import type { Model, ModelMap } from '../types';

const PI = Math.PI;

export default {
  conveyor: {
    build(c): Model {
      const g = grp();
      const fl = 104 * U; const r = 24 * U; const D = 200 * U; const W = 0.72; const Z = 0.42;
      const belt = openBelt(D, r, r, Z, W, 14); g.add(belt.group);
      const rol = [0, D].map((x) => { const q = grp(g, x, 0, Z); q.add(C('z', r - 0.01, W + 0.06, M.steel()), C('z', 0.06, W + 0.34, M.steelD()), B(0.3, 0.05, 0.012, M.yellow(), 0.09, 0, W / 2 + 0.035)); return q; });
      for (let i = 1; i < 6; i++) g.add(C('z', 0.07, W, M.steelD(), (D * i) / 6, r - 0.09, Z));
      for (const z of [Z - W / 2 - 0.08, Z + W / 2 + 0.08]) { g.add(B(D + 0.16, 0.16, 0.05, M.iron(), D / 2, 0, z)); for (const x of [0.28, D - 0.28]) c.stand(x, -0.06, z, 'leg', 0.1); }
      const boxes = Array.from({ length: 5 }, (_, i) => { const q = grp(g); const b = crate(0.46, 0.46, 0.46); b.position.y = 0.23; b.add(C('z', 0.1, 0.03, M.paint(COLORS[i % 4]!), 0, 0, 0.245)); q.add(b); return q; });
      // 받는 수레
      const cx = 318 * U - 62 * U;
      g.add(B(0.7, 0.05, 0.8, M.tealD(), cx, -fl + 0.18, Z), B(0.05, 0.55, 0.8, M.teal(), cx - 0.33, -fl + 0.44, Z), B(0.05, 0.55, 0.8, M.teal(), cx + 0.33, -fl + 0.44, Z), B(0.7, 0.55, 0.05, M.teal(), cx, -fl + 0.44, Z - 0.4), B(0.7, 0.4, 0.05, M.teal(), cx, -fl + 0.37, Z + 0.4));
      for (const x of [-0.24, 0.24]) for (const z of [-0.34, 0.34]) g.add(C('z', 0.09, 0.06, M.black(), cx + x, -fl + 0.09, Z + z));
      if (c.need.dir) { const a = new THREE.MeshBasicMaterial({ color: 0x2eae62 }); const q = grp(g, D / 2, 1.1, Z); const h = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 14), a); h.rotation.z = -PI / 2; h.position.x = 0.5; const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), a); q.add(h, b); if (c.need.dir < 0) q.rotation.z = PI; }
      return {
        group: g, floor: fl, front: 0.9,
        update(_t, s) {
          belt.setOffset(-s.in * r); for (const q of rol) q.rotation.z = -s.in;
          boxes.forEach((q, i) => {
            const x = mod(s.in * 24 + i * 66, 330) - 14; let y = r + 0.03; let k = 0;
            if (x > 270) { k = (x - 270) / 46; y -= 80 * U * k * k; }
            q.position.set((x + 10 - 62) * U, y, Z); q.rotation.z = -k * 0.5;
            q.scale.setScalar(Math.max(0.001, clamp(Math.min((x - 44) / 18, (312 - x) / 14)))); q.visible = q.scale.x > 0.01;
          });
        }
      };
    }
  },
  sliding_gate: {
    build(): Model {
      const g = grp();
      const fl = 1.875; const X = (x: number): number => (x - 22) * U; const H = 2.35;
      // 학교와 잔디
      const sx = X(140);
      g.add(B(1.7, 0.06, 1.2, M.grass(), sx, -fl + 0.03, -0.95), B(1.4, 1.45, 0.7, M.cream(), sx, -fl + 0.75, -1.15), plate([[-0.85, 0], [0, 0.5], [0.85, 0]] as P2[], 0.8, M.red(), sx, -fl + 1.47, -1.15), B(0.3, 0.5, 0.04, M.woodD(), sx, -fl + 0.28, -0.79));
      for (const [x, y] of [[-0.42, 1.1], [0.42, 1.1], [-0.42, 0.5], [0.42, 0.5]] as P2[]) g.add(B(0.32, 0.28, 0.04, M.paint(0x9fd2ee), sx + x, -fl + y, -0.79));
      // 담과 기둥
      const wx = X(276);
      g.add(B(1.55, H - 0.5, 0.24, M.brick(), wx, -fl + (H - 0.5) / 2, -0.3), B(1.65, 0.12, 0.34, M.steel(), wx, -fl + H - 0.44, -0.3)); for (let i = 1; i < 6; i++) g.add(B(1.55, 0.014, 0.01, M.soil(), wx, -fl + i * 0.3, -0.178));
      for (const x of [X(56), X(212)]) g.add(B(0.24, H, 0.24, M.stone(), x, -fl + H / 2, -0.32), B(0.34, 0.14, 0.34, M.stoneD(), x, -fl + H + 0.06, -0.32));
      const lm = new THREE.MeshStandardMaterial({ color: 0xe2604a, emissive: 0xe2604a, emissiveIntensity: 0.5 }); g.add(mesh(new THREE.SphereGeometry(0.12, 20, 14), lm)); g.children[g.children.length - 1]!.position.set(X(212), -fl + H + 0.24, -0.32);
      g.add(B(X(338) - X(60), 0.05, 0.1, M.steelD(), (X(338) + X(60)) / 2, -fl + 0.025, 0));
      const gate = grp(g, X(76)); const W = 132 * U; const gh = 2.05;
      gate.add(B(W, 0.13, 0.1, M.tealD(), W / 2, -fl + gh), B(W, 0.15, 0.1, M.tealD(), W / 2, -fl + 0.28)); for (let i = 0; i < 9; i++) gate.add(B(0.075, gh - 0.3, 0.05, M.teal(), 0.05 + (i * (W - 0.1)) / 8, -fl + 0.28 + (gh - 0.3) / 2));
      const dg = B(Math.hypot(W - 0.2, gh - 0.5), 0.07, 0.04, M.tealD(), W / 2, -fl + 0.28 + (gh - 0.28) / 2, 0.04); dg.rotation.z = Math.atan2(gh - 0.5, W - 0.2); gate.add(dg);
      const wh = [0.26, W - 0.26].map((x) => { const q = grp(gate, x, -fl + 0.13, 0); q.add(C('z', 0.08, 0.12, M.steel()), B(0.1, 0.02, 0.13, M.red())); return q; });
      const bar = C('x', 0.06, 1, M.steel(), 0, 0, 0.06); g.add(bar); gate.add(B(0.14, 0.24, 0.16, M.red(), 0.07, 0, 0.05));
      const kid = person(M.brass(), 0, 1.15); kid.o.position.set(X(128), -fl, -0.5); g.add(kid.o);
      return {
        group: g, floor: fl,
        update(t, s) {
          const x = 104 * s.p * U; gate.position.x = X(76) + x; for (const q of wh) q.rotation.z = -x / 0.08;
          const a = -0.15 + s.in * U; const b = X(80) + x; bar.scale.x = Math.max(0.05, b - a); bar.position.x = (a + b) / 2;
          const open = s.ok && s.p > 0.85; lm.color.set(open ? 0x4fd07f : 0xe2604a); lm.emissive.copy(lm.color);
          kid.o.position.y = -fl + (open ? Math.abs(Math.sin(t * 7)) * 0.1 : 0); kid.hand(1, open ? 0.26 + 0.08 * Math.sin(t * 12) : 0.2, open ? 1.15 : 0.42, 0.06);
        }
      };
    }
  },
  jack_car: {
    build(c): Model { // 가로 작은 실린더가 기름을 밀어 세로 큰 실린더가 차 앞을 든다
      const g = grp();
      const fl = 1.875; const JX = 2.45; const AX = JX + 176 * U; const ground = -fl + 0.02; const jy = -1.44;
      // 작은 실린더: 막대와 피스톤은 들어오는 막대와 똑같이(1:1) 움직인다. 이음쇠가 오가는 자리(0~0.83)를 비우고 그 오른쪽에 놓는다
      const cx0 = 1.0; const cx1 = 2.1; const RL = cx0 + 0.16; // RL: 막대 길이(이음쇠 → 피스톤)
      g.add(C('x', 0.055, RL, M.steel(), RL / 2, 0));
      const bar = g.children[0]!;
      const gl = mesh(new THREE.CylinderGeometry(0.24, 0.24, cx1 - cx0, 36, 1, true).rotateZ(PI / 2), M.glass()); gl.position.x = (cx0 + cx1) / 2; gl.castShadow = false;
      const oil = C('x', 0.215, 1, M.paint(0xe9b94f)); const pis = C('x', 0.22, 0.09, M.steelD());
      g.add(gl, oil, pis, T('x', 0.07, 0.3, 0.08, M.red(), cx0), C('x', 0.3, 0.08, M.red(), cx1)); c.stand((cx0 + cx1) / 2, -0.22, 0, 'leg', 0.16);
      const px = cx1 - 0.13;
      const pipe = new Pipe([[px, -0.2, 0.0], [px, -0.44, 0.0], [px, -0.44, 0.42], [px, ground + 0.1, 0.42], [px, ground + 0.1, 0], [JX - 0.2, ground + 0.1, 0]], 'water', 0.06); pipe.tint(0xe9b94f); g.add(pipe.group);
      g.add(T('y', 0.13, 0.26, jy - 0.08 - ground, M.red(), JX, (ground + jy - 0.08) / 2), C('y', 0.34, 0.08, M.redD(), JX, ground + 0.04));
      const post = C('y', 0.125, 1, M.chrome(), JX); const head = C('y', 0.2, 0.08, M.steelD(), JX); g.add(post, head);
      const car = grp(g, AX, ground + 24 * U);
      const q = (x: number, y: number): [number, number] => [x * U, -y * U];
      const s = new THREE.Shape(); const mv = (p: [number, number]): void => { s.moveTo(...p); }; const ln = (x: number, y: number): void => { s.lineTo(...q(x, y)); }; const cv = (a: number, b: number, x: number, y: number): void => { s.quadraticCurveTo(...q(a, b), ...q(x, y)); };
      mv(q(-190, -4)); ln(-190, -38); cv(-190, -50, -162, -52); ln(-128, -56); ln(-100, -88); cv(-94, -96, -82, -96); ln(-22, -96); cv(-10, -96, -2, -86); ln(18, -58); cv(40, -54, 40, -38); ln(40, -4); ln(27, -4); s.absarc(0, 0.05, 27 * U, 0, PI, false); ln(-112, -4); s.absarc(-139 * U, 0.05, 27 * U, 0, PI, false); s.closePath();
      const CW = 1.25; const paint = M.paint(0x4a8fd0);
      car.add(plate(s, CW, paint, 0, 0, 0, 0.03));
      for (const z of [-1, 1]) for (const w of [[[-116, -58], [-94, -86], [-64, -86], [-64, -58]], [[-54, -86], [-22, -86], [-2, -58], [-54, -58]]] as P2[][]) car.add(plate(w.map(([x, y]) => q(x, y)), 0.02, M.paint(0xcfeaf7), 0, 0, z * (CW / 2 + 0.035), 0));
      const ws = B(0.03, 0.44, CW - 0.2, M.paint(0xcfeaf7), -115.5 * U, 72 * U); ws.rotation.z = -Math.atan2(28, 32); car.add(ws);
      for (const z of [-0.42, 0.42]) car.add(C('x', 0.1, 0.05, M.glowY(), -191.5 * U, 34 * U, z)); car.add(B(0.1, 0.12, CW + 0.1, M.steelD(), -191 * U, 11 * U));
      for (const x of [-139, 0]) for (const z of [-0.52, 0.52]) car.add(T('z', 0.16, 24 * U, 0.24, M.rubber(), x * U, 0, z), C('z', 0.17, 0.2, M.steel(), x * U, 0, z), B(0.24, 0.04, 0.26, M.steelD(), x * U, 0, z));
      const p = person(M.teal(), PI / 2, 1.3); p.o.position.set(JX - 0.85, -fl, -0.95); g.add(p.o);
      const ok = shout('번쩍 들었다!', 1.5, JX + 1.1, 1.0); g.add(ok);
      const h0 = ground + 24 * U + 4 * U - 0.03; // 차 바닥 높이
      return {
        group: g, floor: fl,
        update(_t, st) {
          const rise = 66 * st.p * U; const a = Math.asin(clamp(rise / (176 * U), 0, 0.6));
          car.rotation.z = -a;
          const x = clamp(st.in, -10, 66) * U; bar.position.x = RL / 2 + x; pis.position.x = cx0 + 0.16 + x; oil.scale.x = cx1 - 0.04 - (pis.position.x + 0.045); oil.position.x = (cx1 - 0.04 + pis.position.x + 0.045) / 2;
          pipe.set(st.in * 3 * (st.p < 0 ? -1 : 1));
          const hy = h0 + rise - 0.06; head.position.y = hy; post.scale.y = Math.max(0.05, hy - ground - 0.14); post.position.y = (hy + ground + 0.14) / 2;
          const held = st.ok && st.p > 0.96; ok.visible = held; p.hand(1, held ? 0.1 : 0.15, held ? 1.35 : 0.5, 0.25);
        }
      };
    }
  },
  train_wheel: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const R = 36 * U; const Y = -96 * U; const Z = 0.78; const XS = [0.9, 1.9, 2.9]; const rail = Y - R;
      const mid = 1.95;
      for (const z of [Z - 0.42, Z + 0.42]) g.add(B(4.3, 0.09, 0.09, M.steel(), mid, rail - 0.045, z)); g.add(B(4.3, Math.max(0.05, fl + rail - 0.16), 1.5, M.stoneD(), mid, (rail - 0.16 - fl) / 2, Z));
      const ties = Array.from({ length: 11 }, () => { const q = B(0.2, 0.08, 1.25, M.woodD(), 0, rail - 0.12, Z); g.add(q); return q; });
      const bush = Array.from({ length: 4 }, (_, i) => { const q = grp(g); q.add(S(0.14, M.grass(), 0, 0.1, 0, 0.9), S(0.1, M.green(), 0.14, 0.07, 0.02), S(0.04, i % 2 ? M.red() : M.yellow(), 0.02, 0.2, 0.08)); return q; });
      // 차체
      const body = M.teal();
      g.add(B(3.1, 0.2, 0.62, M.iron(), 1.95, Y + 0.5, Z), C('x', 0.47, 2.05, body, 2.3, Y + 1.06, Z), C('x', 0.49, 0.08, M.brass(), 1.9, Y + 1.06, Z), C('x', 0.49, 0.08, M.brass(), 2.7, Y + 1.06, Z), C('x', 0.44, 0.06, M.iron(), 3.35, Y + 1.06, Z), C('x', 0.1, 0.05, M.brass(), 3.4, Y + 1.06, Z));
      const cab = grp(g, 0.88, Y + 0.6, Z); for (const z of [-0.44, 0.44]) { cab.add(B(0.9, 0.62, 0.05, M.red(), 0, 0.31, z), B(0.14, 0.62, 0.05, M.red(), -0.38, 0.92, z), B(0.14, 0.62, 0.05, M.red(), 0.38, 0.92, z)); } cab.add(B(0.05, 0.95, 0.9, M.red(), 0.43, 0.47), B(1.12, 0.1, 1.1, M.iron(), 0, 1.27), B(0.9, 0.05, 0.9, M.redD(), 0, 0.02));
      const dr = person(M.blue(), PI / 2, 1.05); dr.o.position.set(-0.05, 0.04, 0.1); dr.o.add(C('y', 0.13, 0.09, M.blue(), 0, 1.03)); cab.add(dr.o);
      g.add(C('y', 0.13, 0.55, M.iron(), 3.0, Y + 1.72, Z, 0.2), T('y', 0.14, 0.24, 0.1, M.iron(), 3.0, Y + 2.0, Z), S(0.2, M.brass(), 2.2, Y + 1.5, Z), C('x', 0.14, 0.14, M.glowY(), 3.42, Y + 1.44, Z), B(0.1, 0.2, 0.2, M.iron(), 3.32, Y + 1.44, Z), plate([[0, 0.1], [0.08, 0.1], [0.5, -0.32], [0, -0.32]], 0.86, M.red(), 3.45, Y, Z), B(0.1, 0.34, 0.4, M.iron(), 3.45, Y + 0.25, Z), C('x', 0.16, 0.5, M.iron(), 3.05, Y + 0.28, Z + 0.5));
      const drive = beltTo(g, XS[0]!, Y, 0.1, 0.2);
      const wheels = XS.map((x) => { const q = grp(g, x, Y, Z); q.add(C('z', 0.07, 1.1, M.steelD())); for (const z of [-0.42, 0.42]) { const d = Math.sign(z); q.add(T('z', R - 0.08, R, 0.12, M.iron(), 0, 0, z), T('z', R - 0.1, R + 0.03, 0.03, M.iron(), 0, 0, z - d * 0.075), C('z', 0.12, 0.16, M.brass(), 0, 0, z)); for (let k = 0; k < 8; k++) { const h = grp(q); h.rotation.z = (k * TAU) / 8; h.add(B(R - 0.15, 0.05, 0.06, M.red(), 0.23, 0, z)); } q.add(C('z', 0.05, 0.16, M.steel(), 19 * U, 0, z + d * 0.1)); } return q; });
      g.add(C('z', 0.05, 0.3, M.steelD(), XS[0]!, Y, 0.2));
      const rod = B(XS[2]! - XS[0]! + 0.2, 0.11, 0.05, M.chrome()); g.add(rod);
      const smoke = spray(22, 0xffffff, 0.6, (u, k, p) => { p.set(3.0 - dir * 1.9 * u + 0.1 * Math.sin(k * 20), Y + 2.1 + 0.65 * u + 0.1 * Math.sin(k * 30) * u, Z + 0.12 * Math.cos(k * 50)); return 0.07 + 0.14 * u * (u > 0.8 ? (1 - u) * 5 : 1); }, 0.85); g.add(smoke.o);
      let dir = 1;
      const toot = shout('칙칙폭폭!', 1.3, 1.3, Y + 3.0, Z); g.add(toot);
      goalArrow(g, c, R + 0.13, Z + 0.62); if (c.need.dir) g.children[g.children.length - 1]!.position.set(XS[1]!, Y, Z + 0.62);
      return {
        group: g, floor: fl, front: 0.3, nose: 0.24,
        update(_t, s) {
          const d = s.in * R; dir = s.in < 0 ? -1 : 1; drive(s.in);
          for (const w of wheels) w.rotation.z = -s.in;
          rod.position.set((XS[0]! + XS[2]!) / 2 + 19 * U * Math.cos(s.in), Y - 19 * U * Math.sin(s.in), Z + 0.62);
          const edge = (u: number): number => clamp(Math.min(u, 1 - u) * 14, 0.001, 1);
          ties.forEach((q, i) => { const u = mod(i / 11 - d / 4.3, 1); q.position.x = mid - 2.15 + 4.3 * u; q.scale.setScalar(edge(u)); });
          bush.forEach((q, i) => { const u = mod(i / 4 - d / 4.3, 1); q.position.set(mid - 2.15 + 4.3 * u, -fl, Z + 0.95); q.scale.setScalar(edge(u)); });
          smoke.set(s.dt, s.mode === 'run' && Math.abs(s.in) > 0.5); toot.visible = live(s) && Math.abs(s.in) > 3;
        }
      };
    }
  },
  paddle_boat: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const WX = 0.85; const Y = -76 * U; const R = 54 * U; const sea = -1.28; const Z = 0.85; const mid = 1.85; const SL = 4.7;
      const w0 = B(SL, fl + sea, 2.0, new THREE.MeshStandardMaterial({ color: 0x4fa8e0, roughness: 0.15, transparent: true, opacity: 0.72 }), mid, (sea - fl) / 2, Z); w0.castShadow = false; g.add(w0);
      const waves = Array.from({ length: 21 }, (_, i) => { const q = S(1, M.white(), 0, sea, Z + (((i * 0.37) % 1) - 0.5) * 1.8); q.scale.set(0.16, 0.018, 0.035); q.castShadow = false; g.add(q); return q; });
      // 배
      const hs = new THREE.Shape(); hs.moveTo(-1.05, 0.5); hs.lineTo(1.5, 0.5); hs.quadraticCurveTo(1.35, 0.05, 0.95, -0.05); hs.lineTo(-0.85, -0.05); hs.quadraticCurveTo(-1.0, 0.1, -1.05, 0.5);
      const bx = 2.7; g.add(plate(hs, 1.0, M.white(), bx, sea - 0.16, Z, 0.03), B(2.3, 0.1, 1.07, M.red(), bx + 0.05, sea + 0.16, Z), B(2.5, 0.05, 1.1, M.wood(), bx + 0.16, sea + 0.37, Z));
      const dk = sea + 0.4;
      g.add(B(1.6, 0.62, 0.8, M.cream(), bx, dk + 0.31, Z), B(1.75, 0.09, 0.96, M.red(), bx, dk + 0.66, Z), B(0.07, 0.62, 0.07, M.cream(), bx - 0.5, dk + 1.0, Z + 0.34), B(0.07, 0.62, 0.07, M.cream(), bx + 0.2, dk + 1.0, Z + 0.34), B(0.07, 0.62, 0.07, M.cream(), bx - 0.5, dk + 1.0, Z - 0.34), B(0.07, 0.62, 0.07, M.cream(), bx + 0.2, dk + 1.0, Z - 0.34), B(0.95, 0.08, 0.9, M.red(), bx - 0.15, dk + 1.34, Z), C('y', 0.13, 0.9, M.iron(), bx + 0.55, dk + 1.15, Z), C('y', 0.14, 0.12, M.red(), bx + 0.55, dk + 1.4, Z));
      for (let i = 0; i < 4; i++) g.add(C('z', 0.12, 0.03, M.brass(), bx - 0.6 + i * 0.4, dk + 0.34, Z + 0.405), C('z', 0.09, 0.04, M.paint(0x9fd2ee), bx - 0.6 + i * 0.4, dk + 0.34, Z + 0.41));
      const cap = person(M.blue(), PI / 2, 0.72); cap.o.position.set(bx - 0.15, dk + 0.7, Z); g.add(cap.o);
      const drive = beltTo(g, WX, Y, 0.1, 0.2);
      const w = grp(g, WX, Y, Z); w.add(C('z', 0.06, 1.3, M.steelD(), 0, 0, -0.12));
      for (const z of [-0.36, 0.36]) w.add(T('z', R - 0.3, R - 0.22, 0.05, M.red(), 0, 0, z), C('z', 0.13, 0.1, M.brass(), 0, 0, z));
      for (let i = 0; i < 8; i++) { const h = grp(w); h.rotation.z = (i * TAU) / 8; for (const z of [-0.36, 0.36]) h.add(B(R - 0.12, 0.06, 0.05, M.woodD(), R / 2, 0, z)); h.add(B(0.2, 0.04, 0.86, i ? M.wood() : M.yellow(), R - 0.1, 0, 0)); }
      for (const z of [-0.52, 0.5]) { const a = B(1.0, 0.1, 0.07, M.white(), WX + 0.45, Y + 0.02, Z + z); g.add(a, T('z', 0.06, 0.13, 0.08, M.iron(), WX, Y, Z + z)); }
      let dir = 1; let big = 1;
      const splash = spray(46, 0xe9f6ff, 1.4, (u, k, p) => { const m = 0.25 + 0.5 * ((k * 13) % 1); p.set(WX - dir * (0.35 + m * u * big), sea + (0.3 + m * 0.6) * big * 4 * u * (1 - u) * 0.7, Z + (((k * 29) % 1) - 0.5) * 0.9); return 0.04 * (1 - u * 0.5); });
      const smoke = spray(18, 0xffffff, 0.6, (u, k, p) => { p.set(bx + 0.55 - dir * 1.4 * u, dk + 1.68 + 0.5 * u, Z + 0.12 * Math.sin(k * 40)); return 0.06 + 0.13 * u * (u > 0.8 ? (1 - u) * 5 : 1); }, 0.85); g.add(splash.o, smoke.o);
      const toot = shout('출발~!', 1.0, bx - 0.2, dk + 2.55, Z); g.add(toot);
      goalArrow(g, c, R + 0.13, Z + 0.56); if (c.need.dir) g.children[g.children.length - 1]!.position.set(WX, Y, Z + 0.56);
      return {
        group: g, floor: fl, front: 0.3, nose: 0.24,
        update(_t, s) {
          drive(s.in); w.rotation.z = -s.in; const mv = s.mode === 'run' && Math.abs(s.in) > 0.1; dir = s.in < 0 ? -1 : 1; big = s.show === 'fast' ? 1.7 : 1;
          const d = s.in * R;
          waves.forEach((q, i) => { const u = mod((i * 0.618) % 1 - d / SL, 1); q.position.x = mid - SL / 2 + 0.2 + (SL - 0.4) * u; q.position.y = sea + 0.012 * Math.sin(u * 30 + i); });
          splash.set(s.dt, mv); smoke.set(s.dt, mv); toot.visible = live(s) && Math.abs(s.in) > 2;
        }
      };
    }
  }
} satisfies ModelMap;
