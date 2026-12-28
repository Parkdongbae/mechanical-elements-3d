// ★ 회로 새기기의 셈 — 단면을 가로 26칸으로 나누고, 칸마다 빛을 얼마나 받았는지(0~1)와 그 결과 감광액·산화막이 얼마나 남는지 정한다.
// 차례: 막 입히기(0) → 감광액 바르기(1) → 빛 쪼이기(2) → 현상(3) → 깎기(4). 숫자는 체험용.

export const CELLS = 26;
/** 목표: 창을 낼 칸(마스크가 빛을 통과시키는 칸). 굵은 창 둘과 가는 창 둘 */
export const WIDE = [3, 4, 5, 6, 17, 18, 19, 20];
export const FINE = [10, 13];
export const GOAL: readonly boolean[] = Array.from({ length: CELLS }, (_, i) => WIDE.includes(i) || FINE.includes(i));
/** 먼지가 가리는 칸 */
export const DUSTY = [18, 19];

export const OXIDE = 0;
export const RESIST = 1;
export const EXPOSE = 2;
export const DEVELOP = 3;
export const ETCH = 4;

export interface Recipe {
  /** 0 = 빛 받은 곳이 씻기는 감광액, 1 = 빛 받지 않은 곳이 씻기는 감광액 */
  kind: number;
  /** 빛 쪼이는 시간 1~10(알맞은 때 4~7) */
  dose: number;
  /** 파장 1(길게)~5(짧게). 가는 무늬에는 4 이상 */
  wave: number;
  dust: boolean;
}
export const GOOD: Recipe = { kind: 0, dose: 5, wave: 5, dust: false };

/** 칸마다 감광액이 받은 빛(0~1) */
export function lit(r: Recipe): number[] {
  const under = r.dose < 4;
  const over = r.dose > 7;
  return GOAL.map((open, i) => {
    if (r.dust && DUSTY.includes(i)) return 0;
    let v = 0;
    if (open) v = FINE.includes(i) && r.wave < 4 ? 0.35 : 1;
    else if (over && (GOAL[i - 1] || GOAL[i + 1])) v = 0.7;
    else if (r.wave < 4 && FINE.some((q) => Math.abs(q - i) === 1)) v = 0.3;
    return under ? v * (0.35 + 0.05 * (i % 4)) : v;
  });
}
/** 현상에서 씻겨 나가는 정도(0~1) */
export const washed = (r: Recipe): number[] => lit(r).map((v) => (r.kind === 0 ? v : 1 - v));

export type Verdict = '' | 'kind' | 'dose' | 'over' | 'wave' | 'dust';
/** 현상한 뒤 드러난 무늬가 목표와 같은가. 다르면 가장 큰 까닭 하나 */
export function verdict(r: Recipe): Verdict {
  if (r.kind !== 0) return 'kind';
  if (r.dose < 4) return 'dose';
  if (r.dose > 7) return 'over';
  if (r.wave < 4) return 'wave';
  return r.dust ? 'dust' : '';
}

export type Wrong = 'noFilm' | 'noResist' | 'noWash' | 'noEtch' | 'noCover' | 'devFirst' | 'noWindow';
/** 마친 단계가 n 개일 때 단계 i 를 눌렀다(i > n). 왜 아직 안 되는지 */
export function why(i: number, n: number): Wrong {
  if (i === RESIST) return 'noFilm';
  if (i === EXPOSE) return 'noResist';
  if (i === DEVELOP) return n < 2 ? 'noWash' : 'devFirst';
  return n === 0 ? 'noEtch' : n === 1 ? 'noCover' : 'noWindow';
}

/** 검증용: 모든 갈래를 한 번에 셈한다 */
export function dry(): unknown {
  return {
    good: verdict(GOOD),
    창: washed(GOOD).map((v) => (v === 1 ? '#' : v ? '+' : '.')).join(''),
    거꾸로: washed({ ...GOOD, kind: 1 }).map((v) => (v === 1 ? '#' : v ? '+' : '.')).join(''),
    먼지: washed({ ...GOOD, dust: true }).map((v) => (v === 1 ? '#' : v ? '+' : '.')).join(''),
    까닭: [verdict({ ...GOOD, dose: 2 }), verdict({ ...GOOD, dose: 9 }), verdict({ ...GOOD, wave: 2 }), verdict({ ...GOOD, kind: 1 }), verdict({ ...GOOD, dust: true })],
    차례: [1, 2, 3, 4].map((i) => Array.from({ length: i }, (_, n) => why(i, n)))
  };
}
