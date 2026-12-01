// 097 스케이트보드의 바퀴 축 — 식과 표(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/097.md
// 좌표: 앞 +x, 위 +y, 오른쪽 +z. φ > 0 이면 오른쪽(+z)이 내려간다. board 의 방향은 rotation.y = −ψ(ψ > 0 이면 오른쪽을 향한다).
export const DEG = Math.PI / 180;
export const T = 12;
/** 바퀴 반지름 r, 축 가운데에서 바퀴 가운데까지 h, 쉬는 축의 자리 */
export const WR = 0.17;
export const WH = 0.37;
export const X0 = 0.7;
export const BETA = 40 * DEG;
export const COSB = Math.cos(BETA);
export const SINB = Math.sin(BETA);
export const TANB = Math.tan(BETA);
/** 고리 중심 C, 공의 중심 P = C + 0.30p, 도는 축 p = (cosβ, sinβ, 0) */
export const CX = -0.17;
export const CY = 0.075;
export const PX = CX + 0.3 * COSB;
export const PY = CY + 0.3 * SINB;
/** 볼트의 아래쪽 단위 벡터 k = (sin10°, −cos10°, 0), 고리의 가로 벡터 e = (cos10°, sin10°, 0) */
export const KX = Math.sin(10 * DEG);
export const KY = -Math.cos(10 * DEG);
export const EX = Math.cos(10 * DEG);
export const EY = Math.sin(10 * DEG);
/** 축의 가운데와 도는 중심선의 거리 */
export const DARM = -CX * SINB + CY * COSB;
export const PHI_MAX = 20 * DEG;
/** 두 축 가운데의 중점이 판의 방향으로 가는 빠르기 */
export const U_SPEED = 0.5234534754627476;
/** 한 주기에 X 가 가는 거리 */
export const X_PERIOD = 6.012599935543058;
/** 바닥 줄의 간격 */
export const GAP = X_PERIOD / 12;

export function mod(x: number, m: number): number {
  return x - m * Math.floor(x / m);
}

/** 자동 기울기 φ(c), c = mod(t, 12). 오른쪽 6초 → 왼쪽 6초 */
export function phiAuto(c: number): number {
  return Math.asin(Math.sin(PHI_MAX) * Math.sin((2 * Math.PI * c) / T));
}

export interface Pose {
  phi: number;
  /** 앞 틀이 판에 대해 도는 각(뒤 틀은 로컬에서 −θ) */
  theta: number;
  /** 축이 바닥 쪽으로 틀어진 각(앞은 오른쪽으로 δ, 뒤는 왼쪽으로 δ) */
  delta: number;
  xA: number;
  yA: number;
  zA: number;
  H: number;
  B: number;
}

export function newPose(): Pose {
  return { phi: 0, theta: 0, delta: 0, xA: X0, yA: 0, zA: 0, H: WR, B: 0 };
}

export function xAOf(phi: number): number {
  const th = -Math.atan(Math.tan(phi) / COSB);
  return X0 + DARM * SINB * (Math.cos(th) - 1);
}

export function deltaOf(phi: number): number {
  return Math.atan(TANB * Math.sin(phi));
}

export function pose(phi: number, o: Pose): Pose {
  const theta = -Math.atan(Math.tan(phi) / COSB);
  const cs = Math.cos(theta);
  o.phi = phi;
  o.theta = theta;
  o.delta = deltaOf(phi);
  o.xA = X0 + DARM * SINB * (cs - 1);
  o.yA = DARM * COSB * (1 - cs);
  o.zA = -DARM * Math.sin(theta);
  o.H = WR - o.yA * Math.cos(phi) + o.zA * Math.sin(phi);
  o.B = o.yA * Math.sin(phi) + o.zA * Math.cos(phi);
  return o;
}

// ───────────── 0단계의 표 ─────────────
export const NT = 720;
const DT = T / NT;

export interface Ride {
  psi: Float64Array;
  X: Float64Array;
  Z: Float64Array;
  MF: Float64Array;
  MR: Float64Array;
}

interface Rates {
  psiD: number;
  xd: number;
  W: number;
  mfD: number;
  mrD: number;
  delta: number;
}

function ratesAt(t: number, o: Rates): Rates {
  const phi = phiAuto(mod(t, T));
  const d = deltaOf(phi);
  const xA = xAOf(phi);
  const h = 1e-5;
  const xd = (xAOf(phiAuto(mod(t + h, T))) - xAOf(phiAuto(mod(t - h, T)))) / (2 * h);
  const tn = Math.tan(d);
  const cd = Math.cos(d);
  o.delta = d;
  o.xd = xd;
  o.W = xd * tn;
  o.psiD = (U_SPEED * tn) / xA;
  o.mfD = (U_SPEED + xd) / cd;
  o.mrD = (U_SPEED - xd) / cd;
  return o;
}

let rideCache: Ride | null = null;

/** 720칸 표(심프슨 식). 만들 때 한 번만 부르고 update 에서는 읽기만 한다 */
export function ride(): Ride {
  if (rideCache !== null) return rideCache;
  const mk = (): Float64Array => new Float64Array(NT + 1);
  const psi = mk();
  const X = mk();
  const Z = mk();
  const MF = mk();
  const MR = mk();
  const r0: Rates = { psiD: 0, xd: 0, W: 0, mfD: 0, mrD: 0, delta: 0 };
  const rm: Rates = { psiD: 0, xd: 0, W: 0, mfD: 0, mrD: 0, delta: 0 };
  const r1: Rates = { psiD: 0, xd: 0, W: 0, mfD: 0, mrD: 0, delta: 0 };
  const psiD = new Float64Array(NT + 1);
  const psiDm = new Float64Array(NT);
  for (let i = 0; i <= NT; i++) psiD[i] = ratesAt(i * DT, r0).psiD;
  for (let i = 0; i < NT; i++) psiDm[i] = ratesAt((i + 0.5) * DT, rm).psiD;
  // ψ: 심프슨으로 쌓은 뒤 한 주기의 평균을 뺀다
  for (let i = 0; i < NT; i++) psi[i + 1] = psi[i]! + (DT / 6) * (psiD[i]! + 4 * psiDm[i]! + psiD[i + 1]!);
  const psiMid = (i: number): number => (psi[i]! + psi[i + 1]!) / 2 - ((psiD[i + 1]! - psiD[i]!) * DT) / 8;
  let mean = 0;
  for (let i = 0; i < NT; i++) mean += (psi[i]! + 4 * psiMid(i) + psi[i + 1]!) / 6;
  mean /= NT;
  for (let i = 0; i <= NT; i++) psi[i] = psi[i]! - mean;
  // X, Z, MF, MR
  const xz = (t: number, ps: number, rr: Rates): [number, number, number, number] => {
    ratesAt(t, rr);
    return [U_SPEED * Math.cos(ps) - rr.W * Math.sin(ps), U_SPEED * Math.sin(ps) + rr.W * Math.cos(ps), rr.mfD, rr.mrD];
  };
  const zD = new Float64Array(NT + 1);
  for (let i = 0; i < NT; i++) {
    const a = xz(i * DT, psi[i]!, r0);
    const b = xz((i + 0.5) * DT, psiMid(i), rm);
    const c = xz((i + 1) * DT, psi[i + 1]!, r1);
    X[i + 1] = X[i]! + (DT / 6) * (a[0] + 4 * b[0] + c[0]);
    Z[i + 1] = Z[i]! + (DT / 6) * (a[1] + 4 * b[1] + c[1]);
    MF[i + 1] = MF[i]! + (DT / 6) * (a[2] + 4 * b[2] + c[2]);
    MR[i + 1] = MR[i]! + (DT / 6) * (a[3] + 4 * b[3] + c[3]);
    zD[i] = a[1];
    zD[i + 1] = c[1];
  }
  // Z 의 평균을 뺀다(심프슨 평균, 가운데 값은 ψ 와 같은 방식)
  let zm = 0;
  for (let i = 0; i < NT; i++) {
    const zmid = (Z[i]! + Z[i + 1]!) / 2 - ((zD[i + 1]! - zD[i]!) * DT) / 8;
    zm += (Z[i]! + 4 * zmid + Z[i + 1]!) / 6;
  }
  zm /= NT;
  for (let i = 0; i <= NT; i++) Z[i] = Z[i]! - zm;
  rideCache = { psi, X, Z, MF, MR };
  return rideCache;
}

export interface RideAt {
  psi: number;
  X: number;
  Z: number;
  MF: number;
  MR: number;
}

export function newRideAt(): RideAt {
  return { psi: 0, X: 0, Z: 0, MF: 0, MR: 0 };
}

/** c (0~12) 에서 이웃한 두 칸을 직선으로 이어 읽는다 */
export function readRide(c: number, out: RideAt): RideAt {
  const tb = ride();
  const f = Math.min(Math.max(c, 0), T) / DT;
  const i = Math.min(Math.floor(f), NT - 1);
  const u = f - i;
  const L = (a: Float64Array): number => a[i]! + (a[i + 1]! - a[i]!) * u;
  out.psi = L(tb.psi);
  out.X = L(tb.X);
  out.Z = L(tb.Z);
  out.MF = L(tb.MF);
  out.MR = L(tb.MR);
  return out;
}

/** 어떤 시각(음수도 가능)의 X, Z — 주기를 넘으면 X 에 X_PERIOD 를 더하거나 빼며 이어 읽는다 */
export function readXZ(tau: number, out: { X: number; Z: number }, tmp: RideAt): void {
  const k = Math.floor(tau / T);
  const c = tau - k * T;
  readRide(c, tmp);
  out.X = tmp.X + k * X_PERIOD;
  out.Z = tmp.Z;
}

// ───────────── 1·2단계의 세워 놓은 자세 ─────────────
export const NE = 200;
const eTab = new Float64Array(NE + 1);
const zTab = new Float64Array(NE + 1);
let slipReady = false;

function dxAdphi(phi: number): number {
  const h = 1e-6;
  return (xAOf(phi + h) - xAOf(phi - h)) / (2 * h);
}

function buildSlip(): void {
  if (slipReady) return;
  slipReady = true;
  const dp = PHI_MAX / NE;
  const fE = (p: number): number => dxAdphi(p) / Math.cos(deltaOf(p));
  const fZ = (p: number): number => dxAdphi(p) * Math.tan(deltaOf(p));
  for (let i = 0; i < NE; i++) {
    const p0 = i * dp;
    const p1 = (i + 1) * dp;
    const pm = (p0 + p1) / 2;
    eTab[i + 1] = eTab[i]! + (dp / 6) * (fE(p0) + 4 * fE(pm) + fE(p1));
    zTab[i + 1] = zTab[i]! + (dp / 6) * (fZ(p0) + 4 * fZ(pm) + fZ(p1));
  }
}

function readTab(tab: Float64Array, a: number): number {
  const f = Math.min(Math.max(a, 0), PHI_MAX) / (PHI_MAX / NE);
  const i = Math.min(Math.floor(f), NE - 1);
  return tab[i]! + (tab[i + 1]! - tab[i]!) * (f - i);
}

/** E(φ): 앞뒤로 축이 움직이는 몫의 구름(좌우에서 같다) */
export function slipE(phi: number): number {
  buildSlip();
  return readTab(eTab, Math.abs(phi));
}

/** Zs(φ): 판의 옆 이동(φ 의 부호를 따른다) */
export function slipZ(phi: number): number {
  buildSlip();
  return Math.sign(phi) * readTab(zTab, Math.abs(phi));
}

// ───────────── 1단계의 굽은 길 ─────────────
/** 길의 점: 축 가운데 길 s 에서의 각 a = δ + κs, I = ∫(cos a, sin a) ds */
export function pathPoint(delta: number, kappa: number, s: number, out: { ix: number; iz: number; a: number }): void {
  const a = delta + kappa * s;
  out.a = a;
  if (Math.abs(kappa) < 1e-6) {
    out.ix = s * Math.cos(delta);
    out.iz = s * Math.sin(delta);
  } else {
    out.ix = (Math.sin(a) - Math.sin(delta)) / kappa;
    out.iz = (Math.cos(delta) - Math.cos(a)) / kappa;
  }
}
