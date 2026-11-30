// 468 굽는 수도관 전용 키트 — 강바닥 식, 강바닥과 나란한 곡선 위 마디 사슬(이분법), 끄는 줄·감개,
// 큰 이음매의 굽은 각 δ, 물 채움·입자(모두 시간 t 만의 함수), 반쪽 회전체.
// 설계표 docs/mm507-sheets/468.md 「동작」 절 그대로.
import * as THREE from 'three';
import { lathe, type V2 } from '../../models/parts/geom';

export const K468 = {
  KNOTS: [
    [-1.4, 0.96],
    [-0.42, 0.64],
    [0.08, 0.69],
    [0.42, 0.66],
    [1.15, 0.9]
  ] as V2[],
  RK: 0.1, // 무릎 반지름(= 강바닥과 마디 점 사이 수직 거리)
  LL: 0.46, // 마디 길이
  NN: 8, // 마디 점 수(마디 7 개)
  X0S: 1.36,
  X0E: -1.42,
  DRUM: [-1.7, 1.62] as V2,
  RD: 0.1, // 줄 중심 반지름
  J: [0.2, 2.45] as V2, // 큰 이음매 공 가운데
  ZJ: 0.36, // 자른 면 z
  PERIOD: 24
} as const;

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const frac = (a: number): number => a - Math.floor(a);
const clamp = (a: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, a));
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const g = (s: number): number => s - Math.sin(TAU * s) / TAU;

/** 강바닥 높이 */
export function bed468(x: number): number {
  const k = K468.KNOTS;
  if (x <= k[0]![0]) return k[0]![1];
  if (x >= k[k.length - 1]![0]) return k[k.length - 1]![1];
  for (let i = 0; i < k.length - 1; i++) {
    const [x0, y0] = k[i]!;
    const [x1, y1] = k[i + 1]!;
    if (x <= x1) {
      const u = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * (1 - Math.cos(Math.PI * u)) / 2;
    }
  }
  return k[k.length - 1]![1];
}

/** 강바닥 기울기(해석 미분) */
export function slope468(x: number): number {
  const k = K468.KNOTS;
  if (x <= k[0]![0] || x >= k[k.length - 1]![0]) return 0;
  for (let i = 0; i < k.length - 1; i++) {
    const [x0, y0] = k[i]!;
    const [x1, y1] = k[i + 1]!;
    if (x <= x1) {
      const u = (x - x0) / (x1 - x0);
      return ((y1 - y0) * Math.PI * Math.sin(Math.PI * u)) / (2 * (x1 - x0));
    }
  }
  return 0;
}

/** 강바닥에서 수직으로 RK 떨어진 나란한 곡선 위의 점 */
export function offset468(x: number): [number, number] {
  const b = slope468(x);
  const l = Math.sqrt(1 + b * b);
  return [x - (K468.RK * b) / l, bed468(x) + K468.RK / l];
}

/** 첫 점이 x0 일 때 마디 점 NN 개의 x 와 점 */
function chain(x0: number): { u: number[]; p: [number, number][] } {
  const u: number[] = [x0];
  for (let i = 0; i < K468.NN - 1; i++) {
    const a = offset468(u[i]!);
    let lo = u[i]! + 0.2;
    let hi = u[i]! + 0.58;
    for (let k = 0; k < 50; k++) {
      const m = (lo + hi) / 2;
      const q = offset468(m);
      if (Math.hypot(q[0] - a[0], q[1] - a[1]) - K468.LL < 0) lo = m;
      else hi = m;
    }
    u.push((lo + hi) / 2);
  }
  return { u, p: u.map(offset468) };
}

/** 줄 접선: 점 h 에서 감개(위쪽)로 */
function ropeGeom(h: V2): { L: number; beta: number; T: V2 } {
  const [cx, cy] = K468.DRUM;
  const dx = h[0] - cx;
  const dy = h[1] - cy;
  const d = Math.hypot(dx, dy);
  const L = Math.sqrt(d * d - K468.RD * K468.RD);
  const beta = Math.atan2(dy, dx) + Math.acos(K468.RD / d);
  return { L, beta, T: [cx + K468.RD * Math.cos(beta), cy + K468.RD * Math.sin(beta)] };
}

function hookOf(p0: V2, a0: number): V2 {
  const c = Math.cos(a0);
  const s = Math.sin(a0);
  return [p0[0] + -0.06 * c - 0.075 * s, p0[1] + -0.06 * s + 0.075 * c];
}

// t = 0 의 줄 길이·접점 각
const R0 = (() => {
  const { p } = chain(K468.X0S);
  const a0 = Math.atan2(p[1]![1] - p[0]![1], p[1]![0] - p[0]![0]);
  return ropeGeom(hookOf(p[0]!, a0));
})();
export const L0_468 = R0.L;
export const B0_468 = R0.beta;

export interface State468 {
  tc: number;
  x0: number;
  nodes: V2[];
  angles: number[];
  delta: number; // 노란 마디(점 2)의 굽은 각 a2 − a1
  hook: V2;
  T: V2;
  L: number;
  psi: number;
  omega: number;
  f: number;
  w: number; // 물통 물 높이 몫
  big: { wr: number; wb: number; wl: number; dots: V2[] }; // 물 길이 몫, 입자(세계 x, y)
  pipe: V2[]; // 사슬 입자(세계 x, y)
  falls: V2[]; // 떨어지는 물 입자(세계 x, y)
}

/** 24 초 주기의 모든 자세 — 결정적 */
export function state468(t: number): State468 {
  const tc = mod(t, K468.PERIOD);
  const span = K468.X0S - K468.X0E; // 2.78
  let x0: number;
  if (tc < 11) x0 = K468.X0S - span * g(tc / 11);
  else if (tc < 18) x0 = K468.X0E;
  else x0 = K468.X0E + span * g((tc - 18) / 6);

  let omega = 0;
  if (tc >= 11 && tc < 11.5) omega = 100 * DEG * g((tc - 11) / 0.5);
  else if (tc >= 11.5 && tc < 17.5) omega = 100 * DEG;
  else if (tc >= 17.5 && tc < 18) omega = 100 * DEG * (1 - g((tc - 17.5) / 0.5));

  let f = 0;
  if (tc < 11.5) f = 0;
  else if (tc < 13) f = (tc - 11.5) / 1.5;
  else if (tc < 16.5) f = 1;
  else if (tc < 17.5) f = 17.5 - tc;

  let w = clamp((tc - 13) / 3.5, 0, 1);
  if (tc > 18) w = 1 - g((tc - 18) / 6);

  const { p } = chain(x0);
  const angles: number[] = [];
  for (let i = 0; i < K468.NN - 1; i++) angles.push(Math.atan2(p[i + 1]![1] - p[i]![1], p[i + 1]![0] - p[i]![0]));
  const delta = angles[2]! - angles[1]!;

  const hook = hookOf(p[0]!, angles[0]!);
  const rg = ropeGeom(hook);
  const psi = (L0_468 - rg.L) / K468.RD + (rg.beta - B0_468);

  // 물(차례 q = 3f)
  const q = 3 * f;
  const big = {
    wr: clamp(q, 0, 1),
    wb: clamp(q - 1, 0, 1),
    wl: clamp(q - 2, 0, 1),
    dots: [] as V2[]
  };

  const pipe: V2[] = [];
  const falls: V2[] = [];
  if (tc >= 13 && tc <= 16.5) {
    // 큰 이음매 입자 18
    for (let i = 0; i < 18; i++) {
      const s = frac(i / 18 + tc / 3) * 1.8;
      const e = 0.07 * ((i % 3) - 1);
      const lx = 0.95 - s;
      let x = lx;
      let y = e;
      if (s >= 0.95) {
        const c = Math.cos(-delta);
        const sn = Math.sin(-delta);
        x = lx * c - e * sn;
        y = lx * sn + e * c;
      }
      big.dots.push([x + K468.J[0], y + K468.J[1]]);
    }
    // 사슬 입자 24: 점 6 → 점 0 → 앞 관 끝
    const c0 = Math.cos(angles[0]!);
    const s0 = Math.sin(angles[0]!);
    const pts: V2[] = [];
    for (let i = 6; i >= 0; i--) pts.push(p[i]!);
    pts.push([p[0]![0] - 0.12 * c0, p[0]![1] - 0.12 * s0]);
    const len = 6 * K468.LL + 0.12;
    for (let i = 0; i < 24; i++) {
      let s = frac(i / 24 + tc / 5) * len;
      let k = 0;
      while (k < pts.length - 2 && s > Math.hypot(pts[k + 1]![0] - pts[k]![0], pts[k + 1]![1] - pts[k]![1])) {
        s -= Math.hypot(pts[k + 1]![0] - pts[k]![0], pts[k + 1]![1] - pts[k]![1]);
        k++;
      }
      const a = pts[k]!;
      const b = pts[k + 1]!;
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const r = d > 0 ? Math.min(1, s / d) : 0;
      pipe.push([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]);
    }
    // 떨어지는 물 6
    for (let j = 0; j < 6; j++) {
      const tau = 0.2 * frac(j / 6 + tc / 0.2);
      const y = 1.09 - 4.9 * tau * tau;
      if (y > 0.95) falls.push([-1.536 - 0.9 * tau, y]);
    }
  }

  return { tc, x0, nodes: p, angles, delta, hook, T: rg.T, L: rg.L, psi, omega, f, w, big, pipe, falls };
}

/**
 * (x, 반지름) 윤곽 하나(닫힌 다각형)를 x 축 둘레로 뒤쪽(z ≤ 0) 반 바퀴만 돌린 몸.
 * 윤곽의 감는 방향은 알아서 맞춘다. 자른 면은 열려 있으니 단면 판으로 덮을 것.
 */
export function halfLathe468(profile: [number, number][], segs = 40): THREE.BufferGeometry {
  const pts: V2[] = profile.map(([x, r]) => [r, x]); // lathe 는 (r, 축)
  if (pts.length > 1) {
    const f0 = pts[0]!;
    const fl = pts[pts.length - 1]!;
    if (f0[0] !== fl[0] || f0[1] !== fl[1]) pts.push([f0[0], f0[1]]);
  }
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) area += pts[i]![0] * pts[i + 1]![1] - pts[i + 1]![0] * pts[i]![1];
  if (area < 0) pts.reverse();
  const geo = lathe(pts, segs, Math.PI / 2, Math.PI);
  geo.rotateZ(-Math.PI / 2); // 축 y → x, 뒤쪽 절반 z ≤ 0
  return geo;
}

/** 극좌표 호 점열: 원점 둘레 반지름 R, 각 a0 → a1(도), 점은 (x = R cos, r = R sin) */
export function arcXR468(R: number, a0: number, a1: number, n = 16): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  return out;
}
