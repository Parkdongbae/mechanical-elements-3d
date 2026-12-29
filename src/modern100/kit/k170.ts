// 170 연료 분사기 — 식(three 없음). 설계표 docs/modern100-sheets/170.md
// 코일 전류가 0.7을 넘으면 전자석이 바늘을 들어 올리고, 그동안 연료가 노즐로 뿜어진다.
// 전류가 끊기면 용수철이 바늘을 눌러 구멍을 막는다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;      // 자동 주기(초)
export const LIFT = 0.03; // 바늘 최대 들림(칸)
export const OPEN = 0.7;  // 바늘이 들기 시작하는 전류 문턱
export const SPRING = 0.04; // 용수철 쉼 길이(칸)

/** 코일 전류 p — c 0~0.5 켜짐(S) · 0.5~2 켠 채 · 2~2.5 꺼짐(S) · 2.5~4 쉼 */
export function cur(t: number): number {
  const c = mod(t, T);
  if (c < 0.5) return smooth(c / 0.5);
  if (c < 2) return 1;
  if (c < 2.5) return 1 - smooth((c - 2) / 0.5);
  return 0;
}
/** 바늘 들림(칸) — 전류가 OPEN 을 넘은 뒤 S 곡선 */
export const lift = (p: number): number => LIFT * smooth((clamp(p, 0, 1) - OPEN) / (1 - OPEN));
/** 용수철 길이 비율 */
export const springK = (h: number): number => Math.max(0.02, (SPRING - h) / SPRING);
/** 물방울이 나오는 동안인가 */
export const spraying = (h: number): boolean => h > 0.005;
