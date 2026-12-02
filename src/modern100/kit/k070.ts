// 070 무한궤도 — 순수한 식(가져오는 것 없음). 설계표 docs/modern100-sheets/070.md · 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 판 띠: 핀 30개를 늘 같은 간격 p 로 두고(원 위의 핀 각도를 식으로 구함) 조임 장치가 하는 아주 작은 움직임 e 를 푼다.
export const PI = Math.PI;
export const TAU = 2 * Math.PI;
/** 핀 간격(판 하나의 길이) */
export const P = 0.18;
/** 톱니와 원 위 칸 수 */
export const NS = 12;
/** 앞뒤 바퀴 중심 사이 거리(= 9칸) */
export const C = 9 * P;
/** 판(핀) 수 */
export const M = 30;
export const DEL = TAU / NS;
/** 핀 원의 반지름 */
export const R = P / (2 * Math.sin(PI / NS));
/** 바닥에 닿은 판 밑면에서 바퀴 중심까지(축척 전 차 로컬 높이) */
export const WHEEL_Y = R + 0.12;

export const mod = (x: number, m: number): number => ((x % m) + m) % m;
export const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 0~1 로 자른 부드러운 오름(5차) */
export const Q = (u: number): number => {
  const v = cl(u);
  return v * v * v * (10 - 15 * v + 6 * v * v);
};
export const IQ = (u: number): number => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u * u * (2.5 - 3 * u + u * u));
/** 길이 2d+k 초 동안 0 에서 1 로 가는 사다리꼴 빠르기의 누적 */
export const Mf = (x: number, d: number, k: number): number => (d * (IQ(x / d) - IQ((x - d - k) / d))) / (d + k);

// ───────────── 판 띠의 정확한 길 ─────────────
export interface Track {
  /** 핀의 자리(바닥 뒤 → 앞 → 앞 원 → 위 앞 → 뒤 → 뒤 원). 바퀴 중심 사이의 가운데가 x 0, 바퀴 중심 높이가 y 0 */
  px: Float64Array;
  py: Float64Array;
  e: number;
  m: number;
  rot: number;
  th: number;
  nb: number;
  nt: number;
  xr: number;
  xf: number;
}
export function newTrack(): Track {
  return { px: new Float64Array(M), py: new Float64Array(M), e: 0, m: 0, rot: 0, th: 0, nb: 0, nt: 0, xr: 0, xf: 0 };
}
/** 곧은 길에서 a 만큼 떨어진 핀과 이웃한, 원 위 첫 핀의 각(아래에서 잼) */
const th1 = (a: number): number => Math.atan2(R, a) + Math.asin((P * P - a * a - 2 * R * R) / (2 * R * Math.hypot(a, R)));
interface EndR {
  t: number;
  n: number;
  at: number;
}
const eA: EndR = { t: 0, n: 0, at: 0 };
const eB: EndR = { t: 0, n: 0, at: 0 };
function endOf(a: number, o: EndR): void {
  const t = th1(a);
  const n = Math.floor((PI - t) / DEL + 1e-12) + 1;
  const be = PI - t - (n - 1) * DEL;
  o.t = t;
  o.n = n;
  o.at = -R * Math.sin(be) + Math.sqrt(P * P - (R * (1 - Math.cos(be))) ** 2);
}
/** 띠가 앞으로 간 누적 길이 s 에서 30개 핀의 자리를 o 에 쓴다 */
export function solveTrack(s: number, o: Track): void {
  const q = s / P;
  const m = Math.floor(q);
  const a = P * (1 - (q - m));
  endOf(a, eA);
  let e = 0;
  let nb = 0;
  let af = 0;
  for (let k = 0; k < 12; k++) {
    nb = Math.floor((C + e - a) / P + 1e-12) + 1;
    af = C + e - a - (nb - 1) * P;
    endOf(af, eB);
    const T = nb + eA.n + eB.n + (C + e - eA.at - eB.at) / P + 1;
    e -= ((T - M) * P) / 2;
  }
  nb = Math.floor((C + e - a) / P + 1e-12) + 1;
  af = C + e - a - (nb - 1) * P;
  endOf(af, eB);
  const nt = M - nb - eA.n - eB.n;
  const xr = -C / 2;
  const xf = C / 2 + e;
  const px = o.px;
  const py = o.py;
  let k = 0;
  for (let j = 0; j < nb; j++) {
    px[k] = xr + a + j * P;
    py[k++] = -R;
  }
  for (let j = 0; j < eB.n; j++) {
    const t = eB.t + j * DEL;
    px[k] = xf + R * Math.sin(t);
    py[k++] = -R * Math.cos(t);
  }
  for (let j = 0; j < nt; j++) {
    px[k] = xf - eB.at - j * P;
    py[k++] = R;
  }
  for (let j = eA.n - 1; j >= 0; j--) {
    const t = eA.t + j * DEL;
    px[k] = xr - R * Math.sin(t);
    py[k++] = -R * Math.cos(t);
  }
  o.e = e;
  o.m = m;
  o.rot = -PI / 2 - m * DEL - eA.t;
  o.th = m * DEL + eA.t;
  o.nb = nb;
  o.nt = nt;
  o.xr = xr;
  o.xf = xf;
}
/** 실제 핀 번호 id 가 들어 있는 자리 */
export const slot = (id: number, m: number): number => (((id - m) % M) + M) % M;

// ───────────── 0·2단계: 차의 길 ─────────────
export const TRACK_B = 0.62;
export const D4 = 4 * P;
export const RHO = (50 * P) / TAU;
/** 축척 */
export const KS = 0.6;
export const XS = 1.0;
export const U = 2 * D4 + PI * RHO;
export const T_CYCLE = 15;
export interface Pose {
  /** 세계 좌표(축척한 뒤) */
  x: number;
  z: number;
  psi: number;
  /** 왼쪽·오른쪽 띠가 앞으로 간 누적 길이(축척 전) */
  sL: number;
  sR: number;
  /** 0 앞 절반, 1 뒤 절반 */
  half: number;
  /** 반 주기 안의 시각 */
  h: number;
  phi: number;
  chi: number;
}
export function newPose(): Pose {
  return { x: 0, z: 0, psi: 0, sL: 0, sR: 0, half: 0, h: 0, phi: 0, chi: 0 };
}
export function pose2(t: number, o: Pose): void {
  const c = mod(t, T_CYCLE);
  const n = Math.floor(t / T_CYCLE);
  const half = c < 7.5 ? 0 : 1;
  const h = c - 7.5 * half;
  const u = U * Mf(h - 0.2, 0.7, 3.2);
  const chi = PI * Mf(h - 5, 0.6, 1.1);
  const phi = Math.max(0, Math.min(PI, (u - D4) / RHO));
  const X = -XS + Math.min(u, D4) + RHO * Math.sin(phi) - Math.max(0, u - D4 - PI * RHO);
  let Z = RHO * Math.cos(phi);
  let psi = phi + chi;
  const line = u - RHO * phi;
  const a = line + (RHO - TRACK_B) * phi - TRACK_B * chi;
  const e = line + (RHO + TRACK_B) * phi + TRACK_B * chi;
  let sL: number;
  let sR: number;
  if (!half) {
    sL = a;
    sR = e;
  } else {
    Z = -Z;
    psi = TAU - psi;
    sL = U - TAU * TRACK_B + e;
    sR = U + TAU * TRACK_B + a;
  }
  o.x = X * KS;
  o.z = Z * KS;
  o.psi = psi;
  o.sL = sL + n * 2 * U;
  o.sR = sR + n * 2 * U;
  o.half = half;
  o.h = h;
  o.phi = phi;
  o.chi = chi;
}
export interface Vel {
  vL: number;
  vR: number;
  w: number;
}
const pa = newPose();
const pb = newPose();
/** t ± 1e-4 초의 차이로 구한 띠의 빠르기(세계 값 = 0.6·s′)와 차의 돎(왼쪽으로 돌 때 +) */
export function vel2(t: number, o: Vel): void {
  const e = 1e-4;
  pose2(t - e, pa);
  pose2(t + e, pb);
  o.vL = ((pb.sL - pa.sL) / (2 * e)) * KS;
  o.vR = ((pb.sR - pa.sR) / (2 * e)) * KS;
  o.w = (pb.psi - pa.psi) / (2 * e);
}

// ───────────── 조작: 두 띠의 빠르기(0·1·2단계) ─────────────
/** 조작 100% 일 때 띠의 빠르기(축척 전 길이/초) */
export const VMAX = 1.0;
/** 사실상 막지 않는다: 화면의 차는 CENTER 안에 두고 넘는 만큼은 바닥을 흘린다 */
export const BOUND = 1e6;
/** 화면에서 차의 가운데가 머무는 범위(±). 네 모서리가 늘 바닥 타일(±2.0) 위에 있고 자동 자세(|x| .69, |z| .86)는 그대로 들어간다 */
export const CENTER = 0.9;
/** 1단계 차가 간 거리 s 의 한계(차의 앞뒤가 바닥 판 ±2.1 안에 있도록) */
export const S1_MIN = -0.28;
export const S1_MAX = 1.4;
export interface Drive {
  x: number;
  z: number;
  psi: number;
  sL: number;
  sR: number;
}
export const newDrive = (): Drive => ({ x: 0, z: 0, psi: 0, sL: 0, sR: 0 });
/** 왼쪽·오른쪽 띠가 축척 전 길이로 vl·vr 만큼 앞으로 갈 때 dt 초 뒤의 자리. pose2 와 같은 규칙(ψ = (sR − sL)/(2b), 가운데 빠르기 = 0.6(vl+vr)/2). 바닥 끝이라 못 가면 true(그대로 둔다) */
export function driveStep(d: Drive, vl: number, vr: number, dt: number): boolean {
  const w = (vr - vl) / (2 * TRACK_B);
  const v = (KS * (vl + vr)) / 2;
  const pm = d.psi + (w * dt) / 2;
  const nx = d.x + v * Math.cos(pm) * dt;
  const nz = d.z - v * Math.sin(pm) * dt;
  if (Math.abs(nx) > BOUND || Math.abs(nz) > BOUND) return true;
  d.x = nx;
  d.z = nz;
  d.psi += w * dt;
  d.sL += vl * dt;
  d.sR += vr * dt;
  return false;
}
/** 1단계: 차의 거리 s 를 v(축척 전 길이/초)로 dt 초 옮긴다. 한계에 닿으면 true */
export function driveStep1(s: number, v: number, dt: number, out: { s: number }): boolean {
  const n = s + v * dt;
  out.s = Math.max(S1_MIN, Math.min(S1_MAX, n));
  return n !== out.s;
}

// ───────────── 1단계 ─────────────
/** 차가 간 거리(0~1.08). 앞으로 간 뒤 그대로 뒤로 온다 */
export const s1 = (t: number): number => {
  const c = mod(t, T_CYCLE);
  return 6 * P * (Mf(c - 0.8, 0.8, 4.4) - Mf(c - 8, 0.8, 4.4));
};
export function vel1(t: number): number {
  const e = 1e-4;
  return (s1(t + e) - s1(t - e)) / (2 * e);
}

// ───────────── 3단계: 무른 땅 ─────────────
export const YS = 0.58;
export const WHEEL_R = 0.28;
export const BAND_R = 0.24;
export const BAND_FLAT = 1.2;
export const WHEEL_H = 0.16;
/** 반지름 r 인 원이 깊이 h 만큼 들어갔을 때 잠긴 조각의 넓이 */
export const segG = (h: number, r: number): number => (h <= 0 ? 0 : r * r * Math.acos((r - h) / r) - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h)));
/** 같은 무게를 나타내는 값 */
export const W0 = 4 * 0.1 * segG(WHEEL_H, WHEEL_R);
/** 띠 판 너비 w 에서 땅이 같은 무게를 받치는 깊이(60번 이분) */
export function bandDepth(w: number): number {
  let lo = 0;
  let hi = 0.2;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (2 * w * (BAND_FLAT * m + segG(m, BAND_R)) < W0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** 매단 차의 높이(땅에 닿기 전). 천천히 내리고 다 놓인 뒤 들어 올린다 */
export const descent = (c: number): number => 0.22 - 0.38 * Q((c - 1) / 4.5) + 0.38 * Q((c - 9.2) / 2.2);
/** 깊이 h 만큼 들어간 바퀴·띠 끝 둥근 부분 아래 흙의 눌린 깊이(q 는 중심에서 가로 거리) */
export function sinkArc(q: number, h: number, r: number): number {
  if (h <= 0 || Math.abs(q) >= r) return 0;
  return Math.max(0, h - (r - Math.sqrt(r * r - q * q)));
}
/** 띠 아래 흙의 눌린 깊이: |x| ≤ 0.60 이면 q = 0, 나머지는 q = |x| − 0.60 */
export function sinkBand(x: number, h: number): number {
  const ax = Math.abs(x);
  return sinkArc(ax <= 0.6 ? 0 : ax - 0.6, h, BAND_R);
}
/** 흙의 눌린 깊이 값: 내리는 동안은 닿은 깊이, 들어 올리는 동안 그대로, 마지막에 부드럽게 0 */
export function dentOf(c: number, bodyY: number, h: number): number {
  if (c < 9.2) return Math.max(0, -bodyY);
  if (c < 11.8) return h;
  return h * (1 - Q((c - 11.8) / 2));
}
