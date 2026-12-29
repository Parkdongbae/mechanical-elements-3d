// 192 회전문 — 식(three 없음). 설계표 docs/modern100-sheets/192.md
// 날개 3(120° 간격)의 끝 반지름이 벽 안면과 같아 늘 벽에 닿는다 — 공기가 곧장 통과하지 못한다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const SPEED = 36;         // 자동 회전 각속도(도/초) — 10초에 한 바퀴
export const T = 10;             // 자동 시연 주기(초)
export const R_IN = 0.36;        // 벽 안면 반지름 = 날개 끝 반지름
export const BLADE_IN = 0.03;    // 날개 안쪽 끝(축면)

/** 누적 각(도) — 계속 한 방향으로 회전 */
export function thOf(t: number): number {
  return SPEED * t;
}

/** 조작 turn(0~100)의 회전 각속도(도/초) — 50 = 자동과 같은 36 */
export function speedOf(v: number): number {
  return (v / 50) * SPEED;
}

export interface Pose192 {
  thDeg: number;
  speed: number;
}

/** 자동 시연 t초 → 자세 */
export function state192(t: number): Pose192 {
  return { thDeg: thOf(t), speed: SPEED };
}
