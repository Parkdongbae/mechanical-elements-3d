// 501 수은 기압계 — 키트: 기압 H(t) 하나에서 모든 자세를 닫힌 식으로 구한다. 설계표 docs/mm507-sheets/501.md
// 왼쪽: 판화의 수은 기압계(볼록한 짧은 쪽, 눈금 줄임). 오른쪽: 원문의 옛 날씨 유리(뜨개·줄·도르래·바늘).
const TAU = Math.PI * 2;

export const K501 = {
  PERIOD: 16,
  /** 왼쪽 관 x · z */
  XL: -0.95,
  XS: -1.33,
  ZL: -0.12,
  /** 오른쪽 날씨 유리 */
  XS2: 1.055,
  XL2: 1.455,
  ZR: -0.1,
  /** 도르래 중심 · 줄 반지름 */
  PX: 1.0,
  PY: 1.72,
  PR: 0.055,
  CORD_R: 0.008,
  NDOT: 10,
  TOP: 1.36
} as const;

export type V3 = [number, number, number];

export interface State501 {
  H: number;
  p: number;
  yS: number;
  yL: number;
  yS2: number;
  yL2: number;
  yF: number;
  yW: number;
  /** 바늘 각(라디안, − 가 시계 방향) */
  theta: number;
  arrowLen: number;
  dotR: number;
  /** 알갱이 색 0xRRGGBB */
  dotColor: number;
  left: V3[];
  right: V3[];
}

const frac = (x: number): number => x - Math.floor(x);

/** 0x5fb0f5(p 0) → 0x1f5fd0(p 1) 섞기 — 밝은 판 앞에서도 보이게 */
export function mixDot(p: number): number {
  const a = [0x5f, 0xb0, 0xf5];
  const b = [0x1f, 0x5f, 0xd0];
  const c = a.map((x, i) => Math.round(x + (b[i]! - x) * p));
  return (c[0]! << 16) | (c[1]! << 8) | c[2]!;
}

export function state501(t: number): State501 {
  const H = 29.5 + 1.5 * Math.sin((TAU * t) / K501.PERIOD);
  const p = (H - 28) / 3;
  const yS = 0.74 - 0.0144 * (H - 30);
  const yL = 2.9 + 0.0576 * (H - 30);
  const yS2 = 0.74 - 0.036 * (H - 30);
  const yL2 = 2.9 + 0.036 * (H - 30);
  const yF = yS2 - 0.003;
  const yW = 1.3 + 0.036 * (H - 30);
  const theta = (-0.036 * (H - 29.5)) / K501.PR;
  const arrowLen = 0.14 + 0.06 * (H - 28);
  const lx = [-1, 0.35, 1];
  const lz = [1, -1, 0];
  const rx = [-1, 1];
  const rz = [1, -1];
  const left: V3[] = [];
  const right: V3[] = [];
  for (let j = 0; j < K501.NDOT; j++) {
    const f = frac(j / K501.NDOT + t / 1.6);
    left.push([
      K501.XS + 0.045 * lx[j % 3]!,
      K501.TOP - (K501.TOP - (yS + 0.018)) * f,
      K501.ZL + 0.03 * lz[j % 3]!
    ]);
    right.push([
      K501.XS2 + 0.03 * rx[j % 2]!,
      K501.TOP - (K501.TOP - (yF + 0.098)) * f,
      K501.ZR + 0.014 * rz[Math.floor(j / 2) % 2]!
    ]);
  }
  return { H, p, yS, yL, yS2, yL2, yF, yW, theta, arrowLen, dotR: 0.009 + 0.005 * p, dotColor: mixDot(p), left, right };
}
