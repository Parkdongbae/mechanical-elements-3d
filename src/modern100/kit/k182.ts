// 182 부풀면 당기는 공기 근육 — 식(three 없음). 설계표 docs/modern100-sheets/182.md
// 그물 관(공기 근육)에 공기를 넣으면 굵어지며(r 증가) 짧아지고(L 감소) 무게추를 당긴다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 8;          // 자동 주기(초)
export const L_REST = 0.38;  // 근육 쉼 길이
export const L_MIN = 0.28;   // 근육 가득 찬 길이
export const R_REST = 0.035; // 근육 쉼 반지름
export const R_MAX = 0.055;  // 근육 가득 찬 반지름
export const X_FIX = -0.28;  // 근육 왼쪽 끝(받침대 오른면) — 고정
export const W_REST = 0.20;  // 무게추 쉼 x
export const PULL = 0.10;    // 무게추 이동 = 수축분

/** 진행 변수 u(0~1) — 시간 또는 조작 */
export function uOf(t: number): number {
  return (1 - Math.cos((2 * Math.PI * mod(t, T)) / T)) / 2;
}

export interface Pose182 {
  u: number;
  L: number;  // 근육 길이
  r: number;  // 근육 반지름
  endX: number; // 근육 오른쪽 끝
  weightX: number; // 무게추 x
}

/** 공기 양 u → 자세 */
export function state182(u: number): Pose182 {
  const L = L_REST - (L_REST - L_MIN) * u;
  const r = R_REST + (R_MAX - R_REST) * u;
  return { u, L, r, endX: X_FIX + L, weightX: W_REST - PULL * u };
}

/** 공기 화살표 x — 호스 입구(−0.45)에서 근육 왼쪽 면(−0.28) 앞 0.002까지 흐른다, k는 두 번째 화살표 */
export function airArrowX(t: number, k: number): number {
  const f = mod(t * 1.25 + k * 0.5, 1);
  return -0.438 + 0.1175 * f;
}
