// ★ 한쪽으로만 흘러요의 셈(값 표 E2-019·020·060~064, R-02). 발광 다이오드가 켜지는 전압 2 V, 알맞은 전류 20 mA 는 체험용.
//   1단계: 전류 = (3 V − 2 V) ÷ 100 Ω = 10 mA(밝기 50 %). 2단계: 교류 ±5 V, 다이오드는 이상적(지나며 낮아지는 몫은 글로만).

export const V_BAT = 3;
export const V_ON = 2;
export const OHM = 100;
export const I_MAX = 20;
export const V_AC = 5;
/** 1초에 한 번 */
export const HZ = 1;

export interface SetA {
  /** 발광 다이오드가 거꾸로 */
  rev: boolean;
  /** 저항기가 있는가 */
  res: boolean;
}
export type Verdict = 'lit' | 'rev' | 'over';
/** 스위치를 닫으면 어떻게 되는가 */
export const verdict = (s: SetA): Verdict => (s.rev ? 'rev' : s.res ? 'lit' : 'over');
/** 닫힌 회로의 전류(mA) */
export const currentA = (s: SetA): number => (verdict(s) === 'lit' ? ((V_BAT - V_ON) / OHM) * 1000 : 0);

/** 다이오드 자리: 0 전선 · 1 순방향 · 2 거꾸로 */
export type Seat = 0 | 1 | 2;
/** 저항기(짐)에 걸리는 전압 */
export const outOf = (v: number, seat: Seat): number => (seat === 0 ? v : seat === 1 ? Math.max(0, v) : Math.min(0, v));
