// 191 감아 올리는 가게 문 — 식(three 없음). 설계표 docs/modern100-sheets/191.md
// 통 속 용수철이 문 무게를 덜어, 살 여덟으로 된 문이 통에 감겨 올라간다(살은 자리에서 숨김).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const SPEED = 504;           // 열림 구간의 통 각속도(도/초) — 문 높이 0.44칸을 감는 각
export const T = 10;                // 자동 시연 주기(초)
export const OPEN_H = 0.44;         // 문 전체 높이(이동량)
export const SLAT_N = 8;            // 살 개수
export const SLAT_TOP = 0.6525;     // 맨 위 살 자리 y
export const SLAT_PITCH = 0.055;    // 살 간격
export const SILL = 0.24;           // 문 sill(바닥 윗면)
export const SLAT_STOP = 0.72;      // 살이 상인방 안(0.68~0.76)에서 멈추는 y
export const SLAT_HIDE_Y = 0.7;     // 살이 이 y에 도달하면 상인방에 가려진 것으로 간주

/** 풀리 각(도) — 자동 시연: 열림 0~3초 → 열림 유지 → 닫힘 5~8초 → 닫힘 유지 */
export function thOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 3) return (p / 3) * SPEED;
  if (p < 5) return SPEED;
  if (p < 8) return SPEED - ((p - 5) / 3) * SPEED;
  return 0;
}

export type Phase191 = '열리는 중' | '열림' | '닫히는 중' | '닫힘';

/** 문 위상 이름 */
export function phaseOf(t: number): Phase191 {
  const p = ((t % T) + T) % T;
  if (p < 3) return '열리는 중';
  if (p < 5) return '열림';
  if (p < 8) return '닫히는 중';
  return '닫힘';
}

/** 열림 정도 s(0 닫힘 ~ 1 열림) */
export function sOf(thDeg: number): number {
  return thDeg / SPEED;
}

/** 문 아래 끝의 y */
export function bottomY(s: number): number {
  return SILL + OPEN_H * s;
}

/** 살 i의 자리 y (i 0 = 맨 위) — s만큼 함께 위로 이동, 상인방 안(0.72)에서 멈춤 */
export function slatY(i: number, s: number): number {
  return SLAT_TOP - SLAT_PITCH * i + Math.min(OPEN_H * s, SLAT_STOP - (SLAT_TOP - SLAT_PITCH * i));
}

/** 살 i가 상인방에 가려졌는지(멈춤 y ≥ 0.7) */
export function slatHidden(i: number, s: number): boolean {
  return slatY(i, s) >= SLAT_HIDE_Y;
}

/** 조작 lift(0~100)의 열림 정도 s */
export function sOfControl(v: number): number {
  return v / 100;
}

export interface Pose191 {
  thDeg: number;
  s: number;
  phase: Phase191;
  bottom: number;
  hidden: boolean[];
}

/** 자동 시연 t초 → 자세 */
export function state191(t: number): Pose191 {
  const th = thOf(t);
  const s = sOf(th);
  const hidden: boolean[] = [];
  for (let i = 0; i < SLAT_N; i++) hidden.push(slatHidden(i, s));
  return { thDeg: th, s, phase: phaseOf(t), bottom: bottomY(s), hidden };
}
