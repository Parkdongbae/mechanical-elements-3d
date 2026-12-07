// 108 돌리는 깡통 따개 — 시각만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/108.md.
// 자동: c = t mod 16. 쥐기 sq → 위 몸통 각 β, 돌림 손잡이 θk(6바퀴), 깡통 Φ = θk/6, 칼 바퀴 굴림 7Φ.
export const T = 16;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
/** 쥐지 않았을 때(sq = 0) 위 몸통이 경첩 둘레로 벌어진 각 */
export const BETA0 = 18.21 * DEG;
/** 손잡이 6바퀴에 깡통 1바퀴(톱니 바퀴 끝 반지름 0.1725 : 테 접점 반지름 1.035 = 1/6) */
export const RATIO = 6;
/** 칼 바퀴 굴림: 자르는 반지름 0.91 ÷ 칼 바퀴 반지름 0.13 */
export const ROLL = 7;
/** 칼 바퀴가 뚜껑 아랫면(1.43)을 지나는 쥐기 값 */
export const PIERCE_SQ = 0.7046;
/** 칼 바퀴가 뚜껑에 닿는 쥐기 값(알림 글에만 쓴다) */
export const TOUCH_SQ = 0.6;
/** 뚫린 자리 옆 틈(라디안) */
export const GAP = 0.03;
/** 자를 자리 고리의 칸 수와 한 칸의 각 */
export const SEGS = 360;
export const DPSI = TAU / SEGS;

export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(x) = x²(3−2x), 0~1 로 자름 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** P(x) = x − sin(2πx)/(2π), 0~1 로 자름(시작과 끝의 빠르기 0) */
export const P = (x: number): number => {
  const u = clamp01(x);
  return u - Math.sin(TAU * u) / TAU;
};

/** 쥔 정도(0 벌림 ~ 1 쥠) */
export function sqOf(c: number): number {
  return S((c - 0.6) / 0.8) - S((c - 14.0) / 0.6);
}
/** 위 몸통의 경첩 각 */
export const betaOf = (sq: number): number => BETA0 * (1 - sq);
/** 돌림 손잡이 각(c 1.6~13.6 에 6바퀴) */
export const thetaOf = (c: number): number => 12 * Math.PI * P((c - 1.6) / 12);
export const isPierced = (sq: number): boolean => sq >= PIERCE_SQ;

/** 한 시점의 모습(자동·조작 모두 이것으로 그린다) */
export interface Pose {
  sq: number;
  beta: number;
  /** 돌림 손잡이 각(라디안) */
  theta: number;
  /** 깡통 각 Φ(라디안) */
  phi: number;
  /** 지금까지 잘린 범위의 끝 각(0 ~ 2π). 잘린 범위는 [0, cutMax] */
  cutMax: number;
  pierced: boolean;
  /** 칼 바퀴가 뚜껑을 한 번이라도 뚫었나 */
  punched: boolean;
  /** 안쪽 뚜껑이 가라앉은 정도(0~1, 실제 0.025 만큼) */
  sink: number;
  /** 뚜껑·자른 자리의 투명도 곱(새 뚜껑으로 바뀔 때 1→0→1) */
  alpha: number;
  /** 손잡이를 돌리는 중인가 */
  turning: boolean;
}

/** 자동: 시각 t 만의 식 */
export function autoAt(t: number): Pose {
  const c = mod(t, T);
  const sq = sqOf(c);
  const theta = thetaOf(c);
  const u = clamp01((c - 14.8) / 0.8);
  const fresh = u >= 0.5; // c ≥ 15.2: 새 뚜껑
  const pierced = isPierced(sq);
  const punched = !fresh && (c >= 7 ? true : pierced);
  const phi = fresh ? 0 : theta / RATIO;
  return {
    sq,
    beta: betaOf(sq),
    theta,
    phi,
    cutMax: punched ? phi : 0,
    pierced,
    punched,
    sink: fresh ? 0 : S((c - 13.6) / 0.4),
    alpha: Math.abs(1 - 2 * u),
    turning: c >= 1.7 && c <= 13.5
  };
}

/** 각의 차를 (−π, π] 로 */
export const wrapPi = (a: number): number => a - TAU * Math.round(a / TAU);

/**
 * 「자동으로 보기」로 돌아갈 때 지금 조작 상태와 가장 비슷한 자동 시각 c(0~16).
 * 뚫지 않았으면 처음(c 0), 다 잘랐으면 가라앉은 뒤(쥠 c 14.0 / 놓음 c 14.6), 그 밖에는 깡통 각 Φ 가 같은 c(1.6~13.6).
 */
export function autoTimeFor(punched: boolean, pierced: boolean, phi: number, cutMax: number): number {
  if (!punched) return 0;
  if (cutMax >= TAU - 1e-6 && phi >= TAU - 1e-6) return pierced ? 14.0 : 14.6;
  // P(x) = Φ/2π 를 이분법으로 푼다(P 는 0~1 에서 늘기만 한다)
  const target = clamp01(phi / TAU);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (P(mid) < target) lo = mid;
    else hi = mid;
  }
  return 1.6 + 12 * ((lo + hi) / 2);
}

/** 자를 자리 고리(칸 s0 ~ s1 미만)를 그릴 범위. 뚫지 않았으면 전부 */
export function kerfRange(punched: boolean, cutMax: number): [number, number] {
  if (!punched) return [0, SEGS];
  const s0 = Math.ceil((cutMax + GAP) / DPSI - 1e-9);
  const s1 = Math.floor((TAU - GAP) / DPSI + 1e-9);
  return [s0, Math.max(s0, s1)];
}

/** 잘린 자리 띠(ψ = −GAP 에서 시작하는 칸)를 그릴 칸 수 */
export const CUT_SEGS = SEGS + 2;
export function cutEdgeCount(punched: boolean, cutMax: number): number {
  if (!punched) return 0;
  return Math.min(CUT_SEGS, Math.ceil((cutMax + GAP) / DPSI - 1e-9));
}
