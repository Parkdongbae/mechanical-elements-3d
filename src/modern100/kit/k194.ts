// 194 주사기 밀대 펌프 — 식(three 없음). 설계표 docs/modern100-sheets/194.md
// 모터가 나사를 돌리면 앞나사가 피치만큼 앞으로 가고, 밀대가 천천히 밀려 약을 배출한다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;             // 한 사이클(초): 밀기 0~7 · 대기 7~8.5 · 되감기 8.5~9.7 · 닫힘 9.7~10
export const TRAVEL = 0.12;      // 밀대 이동량(칸)
export const P0 = -0.08;         // 닫힘 상태의 밀대 끝 x
export const TURNS = 3;          // 전체 이동에 필요한 나사 회전 수
export const TH_MAX = 1080;      // 전체 나사 각(도) = 360°×TURNS
export const PITCH = TRAVEL / TURNS; // 나사 피치(칸/바퀴) = 0.04

/** 진행 s(0~1) — 밀기 0~7초 → 대기 → 되감기 8.5~9.7초 → 닫힘 */
export function sOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 7) return p / 7;
  if (p < 8.5) return 1;
  if (p < 9.7) return 1 - (p - 8.5) / 1.2;
  return 0;
}

/** 밀대 끝 x */
export function tipX(s: number): number {
  return P0 + TRAVEL * s;
}

/** 나사 각(도) */
export function thDeg(s: number): number {
  return TH_MAX * s;
}

/** 앞나사 x(밀대 끝보다 0.06 뒤) */
export function nutX(s: number): number {
  return tipX(s) - 0.06;
}

/** 단계 이름 */
export function phaseOf(t: number): '밀어 넣는 중' | '대기' | '되감는 중' | '닫힘' {
  const p = ((t % T) + T) % T;
  if (p < 7) return '밀어 넣는 중';
  if (p < 8.5) return '대기';
  if (p < 9.7) return '되감는 중';
  return '닫힘';
}

/** 지금까지 나온 약방울 수(밀어 넣는 구간에서 4방울) */
export function drops(s: number): number {
  return Math.floor(s * 4 + 1e-6);
}

/** 조작 turn(0~100)의 진행 속도(초/초 기준 배율) — 50 = 자동과 같은 속도 */
export function speedOf(v: number): number {
  return v / 50;
}

export interface Pose194 {
  s: number;
  thDeg: number;
  tip: number;
  nut: number;
  phase: '밀어 넣는 중' | '대기' | '되감는 중' | '닫힘';
  drops: number;
}

/** 자동 시연 t초 → 자세 */
export function state194(t: number): Pose194 {
  const s = sOf(t);
  return { s, thDeg: thDeg(s), tip: tipX(s), nut: nutX(s), phase: phaseOf(t), drops: drops(s) };
}
