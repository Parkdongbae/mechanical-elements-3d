// 064 옆으로도 가는 바퀴 — 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다). 설계표 docs/modern100-sheets/064.md
// 좌표: 차의 앞 +x, 위 +y, 오른쪽 +z. 위에서 보아 반시계 방향이 rotation.y 의 +. 바퀴 i = 0 앞왼 · 1 앞오 · 2 뒤왼 · 3 뒤오.
// 바퀴가 앞으로 구르는 각 φ 는 spin.rotation.z = −φ 로 쓴다. 롤러 j 의 바퀴 로컬 각 β_j = 2τj 는 바퀴의 바닥 쪽에서 +x 쪽으로 잰다.
export const PI = Math.PI;
export const DEG = PI / 180;
export const PERIOD = 14.4;
export const HALF = 7.2;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

// ───────────── 바퀴 배치 ─────────────
export const R = 0.32;
export const YF = 0.2;
export const WY = 0.52;
export const AX = 0.58;
export const BZ = 0.56;
/** 롤러 축의 기운 방향 (1, σ)/√2 에서의 σ: 앞왼 +1 · 앞오 −1 · 뒤왼 −1 · 뒤오 +1 */
export const SG: readonly number[] = [1, -1, -1, 1];
export const WX: readonly number[] = [AX, AX, -AX, -AX];
export const WZ: readonly number[] = [-BZ, BZ, -BZ, BZ];
export const NR = 10;
/** τ = π/N = 18° */
export const TAU = PI / NR;
export const RC = 0.2672;
/** 옆판 팔이 가리키는 방향: 핀이 옆판의 가운데 면(|z| 0.139)을 지나는 자리 */
export const ARM_ANG = 27.484 * DEG;
export const PLATE_Z0 = 0.128;
export const PLATE_Z1 = 0.15;
export const PIN_R = 0.01;
export const PIN_Z = 0.145;

/** 바퀴의 빠르기 u_i = vx + σ·vz + (Z − σX)·w (몸통 좌표). 바퀴의 둘레 빠르기 R·φ′ */
export const uOf = (i: number, a: number, b: number, w: number): number => a + SG[i]! * b + (WZ[i]! - SG[i]! * WX[i]!) * w;

// ───────────── 부드러운 식 ─────────────
const Q = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u));
const Q1 = (u: number): number => (u <= 0 || u >= 1 ? 0 : 30 * u * u * (1 - u) * (1 - u));
const IQ = (u: number): number => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u * u * (2.5 - 3 * u + u * u));
const D = 0.45;
const KK = 0.5;
/** 위치 몫(0 → 1), 속도 몫, 가속도 몫 */
export const Pp = (x: number): number => (D * (IQ(x / D) - IQ((x - D - KK) / D))) / (D + KK);
export const Pv = (x: number): number => (Q(x / D) - Q((x - D - KK) / D)) / (D + KK);
export const Pa = (x: number): number => (Q1(x / D) - Q1((x - D - KK) / D)) / (D * (D + KK));

// ───────────── 차의 움직임: 앞 절반 hm 0~7.2 의 네 다리, 뒤 절반은 거꾸로 ─────────────
export const LEG_START: readonly (readonly number[])[] = [
  [-0.4, -0.4, 0],
  [0.4, -0.4, 0],
  [0.4, 0.4, 0],
  [-0.4, -0.4, 0]
];
/** 다리의 이동량 (앞, 옆, 돌기) */
export const LEG_M: readonly (readonly number[])[] = [
  [0.8, 0, 0],
  [0, 0.8, 0],
  [-0.8, -0.8, 0],
  [0, 0, PI / 2]
];

export interface Pose {
  c: number;
  hm: number;
  g: number;
  L: number;
  /** 다리 안의 시각 x = hm − 1.8L − 0.2 */
  x: number;
  p: number;
  /** 차 중심의 세계 자리와 방향(위에서 보아 반시계가 +) */
  X: number;
  Z: number;
  psi: number;
  /** 몸통 좌표의 속도와 도는 빠르기(뒤 절반은 부호 g 가 곱해짐) */
  vx: number;
  vz: number;
  w: number;
  /** 가속도(g 를 곱하지 않는다) */
  ax: number;
  az: number;
  aps: number;
}
export const newPose = (): Pose => ({ c: 0, hm: 0, g: 1, L: 0, x: 0, p: 0, X: 0, Z: 0, psi: 0, vx: 0, vz: 0, w: 0, ax: 0, az: 0, aps: 0 });

/** 앞 절반의 시각 hm 과 부호 g 로 자세를 구한다 */
export function poseAt(hm: number, g: number, c: number, o: Pose): Pose {
  const L = Math.min(3, Math.floor(hm / 1.8));
  const x = hm - 1.8 * L - 0.2;
  const p = Pp(x);
  const pv = Pv(x);
  const pa = Pa(x);
  const s = LEG_START[L]!;
  const m = LEG_M[L]!;
  o.c = c;
  o.hm = hm;
  o.g = g;
  o.L = L;
  o.x = x;
  o.p = p;
  o.X = s[0]! + m[0]! * p;
  o.Z = s[1]! + m[1]! * p;
  o.psi = s[2]! + m[2]! * p;
  o.vx = g * m[0]! * pv;
  o.vz = g * m[1]! * pv;
  o.w = g * m[2]! * pv;
  o.ax = m[0]! * pa;
  o.az = m[1]! * pa;
  o.aps = m[2]! * pa;
  return o;
}
/** 시각 t(초)의 자세. 14.4초마다 되풀이하고 뒤 절반은 앞 절반의 자세를 거꾸로 지난다 */
export function pose(t: number, o: Pose): Pose {
  const c = mod(t, PERIOD);
  return poseAt(Math.min(c, PERIOD - c), c <= HALF ? 1 : -1, c, o);
}

const uFull = (i: number, m: readonly number[]): number => uOf(i, m[0]!, m[1]!, m[2]!);
/** 바퀴 i 가 앞으로 구른 각 φ(rad): 지난 다리의 이동량과 지금 다리의 이동량 × p 에 u 의 식을 쓴 값 / R */
export function wheelPhi(i: number, hm: number): number {
  const L = Math.min(3, Math.floor(hm / 1.8));
  const x = hm - 1.8 * L - 0.2;
  let s = uFull(i, LEG_M[L]!) * Pp(x);
  for (let k = 0; k < L; k++) s += uFull(i, LEG_M[k]!);
  return s / R;
}

// ───────────── 조작(조종기 막대) ─────────────
/** 막대 100% 일 때의 몸통 속도: 앞뒤·옆 V_MAX, 돌기 W_MAX. 바퀴 하나의 둘레 빠르기는 U_MAX(자동 움직임의 가장 빠른 값)를 넘지 않는다 */
export const V_MAX = 1;
export const W_MAX = 1.4;
export const U_MAX = 1.885;
/** 조작 때 차가 목표 속도를 따라가는 시간 상수(초). 가속도 = (목표 − 지금)/TAU_M */
export const TAU_M = 0.4;
export interface Target {
  vx: number;
  vz: number;
  w: number;
  /** 바퀴 빠르기가 한계를 넘어 모두 같은 비율로 줄인 배율(1 이면 줄이지 않음) */
  scale: number;
}
/** 막대(−1~1)의 앞뒤 fx · 옆 fz(오른쪽 +) · 돌기 fw(시계 반대 +) → 표준 메카넘 식 u_i = vx + σvz + (Z − σX)w 로 한계를 넘으면 모두 같은 비율로 줄인 목표 속도 */
export function manualTarget(fx: number, fz: number, fw: number, o: Target): Target {
  const vx = V_MAX * fx;
  const vz = V_MAX * fz;
  const w = W_MAX * fw;
  let m = 0;
  for (let i = 0; i < 4; i++) m = Math.max(m, Math.abs(uOf(i, vx, vz, w)));
  const s = m > U_MAX ? U_MAX / m : 1;
  o.vx = vx * s;
  o.vz = vz * s;
  o.w = w * s;
  o.scale = s;
  return o;
}

// ───────────── 닿은 롤러 ─────────────
export interface Contact {
  /** 지금 닿은 롤러 번호 */
  j: number;
  /** 닿은 롤러의 바닥에서 잰 각 */
  r0: number;
  /** 닿는 점의 바퀴 로컬 z */
  zc: number;
  /** 닿는 점에서 롤러 축까지의 높이 */
  h: number;
}
export const newContact = (): Contact => ({ j: 0, r0: 0, zc: 0, h: 0 });
export function contactOf(i: number, phi: number, o: Contact): Contact {
  const k = Math.round(phi / (2 * TAU));
  o.j = mod(k, NR);
  o.r0 = 2 * TAU * k - phi;
  o.zc = -SG[i]! * RC * Math.tan(o.r0);
  o.h = R - RC / Math.cos(o.r0);
  return o;
}
/** 닿은 롤러가 축 둘레로 도는 빠르기 q′ (닿는 점의 속도 s = (vx + w(Z + zc) − u, vz − wX)). 축의 + 방향은 바퀴 로컬 (cos β, sin β, σ)/√2 */
export function rollerRate(i: number, c: Contact, vx: number, vz: number, w: number): number {
  const u = uOf(i, vx, vz, w);
  const sx = vx + w * (WZ[i]! + c.zc) - u;
  const sz = vz - w * WX[i]!;
  const cr = Math.cos(c.r0);
  const n = Math.sqrt(1 + cr * cr);
  const ex = SG[i]! / n;
  const ez = -cr / n;
  return (-(sx * ex + sz * ez) * Math.SQRT2) / (c.h * n);
}

/** 롤러 40개의 각: hm 0~7.2 를 0.002 초마다 적분하고 0.01 초마다 721칸에 저장한다(적분 때는 그 시각에 닿은 롤러의 각만 바꾼다) */
export const NT = 721;
export const ROLL: Float64Array[][] = [0, 1, 2, 3].map(() => Array.from({ length: NR }, () => new Float64Array(NT)));
export const MAX_RATE = { v: 0 };
function buildRollers(): void {
  const o = newPose();
  const cc = newContact();
  const q = [0, 1, 2, 3].map(() => new Float64Array(NR));
  const DT = 0.002;
  const nSteps = Math.round(HALF / DT);
  for (let n = 0; n < nSteps; n++) {
    const hm = (n + 0.5) * DT;
    poseAt(hm, 1, hm, o);
    for (let i = 0; i < 4; i++) {
      contactOf(i, wheelPhi(i, hm), cc);
      const rate = rollerRate(i, cc, o.vx, o.vz, o.w);
      q[i]![cc.j] = q[i]![cc.j]! + rate * DT;
      MAX_RATE.v = Math.max(MAX_RATE.v, Math.abs(rate * cc.h));
    }
    if ((n + 1) % 5 === 0) {
      const k = (n + 1) / 5;
      for (let i = 0; i < 4; i++) for (let j = 0; j < NR; j++) ROLL[i]![j]![k] = q[i]![j]!;
    }
  }
}
buildRollers();
/** 읽을 때는 hm 을 쓰고 이웃한 두 칸을 직선으로 잇는다 */
export function rollerAngle(i: number, j: number, hm: number): number {
  const f = Math.min(NT - 1, Math.max(0, hm / 0.01));
  const k = Math.min(NT - 2, Math.floor(f));
  const T = ROLL[i]![j]!;
  return T[k]! + (T[k + 1]! - T[k]!) * (f - k);
}

// ───────────── 배부른 롤러의 윤곽 ─────────────
/** 축의 매개변수 λ 에서 윤곽의 축 방향 자리 S 와 반지름 r */
export function rollerSR(lam: number): { S: number; r: number } {
  const rho = Math.sqrt(RC * RC + (lam * lam) / 2);
  const h = R - rho;
  return { S: lam + (h * lam) / (2 * rho), r: h * Math.sqrt(1 - (lam * lam) / (4 * rho * rho)) };
}
/** λ 의 끝 = ±√2·RC·tan 19°: 이웃한 롤러가 만나는 ±18° 보다 양쪽에 1° 더 겹친다 */
export const LAM_END = Math.SQRT2 * RC * Math.tan(19 * DEG);
export const ROLLER_PTS = 25;
/** 롤러 단면 (r, S): 한쪽 끝의 축 위 점 → 25점 → 다른 끝의 축 위 점 → 처음 점(닫힘) */
export function rollerProfile(): [number, number][] {
  const pts: [number, number][] = [];
  const a = rollerSR(-LAM_END);
  const b = rollerSR(LAM_END);
  pts.push([0, a.S]);
  for (let k = 0; k < ROLLER_PTS; k++) {
    const e = rollerSR(-LAM_END + (2 * LAM_END * k) / (ROLLER_PTS - 1));
    pts.push([e.r, e.S]);
  }
  pts.push([0, b.S]);
  pts.push([0, a.S]);
  return pts;
}
export const S_END = rollerSR(LAM_END).S;
/** 핀의 바깥 끝(|z| = 0.145)의 축 방향 자리 */
export const PIN_S_END = PIN_Z * Math.SQRT2;
