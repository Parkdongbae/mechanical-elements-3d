// 022 스피커 — 시각만의 닫힌 식과 회전체 단면(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/022.md
// 축은 x 방향(+x 가 스피커 앞쪽), 축의 y 1.55 · z 0. 단면 꼭짓점은 (r, x) 반시계(바깥벽에서 x 가 증가).

export type V2 = [number, number];

export const T = 8; // 되풀이 주기(초)
export const AXIS_Y = 1.55; // 축의 높이
export const AMP = 0.12; // 떨림판 최대 이동 d = AMP·i
export const HALF_T = 0.006; // 휘는 부품 두께의 절반(중심선 x ± HALF_T)
export const WAVE_V = 0.55; // 공기 물결이 나아가는 눈으로 본 빠르기

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** u²(3−2u): 시작과 끝이 부드러운 0→1 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** 전류: sin(πt)·(0.7 − 0.3·cos(πt/4)) — 주기 T. t 가 음수여도 같은 식 */
export const iOf = (t: number): number => Math.sin(Math.PI * t) * (0.7 - 0.3 * Math.cos((Math.PI * t) / 4));
/** 코일 묶음의 x 이동 */
export const dOf = (t: number): number => AMP * iOf(t);

/** 떨림판·덮개 겉면의 x(축에서의 거리 r) */
export const surf = (r: number): number =>
  r < 0.28 ? -1.03 + 0.11 * (1 - (r / 0.28) * (r / 0.28)) : -1.05 + (0.63 * (r - 0.28)) / 0.62;

/** 공기 알갱이(쉬는 자리 X)의 잔물결: 시각은 t − 거리/빠르기. X ≤ −0.42 는 떨림판과 같이 움직임 */
export const xi = (X: number, t: number): number => AMP * iOf(t - Math.max(0, X + 0.42) / WAVE_V);

// ── 휘는 부품: 받침 주름(spider) · 가장자리 주름(surround) ──
export const spiderR = (u: number): number => 0.28 + 0.38 * u;
export const spiderX = (u: number, d: number): number =>
  -1.22 + 0.035 * Math.sin(8 * Math.PI * u) * Math.sin(Math.PI * u) + d * (1 - S(u));
export const surroundR = (u: number): number => 0.9 + 0.08 * (1 - Math.cos(Math.PI * u));
export const surroundX = (u: number, d: number): number => -0.42 + 0.08 * Math.sin(Math.PI * u) + d * (1 - S(u));

// ── 전류의 변화 칸(노란 띠) ──
export const stripY = (x: number, t: number): number => 0.34 + 0.14 * iOf(t + (x - 1.05) / 0.45);

const mod = (a: number, b: number): number => ((a % b) + b) % b;
/** 빽빽한 곳·성긴 곳 이름표의 x(0.40~1.50 을 0.55/s 로 돈다) */
export const denseX = (t: number): number => 0.4 + mod(0.55 * t - 0.82, 1.1);
export const sparseX = (t: number): number => 0.4 + mod(0.55 * t - 1.37, 1.1);
/** 자리가 0.40 이나 1.50 의 0.05 안에 들면 숨긴다(다음 물결로 넘어갈 때 튀지 않게) */
export const edgeHide = (x: number): boolean => {
  const m = x - 0.4;
  return m < 0.05 || m > 1.05;
};

// ── 회전체 단면 (r, x) — 반시계로 적어야 바깥면이 앞면이다 ──
export const P_BACK: V2[] = [[0, -2.07], [0.72, -2.07], [0.72, -1.91], [0, -1.91]];
export const P_POLE: V2[] = [[0, -1.91], [0.24, -1.91], [0.24, -1.43], [0, -1.43]];
export const P_MAG_S: V2[] = [[0.46, -1.91], [0.72, -1.91], [0.72, -1.75], [0.46, -1.75]];
export const P_MAG_N: V2[] = [[0.46, -1.75], [0.72, -1.75], [0.72, -1.59], [0.46, -1.59]];
export const P_FRONT: V2[] = [[0.39, -1.59], [0.72, -1.59], [0.72, -1.43], [0.39, -1.43]];
export const P_BASKET: V2[] = [
  [0.66, -1.43], [0.72, -1.43], [0.72, -1.16], [1.11, -0.5], [1.11, -0.44],
  [1.24, -0.44], [1.24, -0.38], [1.06, -0.38], [1.06, -0.44], [0.66, -1.16]
];
export const P_FORMER: V2[] = [[0.268, -1.73], [0.28, -1.73], [0.28, -1.03], [0.268, -1.03]];
/** 떨림판: 설계표 나열 (0.28,−1.05)…을 반시계가 되도록 뒤집었다 */
export const P_CONE: V2[] = [[0.28, -1.07], [0.9, -0.44], [0.9, -0.42], [0.28, -1.05]];

const capX = (r: number): number => -1.03 + 0.11 * (1 - (r / 0.28) * (r / 0.28));
/** 덮개 단면: 겉면(모서리 → 꼭짓점) + 안면(두께 0.012, 되돌아옴) */
export function capProfile(): V2[] {
  const p: V2[] = [];
  for (let k = 5; k >= 1; k--) {
    const r = (0.28 * k) / 5;
    p.push([r, capX(r)]);
  }
  p.push([0, capX(0)], [0, capX(0) - 0.012]);
  for (let k = 1; k <= 5; k++) {
    const r = (0.28 * k) / 5;
    p.push([r, capX(r) - 0.012]);
  }
  return p;
}

/** 코일 고리 다섯의 x 자리 · 반지름 0.320 · 굵기 0.040 */
export const COIL_X: readonly number[] = [-1.67, -1.59, -1.51, -1.43, -1.35];
export const COIL_R = 0.32;
export const COIL_TUBE = 0.04;

// ── 공기 알갱이의 쉬는 자리 ──
export interface AirHome {
  x: number;
  y: number;
  mark: boolean;
}
/** 줄 j = −6~6 · 첫 X = surf(|0.14j|) + 0.04 · 간격 0.08 · X ≤ 1.98 — 모두 454개.
 *  j = 0 줄에서 0.6·1.15·1.7 에 가장 가까운 세 개가 mark(주황 표시 알갱이). 알갱이는 사라지거나 새로 생기지 않는다 */
export function airHomes(): AirHome[] {
  const out: AirHome[] = [];
  for (let j = -6; j <= 6; j++) {
    const r = Math.abs(0.14 * j);
    const y = AXIS_Y + 0.14 * j;
    for (let x = surf(r) + 0.04; x <= 1.98; x += 0.08) out.push({ x, y, mark: false });
  }
  for (const target of [0.6, 1.15, 1.7]) {
    let best = -1;
    let bd = Infinity;
    for (let k = 0; k < out.length; k++) {
      const h = out[k]!;
      if (Math.abs(h.y - AXIS_Y) > 1e-9) continue;
      const dist = Math.abs(h.x - target);
      if (dist < bd) {
        bd = dist;
        best = k;
      }
    }
    if (best >= 0) out[best]!.mark = true;
  }
  return out;
}
