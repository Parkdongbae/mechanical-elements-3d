// 038 바퀴 잠김 막는 브레이크 — 시각 c(주기 10초) 만의 닫힌 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/038.md. 세 단계가 같은 drive() 값을 쓴다.
// 바퀴 각·거리는 속도(적분)에서 나오고, 속도는 0 보다 작아지지 않는다. 밸브·부피는 아래 식에서만 나온다.

export const T = 10;
export const V0 = 0.92;
export const A0 = V0 / 4.2;

export const cl = (x: number): number => Math.min(1, Math.max(0, x));
/** x²(3 − 2x), x 는 0~1 로 자름 */
export const S = (x: number): number => {
  const c = cl(x);
  return c * c * (3 - 2 * c);
};
export const mod = (x: number, m: number): number => ((x % m) + m) % m;

// ───────────── 속도·압력·미끄럼 ─────────────
export function speedV(c: number): number {
  if (c < 0.6) return V0;
  if (c < 1.0) return V0 - (A0 * (c - 0.6) * (c - 0.6)) / 0.8;
  if (c < 5.0) return A0 * (5 - c);
  if (c < 8.0) return 0;
  return V0 * S((c - 8) / 2);
}

/** 조절하는 1~5초 안인가 */
export const regulating = (c: number): boolean => c >= 1 && c < 5;
/** 조절 번호 n 과 나머지 q (조절 중일 때만 뜻이 있다) */
export function cycleOf(c: number): { n: number; q: number } {
  const u = (c - 1) / 0.8;
  const n = Math.min(4, Math.max(0, Math.floor(u + 1e-12)));
  return { n, q: Math.min(1, Math.max(0, u - n)) };
}

/** 압력 P(0~1) */
export function pressure(c: number): number {
  if (c < 0.6) return 0;
  if (c < 1.0) return 0.4 * S((c - 0.6) / 0.4);
  if (c < 5.0) {
    const { q } = cycleOf(c);
    if (q < 0.3) return 0.4 + 2 * q;
    if (q < 0.45) return 1;
    if (q < 0.7) return 1 - 2.4 * (q - 0.45);
    return 0.4;
  }
  if (c < 5.3) return 0.4 + 2 * (c - 5);
  if (c < 7.2) return 1;
  if (c < 7.6) return 1 - S((c - 7.2) / 0.4);
  return 0;
}
/** 장치 없는 쪽의 압력: 밟은 뒤 1 까지 올려 7.2 초까지 유지 */
export function pressureL(c: number): number {
  if (c < 0.6) return 0;
  if (c < 7.2) return S((c - 0.6) / 0.4);
  if (c < 7.6) return 1 - S((c - 7.2) / 0.4);
  return 0;
}

function G(q: number): number {
  if (q < 0.3) return -0.255 * q + q * q;
  if (q < 0.45) return 0.0135 + 0.345 * (q - 0.3);
  if (q < 0.7) {
    const d = q - 0.45;
    return 0.06525 + 0.345 * d - 1.2 * d * d;
  }
  return 0.0765 - 0.255 * (q - 0.7);
}
/** 장치 있는 바퀴의 미끄럼 비율(0 굴러감, 1 잠김) */
export function lambdaOf(c: number): number {
  if (c < 0.6) return 0;
  if (c < 1.0) return 0.102819 * S((c - 0.6) / 0.4);
  if (c < 5.0) return 0.102819 + 2.633977 * G(cycleOf(c).q);
  return 0;
}
export const C_LOCK = 0.6 + 0.31522610474994517;
/** 장치 없는 바퀴의 미끄럼 비율 */
export function lambdaL(c: number): number {
  if (c < 0.6 || c >= 8) return 0;
  return S((c - 0.6) / 0.31522610474994517);
}

// ───────────── 거리 표(4000칸의 중점 합) ─────────────
const N = 4000;
const DT = T / N;
const cumV = new Float64Array(N + 1);
const cumU = new Float64Array(N + 1);
const cumL = new Float64Array(N + 1);
for (let i = 0; i < N; i++) {
  const m = (i + 0.5) * DT;
  const v = speedV(m);
  cumV[i + 1] = cumV[i]! + v * DT;
  cumU[i + 1] = cumU[i]! + v * (1 - lambdaOf(m)) * DT;
  cumL[i + 1] = cumL[i]! + v * (1 - lambdaL(m)) * DT;
}
function lookup(tab: Float64Array, c: number): number {
  const x = Math.min(N, Math.max(0, c / DT));
  const i = Math.min(N - 1, Math.floor(x));
  return tab[i]! + (tab[i + 1]! - tab[i]!) * (x - i);
}
export const DV = (c: number): number => lookup(cumV, c);
export const DU = (c: number): number => lookup(cumU, c);
export const DL = (c: number): number => lookup(cumL, c);
export const DV10 = cumV[N]!;
export const DU10 = cumU[N]!;
export const DL10 = cumL[N]!;
export const DV8 = DV(8);

// ───────────── 1단계의 확대·길의 표시 ─────────────
export const WHEEL_R = 0.55;
export const K1 = (16 * Math.PI * WHEEL_R) / (5 * DU10);
export const MARK_GAP = (K1 * DV10) / 12;
export const TEETH = 40;

// ───────────── 0단계의 길(장치 있는 차) ─────────────
export const X_START = -1.88;
export const Z_ABS = -1.0;
export const Z_NO = 0.72;
const U_ORG = -0.4;
const U_LEN = 1.45;
const OFF_H = 0.38;
const uOf = (X: number): number => cl((X - U_ORG) / U_LEN);
export const offOf = (X: number): number => {
  const u = uOf(X);
  return OFF_H * u * u * u * (6 * u * u - 15 * u + 10);
};
const inside = (X: number): boolean => X > U_ORG && X < U_ORG + U_LEN;
export const offD = (X: number): number => {
  const u = uOf(X);
  return inside(X) ? (OFF_H * 30 * u * u * (1 - u) * (1 - u)) / U_LEN : 0;
};
export const offDD = (X: number): number => {
  const u = uOf(X);
  return inside(X) ? (OFF_H * 60 * u * (1 - u) * (1 - 2 * u)) / (U_LEN * U_LEN) : 0;
};
/** 방향 rotation.y(+z 쪽으로 돌 때 음수) */
export const psiOf = (X: number): number => -Math.atan(offD(X));
/** 앞바퀴 조향각 rotation.y */
export function steerOf(X: number): number {
  const d1 = offD(X);
  const kap = offDD(X) / Math.pow(1 + d1 * d1, 1.5);
  return -Math.atan(OFF_H * kap);
}
// 호 길이 표 1501점
const NP = 1501;
const AX = new Float64Array(NP);
const AS = new Float64Array(NP);
{
  const span = 3.7;
  for (let i = 0; i < NP; i++) AX[i] = X_START + (span * i) / (NP - 1);
  for (let i = 1; i < NP; i++) AS[i] = AS[i - 1]! + Math.hypot(AX[i]! - AX[i - 1]!, offOf(AX[i]!) - offOf(AX[i - 1]!));
}
/** 출발점에서 호 길이 s 만큼 간 곳의 X */
export function xOfArc(s: number): number {
  if (s <= 0) return X_START;
  if (s >= AS[NP - 1]!) return AX[NP - 1]!;
  let lo = 0;
  let hi = NP - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (AS[m]! <= s) lo = m;
    else hi = m;
  }
  const f = (s - AS[lo]!) / (AS[hi]! - AS[lo]!);
  return AX[lo]! + (AX[hi]! - AX[lo]!) * f;
}

/** 두 차의 이동거리(c = 8 에서 0). 크기가 0 인 7.0~7.2 에 시작 자리로 바꾼다 */
export function arcS(c: number): number {
  if (c >= 8) return DV(c) - DV8;
  if (c >= 7.0) return 0;
  return DV10 - DV8 + DV(c);
}
export function carScale(c: number): number {
  if (c < 6.6) return 1;
  if (c < 7.0) return 1 - S((c - 6.6) / 0.4);
  if (c < 7.2) return 0;
  if (c < 7.6) return S((c - 7.2) / 0.4);
  return 1;
}

// ───────────── 밸브와 브레이크액 ─────────────
export const KT = 0.06 / 0.8;
export const AP = 0.012;
export const delta = (P: number): number => 0.04 * Math.min(1, P / 0.25) + 0.06 * Math.max(0, P - 0.25);
export const vcOf = (P: number): number => 0.16 * delta(P);
export const Q0 = vcOf(1) - vcOf(0.4);

/** 넣는 밸브의 열린 정도(1 열림~0 닫힘) */
export function inletOpen(c: number): number {
  if (!regulating(c)) return 1;
  const { q } = cycleOf(c);
  if (q < 0.3) return 1;
  if (q < 0.375) return 1 - S((q - 0.3) / KT);
  if (q < 0.925) return 0;
  return S((q - 0.925) / KT);
}
/** 빼는 밸브의 열린 정도 */
export function outletOpen(c: number): number {
  if (!regulating(c)) return 0;
  const { q } = cycleOf(c);
  if (q < 0.375) return 0;
  if (q < 0.45) return S((q - 0.375) / KT);
  if (q < 0.7) return 1;
  if (q < 0.775) return 1 - S((q - 0.7) / KT);
  return 0;
}
export const coilInOn = (c: number): boolean => {
  if (!regulating(c)) return false;
  const { q } = cycleOf(c);
  return q >= 0.3 && q < 0.925;
};
export const coilOutOn = (c: number): boolean => {
  if (!regulating(c)) return false;
  const { q } = cycleOf(c);
  return q >= 0.375 && q < 0.7;
};
/** 펌프가 도는가(조절 중 q ≥ 0.45) */
export const pumpOn = (c: number): boolean => regulating(c) && cycleOf(c).q >= 0.45;

export interface Fluid {
  Vout: number;
  Vp: number;
  Vin: number;
  acc: number;
  M: number;
  Vc: number;
}
export function fluidOf(c: number, P: number, out: Fluid): Fluid {
  const Vc = vcOf(P);
  let Vout = 0;
  let Vp = 0;
  if (c >= 5) {
    Vout = 5 * Q0;
    Vp = 5 * Q0;
  } else if (c >= 1) {
    const { n, q } = cycleOf(c);
    let e = Q0;
    if (q < 0.45) e = 0;
    else if (q < 0.7) e = vcOf(1) - vcOf(P);
    Vout = n * Q0 + e;
    Vp = n * Q0 + Q0 * Math.max(0, (q - 0.45) / 0.55);
  }
  out.Vc = Vc;
  out.Vout = Vout;
  out.Vp = Vp;
  out.Vin = Vc + Vout;
  out.acc = Vout - Vp;
  out.M = out.Vin - Vp;
  return out;
}

// ───────────── 한 장면의 모든 값 ─────────────
export const PH_LABEL = ['달리는 중', '브레이크를 밟기 시작', '느려지며 방향을 바꾸려는 중', '멈춤', '새 장면을 준비하는 중'] as const;
export function phase0(c: number): number {
  if (c < 0.6 || c >= 8) return 0;
  if (c < 1) return 1;
  if (c < 5) return 2;
  if (c < 6.6) return 3;
  return 4;
}
/** 압력 조절 구간: 0 높임 1 높은 압력 유지 2 낮춤 3 낮은 압력 유지, 조절이 아니면 −1 */
export function regPhase(c: number): number {
  if (!regulating(c)) return -1;
  const { q } = cycleOf(c);
  return q < 0.3 ? 0 : q < 0.45 ? 1 : q < 0.7 ? 2 : 3;
}

export interface Drive {
  c: number;
  V: number;
  U: number;
  UL: number;
  P: number;
  PL: number;
  lam: number;
  lamL: number;
  inO: number;
  outO: number;
  coilIn: boolean;
  coilOut: boolean;
  pump: boolean;
  delta: number;
  fl: Fluid;
  s: number;
  X: number;
  off: number;
  psi: number;
  steer: number;
  scale: number;
  aA: number;
  aL: number;
  roll: number;
  ph0: number;
  regPh: number;
}
export const newDrive = (): Drive => ({
  c: 0, V: 0, U: 0, UL: 0, P: 0, PL: 0, lam: 0, lamL: 0, inO: 1, outO: 0, coilIn: false, coilOut: false, pump: false, delta: 0,
  fl: { Vout: 0, Vp: 0, Vin: 0, acc: 0, M: 0, Vc: 0 },
  s: 0, X: X_START, off: 0, psi: 0, steer: 0, scale: 1, aA: 0, aL: 0, roll: 0, ph0: 0, regPh: -1
});

export function drive(t: number, d: Drive): Drive {
  const c = mod(t, T);
  d.c = c;
  d.V = speedV(c);
  d.lam = lambdaOf(c);
  d.lamL = lambdaL(c);
  d.U = d.V * (1 - d.lam);
  d.UL = d.V * (1 - d.lamL);
  d.P = pressure(c);
  d.PL = pressureL(c);
  d.inO = inletOpen(c);
  d.outO = outletOpen(c);
  d.coilIn = coilInOn(c);
  d.coilOut = coilOutOn(c);
  d.pump = pumpOn(c);
  d.delta = delta(d.P);
  fluidOf(c, d.P, d.fl);
  d.s = arcS(c);
  d.X = xOfArc(d.s);
  d.off = offOf(d.X);
  d.psi = psiOf(d.X);
  d.steer = steerOf(d.X);
  d.scale = carScale(c);
  d.aA = (-K1 * DU(c)) / WHEEL_R;
  d.aL = (-K1 * DL(c)) / WHEEL_R;
  d.roll = K1 * DV(c);
  d.ph0 = phase0(c);
  d.regPh = regPhase(c);
  return d;
}

// ───────────── 점의 길(2단계) ─────────────
/** 꺾이는 선(점 목록)의 길이와 각 꺾임까지의 누적 길이 */
export interface Poly {
  pts: [number, number][];
  cum: number[];
  len: number;
}
export function makePoly(pts: [number, number][]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, cum, len: cum[cum.length - 1]! };
}
export function polyAt(p: Poly, d: number, out: [number, number]): void {
  const x = Math.min(p.len, Math.max(0, d));
  let i = 1;
  while (i < p.cum.length - 1 && x > p.cum[i]!) i++;
  const f = (x - p.cum[i - 1]!) / (p.cum[i]! - p.cum[i - 1]!);
  out[0] = p.pts[i - 1]![0] + (p.pts[i]![0] - p.pts[i - 1]![0]) * f;
  out[1] = p.pts[i - 1]![1] + (p.pts[i]![1] - p.pts[i - 1]![1]) * f;
}
export const DOT_GAP = 0.12;
/** 길마다 점 번호 k 의 범위(누적 부피가 0~4.2 길이만큼 움직일 수 있으므로 음수 쪽으로 넉넉히) */
export const K_MIN = -36;
export const kCount = (len: number): number => Math.ceil(len / DOT_GAP) + 1 - K_MIN;
