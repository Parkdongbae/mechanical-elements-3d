// ★ 완두 교배의 셈 — 체험용으로 단순하게 만든 규칙(R-01): 씨 모양은 요소 한 쌍으로 정해지고, 둥근 요소가 하나라도 있으면 겉이 둥글다.
// 부모마다 한 쌍 가운데 하나를 뽑아 자손에게 준다. 결과는 뽑기라 할 때마다 다르다(3 : 1 로 맞추지 않는다).

/** 부모 고르기: 0 둥근 순종 · 1 주름진 순종 · 2 앞 세대 둥근 씨(둥근 요소 하나 + 주름진 요소 하나) */
export const PAIR: [number, number][] = [
  [1, 1],
  [0, 0],
  [1, 0]
];
export const COUNTS = [10, 100, 1000];
/** 3단계: 단추 한 번에 되풀이해 세는 횟수(점이 퍼진 폭이 보이게) */
export const REPEAT = 5;
/** 1단계에서 맺히는 씨의 수 */
export const FIRST = 20;

export interface Seeds {
  /** 씨마다 요소 한 쌍(1 = 둥근 요소, 0 = 주름진 요소) */
  pairs: [number, number][];
  /** 씨마다 주름졌는가 */
  wrinkled: boolean[];
  round: number;
  wrinkle: number;
}

export function cross(mother: number, father: number, n: number, rand: () => number): Seeds {
  const pick = (k: number): number => PAIR[k]![rand() < 0.5 ? 0 : 1]!;
  const pairs = Array.from({ length: n }, (): [number, number] => [pick(mother), pick(father)]);
  const wrinkled = pairs.map(([a, b]) => a + b === 0);
  const w = wrinkled.filter(Boolean).length;
  return { pairs, wrinkled, round: n - w, wrinkle: w };
}

/** 「약 2.9 : 1」 의 앞자리(주름진 씨가 없으면 빈 글) */
export const ratio = (s: Seeds): string => (s.wrinkle ? (s.round / s.wrinkle).toFixed(1) : '');
