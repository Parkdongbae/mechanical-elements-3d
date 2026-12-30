// 183 관절 각도 읽는 구멍 원판 — 식(three 없음). 설계표 docs/modern100-sheets/183.md
// 관절 축에 붙은 원판(구멍 24개, 간격 15°)이 팔과 함께 돈다. 빛 두 곳 A·B 는 구멍 간격의 1/4(반 구멍 = 3.75°)만큼 어긋나 있어
// 켜지고 꺼지는 때를 모두 세면 3.75° 한 칸씩 읽고, 어느 쪽이 먼저 켜지는지로 방향을 안다(증분형 인코더의 2상 신호).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 14; // 자동 주기(초)
export const TH_MAX = 45; // 관절 왕복 각(도)
export const SLOTS = 24;
export const PITCH = 360 / SLOTS; // 15°
export const HALF_SLOT = PITCH / 4; // 구멍 반 폭(도) — 구멍 폭 = 간격의 절반
export const STEP = PITCH / 4; // 한 칸(도) = 3.75°
/** 빛 A·B 자리(도, x = cos·r, z = −sin·r). 16.875° 더한 까닭: 팔이 0°일 때 A만 켜져 경계에 걸리지 않게 */
export const ALPHA_A = 196.875;
export const ALPHA_B = ALPHA_A + 2 * PITCH + STEP; // 230.625 — 구멍 두 개 건너, A보다 간격의 1/4 늦게 켬

/** 부드러운 0→1 (앞뒤 속도 0) */
export const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** 자동 움직임: 쉼 → 반시계로 +45° → 쉼 → 시계로 −45° → 쉼 → 0° 로 → 쉼 */
export function thetaAuto(t: number): number {
  const s = mod(t, T);
  if (s < 1) return 0;
  if (s < 4) return TH_MAX * smooth((s - 1) / 3);
  if (s < 5.5) return TH_MAX;
  if (s < 10) return TH_MAX * (1 - 2 * smooth((s - 5.5) / 4.5));
  if (s < 11) return -TH_MAX;
  if (s < 13.5) return -TH_MAX * (1 - smooth((s - 11) / 2.5));
  return 0;
}

/** 빛이 구멍을 지나 센서에 닿는가: 빛 자리와 가장 가까운 구멍 가운데의 각 거리 < 구멍 반 폭 */
export function lit(alpha: number, theta: number): boolean {
  const d = mod(alpha - theta + PITCH / 2, PITCH) - PITCH / 2;
  return Math.abs(d) < HALF_SLOT;
}

/** 0° 에서 센 칸 수(+ 반시계, − 시계). 칸 경계 = 빛 A 나 B 가 켜지고 꺼지는 때 */
export function countOf(theta: number): number {
  return Math.floor((theta + STEP / 2) / STEP);
}

export interface Pose183 {
  th: number;
  onA: boolean;
  onB: boolean;
  count: number;
  dir: string;
}

/** rate: 각이 바뀌는 빠르기(도/초, + 반시계) */
export function state183(th: number, rate: number): Pose183 {
  return {
    th,
    onA: lit(ALPHA_A, th),
    onB: lit(ALPHA_B, th),
    count: countOf(th),
    dir: Math.abs(rate) < 0.5 ? '멈춤' : rate > 0 ? '반시계' : '시계',
  };
}
