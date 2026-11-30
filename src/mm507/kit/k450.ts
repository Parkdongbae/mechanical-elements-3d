// 450 보통 압상 펌프 전용 키트 — 상수(K450)와 닫힌 식 운동(state450).
// 설계표 docs/mm507-sheets/450.md 의 치수·식 그대로. 피스톤 밑면 높이 pb 하나만 시간표, 나머지는 모두 t 만의 식.

export const K450 = {
  PB0: 1.2,
  STROKE: 0.4,
  PERIOD: 4,
  PH: 0.2,
  ROD: 1.15,
  Q: [-0.42, 2.35] as [number, number],
  LINK: 0.385,
  ARM: 0.42,
  KNOB_R: 1.6145,
  KNOB_ANG: (-40.59 * Math.PI) / 180
} as const;

export interface Dot450 {
  x: number;
  y: number;
  z: number;
  vis: boolean;
}

export interface State450 {
  pb: number;
  v: number;
  P: [number, number];
  A: [number, number];
  /** 흔들 고리 각(rad) */
  lambda: number;
  /** 손잡이 각(rad) */
  psi: number;
  knob: [number, number];
  /** 흡입·출구 덮개 각(도) */
  phiS: number;
  phiO: number;
  q: number;
  L: number;
  U: number;
  Dd: number;
  pipeDots: Dot450[];
  cylDots: Dot450[];
  outDots: Dot450[];
  fallDots: Dot450[];
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export function pb450(t: number): number {
  return K450.PB0 + (K450.STROKE / 2) * (1 - Math.cos((2 * Math.PI * t) / K450.PERIOD));
}

export function v450(t: number): number {
  return (K450.STROKE / 2) * ((2 * Math.PI) / K450.PERIOD) * Math.sin((2 * Math.PI * t) / K450.PERIOD);
}

export function q450(t: number): number {
  return clamp(-v450(t) / 0.3, 0, 1);
}

/** 물길 네 토막: 길(점열)과 실린더 단면 배수 k */
const SEGS: { pts: [number, number][]; k: number }[] = [
  {
    pts: [
      [-0.235, 1.01],
      [-0.76, 1.01],
      [-0.76, 1.17]
    ],
    k: 2.0
  },
  {
    pts: [
      [-0.76, 1.17],
      [-0.76, 1.5]
    ],
    k: 1.5714
  },
  {
    pts: [
      [-0.76, 1.5],
      [-0.76, 2.715]
    ],
    k: 2.75
  },
  {
    pts: [
      [-0.76, 2.715],
      [-0.87, 2.715],
      [-1.4, 2.6216]
    ],
    k: 3.0
  }
];

const plen = (p: [number, number][]): number => {
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) s += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
  return s;
};
const SEG_W = SEGS.map((s) => plen(s.pts) / s.k);
const WT = SEG_W.reduce((a, b) => a + b, 0);

function alongPath(p: [number, number][], s: number): [number, number] {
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

export function state450(t: number): State450 {
  const pb = pb450(t);
  const v = v450(t);
  const P: [number, number] = [0, pb + K450.PH + K450.ROD];
  // 흔들 고리 위 끝 A = 원(Q, LINK) ∩ 원(P, ARM) 중 y 가 큰 쪽
  const [qx, qy] = K450.Q;
  const dx = P[0] - qx;
  const dy = P[1] - qy;
  const d = Math.hypot(dx, dy);
  const a = (K450.LINK * K450.LINK - K450.ARM * K450.ARM + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K450.LINK * K450.LINK - a * a));
  const mx = qx + (a * dx) / d;
  const my = qy + (a * dy) / d;
  const s1: [number, number] = [mx - (h * dy) / d, my + (h * dx) / d];
  const s2: [number, number] = [mx + (h * dy) / d, my - (h * dx) / d];
  const A = s1[1] > s2[1] ? s1 : s2;
  const lambda = Math.atan2(A[1] - qy, A[0] - qx);
  const psi = Math.atan2(P[1] - A[1], P[0] - A[0]);
  const ka = psi + K450.KNOB_ANG;
  const knob: [number, number] = [P[0] + K450.KNOB_R * Math.cos(ka), P[1] + K450.KNOB_R * Math.sin(ka)];

  const phiS = 40 * clamp(v / 0.08, 0, 1);
  const phiO = 40 * clamp(-v / 0.08, 0, 1);
  const q = q450(t);
  const L = 2.7 + 0.05 * q;

  const n = Math.floor(t / K450.PERIOD);
  const tc = mod(t, K450.PERIOD);
  const U = n * K450.STROKE + (tc < K450.PERIOD / 2 ? pb - K450.PB0 : K450.STROKE);
  const Dd = n * K450.STROKE + (tc >= K450.PERIOD / 2 ? K450.PB0 + K450.STROKE - pb : 0);

  const pipeDots: Dot450[] = [];
  for (let j = 0; j < 6; j++) {
    pipeDots.push({ x: 0, y: 0.32 + mod((j * 0.53) / 6 + 6.1275 * U, 0.53), z: 0.14, vis: true });
  }

  const cylDots: Dot450[] = [];
  for (const x of [-0.16, 0.16]) {
    for (let j = 0; j < 6; j++) {
      const y = pb - 0.06 - 0.1 * j;
      cylDots.push({ x, y, z: 0.07, vis: y > 0.93 });
    }
  }

  const outDots: Dot450[] = [];
  for (let i = 0; i < 20; i++) {
    let w = mod((i * WT) / 20 + Dd, WT);
    let k = 0;
    for (; k < SEGS.length - 1; k++) {
      if (w <= SEG_W[k]!) break;
      w -= SEG_W[k]!;
    }
    const seg = SEGS[k]!;
    const [x, y] = alongPath(seg.pts, w * seg.k);
    let vis = true;
    if (Math.abs(x + 0.76) < 1e-6 && Math.abs(y - 1.179) < 0.03) vis = false;
    if (k === 2 && y > L - 0.02) vis = false;
    if (k === 3 && q < 0.05) vis = false;
    outDots.push({ x, y, z: 0.07, vis });
  }

  const fallDots: Dot450[] = [];
  for (let j = 0; j < 6; j++) {
    const tau = 0.18 * frac(j / 6 + t / 0.18);
    const te = t - tau;
    const y = 2.62 - 0.087 * tau - 4.9 * tau * tau;
    fallDots.push({ x: -1.4 - 0.49 * tau, y, z: 0.14, vis: q450(te) > 0.05 && y > 2.45 });
  }

  return { pb, v, P, A, lambda, psi, knob, phiS, phiO, q, L, U, Dd, pipeDots, cylDots, outDots, fallDots };
}
