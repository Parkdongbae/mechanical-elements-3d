// 193 땅 흔들림을 끊는 받침 — 식(three 없음). 설계표 docs/modern100-sheets/193.md
// 땅이 ±0.1 흔들리면 적층 고무 받침이 휘고, 건물은 1/4만 흔들린다(감쇠 75%).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 2.5;            // 진동 주기(초)
export const A_STD = 0.1;        // 표준 진폭(칸, quake 50 기준)
export const CUT = 0.25;         // 건물 전달 비율(1/4 — 감쇠 75%)
export const LAYERS = 8;         // 적층 장수(고무 4 + 철판 4)
export const LAYER_H = 0.035;    // 장 두께
export const LAYER_W_R = 0.3;    // 고무 장 폭
export const LAYER_W_S = 0.32;   // 철판 장 폭
export const STACK_Y = 0.3;      // 적층 아래 장 y(땅판 윗면)

/** 진폭 A(칸) — quake 50이 표준 ±0.1 */
export function ampOf(quake: number): number {
  return A_STD * (quake / 50);
}

/** 땅판의 x (t초) */
export function groundX(t: number, amp: number): number {
  return amp * Math.sin((2 * Math.PI * t) / T);
}

/** 건물의 x — 땅의 1/4 */
export function buildX(t: number, amp: number): number {
  return groundX(t, amp) * CUT;
}

/** 적층 층 i의 x (i 0 = 아래 장, LAYERS−1 = 위 장) — 아래(땅)↔위(건물) 보간 */
export function layerX(i: number, t: number, amp: number): number {
  const g = groundX(t, amp);
  return g + (buildX(t, amp) - g) * (i / (LAYERS - 1));
}

export interface Pose193 {
  ground: number;
  build: number;
  amp: number;
}

/** 자동 시연 t초 → 자세 (amp: 진폭) */
export function state193(t: number, amp: number): Pose193 {
  return { ground: groundX(t, amp), build: buildX(t, amp), amp };
}
