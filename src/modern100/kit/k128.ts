// 128 케이블카의 줄 집게 — 식(three 없음). 설계표 docs/modern100-sheets/128.md
// 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초). 차의 자리 x_g(t) 한 가지에서 들림·누름 깊이·턱 각·용수철 길이가 모두 정해진다.
export const DEG = Math.PI / 180;
export const T = 12;
/** 줄 빠르기 */
export const V = 0.6;
/** 역 안 빠르기(줄의 17.0%) */
export const VS = 0.101916;
/** 감속·가속 */
export const AD = 0.43702;
export const T1 = 1.9167;
export const T2 = 3.0564;
export const T3 = 8.9436;
export const T4 = 10.0833;
/** 줄 높이 */
export const ROPE_Y = 2.5;
export const ROPE_R = 0.035;
/** 턱 축(z, y) */
export const PIV: [number, number] = [0.075, 2.62];
/** 줄 무늬 간격과 개수(12초 동안 줄이 가는 거리 7.2 가 간격의 정수배라 되풀이에서 튀지 않는다) */
export const MARK_STEP = 0.3;
export const MARK_N = 14;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const wrapT = (t: number): number => ((t % T) + T) % T;

/** 차 가운데 x_g(t) */
export function xOfT(t: number): number {
  const u = wrapT(t);
  if (u < T1) return -1.85 + V * u;
  if (u < T2) {
    const s = u - T1;
    return -0.7 + V * s - (AD * s * s) / 2;
  }
  if (u < T3) return -0.3 + VS * (u - T2);
  if (u < T4) {
    const s = u - T3;
    return 0.3 + VS * s + (AD * s * s) / 2;
  }
  return 0.7 + V * (u - T4);
}

/** 차의 빠르기(그 시각) */
export function vOfT(t: number): number {
  const u = wrapT(t);
  if (u < T1) return V;
  if (u < T2) return V - AD * (u - T1);
  if (u < T3) return VS;
  if (u < T4) return VS + AD * (u - T3);
  return V;
}

/** x_g → 시각(x_g 는 t 에 따라 늘기만 한다) */
export function tOfX(x: number): number {
  let lo = 0;
  let hi = T;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (xOfT(m) < x) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/**
 * 조작 값 pos(0~100) → 차 자리. 차가 다 커져 있는 구간(|x| ≤ 1.60, 나타남 크기 1)만 쓴다
 * — ±1.85 까지 쓰면 막대 양 끝에서 차가 사라져 빈 화면이 된다(검증에서 고침).
 */
export const POS_X = 1.6;
export const xOfPos = (pos: number): number => -POS_X + (2 * POS_X * clamp(pos, 0, 100)) / 100;
export const tOfPos = (pos: number): number => tOfX(xOfPos(pos));

/** 역의 레일 윗면 높이(없으면 null) */
export function yR(x: number): number | null {
  const a = Math.abs(x);
  if (a > 1.3) return null;
  if (a > 0.95) return 2.71;
  if (a > 0.8) return 2.71 + (0.03 * (0.95 - a)) / 0.15;
  return 2.74;
}

/** 들림 L: 달리는 바퀴 둘 가운데 높은 쪽의 레일 높이 − 2.71 */
export function liftOf(x: number): number {
  const a = yR(x - 0.1);
  const b = yR(x + 0.1);
  const m = Math.max(a ?? 0, b ?? 0);
  return m === 0 ? 0 : m - 2.71;
}

/** 누름 깊이 d */
export function pressOf(x: number): number {
  const a = Math.abs(x);
  if (a >= 1.25) return 0;
  if (a >= 1.05) return (0.06 * (1.25 - a)) / 0.2;
  return 0.06;
}

/** 턱 각 β(라디안): 0.30 sinβ − 0.06 (cosβ − 1) = d */
export function betaOf(d: number): number {
  if (d <= 0) return 0;
  let lo = 0;
  let hi = 0.6;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const f = 0.3 * Math.sin(m) - 0.06 * (Math.cos(m) - 1);
    if (f < d) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 턱 축 기준 점(z, y) 을 β 만큼 돌린다(z 에서 y 쪽이 +) */
export function rot(b: number, z: number, y: number): [number, number] {
  return [z * Math.cos(b) - y * Math.sin(b), z * Math.sin(b) + y * Math.cos(b)];
}

const LEV = Math.hypot(0.3, 0.06);
/** 지레 방향(축 → 누름 바퀴) 단위벡터(z, y)와 위쪽 법선 */
export const LEV_D: [number, number] = [-0.3 / LEV, 0.06 / LEV];
export const LEV_N: [number, number] = [0.06 / LEV, 0.3 / LEV];

/** 지레의 한 면(off = 중심선에서 위쪽 법선 쪽으로 잰 거리, 아랫면은 −0.015·윗면은 +0.015)과 수직선 z = zw 가 만나는 점(세계 z, y) */
export function leverAt(b: number, off: number, zw: number): [number, number] {
  let lo = 0;
  let hi = LEV;
  const at = (s: number): [number, number] => rot(b, s * LEV_D[0] + off * LEV_N[0], s * LEV_D[1] + off * LEV_N[1]);
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (PIV[0] + at(m)[0] > zw) lo = m;
    else hi = m;
  }
  const p = at((lo + hi) / 2);
  return [PIV[0] + p[0], PIV[1] + p[1]];
}
/** 용수철 윗끝(지레 아랫면과 z = −0.15 의 만나는 점) */
export const springTop = (b: number): [number, number] => leverAt(b, -0.015, -0.15);
/** 용수철 길이(받침 윗면 y 2.55 에서 지레 아랫면까지) */
export const springLen = (b: number): number => springTop(b)[1] - 2.55;

/** 나타남 크기 */
export const showOf = (x: number): number => S((x + 1.85) / 0.24) * S((1.85 - x) / 0.24);

/** 줄 무늬 i 의 x(시각 t) */
export function markX(i: number, t: number): number {
  const P = MARK_N * MARK_STEP;
  return -2.13 + ((((MARK_STEP * i + V * t) % P) + P) % P);
}

/** 타이어 자리 x → 계획 빠르기 */
export function planV(x: number): number {
  const a = Math.abs(x);
  if (a >= 0.7) return V;
  if (x < -0.3) return Math.sqrt(V * V - 2 * AD * (x + 0.7));
  if (x <= 0.3 && x >= -0.3) return VS;
  return Math.sqrt(VS * VS + 2 * AD * (x - 0.3));
}

export const TIRE_R = 0.07;
export const TIRE_N = 24;
/** 타이어 i(0~7)의 가운데 x */
export const tireX = (i: number): number => -0.7 + 0.2 * i;
/**
 * 타이어 각(rotation.z, 밑면이 +x 로 갈 때 +). 12 초에 홈 간격의 정수배만큼 돌도록 아주 조금(0.1% 안팎) 보정해 되풀이에서 튀지 않는다.
 */
export function tireAngle(i: number, t: number): number {
  const v = planV(tireX(i));
  const q = (2 * Math.PI) / TIRE_N;
  const tot = (v * T) / TIRE_R;
  const delta = q * Math.round(tot / q) - tot;
  return (v * t) / TIRE_R + (delta * t) / T;
}

/** 누름 바퀴가 레일에 굴러 도는 각(rotation.z). 레일이 있는 동안만 굴러 닿는다 */
export const rollerAngle = (x: number): number => clamp(x, -1.3, 1.3) / 0.03;

export type TireMode = 'none' | 'slow' | 'fast';
/** 타이어가 마찰판을 미는 방향(늦춤은 −x, 빠르게는 +x) */
export function tireMode(x: number): TireMode {
  if (x > -0.7 && x < -0.3) return 'slow';
  if (x > 0.3 && x < 0.7) return 'fast';
  return 'none';
}

export interface Pose {
  x: number;
  L: number;
  d: number;
  beta: number;
  v: number;
  show: number;
  len: number;
}

/** 시각 t 의 모든 값 */
export function poseAt(t: number): Pose {
  const x = xOfT(t);
  const d = pressOf(x);
  const beta = betaOf(d);
  return { x, L: liftOf(x), d, beta, v: vOfT(t), show: showOf(x), len: springLen(beta) };
}

/**
 * 「집게가 열리고 닫힘」 단계에서 카메라가 따라갈 x. 차가 ±1.5 안에 있으면 차를 따라가고,
 * 차가 작아져 사라졌다 처음 자리에서 다시 나타나는 사이(약 1.17초)에 부드럽게 되돌아가 장면이 튀지 않는다.
 */
export function followX(t: number): number {
  const tA = tOfX(1.5);
  const tB = T + tOfX(-1.5);
  let u = wrapT(t);
  if (u < tB - T) u += T;
  if (u < tA) return xOfT(t);
  if (u < tB) return 1.5 - 3.0 * S((u - tA) / (tB - tA));
  return xOfT(t);
}

/** 두 시각 사이를 이을 때 가까운 쪽(되풀이를 가로질러 이어짐)의 차 */
export function wrapDiff(a: number, b: number): number {
  return ((((a - b) % T) + T + T / 2) % T) - T / 2;
}

/** 부드러운 걸음 0~1 */
export const ease = (u: number): number => S(u);
