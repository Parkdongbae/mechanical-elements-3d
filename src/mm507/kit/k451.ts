// 451 공기실이 있는 압상 펌프 전용 키트 — 상수(K451)와 닫힌 식 운동(state451).
// 설계표 docs/mm507-sheets/451.md 의 식 그대로. 손잡이 각 α(t) 하나만 시간표, 나머지는 모두 t 만의 식.

export const K451 = {
  F: [-0.08, 2.44] as [number, number],
  ARM: 0.36,
  XC: 0.27,
  ROD: 0.935,
  BORE: 0.33
} as const;

export interface Dot451 {
  x: number;
  y: number;
  z: number;
  vis: boolean;
}

export interface State451 {
  alpha: number;
  P: [number, number];
  W: [number, number];
  pb: number;
  v: number;
  phiS: number;
  phiO: number;
  U: number;
  Dd: number;
  /** 공기실 수위 */
  h: number;
  /** 공기 압력비(평균 1) */
  ratio: number;
  pipeDots: Dot451[];
  passageDots: Dot451[];
  tubeDots: Dot451[];
  jDots: Dot451[];
  cylDots: Dot451[];
  fallDots1: Dot451[];
  fallDots2: Dot451[];
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const DEG = Math.PI / 180;

export const ALPHA_MAX = 22 * DEG;
export const alpha451 = (t: number): number => -ALPHA_MAX * Math.cos((Math.PI * t) / 2);

/** 손잡이 막대 위 끝 P */
export function P451(t: number): [number, number] {
  const a = alpha451(t);
  return [K451.F[0] + K451.ARM * Math.cos(a), K451.F[1] + K451.ARM * Math.sin(a)];
}

/** 피스톤 밑면 높이 */
export function pb451(t: number): number {
  const [px, py] = P451(t);
  return py - Math.sqrt(K451.ROD * K451.ROD - (px - K451.XC) * (px - K451.XC)) - 0.24;
}

export const PB_LOW = pb451(0);
export const PB_HIGH = pb451(2);
/** 행정(반올림하지 않은 값) */
export const STROKE451 = PB_HIGH - PB_LOW;
const QOUT = (K451.BORE * STROKE451) / 4;
const H0 = 2.2636;

/** 누적 올림·내림 */
function cum(t: number, pb: number): { U: number; Dd: number } {
  const n = Math.floor(t / 4);
  const tc = t - 4 * n;
  return {
    U: n * STROKE451 + (tc < 2 ? pb - PB_LOW : STROKE451),
    Dd: n * STROKE451 + (tc < 2 ? 0 : PB_HIGH - pb)
  };
}

export function h451(t: number): number {
  const { Dd } = cum(t, pb451(t));
  return H0 + (K451.BORE * Dd - QOUT * t) / 0.51;
}

type Pt = [number, number];
const plen = (p: Pt[]): number => {
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) s += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
  return s;
};

function alongPath(p: Pt[], s: number): Pt {
  let r = s;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (r <= l) {
      const f = r / l;
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
    }
    r -= l;
  }
  return p[p.length - 1]!;
}

const PIPE: Pt[] = [
  [0.27, 0.34],
  [0.27, 0.63]
];
const PASSAGE: Pt[] = [
  [0.13, 1],
  [-0.36, 1],
  [-0.508, 1.062],
  [-0.57, 1.21],
  [-0.57, 1.43]
];
const TUBE: Pt[] = [
  [-0.55, 1.96],
  [-0.55, 2.93],
  [-1.4, 2.93]
];
const JPATH: Pt[] = [
  [-0.8, 1.535],
  [-1.1, 1.535],
  [-1.1, 2.19],
  [-1.34, 2.19]
];
const L_PIPE = plen(PIPE);
const L_PASSAGE = plen(PASSAGE);
const L_TUBE = plen(TUBE);
const L_J = plen(JPATH);

function pathDots(path: Pt[], len: number, n: number, shift: number, z: number): Dot451[] {
  const out: Dot451[] = [];
  for (let j = 0; j < n; j++) {
    const [x, y] = alongPath(path, mod((j * len) / n + shift, len));
    out.push({ x, y, z, vis: true });
  }
  return out;
}

export function state451(t: number): State451 {
  const alpha = alpha451(t);
  const P = P451(t);
  const pb = pb451(t);
  const W: [number, number] = [K451.XC, pb + 0.24];
  const v = (pb451(t + 0.01) - pb451(t - 0.01)) / 0.02;
  const phiS = 35 * clamp(v / 0.08, 0, 1);
  const phiO = 35 * clamp(-v / 0.08, 0, 1);
  const { U, Dd } = cum(t, pb);
  const h = H0 + (K451.BORE * Dd - QOUT * t) / 0.51;
  const Va = 0.118 + 0.51 * (2.45 - h);
  const ratio = 0.2353 / Va;

  const pipeDots = pathDots(PIPE, L_PIPE, 5, 2.3571 * U, 0.07);
  const passageDots = pathDots(PASSAGE, L_PASSAGE, 9, 1.8333 * Dd, 0.07);
  const tubeDots = pathDots(TUBE, L_TUBE, 14, 0.1589 * t, 0.07);
  const jDots = pathDots(JPATH, L_J, 9, 0.0927 * t, 0.07);

  const cylDots: Dot451[] = [];
  for (const x of [0.17, 0.37]) {
    for (let j = 0; j < 5; j++) {
      const y = pb - 0.06 - 0.1 * j;
      cylDots.push({ x, y, z: 0.07, vis: y > 0.93 });
    }
  }

  const fallDots1: Dot451[] = [];
  const fallDots2: Dot451[] = [];
  for (let j = 0; j < 8; j++) {
    const t1 = 0.6851 * frac(j / 8 + t / 0.6851);
    fallDots1.push({ x: -1.42 - 0.45 * t1, y: 2.9 - 4.9 * t1 * t1, z: 0.14, vis: true });
    const t2 = 0.5624 * frac(j / 8 + t / 0.5624);
    fallDots2.push({ x: -1.36 - 0.45 * t2, y: 2.15 - 4.9 * t2 * t2, z: 0.14, vis: true });
  }

  return { alpha, P, W, pb, v, phiS, phiO, U, Dd, h, ratio, pipeDots, passageDots, tubeDots, jDots, cylDots, fallDots1, fallDots2 };
}
