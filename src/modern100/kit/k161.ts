// 161 방아쇠 분무기 — 식(three 없음). 설계표 docs/modern100-sheets/161.md 「업그레이드 결과」
// 옆모습(x 오른쪽 = 노즐 쪽, y 위). 방아쇠를 쥐면 뒤쪽 볼록한 턱이 피스톤 끝판을 왼쪽으로 밀고,
// 놓으면 펌프 방 속 용수철이 피스톤과 방아쇠를 되민다. 물은 줄어들지 않으므로 피스톤이 움직이는 동안만 흐른다.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ───────────── 지레 ─────────────
/** 방아쇠 축(세계) */
export const PX = 0.86;
export const PY = 2.435;
/** 축에서 피스톤을 미는 턱까지 · 손가락이 닿는 곳까지(칸) */
export const L_PUSH = 0.32;
export const L_FINGER = 0.64;
/** 미는 턱의 반지름 */
export const R_PUSH = 0.04;
/** 방아쇠 각: 놓음 +14.5° → 쥠 −14.5°(곧게 내려온 자세가 0, + 는 노즐 쪽) */
export const PHI0 = 14.5;

// ───────────── 펌프 ─────────────
export const PUMP_Y = 2.12;
export const PUMP_R = 0.15;
/** 펌프 방 안쪽 끝 x · 앞쪽(열린) 끝 x */
export const PUMP_X0 = 0.24;
export const PUMP_X1 = 0.68;
/** 피스톤 앞면에서 끝판까지의 길이 */
export const PISTON_LEN = 0.4;
/** 공기 구멍이 열리는 누름(피스톤 뒤쪽 날이 구멍을 지난 때) */
export const VENT_U = 0.5;

// ───────────── 밸브 ─────────────
export const BALL_R = 0.055;
export const SEAT_R = 0.045;
/** 구슬이 자리에 앉은 높이(자리 모서리에서 구슬 중심까지) */
export const SEAT_H = Math.sqrt(BALL_R * BALL_R - SEAT_R * SEAT_R);
export const SEAT_IN = 1.76;
export const SEAT_OUT = 2.46;
export const VALVE_LIFT = 0.05;

// ───────────── 자동 시간표 ─────────────
export const T = 5;
/** 쥐는 동안 0~TP · 쥔 채 멈춤 ~TH · 되돌아옴 ~TR · 쉼 ~T */
export const TP = 1.5;
export const TH = 2.1;
export const TR = 3.9;

export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < TP) return smooth(c / TP);
  if (c < TH) return 1;
  if (c < TR) return 1 - smooth((c - TH) / (TR - TH));
  return 0;
}

/** 방아쇠 각(도) */
export const phi = (u: number): number => PHI0 * (1 - 2 * clamp(u, 0, 1));
/** 피스톤 끝판의 x — 볼록한 턱의 가장 왼쪽 점(평면과 원의 접촉) */
export const rodX = (u: number): number => PX + L_PUSH * Math.sin(phi(u) * DEG) - R_PUSH;
export const faceX = (u: number): number => rodX(u) - PISTON_LEN;
export const stroke = (u: number): number => rodX(0) - rodX(u);

// ───────────── 흐른 양(한 번 끝까지 쥔 양 = 1) ─────────────
/** 노즐 쪽으로 나간 물 */
export function qOut(t: number): number {
  const c = mod(t, T);
  return Math.floor(t / T) + (c < TP ? uAt(t) : 1);
}
/** 병에서 들어온 물 */
export function qIn(t: number): number {
  const c = mod(t, T);
  return Math.floor(t / T) + (c < TH ? 0 : 1 - uAt(t));
}
/** 병으로 들어온 바깥 공기 — 구멍이 열려 있을 때만. 구멍이 닫힌 뒤 모자란 몫은 다음에 열릴 때 들어온다 */
export function qAir(t: number): number {
  const c = mod(t, T);
  const u = uAt(t);
  const n = Math.floor(t / T);
  if (c < TH) return n + clamp(2 * (u - VENT_U), 0, VENT_U);
  return n + VENT_U + Math.min(1 - VENT_U, 1 - u);
}

/** 구슬이 열린 정도 0~1 (흐르는 빠르기를 따른다) */
const openOf = (x: number): number => (x <= 0 || x >= 1 ? 0 : smooth((4 * x * (1 - x)) / 0.4));
export const outOpen = (t: number): number => openOf(mod(t, T) / TP);
export const inOpen = (t: number): number => openOf((mod(t, T) - TH) / (TR - TH));
/** 손가락이 힘을 주는 때 */
export const squeezing = (t: number): boolean => mod(t, T) < TH && mod(t, T) > 0.02;

export type Phase = '누르는 중' | '멈춤' | '되돌아오는 중' | '평상';
export function phaseOf(t: number): Phase {
  const c = mod(t, T);
  return c < TP ? '누르는 중' : c < TH ? '멈춤' : c < TR ? '되돌아오는 중' : '평상';
}
