// 198 박자기 — 식(three 없음). 설계표 docs/modern100-sheets/198.md
// 추 높이(0.30→0.46→0.30 삼각)가 빠르기(60→200박/분)를 정하고, 흔들이는 적분 위상의 ±24° 사인으로 똑딱인다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;        // 한 사이클(초): 추가 0.30→0.46(0~5초) → 0.46→0.30(5~10초)
export const AMP = 24;      // 흔들이 최대 각(도)
export const W_LO = 0.3;    // 추 최저 높이(칸)
export const W_HI = 0.46;   // 추 최고 높이(칸)
export const BPM_LO = 60;   // 최저 빠르기(박/분)
export const BPM_HI = 200;  // 최고 빠르기(박/분)
export const KEY_W = 36;    // 감는 키 각속도(도/초)

/** 자동 추 자리 비율 u(0~1) — 삼각(오르고 내림) */
export function uOf(t: number): number {
  const p = ((t % T) + T) % T;
  return p < 5 ? p / 5 : 2 - p / 5;
}

/** 추 높이(칸) */
export function weightY(u: number): number {
  return W_LO + (W_HI - W_LO) * u;
}

/** 빠르기(박/분) */
export function bpmOf(u: number): number {
  return BPM_LO + (BPM_HI - BPM_LO) * u;
}

/** 누적 위상(바퀴) — 빠르기의 적분(삼각 조각 닫힌식) */
export function phaseTurn(t: number): number {
  const p = ((t % T) + T) % T;
  const fLo = BPM_LO / 60;
  const dF = BPM_HI / 60 - fLo;
  if (p < 5) return fLo * p + (dF * p * p) / 10;
  const base = fLo * 5 + (dF * 25) / 10;
  return base + (2 * (BPM_HI / 60) - fLo) * (p - 5) - (dF * (p * p - 25)) / 10;
}

/** 흔들이 각(도) — 적분 위상의 사인 */
export function pendDeg(t: number): number {
  return AMP * Math.sin(phaseTurn(t) * 2 * Math.PI);
}

/** 감는 키 각(도) */
export function keyDeg(t: number): number {
  return KEY_W * t;
}

export interface Pose198 {
  u: number;
  weight: number;
  bpm: number;
  pendDeg: number;
  keyDeg: number;
}

/** 자동 시연 t초 → 자세 */
export function state198(t: number): Pose198 {
  const u = uOf(t);
  return { u, weight: weightY(u), bpm: bpmOf(u), pendDeg: pendDeg(t), keyDeg: keyDeg(t) };
}
