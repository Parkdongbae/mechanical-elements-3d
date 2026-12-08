// 141 주차장 차단기 — 식(three 없음). 설계표 docs/modern100-sheets/141.md
// 좌표: 평면 x(오른쪽)·y(위), z 는 앞뒤(앞 +z). 각은 +x 에서 +y 쪽으로 잰다.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 12;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 주축 */
export const Q: V2 = [-1.35, 1.05];
/** 주축 레버 길이 L, 크랭크 반지름 R(= L/√2), 연결 막대 길이 CL */
export const L = 0.3;
export const R = L / Math.SQRT2;
export const CL = 0.5;
/** 감속기 출력축 */
export const O: V2 = [Q[0] + R, 0.55];
/** 균형 용수철 기둥 */
export const SG: V2 = [-1.35, 0.35];
/** 용수철 팔 길이(장대 반대쪽) */
export const ARM = 0.22;
/** 장대 무게중심(주축에서 장대를 따라) */
export const COG = 1.0;
/** θ = 0 일 때 용수철 길이(= θ 0 에서 |As − Sg|) */
export const SPRING_MAX = Math.hypot(ARM, Q[1] - SG[1]);

/** 부드러운 오르내림 S(u) = u²(3 − 2u) (0~1 로 자름) */
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 올림 정도 p(0 내림 ~ 1 올림). T = 12 초 */
export function pAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return 0;
  if (c < 4.5) return smooth((c - 1.5) / 3);
  if (c < 7.5) return 1;
  if (c < 10.5) return 1 - smooth((c - 7.5) / 3);
  return 0;
}

/** 지금 크랭크가 움직이는 쪽: +1 올림 · −1 내림 · 0 기다림 */
export function moveAt(t: number): number {
  const c = mod(t, T);
  if (c >= 1.5 && c < 4.5) return 1;
  if (c >= 7.5 && c < 10.5) return -1;
  return 0;
}

/** 크랭크 각 α(라디안): −90° − 180°·p */
export const alphaOf = (p: number): number => (-90 - 180 * p) * DEG;

/** 크랭크 핀 A */
export function pinA(p: number): V2 {
  const a = alphaOf(p);
  return [O[0] + R * Math.cos(a), O[1] + R * Math.sin(a)];
}

/** 주축 레버 핀 B: Q 중심 반지름 L 원과 A 중심 반지름 CL 원의 교점 가운데 x 가 큰 쪽 */
export function pinB(A: V2): V2 {
  const dx = A[0] - Q[0];
  const dy = A[1] - Q[1];
  const d = Math.hypot(dx, dy);
  const a = (L * L - CL * CL + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L * L - a * a));
  const px = Q[0] + (a * dx) / d;
  const py = Q[1] + (a * dy) / d;
  const b1: V2 = [px + (h * -dy) / d, py + (h * dx) / d];
  const b2: V2 = [px - (h * -dy) / d, py - (h * dx) / d];
  return b1[0] >= b2[0] ? b1 : b2;
}

/** 장대 각 θ(라디안): 레버 각 β + 45° (0 = 수평, 90° = 수직) */
export function thetaOf(B: V2): number {
  return Math.atan2(B[1] - Q[1], B[0] - Q[0]) + Math.PI / 4;
}

/** 용수철 팔 끝 As(장대 반대쪽) */
export function armEnd(theta: number): V2 {
  return [Q[0] - ARM * Math.cos(theta), Q[1] - ARM * Math.sin(theta)];
}

export interface Pose {
  p: number;
  alpha: number;
  A: V2;
  B: V2;
  theta: number;
  As: V2;
  springLen: number;
  /** 용수철 축 방향(Sg → As) 각 */
  springAng: number;
}

/** 올림 정도 p 에서의 모든 자세 */
export function poseOf(p: number): Pose {
  const A = pinA(p);
  const B = pinB(A);
  const theta = thetaOf(B);
  const As = armEnd(theta);
  return {
    p,
    alpha: alphaOf(p),
    A,
    B,
    theta,
    As,
    springLen: Math.hypot(As[0] - SG[0], As[1] - SG[1]),
    springAng: Math.atan2(As[1] - SG[1], As[0] - SG[0])
  };
}

export const poseAt = (t: number): Pose => poseOf(pAt(t));
