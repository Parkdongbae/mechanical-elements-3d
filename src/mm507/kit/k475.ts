// 475 선저 배수 이젝터 전용 키트 — 상수·방 반폭 w(y)·뒤판 다각형·방 속 물 다각형·상태의 닫힌 식
// 설계표 docs/mm507-sheets/475.md 「키트 추가」 절 그대로. 증기 콕 열림 s(t) 하나만 시간표, 나머지는 모두 t 의 닫힌 식.

type V2 = [number, number];

export const K475 = {
  /** 세로 가운데 선 x */
  XA: 0.15,
  /** 배 밑 물 높이 */
  YS: 0.6,
  /** 노즐 입 높이 */
  YN: 1.94,
  /** 한 주기(초) */
  T: 16
} as const;

/** 방 안쪽 반폭 w(y) 점 목록 (y, 반폭) — 점 사이는 곧은 선 */
export const WALL475: V2[] = [
  [1.0, 0.18],
  [1.05, 0.21],
  [1.15, 0.3],
  [1.25, 0.39],
  [1.36, 0.455],
  [1.47, 0.48],
  [1.6, 0.465],
  [1.75, 0.41],
  [1.9, 0.33],
  [2.05, 0.255],
  [2.18, 0.19],
  [2.26, 0.15],
  [2.34, 0.15]
];

/** 방 안쪽 반폭 w(y) — 표 밖은 끝 값 */
export function halfWidth475(y: number): number {
  const p = WALL475;
  if (y <= p[0]![0]) return p[0]![1];
  const last = p[p.length - 1]!;
  if (y >= last[0]) return last[1];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    if (y <= b[0]) return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
  }
  return last[1];
}

/** 뒤판·앞 유리 다각형(단면 바깥 윤곽) */
export function bodyOutline475(): V2[] {
  const X = K475.XA;
  const pts: V2[] = [
    [-0.03, 0.3],
    [0.33, 0.3],
    [0.33, 0.95],
    [0.36, 0.95]
  ];
  for (const [y, w] of WALL475) pts.push([X + w + 0.03, y]);
  pts.push([0.3, 2.34], [0.3, 2.89], [-1.25, 2.89], [-1.25, 2.59], [0.0, 2.59], [0.0, 2.34]);
  for (let i = WALL475.length - 1; i >= 0; i--) {
    const [y, w] = WALL475[i]!;
    pts.push([X - w - 0.03, y]);
  }
  pts.push([-0.06, 0.95], [-0.03, 0.95]);
  return pts;
}

/** 방 속 물 다각형: y0 ~ y1(둘 다 1.00 이상), 양옆을 벽 안쪽에서 inset 만큼 들임. 오른쪽을 위로, 왼쪽을 아래로 */
export function waterPoly475(y0: number, y1: number, inset: number): V2[] {
  const X = K475.XA;
  const ys: number[] = [y0];
  for (const [y] of WALL475) if (y > y0 + 1e-9 && y < y1 - 1e-9) ys.push(y);
  ys.push(y1);
  const out: V2[] = [];
  for (const y of ys) out.push([X + halfWidth475(y) - inset, y]);
  for (let i = ys.length - 1; i >= 0; i--) {
    const y = ys[i]!;
    out.push([X - halfWidth475(y) + inset, y]);
  }
  return out;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export interface State475 {
  /** 증기 콕 열림 0 ~ 1 */
  s: number;
  /** 진공(흡입 세기) 0 ~ 1 */
  v: number;
  /** 방 속 물 높이 */
  yw: number;
  /** 고른 흐름 0 ~ 1 */
  q: number;
  /** 증기가 지나간 길이(콕 열림의 적분) */
  sigma: number;
}

/** 한 주기 안의 시각 */
function tcOf(t: number): number {
  return ((t % K475.T) + K475.T) % K475.T;
}

function s475(tc: number): number {
  return tc < 6 ? clamp01((tc - 1) / 0.6) : clamp01((11.6 - tc) / 0.6);
}

function v475(tc: number): number {
  if (tc < 1.3) return 0;
  if (tc < 11.3) return 1 - Math.exp(-(tc - 1.3) / 0.9);
  return 0.99999 * Math.exp(-(tc - 11.3) / 0.5);
}

function g475(tc: number): number {
  if (tc < 1) return 0;
  if (tc < 1.6) return ((tc - 1) * (tc - 1)) / 1.2;
  if (tc < 11) return 0.3 + tc - 1.6;
  if (tc < 11.6) return 10 - ((11.6 - tc) * (11.6 - tc)) / 1.2;
  return 10;
}

/** 시간 t 만의 결정적 함수(음수 시각도 주기로 접는다) */
export function state475(t: number): State475 {
  const tc = tcOf(t);
  const s = s475(tc);
  const v = v475(tc);
  return {
    s,
    v,
    yw: K475.YS + 1.34 * Math.min(1, v / 0.9),
    q: clamp01((v - 0.9) / 0.05),
    sigma: 10 * Math.floor(t / K475.T) + g475(tc)
  };
}

/** 흐름 q(t) — 음수 시각은 16 으로 나눈 나머지로 */
export function flow475(t: number): number {
  return clamp01((v475(tcOf(t)) - 0.9) / 0.05);
}
