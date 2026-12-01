// 093 게임 조종 막대 — 식(막대 방향 n, 두 틀의 각 A·B, 막대의 각 G, 접시의 높이 s, 닿는 점 xc, 자동 시나리오). 설계표 docs/modern100-sheets/093.md
// three 를 쓰지 않는다(node 에서 그대로 검산). x 오른쪽, y 위, 앞쪽(화면 안쪽) = −z. 각 φ: 오른쪽 0°, 앞쪽 90°.
export const DEG = Math.PI / 180;
export const PERIOD = 14;
export const TILT_MAX = 22 * DEG;
/** 두 틀의 축이 만나는 점 C(세계 좌표) */
export const C: readonly [number, number, number] = [-0.62, 1.3, 0];
/** 접시 가장자리의 둥글기 ρ, 둥근 가장자리 중심의 반지름 R */
export const RHO = 0.03;
export const RD = 0.47;

export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);
/** 0~1 로 자른 부드러운 걸음 */
export const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** 막대가 기운 정도 m(0~1), 시각 c = mod(t, 14) */
export function autoM(c: number): number {
  const S = smooth;
  return S((c - 0.6) / 0.7) - S((c - 1.9) / 0.3) + S((c - 2.8) / 0.7) - S((c - 4.1) / 0.3) + S((c - 5) / 0.7) - S((c - 11.9) / 0.3);
}
/** 기운 방향 φ(rad) — 건너뛰는 2.5, 4.7, 주기의 끝에서는 m = 0 */
export function autoPhi(c: number): number {
  if (c < 2.5) return 0;
  if (c < 4.7) return 90 * DEG;
  return (45 + 360 * smooth((c - 6.3) / 5)) * DEG;
}
/** 자동에서 손이 막대를 미는 때 */
export function autoPush(c: number, m: number): boolean {
  return m > 0.05 && (c < 1.9 || (c >= 2.8 && c < 4.1) || (c >= 5 && c < 11.9));
}
/** 자동에서 손을 놓아 용수철이 되돌리는 구간 */
export function autoRelease(c: number): boolean {
  return (c >= 1.9 && c < 2.2) || (c >= 4.1 && c < 4.4) || (c >= 11.9 && c < 12.2);
}

export interface Pose {
  m: number;
  phi: number;
  tau: number;
  /** 막대의 단위 방향 */
  nx: number;
  ny: number;
  nz: number;
  /** 좌우 틀의 각(오른쪽 +, rad), 앞뒤 틀의 각(앞쪽 +, rad), 막대가 핀 둘레로 도는 각(rad) */
  A: number;
  B: number;
  G: number;
  /** 접시 아래 평평한 면까지의 거리(막대 방향) */
  s: number;
  /** 닿는 점이 C 의 바로 아래에서 기운 쪽으로 떨어진 거리 */
  xc: number;
}
export const newPose = (): Pose => ({ m: 0, phi: 0, tau: 0, nx: 0, ny: 1, nz: 0, A: 0, B: 0, G: 0, s: 1, xc: 0 });

/** 기운 크기 τ 에서 접시의 높이 s */
export const sOf = (tau: number): number => (1 - RHO - RD * Math.sin(tau)) / Math.cos(tau) + RHO;
export const xcOf = (tau: number, s: number): number => RD * Math.cos(tau) - (s - RHO) * Math.sin(tau);
/** 끝까지 기울었을 때 용수철이 줄어든 길이 */
export const SHORT_MAX = 1 - sOf(TILT_MAX);

export function poseOf(m: number, phi: number, o: Pose): Pose {
  const tau = TILT_MAX * m;
  const st = Math.sin(tau);
  const nx = st * Math.cos(phi);
  const ny = Math.cos(tau);
  const nz = -st * Math.sin(phi);
  o.m = m;
  o.phi = phi;
  o.tau = tau;
  o.nx = nx;
  o.ny = ny;
  o.nz = nz;
  o.A = Math.atan2(nx, ny);
  o.B = Math.atan2(-nz, ny);
  o.G = Math.asin(nx);
  o.s = sOf(tau);
  o.xc = xcOf(tau, o.s);
  return o;
}

/** 조작: lr, fb 는 −100~100(%). 합친 값이 둘레(1)보다 크면 방향을 유지하고 둘레에서 멈춘다 */
export function manualMP(lr: number, fb: number, phiKeep: number): { m: number; phi: number; over: boolean } {
  const u = lr / 100;
  const v = fb / 100;
  const h = Math.hypot(u, v);
  return { m: Math.min(1, h), phi: h < 1e-9 ? phiKeep : Math.atan2(v, u), over: h > 1 + 1e-9 };
}
