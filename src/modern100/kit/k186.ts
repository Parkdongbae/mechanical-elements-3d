// 186 유압 잭 — 식(three 없음). 설계표 docs/modern100-sheets/186.md
// 레버로 작은 피스톤을 8번 누르면(검출 밸브) 큰 피스톤이 0.111칸 오르고, 릴리스로 내려온다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T_STROKE = 1.2;   // 한 번 누르는 주기(초)
export const N_PUMP = 8;       // 펌프 횟수
export const T_PUMP = T_STROKE * N_PUMP; // 9.6 — 펌프 구간
export const T_RELEASE = 2.4;  // 릴리스 시간(초)
export const T = T_PUMP + T_RELEASE;     // 12
export const RISE = 0.015;     // 한 번 누를 때 큰 피스톤 상승(과장 선언)
export const H_TOP = RISE * 7.4; // 펌프 끝 높이 0.111
export const LEVER_REST = 12;  // 레버 쉼 각(도)
export const LEVER_PRESS = 20; // 누를 때 내려가는 각(도)
export const LEVER_PIVOT: [number, number] = [-0.36, 0.46];
export const LEVER_LEN = 0.15;
export const ROD_GAP = 0.015;  // 레버 끝 → 피스톤 봉 윗면 틈(항상 접촉)

/** 누름 진행(0~1) — 1.2초 주기 */
export function pressOf(t: number): number {
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * (t % T_STROKE)) / T_STROKE);
}

/** 큰 피스톤 높이 h */
export function heightOf(t: number): number {
  const ph = t % T;
  if (ph < T_PUMP) {
    const n = Math.floor(ph / T_STROKE);
    return RISE * (n + 0.4 * pressOf(ph));
  }
  const rel = (ph - T_PUMP) / T_RELEASE;
  return H_TOP * (1 - smooth(rel));
}
function smooth(x: number): number {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
}

/** 레버 각(도) — 펌프 구간에서만 누른다 */
export function leverAngle(t: number): number {
  const ph = t % T;
  if (ph >= T_PUMP) return LEVER_REST;
  return LEVER_REST - LEVER_PRESS * pressOf(ph);
}

/** 레버 끝 위치(피벗 + 길이·각) */
export function leverTip(t: number): [number, number] {
  const a = leverAngle(t) * (Math.PI / 180);
  return [LEVER_PIVOT[0] + LEVER_LEN * Math.cos(a), LEVER_PIVOT[1] + LEVER_LEN * Math.sin(a)];
}

export interface Pose186 {
  press: number;   // 누름 진행(0~1)
  h: number;       // 큰 피스톤 높이
  thDeg: number;   // 레버 각(도)
  rodTop: number;  // 작은 피스톤 봉 윗면 y(레버 끝 − 틈)
  tip: [number, number]; // 레버 끝
  phase: 'pump' | 'release';
}

/** 시각 t → 자세 */
export function state186(t: number): Pose186 {
  const press = pressOf(t);
  const thDeg = leverAngle(t);
  const tip = leverTip(t);
  const rodTop = tip[1] - ROD_GAP;
  const ph = t % T;
  const phase = ph >= T_PUMP ? 'release' : 'pump';
  return { press, h: heightOf(t), thDeg, rodTop, tip, phase };
}
