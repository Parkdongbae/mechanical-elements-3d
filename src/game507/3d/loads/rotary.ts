// 도는 부하: 환풍기·선풍기·숫돌·회전판·맷돌·드릴 (2D: public/game507/js/loads.js, loads2.js)
import * as THREE from 'three';
import { extrude, mesh } from '../../../models/parts/geom';
import { B, C, clamp, grp, M, person, plate, type P2, S, sign, spray, spun, T, TAU, tr, U } from '../kit';
import { bear, COLORS, doll, goalArrow, isV, legs, live, ring, scatter } from '../loadkit';
import { turnV } from '../shared';
import type { Ctx, Model, ModelMap } from '../types';

const PI = Math.PI;
function blades(R: number, n: number): THREE.Group {
  const g = grp();
  const s = new THREE.Shape();
  s.moveTo(0.1, -0.08); s.quadraticCurveTo(R * 0.55, -R * 0.4, R * 0.92, -R * 0.24); s.quadraticCurveTo(R * 1.02, 0.02, R * 0.88, R * 0.24); s.quadraticCurveTo(R * 0.45, R * 0.2, 0.1, 0.08); s.closePath();
  for (let i = 0; i < n; i++) { const h = grp(g); h.rotation.z = (i * TAU) / n; const b = mesh(extrude(s, 0.02, 0.005, 12), i === n - 1 ? M.paint(0xff8a2a) : M.blue()); b.rotation.x = 0.45; h.add(b); } // 한 장만 주황: 도는 방향이 보인다
  g.add(C('z', 0.17, 0.2, M.yellow()));
  return g;
}

function tableTop(c: Ctx, g: THREE.Group, spin: THREE.Group, y: number): { R: number; tick(t: number, s: { in: number; dt: number; ok: boolean; mode: string }): void } {
  const look = c.look;
  const R = 1.25;
  const work = look === 'choco' || look === 'paint' || look === 'dolls';
  const merry = !work && look !== 'pottery' && look !== 'cake';
  const top = look === 'pottery' ? M.paint(0xa8434f) : look === 'cake' ? M.steel() : M.wood();
  spin.add(C('y', R, 0.14, top, 0, y - 0.07), T('y', R - 0.05, R + 0.03, 0.1, look === 'cake' ? M.steelD() : M.woodD(), 0, y - 0.09), C('y', 0.16, 0.2, M.steelD(), 0, y - 0.2));
  const fills: THREE.MeshStandardMaterial[] = [];
  const spots: THREE.Group[] = [];
  const pots: THREE.Mesh[] = [];
  const put = (i: number, n: number, r: number, off = 0): THREE.Group => { const h = grp(spin, 0, y, 0); h.rotation.y = -(i * TAU) / n - off; const q = grp(h, r, 0, 0); spots.push(q); return q; };
  const noop = { R, tick: (): void => undefined };
  if (merry) {
    const face = c.inSig.dir < 0 ? 1 : -1;
    spin.add(C('y', 0.06, 1.5, M.brass(), 0, y + 0.75), C('y', 1.15, 0.42, M.red(), 0, y + 1.62, 0, 0.03), T('y', 1.1, 1.17, 0.14, M.yellow(), 0, y + 1.4), S(0.08, M.brass(), 0, y + 1.88));
    for (let i = 0; i < 5; i++) {
      const q = put(i, 5, 0.86);
      const h = grp(q); h.rotation.y = face * (PI / 2); // 목마는 도는 쪽을 본다
      const m = M.paint(COLORS[i]!);
      const body = S(0.15, m, 0, 0.42, 0, 0.85); body.scale.x = 1.7;
      const nk = C('y', 0.065, 0.3, m, 0.24, 0.57); nk.rotation.z = -0.5;
      const hd = S(0.085, m, 0.34, 0.7); hd.scale.x = 1.5;
      h.add(body, nk, hd, S(0.014, M.black(), 0.38, 0.73, 0.07), S(0.014, M.black(), 0.38, 0.73, -0.07), B(0.16, 0.05, 0.22, M.woodD(), -0.02, 0.54));
      for (const [x, z] of [[-0.17, 0.07], [-0.17, -0.07], [0.15, 0.07], [0.15, -0.07]] as P2[]) { const l = C('y', 0.03, 0.26, m, x, 0.2, z); l.rotation.z = x < 0 ? -0.2 : 0.25; h.add(l); }
      q.add(C('y', 0.02, 1.4, M.chrome(), 0, 0.7));
    }
    return noop;
  }
  if (look === 'pottery') {
    const P: [P2[], number, number][] = [
      [[[0, 0], [0.13, 0], [0.27, 0.22], [0.28, 0.34], [0.1, 0.58], [0.13, 0.7], [0.1, 0.7]], 0x8fc4b2, 0.3],
      [[[0, 0], [0.13, 0], [0.2, 0.16], [0.28, 0.42], [0.22, 0.6], [0.11, 0.72], [0.16, 0.9], [0.13, 0.9]], 0xf4efe2, 0.42],
      [[[0, 0], [0.16, 0], [0.13, 0.06], [0.3, 0.24], [0.34, 0.42], [0.31, 0.42], [0.1, 0.1]], 0xc98d54, 0.3],
      [[[0, 0], [0.1, 0], [0.28, 0.2], [0.3, 0.3], [0.07, 0.52], [0.09, 0.66], [0.06, 0.66]], 0x6f9fd0, 0.24]
    ];
    P.forEach(([p, col, band], i) => { const q = put(i, 4, 0.76, 0.5); const r = p.reduce((a, [x, h]) => (Math.abs(h - band) < 0.13 ? Math.max(a, x) : a), 0.1); q.add(spun(p, M.paint(col)), T('y', r - 0.02, r + 0.012, 0.035, i === 1 ? M.blue() : M.cream(), 0, band)); });
    spin.add(C('y', 0.05, 0.05, M.brass(), 0, y + 0.02));
    return noop;
  }
  if (look === 'cake') {
    spin.add(C('y', 0.72, 0.52, M.paint(0xf2c98c), 0, y + 0.27), T('y', 0.7, 0.735, 0.08, M.red(), 0, y + 0.26), C('y', 0.745, 0.1, M.white(), 0, y + 0.55));
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; spin.add(S(0.075, M.white(), 0.69 * Math.cos(a), y + 0.48 - 0.05 * (i % 3), 0.69 * Math.sin(a), 1.3)); }
    for (let i = 0; i < 6; i++) { const q = put(i, 6, 0.48); q.add(S(0.11, M.white(), 0, 0.61, 0, 0.6), spun([[0, 0], [0.02, 0], [0.085, 0.12], [0.06, 0.17], [0, 0.18]], M.red(), 20, 0, 0.64), C('y', 0.05, 0.02, M.green(), 0, 0.82)); }
    const k = grp(g, 0.83, y + 0.36, 0.0);
    k.add(B(0.03, 0.56, 0.14, M.chrome()), C('y', 0.045, 0.3, M.woodD(), 0.05, 0.42)); k.rotation.z = -0.08;
    // 칼을 붙드는 팔과 기둥
    k.add(B(0.14, 0.1, 0.14, M.steelD(), 0.05, 0.6));
    g.add(C('z', 0.04, R + 0.25, M.steel(), 0.88, y + 0.96, -(R + 0.25) / 2), C('y', 0.06, y + 1.06, M.steelD(), 0.88, (y + 1.06) / 2, -R - 0.25)); c.stand(0.88, 0.02, -R - 0.25, 'leg', 0.14);
    return { R, tick: (t, s) => { k.position.x = 0.8 + (s.ok && s.mode === 'run' ? 0.015 * Math.sin(t * 5) : 0.03); } };
  }
  // 여덟 칸 작업대: 간헐 기어가 멈춘 동안 앞쪽 칸에서 일한다
  for (let i = 0; i < 8; i++) {
    const q = put(i, 8, 0.9, TAU / 16);
    const f = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6 });
    fills.push(f);
    q.add(C('y', 0.24, 0.025, look === 'choco' ? M.steelD() : M.white(), 0, 0.012));
    if (look === 'choco') { q.add(spun([[0, 0.03], [0.17, 0.03], [0.22, 0.13], [0.2, 0.13], [0.16, 0.05], [0, 0.05]], M.steel())); const ch = S(0.17, M.paint(0x6b3f28), 0, 0.1, 0, 0.5); q.add(ch); pots.push(ch); ch.visible = false; } else { const d = look === 'paint' ? bear(f) : doll(f); d.rotation.y = PI / 2; q.add(d); }
  }
  // 일하는 팔: 뒤에서 넘어와 맨 앞 칸 위에
  const head = grp(g, 0, y + 0.9, 0.9);
  g.add(C('y', 0.06, y + 1.5, M.steelD(), 0.0, (y + 1.5) / 2 - 0.0, -R - 0.25), C('z', 0.05, R + 1.2, M.steel(), 0, y + 1.45, 0.35 - R / 2), C('y', 0.045, 0.3, M.steel(), 0, y + 1.3, 0.9));
  c.stand(0, 0.02, -R - 0.25, 'leg', 0.14);
  let stream: THREE.Mesh | null = null;
  const tip = new THREE.MeshStandardMaterial({ color: COLORS[0]!, roughness: 0.6 }); // 붓 끝: 지금 칠하는(다음에 칠할) 인형과 같은 색
  if (look === 'choco') { head.add(spun([[0.05, -0.25], [0.09, -0.25], [0.24, 0.1], [0.27, 0.28], [0.24, 0.28], [0.05, 0]], M.brass()), C('y', 0.23, 0.02, M.paint(0x6b3f28), 0, 0.22)); stream = C('y', 0.035, 0.52, M.paint(0x6b3f28), 0, -0.52); head.add(stream); } else head.add(C('y', 0.04, 0.5, M.woodD(), 0, 0.18), C('y', 0.06, 0.1, M.steel(), 0, -0.1), C('y', 0.06, 0.2, tip, 0, -0.24, 0, 0.055));
  const on = new Array<boolean>(8).fill(false);
  let prev: number | null = null; let idle = 0;
  const base = new THREE.Color(0xe8e4da);
  return {
    R,
    tick(t, s) {
      if (s.mode !== 'run' || t === 0) { on.fill(false); prev = null; }
      const mv = prev === null ? 1 : Math.abs(s.in - prev);
      idle = mv < 0.002 ? idle + s.dt : 0; prev = s.in;
      let busy = false;
      if (s.mode === 'run' && s.ok && idle > 0.05) for (let i = 0; i < 8; i++) { const a = s.in + (i * TAU) / 8 + TAU / 16; if (Math.sin(a) > 0.97) { busy = true; on[i] = true; } }
      if (stream) stream.visible = busy;
      else { head.position.y = y + 0.94 - (busy ? 0.1 : 0); /* 붓 끝(머리 -0.34)이 인형 정수리(0.49~0.51)에 닿기만 한다 */ head.position.x = busy ? 0.07 * Math.sin(t * 16) : 0; }
      { let near = 0; let best = -2; for (let i = 0; i < 8; i++) { const z = Math.sin(s.in + (i * TAU) / 8 + TAU / 16); if (z > best) { best = z; near = i; } } tip.color.set(COLORS[near % 6]!); }
      on.forEach((v, i) => { if (pots[i]) pots[i]!.visible = v; else fills[i]!.color.copy(v ? new THREE.Color(COLORS[i % 6]!) : base); });
    }
  };
}

export default {
  fan: {
    build(c): Model {
      const g = grp();
      const fl = 162 * U;
      const desk = c.look === 'desk' || c.thumb;
      const R = desk ? 0.86 : 0.98;
      const Z = desk ? 0.34 : 0.42;
      const rot = blades(R, desk ? 4 : 5);
      rot.position.z = Z; g.add(rot);
      const ax = C('z', 0.055, Z, M.steel(), 0, 0, Z / 2); g.add(ax);
      const wind = spray(18, 0x9fd4ea, desk ? 0.9 : 0.6, (u, k, p) => { const a = k * TAU * 7; const r = R * (0.3 + 0.6 * ((k * 13) % 1)); const z = desk ? u * 1.7 : 1.6 * (1 - u); p.set(r * Math.cos(a), r * Math.sin(a), Z + 0.1 + (c.inSig.dir === (c.need.dir ?? 1) || !c.need.dir ? z : desk ? 1.7 - z : 1.6 - z)); return 0.035 * Math.sin(PI * u); }, 0.85);
      g.add(wind.o);
      if (desk) {
        const cage = M.chrome();
        for (const z of [0.16, 0.56]) { const q = ring(R + 0.05, 0.022, cage); q.position.z = z; g.add(q); }
        for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * TAU) / 12; g.add(B(0.014, 0.014, 0.4, cage, (R + 0.05) * Math.cos(a), (R + 0.05) * Math.sin(a), 0.36)); } // 앞뒤 망을 잇는 살
        for (const [z, k] of [[0.08, -1], [0.62, 1]] as P2[]) for (let i = 0; i < 24; i++) { const h = grp(g, 0, 0, z); h.rotation.z = (i * TAU) / 24; const b = B(R - 0.1, 0.01, 0.01, cage, R / 2 + 0.06, 0, -k * 0.03); b.rotation.y = k * 0.07; h.add(b); }
        g.add(C('z', 0.14, 0.03, M.red(), 0, 0, 0.64), C('z', 0.17, 0.2, M.tealD(), 0, 0, 0.0), B(0.16, fl - 0.14, 0.12, M.teal(), 0, -(fl - 0.0) / 2 - 0.05, 0.0), C('y', 0.5, 0.1, M.tealD(), 0, -fl + 0.05, 0.1));
        for (let i = 0; i < 3; i++) g.add(C('y', 0.05, 0.05, i ? M.cream() : M.red(), -0.15 + i * 0.15, -fl + 0.12, 0.42));
      } else {
        // 타일 벽에 낸 구멍(뒤가 비치게 벽은 환풍기 둘레에만)
        const w = 1.22;
        const s = new THREE.Shape(); s.moveTo(-w, -fl); s.lineTo(w, -fl); s.lineTo(w, 1.3); s.lineTo(-w, 1.3); s.closePath();
        const h = new THREE.Path(); h.absarc(0, 0, R + 0.06, 0, TAU, true); s.holes.push(h);
        const wall = mesh(extrude(s, 0.12, 0, 40), M.paint(0xdcebe8)); wall.position.z = 0.3;
        g.add(wall, T('z', R + 0.02, R + 0.12, 0.3, M.steel(), 0, 0, 0.36));
        for (let y = -fl + 0.4; y < 1.3; y += 0.4) { const q = Math.abs(y) < R + 0.12 ? Math.sqrt((R + 0.12) ** 2 - y * y) : 0; for (const k of [-1, 1]) if (w - q > 0.02) g.add(B(w - q, 0.014, 0.006, M.paint(0xa9c2bd), (k * (w + q)) / 2, y, 0.363)); }
        for (let i = 0; i < 3; i++) { const b = B(2 * R + 0.08, 0.06, 0.04, M.steelD(), 0, 0, 0.24); b.rotation.z = (i * TAU) / 6 + 0.5; g.add(b); }
        // 냄새 나는 국솥
        const px = 0.72; const pz = 1.15;
        g.add(spun([[0, 0], [0.3, 0], [0.34, 0.05], [0.34, 0.36], [0.37, 0.38], [0.3, 0.38], [0.3, 0.28], [0, 0.28]], M.steel(), 36, px, -fl + 0.1, pz), C('y', 0.305, 0.02, M.paint(0xd9772e), px, -fl + 0.4, pz), B(0.8, 0.1, 0.7, M.iron(), px, -fl + 0.05, pz));
      }
      const pz = new THREE.Vector3(0.72, -fl + 0.5, 1.15);
      const smell = desk ? null : spray(26, 0x9fc065, 0.45, (u, k, p) => {
        const a = k * TAU; const on = state === 1;
        if (on) p.set(pz.x * (1 - u) + Math.cos(a) * 0.5 * u, pz.y * (1 - u) * (1 - u) + 2 * u * (1 - u) * 0.3 + Math.sin(a) * 0.5 * u, pz.z * (1 - u) + 0.1 * u);
        else p.set(pz.x + Math.sin(u * 5 + k * 6) * (state === 2 ? 0.5 * u : 0.13), pz.y + u * (state === 2 ? 1.5 : 1), pz.z + (state === 2 ? u * 0.9 : Math.cos(u * 4 + k * 9) * 0.1));
        return (state === 2 ? 0.1 : 0.055) * Math.sin(PI * u) + 0.01;
      }, 0.55);
      let state = 0;
      if (smell) g.add(smell.o);
      goalArrow(g, c, R + 0.24, Z + 0.16);
      return {
        group: g, floor: fl, front: 0.5,
        update(_t, s) {
          rot.rotation.z = -s.in;
          const on = live(s) && Math.abs(s.in) > 1;
          state = on ? 1 : s.show === 'reverse' ? 2 : 0;
          wind.set(s.dt, desk && s.mode === 'run' && Math.abs(s.in) > 1);
          smell?.set(s.dt, true);
        }
      };
    }
  },
  grindstone: {
    build(c): Model {
      const g = grp();
      const v = isV(c);
      const st = M.stone();
      const w = grp(g);
      let tip: [number, number, number];
      let fl: number;
      if (v) {
        fl = 50 * U + 0.2;
        const y = 1.0;
        w.add(C('y', 0.95, 0.26, st, 0, y), C('y', 0.2, 0.34, M.steelD(), 0, y), C('y', 0.07, y, M.steel(), 0, y / 2));
        for (let i = 0; i < 12; i++) w.add(B(0.28, 0.01, 0.03, M.stoneD(), 0.6 * Math.cos(i), y + 0.133, 0.6 * Math.sin(i)));
        w.add(B(0.3, 0.012, 0.06, M.yellow(), 0.7, y + 0.134, 0));
        g.add(C('y', 0.7, 0.1, M.woodD(), 0, 0.66), T('y', 0.08, 0.16, 0.2, M.iron(), 0, 0.5)); legs(c, 0, 0.5, 0.62);
        tip = [0.62, y + 0.16, 0.1];
        goalArrow(g, c, 1.08, 0, y);
      } else {
        fl = 132 * U;
        const R = 82 * U; const Z = 0.3;
        w.position.z = Z;
        w.add(C('z', R, 0.26, st), T('z', R - 0.14, R - 0.1, 0.27, M.stoneD()), B(0.34, 0.34, 0.32, M.wood()), C('z', 0.1, 0.4, M.steelD()), B(0.22, 0.05, 0.012, M.yellow(), 0.62, 0, 0.14), C('z', 0.05, 0.7, M.steel()));
        for (let i = 0; i < 9; i++) { const r = 0.34 + ((i * 0.17) % 0.5); w.add(C('z', 0.035, 0.27, M.stoneD(), r * Math.cos(i * 2.2), r * Math.sin(i * 2.2))); }
        // 물받이 통과 다리(돌 앞·뒤로 축을 받친다)
        g.add(B(2.3, 0.1, 0.56, M.wood(), 0, -1.16, Z), B(2.3, 0.42, 0.05, M.wood(), 0, -0.96, Z + 0.27), B(2.3, 0.42, 0.05, M.wood(), 0, -0.96, Z - 0.27), B(0.05, 0.42, 0.56, M.wood(), -1.13, -0.96, Z), B(0.05, 0.42, 0.56, M.wood(), 1.13, -0.96, Z));
        for (const x of [-0.95, 0.95]) for (const z of [-0.2, 0.2]) c.stand(x, -1.2, Z + z, 'leg', 0.11);
        tip = [R * Math.cos(0.75), R * Math.sin(0.75), Z];
        goalArrow(g, c, R + 0.16, Z + 0.1);
      }
      const p = person(M.teal(), -PI / 2, 1.5);
      const hx = tip[0] + 0.62; const hy = tip[1] - 0.14;
      p.o.position.set(tip[0] + 1.15, -fl, tip[2]);
      const feet = Math.max(0, fl + hy - 0.95); // 손이 닿게 발판을 괸다
      p.o.position.y = -fl + feet;
      if (feet > 0.02) g.add(B(0.7, feet, 0.7, M.woodD(), p.o.position.x + 0.05, -fl + feet / 2, tip[2]));
      p.hand(0, hx - p.o.position.x, hy - p.o.position.y, 0.02); p.hand(1, hx - 0.14 - p.o.position.x, hy + 0.03 - p.o.position.y, -0.02);
      const kn = grp(g, tip[0], tip[1], tip[2]); kn.rotation.z = Math.atan2(hy - tip[1], hx - tip[0]);
      kn.add(plate([[0, 0], [0.1, 0.06], [0.5, 0.07], [0.5, -0.03], [0.06, -0.02]], 0.03, M.chrome()), C('x', 0.04, 0.26, M.woodD(), 0.6, 0.02));
      g.add(p.o);
      const d = c.inSig.dir < 0 ? -1 : 1;
      const sp = spray(26, 0xffb020, 2.6, (u, k, q) => { const a = v ? k * 2 - 1 : 0.5 + k * 0.5; if (v) q.set(tip[0] - 0.5 * u * (0.5 + k), tip[1] + 0.5 * u * k - 0.5 * u * u, tip[2] + d * u * (0.5 + 0.5 * k) + a * 0.1); else q.set(tip[0] + d * 0.62 * u * a, tip[1] - d * 0.75 * u * a - 0.4 * u * u + (d < 0 ? 0.0 : 0), tip[2] + (((k * 7) % 1) - 0.5) * 0.5 * u); return 0.024 * (1 - u * 0.6); });
      g.add(sp.o);
      return { group: g, floor: fl, front: 0.5, update: (_t, s) => { if (v) w.rotation.y = -s.in; else w.rotation.z = -s.in; sp.set(s.dt, live(s)); } };
    }
  },
  turntable: {
    build(c): Model {
      const g = grp();
      if (!isV(c)) { // 가로축: 정면으로 보이는 돌림판
        const fl = 158 * U;
        const w = grp(g, 0, 0, 0.3);
        const R = 1.3;
        for (let i = 0; i < 6; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(R * Math.cos((i * PI) / 3), R * Math.sin((i * PI) / 3)); s.absarc(0, 0, R, (i * PI) / 3, ((i + 1) * PI) / 3, false); s.closePath(); w.add(plate(s, 0.08, M.paint(COLORS[i]!), 0, 0, 0, 0)); const a = (i + 0.5) * (PI / 3); w.add(C('z', 0.16, 0.1, M.white(), 0.85 * Math.cos(a), 0.85 * Math.sin(a))); }
        w.add(T('z', R, R + 0.07, 0.14, M.woodD()), C('z', 0.2, 0.18, M.steel()), C('z', 0.1, 0.24, M.steelD()));
        for (let i = 0; i < 12; i++) { const a = (i * PI) / 6; w.add(C('z', 0.03, 0.2, M.brass(), (R + 0.03) * Math.cos(a), (R + 0.03) * Math.sin(a), 0.03)); }
        g.add(plate([[-0.55, -fl], [0.55, -fl], [0.12, 0.1], [-0.12, 0.1]], 0.1, M.woodD(), 0, 0, 0.12), plate([[-0.1, R + 0.34], [0.1, R + 0.34], [0, R + 0.02]], 0.06, M.black(), 0, 0, 0.42));
        goalArrow(g, c, R + 0.2, 0.34);
        return { group: g, floor: fl, front: 0.5, update: (_t, s) => { w.rotation.z = -s.in; } };
      }
      const spin = grp(g);
      const y = 76 * U;
      spin.add(C('y', 0.07, y, M.steel(), 0, y / 2));
      const top = tableTop(c, g, spin, y);
      g.add(T('y', 0.08, 0.2, 0.12, M.iron(), 0, y - 0.38), B(1.7, 0.08, 0.12, M.woodD(), 0, y - 0.38, 0), B(0.12, 0.08, 1.7, M.woodD(), 0, y - 0.38, 0));
      for (const [a, b] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]] as P2[]) c.stand(a, y - 0.36, b, 'leg', 0.11);
      if (c.look === 'pottery') { // 전시 조명
        const lampArm = C('x', 0.03, Math.hypot(top.R + 0.12, 0.4) + 0.06, M.steelD(), -(top.R + 0.12) / 2, y + 1.93, -0.2); lampArm.rotation.y = -Math.atan2(0.4, top.R + 0.12); // 기둥 꼭대기(z -0.4)에서 갓 위(z 0)까지
        g.add(C('y', 0.3, 0.3, M.teal(), 0, y + 1.75, 0, 0.1), C('y', 0.27, 0.03, M.glowY(), 0, y + 1.6), C('y', 0.03, 1.95 + y, M.steelD(), -top.R - 0.12, (y + 1.95) / 2, -0.4), lampArm); c.stand(-top.R - 0.12, 0.02, -0.4, 'leg', 0.1);
        const q = sign(tr('도자기'), 0.7, 0.28); q.position.set(0, y - 0.2, top.R + 0.06); g.add(q);
      }
      goalArrow(g, c, top.R + 0.2, 0, y - 0.05);
      return { group: g, floor: 54 * U, back: 0.34, front: 0.5, update: (t, s) => { spin.rotation.y = -s.in; top.tick(t, s); } };
    }
  },
  mill_stone: {
    build(c): Model {
      const g = grp();
      const v = isV(c);
      const w = grp(g);
      const st = M.stone();
      let fl: number; let flourR: number; let flourY: number; let gy: number;
      if (v) {
        fl = 38 * U + 0.2;
        const y = 0.72; // 아래 맷돌 윗면
        g.add(C('y', 1.12, 0.1, M.wood(), 0, y - 0.3), T('y', 1.06, 1.12, 0.2, M.woodD(), 0, y - 0.2), T('y', 0.09, 0.95, 0.26, M.stoneD(), 0, y - 0.13));
        for (const a of [0.8, 2.36, 3.93, 5.5]) c.stand(0.9 * Math.cos(a), y - 0.34, 0.9 * Math.sin(a), 'leg', 0.13);
        w.add(T('y', 0.14, 0.85, 0.34, st, 0, y + 0.19), C('y', 0.07, y + 0.2, M.steel(), 0, (y + 0.2) / 2), B(0.34, 0.06, 0.07, M.steelD(), 0, y + 0.2));
        for (let i = 0; i < 12; i++) { const h = grp(w); h.rotation.y = (i * TAU) / 12; h.add(B(0.035, 0.26, 0.03, M.stoneD(), 0, y + 0.19, 0.85), B(0.03, 0.012, 0.5, M.stoneD(), 0, y + 0.362, 0.52)); }
        const pg = grp(w, 0.66, y + 0.36, 0.2); pg.add(C('y', 0.05, 0.36, M.woodD(), 0, 0.17), S(0.09, M.red(), 0, 0.38));
        // 곡식 통
        g.add(mesh(new THREE.CylinderGeometry(0.42, 0.14, 0.6, 4, 1, true).rotateY(PI / 4), new THREE.MeshStandardMaterial({ color: 0xc98d54, roughness: 0.8, side: THREE.DoubleSide })), C('y', 0.05, 2.1 + 0.2, M.woodD(), -1.25, 1.15, -0.5), B(1.4, 0.07, 0.07, M.woodD(), -0.58, y + 1.45, -0.42));
        g.children[g.children.length - 3]!.position.set(0, y + 1.22, 0);
        g.add(C('y', 0.3, 0.06, M.paint(0xe9b949), 0, y + 1.42), B(0.07, 0.07, 0.18, M.woodD(), 0, y + 1.45, -0.35)); c.stand(-1.25, 0.1, -0.5, 'leg', 0.12); // 통은 가로대에 붙어 있다
        flourR = 0.98; flourY = y - 0.02; gy = y + 0.9;
        goalArrow(g, c, 1.25, 0, y + 0.05);
      } else {
        fl = 146 * U;
        const R = 1.2;
        w.position.z = 0.4;
        w.add(C('z', R, 0.34, st), B(0.42, 0.42, 0.42, M.wood()), C('z', 0.11, 0.5, M.steelD()), C('z', 0.055, 0.9, M.steel()));
        for (let i = 0; i < 8; i++) { const h = grp(w); h.rotation.z = (i * TAU) / 8; h.add(B(0.07, 0.56, 0.35, i ? M.stoneD() : M.brass(), 0, 0.74)); }
        g.add(B(3.0, 0.1, 0.8, M.wood(), 0, -1.7, 0.4), B(3.0, 0.5, 0.06, M.wood(), 0, -1.5, 0.03), B(3.0, 0.3, 0.06, M.wood(), 0, -1.6, 0.8), B(0.06, 0.5, 0.8, M.wood(), -1.5, -1.5, 0.4), B(0.06, 0.5, 0.8, M.wood(), 1.5, -1.5, 0.4), B(0.14, fl - 1.75, 0.86, M.woodD(), -1.2, (-1.75 - fl) / 2, 0.415), B(0.14, fl - 1.75, 0.86, M.woodD(), 1.2, (-1.75 - fl) / 2, 0.415)); // 받침통은 굄목 위에
        flourR = 0.9; flourY = -1.3; gy = 1.5;
        goalArrow(g, c, R + 0.15, 0.5);
      }
      const grain = spray(10, 0xe9b949, 1.5, (u, k, p) => { p.set((k - 0.5) * 0.14, gy - 0.5 * u, (((k * 7) % 1) - 0.5) * 0.14 + (v ? 0 : 0.4)); return 0.028; });
      const flour = spray(34, 0xffffff, 0.9, (u, k, p) => { const a = k * TAU * 9; if (v) p.set((flourR + 0.24 * u) * Math.cos(a), flourY - 0.6 * u * u, (flourR + 0.24 * u) * Math.sin(a)); else p.set((k > 0.5 ? 1 : -1) * (0.7 + 0.3 * u), flourY - 0.3 * u * u, 0.4 + 0.3 * Math.sin(a)); return 0.03; });
      // 가루 더미는 받침통 안쪽(z 0.06~0.77)에만 쌓인다
      const pile = [0, 1, 2].map((i) => { const a = v ? 0.5 + i * 1.05 : 0; const q = mesh(new THREE.ConeGeometry(v ? 0.32 : 0.3, 0.26, 24), M.white()); q.position.set(v ? 1.3 * Math.cos(a) : i - 1, 0, v ? 1.3 * Math.sin(a) : 0.42); g.add(q); return q; });
      g.add(grain.o, flour.o);
      return {
        group: g, floor: fl, front: 0.5, back: v ? 0.32 : 0.28,
        update(t, s) {
          if (v) w.rotation.y = -s.in; else w.rotation.z = -s.in;
          const on = live(s) && Math.abs(s.in) > 0.15;
          grain.set(s.dt, on); flour.set(s.dt, on);
          const q = live(s) ? clamp(t / 4) : 0;
          for (const k of pile) { k.visible = q > 0.02; k.scale.setScalar(Math.max(0.05, q)); k.position.y = (v ? -fl : -1.65) + 0.13 * q; }
        }
      };
    }
  },
  drill: {
    build(c): Model { // 세운 축이 위쪽 벨트를 거쳐 옆의 드릴 축을 1:1 로 돌린다
      const g = grp();
      const v = isV(c);
      const iron = c.look === 'steel';
      const X = 1.15;
      const fl = v ? 0.9 : 1.4;
      const hY = v ? 1.45 : 0.55; // 머리(벨트) 높이
      let set: (a: number) => void;
      const a1 = grp(g);
      if (v) { a1.add(C('y', 0.06, hY, M.steel(), 0, hY / 2)); set = () => undefined; } else { // 가로축이 들어오면 베벨기어로 세운다
        const q = grp(g); const t = turnInto(q); set = t; a1.add(C('y', 0.05, hY - 0.2, M.steel(), 0, (hY + 0.2) / 2, 0.24));
      }
      const z1 = v ? 0 : 0.24;
      const pu = (x: number, m: THREE.Material): THREE.Group => { const q = grp(g, x, hY, z1); q.add(T('y', 0.05, 0.26, 0.05, m, 0, 0.09), T('y', 0.05, 0.26, 0.05, m, 0, -0.09), C('y', 0.2, 0.16, m), C('y', 0.08, 0.32, M.steelD()), B(0.16, 0.012, 0.05, M.yellow(), 0.14, 0.121)); return q; };
      const p1 = pu(0, M.teal()); const p2 = pu(X, M.red());
      const bt = M.rubber();
      for (const s of [-1, 1]) g.add(B(X, 0.1, 0.02, bt, X / 2, hY, z1 + s * 0.215));
      for (const [x, k] of [[0, PI / 2], [X, -PI / 2]] as P2[]) { const q = mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.1, 24, 1, true, k > 0 ? PI : 0, PI), new THREE.MeshStandardMaterial({ color: 0x343b43, roughness: 0.9, side: THREE.DoubleSide })); q.position.set(x, hY, z1); g.add(q); }
      const marks = Array.from({ length: 6 }, () => { const q = B(0.05, 0.104, 0.03, M.yellow()); g.add(q); return q; });
      // 머리·기둥·테이블
      const ht = hY - 0.42;
      g.add(B(0.5, 0.42, 0.5, M.red(), X, ht, z1), C('y', 0.1, hY + fl, M.steel(), X + 0.48, (hY - 0.2 - fl) / 2 + 0.05, z1 - 0.1), B(0.5, 0.3, 0.3, M.redD(), X + 0.34, ht, z1 - 0.1), B(1.2, 0.12, 0.9, M.iron(), X + 0.15, -fl + 0.06, z1));
      const ty = hY - 1.5;
      g.add(B(0.95, 0.09, 0.75, M.iron(), X, ty - 0.045, z1), B(0.5, 0.14, 0.2, M.iron(), X + 0.35, ty - 0.15, z1 - 0.1));
      const wood = iron ? M.steelD() : M.wood();
      const wy = ty + 0.3;
      g.add(B(0.72, 0.3, 0.5, wood, X, ty + 0.15, z1));
      const q = sign(iron ? tr('쇠') : tr('나무'), 0.3, 0.2); q.position.set(X, ty + 0.15, z1 + 0.255); g.add(q);
      const sp = grp(g, X, 0, z1);
      const bit = mesh(twist(0.055, 0.42), M.chrome()); bit.position.y = -0.42;
      sp.add(C('y', 0.06, 0.9, M.steel(), 0, 0.5), C('y', 0.07, 0.16, M.brass(), 0, 0.02, 0, 0.13), bit, B(0.03, 0.1, 0.03, M.yellow(), 0.11, 0.06));
      const y0 = wy + 0.62;
      const hole = C('y', 0.06, 0.006, M.black(), X, wy + 0.002, z1); g.add(hole);
      const chips = scatter(18, iron ? 0xdfe8ee : 0xe6b982, 2, X, wy + 0.03, z1, 0.24, 0.35, 0.3, 0.022);
      g.add(chips.o);
      if (v) { g.add(T('y', 0.07, 0.16, 0.16, M.iron(), 0, hY - 0.34)); g.add(B(X - 0.29, 0.1, 0.12, M.iron(), (X - 0.17) / 2, hY - 0.34)); } // 받침 팔은 머리까지 닿는다
      goalArrow(g, c, 0.42, 0, hY + 0.3);
      g.children[g.children.length - 1]!.position.x += c.need.dir ? X : 0;
      const L = 2 * X + TAU * 0.225;
      return {
        group: g, floor: fl, front: 0.5,
        update(t, s) {
          set(s.in);
          a1.rotation.y = v ? -s.in : 0; p1.rotation.y = p2.rotation.y = sp.rotation.y = -s.in;
          const dn = live(s) ? clamp((t - 0.4) * 0.12, 0, 0.42) : 0;
          sp.position.y = y0 - dn * 1.3;
          hole.visible = dn > 0.14;
          chips.set(s.dt, dn > 0.16 && dn < 0.42);
          marks.forEach((m, i) => { // 벨트 표시: 위에서 보아 도는 쪽으로
            let d = (((s.in * 0.225 + (i * L) / 6) % L) + L) % L;
            if (d < X) { m.position.set(d, hY, z1 - 0.215); m.rotation.y = 0; return; } d -= X;
            if (d < PI * 0.225) { const a = d / 0.225; m.position.set(X + 0.215 * Math.sin(a), hY, z1 - 0.215 * Math.cos(a)); m.rotation.y = -a; return; } d -= PI * 0.225;
            if (d < X) { m.position.set(X - d, hY, z1 + 0.215); m.rotation.y = 0; return; } d -= X;
            const a = d / 0.225; m.position.set(-0.215 * Math.sin(a), hY, z1 + 0.215 * Math.cos(a)); m.rotation.y = -a;
          });
        }
      };
    }
  }
} satisfies ModelMap;

/** 꼬인 드릴 날(위 y=0 아래로 길이 len) */
function twist(r: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.absellipse(0, 0, r, r * 0.45, 0, TAU, false, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, steps: 30, bevelEnabled: false, curveSegments: 12 });
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); const a = z * 16; const k = z < 0.08 ? z / 0.08 : 1; const x = p.getX(i) * k; const y = p.getY(i) * k; p.setXYZ(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z); }
  g.rotateX(-PI / 2); g.computeVertexNormals();
  return g;
}
/** 가로축(z) → 세운 축 베벨기어: 가로 기어는 원점, 세운 기어는 위 */
function turnInto(g: THREE.Group): (a: number) => void {
  const t = grp(g);
  const k = turnV(t, 0.24);
  t.matrixAutoUpdate = false; // turnV 의 들어오는 축(y)과 나가는 축(z)을 서로 바꾼다
  t.matrix.makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
  return k.set;
}
