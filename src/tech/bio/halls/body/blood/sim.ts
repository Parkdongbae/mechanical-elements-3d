// ★ 혈액형과 수혈 — 규칙(값 표 BV2-029~032). 혈액형 번호 0~3 = TYPES 차례, 표지·엉김 물질 번호 0·1.
// 피톨만 준다: 받는 사람의 엉김 물질이 주는 피톨의 표지를 만나면 엉긴다. 실제 병원의 원칙(같은 혈액형)은 sim 이 아니라 글과 3단계에서 따로 다룬다.

const MARKS: readonly (readonly [boolean, boolean])[] = [
  [true, false],
  [false, true],
  [true, true],
  [false, false]
];

/** 그 혈액형 피톨에 표지 k 가 있나 */
export const hasMark = (type: number, k: number): boolean => MARKS[type]![k]!;
/** 그 혈액형의 핏속 액체에 엉김 물질 k 가 있나(제 피톨에 없는 표지에 대한 것만) */
export const hasAnti = (type: number, k: number): boolean => !MARKS[type]![k]!;
/** 만나서 엉기는 표지 번호들(없으면 엉기지 않음) */
export const meets = (give: number, take: number): number[] => [0, 1].filter((k) => hasMark(give, k) && hasAnti(take, k));
export const clumps = (give: number, take: number): boolean => meets(give, take).length > 0;
