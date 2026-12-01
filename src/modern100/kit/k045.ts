// 045 기차 바퀴의 원뿔 모양 — 바퀴 쌍과 레일의 정확한 접촉식, 곧은 길의 자세, 굽은 길의 값(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/045.md. x = 진행 방향의 오른쪽, y = 위, 앞 = −z.
// 접촉식은 원뿔 면과 둥근 레일 윗면이 3D 에서 정확히 닿도록 축의 기운 각 φ 와 위에서 본 방향 ψ 로 옆 이동 u 와 높이 h 를 정한다.

export const PI = Math.PI;
export const GAMMA = 0.4; // 원뿔 기울기(흔한 예 0.05 의 8배)
export const DELTA = Math.atan(GAMMA);
export const SIN_D = Math.sin(DELTA);
export const COS_D = Math.cos(DELTA);
export const R0 = 0.4358; // 가운데(w = s)의 바퀴 반지름
export const S_W = 0.72; // 가운데에서 닿는 곳까지
export const RHO = 0.06; // 레일 둥근 윗면 반지름
export const C = S_W + RHO * SIN_D; // 레일 윗면 중심의 x
export const YR = 0.6; // 레일 윗면 중심의 높이
export const H0 = S_W * SIN_D + R0 * COS_D + RHO;

// 곧은 길(주기 10초)
export const T = 10;
export const KW = 1.1447;
export const LAMBDA = (2 * PI) / KW;
export const TRAVEL = LAMBDA / T; // 앞으로 가는 빠르기(침목이 흘러가는 빠르기와 같다)
export const PHI_AMP = 0.055;
export const PSI_GAIN = 2.0522;
export const ROLL_WOBBLE = 0.0088;

// 굽은 길
export const RC = 4.105561479561676;
export const SLEEPER_STEP = 0.1340667785; // 굽은 길 침목 간격(rad)
export const U_MAX = 0.2; // 쏠린 거리의 100%
export const SHIFT_AUTO = 70;
export const SPIN_RATE = 0.4 * PI; // 굽은 길에서 축이 도는 빠르기(10초에 두 바퀴)

export const mod = (x: number, m: number): number => ((x % m) + m) % m;

export interface Side {
  px: number;
  py: number;
  pz: number;
  /** 닿는 곳의 가운데에서 잰 거리 w */
  wc: number;
  /** 닿는 곳의 바퀴 반지름 */
  rc: number;
  /** 원뿔의 모선을 따라 가운데 닿는 점에서 잰 거리 */
  v: number;
}

export interface Contact {
  u: number;
  h: number;
  aR: number;
  aL: number;
  R: Side;
  L: Side;
}

export const newSide = (): Side => ({ px: 0, py: 0, pz: 0, wc: S_W, rc: R0, v: 0 });
export const newContact = (): Contact => ({ u: 0, h: 0, aR: DELTA, aL: DELTA, R: newSide(), L: newSide() });

function side(q: number, nx: number, ny: number, nz: number, aSide: number, u: number, h: number, o: Side): void {
  // 레일 쪽 법선 N: 오른쪽 (sin aR, −cos aR, 0), 왼쪽 (−sin aL, −cos aL, 0)
  const Nx = q > 0 ? Math.sin(aSide) : -Math.sin(aSide);
  const Ny = -Math.cos(aSide);
  // E = (N − q·n·sin δ)/cos δ, g = q·n·cos δ − E·sin δ
  const Ex = (Nx - q * nx * SIN_D) / COS_D;
  const Ey = (Ny - q * ny * SIN_D) / COS_D;
  const Ez = (0 - q * nz * SIN_D) / COS_D;
  const gx = q * nx * COS_D - Ex * SIN_D;
  const gy = q * ny * COS_D - Ey * SIN_D;
  const gz = q * nz * COS_D - Ez * SIN_D;
  const p0x = u + q * nx * S_W + Ex * R0;
  const p0y = h + q * ny * S_W + Ey * R0;
  const p0z = q * nz * S_W + Ez * R0;
  const v = (q * C - RHO * Nx - p0x) / gx;
  o.px = p0x + v * gx;
  o.py = p0y + v * gy;
  o.pz = p0z + v * gz;
  o.v = v;
  o.wc = S_W + v * COS_D;
  o.rc = R0 - GAMMA * v * COS_D;
}

/** 축이 옆으로 기운 각 φ, 위에서 본 방향 ψ 일 때의 접촉(닿는 점 py 는 레일 윗면 중심 YR 을 뺀 값) */
export function solve(phi: number, psi: number, o: Contact): Contact {
  const cp = Math.cos(phi);
  const nx = cp * Math.cos(psi);
  const ny = Math.sin(phi);
  const nz = -cp * Math.sin(psi);
  const m = Math.hypot(nx, ny);
  const f = Math.atan2(ny, nx);
  const e = Math.asin(SIN_D / m);
  const aR = e + f;
  const aL = e - f;
  const A = H0 - C * Math.sin(aR);
  const B = H0 - C * Math.sin(aL);
  const D = Math.sin(aR + aL);
  o.h = (A * Math.sin(aL) + B * Math.sin(aR)) / D;
  o.u = (B * Math.cos(aR) - A * Math.cos(aL)) / D;
  o.aR = aR;
  o.aL = aL;
  side(1, nx, ny, nz, aR, o.u, o.h, o.R);
  side(-1, nx, ny, nz, aL, o.u, o.h, o.L);
  return o;
}

// ───────────── 곧은 길 ─────────────
export interface Straight {
  /** 앞으로 간 거리 S */
  S: number;
  phi: number;
  psi: number;
  /** spin.rotation.x */
  spin: number;
  /** ψ 의 시간 변화(rad/s) */
  dpsi: number;
  c: Contact;
}
export const newStraight = (): Straight => ({ S: 0, phi: 0, psi: 0, spin: 0, dpsi: 0, c: newContact() });

/** 앞으로 간 거리 S 에서의 φ, ψ, 구른 각 */
export const phiOf = (S: number): number => PHI_AMP * Math.cos(KW * S);
export const psiOf = (S: number): number => PSI_GAIN * PHI_AMP * Math.sin(KW * S);
export const spinOf = (S: number): number => -(2 * KW * S - ROLL_WOBBLE * Math.sin(2 * KW * S));

export function straightAt(t: number, o: Straight): Straight {
  const S = TRAVEL * t;
  o.S = S;
  o.phi = phiOf(S);
  o.psi = psiOf(S);
  o.spin = spinOf(S);
  o.dpsi = PSI_GAIN * PHI_AMP * KW * TRAVEL * Math.cos(KW * S);
  solve(o.phi, o.psi, o.c);
  return o;
}

const scratch = newContact();
/** 지난 축의 자리: 앞으로 간 거리가 S' 였을 때의 옆 이동 u */
export function uAtTravel(Sp: number): number {
  return solve(phiOf(Sp), psiOf(Sp), scratch).u;
}

// ───────────── 굽은 길 ─────────────
export interface Curve {
  p: number;
  u: number;
  phi: number;
  h: number;
  ro: number;
  ri: number;
  xo: number;
  xi: number;
  /** 바퀴와 선로가 도는 각의 비 */
  K: number;
  /** 선로의 각속도 */
  omega: number;
  /** 반 바퀴(π)를 굴렀을 때 바깥·안쪽이 가는 선로의 각, 축이 같은 때 가는 선로의 각 */
  thO: number;
  thI: number;
  thA: number;
  /** (축의 각 − 바깥/안쪽 각)/축의 각 */
  difO: number;
  difI: number;
  /** 두 바퀴 모두 구른 거리가 실제 거리와 0.5% 안으로 맞는가 */
  ok: boolean;
  /** 바깥 바퀴의 턱 쪽 레일과의 가로 틈(검산용 값은 검산 스크립트가 따로 센다) */
  c: Contact;
}
export const newCurve = (): Curve => ({
  p: SHIFT_AUTO,
  u: 0,
  phi: 0,
  h: 0,
  ro: R0,
  ri: R0,
  xo: C,
  xi: -C,
  K: 1,
  omega: 0,
  thO: 0,
  thI: 0,
  thA: 0,
  difO: 0,
  difI: 0,
  ok: true,
  c: newContact()
});

/** 쏠린 거리 p(%)로 접촉식의 u 가 u = 0.20·p/100 이 되는 φ 를 −0.3 ~ 0.3 에서 50번 반으로 나눠 찾는다 */
export function solveCurve(p: number, o: Curve): Curve {
  const pc = Math.min(100, Math.max(0, p));
  const uT = (U_MAX * pc) / 100;
  let lo = -0.3;
  let hi = 0.3;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (solve(mid, 0, o.c).u < uT) lo = mid;
    else hi = mid;
  }
  const phi = (lo + hi) / 2;
  solve(phi, 0, o.c);
  o.p = pc;
  o.phi = phi;
  o.u = o.c.u;
  o.h = o.c.h;
  o.ro = o.c.R.rc;
  o.ri = o.c.L.rc;
  o.xo = o.c.R.px;
  o.xi = o.c.L.px;
  o.K = (2 * RC + o.xo + o.xi) / (o.ro + o.ri);
  o.omega = SPIN_RATE / o.K;
  o.thO = (PI * o.ro) / (RC + o.xo);
  o.thI = (PI * o.ri) / (RC + o.xi);
  o.thA = PI / o.K;
  o.difO = (o.thA - o.thO) / o.thA;
  o.difI = (o.thA - o.thI) / o.thA;
  o.ok = Math.abs(o.difO) <= 0.005 && Math.abs(o.difI) <= 0.005;
  return o;
}
