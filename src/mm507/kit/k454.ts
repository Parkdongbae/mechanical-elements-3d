// 454 막(다이어프램) 펌프 전용 키트 — 상수(K454), 휘는 막·막 밑 물 지오메트리, 닫힌 식 운동(state454).
// 설계표 docs/mm507-sheets/454.md 의 치수·식 그대로. 손잡이 각 α(t) 하나만 시간표, 나머지는 모두 t 만의 식.
import * as THREE from 'three';

export const K454 = {
  F: [-0.78, 2.4] as [number, number],
  PL: [0.78, 0.085] as [number, number],
  ROD: 1.02,
  RM: 0.36,
  YM: 1.58
} as const;

const D2R = Math.PI / 180;
const Z0 = 0.004;
const Z1 = 0.276;
const MEM_T = 0.012;

export interface Dot454 {
  x: number;
  y: number;
  z: number;
  vis: boolean;
}

export interface State454 {
  alpha: number;
  P: [number, number];
  W: [number, number];
  d: number;
  v: number;
  phiS: number;
  phiO: number;
  U: number;
  Dd: number;
  pipeDots: Dot454[];
  passageDots: Dot454[];
  outDots: Dot454[];
  fallDots: Dot454[];
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** 손잡이 각(rad, 반시계 +) */
export function alpha454(t: number): number {
  return -8.8 * D2R * Math.cos((Math.PI * t) / 2);
}

function pw454(t: number): { P: [number, number]; W: [number, number] } {
  const a = alpha454(t);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P: [number, number] = [K454.F[0] + K454.PL[0] * c - K454.PL[1] * s, K454.F[1] + K454.PL[0] * s + K454.PL[1] * c];
  const W: [number, number] = [0, P[1] - Math.sqrt(K454.ROD * K454.ROD - P[0] * P[0])];
  return { P, W };
}

/** 막 가운데 처짐 d */
export function d454(t: number): number {
  return K454.YM - (pw454(t).W[1] - 0.065);
}

/** 막 밑면 높이 yb(x) */
export function membraneY454(x: number, d: number): number {
  const u = clamp((Math.abs(x) - 0.06) / 0.3, 0, 1);
  return K454.YM - (d * (1 + Math.cos(Math.PI * u))) / 2;
}

const MEM_XS: number[] = (() => {
  const xs = [-0.58];
  for (let i = 0; i <= 48; i++) xs.push(-0.36 + (0.72 * i) / 48);
  xs.push(0.58);
  return xs;
})();

const WATER_XS: number[] = (() => {
  const xs: number[] = [];
  for (let i = 0; i <= 48; i++) xs.push(-0.358 + (0.716 * i) / 48);
  return xs;
})();

/** x 자리마다 (밑 yb, 위 yt) 로 만든 닫힌 띠 — 면 마다 꼭짓점을 따로 둔 비색인 삼각형(위·밑·앞·뒤 + 양 끝) */
function fillStrip(pos: Float32Array, xs: number[], yb: (x: number) => number, yt: (x: number) => number, z0: number, z1: number): void {
  let k = 0;
  const put = (p: [number, number, number]): void => {
    pos[k++] = p[0];
    pos[k++] = p[1];
    pos[k++] = p[2];
  };
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): void => {
    put(a);
    put(b);
    put(c);
    put(a);
    put(c);
    put(d);
  };
  const n = xs.length;
  for (let i = 0; i < n - 1; i++) {
    const xa = xs[i]!;
    const xb = xs[i + 1]!;
    const ba = yb(xa);
    const bb = yb(xb);
    const ta = yt(xa);
    const tb = yt(xb);
    const bb0: [number, number, number] = [xa, ba, z0];
    const bb1: [number, number, number] = [xb, bb, z0];
    const bf0: [number, number, number] = [xa, ba, z1];
    const bf1: [number, number, number] = [xb, bb, z1];
    const tb0: [number, number, number] = [xa, ta, z0];
    const tb1: [number, number, number] = [xb, tb, z0];
    const tf0: [number, number, number] = [xa, ta, z1];
    const tf1: [number, number, number] = [xb, tb, z1];
    quad(tb0, tf0, tf1, tb1); // 위
    quad(bb0, bb1, bf1, bf0); // 밑
    quad(bf0, bf1, tf1, tf0); // 앞
    quad(bb1, bb0, tb0, tb1); // 뒤
  }
  const xa = xs[0]!;
  const xz = xs[n - 1]!;
  quad([xa, yb(xa), z0], [xa, yb(xa), z1], [xa, yt(xa), z1], [xa, yt(xa), z0]); // 왼 끝
  quad([xz, yb(xz), z0], [xz, yt(xz), z0], [xz, yt(xz), z1], [xz, yb(xz), z1]); // 오른 끝
}

function stripGeo(xs: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const count = ((xs.length - 1) * 4 + 2) * 6;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return g;
}

function refresh(geo: THREE.BufferGeometry): void {
  geo.attributes.position!.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
}

export function membraneGeo454(): THREE.BufferGeometry {
  const g = stripGeo(MEM_XS);
  setMembrane454(g, 0.18);
  return g;
}

export function setMembrane454(geo: THREE.BufferGeometry, d: number): void {
  const pos = geo.attributes.position!.array as Float32Array;
  fillStrip(pos, MEM_XS, (x) => membraneY454(x, d), (x) => membraneY454(x, d) + MEM_T, Z0, Z1);
  refresh(geo);
}

export function chamberWaterGeo454(): THREE.BufferGeometry {
  const g = stripGeo(WATER_XS);
  setChamberWater454(g, 0.18);
  return g;
}

export function setChamberWater454(geo: THREE.BufferGeometry, d: number): void {
  const pos = geo.attributes.position!.array as Float32Array;
  fillStrip(pos, WATER_XS, () => 0.872, (x) => membraneY454(x, d) - 0.002, 0.003, 0.277);
  refresh(geo);
}

const PASSAGE: [number, number][] = [
  [0.3, 0.965],
  [0.68, 0.965],
  [0.8094, 0.982],
  [0.93, 1.032],
  [1.0336, 1.1114],
  [1.113, 1.215],
  [1.163, 1.3356],
  [1.18, 1.465],
  [1.18, 1.62]
];
const OUT: [number, number][] = [
  [1.18, 1.9],
  [1.18, 2.56],
  [1.47, 2.56]
];

const plen = (p: [number, number][]): number => {
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) s += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
  return s;
};
const PASS_L = plen(PASSAGE);
const OUT_L = plen(OUT);

function alongPath(p: [number, number][], s: number): [number, number] {
  let r = s;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (r <= l) {
      const f = l > 0 ? r / l : 0;
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
    }
    r -= l;
  }
  return p[p.length - 1]!;
}

const phiO454 = (v: number): number => 35 * clamp(-v / 0.05, 0, 1);

export function state454(t: number): State454 {
  const a = alpha454(t);
  const { P, W } = pw454(t);
  const d = d454(t);
  const v = -(d454(t + 0.01) - d454(t - 0.01)) / 0.02;
  const phiS = 35 * clamp(v / 0.05, 0, 1);
  const phiO = phiO454(v);

  const dmax = d454(0);
  const dmin = d454(2);
  const delta = dmax - dmin;
  const n = Math.floor(t / 4);
  const tc = t - 4 * n;
  const U = n * delta + (tc < 2 ? dmax - d : delta);
  const Dd = n * delta + (tc < 2 ? 0 : d - dmin);

  const pipeDots: Dot454[] = [];
  for (let j = 0; j < 7; j++) {
    const s = mod((j * 0.49) / 7 + 2.625 * U, 0.49);
    pipeDots.push({ x: 0, y: 0.34 + s, z: 0.07, vis: true });
  }
  const passageDots: Dot454[] = [];
  for (let j = 0; j < 14; j++) {
    const s = mod((j * PASS_L) / 14 + 2.2105 * Dd, PASS_L);
    const [x, y] = alongPath(PASSAGE, s);
    passageDots.push({ x, y, z: 0.07, vis: true });
  }
  const outDots: Dot454[] = [];
  for (let j = 0; j < 10; j++) {
    const s = mod((j * OUT_L) / 10 + 2.3333 * Dd, OUT_L);
    const [x, y] = alongPath(OUT, s);
    outDots.push({ x, y, z: 0.07, vis: true });
  }
  const fallDots: Dot454[] = [];
  const TF = 0.6421;
  for (let j = 0; j < 10; j++) {
    const tau = TF * frac(j / 10 + t / TF);
    const te = t - tau;
    const vE = -(d454(te + 0.01) - d454(te - 0.01)) / 0.02;
    fallDots.push({ x: 1.5 + 0.35 * tau, y: 2.52 - 4.9 * tau * tau, z: 0.14, vis: phiO454(vE) > 5 });
  }
  return { alpha: a, P, W, d, v, phiS, phiO, U, Dd, pipeDots, passageDots, outDots, fallDots };
}
