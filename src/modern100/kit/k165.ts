// 165 전자석 스위치 — 식(three 없음). 설계표 docs/modern100-sheets/165.md
// 나이프 스위치가 닫히면(p 0.8, 레버가 접촉돌기에 닿는 순간) 코일의 전자석이 쇠판을 −7°
// 끌어내려 접점을 붙이고 전구가 켜진다. 닫히기 전에는 자석이 쇠판을 끌지 않는다.
// 손을 떼면 되돌림 용수철이 쇠판을 올린다.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;       // 자동 주기(초)
export const MAXG = 7;    // 쇠판 최대 끌림 각(도)
export const PIVY = 0.44; // 쇠판 도는 축 높이
export const PIVX = -0.3; // 쇠판 도는 축 x
export const P_SW = 0.8;  // 레버가 접촉돌기에 닿아 닫히는 문턱 — 코일 전류 시작
/** 스위치가 닫힌 뒤의 끌림 비율(0~1) — 닫히기 전에는 자석이 쇠판을 끌지 않는다 */
export const mag = (p: number): number => clamp((p - P_SW) / (1 - P_SW), 0, 1);
/** 접점이 닿는 끌림 비율(브리지 아래면이 접점 윗면 0.341에 닿는 팔 각 6.78°에 해당) */
export const M_TOUCH = 0.9687;

/** 켜짐 p — c 0~0.5 켜짐(S) · 0.5~2 켠 채 · 2~2.5 꺼짐(S) · 2.5~4 쉼 */
export function press(t: number): number {
  const c = mod(t, T);
  if (c < 0.5) return smooth(c / 0.5);
  if (c < 2) return 1;
  if (c < 2.5) return 1 - smooth((c - 2) / 0.5);
  return 0;
}
/** 쇠판이 내려오는 각(도, 양수 = 아래로) — 스위치가 닫힌 뒤에만 자석이 끌어내린다 */
export const tiltDeg = (p: number): number => MAXG * mag(p);
/** 접점이 붙는 문턱 */
export const lampOn = (p: number): boolean => mag(p) >= M_TOUCH;
/** 나이프 스위치가 닫힌 문턱(코일 전류) */
export const coilOn = (p: number): boolean => clamp(p, 0, 1) >= P_SW;
/** 나이프 스위치 레버 각(도) — p 0.8 에서 접촉돌기에 닿아 닫히고 그 뒤로는 누른 채 */
export const leverDeg = (p: number): number => 40 * (1 - Math.min(p / P_SW, 1));
/** 쇠판 아래면(로컬 x 0.24 지점, 용수철 자리)의 세계 높이 */
export const underY = (p: number): number => PIVY - 0.24 * Math.sin(tiltDeg(p) * DEG) - 0.015 * Math.cos(tiltDeg(p) * DEG);
/** 되돌림 용수철 길이 — 아래 0.3(노트판 윗면)에서 위로 뻗어 윗끝이 쇠판 아래면에 닿는다 */
export const springH = (p: number): number => Math.max(0.02, underY(p) - 0.3);
/** 브리지 아래면(로컬 0.46, −0.045)의 세계 높이 — 접점 윗면 0.341과의 검산용 */
export const bridgeLowY = (p: number): number =>
  PIVY + 0.46 * Math.sin(-tiltDeg(p) * DEG) - 0.045 * Math.cos(tiltDeg(p) * DEG);
