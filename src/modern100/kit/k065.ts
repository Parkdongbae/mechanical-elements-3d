// 065 두 바퀴로 서는 로봇 — 식과 표(three 를 쓰지 않는다). 설계표 docs/modern100-sheets/065.md
// 좌표: 앞 +x, 위 +y. 기울기 θ 는 위쪽이 +x 로 가면 +. 모터가 바퀴를 앞으로 돌리는 돌림힘 τ 도 앞으로 굴릴 때 +.
// 앞뒤의 식: (M+m)x″ + ml(θ″cosθ − θ′²sinθ) = τ/R · 몸통의 식: Jθ″ + ml x″ cosθ − mgl sinθ = −τ
// 두 식에서 τ 를 없앤 관계: A x″ + B θ″ − mlRθ′² sinθ = mgl sinθ (A = (M+m)R + ml cosθ, B = J + mlR cosθ)
export const T = 15;
export const HALF = 7.5;
export const MB = 1; // 몸의 질량 m
export const MW = 0.4; // 두 바퀴와 회전 관성을 합쳐 앞뒤로 움직일 때 더해지는 값 M
export const LC = 0.85; // 축에서 무게 중심까지 l
export const IC = 0.24; // 무게 중심 둘레의 관성 I
export const G = 2.72; // 느리게 보이는 화면의 중력
export const R = 0.36; // 바퀴 축에서 바닥까지
export const J = IC + MB * LC * LC;
export const DEG = Math.PI / 180;
const MGL = MB * G * LC;
const MLR = MB * LC * R;

/** 0~1 로 자른 5차 매끈 계단 Q(u) = u³(10 − 15u + 6u²) */
export const Q = (u: number): number => {
  const w = u <= 0 ? 0 : u >= 1 ? 1 : u;
  return w * w * w * (10 - 15 * w + 6 * w * w);
};
/** Q 의 1·2 차 미분(0~1 밖에서는 0) */
export const Q1 = (u: number): number => (u <= 0 || u >= 1 ? 0 : 30 * u * u * (1 - u) * (1 - u));
export const Q2 = (u: number): number => (u <= 0 || u >= 1 ? 0 : 60 * u * (1 - u) * (1 - 2 * u));

export const mod15 = (t: number): number => ((t % T) + T) % T;

// ───────────── 달리고 멈추는 표(0·2 단계) ─────────────
const AMP = 13 * DEG;
const F0 = (y: number): number => Q(y / 0.9) - Q((y - 1.3) / 0.9);
const F1 = (y: number): number => (Q1(y / 0.9) - Q1((y - 1.3) / 0.9)) / 0.9;
const F2 = (y: number): number => (Q2(y / 0.9) - Q2((y - 1.3) / 0.9)) / 0.81;
/** 첫 절반 s 초의 θ·θ′·θ″ (앞쪽 기울기가 +) */
export const thRun = (s: number): [number, number, number] => [
  AMP * (F0(s - 0.6) - F0(s - 3.8)),
  AMP * (F1(s - 0.6) - F1(s - 3.8)),
  AMP * (F2(s - 0.6) - F2(s - 3.8))
];
/** 합친 관계에서 바로 구한 x″ */
export const xddOf = (th: number, om: number, al: number): number => {
  const sn = Math.sin(th);
  const cs = Math.cos(th);
  const A = (MW + MB) * R + MB * LC * cs;
  const B = J + MLR * cs;
  return (MGL * sn + MLR * om * om * sn - B * al) / A;
};
/** 모터가 바퀴에 주는 돌림힘 τ = mgl sinθ − Jθ″ − ml x″ cosθ */
export const tauOf = (th: number, al: number, xdd: number): number => MGL * Math.sin(th) - J * al - MB * LC * xdd * Math.cos(th);

const DT = 0.0025;
const NRUN = 3000; // 7.5 / 0.0025
export const runX = new Float64Array(NRUN + 1);
export const runV = new Float64Array(NRUN + 1);
{
  const acc = (s: number): number => {
    const [th, om, al] = thRun(s);
    return xddOf(th, om, al);
  };
  let X = 0;
  let V = 0;
  for (let i = 0; i < NRUN; i++) {
    const s = i * DT;
    const a1 = acc(s);
    const a2 = acc(s + DT / 2);
    const a3 = acc(s + DT);
    runX[i] = X;
    runV[i] = V;
    const Xn = X + DT * V + (DT * DT * (a1 + 2 * a2)) / 6;
    const Vn = V + (DT * (a1 + 4 * a2 + a3)) / 6;
    X = Xn;
    V = Vn;
  }
  runX[NRUN] = X;
  runV[NRUN] = V;
}
/** 한 번 앞으로 갈 때의 끝 거리 */
export const D = runX[NRUN]!;

export interface Pose {
  /** 앞쪽 절반 0 / 뒤쪽 절반 1 */
  half: number;
  /** 절반 안의 시각 */
  s: number;
  sg: number;
  x: number;
  v: number;
  th: number;
  tau: number;
  /** 손의 힘(1 단계) */
  F: number;
  hand: boolean;
}
export const newPose = (): Pose => ({ half: 0, s: 0, sg: 1, x: 0, v: 0, th: 0, tau: 0, F: 0, hand: false });

/** 0·2 단계의 자세. c = 0~15 */
export function runPose(c: number, o: Pose): void {
  const half = c >= HALF ? 1 : 0;
  const s = Math.min(HALF - 1e-9, c - HALF * half);
  const sg = half === 1 ? -1 : 1;
  const u = s / DT;
  const i = Math.min(NRUN - 1, Math.floor(u));
  const f = u - i;
  const X = runX[i]! + (runX[i + 1]! - runX[i]!) * f;
  const V = runV[i]! + (runV[i + 1]! - runV[i]!) * f;
  const [th, om, al] = thRun(s);
  const xdd = xddOf(th, om, al);
  o.half = half;
  o.s = s;
  o.sg = sg;
  o.x = sg * (X - D / 2);
  o.v = sg * V;
  o.th = sg * th;
  o.tau = sg * tauOf(th, al, xdd);
  o.F = 0;
  o.hand = false;
}

// ───────────── 기울였다 놓는 표(1 단계) ─────────────
const KP = 6.2;
const KD = 4.2;
const KX = 1.85;
const KV = 3.2;
const NBAL = 551;
const BT0 = 2.0;
/** 0.01 초마다: θ, θ′, x, v, τ */
export const balTab = new Float64Array(NBAL * 5);
{
  const tauFb = (y: number[]): number => KP * y[0]! + KD * y[1]! + KX * y[2]! + KV * y[3]!;
  const deriv = (y: number[], d: number[]): void => {
    const th = y[0]!;
    const om = y[1]!;
    const tau = tauFb(y);
    const a = MW + MB;
    const b = MB * LC * Math.cos(th);
    const det = a * J - b * b;
    const f1 = tau / R + MB * LC * om * om * Math.sin(th);
    const f2 = MGL * Math.sin(th) - tau;
    d[0] = om;
    d[1] = (a * f2 - b * f1) / det;
    d[2] = y[3]!;
    d[3] = (f1 * J - b * f2) / det;
  };
  let y = [9 * DEG, 0, 0, 0];
  const k1 = [0, 0, 0, 0];
  const k2 = [0, 0, 0, 0];
  const k3 = [0, 0, 0, 0];
  const k4 = [0, 0, 0, 0];
  const tmp = [0, 0, 0, 0];
  for (let n = 0; n < NBAL; n++) {
    balTab[n * 5] = y[0]!;
    balTab[n * 5 + 1] = y[1]!;
    balTab[n * 5 + 2] = y[2]!;
    balTab[n * 5 + 3] = y[3]!;
    balTab[n * 5 + 4] = tauFb(y);
    if (n === NBAL - 1) break;
    for (let q = 0; q < 4; q++) {
      deriv(y, k1);
      for (let j = 0; j < 4; j++) tmp[j] = y[j]! + (DT / 2) * k1[j]!;
      deriv(tmp, k2);
      for (let j = 0; j < 4; j++) tmp[j] = y[j]! + (DT / 2) * k2[j]!;
      deriv(tmp, k3);
      for (let j = 0; j < 4; j++) tmp[j] = y[j]! + DT * k3[j]!;
      deriv(tmp, k4);
      y = y.map((v, j) => v + (DT / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    }
  }
}

/** 1 단계의 자세. c = 0~15 */
export function balPose(c: number, o: Pose): void {
  const half = c >= HALF ? 1 : 0;
  const s = Math.min(HALF - 1e-9, c - HALF * half);
  const sg = half === 1 ? -1 : 1;
  let th: number;
  let x = 0;
  let v = 0;
  let tau = 0;
  if (s < BT0) {
    th = 9 * DEG * Q(s - 0.5);
  } else {
    const u = (s - BT0) / 0.01;
    const i = Math.min(NBAL - 2, Math.floor(u));
    const f = u - i;
    const at = (k: number): number => balTab[i * 5 + k]! + (balTab[(i + 1) * 5 + k]! - balTab[i * 5 + k]!) * f;
    th = at(0);
    x = at(2);
    v = at(3);
    tau = at(4);
    // 마지막 1 초의 작은 나머지를 0 으로 잇는 화면 처리(운동식 검산에는 넣지 않는다)
    const fade = s >= 7.3 ? 0 : s > 6.3 ? 1 - Q(s - 6.3) : 1;
    th *= fade;
    x *= fade;
  }
  const F1 = (-MGL * Math.sin(th)) / (R + 1.35 * Math.cos(th));
  o.half = half;
  o.s = s;
  o.sg = sg;
  o.x = sg * x;
  o.v = sg * v;
  o.th = sg * th;
  o.tau = sg * tau;
  o.F = sg * F1;
  o.hand = s < BT0 && Math.abs(F1) > 0.04;
}

// ───────────── 조작: 가고 싶은 빠르기를 따라가는 같은 되먹임 ─────────────
// 위의 두 운동식과 1 단계의 되먹임 식(KP·KD·KX·KV)을 그대로 쓴다. 달라지는 것은 두 가지뿐이다.
// ① 되먹임이 0 이 아니라 가고 싶은 빠르기를 따라가는 기준(위치 xr, 빠르기 vr)과의 차이를 줄인다: τ = KP θ + KD θ′ + KX (x − xr) + KV (v − vr)
// ② 손가락이 몸통의 높이 PUSH_H 에서 수평으로 미는 힘 F 를 두 식에 더한다(앞뒤: + F, 몸통: + F·PUSH_H·cosθ)
export const VMAX = 0.5; // 조작 100% 의 빠르기(화면의 1초에 가는 거리)
const WR = 1.3; // 가고 싶은 빠르기가 부드럽게 바뀌는 정도(임계 감쇠의 고유 각진동수)
export const PUSH_T = 0.3; // 손가락이 미는 시간
export const PUSH_F = 1.0;// 손가락 힘의 최댓값(반 사인 모양)
export const PUSH_H = 1.62; // 바퀴 축에서 미는 곳까지의 높이(무거운 짐의 뒷면)

export interface Man {
  /** 조작이 흐른 시간(밀기 시각의 기준) */
  t: number;
  th: number;
  om: number;
  x: number;
  v: number;
  /** 기준 위치·빠르기·빠르기의 변화율(가고 싶은 빠르기 vc 를 부드럽게 따라감) */
  xr: number;
  vr: number;
  ar: number;
  /** 가고 싶은 빠르기 */
  vc: number;
  /** 마지막으로 민 시각(없으면 아주 먼 과거) */
  pt: number;
  /** 지금의 모터 돌림힘 τ 와 손가락의 힘 */
  tau: number;
  F: number;
}
export const newMan = (): Man => ({ t: 0, th: 0, om: 0, x: 0, v: 0, xr: 0, vr: 0, ar: 0, vc: 0, pt: -1e9, tau: 0, F: 0 });
/** 지금 자세(θ, θ′, x, v)에서 조작을 시작한다. 기준은 지금의 자리와 빠르기에서 시작해 튀지 않는다 */
export function startMan(m: Man, th: number, om: number, x: number, v: number): void {
  m.t = 0;
  m.th = th;
  m.om = om;
  m.x = x;
  m.v = v;
  m.xr = x;
  m.vr = v;
  m.ar = 0;
  m.pt = -1e9;
  m.tau = KP * th + KD * om;
  m.F = 0;
}
export const PUSH_GAP = 0.8; // 이 시간 안에 또 누르면 손가락이 아직 떨어지는 중이라 받지 않는다(연달아 눌러 넘어지는 일을 막는다)
/** 지금 시각에 밀기를 시작한다. 받으면 true */
export function tryPush(m: Man): boolean {
  if (m.t - m.pt < PUSH_GAP) return false;
  m.pt = m.t;
  return true;
}
/** 손가락의 힘: 시각 t 에서 PUSH_T 동안 반 사인 모양 */
export const pushForce = (m: Man, t: number): number => {
  const s = t - m.pt;
  return s < 0 || s > PUSH_T ? 0 : PUSH_F * Math.sin((Math.PI * s) / PUSH_T);
};
const manY = [0, 0, 0, 0, 0, 0, 0];
const manK1 = [0, 0, 0, 0, 0, 0, 0];
const manK2 = [0, 0, 0, 0, 0, 0, 0];
const manK3 = [0, 0, 0, 0, 0, 0, 0];
const manK4 = [0, 0, 0, 0, 0, 0, 0];
const manT = [0, 0, 0, 0, 0, 0, 0];
const manDeriv = (y: number[], vc: number, F: number, d: number[]): number => {
  const th = y[0]!;
  const om = y[1]!;
  const tau = KP * th + KD * om + KX * (y[2]! - y[4]!) + KV * (y[3]! - y[5]!);
  const a = MW + MB;
  const b = MB * LC * Math.cos(th);
  const det = a * J - b * b;
  const f1 = tau / R + MB * LC * om * om * Math.sin(th) + F;
  const f2 = MGL * Math.sin(th) - tau + F * PUSH_H * Math.cos(th);
  d[0] = om;
  d[1] = (a * f2 - b * f1) / det;
  d[2] = y[3]!;
  d[3] = (f1 * J - b * f2) / det;
  d[4] = y[5]!;
  d[5] = y[6]!;
  d[6] = WR * WR * (vc - y[5]!) - 2 * WR * y[6]!;
  return tau;
};
/** h 초 나아간다(4차 룽게–쿠타) */
export function stepMan(m: Man, h: number): void {
  const y = manY;
  y[0] = m.th;
  y[1] = m.om;
  y[2] = m.x;
  y[3] = m.v;
  y[4] = m.xr;
  y[5] = m.vr;
  y[6] = m.ar;
  const F0 = pushForce(m, m.t);
  const Fm = pushForce(m, m.t + h / 2);
  const F1 = pushForce(m, m.t + h);
  manDeriv(y, m.vc, F0, manK1);
  for (let j = 0; j < 7; j++) manT[j] = y[j]! + (h / 2) * manK1[j]!;
  manDeriv(manT, m.vc, Fm, manK2);
  for (let j = 0; j < 7; j++) manT[j] = y[j]! + (h / 2) * manK2[j]!;
  manDeriv(manT, m.vc, Fm, manK3);
  for (let j = 0; j < 7; j++) manT[j] = y[j]! + h * manK3[j]!;
  manDeriv(manT, m.vc, F1, manK4);
  m.th = y[0]! + (h / 6) * (manK1[0]! + 2 * manK2[0]! + 2 * manK3[0]! + manK4[0]!);
  m.om = y[1]! + (h / 6) * (manK1[1]! + 2 * manK2[1]! + 2 * manK3[1]! + manK4[1]!);
  m.x = y[2]! + (h / 6) * (manK1[2]! + 2 * manK2[2]! + 2 * manK3[2]! + manK4[2]!);
  m.v = y[3]! + (h / 6) * (manK1[3]! + 2 * manK2[3]! + 2 * manK3[3]! + manK4[3]!);
  m.xr = y[4]! + (h / 6) * (manK1[4]! + 2 * manK2[4]! + 2 * manK3[4]! + manK4[4]!);
  m.vr = y[5]! + (h / 6) * (manK1[5]! + 2 * manK2[5]! + 2 * manK3[5]! + manK4[5]!);
  m.ar = y[6]! + (h / 6) * (manK1[6]! + 2 * manK2[6]! + 2 * manK3[6]! + manK4[6]!);
  m.t += h;
  m.F = pushForce(m, m.t);
  m.tau = KP * m.th + KD * m.om + KX * (m.x - m.xr) + KV * (m.v - m.vr);
}
