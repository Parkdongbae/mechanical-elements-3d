// 085 천장 스프링클러 — 시각만의 닫힌 식(T = 15초). 설계표 docs/modern100-sheets/085.md.
// 온도·방울·마개·물거리·물높이와 점의 길(선분 잇기)을 여기서 정한다.

export const T = 15;
export const DEG = Math.PI / 180;
const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 완만한 계단 S(u) = u²(3−2u) */
export const S = (x: number): number => {
  const u = cl01(x);
  return u * u * (3 - 2 * u);
};
/** x를 0~1로 자름 */
export const C = cl01;
export const mod15 = (t: number): number => ((t % T) + T) % T;

export const bulbOn = (c: number): boolean => c < 6 || c >= 13.8;
export const capHome = (c: number): boolean => c < 6.05 || c >= 13.8;
/** 머리가 자리에 있을 때(이름표용) */
export const headThere = (c: number): boolean => c < 13.1 || c >= 14.1;

/** 데워지는 머리의 유리관 온도(모형) */
export const temp1 = (c: number): number => (c < 1 ? 25 : c < 6 ? 25 + 8.6 * (c - 1) : c < 13.8 ? 68 : 25);
/** 옆 머리의 유리관 온도(모형) */
export const temp2 = (c: number): number => 25 + 5 * (S((c - 1) / 5) - S((c - 8) / 4));
/** 공기 방울 반지름(부피가 일정하게 줄어든다) */
export const bubbleR = (c: number): number => (c < 5 ? 0.075 * Math.cbrt(1 - C((c - 1) / 4)) : c >= 13.8 ? 0.075 : 0);
/** 압력 표시(방울이 사라진 뒤 커짐) */
export const pressOf = (c: number): number => C(c - 5);
/** 관 속 물이 간 거리(5초 뒤 멈춤, 모두 8.0 = 간격 .16의 50칸) */
export const qOf = (c: number): number => 1.6 * Math.min(5, Math.max(0, c - 6.25));
/** 퍼지는 물이 간 거리(잠근 뒤에도 계속 커짐) */
export const bigQ = (c: number): number => 1.6 * Math.max(0, c - 6.25);
/** 관의 물 높이 0~1 */
export const levelOf = (c: number): number => 1 - S((c - 12.4) / 0.5) + S((c - 14.1) / 0.6);
/** 머리 크기(떼고 다는 장면) */
export const headScaleOf = (c: number): number => 1 - S((c - 13.1) / 0.3) + S((c - 13.8) / 0.3);

/** 마개의 자세(머리 로컬 이동) */
export interface CapPose {
  home: boolean;
  drop: number;
  rho: number;
  ang: number;
  scl: number;
}
export function capPose(c: number, out: CapPose): CapPose {
  if (c >= 13.8) {
    out.home = true;
    out.drop = 0;
    out.rho = 0;
    out.ang = 0;
    out.scl = 1;
    return out;
  }
  const u = C((c - 6.05) / 0.2);
  const w = Math.max(0, c - 6.25);
  out.home = c < 6.05;
  out.drop = 0.25 * u * u + 1.6 * w * w;
  out.rho = 2.4 * w;
  out.ang = Math.min(70 * DEG, 120 * DEG * w);
  out.scl = 1 - S((c - 6.75) / 0.2);
  return out;
}

// ───────────── 점의 길: [x,y] 선분을 이어 거리로 위치를 찾는다 ─────────────
export type P2 = [number, number];
export function pathLen(pts: readonly P2[]): number {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
  return L;
}
/** 거리 d 에서의 점을 out 에 넣는다(d > 전체 길이면 끝) */
export function pathAt(pts: readonly P2[], d: number, out: P2): void {
  let rest = Math.max(0, d);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    const L = Math.hypot(bx - ax, by - ay);
    if (rest <= L || i === pts.length - 2) {
      const u = L > 0 ? Math.min(1, rest / L) : 0;
      out[0] = ax + (bx - ax) * u;
      out[1] = ay + (by - ay) * u;
      return;
    }
    rest -= L;
  }
}

/** 관 속 물의 세 줄(k = −1, 0, 1). z 는 .035 */
export const PIPE_PTS: readonly P2[][] = [-1, 0, 1].map((k) => [
  [-1.85, 2.9 + 0.1 * k],
  [0.08 * k, 2.9 + 0.1 * k],
  [0.08 * k, 2.22]
] as P2[]);
export const PIPE_LEN: readonly number[] = PIPE_PTS.map(pathLen); // 2.350 · 2.530 · 2.710
/** 퍼지는 물의 길(r, y) — 세계 점은 (r cos a, y, r sin a) */
export const SPREAD_PTS: readonly P2[] = [
  [0.08, 2.22],
  [0.08, 1.75],
  [0.25, 1.36],
  [0.25, 1.075],
  [0.8, 1.075],
  [1.05, 1.02],
  [1.28, 0.86],
  [1.45, 0.62],
  [1.56, 0.3]
];
export const SPREAD_LEN = pathLen(SPREAD_PTS); // 2.899
export const SPREAD_A: readonly number[] = [30, 60, 90, 120, 150, 210, 240, 270, 300, 330];
/** 0단계의 물 한 줄(headA 중심 기준 r, y) */
export const WATER0_PTS: readonly P2[] = [
  [0.03, 2.558],
  [0.03, 2.379],
  [0.095, 2.231],
  [0.095, 2.123],
  [0.304, 2.123],
  [0.45, 2.05],
  [0.6, 1.8],
  [0.72, 1.35],
  [0.8, 0.8],
  [0.84, 0.22]
];
export const WATER0_LEN = pathLen(WATER0_PTS); // 2.715
export const WATER0_A: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7].map((j) => 22.5 + 45 * j);
/** 뜨거운 공기의 길(1·2단계, 오른쪽 줄. 왼쪽은 x를 반대로) */
export const AIR12_PTS: readonly P2[] = [
  [0.92, 0.3],
  [0.92, 1.25],
  [0.4, 1.55],
  [0.4, 2.05]
];
export const AIR12_LEN = pathLen(AIR12_PTS);
/** 뜨거운 공기의 길(0단계, headA 중심 x −.95 에서 ±.38) */
export const AIR0_LEN = 2.55 - 0.3;
