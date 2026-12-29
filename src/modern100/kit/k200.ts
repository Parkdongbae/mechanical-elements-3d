// 200 깜짝 상자 — 식(three 없음). 설계표 docs/modern100-sheets/200.md
// 손잡이 720° 감기(0.5~4.5초) → 걸쇠 50°(4.5~4.7) → 뚜껑 80°(4.5~5.0) → 인형 0.28칸 쏴아(4.8~5.3, 과장 튐 포함) → 8.8~9.5초 들어감.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;        // 한 사이클(초): 감기 0.5~4.5 → 튀어나옴 4.5~5.3 → 나와 있음 5.3~8.8 → 들어가는 중 8.8~9.5 → 기다림
export const CRANK_MAX = 720; // 감은 각(도)
export const LATCH_DEG = 50;  // 걸쇠 열림 각(도)
export const LID_DEG = 80;    // 뚜껑 열림 각(도)
export const POP = 0.28;      // 인형 뜸 높이(칸)
export const FIG_BASE = 0.3;  // 인형 바닥(칸)

/** 감은 각(도) — 0.5~4.5초 매끈보간 */
export function crankDeg(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 0.5) return 0;
  if (p < 4.5) return CRANK_MAX * smooth((p - 0.5) / 4);
  return CRANK_MAX;
}

/** 걸쇠 각(도) — 4.5~4.7 열림, 9.0~9.2 닫힘 */
export function latchDeg(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 4.5 || p >= 9.2) return 0;
  if (p < 4.7) return -LATCH_DEG * smooth((p - 4.5) / 0.2);
  if (p < 9) return -LATCH_DEG;
  return -LATCH_DEG * (1 - smooth((p - 9) / 0.2));
}

/** 뚜껑 각(도) — 4.5~5.0 열림, 8.8~9.5 닫힘 */
export function lidDeg(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 4.5 || p >= 9.5) return 0;
  if (p < 5) return -LID_DEG * smooth((p - 4.5) / 0.5);
  if (p < 8.8) return -LID_DEG;
  return -LID_DEG * (1 - smooth((p - 8.8) / 0.7));
}

/** 인형 뜸(칸) — 4.8초 통과 이동(과장 튐), 8.8~9.5 감소 */
export function popY(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 4.8 || p >= 9.5) return 0;
  if (p < 8.8) {
    const d = p - 4.8;
    return POP * (1 - Math.exp(-5 * d) * Math.cos(10 * d));
  }
  return POP * (1 - smooth((p - 8.8) / 0.7));
}

/** 단계 이름 */
export function phaseOf(t: number): '감기는 중' | '튀어나옴' | '나와 있음' | '들어가는 중' | '기다림' {
  const p = ((t % T) + T) % T;
  if (p >= 0.5 && p < 4.5) return '감기는 중';
  if (p >= 4.5 && p < 5.3) return '튀어나옴';
  if (p >= 5.3 && p < 8.8) return '나와 있음';
  if (p >= 8.8 && p < 9.5) return '들어가는 중';
  return '기다림';
}

function smooth(s: number): number {
  return s * s * (3 - 2 * s);
}

export interface Pose200 {
  crankDeg: number;
  latchDeg: number;
  lidDeg: number;
  pop: number;
  phase: '감기는 중' | '튀어나옴' | '나와 있음' | '들어가는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state200(t: number): Pose200 {
  return { crankDeg: crankDeg(t), latchDeg: latchDeg(t), lidDeg: lidDeg(t), pop: popY(t), phase: phaseOf(t) };
}
