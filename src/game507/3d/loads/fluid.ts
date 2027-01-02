// 물·불·증기·종 (2D: public/game507/js/loads3.js). 흐름은 s.in(px) 만큼 나아간다
import * as THREE from 'three';
import { mesh } from '../../../models/parts/geom';
import { B, C, clamp, flange, flames, grp, M, mod, person, Pipe, plate, type P2, type P3, Rope, S, sheave, spray, spun, strut, T, TAU, U, V } from '../kit';
import { back, falling, live, scatter, shout } from '../loadkit';
import { PxPath } from '../shared';
import type { Model, ModelMap } from '../types';

const PI = Math.PI;
const elbowed = (pts: P3[], fluid: 'water' | 'steam', r: number): Pipe => new Pipe(pts, fluid, r);

export default {
  water_tank: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const X = 2.5; const W = 1.75; const D = 1.15;
      const roof = c.look === 'roof';
      // low: 압력 없이 물을 흘려보내는 장치(나사 펌프)용. 탱크가 물 나오는 곳보다 아래에 있어 물이 흘러 내려간다
      const low = c.look === 'low';
      const H = low ? 1.1 : 1.25;
      const y0 = low ? -1.62 : 0; // 탱크 바닥
      const rim = y0 + H;
      if (low) g.add(B(W + 0.7, fl + y0 - 0.16, D + 0.5, M.paint(0x9c7a4f), X, (y0 - 0.16 - fl) / 2));
      else if (roof) {
        g.add(B(2.5, fl - 0.24, 1.5, M.brick(), X, (-0.24 - fl) / 2), B(2.7, 0.16, 1.7, M.steel(), X, -0.24), B(0.4, 0.62, 0.04, M.woodD(), X - 0.02, -fl + 0.31, 0.76));
        for (let i = 0; i < 7; i++) { const r = i < 4 ? 0 : 1; const x = r ? [-0.9, 0.45, 0.93][i - 4]! : -0.9 + i * 0.6; const y = r ? -1.35 : -0.75; g.add(B(0.38, 0.34, 0.04, M.white(), X + x, y, 0.755), B(0.3, 0.26, 0.05, M.paint(0x9fd2ee), X + x, y, 0.76)); }
      } else {
        for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = strut(0.075, M.woodD()); q.set(V(X + x * 0.72, -0.14, z * 0.42), V(X + x * 0.98, -fl, z * 0.62)); g.add(q.o); }
        for (const z of [-0.5, 0.5]) for (const k of [-1, 1]) { const q = strut(0.028, M.wood()); q.set(V(X - k * 0.8, -0.55, z), V(X + k * 0.92, -1.45, z * 1.12)); g.add(q.o); }
      }
      g.add(B(W + 0.25, 0.14, D + 0.2, M.wood(), X, y0 - 0.09));
      const gl = M.glass();
      for (const z of [-D / 2, D / 2]) g.add(B(W, H, 0.025, gl, X, y0 + H / 2, z)); for (const x of [-W / 2, W / 2]) g.add(B(0.025, H, D, gl, X + x, y0 + H / 2));
      for (const x of [-W / 2, W / 2]) { for (const z of [-D / 2, D / 2]) g.add(B(0.05, H, 0.05, M.steelD(), X + x, y0 + H / 2, z)); g.add(B(0.05, 0.05, D, M.steelD(), X + x, y0 + H)); } for (const z of [-D / 2, D / 2]) g.add(B(W, 0.05, 0.05, M.steelD(), X, y0 + H, z));
      const wm = new THREE.MeshStandardMaterial({ color: 0x4fa8e0, roughness: 0.15, transparent: true, opacity: 0.78, depthWrite: false });
      const water = B(W - 0.05, 1, D - 0.05, wm, X); water.castShadow = false; g.add(water);
      const px = X - 0.4; const top = H + 0.42;
      const pipe = elbowed(low ? [[0, 0, 0], [px, 0, 0], [px, rim + 0.08, 0]] : [[0, 0, 0], [0.68, 0, 0], [0.68, top, 0], [px, top, 0], [px, H + 0.08, 0]], 'water', 0.13);
      g.add(pipe.group, flange('x', 0.13, 0.12, 0), flange('y', 0.13, px, rim + 0.12)); if (!low) g.add(flange('y', 0.13, 0.68, 0.5)); c.stand(low ? 0.95 : 0.68, -0.14, 0, 'leg', 0.12);
      const pour = C('y', 0.085, 1, M.waterSolid(), px); pour.castShadow = false; g.add(pour);
      const duck = grp(g); const ym = M.paint(0xffd84d); const bd = S(0.14, ym, 0, 0.05, 0, 0.72); bd.scale.x = 1.35; const bk = C('x', 0.035, 0.09, M.paint(0xff8a2e), 0.22, 0.2, 0, 0.012); duck.add(bd, S(0.085, ym, 0.11, 0.21), bk, S(0.014, M.black(), 0.16, 0.24, 0.06), S(0.014, M.black(), 0.16, 0.24, -0.06));
      const splash = spray(12, 0xe9f6ff, 1.6, (u, k, p) => { const a = k * TAU * 5; p.set(px + 0.24 * u * Math.cos(a), lvY + 0.5 * u * (1 - u), 0.24 * u * Math.sin(a)); return 0.03; }); g.add(splash.o);
      // 눈금: 탱크 앞면의 막대가 물 높이만큼 찬다
      for (let i = 1; i < 4; i++) g.add(B(0.14, 0.016, 0.01, M.steelD(), X + W / 2 - 0.1, y0 + (H * 0.92 * i) / 4, D / 2 + 0.02));
      const full = shout('가득!', 0.8, X + 0.45, rim + 0.42); g.add(full);
      let lvY = 0;
      return {
        group: g, floor: fl,
        update(t, s) {
          const run = s.mode === 'run'; const leak = run && s.show === 'leak';
          let x = s.in; let lv = 0; let down = false;
          if (live(s)) lv = clamp(Math.abs(s.in) / 380);
          else if (leak) { lv = back(t); down = falling(t); x = lv * 420; } else if (run && s.show === 'reverse') { lv = Math.max(0, 0.45 - Math.abs(s.in) / 500); down = true; }
          lvY = y0 + 0.01 + lv * H * 0.92;
          water.visible = lv > 0.01; water.scale.y = Math.max(0.001, lv * H * 0.92); water.position.y = y0 + 0.01 + (lv * H * 0.92) / 2;
          duck.position.set(X + 0.42 + Math.sin(s.in / 60) * 0.12, lvY + 0.02 + Math.sin(s.in / 17) * 0.015, 0.15); duck.rotation.y = 0.4 + 0.3 * Math.sin(s.in / 50);
          pipe.set(x);
          const on = run && !down && Math.abs(s.in) > 2 && (s.ok || leak);
          pour.visible = on; const L = rim + 0.08 - lvY; pour.scale.y = Math.max(0.01, L); pour.position.y = lvY + L / 2;
          splash.set(s.dt, on); full.visible = live(s) && lv > 0.98;
        }
      };
    }
  },
  fountain: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const X = 2.25; const R = 1.3; const rim = -1.35; const ny = -0.98;
      const pipe = elbowed([[0, 0, 0], [0.34, 0, 0], [0.34, -fl + 0.16, 0], [X, -fl + 0.16, 0], [X, ny - 0.05, 0]], 'water', 0.12);
      g.add(pipe.group, flange('x', 0.12, 0.1, 0));
      g.add(spun([[0, -fl], [R - 0.12, -fl], [R, rim], [R + 0.05, rim + 0.05], [R - 0.12, rim + 0.05], [R - 0.14, rim - 0.06], [0, rim - 0.3]], M.stone(), 56, X), C('y', R - 0.13, 0.02, M.waterSolid(), X, rim - 0.03), C('y', 0.15, 0.4, M.stoneD(), X, ny - 0.22, 0, 0.1), C('y', 0.09, 0.08, M.brass(), X, ny, 0, 0.06));
      let H = 0;
      const jet = C('y', 0.06, 1, M.water(), X); jet.castShadow = false; g.add(jet);
      const core = spray(70, 0xd6efff, 1.1, (u, k, p) => { const h = H * 4 * u * (1 - u); const q = 0.02 + 0.16 * u; p.set(X + q * Math.cos(k * 40), ny + h, q * Math.sin(k * 40)); return 0.035; });
      const arcs = spray(200, 0x7cc4f0, 0.9, (u, k, p) => { const i = Math.floor(k * 200) % 10; const a = (i * TAU) / 10; const r = 0.94 * u; const h = H * 0.75; p.set(X + r * Math.cos(a), ny + 4 * h * u * (1 - u) - (ny - rim) * u, r * Math.sin(a)); return 0.032; });
      g.add(core.o, arcs.o);
      const rings = [0, 1, 2].map(() => { const q = T('y', 0.97, 1, 0.006, M.white(), X, rim - 0.012); q.castShadow = false; g.add(q); return q; });
      // 높이 솟으면 무지개
      const bow = grp(g, X, -0.9, -0.75);
      [0xe2604a, 0xe9b94f, 0x7fbf6a, 0x4a8fd0].forEach((col, i) => bow.add(mesh(new THREE.TorusGeometry(1.62 - i * 0.08, 0.035, 8, 60, PI), M.paint(col))));
      const kid = person(M.brass(), -PI / 4, 1.0); kid.o.position.set(X + R + 0.5, -fl, 0.55); g.add(kid.o);
      const wow = shout('와!', 0.56, X + R + 0.5, -0.55, 0.55); g.add(wow);
      return {
        group: g, floor: fl,
        update(t, s) {
          const on = s.mode === 'run' && (s.ok || s.show === 'slow'); const ramp = clamp(Math.abs(s.in) / 120);
          H = on ? clamp(c.inSig.speed * 20, 18, 160) * U * ramp : 0; // 물이 빨리 올수록 높이 솟는다
          pipe.set(s.in);
          jet.visible = H > 0.03; jet.scale.y = Math.max(0.01, H * 0.97); jet.position.y = ny + (H * 0.97) / 2;
          core.set(s.dt, H > 0.03); arcs.set(s.dt, H > 0.03);
          rings.forEach((q, i) => { const u = mod(s.in / 95 + i / 3, 1); q.visible = H > 0.03; const k = 0.15 + 0.98 * u; q.scale.set(k, 1, k); });
          const happy = s.ok && H > 1.5; bow.visible = wow.visible = happy;
          kid.o.position.y = -fl + (happy ? Math.abs(Math.sin(t * 7)) * 0.1 : 0);
          for (const k of [0, 1] as const) kid.hand(k, happy ? -0.1 : -0.06, happy ? 0.98 : 0.36, k ? 0.26 : -0.2);
        }
      };
    }
  },
  forge_fire: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const X = 1.85; const top = -0.72; const W = 2.1; const D = 1.4;
      // 벽돌 화덕(가운데 아궁이)과 굴뚝
      g.add(B(W, 0.5, D, M.brick(), X, top - 0.25), B(0.62, fl + top - 0.5, D, M.brick(), X - W / 2 + 0.31, (top - 0.5 - fl) / 2), B(0.62, fl + top - 0.5, D, M.brick(), X + W / 2 - 0.31, (top - 0.5 - fl) / 2), B(W, fl + top - 0.5, 0.2, M.black(), X, (top - 0.5 - fl) / 2, -D / 2 + 0.3), B(W + 0.12, 0.1, D + 0.12, M.iron(), X, top + 0.0));
      for (let i = 0; i < 4; i++) { const y = top - 0.18 - i * 0.24; for (const k of i < 2 ? [0] : [-1, 1]) g.add(B(k ? 0.62 : W, 0.014, 0.01, M.soil(), X + k * (W / 2 - 0.31), y, D / 2 + 0.002)); for (let j = 0; j < 4; j++) { const x = -0.9 + j * 0.56 + (i % 2) * 0.2; if (i > 1 && Math.abs(x) < 0.44) continue; g.add(B(0.014, 0.22, 0.01, M.soil(), X + x, y - 0.1, D / 2 + 0.002)); } }
      const hood = mesh(new THREE.CylinderGeometry(0.36, 1.25, 0.75, 4, 1, true).rotateY(PI / 4), new THREE.MeshStandardMaterial({ color: 0x8c877d, roughness: 0.95, side: THREE.DoubleSide })); hood.scale.z = 0.72; hood.position.set(X, 1.02, -0.12);
      g.add(hood, B(0.56, 0.5, 0.44, M.stoneD(), X, 1.6, -0.12)); for (const x of [-0.82, 0.82]) g.add(B(0.09, 1.4, 0.09, M.iron(), X + x, 0, -0.55));
      const pipe = elbowed([[0, 0, 0], [0.34, 0, 0], [0.34, top + 0.2, 0], [0.95, top + 0.2, 0]], 'steam', 0.11);
      g.add(pipe.group, flange('x', 0.11, 0.1, 0), C('x', 0.16, 0.24, M.steelD(), 1.0, top + 0.2, 0, 0.09)); c.stand(0.34, top + 0.08, 0, 'leg', 0.12);
      const coal = [0, 1].map(() => new THREE.MeshStandardMaterial({ color: 0x57504c, roughness: 0.95 }));
      for (let i = 0; i < 44; i++) { const a = i * 2.4; const r = 0.52 * Math.sqrt(i / 44); g.add(S(0.085, coal[i % 2]!, X + r * 1.2 * Math.cos(a), top + 0.07 + (i < 14 ? 0.07 : 0), r * 0.9 * Math.sin(a), 0.8)); }
      const fire = flames(6, 1.5); fire.o.position.set(X, top + 0.1, 0); g.add(fire.o); const f2 = flames(5, 1); f2.o.position.set(X, top + 0.1, 0); f2.o.scale.set(2.3, 1, 2); g.add(f2.o);
      const lamp = new THREE.PointLight(0xff8a2e, 0, 5); lamp.position.set(X, top + 0.6, 0.3); g.add(lamp);
      // 집게로 든 쇠막대: 바람이 셀수록 벌겋게 달아오른다
      const im = new THREE.MeshStandardMaterial({ color: 0x6d7780, roughness: 0.5, metalness: 0.3 });
      const tool = grp(g, X + 0.35, top + 0.34, 0.12); tool.rotation.z = -0.24;
      tool.add(B(1.1, 0.1, 0.12, im), B(0.62, 0.03, 0.03, M.iron(), 0.82, 0.05, 0.03), B(0.62, 0.03, 0.03, M.iron(), 0.82, -0.03, -0.03));
      const smith = person(M.teal(), -PI / 2, 1.4); smith.o.position.set(X + 1.82, -fl + 0.36, 0.12); smith.hand(0, -0.38, 0.9, 0.04); smith.hand(1, -0.34, 0.88, -0.04); g.add(smith.o, B(0.7, 0.36, 0.7, M.woodD(), X + 1.86, -fl + 0.18, 0.12), B(0.34, 0.6, 0.04, M.woodD(), X + 1.65, -fl + 1.05, 0.12));
      g.children[g.children.length - 1]!.rotation.y = PI / 2; // 앞치마
      const sparks = scatter(18, 0xffb020, 1.1, X, top + 0.3, 0, 0.3, 0.9, 0, 0.022); const wind = spray(10, 0xffffff, 2.2, (u, k, p) => { p.set(1.12 + 0.6 * u, top + 0.2 + (k - 0.5) * 0.14 * (1 + u), (((k * 7) % 1) - 0.5) * 0.2); return 0.022 * (1 - u); }, 0.8);
      g.add(sparks.o, wind.o);
      const col = new THREE.Color();
      return {
        group: g, floor: fl,
        update(t, s) {
          const on = live(s); const puff = on ? (0.5 - 0.5 * Math.cos(s.in / 22)) ** 2 : 0; const heat = on ? clamp(Math.abs(s.in) / 500) : 0;
          pipe.set(s.in);
          fire.set(t, 0.3 + heat * 0.35 + puff * 0.75); f2.set(t + 3, 0.3 + heat * 0.3 + puff * 0.6);
          const shade = (a: number): number => (a > 0.8 ? 0xffd24d : a > 0.55 ? 0xff9a2e : a > 0.25 ? 0xe2604a : 0x6d7780);
          im.color.lerp(col.set(shade(heat)), 0.1); im.emissive.copy(im.color).multiplyScalar(heat * 0.6); if (!on) im.color.set(0x6d7780);
          coal[0]!.color.set(0xb4502f).lerp(col.set(0xffa030), heat * 0.6 + puff * 0.4); coal[0]!.emissive.set(0xff4a10).multiplyScalar(0.25 + heat * 0.4 + puff * 0.4);
          coal[1]!.color.set(0x57504c).lerp(col.set(0xe0702c), heat * 0.7 + puff * 0.3);
          lamp.intensity = 1 + heat * 3 + puff * 4;
          wind.set(s.dt, on); sparks.set(s.dt, on && puff > 0.3);
        }
      };
    }
  },
  whistle: {
    build(c): Model {
      const g = grp();
      const fl = 1.875; const X = 2.0; const low = -1.15;
      const pipe = elbowed([[0, 0, 0], [0.9, 0, 0], [0.9, low, 0], [X, low, 0], [X, 0.05, 0]], 'steam', 0.15);
      g.add(pipe.group, flange('x', 0.15, 0.12, 0), flange('y', 0.15, X, -0.02), flange('y', 0.15, X, low + 0.3), C('y', 0.11, 0.5, M.steelD(), X, low - 0.36), B(1.0, 0.3, 0.8, M.stoneD(), X, -fl + 0.15)); c.stand(0.9, low - 0.14, 0, 'leg', 0.12);
      const w = grp(g, X);
      w.add(C('y', 0.23, 0.17, M.brassD(), 0, 0.1), C('y', 0.11, 0.2, M.brass(), 0, 0.28), C('y', 0.37, 0.15, M.brass(), 0, 0.44), C('y', 0.27, 0.11, M.black(), 0, 0.57), spun([[0.3, 0], [0.33, 0.02], [0.33, 0.66], [0.27, 0.86], [0.12, 0.96], [0, 0.98]], M.brass(), 44, 0, 0.63), S(0.09, M.brassD(), 0, 1.66), T('y', 0.32, 0.345, 0.05, M.brassD(), 0, 1.0));
      // 압력계
      const gz = 0.16; const ga = grp(g, 0.9, low * 0.45, gz); ga.add(C('z', 0.3, 0.1, M.brassD(), 0, 0, 0.05), C('z', 0.26, 0.02, M.white(), 0, 0, 0.1));
      for (const [a, b, col] of [[3.6, 2.2, 0x2e9e5b], [1.3, 0.5, 0xd23f31]] as [number, number, number][]) { const q = mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 24, a - b), M.paint(col)); q.rotation.z = b; q.position.z = 0.115; ga.add(q); }
      const nd = grp(ga, 0, 0, 0.13); nd.add(B(0.022, 0.2, 0.012, M.red(), 0, 0.08), C('z', 0.03, 0.02, M.black()));
      let ramp = 0;
      const steam = spray(60, 0xffffff, 0.75, (u, k, p) => { const a = k * TAU * 9; const r = 0.28 + 1.0 * u; p.set(X + r * Math.cos(a), 0.6 + 0.75 * u, r * 0.7 * Math.sin(a)); return (0.05 + 0.13 * u) * ramp * (u > 0.75 ? (1 - u) * 4 : 1); }, 0.75);
      const leak = spray(18, 0xffffff, 1.4, (u, k, p) => { p.set(0.05 - 0.7 * u, 0.1 + (k - 0.5) * 0.8 * u + 0.2 * u, (((k * 7) % 1) - 0.5) * 0.7 * u); return 0.04 + 0.1 * u; }, 0.8); g.add(steam.o, leak.o);
      const waves = [0, 1, 2].map(() => { const q = mesh(new THREE.TorusGeometry(1, 0.025, 8, 40, PI * 0.5), M.glow()); q.rotation.z = PI * 0.25; q.castShadow = false; const h = grp(g, X, 1.3); h.add(q); return h; });
      const note = [[-0.95, 1.35], [1.25, 0.9]].map(([x, y]) => { const q = grp(g, X + x!, y!, 0.3); const e = S(0.09, M.black(), 0, 0, 0, 0.75); e.scale.x = 1.2; q.add(e, B(0.03, 0.4, 0.03, M.black(), 0.09, 0.2), B(0.18, 0.06, 0.03, M.black(), 0.17, 0.38)); return q; });
      const cry = shout('삐—익!', 1.0, X + 1.3, 1.75); const dng = shout('위험!', 0.8, 0.5, 0.85, 0.2, '#d23f31'); g.add(cry, dng);
      const p = person(M.red(), 0, 1.35); p.o.position.set(X + 1.45, -fl, 0.1); g.add(p.o);
      return {
        group: g, floor: fl,
        update(t, s) {
          const run = s.mode === 'run'; const on = live(s); const bad = run && s.show === 'leak'; ramp = clamp(Math.abs(s.in) / 90);
          pipe.set(s.in);
          w.position.x = X + (on ? Math.sin(s.in * 0.9) * 0.018 * ramp : 0);
          nd.rotation.z = 1.9 - (on ? 2.2 * ramp : bad ? 3.6 * ramp + Math.sin(t * 30) * 0.2 : 0);
          steam.set(s.dt, on); leak.set(s.dt, bad);
          waves.forEach((h, i) => { const u = mod(s.in / 80 + i / 3, 1); h.visible = on && u < 0.92; h.scale.setScalar(0.4 + 0.75 * u); });
          note.forEach((q, i) => { q.visible = on && ramp > 0.5; q.rotation.z = 0.15 * Math.sin(s.in / 25 + i); });
          cry.visible = on && ramp > 0.5; dng.visible = bad && Math.sin(t * 12) > -0.3;
          const e = on && ramp > 0.5; p.hand(0, e ? -0.19 : -0.24, e ? 1.14 : 0.5, 0.05); p.hand(1, e ? 0.19 : 0.24, e ? 1.14 : 0.5, 0.05);
        }
      };
    }
  },
  bell: {
    build(c): Model { // 세로로 오는 막대·줄이 종 바퀴를 당긴다
      const g = grp();
      const fl = 1.875; const P = new PxPath(34, 150); const at = (x: number, y: number): THREE.Vector3 => P.at(x, y);
      const ax = at(204, 74); const WR = 30 * U;
      const top = at(0, 31).y;
      const L = at(109, 0).x; const R = at(299, 0).x;
      for (const x of [L, R]) for (const z of [-0.5, 0.5]) g.add(B(0.16, top + fl, 0.16, M.wood(), x, (top - fl) / 2, z));
      for (const z of [-0.5, 0.5]) g.add(B(R - L + 0.4, 0.16, 0.18, M.woodD(), ax.x, top, z)); for (const x of [L, R]) g.add(B(0.16, 0.16, 1.16, M.woodD(), x, top, 0), B(0.16, 0.18, 1.16, M.woodD(), x, top + 0.16, 0)); // 위 도리: 지붕이 얹힌다
      g.add(plate([[-1.6, 0], [0, 0.55], [1.6, 0], [1.6, 0.09], [0, 0.66], [-1.6, 0.09]] as P2[], 1.5, M.red(), ax.x, top + 0.1), B(R - L + 0.7, 0.1, 1.5, M.stone(), ax.x, -fl + 0.05));
      for (const z of [-0.5, 0.5]) g.add(B(R - L, 0.12, 0.12, M.woodD(), ax.x, ax.y, z), T('z', 0.06, 0.14, 0.12, M.iron(), ax.x, ax.y, z * 0.86));
      const q1 = at(54, 42); const s1 = sheave(14 * U, M.steel(), 0.12); s1.position.set(q1.x, q1.y, 0.3); g.add(s1, B(L - q1.x, 0.1, 0.1, M.woodD(), (L + q1.x) / 2, q1.y, 0.14), C('z', 0.04, 0.3, M.steelD(), q1.x, q1.y, 0.22));
      const swingG = grp(g, ax.x, ax.y);
      swingG.add(C('z', 0.055, 1.1, M.steelD()), T('z', WR - 0.1, WR, 0.07, M.wood(), 0, 0, 0.3), B(2 * WR - 0.1, 0.06, 0.05, M.woodD(), 0, 0, 0.3), B(0.06, 2 * WR - 0.1, 0.05, M.woodD(), 0, 0, 0.3), B(0.16, 0.3, 0.16, M.steelD(), 0, -0.16));
      const prof: P2[] = [[0, -0.26], [0.16, -0.3], [0.34, -0.42], [0.42, -0.72], [0.46, -1.0], [0.56, -1.28], [0.72, -1.46], [0.75, -1.56], [0.66, -1.56], [0.5, -1.3], [0.38, -0.9], [0.3, -0.5], [0, -0.36]];
      const bm = new THREE.MeshStandardMaterial({ color: 0xe9b94f, roughness: 0.34, metalness: 0.55, side: THREE.DoubleSide });
      swingG.add(mesh(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a * 0.8, b * 0.82)), 56), bm), T('y', 0.54, 0.585, 0.06, M.brassD(), 0, -1.14), T('y', 0.33, 0.355, 0.05, M.brassD(), 0, -0.66));
      const clap = grp(g, ax.x, ax.y - 0.3); clap.add(C('y', 0.03, 0.95, M.steelD(), 0, -0.47), S(0.13, M.iron(), 0, -1.0));
      const rope = new Rope(); g.add(rope.group); rope.group.position.z = 0.3;
      const knob = grp(g); knob.add(S(0.1, M.red())); const tie = strut(0.035, M.steelD()); tie.set(V(0, 0, 0), V(0, 0, 0.3)); knob.add(tie.o);
      const waves = [0, 1, 2, 3].map((i) => { const k = i < 2 ? -1 : 1; const h = grp(g, ax.x, ax.y - 0.8, 0.3); const q = mesh(new THREE.TorusGeometry(0.9 + (i % 2) * 0.22, 0.025, 8, 24, 0.8), M.glow()); q.rotation.z = k > 0 ? -0.4 : PI - 0.4; h.add(q); return h; });
      const ding = shout('댕—!', 0.8, ax.x - 0.5, -fl + 0.62, 0.75); const dong = shout('댕—!', 0.8, ax.x + 0.5, -fl + 0.62, 0.75); g.add(ding, dong);
      let cur = 0;
      return {
        group: g, floor: fl,
        update(t, s) {
          const run = s.mode === 'run'; const on = live(s); const x = clamp(s.in, -56, 56); let ang = 0; let ring = false;
          if (c.inSig.kind === 'recip') { ang = (x / 28) * 0.48; ring = on && Math.abs(x) > 3; } else {
            if (t === 0) cur = 0; const pull = clamp(Math.abs(x) / 30); cur = on ? Math.max(cur, pull) : run ? pull * 0.4 : 0;
            ang = on ? Math.sin(t * (3.6 + Math.min(c.inSig.speed, 4) * 0.8)) * 0.48 * cur : (x / 56) * 0.3; ring = on && cur > 0.4;
          }
          const ky = 150 - x; knob.position.y = x * U;
          const path = new PxPath(34, 150); path.to(34, ky).to(40, 42).arc(54, 42, 14, 180, 270).to(204, 44); rope.set(path.pts); // 줄은 손잡이에 묶여 있다: 표식은 손잡이와 함께 간다
          s1.rotation.z = -x / 14; // 손잡이가 내려가면 줄이 왼쪽에서 내려가므로 반시계(+)
          swingG.rotation.z = -ang; clap.rotation.z = -(ring ? clamp(ang * 2, -0.62, 0.62) : ang);
          const hit = ring ? clamp((Math.abs(ang) - 0.2) / 0.2) : 0; const side = ang > 0 ? -1 : 1;
          waves.forEach((h, i) => { h.visible = hit > 0.3 && (i < 2 ? -1 : 1) === side; h.scale.setScalar(0.9 + 0.1 * hit); });
          ding.visible = hit > 0.3 && side < 0; dong.visible = hit > 0.3 && side > 0;
        }
      };
    }
  }
} satisfies ModelMap;
