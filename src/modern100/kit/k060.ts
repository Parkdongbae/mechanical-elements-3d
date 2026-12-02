// 060 여섯 관절 로봇 팔 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/060.md
// 세계: y 가 위, +z 가 보는 쪽. 각은 라디안. 회전 순서(바닥 쪽부터)는 R_y(q1) · R_z(q2) · R_z(q3) · R_x(q4) · R_z(q5) · R_x(q6).
// 어깨는 바닥 축에서 (0.16, 0.82, 0), 팔꿈치는 어깨에서 +x 로 A, 손목 중심 O 는 팔꿈치에서 +x 로 B. 4~6번 축은 모두 O 에서 만난다. 도구 끝은 f6 의 +x 로 LT.
export const DEG = Math.PI / 180;
export const PERIOD = 14;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export const A = 1.1;
export const B = 1.0;
export const SX = 0.16;
export const SY = 0.82;
export const LT = 0.5;

/** 바닥 축의 자리(x, z): 0단계와 1·2단계가 다르다 */
export const BASE0: readonly [number, number] = [-0.8, -0.45];
export const BASE1: readonly [number, number] = [-0.35, 0];

/** 처음 자세 H(°)와 1단계에서 바꾸는 크기 A(°) */
export const H_DEG: readonly number[] = [0, 105, -108, 0, -60, 0];
export const A_DEG: readonly number[] = [30, 14, -18, 50, 28, 90];

// ───────────── 3×3 행렬(행 우선, 길이 9) ─────────────
export type M3 = number[];
export const newM = (): M3 => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function rx(a: number, o: M3): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  o[0] = 1; o[1] = 0; o[2] = 0;
  o[3] = 0; o[4] = c; o[5] = -s;
  o[6] = 0; o[7] = s; o[8] = c;
  return o;
}
export function ry(a: number, o: M3): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  o[0] = c; o[1] = 0; o[2] = s;
  o[3] = 0; o[4] = 1; o[5] = 0;
  o[6] = -s; o[7] = 0; o[8] = c;
  return o;
}
export function rz(a: number, o: M3): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  o[0] = c; o[1] = -s; o[2] = 0;
  o[3] = s; o[4] = c; o[5] = 0;
  o[6] = 0; o[7] = 0; o[8] = 1;
  return o;
}
const T1 = newM();
const T2 = newM();
const T3 = newM();
/** o = a·b (o 는 a·b 와 다른 배열) */
export function mul(a: M3, b: M3, o: M3): M3 {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      o[i * 3 + j] = a[i * 3]! * b[j]! + a[i * 3 + 1]! * b[3 + j]! + a[i * 3 + 2]! * b[6 + j]!;
    }
  }
  return o;
}
/** o = aᵀ·b */
export function mulT(a: M3, b: M3, o: M3): M3 {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      o[i * 3 + j] = a[i]! * b[j]! + a[3 + i]! * b[3 + j]! + a[6 + i]! * b[6 + j]!;
    }
  }
  return o;
}

// ───────────── 정계산 ─────────────
export interface Fk {
  /** 손목 중심 O (세계) */
  ox: number;
  oy: number;
  oz: number;
  /** 도구 끝 (세계) */
  px: number;
  py: number;
  pz: number;
  /** 도구의 방향 행렬(열 0 이 도구가 향하는 쪽) */
  R: M3;
}
export const newFk = (): Fk => ({ ox: 0, oy: 0, oz: 0, px: 0, py: 0, pz: 0, R: newM() });

const MA = newM();
const MB = newM();
const MC = newM();
const MD = newM();
export function fk(q: readonly number[], base: readonly [number, number], o: Fk): Fk {
  const q23 = q[1]! + q[2]!;
  const lx = SX + A * Math.cos(q[1]!) + B * Math.cos(q23);
  const ly = SY + A * Math.sin(q[1]!) + B * Math.sin(q23);
  const c1 = Math.cos(q[0]!);
  const s1 = Math.sin(q[0]!);
  o.ox = base[0] + lx * c1;
  o.oy = ly;
  o.oz = base[1] - lx * s1;
  // R = Ry(q1)·Rz(q2+q3)·Rx(q4)·Rz(q5)·Rx(q6)
  ry(q[0]!, MA);
  rz(q23, MB);
  mul(MA, MB, MC);
  rx(q[3]!, MA);
  mul(MC, MA, MD);
  rz(q[4]!, MA);
  mul(MD, MA, MC);
  rx(q[5]!, MA);
  mul(MC, MA, o.R);
  o.px = o.ox + LT * o.R[0]!;
  o.py = o.oy + LT * o.R[3]!;
  o.pz = o.oz + LT * o.R[6]!;
  return o;
}

// ───────────── 닫힌 역계산 ik(p, R) ─────────────
const acosC = (x: number): number => Math.acos(clamp(x, -1, 1));
export interface IkOut {
  q: number[];
  /** 손목 중심에서 허리 축까지의 거리 */
  reach: number;
}
export const newIk = (): IkOut => ({ q: [0, 0, 0, 0, 0, 0], reach: 0 });
const M = newM();
/** p: 원하는 도구 끝(세계), R: 원하는 방향 행렬. 팔꿈치는 늘 위, 5번은 늘 음수인 해 */
export function ik(px: number, py: number, pz: number, R: M3, base: readonly [number, number], out: IkOut): IkOut {
  const ox = px - LT * R[0]!;
  const oy = py - LT * R[3]!;
  const oz = pz - LT * R[6]!;
  const X = ox - base[0];
  const Z = oz - base[1];
  const q1 = Math.atan2(-Z, X);
  const hr = Math.hypot(X, Z);
  const r = hr - SX;
  const h = oy - SY;
  const D = Math.hypot(r, h);
  const q2 = Math.atan2(h, r) + acosC((A * A + D * D - B * B) / (2 * A * D));
  const beta = Math.atan2(h - A * Math.sin(q2), r - A * Math.cos(q2));
  const q3 = beta - q2;
  // M = (Ry(q1)·Rz(β))ᵀ · R
  ry(q1, T1);
  rz(beta, T2);
  mul(T1, T2, T3);
  mulT(T3, R, M);
  const q5 = -acosC(M[0]!);
  const q4 = Math.atan2(-M[6]!, -M[3]!);
  const q6 = Math.atan2(-M[2]!, M[1]!);
  out.q[0] = q1;
  out.q[1] = q2;
  out.q[2] = q3;
  out.q[3] = q4;
  out.q[4] = q5;
  out.q[5] = q6;
  out.reach = hr;
  return out;
}

// ───────────── 시간의 모양 ─────────────
/** S(u) = v³(v(6v − 15) + 10), v = clamp01(u) */
export const S = (u: number): number => {
  const v = clamp(u, 0, 1);
  return v * v * v * (v * (6 * v - 15) + 10);
};
/** G(u) = sin²(πu) (0~1 밖은 0) */
export const G = (u: number): number => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2);
const KF = 1.299038105676658;
/** F(u) = 1.299 sin(πu) sin(2πu) (0~1 밖은 0). 처음과 끝의 값·빠르기가 0 */
export const F = (u: number): number => (u <= 0 || u >= 1 ? 0 : KF * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * u));

// ───────────── 0단계: 곧은 선과 일정한 방향 ─────────────
export const TOOL_Y = 0.56;
export const LIFT = 0.22;
export const LINE_A: readonly [number, number, number] = [0, TOOL_Y, 0.4];
export const LINE_B: readonly [number, number, number] = [0.8, TOOL_Y, 0.4];

/** 도구가 향하는 방향 d = normalize(0.42, −1, −0.30), 방향 행렬 R 의 열은 d, t, n */
export const R0: M3 = (() => {
  const n0 = Math.hypot(0.42, -1, -0.3);
  const d = [0.42 / n0, -1 / n0, -0.3 / n0];
  const k = d[2]!;
  const tr = [-k * d[0]!, -k * d[1]!, 1 - k * d[2]!];
  const tn = Math.hypot(tr[0]!, tr[1]!, tr[2]!);
  const t = [tr[0]! / tn, tr[1]! / tn, tr[2]! / tn];
  const n = [d[1]! * t[2]! - d[2]! * t[1]!, d[2]! * t[0]! - d[0]! * t[2]!, d[0]! * t[1]! - d[1]! * t[0]!];
  return [d[0]!, t[0]!, n[0]!, d[1]!, t[1]!, n[1]!, d[2]!, t[2]!, n[2]!];
})();

export interface Path {
  /** 선을 따라간 비율 */
  s: number;
  /** 끝의 높이에 더하는 값 */
  h: number;
}
export const newPath = (): Path => ({ s: 0, h: 0 });
/** c = 시각 mod 14 */
export function pathAt(c: number, o: Path): Path {
  if (c < 0.3) {
    o.s = 0;
    o.h = LIFT;
  } else if (c < 1.5) {
    o.s = 0;
    o.h = LIFT * (1 - S((c - 0.3) / 1.2));
  } else if (c < 6) {
    o.s = S((c - 1.5) / 4.5);
    o.h = 0;
  } else if (c < 7) {
    o.s = 1;
    o.h = LIFT * S(c - 6);
  } else if (c < 7.6) {
    o.s = 1;
    o.h = LIFT;
  } else if (c < 12.8) {
    o.s = 1 - S((c - 7.6) / 5.2);
    o.h = LIFT;
  } else {
    o.s = 0;
    o.h = LIFT;
  }
  return o;
}

const PT = newPath();
const IKO = newIk();
/** 0단계의 여섯 각: 매번 역계산(각을 서로 보간하지 않는다). 도구 끝은 o 에 */
export function pose0(t: number, q: number[], pt: Path = PT): number[] {
  const c = mod(t, PERIOD);
  pathAt(c, pt);
  const px = LINE_A[0] + (LINE_B[0] - LINE_A[0]) * pt.s;
  const py = LINE_A[1] + pt.h;
  const pz = LINE_A[2];
  ik(px, py, pz, R0, BASE0, IKO);
  for (let i = 0; i < 6; i++) q[i] = IKO.q[i]!;
  return q;
}

// ───────────── 1단계: 관절 하나씩 ─────────────
/** i = 0~5. 이 관절이 움직이는 구간의 비율 u (0~1 밖이면 쉬는 중) */
export const windowU = (c: number, i: number): number => (c - 0.1 - 2.3 * i) / 2.2;
export function pose1(t: number, q: number[]): number[] {
  const c = mod(t, PERIOD);
  for (let i = 0; i < 6; i++) q[i] = (H_DEG[i]! + A_DEG[i]! * G(windowU(c, i))) * DEG;
  return q;
}
/** 지금 움직이는 관절 번호(0~5). 모두 쉬면 −1 */
export function activeJoint(t: number): number {
  const c = mod(t, PERIOD);
  for (let i = 0; i < 6; i++) {
    const u = windowU(c, i);
    if (u > 0 && u < 1) return i;
  }
  return -1;
}

// ───────────── 2단계: 손목의 세 축 ─────────────
export const TWIST_RANGE: readonly [number, number] = [-60, 60];
export const BEND_RANGE: readonly [number, number] = [-75, 0];
export function pose2(t: number, q: number[]): number[] {
  const c = mod(t, PERIOD);
  for (let i = 0; i < 6; i++) q[i] = H_DEG[i]! * DEG;
  q[3] = (H_DEG[3]! + 50 * F((c - 0.3) / 4.2)) * DEG;
  q[4] = (H_DEG[4]! + 28 * F((c - 4.8) / 4.2)) * DEG;
  q[5] = (H_DEG[5]! + 70 * F((c - 9.3) / 4.2)) * DEG;
  return q;
}
/** 조작: 관절 각을 바로 정한다(역계산을 쓰지 않는다). 앞의 세 관절과 6번은 H */
export const ROLL_RANGE: readonly [number, number] = [-90, 90];
export function poseManual(twistDeg: number, bendDeg: number, q: number[], rollDeg = 0): number[] {
  for (let i = 0; i < 6; i++) q[i] = H_DEG[i]! * DEG;
  q[3] = twistDeg * DEG;
  q[4] = bendDeg * DEG;
  q[5] = rollDeg * DEG;
  return q;
}
