// 098 공 던지는 기계 — 닫힌 식 상수와 공의 한 번 던지는 길. 좌표는 물림 자리(세계 −1.05, 1.75, 0)에서 잰 값.
// 설계표 docs/modern100-sheets/098.md 의 식을 그대로 옮겼다. three 를 쓰지 않는다.

/** 경사각 A = 35° */
export const A = (35 * Math.PI) / 180;
export const G = 1.1; // 중력(모형)
export const R = 0.42; // 바퀴 반지름
export const B = 0.1; // 공 반지름
export const WY = 0.505; // 위아래 바퀴 중심 y(물림 점 기준)
export const RZ = 0.085; // 레일 중심 z
export const RC = 0.112; // 공 중심-레일 중심 거리(늘 닿음)
export const YR = Math.sqrt(RC * RC - RZ * RZ); // 레일이 공 중심 아래로 내려간 높이 0.0729315
export const LR = (B * YR) / RC; // 공의 구르는 반지름 0.0651174
export const KF = 1 / (1 + 0.4 * (B / LR) ** 2); // 굴림 비율 0.5145793
export const OM0 = (2 * Math.PI * 14.8) / 15;
export const V = R * OM0; // 기준 테두리 빠르기 2.6037520
export const X0 = Math.sqrt((R + B) ** 2 - WY * WY); // 물리는 거리 0.1239960
export const ACCEL = KF * G * Math.sin(A); // 경사 가속 0.324666
export const V1 = Math.sqrt(ACCEL); // 경사 끝 빠르기 0.569794
export const P1Y = 0.35 * (1 - Math.cos(A)); // 둥근 길 끝의 y 0.063297
export const V0 = Math.sqrt(V1 * V1 + 2 * KF * G * P1Y); // 둥근 길 끝 빠르기 0.629541
export const T0 = 0.4;
export const T1 = T0 + Math.sqrt(1 / ACCEL);
export const T2 = T1 + (0.7 * A) / (V1 + V0);
export const T3 = T2 + (0.25 - X0) / V0;
export const DN = (2 * X0) / (V0 + V);
export const T4 = T3 + DN;
export const T5 = T4 + X0 / V;
export const T6 = T5 + (2.85 - X0) / V;
export const TB = 0.09; // 받이 판에 눌리는 시간
export const MB = (V * TB) / 2; // 최대 눌림 0.117169
export const P0X = -0.25 - 0.35 * Math.sin(A) - 0.5 * Math.cos(A); // 경사 시작 p₀
export const P0Y = P1Y + 0.5 * Math.sin(A);
export const AUTOQ = [0, 40, -40]; // 자동 q 차례
export const BASE = [0, 20, 180]; // 사이클별 바퀴 각 더하기(15초 끝에서 0)
/** 단계별 바퀴 각 배율(공과 함께 느려진다) */
export const SLOW = [1, 1 / 14.8, 1 / 3.7];

/** 0~1로 자른 매끈 이음 S(u)=u²(3−2u) */
export function SQ(x: number): number {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}
/** J 의 누적용: x≤0은 0, 0~1은 x³−x⁴/2, x≥1은 x−1/2 */
export function IQ(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return x - 0.5;
  const x2 = x * x;
  return x2 * x - (x2 * x2) / 2;
}

/** 공의 한 자리. x·y는 물림 점 기준, r은 z축 회전각. 새 객체를 만들지 않게 out 에 써 넣는다 */
export interface BallPose {
  x: number;
  y: number;
  r: number;
}

/** 시각 τ(초다)와 공의 q 만으로 공의 자리를 계산한다 */
export function ballAt(tau: number, q: number, out: BallPose): BallPose {
  const w = (-q * V) / (200 * B); // 공의 z축 회전 빠르기
  if (tau < T0) {
    out.x = P0X;
    out.y = P0Y;
    out.r = 0;
    return out;
  }
  if (tau < T1) {
    const d = (ACCEL * (tau - T0) * (tau - T0)) / 2;
    out.x = P0X + d * Math.cos(A);
    out.y = P0Y - d * Math.sin(A);
    out.r = -d / LR;
    return out;
  }
  if (tau < T2) {
    const dt = (2 * 0.35 * A) / (V1 + V0);
    const u = tau - T1;
    const d = V1 * u + ((V0 - V1) * u * u) / (2 * dt);
    const a1 = A - d / 0.35;
    out.x = -0.25 - 0.35 * Math.sin(a1);
    out.y = 0.35 * (1 - Math.cos(a1));
    out.r = -(0.5 + d) / LR;
    return out;
  }
  if (tau < T3) {
    const u = tau - T2;
    out.x = -0.25 + V0 * u;
    out.y = 0;
    out.r = -(0.5 + 0.35 * A + V0 * u) / LR;
    return out;
  }
  const q3 = -(0.5 + 0.35 * A + V0 * (T3 - T2)) / LR;
  if (tau < T4) {
    const u = tau - T3;
    out.x = -X0 + V0 * u + ((V - V0) * u * u) / (2 * DN);
    out.y = 0;
    out.r = q3 + (-V0 / LR) * u + ((w + V0 / LR) * u * u) / (2 * DN);
    return out;
  }
  const q4 = q3 + (-V0 / LR) * DN + ((w + V0 / LR) * DN) / 2;
  if (tau < T5) {
    out.x = V * (tau - T4);
    out.y = 0;
    out.r = q4 + w * (tau - T4);
    return out;
  }
  const ay = -G * (1 + q / 80);
  if (tau < T6) {
    const u = tau - T5;
    out.x = V * (tau - T4);
    out.y = (ay * u * u) / 2;
    out.r = q4 + w * (tau - T4);
    return out;
  }
  // 받이 판: 0.09초 눌렸다가 0.4초에 돌아오며 공을 뒤로 민다
  const u = tau - T6;
  const f = T6 - T5;
  const y6 = (ay * f * f) / 2;
  const v6 = ay * f;
  const tf = (v6 + Math.sqrt(v6 * v6 + 2 * G * (y6 + 1.05))) / G;
  const u1 = Math.min(u, tf);
  out.y = y6 + v6 * u1 - (G * u1 * u1) / 2;
  const u2 = Math.min(u, 0.4);
  out.r = q4 + w * (T6 - T4) + w * (u2 - (u2 * u2) / 0.8);
  out.x = u < TB ? 2.85 + V * u - (V * u * u) / (2 * TB) : 2.85 + MB * (1 - SQ((u - TB) / 0.4));
  return out;
}

/** 단계별 공 식에 넣는 τ (같은 장면을 느리게 본다) */
export function tauAt(stage: number, u: number): number {
  if (stage === 1) return T3 - 0.1 + u / 14.8;
  if (stage === 2) return T3 - 0.05 + u / 3.7;
  return u;
}

/** 공이 다음 공으로 바뀔 때의 보임·크기 0~1 */
export function visAt(stage: number, u: number): number {
  const k = stage === 0 ? 0.25 : stage === 1 ? 0.5 : 0.15;
  const e = stage === 2 ? 4.75 : 4.7;
  const ed = stage === 1 ? 0.3 : 0.25;
  return SQ(u / k) * (1 - SQ((u - e) / ed));
}

/** 바퀴 각에 들어가는 I. 자동: base+J(u), 조작: q·c */
export function wheelI(c: number, u: number, n: number, manual: boolean, q: number): number {
  if (manual) return q * c;
  return BASE[n]! + AUTOQ[n]! * u + (AUTOQ[(n + 1) % 3]! - AUTOQ[n]!) * IQ(u - 4);
}

/** 바퀴가 실제로 쓰는 q(메모용): dJ/du */
export function wheelQ(u: number, n: number, manual: boolean, q: number): number {
  if (manual) return q;
  const x = u - 4;
  const d = x <= 0 || x >= 1 ? (x >= 1 ? 1 : 0) : 3 * x * x - 2 * x * x * x;
  return AUTOQ[n]! + (AUTOQ[(n + 1) % 3]! - AUTOQ[n]!) * d;
}

/** 눌린 공의 세로 반지름 h. 두 바퀴 어느 쪽도 뚫지 않는 가장 큰 h를 1° 검사·이분법 40번으로 찾는다 */
function ellipseClears(x: number, h: number): boolean {
  const e = B * Math.sqrt(B / h);
  const lim = (R + 1e-5) ** 2;
  for (let i = 0; i < 360; i++) {
    const th = (i * Math.PI) / 180;
    const px = x + e * Math.cos(th);
    const py = h * Math.sin(th);
    if (px * px + (py - WY) ** 2 < lim || px * px + (py + WY) ** 2 < lim) return false;
  }
  return true;
}

const SQN = 101;
const sqTable = new Float64Array(SQN);
for (let i = 0; i < SQN; i++) {
  const x = (X0 * i) / (SQN - 1);
  let lo = 0.05;
  let hi = 0.1;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (ellipseClears(x, mid)) lo = mid;
    else hi = mid;
  }
  sqTable[i] = lo;
}

/** 눌린 공의 세로 반지름 h(|x|≥X0 이면 B). 101칸 표를 이웃 값 사이에서 잇는다 */
export function squashH(x: number): number {
  const ax = Math.abs(x);
  if (ax >= X0) return B;
  const f = (ax / X0) * (SQN - 1);
  const i = Math.min(SQN - 2, Math.floor(f));
  return sqTable[i]! + (sqTable[i + 1]! - sqTable[i]!) * (f - i);
}

/** 날아가는 동안의 위아래 가속(공기 힘을 모형으로 넣음) */
export function ayOf(q: number): number {
  return -G * (1 + q / 80);
}

/** 비행 길의 y(x는 물림 점 기준). 중력이 없으면 0 */
export function flightY(x: number, ay: number): number {
  return (ay * (x - X0) * (x - X0)) / (2 * V * V);
}

/** 레일 중심 길의 점들(물림 점 기준 x·y): 경사 20 + 둥근 길 24 + 평평한 길 4 */
export function railPts(): [number, number][] {
  const pts: [number, number][] = [];
  const ns = Math.sin(A);
  const nc = Math.cos(A);
  const first: [number, number] = [P0X - 0.12 * nc - YR * ns, P0Y + 0.12 * ns - YR * nc];
  pts.push(first);
  for (let i = 1; i <= 19; i++) {
    const t = i / 19;
    pts.push([first[0] + (P0X - YR * ns - first[0]) * t, first[1] + (P0Y - YR * nc - first[1]) * t]);
  }
  for (let i = 1; i <= 24; i++) {
    const a = A * (1 - i / 24);
    pts.push([-0.25 - (0.35 + YR) * Math.sin(a), 0.35 - (0.35 + YR) * Math.cos(a)]);
  }
  for (let i = 1; i <= 4; i++) {
    pts.push([-0.25 + (X0 - 0.25) * (i / 4), -YR]);
  }
  return pts;
}
