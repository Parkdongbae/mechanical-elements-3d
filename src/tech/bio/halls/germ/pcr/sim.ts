// ★ 유전자 증폭 검사 — 셈. 한 번 돌 때 꼭 두 배(체험 규칙, 값 표 BV2-020·021 과 같은 범위: 30번이면 10억 개를 넘는다).

import { PCR, fill } from '../data';

/** 장비가 알아보는 문턱(체험용 숫자) */
export const LINE = 1e9;
/** 문턱을 넘는 되풀이 횟수(2^30 = 1,073,741,824) */
export const CROSS = 30;
export const MAX = 40;

/** 처음 1개를 n번 돌린 뒤의 수(없는 시료는 늘 0) */
export const amount = (has: boolean, n: number): number => (has ? Math.pow(2, n) : 0);

/** 화면에 적는 수: 1만 개 아래는 그대로, 위는 「약 …만 개」「약 …억 개」 */
export function say(v: number): string {
  if (v < 1e4) return fill(PCR.count, { 수: v.toLocaleString('ko-KR') });
  if (v < 1e8) return fill(PCR.unit[0]!, { 수: Math.round(v / 1e4).toLocaleString('ko-KR') });
  const e = v / 1e8;
  return fill(PCR.unit[1]!, { 수: (e < 100 ? Math.round(e * 10) / 10 : Math.round(e)).toLocaleString('ko-KR') });
}
