// 111 돌려 올리는 딱풀 — 시각만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/111.md.
// 밑동·나사 rotation.y = −2π·n, 받침·풀 position.y = 0.80 + 0.20·n. 오른나사(피치 0.20).

export const T = 12;
export const PITCH = 0.2;
export const LIFT0 = 0.8;
export const LIFT_STEP = 0.2;
export const TAU = Math.PI * 2;

export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** S(x) = x²(3−2x), 0~1 로 자름 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** S 의 미분(0~1 에서 6u(1−u)) */
const dS = (x: number): number => {
  const u = clamp01(x);
  return 6 * u * (1 - u);
};

/** 자동 바퀴 수 n(t): 0 → 5 → 0 (1~5초 오름, 7~11초 내림) */
export function nOf(t: number): number {
  const c = mod(t, T);
  return 5 * (S((c - 1) / 4) - S((c - 7) / 4));
}

/** 자동 n 의 시간미분(바퀴/초). 최대 1.875 */
export function dnOf(t: number): number {
  const c = mod(t, T);
  return 1.25 * (dS((c - 1) / 4) - dS((c - 7) / 4));
}
