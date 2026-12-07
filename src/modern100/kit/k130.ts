// 130 네 발 로봇의 다리 — 식(three 없음). 설계표 docs/modern100-sheets/130.md
// 좌표: 옆에서 본 x(앞 +) · y(위 +). 각은 +x 에서 +y 쪽(반시계)으로 잰다. 발끝 F 는 엉덩 축 H 기준.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
/** 되풀이 주기(초) */
export const T = 8;
/** 걸음 한 번(초) */
export const TC = 1.6;
/** 디딤 비율 */
export const DUTY = 0.6;
/** 넓적다리 · 정강이 길이 */
export const L1 = 0.5;
export const L2 = 0.5;
/** 크랭크 · 정강이 지레 길이 */
export const LC = 0.08;
/** 엉덩 축 높이 */
export const HIP_Y = 1.18;
/** 엉덩 축 x(앞 +0.48, 뒤 −0.48) */
export const HIP_X = 0.48;
/** 띠 윗면 */
export const BELT_TOP = 0.4;
/** 발 공 반지름 */
export const FOOT_R = 0.035;
/** 디딘 발 가운데의 엉덩 아래 깊이 H0 = 1.18 − 0.435 */
export const H0 = HIP_Y - (BELT_TOP + FOOT_R);
/** 처음 조작 값(cm) */
export const HEIGHT0 = 14;
export const STRIDE0 = 34;
/** 재생 중 조작 값이 바뀔 때 보폭·높이를 이어 주는 시간(초) */
export const BLEND = 0.6;

export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const ease = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};

/** 다리 이름과 자리: FL(앞·왼 +x, +z) FR(+x, −z) RL(−x, +z) RR(−x, −z), 위상 차(속보) */
export interface LegDef {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  sx: number;
  sz: number;
  off: number;
}
export const LEGS: LegDef[] = [
  { id: 'FL', sx: 1, sz: 1, off: 0 },
  { id: 'FR', sx: 1, sz: -1, off: 0.5 },
  { id: 'RL', sx: -1, sz: 1, off: 0.5 },
  { id: 'RR', sx: -1, sz: -1, off: 0 }
];

/** 다리 위상 p = (t/1.6 + 위상 차) mod 1 */
export const phaseOf = (t: number, off: number): number => mod(t / TC + off, 1);

/** 에르미트 보간(q 0~1, 끝값 p0·p1, 양 끝 기울기 m) */
export function hermite(q: number, p0: number, p1: number, m: number): number {
  const q2 = q * q;
  const q3 = q2 * q;
  return (2 * q3 - 3 * q2 + 1) * p0 + (q3 - 2 * q2 + q) * m + (-2 * q3 + 3 * q2) * p1 + (q3 - q2) * m;
}

/** 발끝(엉덩 기준) F(p). Ls 보폭, Hs 걸음 높이 */
export function foot(p: number, Ls: number, Hs: number, out: V2 = [0, 0]): V2 {
  if (p < DUTY) {
    out[0] = Ls / 2 - Ls * (p / DUTY);
    out[1] = -H0;
  } else {
    const q = (p - DUTY) / (1 - DUTY);
    const m = (-Ls * (1 - DUTY)) / DUTY;
    out[0] = hermite(q, -Ls / 2, Ls / 2, m);
    const s = Math.sin(Math.PI * q);
    out[1] = -H0 + Hs * s * s;
  }
  return out;
}

export interface Pose {
  /** 넓적다리 각 */
  th1: number;
  /** 정강이 각 */
  th2: number;
  /** 크랭크 각 φ = θ2 + π */
  phi: number;
  /** 무릎(엉덩 기준) */
  kx: number;
  ky: number;
  /** 발끝(엉덩 기준) */
  fx: number;
  fy: number;
}

/** 역기구학(무릎 뒤로): θ1 = a − b, θ2 = atan2(F − K) */
export function ik(fx: number, fy: number, out: Pose): Pose {
  const d = Math.hypot(fx, fy);
  const a = Math.atan2(fy, fx);
  const b = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const th1 = a - b;
  const kx = L1 * Math.cos(th1);
  const ky = L1 * Math.sin(th1);
  const th2 = Math.atan2(fy - ky, fx - kx);
  out.th1 = th1;
  out.th2 = th2;
  out.phi = th2 + Math.PI;
  out.kx = kx;
  out.ky = ky;
  out.fx = fx;
  out.fy = fy;
  return out;
}

export const newPose = (): Pose => ({ th1: 0, th2: 0, phi: 0, kx: 0, ky: 0, fx: 0, fy: 0 });

const fTmp: V2 = [0, 0];
/** 다리 위상 p 의 자세 */
export function poseAt(p: number, Ls: number, Hs: number, out: Pose): Pose {
  foot(p, Ls, Hs, fTmp);
  return ik(fTmp[0], fTmp[1], out);
}

/** 러닝머신 띠 빠르기 v = Ls/(0.6·1.6) — 디딘 발이 엉덩에 대해 뒤로 가는 빠르기와 같다 */
export const beltSpeed = (Ls: number): number => Ls / (DUTY * TC);

/** 디딤 중인가 */
export const stance = (p: number): boolean => p < DUTY;

// ───────────── 러닝머신 띠 둘레(바깥면) ─────────────
/** 굴대 가운데 x(±), 높이, 반지름 */
export const ROLL_X = 1.35;
export const ROLL_Y = 0.346;
export const ROLL_R = 0.046;
/** 띠 두께 */
export const BELT_T = 0.008;
/** 띠 무늬 가운데 반지름(띠 바깥면 .054 + 무늬 두께 절반 .001) */
export const STRIPE_R = ROLL_R + BELT_T + 0.001;
/** 무늬가 지나는 둘레 길이 */
export const LOOP_LEN = 4 * ROLL_X + TAU * STRIPE_R;
/** 무늬 개수(간격 ≈ .20) */
export const STRIPES = Math.round(LOOP_LEN / 0.2);

/**
 * 둘레 위 거리 s(0 = 앞 굴대 꼭대기, 띠가 가는 쪽으로 +)의 무늬 자리와 기울기.
 * 윗줄은 −x 로, 뒤 굴대를 돌아 아랫줄은 +x 로 간다. 돌려주는 값: [x, y, 각(무늬의 바깥 법선이 +y 에서 돈 각)]
 */
export function loopPoint(s: number, out: [number, number, number]): [number, number, number] {
  const L = 2 * ROLL_X;
  const A = Math.PI * STRIPE_R;
  let u = mod(s, LOOP_LEN);
  if (u < L) {
    out[0] = ROLL_X - u;
    out[1] = ROLL_Y + STRIPE_R;
    out[2] = 0;
    return out;
  }
  u -= L;
  if (u < A) {
    const a = Math.PI / 2 + u / STRIPE_R; // 뒤 굴대: 90° → 270°
    out[0] = -ROLL_X + STRIPE_R * Math.cos(a);
    out[1] = ROLL_Y + STRIPE_R * Math.sin(a);
    out[2] = a - Math.PI / 2;
    return out;
  }
  u -= A;
  if (u < L) {
    out[0] = -ROLL_X + u;
    out[1] = ROLL_Y - STRIPE_R;
    out[2] = Math.PI;
    return out;
  }
  u -= L;
  const a = -Math.PI / 2 + u / STRIPE_R; // 앞 굴대: −90° → 90°
  out[0] = ROLL_X + STRIPE_R * Math.cos(a);
  out[1] = ROLL_Y + STRIPE_R * Math.sin(a);
  out[2] = a - Math.PI / 2;
  return out;
}
