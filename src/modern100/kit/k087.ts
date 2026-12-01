// 087 높은 건물의 흔들림 줄이는 추 — three 없는 식 모음(설계표 docs/modern100-sheets/087.md).
// 바람의 박자를 1 로 재고 미분은 모두 th(= 2πt/3.75)에 대한 미분이다. 복소수 값 Q 의 실제 값은 Re(Q·e^(i·th)).

export const MU = 0.05;
export const KK = 1 + MU;
export const C1 = 0.04 * (1 + MU);
export const ZA = Math.sqrt((3 * MU) / (8 * (1 + MU)));
export const CD = 2 * MU * ZA;
export const A0 = 0.26;
export const F0 = C1 * A0;
/** th 한 바퀴(2π)의 초 */
export const TH_T = 3.75;
/** 자동 움직임의 되풀이(초) = th 네 바퀴 */
export const PERIOD = 15;
export const TWO_PI = Math.PI * 2;
/** 0단계의 줄·추 움직임을 1·2단계로 키우는 배율의 역수 */
export const VIEW_K = 0.52;

export interface Cx {
  re: number;
  im: number;
}
const cx = (re: number, im: number): Cx => ({ re, im });
const cmul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const cdiv = (a: Cx, b: Cx): Cx => {
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const cabs = (a: Cx): number => Math.hypot(a.re, a.im);
const carg = (a: Cx): number => Math.atan2(a.im, a.re);

export interface Sol {
  /** 추/바람의 박자비 */
  f: number;
  X: Cx;
  Z: Cx;
  TT: Cx;
  absX: number;
  absZ: number;
  /** 건물에서 본 추가 늦은 각(도, 0~360) = arg X − arg Z */
  phiDeg: number;
  /** 줄의 길이: 0단계 L, 1·2단계 Lz */
  L: number;
  Lz: number;
  /** 바람이 건물에 한 일의 평균, 완충기의 열 평균 */
  windMean: number;
  heatMean: number;
  /** 바람 에너지 중 완충기 열의 비율(0~1) */
  heatFrac: number;
  /** 한 번 중 열 빠르기의 최댓값 CD|Z|² */
  maxP: number;
}

export function solve(f: number): Sol {
  const f2 = f * f;
  const N = cx(f2, 2 * ZA);
  const Dz = cx(f2 - 1, 2 * ZA);
  const den0 = cx(KK - 1, C1);
  const muNDz = cdiv(cx(MU * N.re, MU * N.im), Dz);
  const X = cdiv(cx(F0, 0), cx(den0.re - muNDz.re, den0.im - muNDz.im));
  const Z = cdiv(X, Dz);
  const TT0 = cmul(N, Z);
  const TT = cx(MU * TT0.re, MU * TT0.im);
  const absX = cabs(X);
  const absZ = cabs(Z);
  let phi = ((carg(X) - carg(Z)) * 180) / Math.PI;
  phi = ((phi % 360) + 360) % 360;
  const windMean = (-F0 * X.im) / 2;
  const maxP = CD * absZ * absZ;
  const heatMean = maxP / 2;
  return { f, X, Z, TT, absX, absZ, phiDeg: phi, L: VIEW_K / f2, Lz: 1 / f2, windMean, heatMean, heatFrac: heatMean / windMean, maxP };
}

export interface State {
  th: number;
  xF: number;
  xFv: number;
  x: number;
  xv: number;
  xa: number;
  z: number;
  zv: number;
  za: number;
  T: number;
  /** 열 빠르기에 맞춘 0~1 */
  heat: number;
}
export const newState = (): State => ({ th: 0, xF: 0, xFv: 0, x: 0, xv: 0, xa: 0, z: 0, zv: 0, za: 0, T: 0, heat: 0 });

/** 위상 th 에서의 값(미분은 th 에 대한 것) */
export function stateAt(s: Sol, th: number, out: State): State {
  const c = Math.cos(th);
  const sn = Math.sin(th);
  out.th = th;
  out.xF = A0 * sn;
  out.xFv = A0 * c;
  out.x = s.X.re * c - s.X.im * sn;
  out.xv = -s.X.re * sn - s.X.im * c;
  out.xa = -out.x;
  out.z = s.Z.re * c - s.Z.im * sn;
  out.zv = -s.Z.re * sn - s.Z.im * c;
  out.za = -out.z;
  out.T = s.TT.re * c - s.TT.im * sn;
  out.heat = s.absZ > 0 ? Math.min(1, (out.zv * out.zv) / (s.absZ * s.absZ)) : 0;
  return out;
}

export const thOf = (t: number): number => (TWO_PI * t) / TH_T;

/** 건물이 휘는 모양: u = 0 에서 0, 1 에서 1 */
export const bend = (u: number): number => (u * u * (3 - u)) / 2;
export const bendU = (y: number): number => Math.min(1, Math.max(0, (y - 0.3) / 2.5));

/** 줄이 매달린 추가 올라가는 높이 */
export const up = (L: number, z: number): number => L - Math.sqrt(L * L - z * z);

/** 완충기의 두 핀 사이 — 벽 핀(side·1.58, yA), 추 핀(zView + side·.34, 추 중심 높이) */
export interface DamperPose {
  len: number;
  ang: number;
  wx: number;
  wy: number;
  mx: number;
  my: number;
}
export const WALL_PIN_X = 1.58;
export const MASS_PIN_DX = 0.34;
export function damperPose(side: number, zView: number, yA: number, upView: number, out: DamperPose): DamperPose {
  out.wx = side * WALL_PIN_X;
  out.wy = yA;
  out.mx = zView + side * MASS_PIN_DX;
  out.my = yA + upView;
  const dx = out.mx - out.wx;
  const dy = out.my - out.wy;
  out.len = Math.hypot(dx, dy);
  out.ang = Math.atan2(dy, dx);
  return out;
}
export const newDamperPose = (): DamperPose => ({ len: 0, ang: 0, wx: 0, wy: 0, mx: 0, my: 0 });
/** 막대의 길이(추 핀에서 피스톤 가운데까지) */
export const ROD_LEN = 0.815;
