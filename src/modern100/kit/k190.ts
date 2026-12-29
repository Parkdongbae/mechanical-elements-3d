// 190 승강기의 두 짝 문 — 식(three 없음). 설계표 docs/modern100-sheets/190.md
// 벨트 고리의 위 줄에 왼문, 아래 줄에 오른문 — 위·아래 줄이 반대로 흘러 두 문이 동시에 반대로 열린다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const SPEED = 60;            // 열림·닫힘 구간의 풀리 각속도(도/초)
export const T = 10;                // 자동 시연 주기(초)
export const S_MAX = 0.15;          // 한 짝의 이동량(칸)
export const X0 = 0.075;            // 닫힘 상태의 문 중심 |x|

/** 풀리 각(도) — 자동 시연: 열림 0~3초 → 열림 유지 → 닫힘 5~8초 → 닫힘 유지 */
export function thOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 3) return SPEED * p;
  if (p < 5) return 180;
  if (p < 8) return 180 - SPEED * (p - 5);
  return 0;
}

export type Phase190 = '열리는 중' | '열림' | '닫히는 중' | '닫힘';

/** 문 위상 이름 */
export function phaseOf(t: number): Phase190 {
  const p = ((t % T) + T) % T;
  if (p < 3) return '열리는 중';
  if (p < 5) return '열림';
  if (p < 8) return '닫히는 중';
  return '닫힘';
}

/** 열림 정도 s(0 닫힘 ~ 1 열림) */
export function sOf(thDeg: number): number {
  return thDeg / 180;
}

/** 왼문 중심 x (s: 0 닫힘 ~ 1 열림) */
export function panelLX(s: number): number {
  return -X0 - S_MAX * s;
}

/** 오른문 중심 x */
export function panelRX(s: number): number {
  return X0 + S_MAX * s;
}

/** 조작 door(0~100)의 열림 정도 s */
export function sOfControl(v: number): number {
  return v / 100;
}

export interface Pose190 {
  thDeg: number;
  s: number;
  phase: Phase190;
  panelLX: number;
  panelRX: number;
}

/** 자동 시연 t초 → 자세 */
export function state190(t: number): Pose190 {
  const th = thOf(t);
  const s = sOf(th);
  return { thDeg: th, s, phase: phaseOf(t), panelLX: panelLX(s), panelRX: panelRX(s) };
}
