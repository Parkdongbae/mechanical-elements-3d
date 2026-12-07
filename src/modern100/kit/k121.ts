// 121 등받이 각도 조절 — 식(three 없음). 설계표 docs/modern100-sheets/121.md
// 좌표: 앞(+z)에서 본 x·y 평면. 각은 +x 에서 +y 쪽(반시계)으로 잰다. 돌림 바퀴·캠은 rotation.z = φ, 원판은 rotation.z = ψd.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export type V2 = [number, number];

/** 장치 중심(고리·축) */
export const O: V2 = [-0.35, 1.32];
/** 편심 거리 */
export const E = 0.024;
/** 고리의 둥근 이 중심이 놓인 반지름 */
export const RP = 0.52;
/** 정확한 둥근 이 반지름(윤곽 식) / 그린 반지름(틈 .004) */
export const RR = 0.055;
export const RR_DRAW = 0.051;
/** 고리 이 수, 원판 물결 수 */
export const N = 16;
export const ND = 15;
/** 원판 가운데 구멍, 캠 반지름 */
export const HOLE_R = 0.144;
export const CAM_R = 0.14;
/** 자동 주기 */
export const T = 14;
/** 원판에 붙은 등받이 묶음의 처음 각 */
export const BETA0 = 8 * DEG;
/** 손잡이 한 바퀴에 원판(등받이)이 도는 각 */
export const STEP = TAU / ND;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, m: number): number => ((a % m) + m) % m;
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 자동: 시각 t 의 손잡이 돌린 바퀴 수 n */
export function nAuto(t: number): number {
  const c = mod(t, T);
  if (c < 5) return 2 * S(c / 5);
  if (c < 7) return 2;
  if (c < 12) return 2 * (1 - S((c - 7) / 5));
  return 0;
}

/** 자동: 손잡이가 멈춰 있는 동안(「등이 미는 힘」을 보이는 때)인가 */
export function holdAuto(t: number): boolean {
  const c = mod(t, T);
  return (c >= 5 && c < 7) || c >= 12;
}

/** 자동: 손잡이를 돌리는 쪽(+1 눕힘 = n 이 늘어 앞에서 보아 시계 방향, −1 세움, 0 멈춤) */
export function dirAuto(t: number): number {
  const c = mod(t, T);
  if (c < 5) return 1;
  if (c >= 7 && c < 12) return -1;
  return 0;
}

/** smoothstep 의 역(0~1) */
function invS(y: number): number {
  let lo = 0;
  let hi = 1;
  const v = clamp(y, 0, 1);
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (S(m) < v) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 자동 주기 안에서 n 이 주어진 값이 되는 시각(조작에서 자동으로 돌아갈 때 튀지 않게). n < 1 이면 눕히는 쪽, 아니면 세우는 쪽 */
export function autoTimeFor(n: number): number {
  const v = clamp(n, 0, 2);
  if (v < 1) return 5 * invS(v / 2);
  return 7 + 5 * invS(1 - v / 2);
}

/** 손잡이 각 φ(앞에서 보아 시계 방향이 −) */
export const phiOf = (n: number): number => -TAU * n;
/** 원판 중심 */
export function discCenter(phi: number): V2 {
  return [O[0] + E * Math.cos(phi), O[1] + E * Math.sin(phi)];
}
/** 원판 회전(캠과 반대쪽) */
export const discRot = (phi: number): number => -phi / ND;
/** 등받이 각(세로에서 뒤로 눕은 각) */
export const betaOf = (n: number): number => BETA0 + STEP * n;

/** 원판 윤곽 한 점(원판 자기 틀, 중심 원점) */
export function profilePoint(t: number): V2 {
  const psi = Math.atan2(Math.sin((1 - N) * t), RP / (E * N) - Math.cos((1 - N) * t));
  return [RP * Math.cos(t) - RR * Math.cos(t + psi) - E * Math.cos(N * t), -RP * Math.sin(t) + RR * Math.sin(t + psi) + E * Math.sin(N * t)];
}

/** 원판 윤곽 점열(m 점) */
export function profile(m = 3600): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < m; k++) out.push(profilePoint((TAU * k) / m));
  return out;
}

/** 고리의 둥근 이 k 의 중심(세계) */
export function pinCenter(k: number): V2 {
  const a = (22.5 * k) * DEG;
  return [O[0] + RP * Math.cos(a), O[1] + RP * Math.sin(a)];
}

/** φ 쪽 각에 가장 가까운 둥근 이 번호(원판이 가장 깊이 기댄 이) */
export function deepestPin(phi: number): number {
  return mod(Math.round(mod(phi, TAU) / (22.5 * DEG)), N);
}

/** 원판 자기 틀의 점 → 세계 */
export function discToWorld(p: V2, phi: number): V2 {
  const c = discCenter(phi);
  const r = discRot(phi);
  const cs = Math.cos(r);
  const sn = Math.sin(r);
  return [c[0] + cs * p[0] - sn * p[1], c[1] + sn * p[0] + cs * p[1]];
}

/** 검산: φ 에서 그린 둥근 이(반지름 rr)와 원판 윤곽의 가장 작은 틈(음수면 파고듦). pts 는 profile() */
export function minGap(phi: number, pts: V2[], rr = RR_DRAW): number {
  let best = Infinity;
  const w = pts.map((p) => discToWorld(p, phi));
  for (let k = 0; k < N; k++) {
    const c = pinCenter(k);
    let dmin = Infinity;
    for (const q of w) dmin = Math.min(dmin, Math.hypot(q[0] - c[0], q[1] - c[1]));
    // 이 중심이 윤곽 안쪽(원판 속)에 있으면 파고든 것
    const inside = Math.hypot(c[0] - discCenter(phi)[0], c[1] - discCenter(phi)[1]) < 0.43;
    best = Math.min(best, inside ? -dmin - rr : dmin - rr);
  }
  return best;
}
