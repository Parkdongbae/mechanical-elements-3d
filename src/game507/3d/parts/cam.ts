// 캠·편심·요크 묶음: 회전 → 왕복 (2D: public/game507/js/parts/cam.js). 윤곽과 운동식은 2D 와 같은 수를 쓴다
import * as THREE from 'three';
import { B, C, grp, link, M, mod, type P2, pin, plate, Rope, T, TAU, U, V } from '../kit';
import { bushing, crankDisc } from '../shared';
import type { Ctx, Model, ModelDef, ModelMap } from '../types';

const PI = Math.PI;
const A0 = -PI / 2;
const sgn = (c: Ctx): 1 | -1 => (c.inSig.dir < 0 ? -1 : 1);
const MID = 42;
const RHO = 6;
const STROKE = 22;
const CAM_OUT = 152; // 나가는 포트(px). 이음쇠가 가장 들어왔을 때도 받침(107px)에 닿지 않는 거리

/** 굴림대가 지나가고 남는 모양이 곧 캠의 윤곽 */
function outline(lift: (f: number) => number, rest: (f: number) => boolean, dir: number): P2[] {
  const m = 1440;
  const D = Array.from({ length: m }, (_, i) => (rest(i / m) ? MID + lift(i / m) : 0));
  return Array.from({ length: 360 }, (_, i) => {
    let best = Infinity;
    for (let j = -150; j <= 150; j++) {
      const d = D[mod(i * 4 + j, m)]!;
      const q = (j * TAU) / m;
      const h = d * Math.sin(q);
      if (d && Math.abs(h) < RHO) best = Math.min(best, d * Math.cos(q) - Math.sqrt(RHO * RHO - h * h));
    }
    if (best === Infinity) best = MID - STROKE - RHO;
    const a = (dir * i * TAU) / 360; // 2D 화면은 y 가 아래이므로 각의 부호가 반대
    return [best * U * Math.cos(a), best * U * Math.sin(a)];
  });
}

/** 늘었다 줄었다 하는 나선 용수철(축 x) */
function spring(r: number): { o: THREE.Group; set(x0: number, x1: number): void } {
  const k = new Rope(0.018, 130, M.tealD(), 99);
  return { o: k.group, set: (a, b) => k.set(Array.from({ length: 85 }, (_, i) => { const u = i / 84; return V(a + (b - a) * u, r * Math.cos(u * 7 * TAU), r * Math.sin(u * 7 * TAU)); })) };
}

const plateCam = (start: number, lift: (f: number) => number, rest: (f: number) => boolean): ModelDef => ({
  build(c): Model {
    const g = grp();
    const d = sgn(c);
    const cam = grp(g);
    cam.add(plate(outline(lift, rest, d), 0.16, M.red()), C('z', 0.16, 0.2, M.redD()), C('z', 0.1, 0.28, M.steelD()), C('z', 0.035, 0.02, M.yellow(), 0.24, 0, 0.09));
    const fol = grp(g);
    const roll = C('z', RHO * U, 0.18, M.steel());
    fol.add(roll, pin(0, 0, 0, 0.03, 0.34), B(0.24, 0.06, 0.04, M.brass(), 0.09, 0, 0.14), B(0.24, 0.06, 0.04, M.brass(), 0.09, 0, -0.14), B(0.07, 0.34, 0.34, M.brass(), 0.22, 0, 0), C('x', 0.055, (CAM_OUT - MID) * U - 0.2, M.steel(), (CAM_OUT - MID) * U / 2 + 0.1, 0, 0));
    const sp = spring(0.11);
    g.add(sp.o);
    bushing(g, c, 107 * U);
    return {
      group: g, out: [CAM_OUT * U, 0, 0],
      update(_t, s) {
        const f = mod((s.in * d) / TAU + start, 1);
        const x = (MID + lift(f)) * U;
        cam.rotation.z = -(s.in + d * start * TAU);
        fol.position.x = x;
        roll.rotation.z = s.in * 4;
        sp.set(x + 0.26, 107 * U - 0.1);
      }
    };
  }
});

const FALL = 0.07;
const snail = (f: number): number => Math.max(-STROKE + 2 * STROKE * f, f < FALL ? STROKE - 2 * STROKE * (f / FALL) ** 2 : -STROKE);
const E = 8;
const EL = 72;
const ecc = (a: number): number => E * Math.cos(a) + Math.sqrt(EL * EL - E * E * Math.sin(a) ** 2) - EL;
const YR = 28;
const QR = 42; const QD = 84; const EX = 20; const EY = 46; const QL = 52;
function rocker(u: number): { px: number; py: number; b: number; ex: number; ey: number; sx: number } {
  const px = QR * Math.sin(u);
  const py = QD + QR * Math.cos(u);
  const b = Math.atan2(px, py);
  const ex = EX * Math.cos(b) + EY * Math.sin(b);
  const ey = EY * Math.cos(b) - EX * Math.sin(b);
  return { px, py, b, ex, ey, sx: ex + Math.sqrt(QL * QL - (ey - EY) ** 2) };
}

/** 세로 홈이 뚫린 틀(가운데 원점, 반폭 w, 홈 반폭 h, 반높이 H) */
function slotted(w: number, h: number, y0: number, y1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, y1, w, 0, PI, false); s.absarc(0, y0, w, PI, TAU, false); s.closePath();
  const q = new THREE.Path();
  q.absarc(0, y1, h, 0, PI, false); q.absarc(0, y0, h, PI, TAU, false); q.closePath();
  s.holes.push(q);
  return s;
}

export default {
  cam_snail: plateCam(0.5, snail, (f) => f > FALL || f === 0),
  cam_heart: plateCam(0.25, (f) => (f < 0.5 ? -STROKE + 4 * STROKE * f : 3 * STROKE - 4 * STROKE * f), () => true),
  eccentric: {
    build(c) {
      const g = grp();
      const disc = grp(g);
      disc.add(C('z', 31 * U, 0.16, M.red(), E * U), C('z', 0.11, 0.24, M.steelD()), C('z', 0.04, 0.02, M.yellow(), 0.34, 0, 0.09));
      const strap = grp(g);
      strap.add(T('z', 31.5 * U, 41 * U, 0.13, M.brass()), plate([[0.46, -0.22], [EL * U, -0.07], [EL * U, 0.07], [0.46, 0.22]], 0.09, M.brass()), B(0.1, 0.12, 0.14, M.brassD(), 0, 0.55), B(0.1, 0.12, 0.14, M.brassD(), 0, -0.55));
      const block = grp(g);
      // 두 갈래 머리: 띠의 막대 끝이 두 볼 사이에서 핀을 축으로 까딱인다
      const EO = 134; // 나가는 포트(px)
      for (const z of [-0.1, 0.1]) block.add(B(0.28, 0.3, 0.07, M.steel(), 0.05, 0, z));
      block.add(B(0.1, 0.3, 0.27, M.steel(), 0.14), pin(0, 0, 0, 0.05, 0.3), C('x', 0.055, (EO - EL) * U - 0.14, M.steel(), ((EO - EL) * U + 0.14) / 2));
      bushing(g, c, 106 * U);
      return {
        group: g, out: [EO * U, 0, 0],
        update(_t, s) {
          const a = s.in + A0;
          const x = E * U * Math.cos(a);
          const y = -E * U * Math.sin(a);
          const sx = (EL + ecc(a)) * U;
          disc.rotation.z = -a;
          strap.position.set(x, y, 0);
          strap.rotation.z = Math.atan2(-y, sx - x);
          block.position.x = sx;
        }
      };
    }
  },
  scotch_yoke: {
    build(c) {
      const g = grp();
      const YO = 126; // 나가는 포트(px)
      const disc = crankDisc(42 * U, YR * U, M.red(), 0.22);
      disc.position.z = -0.24;
      const yoke = grp(g);
      yoke.add(plate(slotted(0.17, 0.085, -YR * U - 0.05, YR * U + 0.05), 0.1, M.brass()), C('x', 0.055, YO * U - 0.15, M.brass(), YO * U / 2 + 0.08));
      const pn = pin(0, 0, 0, 0.078, 0.14, M.steel());
      g.add(disc, pn);
      bushing(g, c, 0.68); bushing(g, c, 0.95); // 홈판(≤ .52)과 포트 이음쇠(≥ 1.125) 사이
      return { group: g, out: [YO * U, 0, 0], nose: -0.17, update(_t, s) { const a = s.in + A0; yoke.position.x = YR * U * Math.cos(a); pn.position.set(YR * U * Math.cos(a), -YR * U * Math.sin(a), 0); disc.rotation.z = -a; } };
    }
  },
  quick_return: {
    build(c) {
      const g = grp();
      const v = sgn(c);
      const PY = -v * QD * U; // 흔들이 팔의 받침점(정방향이면 아래)
      const OY = PY + v * EY * U;
      const disc = grp(g, 0, 0, -0.26);
      disc.add(C('z', 51 * U, 0.1, M.red()), C('z', 31 * U, 0.12, M.redD()), C('z', 0.11, 0.18, M.steelD()), B(0.3, 0.05, 0.13, M.yellow(), 0.2));
      const arm = grp(g, 0, PY);
      const ai = grp(arm);
      ai.scale.y = v;
      ai.add(plate(slotted(0.16, 0.08, 36 * U, 131 * U), 0.1, M.brass()), B(0.18, 0.5, 0.1, M.brass(), 0, 0.14), plate([[0.14, 34 * U], [EX * U + 0.06, EY * U - 0.1], [EX * U + 0.06, EY * U + 0.1], [0.14, 58 * U]], 0.08, M.brass()), pin(0, 0, -0.06, 0.07, 0.3), pin(EX * U, EY * U, 0.05, 0.045, 0.2));
      const slide = grp(g);
      slide.add(B(0.15, 0.24, 0.13, M.steel()), pin(0, 0, -0.08, 0.055, 0.34));
      const lk = link(QL * U, 0.12, 0.06, M.teal(), 0.1);
      const block = grp(g, 0, OY);
      block.add(B(0.26, 0.26, 0.12, M.steel(), 0.02, 0, 0), pin(0, 0, 0.06, 0.045, 0.2), C('x', 0.055, 0.5, M.steel(), 0.3));
      g.add(lk.o);
      const QO = 152; // 나가는 포트(px): 이음쇠가 받침(1.4)과 블록 사이로 들어오지 않는 거리
      bushing(g, c, 1.4, OY);
      if (v > 0) c.stand(0, PY, -0.16, 'leg', 0.16);
      else { // 받침점이 위에 있으면 기둥이 크랭크 원판을 뚫고 내려가지 않게 옆으로 팔을 내어 세운다
        g.add(B(0.92, 0.12, 0.12, M.iron(), 0.4, PY, -0.16));
        c.stand(0.78, PY - 0.06, -0.16, 'leg', 0.16);
      }
      let lo = 1e9; let hi = -1e9;
      for (let i = 0; i < 720; i++) { const x = rocker((i * TAU) / 720).sx; lo = Math.min(lo, x); hi = Math.max(hi, x); }
      const mid = (lo + hi) / 2;
      const rodL = QO - mid; // 블록 → 나가는 포트
      const br = block.children[2] as THREE.Mesh;
      br.scale.x = (rodL * U) / 0.5; br.position.x = (rodL * U) / 2;
      return {
        group: g, out: [QO * U, OY, 0], nose: -0.19,
        update(_t, s) {
          const q = rocker(s.in * v);
          disc.rotation.z = -s.in + PI / 2;
          arm.rotation.z = -v * q.b;
          slide.position.set(q.px * U, PY + v * q.py * U, 0);
          slide.rotation.z = -v * q.b;
          lk.set([q.ex * U, PY + v * q.ey * U], [q.sx * U, OY]);
          block.position.x = q.sx * U;
        }
      };
    }
  }
} satisfies ModelMap;
