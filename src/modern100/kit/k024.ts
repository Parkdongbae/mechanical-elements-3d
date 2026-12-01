// 024 손떨림 보정 — 식과 치수. 설계표 docs/modern100-sheets/024.md.
// three 를 쓰지 않는 순수한 식이다(검산 스크립트가 그대로 불러 쓴다). 모든 움직임은 시각 t 만의 닫힌 식이다.
// 좌표: 몸통 로컬 원점 = 센서 중심 = 도는 중심 P. 로컬 −x 가 카메라 앞, 초점 거리 F. 바깥 빛의 방향은 늘 세계의 +x.
// 그룹: yaw(위치 P, rotation.y = ψ) → pitch(rotation.z = −θ) → 몸통. θ > 0 이면 앞쪽이 위로, ψ > 0 이면 앞쪽이 +z 로 간다.

export type Box = [number, number, number, number, number, number];

export const DEG = Math.PI / 180;
export const TAU = 2 * Math.PI;
/** 도는 중심(= 센서 중심)의 세계 좌표 */
export const PX = 1.55;
export const PY = 1.42;
/** 초점 거리(렌즈 면의 몸통 x 는 −F) */
export const F = 1.6;
/** 사진의 번짐 배율(센서의 상 → 사진) */
export const BLUR = 3;
/** 흔들림이 되풀이되는 주기, 보정이 되풀이되는 주기(초) */
export const PERIOD_SHAKE = 8;
export const PERIOD_OIS = 16;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** u²(3−2u): 시작과 끝이 부드러운 0→1 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** 음수에서도 0~n 으로 */
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 카메라 앞쪽이 위로 기운 각(rad). 8초마다 되풀이 */
export const thetaOf = (t: number): number => 3 * DEG * (0.75 * Math.sin((TAU * 3 * t) / 8) + 0.25 * Math.sin((TAU * 5 * t) / 8));
/** θ 의 시간 미분(rad/s) */
export const dThetaOf = (t: number): number =>
  3 * DEG * (0.75 * ((TAU * 3) / 8) * Math.cos((TAU * 3 * t) / 8) + 0.25 * ((TAU * 5) / 8) * Math.cos((TAU * 5 * t) / 8));
/** 카메라 앞쪽이 +z 로 기운 각(rad). 8초마다 되풀이 */
export const psiOf = (t: number): number => 2.5 * DEG * (0.7 * Math.sin((TAU * 2 * t) / 8 + 0.6) + 0.3 * Math.sin((TAU * 5 * t) / 8 + 1.9));

/** 자동의 보정 정도 g(1 켬 · 0 끔). 0~7.6초 켬, 8~15.6초 끔, 사이는 부드럽게. 16초마다 되풀이 */
export const gAuto = (t: number): number => {
  const c = mod(t, PERIOD_OIS);
  return 1 - S((c - 7.6) / 0.4) + S((c - 15.6) / 0.4);
};

export interface Optics {
  /** 몸통에서 본 빛의 기울기 my = Dy/Dx, mz = Dz/Dx */
  my: number;
  mz: number;
  /** 렌즈 중심(몸통 y, z). 렌즈 면은 x = −F */
  ly: number;
  lz: number;
  /** 빛이 모이는 센서 위의 점(몸통 y, z). 센서 면은 x = 0 */
  ey: number;
  ez: number;
}

/** 바깥 빛(세계 +x)을 몸통 좌표로: D = Rz(θ)·Ry(−ψ)·(1,0,0) = (cosψ cosθ, cosψ sinθ, sinψ) — 회전을 거꾸로 */
export function optics(theta: number, psi: number, g: number, out: Optics): Optics {
  const cp = Math.cos(psi);
  const dx = cp * Math.cos(theta);
  const dy = cp * Math.sin(theta);
  const dz = Math.sin(psi);
  out.my = dy / dx;
  out.mz = dz / dx;
  out.ly = -g * F * out.my;
  out.lz = -g * F * out.mz;
  out.ey = (1 - g) * F * out.my;
  out.ez = (1 - g) * F * out.mz;
  return out;
}

export function newOptics(): Optics {
  return { my: 0, mz: 0, ly: 0, lz: 0, ey: 0, ez: 0 };
}

// ───────────── 사진 ─────────────
export const PHOTO_N = 24;
export const PHOTO_SAMPLES = 16;
/** 하트의 점(24개) */
export function heartPoints(): [number, number][] {
  const out: [number, number][] = [];
  for (let j = 0; j < PHOTO_N; j++) {
    const a = (TAU * j) / PHOTO_N;
    out.push([0.28 * Math.pow(Math.sin(a), 3), (0.28 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 16]);
  }
  return out;
}

// ───────────── 매다는 줄 ─────────────
export const WIRE_X0 = -1.56;
export const WIRE_X1 = -0.9;
export const WIRE_R = 0.014;
export const WIRE_NS = 24;
export const WIRE_NA = 8;
/** 줄 위의 점: v = (x − WIRE_X0)/(WIRE_X1 − WIRE_X0), 렌즈 틀 쪽 끝의 어긋남 (ly, lz) 이 v 에 따라 0 으로 */
export const wireShift = (v: number): number => 1 - S(v);
/** wireShift 의 v 미분 */
export const wireShiftD = (v: number): number => -6 * clamp01(v) * (1 - clamp01(v));

// ───────────── 검산용: 같은 식으로 센서의 상 ─────────────
/** 렌즈 중심을 지나는 빛(방향 D)이 센서 면에서 닿는 점. g 와 상관없이 렌즈 중심 + F·m 이어야 한다 */
export function imageThroughCenter(o: Optics): [number, number] {
  return [o.ly + F * o.my, o.lz + F * o.mz];
}

// ───────────── 상자 도우미 ─────────────
export const boxes = {
  bottomWall: [-2.1, 0.2, -1.0, -0.95, -1, 1] as Box,
  farWall: [-2.1, 0.2, -0.95, 0.95, -1.0, -0.95] as Box,
  topFront: [-2.1, -0.75, 0.95, 1.0, -1, 1] as Box,
  topRear: [-0.75, 0.2, 0.95, 1.0, -1, 1] as Box,
  sideCover: [-2.1, 0.2, -0.95, 0.95, 0.95, 1.0] as Box,
  rearWall: [0.15, 0.2, -0.95, 0.95, -0.95, 0.95] as Box,
  sensorFront: [0, 0.03, -0.32, 0.32, -0.32, 0.32] as Box,
  sensorBoard: [0.03, 0.08, -0.5, 0.5, -0.5, 0.5] as Box,
  sensorBlock: [0.08, 0.15, -0.2, 0.2, -0.2, 0.2] as Box,
  gyroBoard: [-0.62, -0.2, -0.95, -0.91, 0.15, 0.65] as Box,
  gyroChip1: [-0.58, -0.43, -0.91, -0.83, 0.28, 0.5] as Box,
  gyroChip2: [-0.38, -0.24, -0.91, -0.83, 0.28, 0.5] as Box
};
