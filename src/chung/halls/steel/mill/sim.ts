// 체험의 모형 계산(화면과 따로) — 모두 단순하게 만든 모형의 값이다.
// 1. 제강: 산소를 불면 탄소 눈금이 내려간다. 탄소가 줄수록 빠지는 빠르기가 느려진다.
// 2. 연속 주조: 틀 속 쇳물 높이 = 들어오는 양 − 뽑는 양. 다 굳는 곳 = 뽑는 빠르기 × 상수(겉껍질은 √시간으로 두꺼워짐).
// 3. 압연: 부피 그대로(두께 × 길이, 두께 × 빠르기 일정). 스탠드마다 줄일 수 있는 한계는 판의 온도에 따라 작아진다.
//    식은 판은 단단해 롤이 조금 벌어진다(정한 간격보다 두껍게 나옴).

export type Level = 0 | 1;

// ───────── 1. 제강 ─────────
export const BOF = {
  start: 100,
  /** 알맞은 칸 [아래, 위] — 쉬움/보통 */
  band: [
    [8, 28],
    [12, 22]
  ] as [number, number][]
};
/** 탄소 눈금 변화(초당) */
export function carbonRate(c: number): number {
  return -(2.5 + 0.075 * c);
}

// ───────── 2. 연속 주조 ─────────
export const CAST = {
  /** 들어오는 쇳물(빠르기 단위) */
  supply: 1.2,
  /** 뽑는 빠르기 범위 */
  vMin: 0.4,
  vMax: 2.4,
  /** 높이 변화 비율 */
  kLevel: 0.1,
  /** 다 굳는 곳 = v × kSolid (가닥 길이 m) */
  kSolid: 14,
  /** 높이 알맞은 칸 */
  band: [
    [0.22, 0.78],
    [0.35, 0.65]
  ] as [number, number][],
  /** 뽑을 길이(m, 모형) */
  target: 18
};
/** 보통 난이도에서 들어오는 양이 천천히 바뀐다 */
export function supplyAt(level: Level, t: number): number {
  if (level === 0) return CAST.supply;
  return CAST.supply + 0.22 * Math.sin(t * 0.33) + 0.08 * Math.sin(t * 0.91 + 1.3);
}

// ───────── 3. 압연 ─────────
export const ROLL = {
  h0: 200,
  target: 40,
  tol: [4, 1.5] as [number, number],
  /** 가열 온도 단계 → 가열로를 나올 때 온도(0~1) */
  heat: [0.76, 0.84, 0.92, 0.96, 1.0],
  /** 물 뿌리기로 식는 양, 스탠드 하나 지날 때 식는 양 */
  dropDescale: 0.04,
  dropStand: 0.07,
  /** 롤이 판을 물 수 있는 줄이는 비율 한계(온도와 상관없음) */
  bite: 0.62
};

/** i 번 스탠드(0부터)에 닿을 때 판 온도 */
export function standTemp(heatIdx: number, i: number): number {
  return ROLL.heat[heatIdx]! - ROLL.dropDescale - ROLL.dropStand * i;
}
/** 온도 k 에서 한 번에 줄일 수 있는 비율 한계 */
export function maxReduction(k: number): number {
  return Math.min(0.6, Math.max(0, 1.1 * (k - 0.42)));
}
/** 롤이 벌어지는 비율(식을수록 큼) */
export function stretchK(k: number): number {
  return 0.25 * Math.max(0, 1 - k);
}
/** 들어오는 두께·간격·온도 → 나오는 두께 */
export function outThickness(hIn: number, gap: number, k: number): number {
  if (gap >= hIn) return hIn;
  return gap + (hIn - gap) * stretchK(k);
}
/** 원하는 나오는 두께를 만들 간격 */
export function gapFor(hIn: number, hOut: number, k: number): number {
  const a = stretchK(k);
  return (hOut - a * hIn) / (1 - a);
}

export interface PassResult {
  hIn: number;
  hOut: number;
  r: number;
  rMax: number;
  k: number;
  /** 문제(없으면 null) */
  fail: 'bite' | 'crack' | null;
  /** 빠르기 배율(처음 판 대비) */
  speed: number;
}

/** 계획 전체 계산 */
export function schedule(heatIdx: number, gaps: number[]): PassResult[] {
  let h = ROLL.h0;
  return gaps.map((g, i) => {
    const k = standTemp(heatIdx, i);
    const hOut = outThickness(h, g, k);
    const r = 1 - hOut / h;
    const rMax = maxReduction(k);
    const fail = r > ROLL.bite ? 'bite' : r > rMax + 1e-6 ? 'crack' : null;
    const res = { hIn: h, hOut, r, rMax, k, fail, speed: ROLL.h0 / hOut } as PassResult;
    h = hOut;
    return res;
  });
}

/** 시범용: 알맞은 가열(2)에서 목표 두께에 맞는 간격(앞에서 많이, 뒤에서 조금) */
export function demoGaps(heatIdx = 2): number[] {
  const outs = [112, 72, 51, ROLL.target];
  let h = ROLL.h0;
  return outs.map((o, i) => {
    const g = Math.round(gapFor(h, o, standTemp(heatIdx, i)));
    h = outThickness(h, g, standTemp(heatIdx, i));
    return g;
  });
}
