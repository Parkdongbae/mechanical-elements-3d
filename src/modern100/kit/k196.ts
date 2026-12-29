// 196 큰북 발판 — 식(three 없음). 설계표 docs/modern100-sheets/196.md
// 발판을 밟으면(q) 발판이 기울고 사슬이 당겨져 채가 +60° → −10.6°로 휘둘려 북면을 친다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;             // 한 사이클(초): 밟음 0.5~2.5 → 유지 2.5~3.5 → 복귀 3.5~4.5 → 기다림 → 밟음 5.5~7.5 → 유지 → 복귀 8.5~9.5
export const PEDAL_MAX = 16;     // 발판 최대 각(도) — 끝이 내려가는 방향이 양의 rotation.z
export const BEATER_REST = 60;   // 채 대기 각(도)
export const BEATER_STRIKE = -10.6; // 채 침 각(도) — 채머리가 북면에 닿는 자리
export const AX = { x: 0.06, y: 0.64 }; // 채 축(칸)
export const ROD = 0.26;         // 채대 길이(칸)
export const CHAIN_TOP = { x: 0.066, y: 0.606 }; // 도르래 옆점(칸)
export const PEG = { x: 0.11, y: 0.343 };        // 발판 못(밟지 않음, 칸)

/** 밟음 깊이 q(0~1) — 밟는 중 매끈보간(s²(3−2s)), 유지 1, 돌아오는 중 감소 */
export function qOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 0.5 || (p >= 4.5 && p < 5.5) || p >= 9.5) return 0;
  if (p < 2.5) return smooth((p - 0.5) / 2);
  if (p < 3.5) return 1;
  if (p < 4.5) return 1 - smooth((p - 3.5) / 1);
  if (p < 7.5) return smooth((p - 5.5) / 2);
  if (p < 8.5) return 1;
  return 1 - smooth((p - 8.5) / 1);
}

function smooth(s: number): number {
  return s * s * (3 - 2 * s);
}

/** 발판 각(도) */
export function pedalDeg(q: number): number {
  return PEDAL_MAX * q;
}

/** 채 각(도) */
export function beaterDeg(q: number): number {
  return BEATER_REST + (BEATER_STRIKE - BEATER_REST) * q;
}

/** 채머리 끝(칸) */
export function ballPos(q: number): [number, number] {
  const th = (beaterDeg(q) * Math.PI) / 180;
  return [AX.x + ROD * Math.sin(th), AX.y - ROD * Math.cos(th)];
}

/** 발판 못(밟음 q, 칸) — 경첩 (0.34, 0.325) 두레 회전 */
export function pegPos(q: number): [number, number] {
  const a = Math.atan2(0.018, -0.23) + (pedalDeg(q) * Math.PI) / 180;
  return [0.34 + 0.2307 * Math.cos(a), 0.325 + 0.2307 * Math.sin(a)];
}

/** 사슬 늘어난 비율(0 = 밟지 않음) */
export function chainStretch(q: number): number {
  const l0 = Math.hypot(PEG.x - CHAIN_TOP.x, PEG.y - CHAIN_TOP.y);
  const peg = pegPos(q);
  const l = Math.hypot(peg[0] - CHAIN_TOP.x, peg[1] - CHAIN_TOP.y);
  return l / l0 - 1;
}

/** 단계 이름 */
export function phaseOf(t: number): '밟는 중' | '돌아오는 중' | '기다림' {
  const p = ((t % T) + T) % T;
  if ((p >= 0.5 && p < 3.5) || (p >= 5.5 && p < 8.5)) return '밟는 중';
  if ((p >= 3.5 && p < 4.5) || p >= 8.5) return '돌아오는 중';
  return '기다림';
}

export interface Pose196 {
  q: number;
  pedalDeg: number;
  beaterDeg: number;
  ball: [number, number];
  peg: [number, number];
  stretch: number;
  phase: '밟는 중' | '돌아오는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state196(t: number): Pose196 {
  const q = qOf(t);
  return { q, pedalDeg: pedalDeg(q), beaterDeg: beaterDeg(q), ball: ballPos(q), peg: pegPos(q), stretch: chainStretch(q), phase: phaseOf(t) };
}
