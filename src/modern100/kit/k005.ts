// 005 전기 주전자의 자동 꺼짐 — 시각 p 만의 닫힌 식(three 를 쓰지 않는다). 설계표 docs/modern100-sheets/005.md
export const T = 14;
export const D12 = (12 * Math.PI) / 180;
/** 접점이 떨어지는 때와 지레가 가운데를 지나는 때(설계표 검산 2, 아래 solve 로 다시 구해 맞춘다) */
export const T_CONTACT = 8.023511;
export const T_CENTER = 8.084286;
export const PIVOT = { x: 1.05, y: 1.9 } as const;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const S = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 원판의 휨 방향 s: −1 = 차가움(왼쪽으로 볼록), +1 = 뜨거움 */
export function discS(pp: number): number {
  const p = mod(pp, T);
  if (p < 8) return -1;
  if (p < 8.12) return -1 + 2 * S((p - 8) / 0.12);
  if (p < 11.8) return 1;
  if (p < 11.92) return 1 - 2 * S((p - 11.8) / 0.12);
  return -1;
}

/** 밀대 끝이 지레 아래팔을 미는 각 */
export function rodTheta(s: number): number {
  const X = 0.9913 + 0.05 * s - 1.05;
  return Math.asin(0.03 / Math.sqrt(0.32 * 0.32 + X * X)) + Math.atan2(X, 0.32);
}

/** 스위치 지레 각(반시계 +, 켜짐 −12°, 꺼짐 +12°) */
export function leverTheta(pp: number): number {
  const p = mod(pp, T);
  if (p < 0.4) return D12;
  if (p < 0.9) {
    const x = (p - 0.4) / 0.5;
    return D12 * (1 - x * x);
  }
  if (p < 1.0) {
    const y = (p - 0.9) / 0.1;
    return -D12 * (0.4 * y + 0.6 * y * y);
  }
  if (p < 8.0) return -D12;
  const th = rodTheta(discS(p));
  if (p < T_CENTER) return Math.max(-D12, th);
  if (p < T_CENTER + 0.06) {
    const u = (p - T_CENTER) / 0.06;
    return Math.max(D12 * u * u, th);
  }
  return D12;
}

/** 전류가 흐르는 동안(접점이 닿아 있는 동안) 흐른 시간 */
export const ON_START = 1.0;
export const ON_LEN = T_CONTACT - ON_START;
export const currentTau = (pp: number): number => Math.min(ON_LEN, Math.max(0, mod(pp, T) - ON_START));
export const currentOn = (pp: number): boolean => {
  const p = mod(pp, T);
  return p >= ON_START && p < T_CONTACT;
};

export function heaterH(pp: number): number {
  const p = mod(pp, T);
  if (p < 1) return 0;
  if (p < T_CONTACT) return 1 - Math.exp(-(p - 1) / 0.7);
  return Math.exp(-(p - T_CONTACT) / 0.8);
}

export const discHeat = (pp: number): number => {
  const p = mod(pp, T);
  return S((p - 6.4) / 1.6) - S((p - 9.8) / 1.9);
};

export const bubbleStrength = (pp: number): number => {
  const p = mod(pp, T);
  return S((p - 2.5) / 2.5) * (1 - S((p - 8.1) / 1.5));
};

/** 넘김 용수철 아래 끝 a, 위 끝 b */
export function springEnds(theta: number): { ax: number; ay: number; bx: number; by: number; len: number; ang: number } {
  const ax = PIVOT.x - 0.18 * Math.sin(theta);
  const ay = PIVOT.y + 0.18 * Math.cos(theta);
  const bx = 1.05;
  const by = 2.19;
  return { ax, ay, bx, by, len: Math.hypot(bx - ax, by - ay), ang: Math.atan2(by - ay, bx - ax) };
}

/** 누르는 힘 화살표가 보이는 때 */
export const pressVisible = (pp: number): boolean => {
  const p = mod(pp, T);
  return p >= 0.2 && p < 1.0;
};

/** 접점의 두 면이 닿는 점(세계) — 지레 각 θ 에서 움직이는 접점의 왼쪽 면 중심 */
export function movingFace(theta: number): { x: number; y: number } {
  const lx = -0.07;
  const ly = -0.53;
  return { x: PIVOT.x + lx * Math.cos(theta) - ly * Math.sin(theta), y: PIVOT.y + lx * Math.sin(theta) + ly * Math.cos(theta) };
}
export function fixedFace(): { x: number; y: number } {
  const t = -D12;
  const lx = -0.07;
  const ly = -0.53;
  return { x: PIVOT.x + lx * Math.cos(t) - ly * Math.sin(t), y: PIVOT.y + lx * Math.sin(t) + ly * Math.cos(t) };
}
