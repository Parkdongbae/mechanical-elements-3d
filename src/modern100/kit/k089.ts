// 089 수도 계량기 — 시각만의 닫힌 식(T = 15 초)·물 점의 길·기어 각. 설계표 docs/modern100-sheets/089.md
// 이 파일에는 import 가 없다(node 로 바로 검산한다).
// 위에서 본 평면은 (X, Y) = (x, −z). 이 평면의 +각은 rotation.y 의 +각과 같다.

export const T = 15;
/** 한 주기의 W 변화 */
export const PER = 15.2;
const PI = Math.PI;
const TAU = PI * 2;
export const DEG = PI / 180;

export const mod = (x: number, n: number): number => ((x % n) + n) % n;
export const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
/** S(x): x ≤ 0 이면 0, x < .6 이면 x²/1.2, 그 뒤는 x − .3 */
export const S = (x: number): number => (x <= 0 ? 0 : x < 0.6 ? (x * x) / 1.2 : x - 0.3);
export const E = (c: number, a: number, b: number): number => S(c - a) - S(c - b);

// ───────────── 기어 자리(평면 (X, Y)) ─────────────
export const MODULE = 0.028;
export const A_XY: [number, number] = [0, 0];
export const C_XY: [number, number] = [0.8, 0.2];
/** B: |AB| = (12 + 36)/2·m, |BC| = (12 + 48)/2·m 인 점(C 의 앞쪽이 아닌 아래쪽 해) — 설계표의 (.40104, −.53921) */
export const B_XY: [number, number] = (() => {
  const dAB = 24 * MODULE;
  const dBC = 30 * MODULE;
  const L = Math.hypot(C_XY[0], C_XY[1]);
  const p = (dAB * dAB - dBC * dBC + L * L) / (2 * L);
  const hh = Math.sqrt(dAB * dAB - p * p);
  const ux = C_XY[0] / L;
  const uy = C_XY[1] / L;
  return [p * ux + hh * uy, p * uy - hh * ux];
})();

/** 기어1(중심 c1, 이 z1, 각 th1)과 맞물리는 기어2(중심 c2, 이 z2)의 각 — mm507/kit/gear.ts 의 meshAngle 과 같은 식 */
export function meshAngle(c1: [number, number], z1: number, th1: number, c2: [number, number], z2: number): number {
  const a = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const s1 = TAU / z1;
  const s2 = TAU / z2;
  return a + PI - s2 - (s2 / s1) * (th1 + s1 / 2 - a);
}

// ───────────── 구동 ─────────────
export interface Drive {
  /** 몇 번째 주기, 주기 안의 시각 */
  n: number;
  c: number;
  /** 전체 W, 이번 주기 안에서 늘어난 W */
  W: number;
  Wc: number;
  /** 흐름의 세기 0~1 */
  f: number;
  /** 날개의 전체 각(rad) */
  theta: number;
  /** 숫자 값, 십의 자리의 전체 값, 백의 자리의 전체 값 */
  u: number;
  z: number;
  h: number;
  thA: number;
  thB: number;
  thC: number;
  /** 아래쪽 직각 기어(축 C)의 회전 그룹 각 = θ/12 + 11.25° */
  bevelLow: number;
  /** 숫자 쪽 직각 기어(숫자 축)의 각 = −θ/12 */
  bevelDig: number;
  /** 일·십·백 드럼의 각 −36u°, −36z°, −36h° (rad) */
  drumOnes: number;
  drumTens: number;
  drumHund: number;
  /** 자리 올림 기어 둘의 각 +90z°, +90h° (rad) */
  carry1: number;
  carry2: number;
}

export function newDrive(): Drive {
  return {
    n: 0, c: 0, W: 0, Wc: 0, f: 0, theta: 0, u: 98, z: 9, h: 0,
    thA: 0, thB: 0, thC: 0, bevelLow: 0, bevelDig: 0, drumOnes: 0, drumTens: 0, drumHund: 0, carry1: 0, carry2: 0
  };
}

/** 숫자 축 위의 일의 자리 묶음(드럼·원판)이 숫자 쪽 직각 기어보다 더 돈 상수 각: −36u° − (−θ/12) = −3528° ≡ 72° */
export const DRUM_OFF = 72 * DEG;

export function drive(t: number, o: Drive): void {
  const n = Math.floor(t / T);
  const c = t - T * n;
  const Wc = E(c, 1, 5.4) + 2 * E(c, 7, 12.4);
  const W = PER * n + Wc;
  o.n = n;
  o.c = c;
  o.Wc = Wc;
  fill(W, autoF(c), o);
}

/** 자동 움직임의 흐름 세기(0~1) */
export function autoF(c: number): number {
  return (cl01((c - 1) / 0.6) - cl01((c - 5.4) / 0.6)) / 2 + cl01((c - 7) / 0.6) - cl01((c - 12.4) / 0.6);
}

/** 한 주기 안의 시각 c 에서 늘어난 W */
export const wCycle = (c: number): number => E(c, 1, 5.4) + 2 * E(c, 7, 12.4);

/** 조작에서 자동으로 돌아갈 때: 지금의 전체 W 에 닿는 시각 t(앞으로만 가도록 같은 W 를 가진 가장 이른 시각) */
export function timeOfW(W: number): number {
  const n = Math.floor(W / PER + 1e-12);
  const target = W - PER * n;
  let lo = 0;
  let hi = T;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (wCycle(mid) >= target - 1e-12) hi = mid;
    else lo = mid;
  }
  return T * n + hi;
}

/** 전체 W 와 흐름 세기 f 에서 모든 각과 값을 정한다(자동·조작이 같은 식) */
export function fill(W: number, f: number, o: Drive): void {
  o.W = W;
  o.f = f;
  const theta = (24 * PI * W) / PER;
  o.theta = theta;
  const u = 98 + (10 * W) / PER;
  o.u = u;
  const z = Math.floor(u / 10) + cl01(mod(u, 10) - 9);
  o.z = z;
  o.h = Math.floor(z / 10) + cl01(mod(z, 10) - 9);
  o.thA = theta;
  o.thB = meshAngle(A_XY, 12, o.thA, B_XY, 36);
  o.thC = meshAngle(B_XY, 12, o.thB, C_XY, 48);
  o.bevelLow = theta / 12 + 11.25 * DEG;
  o.bevelDig = -theta / 12;
  o.drumOnes = -36 * DEG * u;
  o.drumTens = -36 * DEG * z;
  o.drumHund = -36 * DEG * o.h;
  o.carry1 = 90 * DEG * z;
  o.carry2 = 90 * DEG * o.h;
}

// ───────────── 물 점의 길 (평면 (x, z)) ─────────────
const L1 = 1.28;
const ARC = (PI / 2) * 0.3;
const L2 = 0.66;
/** 왼쪽에서 원까지 */
export const S0 = L1 + ARC + L2;
export const R_C = 0.52;
export const CIRC = PI * R_C;
export const TOTAL = 2 * S0 + CIRC;
/** 점 사이의 간격 */
export const G = (R_C * PI) / 8;

function leftAt(s: number, out: { x: number; z: number }): void {
  if (s < L1) {
    out.x = -2.1 + s;
    out.z = -0.96;
  } else if (s < L1 + ARC) {
    const a = -PI / 2 + (s - L1) / 0.3;
    out.x = -0.82 + 0.3 * Math.cos(a);
    out.z = -0.66 + 0.3 * Math.sin(a);
  } else {
    out.x = -0.52;
    out.z = -0.66 + (s - L1 - ARC);
  }
}

/** 길 위 s(0 ~ TOTAL)의 점 (x, z) */
export function pathAt(s: number, out: { x: number; z: number }): void {
  if (s <= S0) {
    leftAt(s, out);
  } else if (s <= S0 + CIRC) {
    const a = PI - (s - S0) / R_C;
    out.x = R_C * Math.cos(a);
    out.z = R_C * Math.sin(a);
  } else {
    leftAt(TOTAL - s, out);
    out.x = -out.x;
  }
}

/** 점 열의 시작 s0: θ 를 빼지 않고 전체 θ 로 구한다 */
export function dotStart(theta: number): number {
  return mod(S0 + R_C * (11.25 * DEG) + R_C * theta, G);
}

/** 양 끝 .10 에서만 줄어드는 점의 크기(0~1) */
export function dotScale(s: number): number {
  return Math.min(cl01(s / 0.1), cl01((TOTAL - s) / 0.1));
}

/** 이 길에 들어오는 점의 최대 개수 */
export const DOT_MAX = Math.ceil(TOTAL / G) + 1;

// ───────────── 숫자의 일곱 막대 ─────────────
// 막대 a(위) b(오른쪽 위) c(오른쪽 아래) d(아래) e(왼쪽 아래) f(왼쪽 위) g(가운데)
export const SEG: Record<number, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
};
/** 막대마다 [가로 위치 dx, 위쪽 거리 v, 가로 길이, 둘레 길이] */
export const SEG_BOX: Record<string, [number, number, number, number]> = {
  a: [0, 0.08, 0.13, 0.025],
  g: [0, 0, 0.13, 0.025],
  d: [0, -0.08, 0.13, 0.025],
  b: [0.0525, 0.04, 0.025, 0.055],
  c: [0.0525, -0.04, 0.025, 0.055],
  f: [-0.0525, 0.04, 0.025, 0.055],
  e: [-0.0525, -0.04, 0.025, 0.055]
};
