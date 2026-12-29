// 179 배의 흔들림 줄이는 지느러미 — 식(three 없음). 설계표 docs/modern100-sheets/179.md
// 파도에 선체가 기울면 지느러미가 반대 각으로 열리고, 그 물 힘이 기울기를 바로잡는다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;          // 자동 주기(초)
export const ROLL_MAX = 8;   // 파도 진폭(기본, 도)
export const FIN_RATIO = 2.5; // 지느러미 각 = 선체 기울기 × 2.5 (반대 부호)
export const FIN_MAX = 20;   // 지느러미 각 제한(도)

/** 선체 기울기(도) — 파도 sin 왕복(항상 움직임) */
export function rollOf(t: number, ampDeg: number): number {
  return ampDeg * Math.sin((2 * Math.PI * mod(t, T)) / T);
}
/** 지느러미 각(도) — 기울기와 반대 부호 2.5배, ±20° 제한 */
export function finOf(rollDeg: number): number {
  return clamp(-rollDeg * FIN_RATIO, -FIN_MAX, FIN_MAX);
}
/** 자동 주기 상태 */
export function state179(t: number, ampDeg: number): { roll: number; fin: number } {
  const roll = rollOf(t, ampDeg);
  return { roll, fin: finOf(roll) };
}
