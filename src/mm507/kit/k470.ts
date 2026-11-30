// 470 증기 해머 전용 키트 — 상수·닫힌 식 운동(state470)·다리 윤곽(창 구멍 포함)
// 설계표 docs/mm507-sheets/470.md 의 치수·식 그대로(「키트 추가」 절)
import * as THREE from 'three';
import { circleIntersect } from './misc';

export const K470 = {
  F: [0.1, 2.93] as [number, number], // 밸브 지레 받침
  RT: 0.71, // F → 핀 T
  LV: 0.63, // F → 밸브 핀(지레 홈) 가로 거리
  G: [1.4, 0.82] as [number, number], // 손잡이 받침
  AB: 0.59, // G → 핀 B
  LROD: 2.11,
  EMAX: (13 * Math.PI) / 180,
  SLOW: 1.5,
  PERIOD: 4.8,
  T1: 0.35,
  T2: 1.640994,
  TTOP: 1.899193,
  TL: 2.531649
};

export const NIN470 = 18;
export const NOUT470 = 24;
export const NSPARK470 = 12;

export interface Dot470 {
  x: number;
  y: number;
  on: boolean;
  size: number;
}
export interface Spark470 {
  x: number;
  y: number;
  z: number;
  on: boolean;
  size: number;
}
export interface State470 {
  tau: number;
  eta: number;
  B: [number, number];
  T: [number, number];
  psi: number;
  s: number;
  h: number;
  vh: number;
  dotsIn: Dot470[];
  dotsOut: Dot470[];
  sparks: Spark470[];
}

const frac = (x: number): number => x - Math.floor(x);
const g470 = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

const PATH_IN: [number, number][] = [
  [-1.42, 2.155],
  [-0.53, 2.155],
  [-0.53, 2.36],
  [-0.46, 2.4],
  [-0.3, 2.13],
  [0.2, 2.13]
];
const PATH_OUT: [number, number][] = [
  [0.2, 2.13],
  [-0.3, 2.13],
  [-0.46, 2.4],
  [-0.53, 2.46],
  [-0.53, 2.635],
  [-1.12, 2.635],
  [-1.12, 3.4]
];

function pathInfo(p: [number, number][]): { len: number; seg: number[] } {
  const seg: number[] = [];
  let len = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i]!;
    const b = p[i - 1]!;
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    seg.push(d);
    len += d;
  }
  return { len, seg };
}
const INFO_IN = pathInfo(PATH_IN);
const INFO_OUT = pathInfo(PATH_OUT);

function along(p: [number, number][], info: { len: number; seg: number[] }, d: number): [number, number] {
  let r = d;
  for (let i = 0; i < info.seg.length; i++) {
    const sg = info.seg[i]!;
    if (r <= sg || i === info.seg.length - 1) {
      const a = p[i]!;
      const b = p[i + 1]!;
      const f = sg > 0 ? Math.min(1, r / sg) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    r -= sg;
  }
  return p[p.length - 1]!;
}

/** 손잡이 각 η(rad) — 설계표 구동 식 */
function eta470(tau: number): number {
  const E = K470.EMAX;
  if (tau < 0.2) return -E;
  if (tau < 0.5) return -E + 2 * E * g470((tau - 0.2) / 0.3);
  if (tau < 1.490994) return E;
  if (tau < 1.790994) return E - 2 * E * g470((tau - 1.490994) / 0.3);
  return -E;
}

/** 해머 높이 h 와 빠르기 vh(τ 단위) — 닫힌 식 */
function hammer470(tau: number): { h: number; vh: number } {
  if (tau < K470.T1) return { h: 0, vh: 0 };
  if (tau < K470.T2) return { h: 0.3 * (tau - K470.T1) ** 2, vh: 0.6 * (tau - K470.T1) };
  if (tau < K470.TL) {
    const w = tau - K470.T2;
    return { h: 0.5 + 0.774597 * w - 1.5 * w * w, vh: 0.774597 - 3 * w };
  }
  return { h: 0, vh: 0 };
}

/** t(초) → 자세. 손잡이 각만 시간표, 나머지는 기하와 닫힌 식 */
export function state470(t: number): State470 {
  const tc = ((t % K470.PERIOD) + K470.PERIOD) % K470.PERIOD;
  const tau = tc / K470.SLOW;
  const eta = eta470(tau);
  const B: [number, number] = [K470.G[0] - K470.AB * Math.cos(eta), K470.G[1] - K470.AB * Math.sin(eta)];
  const c1 = circleIntersect(K470.F, K470.RT, B, K470.LROD, true);
  const c2 = circleIntersect(K470.F, K470.RT, B, K470.LROD, false);
  let T: [number, number] = [K470.F[0] + K470.RT, K470.F[1]];
  if (c1 && c2) T = c1[0] >= c2[0] ? c1 : c2;
  else if (c1 ?? c2) T = (c1 ?? c2) as [number, number];
  const psi = Math.atan2(T[1] - K470.F[1], T[0] - K470.F[0]);
  const s = -K470.LV * Math.tan(psi);
  const { h, vh } = hammer470(tau);

  const dotsIn: Dot470[] = [];
  for (let i = 0; i < NIN470; i++) {
    const on = s > 0.06;
    const p = along(PATH_IN, INFO_IN, frac(i / NIN470 + t / 1.6) * INFO_IN.len);
    dotsIn.push({ x: p[0], y: p[1], on, size: 1 });
  }
  const dotsOut: Dot470[] = [];
  for (let i = 0; i < NOUT470; i++) {
    const on = s < -0.06 && tau > K470.T2 && tau < K470.TL + 0.25;
    const p = along(PATH_OUT, INFO_OUT, frac(i / NOUT470 + t / 1.4) * INFO_OUT.len);
    const size = p[1] > 2.98 ? 1 + 1.2 * Math.min(1, (p[1] - 2.98) / (3.4 - 2.98)) : 1;
    dotsOut.push({ x: p[0], y: p[1], on, size });
  }
  const sparks: Spark470[] = [];
  const w = tau - K470.TL;
  for (let j = 0; j < NSPARK470; j++) {
    const side = j % 2 === 0 ? 1 : -1;
    const x = side * (0.2 + (0.7 + 0.1 * j) * w);
    const y = 0.44 + (0.6 + 0.07 * ((j * 5) % 12)) * w - 1.8 * w * w;
    sparks.push({ x, y, z: 0.06 + 0.02 * j, on: w >= 0 && w <= 0.35 && y > 0.31, size: Math.sqrt(Math.max(0, 1 - w / 0.35)) });
  }
  return { tau, eta, B, T, psi, s, h, vh, dotsIn, dotsOut, sparks };
}

/** 다리 윤곽(왼쪽 기준, side −1 = 왼쪽, +1 = 오른쪽은 x 부호 반전) + 창 구멍 */
export function frameLeg470(side: 1 | -1): THREE.Shape {
  const k = side === -1 ? 1 : -1;
  const outer: [number, number][] = [
    [-0.96, 3.02], [-0.96, 1.82], [-0.98, 1.7], [-1.04, 1.58], [-1.16, 1.43], [-1.27, 1.3], [-1.34, 1.16], [-1.37, 1.0],
    [-1.37, 0.28], [-1.4, 0.22], [-1.48, 0.18], [-0.84, 0.18], [-0.92, 0.22], [-0.95, 0.28], [-0.95, 0.9], [-0.92, 1.02],
    [-0.85, 1.12], [-0.76, 1.18], [-0.66, 1.21], [-0.66, 3.02]
  ];
  const hole: [number, number][] = [
    [-1.3, 0.993], [-1.273, 1.137], [-1.211, 1.261], [-0.981, 1.542], [-0.913, 1.678], [-0.89, 1.814], [-0.89, 2.95],
    [-0.73, 2.95], [-0.73, 1.262], [-0.79, 1.244], [-0.9, 1.171], [-0.985, 1.05], [-1.02, 0.909], [-1.02, 0.3], [-1.3, 0.3]
  ];
  // 굽은 구간(위 어깨 · 아래 안쪽)은 스플라인으로 매끈하게 — 점은 그대로 지난다
  const smooth = (pts: [number, number][], i0: number, i1: number): [number, number][] => {
    const c = new THREE.SplineCurve(pts.slice(i0, i1 + 1).map(([x, y]) => new THREE.Vector2(x, y)));
    const mid = c.getPoints((i1 - i0) * 5).map((p): [number, number] => [p.x, p.y]);
    return [...pts.slice(0, i0), ...mid, ...pts.slice(i1 + 1)];
  };
  const outerS = smooth(smooth(outer, 14, 18), 1, 7);
  const holeS = smooth(smooth(hole, 8, 12), 0, 5);
  const sh = new THREE.Shape();
  outerS.forEach(([x, y], i) => (i === 0 ? sh.moveTo(k * x, y) : sh.lineTo(k * x, y)));
  sh.closePath();
  const hp = new THREE.Path();
  holeS.forEach(([x, y], i) => (i === 0 ? hp.moveTo(k * x, y) : hp.lineTo(k * x, y)));
  hp.closePath();
  sh.holes.push(hp);
  return sh;
}
