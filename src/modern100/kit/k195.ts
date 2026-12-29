// 195 자전거 벨 — 식(three 없음). 설계표 docs/modern100-sheets/195.md
// 누름마다 손잡이 35°, 돔이 720°/초로 돌고 놓인 뒤 감쇠 흔들림으로 추가 돔을 두드린다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;            // 한 사이클(초): 누름 1(0.5~1.5) → 울림 → 누름 2(5~6) → 울림 → 기다림
export const P1 = 0.5;          // 누름 1 시작(초)
export const P1_END = 1.5;      // 누름 1 끝(초)
export const P2 = 5;            // 누름 2 시작(초)
export const P2_END = 6;        // 누름 2 끝(초)
export const RETURN_T = 0.3;    // 손잡이 스프링 복귀(초)
export const LEVER_MAX = 35;    // 손잡이 최대 각(도)
export const DOM_SPEED = 720;   // 누름 중 돔 각속도(도/초)
export const WOB_AMP = 50;      // 놓은 뒤 흔들림 진폭(도)
export const WOB_DECAY = 3;     // 흔들림 감쇠(1/초)
export const WOB_FREQ = 20;     // 흔들림 각진동수(rad/초)
export const RING_T = 1.5;      // 놓은 뒤 울리는 중 구간(초)

/** 누름(0~1) — 시각만의 식 */
export function pressOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p >= P1 && p < P1_END) return 1;
  if (p >= P1_END && p < P1_END + RETURN_T) return 1 - (p - P1_END) / RETURN_T;
  if (p >= P2 && p < P2_END) return 1;
  if (p >= P2_END && p < P2_END + RETURN_T) return 1 - (p - P2_END) / RETURN_T;
  return 0;
}

/** 손잡이 각(도) */
export function leverDeg(p: number): number {
  return LEVER_MAX * p;
}

/** 놓은 뒤 흔들림(도) — Δ초 뒤 */
export function wobDeg(d: number): number {
  if (d <= 0) return 0;
  return WOB_AMP * Math.exp(-WOB_DECAY * d) * Math.sin(WOB_FREQ * d);
}

/** 돔 누적 각(도) — 두 번 누르면 1440° 근처 */
export function domDeg(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < P1) return 0;
  if (p < P1_END) return DOM_SPEED * (p - P1);
  if (p < P2) return DOM_SPEED + wobDeg(p - P1_END);
  if (p < P2_END) return DOM_SPEED + DOM_SPEED * (p - P2) + wobDeg(p - P1_END);
  return 2 * DOM_SPEED + wobDeg(p - P2_END);
}

/** 추 각(도, 월드) = −돔 각×0.5 */
export function bobDeg(t: number): number {
  return -0.5 * domDeg(t);
}

/** 단계 이름 */
export function phaseOf(t: number): '누르는 중' | '울리는 중' | '기다림' {
  const p = ((t % T) + T) % T;
  if (pressOf(p) > 0) return '누르는 중';
  if ((p >= P1_END && p < P1_END + RING_T) || (p >= P2_END && p < P2_END + RING_T)) return '울리는 중';
  return '기다림';
}

export interface Pose195 {
  press: number;
  leverDeg: number;
  domDeg: number;
  bobDeg: number;
  phase: '누르는 중' | '울리는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state195(t: number): Pose195 {
  const p = pressOf(t);
  return { press: p, leverDeg: leverDeg(p), domDeg: domDeg(t), bobDeg: bobDeg(t), phase: phaseOf(t) };
}
