// 173 자동차 경적 — 식(three 없음). 설계표 docs/modern100-sheets/173.md
// 스위치를 켜면 코일의 전자석이 진동판을 끌어당기고, 화면에서는 떨림을 느리게 크게 본다.
// 소리는 내지 않는다(받는 소리는 파란 막으로 표시).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 3;        // 소리 크기의 주기(초)
export const PULL = 0.028; // 진동판 이동(칸)
export const JITTER = 0.005; // 떨림 진폭(칸)
export const FREQ = 24;    // 떨림 빠르기(회/초) — 실물보다 훨씬 느린 모형 값

/** 소리 크기 e — c 0~0.3 켜짐(S) · 0.3~2.1 큰 소리 · 2.1~2.4 작아짐(S) · 2.4~3 쉼 */
export function env(t: number): number {
  const c = mod(t, T);
  if (c < 0.3) return smooth(c / 0.3);
  if (c < 2.1) return 1;
  if (c < 2.4) return 1 - smooth((c - 2.1) / 0.3);
  return 0;
}
/** 진동판 x — 당깨 0.028·e + 떨림 ±0.005·e */
export const vibX = (e: number, t: number): number =>
  PULL * clamp(e, 0, 1) + JITTER * clamp(e, 0, 1) * Math.sin(2 * Math.PI * FREQ * t);
/** 전류 점·스파크 표시 문턱(전류는 접점이 닫힌 동안만 — 화면에서는 깜빡임으로) */
export const signalOn = (e: number): boolean => e > 0.05;
