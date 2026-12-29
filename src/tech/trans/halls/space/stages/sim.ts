// ★ 단 나누어 궤도 오르기의 셈(그리는 것 없음). 무게·연료·가스 빠르기는 모두 체험용 숫자, 식은 실제 로켓 식이다.
//   한 단이 만드는 속도 = 가스 빠르기 × ln(그 단을 켤 때의 무게 ÷ 다 태운 때의 무게)
// 짐 2 + 단마다(연료 f + 빈 통과 엔진 0.1f + 1) ≤ 100. 아래 단부터 0 · 1 · 2 번.

import { circular, H0 } from '../orbit';

export const PAY = 2;
export const TOTAL = 100;
/** 가스가 나가는 빠르기(km/s) */
export const GAS = 3;
/** 목표: 초속 약 7.8 km */
export const TARGET = 7.8;
export const FMIN = 1;

export const dryOf = (f: number): number => 0.1 * f + 1;
export const stageOf = (f: number): number => f + dryOf(f);
export const massOf = (fuel: readonly number[]): number => fuel.reduce((s, f) => s + stageOf(f), PAY);
/** n 단에 실을 수 있는 연료를 모두 더한 양(0.1 단위로 내림) */
export const budget = (n: number): number => Math.floor(((TOTAL - PAY - n) / 1.1) * 10 + 1e-6) / 10;

export interface Burn {
  /** 그 단을 켤 때 · 다 태운 때의 전체 무게 */
  m0: number;
  m1: number;
  /** 그 단이 만든 속도와 그 단까지 더한 속도(km/s) */
  dv: number;
  sum: number;
}
/** drop = 다 쓴 단을 떼나 */
export function burns(fuel: readonly number[], drop: boolean): Burn[] {
  let m = massOf(fuel);
  let sum = 0;
  return fuel.map((f) => {
    const m0 = m;
    const m1 = m0 - f;
    const dv = GAS * Math.log(m0 / m1);
    sum += dv;
    m = drop ? m1 - dryOf(f) : m1;
    return { m0, m1, dv, sum };
  });
}
export const speed = (fuel: readonly number[], drop: boolean): number => {
  const b = burns(fuel, drop);
  return b.length ? b[b.length - 1]!.sum : 0;
};
/** 화면에 보이는 자릿수(0.1)까지 맞춰 본다 — 「7.8」로 보이면서 모자라다고 하지 않게 */
export const reached = (v: number): boolean => Math.round(v * 10) / 10 >= TARGET;

/** n 단을 똑같이 나눈 연료 */
export const evenly = (n: number): number[] => Array.from({ length: n }, () => Math.floor(budget(n) / n));

/** 가장 빠른 나눔(1 단위로 훑음) — 검사와 도움말용 */
export function best(n: number, drop = true): { fuel: number[]; v: number } {
  const B = Math.floor(budget(n));
  let top = { fuel: evenly(n), v: 0 };
  const see = (fuel: number[]): void => {
    const v = speed(fuel, drop);
    if (v > top.v) top = { fuel, v };
  };
  if (n === 1) see([B]);
  else if (n === 2) for (let a = FMIN; a < B; a++) see([a, B - a]);
  else for (let a = FMIN; a < B - 1; a++) for (let b = FMIN; a + b < B; b++) see([a, b, B - a - b]);
  return top;
}

/** 검사: 초안의 확인표를 코드로 다시 셈한 것 */
export function dry(): Record<string, unknown> {
  const r = (v: number): number => Math.round(v * 1000) / 1000;
  return {
    '실을 수 있는 연료': [1, 2, 3].map(budget),
    '한 단 가득': r(speed([88], true)),
    '두 단 같게': r(speed(evenly(2), true)),
    '두 단 55·32': r(speed([55, 32], true)),
    '두 단 55·32 무게': r(massOf([55, 32])),
    '세 단 같게': r(speed(evenly(3), true)),
    '두 단 같게, 안 뗌': r(speed(evenly(2), false)),
    '두 단 55·32, 안 뗌': r(speed([55, 32], false)),
    '세 단 같게, 안 뗌': r(speed(evenly(3), false)),
    '가장 빠른 한 단': best(1),
    '가장 빠른 두 단': best(2),
    '가장 빠른 세 단': best(3),
    '가장 빠른 세 단, 안 뗌': best(3, false),
    '둥근 길의 빠르기(높이 200 km)': r(circular(H0))
  };
}
