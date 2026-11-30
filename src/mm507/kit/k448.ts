// 448 보통 양수 펌프 전용 키트 — 상수 K448 와 결정적 상태 함수 state448(t)
// 설계표 docs/mm507-sheets/448.md 「동작」 절 1~9 그대로. 시간 t 만의 함수(물 점·수위·밸브 각 모두).
export type P3 = [number, number, number];

export const K448 = {
  XA: -0.45, // 통 가운데 선
  F: [-0.0185, 2.658] as [number, number], // 받침점
  ARM: 0.5, // 받침점 → 짧은 끝 핀
  ROD: 1.0948, // 피스톤 막대 길이
  JOFF: 0.3425, // 피스톤 밑면 → 멍에 꼭대기 핀
  TH0: (160.9 * Math.PI) / 180,
  AMP: (24 * Math.PI) / 180,
  PERIOD: 4,
  PB0: 1.18, // 피스톤 밑면 최저
  STROKE: 0.3843
} as const;

export interface State448 {
  theta: number;
  P: [number, number];
  J: [number, number];
  pb: number;
  v: number;
  phiF: number; // rad
  phiB: number; // rad
  q: number;
  L: number;
  U: number;
  dots: { pos: P3; visible: boolean }[];
  falls: { pos: P3; visible: boolean }[];
}

const DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

function theta448(t: number): number {
  return K448.TH0 + K448.AMP * Math.cos((2 * Math.PI * t) / K448.PERIOD);
}

function pin448(t: number): [number, number] {
  const th = theta448(t);
  return [K448.F[0] + K448.ARM * Math.cos(th), K448.F[1] + K448.ARM * Math.sin(th)];
}

function jy448(t: number): number {
  const P = pin448(t);
  const dx = P[0] - K448.XA;
  return P[1] - Math.sqrt(K448.ROD * K448.ROD - dx * dx);
}

const pb448 = (t: number): number => jy448(t) - K448.JOFF;

function v448(t: number): number {
  const h = 1e-4;
  return (pb448(t + h) - pb448(t - h)) / (2 * h);
}

const q448 = (t: number): number => clamp(v448(t) / 0.25, 0, 1);

// 물길 네 토막(점 목록, 빠르기 배수 k)
const SEGS: { pts: [number, number][]; k: number; z: number }[] = [
  {
    pts: [
      [-0.45, 0.32],
      [-0.45, 1.0]
    ],
    k: 0.0784 / (Math.PI * 0.07 * 0.07),
    z: 0.14 // 흡입관 속(관 축 z). 설계표 z 0.07 은 관 안쪽 벽에 걸려 이 토막만 0.14
  },
  {
    pts: [
      [-0.45, 1.0],
      [-0.45, 1.92]
    ],
    k: 1,
    z: 0.07
  },
  {
    pts: [
      [-0.45, 1.92],
      [-0.62, 1.99],
      [-0.75, 2.035]
    ],
    k: 0.0784 / 0.1512,
    z: 0.07
  },
  {
    pts: [
      [-0.75, 2.035],
      [-1.0098, 1.885]
    ],
    k: 2.0,
    z: 0.07
  }
];
const plen = (p: [number, number][]): number => {
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) s += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
  return s;
};
const WSEG = SEGS.map((s) => plen(s.pts) / s.k);
const WT = WSEG.reduce((a, b) => a + b, 0);
export const NDOTS448 = 22;
export const NFALL448 = 10;

function along(p: [number, number][], s: number): [number, number] {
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

function uCum(t: number, pb: number): number {
  const n = Math.floor(t / K448.PERIOD);
  const tc = t - n * K448.PERIOD;
  return n * K448.STROKE + (tc < K448.PERIOD / 2 ? pb - K448.PB0 : K448.STROKE);
}

/** t(초) → 자세·밸브·물 */
export function state448(t: number): State448 {
  const theta = theta448(t);
  const P = pin448(t);
  const Jy = jy448(t);
  const pb = Jy - K448.JOFF;
  const v = v448(t);
  const phiF = 40 * DEG * clamp(v / 0.08, 0, 1);
  const phiB = 40 * DEG * clamp(-v / 0.08, 0, 1);
  const q = clamp(v / 0.25, 0, 1);
  const L = 2.02 + 0.04 * q;
  const U = uCum(t, pb);

  const dots: { pos: P3; visible: boolean }[] = [];
  for (let i = 0; i < NDOTS448; i++) {
    let w = (((i * WT) / NDOTS448 + U) % WT + WT) % WT;
    let k = 0;
    for (; k < SEGS.length - 1; k++) {
      if (w <= WSEG[k]!) break;
      w -= WSEG[k]!;
    }
    const seg = SEGS[k]!;
    const [x, y] = along(seg.pts, w * seg.k);
    let visible = true;
    if (k === 1 && y > pb - 0.02 && y < pb + 0.15) visible = false;
    if (k <= 1 && Math.abs(y - 1.009) < 0.03) visible = false;
    if (k === 2 && y > L - 0.02) visible = false;
    if (k === 3 && q < 0.05) visible = false;
    dots.push({ pos: [x, y, seg.z], visible });
  }

  const falls: { pos: P3; visible: boolean }[] = [];
  for (let j = 0; j < NFALL448; j++) {
    const fr = j / NFALL448 + t / 0.5;
    const tau = 0.5 * (fr - Math.floor(fr));
    const te = t - tau;
    const x = -1.0098 - 0.52 * tau;
    const y = 1.89 - 0.3 * tau - 4.9 * tau * tau;
    falls.push({ pos: [x, y, 0.14], visible: q448(te) > 0.05 && y > 0.5 });
  }

  return { theta, P, J: [K448.XA, Jy], pb, v, phiF, phiB, q, L, U, dots, falls };
}
