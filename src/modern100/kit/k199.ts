// 199 무게 쌓기 운동 기구 — 식(three 없음). 설계표 docs/modern100-sheets/199.md
// 손잡이를 당기면(s) 위 추판 3장이 0.12칸 올라가고 줄은 도르래 근처 점을 지난다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;          // 한 사이클(초): 당김 0.5~2.5 → 유지 2.5~4 → 놓음 4~5.5 → 기다림
export const LIFT = 0.12;     // 위 추판 들어올림(칸) = 손잡이 내려감
export const HANDLE_Y = 0.4;  // 손잡이 제자리 높이(칸)
export const CAP_Y = 0.468;   // 줄 시작(추 뚜껑 위, 제자리)
export const ROPE_TOP = { x: 0.22, y: 0.793 };   // 위 도르래 꼭대기 근처
export const ROPE_MID = { x: -0.113, y: 0.653 }; // 앞 도르래 근처

/** 당김 깊이 s(0~1) — 당기는 중 매끈보간, 유지 1, 놓는 중 감소 */
export function sOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 0.5 || p >= 5.5) return 0;
  if (p < 2.5) return smooth((p - 0.5) / 2);
  if (p < 4) return 1;
  if (p < 5.5) return 1 - smooth((p - 4) / 1.5);
  return 0;
}

function smooth(s: number): number {
  return s * s * (3 - 2 * s);
}

/** 위 추판 들어올림(칸) */
export function liftOf(s: number): number {
  return LIFT * s;
}

/** 손잡이 y(칸) */
export function handleY(s: number): number {
  return HANDLE_Y - LIFT * s;
}

/** 줄 시작(추 뚜껑 위, 칸) */
export function capY(s: number): number {
  return CAP_Y + LIFT * s;
}

/** 단계 이름 */
export function phaseOf(t: number): '당기는 중' | '유지' | '놓는 중' | '기다림' {
  const p = ((t % T) + T) % T;
  if (p >= 0.5 && p < 2.5) return '당기는 중';
  if (p >= 2.5 && p < 4) return '유지';
  if (p >= 4 && p < 5.5) return '놓는 중';
  return '기다림';
}

export interface Pose199 {
  s: number;
  lift: number;
  handle: number;
  cap: number;
  phase: '당기는 중' | '유지' | '놓는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state199(t: number): Pose199 {
  const s = sOf(t);
  return { s, lift: liftOf(s), handle: handleY(s), cap: capY(s), phase: phaseOf(t) };
}
