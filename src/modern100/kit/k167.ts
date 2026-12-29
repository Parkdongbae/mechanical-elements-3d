// 167 디스크 읽는 렌즈 머리 — 식(three 없음). 설계표 docs/modern100-sheets/167.md
// 모터가 돌린 리드 나사가 이동대를 옮기고, 멈춘 구간에서 렌즈가 오르내리며 초점을 맞춘다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;        // 자동 주기(초)
export const PITCH = 0.08; // 리드 나사 한 바퀴당 이동(칸)
export const X0 = -0.1;    // 이동대 쉼 자리
export const TRAVEL = 0.24;
export const FOC = 0.02;   // 초점 오르내림 진폭(칸)

/** 이동대 x — c 0~2.5 바깥으로(S) · 2.5~4 멈춤 · 4~6 안으로(S) */
export function carriageX(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return X0 + TRAVEL * smooth(c / 2.5);
  if (c < 4) return X0 + TRAVEL;
  return X0 + TRAVEL * (1 - smooth((c - 4) / 2));
}
/** 나사 회전(바퀴) — 이동 거리 / 피치 */
export const screwTurns = (x: number): number => (x - X0) / PITCH;
/** 렌즈 오르내림 — c 2.5~4 두 번 */
export function lensH(t: number): number {
  const c = mod(t, T);
  if (c < 2.5 || c >= 4) return 0;
  return FOC * Math.sin(2 * Math.PI * 2 * (c - 2.5) / 1.5);
}
