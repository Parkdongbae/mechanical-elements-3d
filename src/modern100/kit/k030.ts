// 030 기계식 자판 스위치 — 시각만의 닫힌 식(주기 7초). 설계표 docs/modern100-sheets/030.md 의 수치를 그대로 쓴다.
// 턱 윤곽(0.45 / 1.46~1.686, 빗면 끝 (0.38, 1.786))과 돌기 반지름 0.070 을 바꾸면 작동점(0.2795)이 달라진다.
import { pathLen, type P3 } from './k007';

export const T = 7;
export const D_MAX = 0.56; // 누름 전체 거리
export const ACT_D = 0.2795; // 작동점(접점이 닿는 d, 전체의 49.9%)

/** 부드러운 걸음 S(x) = x²(3 − 2x), x 는 0~1 로 자른다 */
export const S = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 누름대가 내려간 거리 d(0 ~ 0.56) */
export function dOf(p: number): number {
  if (p < 1) return 0;
  if (p < 3) return D_MAX * S((p - 1) / 2);
  if (p < 4.2) return D_MAX;
  if (p < 6.2) return D_MAX * (1 - S((p - 4.2) / 2));
  return 0;
}

// ───────────── 접점 판(위에서 매달림) ─────────────
export const PIVOT: [number, number] = [0.515, 1.93]; // 윗부분이 매달린 점
export const FLEX_LEN = 0.29; // 휘는 윗부분 길이(늘 0.29)
export const FLEX_N = 24; // 윗부분 칸 수
export const LOWER_LEN = 0.92; // 곧은 아랫부분 길이
export const BUMP_C: [number, number] = [-0.045, -0.14]; // 돌기 중심(아랫부분 로컬)
export const BUMP_R = 0.07; // 돌기 반지름(바꾸지 않는다)

/** 휘는 윗부분의 가운데 선(FLEX_N+1 점)을 pts(x,y,x,y,…) 에 채운다. 고정 끝의 각은 0 */
export function flexCenterline(th: number, pts: number[]): void {
  let x = PIVOT[0];
  let y = PIVOT[1];
  pts[0] = x;
  pts[1] = y;
  for (let i = 1; i <= FLEX_N; i++) {
    const xi = (i - 0.5) / FLEX_N;
    const a = th * (2 * xi - xi * xi);
    x += Math.sin(a) * (FLEX_LEN / FLEX_N);
    y -= Math.cos(a) * (FLEX_LEN / FLEX_N);
    pts[2 * i] = x;
    pts[2 * i + 1] = y;
  }
}

const FLEX_PTS: number[] = new Array((FLEX_N + 1) * 2).fill(0);
/** 윗부분 끝점(= 아랫부분 그룹의 자리) */
export function flexEnd(th: number): [number, number] {
  flexCenterline(th, FLEX_PTS);
  return [FLEX_PTS[FLEX_N * 2]!, FLEX_PTS[FLEX_N * 2 + 1]!];
}

/** 윗부분의 ξ(0~1) 지점 — 전류 점 따라가기용 */
export function flexAt(xi: number, th: number, out: [number, number]): void {
  flexCenterline(th, FLEX_PTS);
  const f = Math.min(FLEX_N, Math.max(0, xi * FLEX_N));
  const i = Math.min(FLEX_N - 1, Math.floor(f));
  const r = f - i;
  out[0] = FLEX_PTS[2 * i]! + (FLEX_PTS[2 * i + 2]! - FLEX_PTS[2 * i]!) * r;
  out[1] = FLEX_PTS[2 * i + 1]! + (FLEX_PTS[2 * i + 3]! - FLEX_PTS[2 * i + 1]!) * r;
}

/** 아랫부분 로컬 점 → 세계 (x, y) */
export function lowerAt(lx: number, ly: number, th: number, out: [number, number]): void {
  const [ex, ey] = flexEnd(th);
  const c = Math.cos(th);
  const s = Math.sin(th);
  out[0] = ex + lx * c - ly * s;
  out[1] = ey + lx * s + ly * c;
}

// ───────────── 턱 윤곽과 돌기 겹침 → θ ─────────────
/** 턱 윤곽 선분(−d 만큼 내려서 쓴다) */
const OUTLINE: [number, number][] = [
  [0.2, 1.46],
  [0.45, 1.46],
  [0.45, 1.686],
  [0.38, 1.786],
  [0.38, 1.98]
];
const POLY: [number, number][] = [...OUTLINE, [0.2, 1.98]];

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-12;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 겹침 = (돌기 중심에서 윤곽까지 가장 짧은 거리) − 0.070 < 0, 또는 중심이 턱 안 */
function overlap(d: number, th: number): boolean {
  const c: [number, number] = [0, 0];
  lowerAt(BUMP_C[0], BUMP_C[1], th, c);
  let best = Infinity;
  for (let i = 0; i + 1 < OUTLINE.length; i++) {
    best = Math.min(best, segDist(c[0], c[1], OUTLINE[i]![0], OUTLINE[i]![1] - d, OUTLINE[i + 1]![0], OUTLINE[i + 1]![1] - d));
  }
  if (best - BUMP_R < 0) return true;
  let inside = false;
  for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
    const yi = POLY[i]![1] - d;
    const yj = POLY[j]![1] - d;
    if (yi > c[1] !== yj > c[1] && c[0] < ((POLY[j]![0] - POLY[i]![0]) * (c[1] - yi)) / (yj - yi) + POLY[i]![0]) inside = !inside;
  }
  return inside;
}

function thetaRaw(d: number): number {
  if (!overlap(d, 0)) return 0;
  let lo = 0;
  let hi = 0.5;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (overlap(d, m)) lo = m;
    else hi = m;
  }
  return hi;
}

const DT = 0.0005;
const TAB_N = 1121; // d 0 ~ 0.56 를 0.0005 간격으로
const TAB: number[] = [];
let tabBuilt = false;
function buildTab(): void {
  if (tabBuilt) return;
  tabBuilt = true;
  for (let i = 0; i < TAB_N; i++) {
    // 작동점 0.2795 의 다음 칸부터는 θ = 0(접점이 닫힌 뒤)
    TAB.push(i > Math.round(ACT_D / DT) ? 0 : thetaRaw(i * DT));
  }
}

/** 판 각 θ(d): 돌기가 턱 윤곽과 겹치지 않는 가장 작은 각(표를 곧게 잇는다) */
export function thetaOf(d: number): number {
  buildTab();
  const f = Math.min(TAB_N - 1, Math.max(0, d / DT));
  const i = Math.floor(f);
  const r = f - i;
  const a = TAB[i]!;
  const b = TAB[Math.min(i + 1, TAB_N - 1)]!;
  return a + (b - a) * r;
}

/** 접점이 닿았는가 */
export const onOf = (d: number): boolean => d >= ACT_D;

// ───────────── 전기의 길 ─────────────
/** 전류 점의 길(닫힌 길, 길이 7.450). ‖ 는 열린 접점 틈. z: 상자 앞 구간 0.14, 그 외 0.13 */
export const ELEC: P3[] = [
  [1.5, 0.4, 0.13],
  [1.5, 0.62, 0.14],
  [1.5, 1.08, 0.14],
  [1.8, 1.08, 0.14],
  [1.8, 0.3, 0.13],
  [0.4, 0.3, 0.13],
  [0.4, 0.79, 0.13],
  [0.515, 0.79, 0.13],
  [0.515, 1.945, 0.13],
  [0.84, 1.945, 0.13],
  [0.84, 0.4, 0.13],
  [1.5, 0.4, 0.13]
];
export const ELEC_PATH = pathLen(ELEC);
export const ELEC_LEN = ELEC_PATH.L;
/** 열린 접점 틈의 arc 범위(ELEC[6] → ELEC[7]) */
export const GAP_A = ELEC_PATH.cum[6]!;
export const GAP_B = ELEC_PATH.cum[7]!;
/** 판을 따라가는 arc 끝(0.515, 1.93) */
export const LEAF_B = GAP_B + (PIVOT[1] - 0.79);
/** 전류 점 30개: 간격·흐름 속도·처음 자리(3.740 = 틈 자리 — 멈췄을 때 틈 안에 점이 없다) */
export const DOTS_N = 30;
export const DOT_SP = ELEC_LEN / DOTS_N;
export const DOT_V = (12 * DOT_SP) / 3.2;
export const DOT_O = mod(3.74 + DOT_SP / 2, DOT_SP);
/** 흐른 시간: 접점이 닫힌 동안(2.00 ~ 5.20)만 늘고, 떨어지면 그 자리에 멈춘다 */
export const flowTau = (p: number): number => Math.min(3.2, Math.max(0, p - 2.0));

/** 점 i 의 arc 자리 */
export const dotArc = (i: number, tau: number): number => mod(DOT_O + i * DOT_SP + DOT_V * tau, ELEC_LEN);
