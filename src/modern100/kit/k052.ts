// 052 드론의 네 날개 — 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다). 설계표 docs/modern100-sheets/052.md
// 좌표: 드론의 앞 +x, 위 +y, 오른쪽 +z. 위에서 보아 반시계 방향의 회전이 rotation.y 의 +. 앞쪽이 내려가는 각 p 가 +.
// drone 그룹: 위치 (X, 1.35, 0), rotation.y = ψ → 그 속의 그룹 rotation.z = −p. 차례를 바꾸지 않는다.
export const DEG = Math.PI / 180;
export const PERIOD = 15;
export const HALF = 7.5;
export const TILT_Y = 1.35;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const cl = (u: number): number => Math.min(1, Math.max(0, u));

// ───────────── 네 날개의 자리와 방향 ─────────────
/** 앞(+1)·뒤(−1) */
export const FX: readonly number[] = [1, 1, -1, -1];
/** 반시계(+1)·시계(−1) 방향으로 도는 날개 */
export const SG: readonly number[] = [-1, 1, 1, -1];
export const MX: readonly number[] = [0.62, 0.62, -0.62, -0.62];
export const MZ: readonly number[] = [-0.62, 0.62, -0.62, 0.62];

// ───────────── 부드러운 식 ─────────────
const Q1 = (u: number): number => (u <= 0 || u >= 1 ? 0 : 30 * u * u * (1 - u) * (1 - u));
const IQ = (u: number): number => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u * u * (2.5 - 3 * u + u * u));
export type Prof = (x: number, d: number, k: number) => number;
/** d초 동안 빨라지고 k초 동안 그대로 가다가 d초 동안 느려지며 0 에서 1 로 간다 */
export const A: Prof = (x, d, k) => (d * (IQ(x / d) - IQ((x - d - k) / d))) / (d + k);
/** A 를 두 번 미분한 값 */
export const AA: Prof = (x, d, k) => (Q1(x / d) - Q1((x - d - k) / d)) / (d * (d + k));

export const P1 = 16 * DEG;
/** 가속하려고 앞으로 기울고(P1), 머물고, 반대로 기울어(−P2) 멈춘 뒤 수평이 된다. f = A 이면 각, AA 이면 각의 두 번 미분 */
export function tilt(x: number, P2: number, h: number, f: Prof): number {
  return P1 * f(x, 0.65, 0.2) - (P1 + P2) * f(x - 1.5 - h, 0.8, 0.2) + P2 * f(x - 3.3 - 2 * h, 0.65, 0.2);
}

// ───────────── 이동: v′ = 1.6·tan p − 0.25·v ─────────────
export const DT = 0.0025;
export interface Track {
  h: number;
  P2: number;
  /** 한 번 가는 거리 */
  D: number;
  /** 한 번 가는 시간 */
  LT: number;
  n: number;
  /** i·DT 초까지 간 거리 */
  XT: Float64Array;
}
function run(h: number, P2: number, XT: Float64Array | null): { v: number; X: number } {
  const n = Math.round((4.8 + 2 * h) / DT);
  const acc = (t: number, v: number): number => 1.6 * Math.tan(tilt(t, P2, h, A)) - 0.25 * v;
  let v = 0;
  let X = 0;
  if (XT) XT[0] = 0;
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    const k1 = acc(t, v);
    const k2 = acc(t + DT / 2, v + (DT / 2) * k1);
    const k3 = acc(t + DT / 2, v + (DT / 2) * k2);
    const k4 = acc(t + DT, v + DT * k3);
    const vn = v + (DT / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    X += (DT * (v + vn)) / 2;
    v = vn;
    if (XT) XT[i + 1] = X;
  }
  return { v, X };
}
/** 끝의 v 가 0 이 되도록 P2 를 0~25° 사이에서 70번 반으로 나눠 찾는다 */
export function makeTrack(h: number): Track {
  let lo = 0;
  let hi = 25 * DEG;
  for (let k = 0; k < 70; k++) {
    const mid = (lo + hi) / 2;
    if (run(h, mid, null).v > 0) lo = mid;
    else hi = mid;
  }
  const P2 = (lo + hi) / 2;
  const n = Math.round((4.8 + 2 * h) / DT);
  const XT = new Float64Array(n + 1);
  const r = run(h, P2, XT);
  return { h, P2, D: r.X, LT: 4.8 + 2 * h, n, XT };
}
export const TRACK0 = makeTrack(0.1);
export const TRACK2 = makeTrack(0.5);
/** 시작 x 초 뒤에 간 거리(표를 선형으로 잇는다). 0 앞은 0, 끝 뒤는 D */
export function xt(tr: Track, x: number): number {
  if (x <= 0) return 0;
  if (x >= tr.LT) return tr.D;
  const f = x / DT;
  const i = Math.min(tr.n - 1, Math.floor(f));
  return tr.XT[i]! + (tr.XT[i + 1]! - tr.XT[i]!) * (f - i);
}

// ───────────── 단계의 움직임(T = 15초) ─────────────
export interface Pose {
  /** 몸통의 가로 자리 */
  X: number;
  /** 앞쪽이 내려가는 각(rad)과 그 두 번 미분 */
  p: number;
  pdd: number;
  /** 위에서 보아 반시계로 돈 각(rad)과 그 두 번 미분 */
  psi: number;
  psidd: number;
  half: number;
  /** 반 주기 안의 시각 */
  x: number;
}
export const newPose = (): Pose => ({ X: 0, p: 0, pdd: 0, psi: 0, psidd: 0, half: 0, x: 0 });

/** stage 0 = 앞으로 간 뒤 반 바퀴 돌고 다시 앞으로, 1 = 제자리 돌기, 2 = 돌지 않고 앞으로 갔다가 뒤로. c 는 0~15 */
export function pose(stage: number, c: number, o: Pose): Pose {
  if (stage === 1) {
    o.half = 0;
    o.x = c;
    o.X = 0;
    o.p = 0;
    o.pdd = 0;
    o.psi = Math.PI * (A(c - 2.2, 1.1, 0.7) - A(c - 8.8, 1.1, 0.7));
    o.psidd = Math.PI * (AA(c - 2.2, 1.1, 0.7) - AA(c - 8.8, 1.1, 0.7));
    return o;
  }
  const half = c >= HALF ? 1 : 0;
  const x0 = c - HALF * half;
  o.half = half;
  if (stage === 0) {
    const tr = TRACK0;
    o.x = x0;
    o.p = tilt(x0, tr.P2, 0.1, A);
    o.pdd = tilt(x0, tr.P2, 0.1, AA);
    const d = xt(tr, x0);
    o.X = half === 0 ? -tr.D / 2 + d : tr.D / 2 - d;
    o.psi = Math.PI * (half + A(x0 - 5, 1.0, 0.5));
    o.psidd = Math.PI * AA(x0 - 5, 1.0, 0.5);
    return o;
  }
  const tr = TRACK2;
  const x = x0 - 0.6;
  const sg = half === 0 ? 1 : -1;
  o.x = x;
  o.p = sg * tilt(x, tr.P2, 0.5, A);
  o.pdd = sg * tilt(x, tr.P2, 0.5, AA);
  const d = xt(tr, x);
  o.X = half === 0 ? -tr.D / 2 + d : tr.D / 2 - d;
  o.psi = 0;
  o.psidd = 0;
  return o;
}

// ───────────── 네 빠르기(떠 있을 때의 한 날개 힘 = 1, 무게 = 4) ─────────────
/** q_i = b − fx_i·e − s_i·δ (b = 1/cos p, e = 0.25·p″, δ = 0.062·ψ″), w_i = √q_i */
export function speeds(o: Pose, q: Float64Array, w: Float64Array): void {
  const b = 1 / Math.cos(o.p);
  const e = 0.25 * o.pdd;
  const dl = 0.062 * o.psidd;
  for (let i = 0; i < 4; i++) {
    const v = b - FX[i]! * e - SG[i]! * dl;
    q[i] = v;
    w[i] = Math.sqrt(v);
  }
}

/** 날개의 각: 단계마다 w_i 의 표(0.01초, 1500칸)를 사다리꼴로 더해 15초에 정확히 15바퀴 */
export const NW = 1500;
function buildW(st: number): Float64Array[] {
  const arr: Float64Array[] = [0, 1, 2, 3].map(() => new Float64Array(NW + 1));
  const o = newPose();
  const q = new Float64Array(4);
  const w = new Float64Array(4);
  const prev = new Float64Array(4);
  for (let n = 0; n <= NW; n++) {
    pose(st, n * 0.01, o);
    speeds(o, q, w);
    for (let i = 0; i < 4; i++) {
      if (n > 0) arr[i]![n] = arr[i]![n - 1]! + 0.005 * (prev[i]! + w[i]!);
      prev[i] = w[i]!;
    }
  }
  return arr;
}
export const WT: Float64Array[][] = [buildW(0), buildW(1), buildW(2)];
export function rotorAngle(st: number, i: number, c: number): number {
  const T = WT[st]![i]!;
  const f = c * 100;
  const k = Math.min(NW - 1, Math.max(0, Math.floor(f)));
  const W = T[k]! + (T[k + 1]! - T[k]!) * (f - k);
  return (SG[i]! * 2 * Math.PI * 15 * W) / T[NW]!;
}

// ───────────── 좌표 ─────────────
/** 기울기 그룹의 로컬 점 → 세계(바깥 그룹 ψ, 안쪽 그룹 −p, 위치 (X, 1.35, 0)) */
export function toWorld(lx: number, ly: number, lz: number, X: number, psi: number, p: number, out: number[]): void {
  const cp = Math.cos(p);
  const sp = Math.sin(p);
  const x1 = lx * cp + ly * sp;
  const y1 = -lx * sp + ly * cp;
  const cs = Math.cos(psi);
  const ss = Math.sin(psi);
  out[0] = X + x1 * cs + lz * ss;
  out[1] = TILT_Y + y1;
  out[2] = -x1 * ss + lz * cs;
}

export const sgn = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0);
