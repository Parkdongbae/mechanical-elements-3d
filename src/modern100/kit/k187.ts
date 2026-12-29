// 187 레미콘 차의 도는 통 — 식(three 없음). 설계표 docs/modern100-sheets/187.md
// 통이 섞기 방향으로 돌면 재료가 뒤섞이고, 내보내기 방향으로 돌면 나선이 밀어 내보낸다.
// 통 축은 12° 기울어져 있고(오른쪽 = 배출구, 낮은 쪽), 재료는 통 안 낮은 면에 고정된다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;             // 자동 시연 주기(초)
export const AXIS_START: [number, number] = [-0.15, 0.62]; // 통 축 높은 쪽 끝
export const AXIS_ANG = -12;     // 축 기움(도) — 오른쪽이 낮다
export const AXIS_LEN = 0.5;     // 통 길이
export const R_OUT = 0.15;       // 통 바깥 반지름
export const SPEED_MIX = 60;     // 섞기 회전 속도(도/초)
export const SPEED_OUT = 90;     // 내보내기 회전 속도(도/초)

/** 축 위의 점(s 0~1, 0 = 높은 쪽) */
export function axisPoint(s: number): [number, number] {
  const a = AXIS_ANG * (Math.PI / 180);
  return [AXIS_START[0] + AXIS_LEN * Math.cos(a) * s, AXIS_START[1] + AXIS_LEN * Math.sin(a) * s];
}

/** 누적 회전 각(도) — 자동 시연: 섞기 5초(+60°/s) → 내보내기 5초(−90°/s) */
export function drumAngle(t: number): number {
  const ph = t % T;
  return ph <= 5 ? SPEED_MIX * ph : SPEED_MIX * 5 - SPEED_OUT * (ph - 5);
}

/** 조작 dir(−100 내보내기 ~ +100 섞기)의 회전 속도(도/초) */
export function speedOf(dir: number): number {
  return (dir / 100) * 90;
}

export interface Pose187 {
  angDeg: number;          // 누적 회전 각(도) — 통 두레에 그대로
  axisX: number;           // 통 축 높은 쪽 끝 x
  axisY: number;           // 통 축 높은 쪽 끝 y
  tiltDeg: number;         // 통 축 기움(도, 음수 — 오른쪽 낮음)
  mixing: boolean;         // 섞기 중인지(방향 화살표 표시용)
}

/** 자동 시연 t초 → 자세 */
export function state187(t: number): Pose187 {
  const ph = t % T;
  return { angDeg: drumAngle(ph), axisX: AXIS_START[0], axisY: AXIS_START[1], tiltDeg: AXIS_ANG, mixing: ph <= 5 };
}
