// 119 꺾여도 고르게 도는 이음(등속 이음) — 식(three 없음). 설계표 docs/modern100-sheets/119.md 「구동」.
// 좌표: 이음 중심 기준, 입력 축 = +x(출력 쪽), 꺾인 방향 = +y. 출력 축 u2 = (cosβ, sinβ, 0).
// 회전은 +x 둘레 반시계(rotation.x = θ): 로컬 각 φ 의 점(y = r cosφ, z = r sinφ)은 각 φ + θ 로 간다.

export type P3 = [number, number, number];

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
/** 한 바퀴 시간(초) */
export const T = 4;
/** 홈 중심 비킴(입력 홈은 −C, 출력 홈은 +C) */
export const C = 0.06;
/** 구슬 중심이 홈 중심에서 떨어진 거리 */
export const RHO = Math.hypot(0.3, 0.06);
export const BALL_R = 0.075;
/** 안쪽 홈 바닥 구면(중심 x = −C), 바깥 홈 바닥 구면(출력 틀 x' = +C) */
export const R_IN_GROOVE = RHO - BALL_R;
export const R_OUT_GROOVE = RHO + BALL_R;
/** 자동 꺾인 각(도), 조작 범위 */
export const BETA_AUTO = 30;
export const BETA_MAX = 40;

/** 이음 중심(세계) */
export const OC: P3 = [0.2, 1.45, 0.75];
export const OH: P3 = [0.2, 1.45, -0.75];

export const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 입력 각 θ1(rad) */
export function theta1(t: number): number {
  return (TAU * t) / T;
}

/** 유니버설 조인트 출력 각 θ2 — θ1 에 가깝게 이어 붙인다(끊김 없음) */
export function thetaU(th1: number, beta: number): number {
  let th2 = Math.atan2(Math.sin(th1), Math.cos(beta) * Math.cos(th1));
  th2 += TAU * Math.round((th1 - th2) / TAU);
  return th2;
}

/** 유니버설 조인트 빠르기 비(출력/입력) */
export function ratioU(th1: number, beta: number): number {
  const c = Math.cos(th1);
  const s = Math.sin(beta);
  return Math.cos(beta) / (1 - s * s * c * c);
}

/** 유니버설 조인트 출력이 앞선 각(rad, +는 앞섬) */
export function lagU(th1: number, beta: number): number {
  return thetaU(th1, beta) - th1;
}

/**
 * 구슬 k(0~5)의 중심(이음 중심 기준, 세계 축과 나란한 좌표) — out 에 쓴다. 돌려주는 값은 [r, s].
 * 입력 쪽 홈 중심 O1 = (−C, 0, 0)에서 거리 ρ, 입력의 φk 자오면, 반으로 나누는 면 p·(cos β/2, sin β/2, 0) = 0 위.
 */
export function ballPos(k: number, th1: number, beta: number, out: P3): [number, number] {
  const phi = th1 + (k * Math.PI) / 3;
  const q = Math.cos(phi) * Math.tan(beta / 2);
  const r = (C * q + Math.sqrt(C * C * q * q + (1 + q * q) * (RHO * RHO - C * C))) / (1 + q * q);
  const s = -r * q;
  out[0] = s;
  out[1] = r * Math.cos(phi);
  out[2] = r * Math.sin(phi);
  return [r, s];
}

/** 점 p(이음 중심 기준)에서 입력 축(x 축)까지 거리 */
export function distIn(p: P3): number {
  return Math.hypot(p[1], p[2]);
}

/** 점 p 에서 출력 축(u2)까지 거리 */
export function distOut(p: P3, beta: number): number {
  const ux = Math.cos(beta);
  const uy = Math.sin(beta);
  const a = p[0] * ux + p[1] * uy;
  return Math.sqrt(Math.max(0, p[0] * p[0] + p[1] * p[1] + p[2] * p[2] - a * a));
}

/** 출력 축 위의 발(이음 중심 기준) 길이 = p·u2 */
export function footOut(p: P3, beta: number): number {
  return p[0] * Math.cos(beta) + p[1] * Math.sin(beta);
}

// ───────────── 그래프 판(앞면 z −1.598) ─────────────
export const GX0 = -1.75;
export const GX1 = 0.85;
export const GY0 = 2.05;
export const GY1 = 3.0;
export const GR0 = 0.7;
export const GR1 = 1.35;
export const GZ = -1.598;
/** θ(rad, 0~2π) → 그래프 x */
export function graphX(th: number): number {
  return GX0 + ((GX1 - GX0) * mod(th, TAU)) / TAU;
}
/** 빠르기 비 → 그래프 y */
export function graphY(ratio: number): number {
  return GY0 + ((GY1 - GY0) * (ratio - GR0)) / (GR1 - GR0);
}

// ───────────── 등속 이음 모양(단면) ─────────────
// 각 면은 「구면(축 위 중심 c, 반지름 R)」 또는 「원통(반지름 R)」. r(x) 로 쓴다.
export interface Surf {
  kind: 's' | 'c';
  c: number;
  R: number;
}
export const sph = (c: number, R: number): Surf => ({ kind: 's', c, R });
export const cyl = (R: number): Surf => ({ kind: 'c', c: 0, R });
export function rOf(s: Surf, x: number): number {
  if (s.kind === 'c') return s.R;
  return Math.sqrt(Math.max(0, s.R * s.R - (x - s.c) * (x - s.c)));
}

/** 회전 조각(축 x): x0 ~ x1, 안쪽 면 · 바깥 면, 각 a0 ~ a1(rad, 로컬) */
export interface Piece {
  x0: number;
  x1: number;
  sIn: Surf;
  sOut: Surf;
  a0: number;
  a1: number;
}

/** 안쪽 고리(입력 틀): 몸 + 턱 6 */
export const INNER_CORE: Piece = { x0: -0.13, x1: 0.13, sIn: cyl(0.07), sOut: sph(-C, R_IN_GROOVE), a0: 0, a1: TAU };
export const innerLands = (): Piece[] =>
  [0, 1, 2, 3, 4, 5].map((k) => {
    const m = (30 + 60 * k) * DEG;
    return { x0: -0.13, x1: 0.13, sIn: sph(-C, R_IN_GROOVE), sOut: sph(0, 0.26), a0: m - 12 * DEG, a1: m + 12 * DEG };
  });

/**
 * 바깥 통(출력 틀): 홈 바닥 6(두께 .02 구면 껍질) · 턱 6 · 바닥(구멍 r .07).
 * 바닥 안쪽 면은 설계표의 x' 0.22 대신 0.26: 안쪽 고리의 가장 먼 모서리(x .13, r .2252)가 40° 에서 출력 축 방향으로 0.2402 까지 와서
 * 0.22 면 박힌다(30° 에서도 0.2214). 0.26 이면 틈 0.020.
 */
export const BOWL_X1 = 0.26;
export const BOTTOM_X1 = 0.34;
export const R_OUT_SHELL = R_OUT_GROOVE + 0.02;
export const outerGrooves = (): Piece[] =>
  [0, 1, 2, 3, 4, 5].map((k) => {
    const m = 60 * k * DEG;
    return { x0: -0.2, x1: BOWL_X1, sIn: sph(C, R_OUT_GROOVE), sOut: sph(C, R_OUT_SHELL), a0: m - 18 * DEG, a1: m + 18 * DEG };
  });
export const outerLands = (): Piece[] =>
  [0, 1, 2, 3, 4, 5].map((k) => {
    const m = (30 + 60 * k) * DEG;
    return { x0: -0.12, x1: BOWL_X1, sIn: sph(0, 0.34), sOut: sph(C, R_OUT_GROOVE), a0: m - 12 * DEG, a1: m + 12 * DEG };
  });
export const OUTER_BOTTOM: Piece = { x0: BOWL_X1, x1: BOTTOM_X1, sIn: cyl(0.07), sOut: cyl(0.46), a0: 0, a1: TAU };
/** 0단계 겉껍질(홈 바닥 껍질 바깥 ~ r .46) */
export const OUTER_SHELL: Piece = { x0: -0.2, x1: BOWL_X1, sIn: sph(C, R_OUT_SHELL), sOut: cyl(0.46), a0: 0, a1: TAU };

/** 구슬 새장(새장 틀, 축 xc): 가장자리 고리 둘 · 창 사이 막대 6 */
export const cagePieces = (): Piece[] => {
  const out: Piece[] = [
    { x0: -0.115, x1: -0.078, sIn: sph(0, 0.275), sOut: sph(0, 0.325), a0: 0, a1: TAU },
    { x0: 0.078, x1: 0.115, sIn: sph(0, 0.275), sOut: sph(0, 0.325), a0: 0, a1: TAU }
  ];
  for (let k = 0; k < 6; k++) {
    const m = (30 + 60 * k) * DEG;
    out.push({ x0: -0.078, x1: 0.078, sIn: sph(0, 0.275), sOut: sph(0, 0.325), a0: m - 11 * DEG, a1: m + 11 * DEG });
  }
  return out;
};

/**
 * 앞쪽 절반을 잘라 낸 각 범위: 틀(돌지 않는 쪽) 기준으로 sin ≤ 0(뒤쪽, z ≤ 0)만 남긴다.
 * 조각의 각 [a0 + θ, a1 + θ](폭 < π 또는 2π)를 [π, 2π] 와 겹친 범위를 돌려준다. 없으면 null.
 * 온 둘레(2π) 조각은 [π, 2π] 그대로. 돌려주는 값: [처음 각, 끝 각, 처음 쪽이 잘린 면인가, 끝 쪽이 잘린 면인가]
 */
export function clipBack(a0: number, a1: number, th: number): [number, number, boolean, boolean] | null {
  if (a1 - a0 >= TAU - 1e-9) return [Math.PI, TAU, true, true];
  // a0 + th 를 [0, 2π) 로
  const b0 = mod(a0 + th, TAU);
  const b1 = b0 + (a1 - a0);
  // [π, 2π] 와 [3π, 4π] 두 창과 겹침(폭 < π 라 하나만 겹친다)
  for (const [w0, w1] of [[Math.PI, TAU], [3 * Math.PI, 4 * Math.PI]] as const) {
    const lo = Math.max(b0, w0);
    const hi = Math.min(b1, w1);
    if (hi > lo + 1e-6) return [lo, hi, lo > b0 + 1e-9, hi < b1 - 1e-9];
  }
  return null;
}
