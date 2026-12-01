// 086 완강기의 속도 조절 — 운동식, 줄 길이, 조각의 벌어짐과 마찰·열 (three 없음). 설계표 docs/modern100-sheets/086.md
// 화면 단위의 값이며 실제 값이 아니다. 모든 식은 시각 t(와 고른 몸무게) 만의 닫힌 식이다(T = 12 초).
export const DEG = Math.PI / 180;
/** 중력, 조각이 닿는 빠르기, 마찰의 세기 KC = (0.60² − 0.36²)/80, 막는 정도 CB = G/KC */
export const G = 0.6;
export const V0 = 0.36;
export const KC = (0.6 * 0.6 - 0.36 * 0.36) / 80;
export const CB = G / KC;
/** 내려가는 거리, 줄 바퀴에서 줄 중심까지(0단계), 땅에 닿은 뒤 느려지는 시간 */
export const D = 1.3;
export const RS = 0.28;
export const TB = 0.3;
/** 1~3단계 줄 바퀴 크기 배율 1.14 / 0.28 */
export const SB = 1.14 / 0.28;
export const PERIOD = 12;
export const HALF = 6;
export const M_LEFT = 40;
export const M_AUTO = 80;

// ───────────── 조각의 벌어짐 ─────────────
/** 닿음 e */
export const EC = 0.07;
/** 닿은 자세의 조각과 마찰판의 무게 중심 반지름 */
export const RG = 0.7725778174;
/** 용수철: 시작 x .20, 조각 쪽 .37 + e, 자연 길이 .14 */
export const SPR_X0 = 0.2;
export const SPR_XE = 0.37;
export const SPR_L0 = 0.14;
const ratio = (e: number): number => (SPR_XE + e - SPR_X0 - SPR_L0) / (RG - EC + e);
/** 벌어짐 e 에서 힘이 맞는 빠르기 */
export const veOf = (e: number): number => V0 * Math.sqrt(ratio(e) / ratio(EC));
export const VE0 = veOf(0);

/** 빠르기 v 에서의 벌어짐: v ≤ VE0 이면 0, v ≥ V0 이면 .07, 사이는 이분법 40번 */
export function eOf(v: number): number {
  if (v <= VE0) return 0;
  if (v >= V0) return EC;
  let a = 0;
  let b = EC;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (veOf(m) < v) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// ───────────── 운동 ─────────────
export interface Plan {
  m: number;
  vi: number;
  k: number;
  p0: number;
  t0: number;
  s0: number;
  t1: number;
  v1: number;
  s1: number;
}
export const newPlan = (): Plan => ({ m: 0, vi: 0, k: 0, p0: 0, t0: 0, s0: 0, t1: 0, v1: 0, s1: 0 });

/** 마찰이 정할 때까지의 자유 구간: τ ≥ 0, [v, s] */
function freeAt(tau: number, p: Plan, out: [number, number]): void {
  if (tau <= 0) {
    out[0] = 0;
    out[1] = 0;
  } else if (tau <= p.t0) {
    out[0] = G * tau;
    out[1] = (G * tau * tau) / 2;
  } else {
    const x = p.k * (tau - p.t0) + p.p0;
    out[0] = p.vi * Math.tanh(x);
    out[1] = p.s0 + (p.vi / p.k) * Math.log(Math.cosh(x) / Math.cosh(p.p0));
  }
}

/** 몸무게 m 의 계획(정해지는 빠르기, t1, v1 …). 몸무게가 바뀔 때만 부른다 */
export function setPlan(m: number, p: Plan): Plan {
  p.m = m;
  p.vi = Math.sqrt(V0 * V0 + KC * m);
  p.k = (G * p.vi) / (p.vi * p.vi - V0 * V0);
  p.p0 = Math.atanh(V0 / p.vi);
  p.t0 = V0 / G;
  p.s0 = (V0 * V0) / (2 * G);
  const o: [number, number] = [0, 0];
  let a = 0;
  let b = 8;
  for (let i = 0; i < 60; i++) {
    const q = (a + b) / 2;
    freeAt(q, p, o);
    if (o[1] + (TB / 2) * o[0] < D) a = q;
    else b = q;
  }
  p.t1 = (a + b) / 2;
  freeAt(p.t1, p, o);
  p.v1 = o[0];
  p.s1 = o[1];
  return p;
}

/** 내려가기 시작한 뒤 시각 τ 의 [v, s]. τ > t1 이면 땅에 닿아 TB 동안 느려진다 */
export function motion(tau: number, p: Plan, out: [number, number]): void {
  if (tau < p.t1) {
    freeAt(tau, p, out);
    return;
  }
  const x = Math.min(TB, tau - p.t1);
  out[0] = p.v1 * (1 - x / TB);
  out[1] = p.s1 + p.v1 * (x - (x * x) / (2 * TB));
}

const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

export interface RopeState {
  c: number;
  half: number;
  h: number;
  sg: number;
  tau: number;
  v: number;
  s: number;
  /** 첫 절반 s, 둘째 절반 D − s */
  a: number;
  yR: number;
  yL: number;
  run: boolean;
  show: number;
  /** 1~3단계 줄이 간 양 */
  aBig: number;
  /** 줄 바퀴·고리 기어의 회전 */
  A: number;
  /** 태양 기어와 회전 틀의 회전 */
  theta: number;
}
export const newRope = (): RopeState => ({ c: 0, half: 0, h: 0, sg: 1, tau: 0, v: 0, s: 0, a: 0, yR: 2.28, yL: 0.98, run: false, show: 0, aBig: 0, A: 0, theta: 0 });

const tmp2: [number, number] = [0, 0];
export function ropeAt(t: number, p: Plan, o: RopeState): RopeState {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const half = c >= HALF ? 1 : 0;
  const h = c - HALF * half;
  o.c = c;
  o.half = half;
  o.h = h;
  o.sg = half === 1 ? -1 : 1;
  o.tau = Math.max(0, h - 1);
  motion(o.tau, p, tmp2);
  o.v = tmp2[0];
  o.s = tmp2[1];
  o.a = half === 1 ? D - o.s : o.s;
  o.yR = 2.28 - o.a;
  o.yL = 0.98 + o.a;
  o.run = o.tau > 0 && o.tau < p.t1;
  o.show = smooth((h - 0.1) / 0.5) - smooth((h - 5.0) / 0.5);
  o.aBig = o.a * SB;
  o.A = -o.a / RS;
  o.theta = -3 * o.A;
  return o;
}

// ───────────── 힘과 열 ─────────────
export interface Dyn {
  v: number;
  e: number;
  F: number;
  /** F/G (kg 무게만큼) */
  fW: number;
  heat: number;
}
export const newDyn = (): Dyn => ({ v: 0, e: 0, F: 0, fW: 0, heat: 0 });
export function dynAt(v: number, o: Dyn): Dyn {
  o.v = v;
  o.e = eOf(v);
  o.F = v > V0 ? CB * (v * v - V0 * V0) : 0;
  o.fW = o.F / G;
  o.heat = (o.F * v) / 28.8;
  return o;
}

/** 정해지는 빠르기 */
export const vInfOf = (m: number): number => Math.sqrt(V0 * V0 + KC * m);
export const V_INF40 = vInfOf(M_LEFT);

/** 사람 표시의 크기 */
export const kOf = (m: number): number => Math.cbrt(m / 60);

// ───────────── 줄(0단계) ─────────────
/** 장치 중심 y */
export const DY = 2.78;
/** 줄 위쪽 호의 길이 */
export const ARC = Math.PI * RS;
/** 줄 전체 길이: 두 줄 끝의 높이 합 yR + yL 은 늘 3.26 */
export const ROPE_LEN = 2 * DY - 3.26 + ARC;

/** 1~3단계 큰 줄: 오른쪽 아래(1.14, −1.5)에서 위로, 위쪽 반원, 왼쪽 아래(−1.14, −1.5)까지 */
export const BR = 1.14;
export const BIG_STRAIGHT = 1.5;
export const BIG_LEN = 2 * BIG_STRAIGHT + Math.PI * BR;
