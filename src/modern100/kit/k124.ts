// 124 전동 트렁크의 밀대 — 식(three 없음). 설계표 docs/modern100-sheets/124.md
// 좌표: 옆에서 본 (x, y), z 는 따로. 문 묶음은 경첩 HG 에서 rotation.z = −72° + θ. 밀대는 차 쪽 공 이음 A 에서 문 쪽 공 이음 B 까지.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

/** 경첩(세계) */
export const HG: V2 = [0.7, 2.65];
/** 차 쪽 공 이음 */
export const A: V2 = [0.92, 1.3];
/** 문 쪽 공 이음(문 로컬) */
export const B_LOC: V2 = [0.32, -0.02];
/** 문 무게 중심(문 로컬). 검증에서 고침: 설계표의 (0.7, −0.05) 는 문 판 아래 빈 자리였다 — 고른 판의 무게 중심은 판 두께(로컬 y 0~0.08)의 가운데 */
export const CG_LOC: V2 = [0.7, 0.04];
/** 닫힌 문의 로컬 → 세계 회전각 */
export const CLOSED = -72 * DEG;
/** 열린 문 각(도) */
export const OPEN_DEG = 85;
/** 나사 피치 */
export const PITCH = 0.06;
/** 모터 : 나사 = 4 : 1 */
export const GEAR = 4;
/** 한 번 되풀이 시간 */
export const T = 14;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** 자동 열림 비율 u(0~1): 0 / 1~6 열림 / 6~8 열린 채 / 8~13 닫힘 / 13~14 닫힌 채 */
export function uAuto(t: number): number {
  const c = ((t % T) + T) % T;
  if (c < 1) return 0;
  if (c < 6) return S((c - 1) / 5);
  if (c < 8) return 1;
  if (c < 13) return 1 - S((c - 8) / 5);
  return 0;
}

/** S(x) = u 인 x (이분법) */
function sInv(u: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < u) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 열림 비율 u 인 자세를 지나는 「열리는 쪽」 자동 시각(0~14 안) — 조작에서 자동으로 돌아갈 때 이어 붙인다 */
export function autoTimeFor(u: number): number {
  if (u <= 0.0005) return 0.5;
  if (u >= 0.9995) return 7;
  return 1 + 5 * sInv(u);
}

const rot = (a: number, p: V2): V2 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];

export interface Pose {
  u: number;
  /** 문 각(라디안) */
  theta: number;
  /** 문 묶음 rotation.z */
  doorRot: number;
  /** 문 쪽 공 이음(세계) */
  B: V2;
  /** 밀대 길이 */
  L: number;
  /** 밀대 방향 단위벡터 */
  e: V2;
  /** 밀대 묶음 rotation.z */
  ang: number;
  /** 나사 회전각 ψs(라디안, 오른나사라 늘어날수록 음수) */
  psi: number;
  /** 모터 축 회전각 */
  motor: number;
  /** 경첩에서 밀대 선까지의 수직 거리(밀대의 팔) */
  arm: number;
  /** 경첩에서 밀대 선에 내린 수선의 발 */
  foot: V2;
  /** 문 무게 중심(세계) */
  cg: V2;
  /** 경첩에서 무게 중심의 수평 거리(문 무게의 팔) */
  cgArm: number;
}

const L0 = (() => {
  const b = rot(CLOSED, B_LOC);
  return Math.hypot(HG[0] + b[0] - A[0], HG[1] + b[1] - A[1]);
})();
/** 닫혔을 때 밀대 길이(1.0489) */
export const LCLOSED = L0;

export function poseOf(uIn: number): Pose {
  const u = clamp(uIn, 0, 1);
  const theta = OPEN_DEG * DEG * u;
  const doorRot = CLOSED + theta;
  const b = rot(doorRot, B_LOC);
  const B: V2 = [HG[0] + b[0], HG[1] + b[1]];
  const dx = B[0] - A[0];
  const dy = B[1] - A[1];
  const L = Math.hypot(dx, dy);
  const e: V2 = [dx / L, dy / L];
  const psi = (-2 * Math.PI * (L - L0)) / PITCH;
  // 수선의 발: 경첩 − A 를 밀대 축에 비추어 본 것
  const hx = HG[0] - A[0];
  const hy = HG[1] - A[1];
  const s = hx * e[0] + hy * e[1];
  const foot: V2 = [A[0] + e[0] * s, A[1] + e[1] * s];
  const arm = Math.abs(e[0] * hy - e[1] * hx);
  const c = rot(doorRot, CG_LOC);
  const cg: V2 = [HG[0] + c[0], HG[1] + c[1]];
  return { u, theta, doorRot, B, L, e, ang: Math.atan2(e[1], e[0]), psi, motor: GEAR * psi, arm, foot, cg, cgArm: Math.abs(c[0]) };
}
