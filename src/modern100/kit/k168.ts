// 168 스캐너의 읽는 막대 — 식(three 없음). 설계표 docs/modern100-sheets/168.md
// 모터가 돌린 도르래·벨트가 읽는 막대를 끌고, 막대가 지나간 만큼 그림 띠가 자란다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;       // 자동 주기(초)
export const XA = -0.3;   // 막대 왼쪽 끝 자리(그림 띠도 여기서부터)
export const TRAVEL = 0.6;
export const R = 0.04;    // 도르래 반지름

/** 막대 x — c 0~1.6 오른쪽으로(S) · 1.6~2 쉼 · 2~3.6 왼쪽으로(S) · 3.6~4 쉼 */
export function barX(t: number): number {
  const c = mod(t, T);
  if (c < 1.6) return XA + TRAVEL * smooth(c / 1.6);
  if (c < 2) return XA + TRAVEL;
  return XA + TRAVEL * (1 - smooth((c - 2) / 1.6));
}
/** 도르래 회전(라디안) — 이동 거리 / 반지름. 앞에서 볼 때 시계 방향(rotation.z 음수) */
export const pulleyAngle = (x: number): number => (x - XA) / R;
/** 그림 띠 폭(자동) — 읽는 동안에만 자라고 쉼·돌아옴·쉼에는 0.6 그대로(그림은 지워지지 않음) */
export function stripAuto(c: number): number {
  return c < 1.6 ? Math.max(0.001, TRAVEL * smooth(c / 1.6)) : TRAVEL;
}
/** 그림 띠 폭(조작) — 막대가 간 만큼 */
export const stripManual = (barV: number): number => Math.max(0.001, TRAVEL * (barV / 100));
/** 벨트 점 흐름 매개(0~1 한 바퀴) */
export const beltS = (x: number): number => (x - XA) / 0.8;
