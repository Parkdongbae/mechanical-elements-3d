// 081 에스컬레이터의 계단 — 순수한 식(가져오는 것 없음). 설계표 docs/modern100-sheets/081.md · 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 길: 사슬 바퀴가 가는 타는 길 ride(u), 닫힌 사슬 길 path(s). 사슬의 핀 90개는 늘 직선 거리 p 로 풀고, 계단의 기울기 φ 는 레일의 닫힌 식에서 바로 구한다.
export const PI = Math.PI;
export const TAU = 2 * Math.PI;
export const T = 15;
export const mod = (x: number, m: number): number => ((x % m) + m) % m;

// ───────────── 정한 값 ─────────────
export const PL = 0.1; // 사슬 한 칸의 직선 거리 p
export const NP = 90; // 전체 칸 수
export const NT = 20; // 톱니 수
export const DELTA = PI / 10;
export const R = PL / (2 * Math.sin(PI / 20)); // 0.3196226611
export const PS = 0.3; // 평평한 길에서 계단 사이 거리
export const X = 1.6260837015;
export const Y1 = 0.66;
export const Y2 = 1.66;
export const A = PI / 6;
export const RK = 0.8;
export const LI = 1.5712812921;
export const F = 0.5456989437;
export const LR = 3.5004372205;
export const L = 2 * LR + 2 * PI * R; // 9.0091228490
export const AW = 0.18; // a
export const BW = AW * Math.tan(PI / 6); // b
export const D = Math.hypot(AW, BW);
export const RT = R - BW;
export const NS = 30; // 계단 수
export const GREEN = 22; // 초록 계단(핀 66)
export const Y0 = Y1 + R;
const F1 = F + RK * A;
const F2 = F1 + LI;
const F3 = F2 + RK * A;
const SA = Math.sin(A);
const CA = Math.cos(A);
export const LD = Y1 + R + 0.1; // 아래 디딤판 윗면
export const LU = Y2 + R + 0.1; // 위 디딤판 윗면

// ───────────── 타는 길 ─────────────
/** u < 0 과 u > LR 은 평평한 끝을 그대로 연장한다 */
export function ride(u: number, out: number[]): void {
  if (u <= 0) {
    out[0] = -X + u;
    out[1] = Y0;
  } else if (u < F) {
    out[0] = -X + u;
    out[1] = Y0;
  } else if (u < F1) {
    const f = (u - F) / RK;
    out[0] = -X + F + RK * Math.sin(f);
    out[1] = Y0 + RK * (1 - Math.cos(f));
  } else if (u < F2) {
    const q = u - F1;
    out[0] = -X + F + RK * SA + q * CA;
    out[1] = Y0 + RK * (1 - CA) + q * SA;
  } else if (u < F3) {
    const f = A - (u - F2) / RK;
    out[0] = X - F - RK * Math.sin(f);
    out[1] = Y2 + R - RK * (1 - Math.cos(f));
  } else {
    out[0] = X - F + (u - F3);
    out[1] = Y2 + R;
  }
}
/** 타는 길의 접선 각(x 방향 기준, 올라가면 +) */
export function rideAngle(u: number): number {
  if (u <= F || u >= F3) return 0;
  if (u < F1) return (u - F) / RK;
  if (u < F2) return A;
  return A - (u - F2) / RK;
}
/** x 에서 타는 길의 높이(양 끝은 평평하게 연장) */
export function rideY(x: number): number {
  if (x <= -X + F) return Y0;
  if (x < -X + F + RK * SA) return Y0 + RK * (1 - Math.cos(Math.asin((x - (-X + F)) / RK)));
  const xB = -X + F + RK * SA + LI * CA;
  if (x < xB) return Y0 + RK * (1 - CA) + (x - (-X + F + RK * SA)) * Math.tan(A);
  if (x < X - F) return Y2 + R - RK * (1 - Math.cos(Math.asin((X - F - x) / RK)));
  return Y2 + R;
}
/** x 에서 타는 길의 기울기 각 */
export function rideAngleX(x: number): number {
  if (x <= -X + F) return 0;
  if (x < -X + F + RK * SA) return Math.asin((x - (-X + F)) / RK);
  const xB = -X + F + RK * SA + LI * CA;
  if (x < xB) return A;
  if (x < X - F) return Math.asin((X - F - x) / RK);
  return 0;
}

// ───────────── 닫힌 사슬 길 ─────────────
const tmp = [0, 0];
/** s 는 L 로 나눈 나머지로 본다 */
export function path(sIn: number, out: number[]): void {
  const s = mod(sIn, L);
  if (s < PI * R) {
    out[0] = X + R * Math.sin(s / R);
    out[1] = Y2 + R * Math.cos(s / R);
  } else if (s < PI * R + LR) {
    ride(LR - (s - PI * R), tmp);
    out[0] = tmp[0]!;
    out[1] = tmp[1]! - 2 * R;
  } else if (s < 2 * PI * R + LR) {
    const q = s - PI * R - LR;
    out[0] = -X - R * Math.sin(q / R);
    out[1] = Y1 - R * Math.cos(q / R);
  } else {
    ride(s - 2 * PI * R - LR, out);
  }
}

export interface State {
  m: number;
  psi: number;
  /** 칸 번호 j 의 사슬 길 위치 s, 좌표 */
  s: Float64Array;
  px: Float64Array;
  py: Float64Array;
  /** 계단 30개(id = 3k)의 위치와 시계 방향으로 돈 각 */
  sx: Float64Array;
  sy: Float64Array;
  sphi: Float64Array;
  /** 초록 계단의 사슬 길 위치 */
  gs: number;
}
export function newState(): State {
  return { m: 0, psi: 0, s: new Float64Array(NP), px: new Float64Array(NP), py: new Float64Array(NP), sx: new Float64Array(NS), sy: new Float64Array(NS), sphi: new Float64Array(NS), gs: 0 };
}

const pa = [0, 0];
const pb = [0, 0];
/** 핀 j(앞 핀에서 직선 거리 p)를 뉴턴법으로 구한다 */
export function solvePins(theta: number, st: State): void {
  const m = Math.floor(theta / DELTA + 1e-9);
  const psi = theta - m * DELTA;
  st.m = m;
  st.psi = psi;
  st.s[0] = psi * R;
  path(st.s[0]!, pa);
  st.px[0] = pa[0]!;
  st.py[0] = pa[1]!;
  for (let j = 1; j < NP; j++) {
    const x0 = st.px[j - 1]!;
    const y0 = st.py[j - 1]!;
    let s = st.s[j - 1]! + PL;
    for (let it = 0; it < 8; it++) {
      path(s, pa);
      path(s + 1e-6, pb);
      const dx = pa[0]! - x0;
      const dy = pa[1]! - y0;
      const d = Math.hypot(dx, dy);
      const f = d - PL;
      if (Math.abs(f) < 1e-14) break;
      const tx = (pb[0]! - pa[0]!) / 1e-6;
      const ty = (pb[1]! - pa[1]!) / 1e-6;
      const df = (dx * tx + dy * ty) / d;
      s -= f / df;
    }
    path(s, pa);
    st.s[j] = s;
    st.px[j] = pa[0]!;
    st.py[j] = pa[1]!;
  }
}
/** 핀 id 가 놓인 칸 번호 */
export const slot = (id: number, m: number): number => mod(id + m, NP);

// ───────────── 계단의 기울기 ─────────────
/** 사슬 길의 위치 s 에서 계단이 시계 방향으로 돈 각(0~2π). 위쪽 톱니바퀴 중심 기준 닫힌 식 */
export function phiOf(sIn: number): number {
  let s = mod(sIn, L);
  const half = L / 2;
  let add = 0;
  if (s >= half) {
    s -= half;
    add = PI;
  }
  let px: number;
  let py: number;
  let rho: number;
  let f: number;
  if (s < PI * R) {
    f = s / R;
    px = R * Math.sin(f);
    py = R * Math.cos(f);
    rho = R;
  } else {
    const w = s - PI * R;
    if (w >= AW) return mod(PI + add, TAU);
    px = -w;
    py = -R;
    rho = Math.hypot(R, w);
    f = PI + Math.atan(w / R);
  }
  const cv = Math.max(-1, Math.min(1, (rho * rho + RT * RT - D * D) / (2 * rho * RT)));
  const g = f - Math.acos(cv);
  let xv: number;
  let yv: number;
  if (g >= 0) {
    xv = RT * Math.sin(g);
    yv = RT * Math.cos(g);
  } else {
    xv = px - Math.sqrt(Math.max(0, D * D - (py - RT) * (py - RT)));
    yv = RT;
  }
  let phi = mod(Math.atan2(-BW, -AW) - Math.atan2(yv - py, xv - px), TAU);
  if (phi > 6) phi = 0;
  return mod(phi + add, TAU);
}

/** 한 장면: 시각 c(0~15) */
export const thetaOf = (c: number): number => (TAU * 4.5 * c) / T;
export function solve(c: number, st: State): number {
  const th = thetaOf(mod(c, T));
  solvePins(th, st);
  for (let k = 0; k < NS; k++) {
    const j = slot(3 * k, st.m);
    st.sx[k] = st.px[j]!;
    st.sy[k] = st.py[j]!;
    st.sphi[k] = phiOf(st.s[j]!);
  }
  st.gs = mod(st.s[slot(66, st.m)]!, L);
  return th;
}

// ───────────── 손잡이 길 ─────────────
export const HR_FLAT = 0.8121415967;
export const HR_EXT = HR_FLAT - F; // 0.2664426530
export const HR_UP = 0.65;
export const HR_RC = 0.15;
export const HR_LT = LR + 2 * HR_EXT; // 위쪽 곧은 길의 길이
export const HR_L = 2 * HR_LT + 2 * PI * HR_RC; // = L
/** 손잡이 길의 거리 u(시계 방향, 위쪽 왼쪽 끝이 0)에서 점 */
export function hand(uIn: number, out: number[]): void {
  const u = mod(uIn, HR_L);
  const top = (v: number, dy: number): void => {
    ride(v - HR_EXT, tmp);
    out[0] = tmp[0]!;
    out[1] = tmp[1]! + HR_UP + dy;
  };
  const xe = X + HR_EXT; // 위 끝의 x
  if (u < HR_LT) {
    top(u, 0);
  } else if (u < HR_LT + PI * HR_RC) {
    const th = (u - HR_LT) / HR_RC;
    ride(LR, tmp);
    out[0] = xe + HR_RC * Math.sin(th);
    out[1] = tmp[1]! + HR_UP - HR_RC + HR_RC * Math.cos(th);
  } else if (u < 2 * HR_LT + PI * HR_RC) {
    top(HR_LT - (u - HR_LT - PI * HR_RC), -2 * HR_RC);
  } else {
    const th = (u - 2 * HR_LT - PI * HR_RC) / HR_RC;
    ride(0, tmp);
    out[0] = -xe - HR_RC * Math.sin(th);
    out[1] = tmp[1]! + HR_UP - HR_RC - HR_RC * Math.cos(th);
  }
}
