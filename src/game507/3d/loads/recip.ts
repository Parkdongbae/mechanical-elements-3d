// 오가며 일하는 부하: 형삭기·체·베틀 (2D: public/game507/js/loads2.js)
import * as THREE from 'three';
import { mesh } from '../../../models/parts/geom';
import { B, C, clamp, grp, M, mod, type P2, plate, S, sign, spray, strut, T, tr, U, V } from '../kit';
import { COLORS, live, swing } from '../loadkit';
import type { Model, ModelMap } from '../types';

export default {
  shaper: {
    build(): Model { // 왕복 공구가 천천히 깎고 빨리 돌아온다
      const g = grp();
      const fl = 150 * U;
      g.add(plate([[0.1, -fl], [1.25, -fl], [1.1, -0.28], [0.25, -0.28]], 0.9, M.green(), 0, 0, 0, 0.03), B(1.0, 0.18, 0.8, M.tealD(), 0.68, -0.2), B(0.94, 0.1, 0.16, M.tealD(), 0.68, 0.24, 0.26), B(0.94, 0.1, 0.16, M.tealD(), 0.68, 0.24, -0.26), B(0.94, 0.4, 0.06, M.tealD(), 0.68, 0.04, 0.32), B(0.94, 0.4, 0.06, M.tealD(), 0.68, 0.04, -0.32));
      const ty = -1.02;
      g.add(B(2.1, 0.16, 1.1, M.steelD(), 2.3, ty - 0.08), B(0.5, fl + ty, 0.7, M.iron(), 2.3, (ty - 0.16 - fl) / 2)); 
      const mw = 1.7; const mh = 0.5;
      g.add(B(mw, mh, 0.62, M.steel(), 2.3, ty + mh / 2)); for (const k of [-1, 1]) g.add(B(0.12, 0.3, 0.8, M.iron(), 2.3 + k * (mw / 2 + 0.06), ty + 0.15));
      const ram = grp(g);
      // 빨간 램은 안내 틀(x 0.21~1.15) 안에서 시작한다: 뒤로 끝까지 가도 틀 왼쪽으로 튀어나와 앞 부품의 축받침을 파고들지 않는다
      ram.add(C('x', 0.055, 0.75, M.steel(), 0.325, 0), B(1.3, 0.3, 0.42, M.red(), 1.25, 0), B(0.3, 0.52, 0.46, M.brass(), 1.98, -0.06), B(0.14, 0.24, 0.16, M.steelD(), 1.98, -0.38), plate([[-0.07, 0], [0.07, 0], [0.07, -0.05], [-0.03, -0.14], [-0.07, -0.05]], 0.14, M.chrome(), 1.98, ty + mh + 0.13));
      const cut = B(1, 0.012, 0.3, M.yellow(), 0, ty + mh + 0.004, 0); g.add(cut);
      const chips = spray(14, 0x9fb0be, 2, (u, k, p) => { p.set(tx + dir * (0.08 + 0.35 * u), ty + mh + 0.05 + 0.5 * u - 0.9 * u * u, (k - 0.5) * 0.4); return 0.028; }); g.add(chips.o);
      const t1 = sign(tr('천천히 깎기'), 1.3, 0.32); const t2 = sign(tr('빨리 돌아오기!'), 1.3, 0.32, '#fffdf7', '#d23f31');
      for (const q of [t1, t2]) { q.position.set(1.9, 0.72, 0); q.visible = false; g.add(q); }
      let tx = 0; let dir = 1; let last: number | null = null; let sp: [number, number] = [0, 0]; let cutDir = 1; let far = 0; let near = 9; let show = 0;
      return {
        group: g, floor: fl,
        update(t, s) {
          ram.position.x = s.in * U;
          tx = 1.98 + s.in * U;
          const run = s.mode === 'run';
          if (t === 0 || !run) { last = null; sp = [0, 0]; far = 0; near = 9; show = 0; }
          let v = 0;
          if (run && last !== null && s.dt > 0) { v = (s.in - last) / s.dt; const k = v > 0 ? 0 : 1; sp[k] = Math.max(sp[k]! * 0.999, Math.abs(v)); }
          last = s.in;
          if (sp[0] && sp[1]) cutDir = sp[0] > sp[1] * 1.25 ? -1 : 1; // 느린 쪽이 깎는 방향
          const cutting = live(s) && v * cutDir > 0.5;
          if (cutting) { far = Math.max(far, tx); near = Math.min(near, tx); }
          cut.visible = far > near; if (cut.visible) { cut.scale.x = Math.max(0.01, far - near); cut.position.x = (far + near) / 2; }
          dir = cutDir; chips.set(s.dt, cutting);
          if (live(s) && Math.abs(v) > 0.5) show = v * cutDir > 0 ? 1 : 2; if (!live(s)) show = 0;
          t1.visible = show === 1; t2.visible = show === 2;
        }
      };
    }
  },
  sieve: {
    build(c): Model {
      const g = grp();
      const fl = 150 * U; const X = 1.9; const top = 1.45;
      for (const z of [-0.6, 0.6]) g.add(B(2.9, 0.12, 0.12, M.wood(), X, top, z)); for (const x of [X - 1.4, X + 1.4]) { g.add(B(0.12, 0.12, 1.3, M.wood(), x, top, 0)); for (const z of [-0.6, 0.6]) g.add(B(0.12, top + fl, 0.12, M.wood(), x, (top - fl) / 2, z)); }
      const tray = grp(g, X);
      const W = 2.1; const D = 0.86; const y = -0.22;
      tray.add(B(W, 0.42, 0.05, M.brass(), 0, y + 0.18, -D / 2), B(W, 0.2, 0.05, M.brass(), 0, y + 0.07, D / 2), B(0.05, 0.42, D, M.brass(), -W / 2, y + 0.18), B(0.05, 0.42, D, M.brass(), W / 2, y + 0.18), C('x', 0.055, X - W / 2 + 0.1, M.steel(), -W / 2 - (X - W / 2) / 2, 0));
      for (let i = 0; i < 27; i++) tray.add(B(0.008, 0.008, D, M.steelD(), -W / 2 + 0.04 + i * 0.078, y)); for (let i = 0; i < 11; i++) tray.add(B(W, 0.008, 0.008, M.steelD(), 0, y, -D / 2 + 0.04 + i * 0.078));
      const grains = Array.from({ length: 46 }, (_, i) => { const q = S(i % 3 ? 0.045 : 0.07, i % 3 ? M.paint(0xd9b77a) : M.stoneD()); tray.add(q); return q; });
      const ropes = [0, 1, 2, 3].map(() => { const q = strut(0.02, M.rope()); g.add(q.o); return q; });
      g.add(B(2.0, 0.08, 1.0, M.woodD(), X, -fl + 0.04), B(2.0, 0.4, 0.06, M.woodD(), X, -fl + 0.22, -0.5), B(2.0, 0.22, 0.06, M.woodD(), X, -fl + 0.13, 0.5), B(0.06, 0.4, 1.0, M.woodD(), X - 1, -fl + 0.22), B(0.06, 0.4, 1.0, M.woodD(), X + 1, -fl + 0.22));
      const heap = mesh(new THREE.ConeGeometry(1, 1, 36), M.paint(0xf0d9a0)); g.add(heap);
      const fine = spray(70, 0xf0d9a0, 1.3, (u, k, p) => { p.set(X + tray.position.x - X + (k - 0.5) * 1.7, y - 0.03 - 1.25 * u * u, (((k * 17) % 1) - 0.5) * 0.7); return 0.017; }); g.add(fine.o);
      const spill = spray(16, 0xd9b77a, 1, (u, k, p) => { const q = k > 0.5 ? 1 : -1; p.set(X + q * (1.1 + 0.4 * u), y + 0.3 + 0.5 * u - 2 * u * u, (k - 0.5) * 0.7); return 0.04; }); g.add(spill.o);
      void c;
      return {
        group: g, floor: fl,
        update(t, s) {
          const x = s.in * U; tray.position.x = X + x;
          const go = s.mode === 'run' && Math.abs(s.in) > 0.01; const ok = live(s);
          ([[-0.95, -0.4], [0.95, -0.4], [-0.95, 0.4], [0.95, 0.4]] as P2[]).forEach(([a, b], i) => ropes[i]!.set(V(X + a, top, b * 1.45), V(X + a + x, y + 0.3, b)));
          grains.forEach((q, k) => { const hop = go ? Math.abs(Math.sin(t * 13 + k * 1.9)) * (ok ? 0.2 : 0.06) : 0; q.position.set(((k * 0.618) % 1 - 0.5) * 1.8, y + 0.05 + (k % 3) * 0.05 + hop, ((k * 0.37) % 1 - 0.5) * 0.7); });
          fine.set(s.dt, ok); spill.set(s.dt, go && !ok && s.hi - s.lo > 40);
          const q = ok ? clamp(t / 4) : 0; heap.visible = q > 0.02; heap.scale.set(0.25 + 0.5 * q, 0.02 + 0.55 * q, 0.2 + 0.28 * q); heap.position.set(X, -fl + 0.08 + heap.scale.y / 2, 0);
        }
      };
    }
  },
  loom: {
    build(c): Model { // 북이 고르게 오가며 천을 짠다
      const g = grp();
      const fl = 188 * U;
      const X = 2.5; const W = 1.7; const ys = -26 * U; // 북이 지나는 높이 (X: 들어오는 막대의 이음쇠가 오가는 자리와 밀대 상자가 베틀 앞에 들어가게 띄운다)
      const top = 0.95; const beam = -1.9;
      for (const k of [-1, 1]) g.add(B(0.16, top + fl, 0.3, M.wood(), X + k * (W / 2 + 0.28), (top - fl) / 2, -0.05), B(0.24, 0.1, 0.9, M.woodD(), X + k * (W / 2 + 0.28), -fl + 0.05, 0));
      g.add(B(W + 1.0, 0.2, 0.34, M.woodD(), X, top, -0.05), C('x', 0.12, W + 0.5, M.woodD(), X, beam, 0), C('x', 0.08, W + 0.5, M.wood(), X, top - 0.28, 0));
      const warp = 22;
      for (let i = 0; i < warp; i++) g.add(C('y', 0.007, top - 0.28 - beam, M.cream(), X - W / 2 + 0.03 + (i * (W - 0.06)) / (warp - 1), (top - 0.28 + beam) / 2, i % 2 ? 0.025 : -0.025));
      const rows = Array.from({ length: 11 }, () => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85 }); const q = B(W, 0.1, 0.09, m, X, 0, 0); g.add(q); return { q, m }; });
      // 북과 북길
      g.add(B(W + 0.5, 0.05, 0.22, M.steelD(), X, ys - 0.11, 0.17));
      const sh = grp(g, X, ys, 0.17);
      const sb = S(0.1, M.brass()); sb.scale.set(3.2, 0.9, 1); sh.add(sb, B(0.24, 0.05, 0.12, M.white(), 0, 0.06, 0.03));
      const spool = grp(g, X + W / 2 + 0.28, top + 0.28, 0); spool.add(C('z', 0.17, 0.2, M.red()), C('z', 0.21, 0.03, M.wood(), 0, 0, 0.11), C('z', 0.21, 0.03, M.wood(), 0, 0, -0.11), B(0.03, 0.16, 0.02, M.yellow(), 0, 0.1, 0.13));
      const tmat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
      const t1 = strut(0.012, tmat); const t2 = strut(0.012, tmat); g.add(t1.o, t2.o);
      // 밀대: 입력 막대와 북을 잇는 상자(입력이 작으면 키워 준다)
      const BX = 0.82; // 상자 가운데. 왼쪽 면(0.62)까지는 이음쇠가 오가는 자리
      const bx = grp(g, BX, -0.1, 0.06); bx.add(B(0.4, 0.62, 0.36, M.iron()), C('z', 0.07, 0.02, M.yellow(), 0, 0.1, 0.19), T('x', 0.055, 0.1, 0.07, M.brass(), -0.22, 0.1, -0.06), T('x', 0.04, 0.08, 0.07, M.brass(), 0.22, ys + 0.1, 0.11)); c.stand(BX, -0.4, 0.05, 'leg', 0.13);
      const i1 = strut(0.05, M.steel()); const rod = C('x', 0.035, 1, M.steel(), 0, ys, 0.17); g.add(i1.o, rod);
      let n = 0; let side = 0;
      const amp = W / 2 - 0.3;
      return {
        group: g, floor: fl,
        update(t, s) {
          const u = s.mode === 'run' ? swing(s) : 0;
          if (t === 0 || s.mode !== 'run') { n = 0; side = 0; }
          if (live(s)) { const e = u > 0.9 ? 1 : u < -0.9 ? -1 : 0; if (e && e !== side) { if (side) n++; side = e; } }
          const x = X + u * amp;
          sh.position.x = x; i1.set(V(Math.min(s.in * U, 0.6), 0, 0), V(BX, 0, 0));
          rod.scale.x = x - 0.3 - BX; rod.position.x = (x - 0.3 + BX) / 2;
          spool.rotation.z = -s.in / 14;
          const col = (k: number): number => COLORS[mod(Math.floor(k / 2), 4)]!;
          const fell = beam + 0.17 + Math.min(n, 10) * 0.1;
          tmat.color.set(col(n));
          t1.set(V(spool.position.x - 0.12, spool.position.y - 0.12, 0.1), V(x, ys + 0.06, 0.2));
          t2.set(V(x, ys - 0.05, 0.2), V(X + (side < 0 ? -1 : 1) * (W / 2 - 0.02), fell, 0.06));
          rows.forEach(({ q, m }, i) => { q.visible = i < n || i < 2; q.position.y = beam + 0.17 + i * 0.1; m.color.set(col(n > 11 ? n - 11 + i : i)); });
        }
      };
    }
  }
} satisfies ModelMap;
