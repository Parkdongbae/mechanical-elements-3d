// 133 부드러운 공기 집게 — 식(three 없음). 설계표 docs/modern100-sheets/133.md
// 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초). 손가락 하나는 평면(r = 뿌리 방향 거리, y = 허브 아래면 기준 높이)에서 안쪽 면이 원호로 굽는다.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const T = 10;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const frac = (x: number): number => x - Math.floor(x);
export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
/** S(u) = u²(3 − 2u), 0~1 로 자른다 */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** S(x) = y 인 x(0~1) — 이분법 */
export function sInv(y: number): number {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (S(mid) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ───────────── 허브 높이와 공기 압력 ─────────────
export const Y_LOW = 1.02;
export const Y_HIGH = 1.32;
export const DY = Y_HIGH - Y_LOW;

export interface Pose {
  /** 허브 아래면 높이 */
  y0: number;
  /** 공기 압력(0~1) */
  p: number;
  /** 물건이 들린 높이(들려 있을 때만 > 0) */
  lift: number;
  /** +1 넣는 중, −1 빼는 중, 0 막음 */
  dir: number;
  /** 공급 점의 위상(넣을 때만 움직인다) */
  qIn: number;
  /** 배기 점의 위상(뺄 때만 움직인다) */
  qOut: number;
}

export function autoAt(t: number): Pose {
  const c = mod(t, T);
  let y0 = Y_HIGH;
  let p = 0;
  let dir = 0;
  let qIn = 0;
  let qOut = 0;
  if (c < 1) {
    y0 = Y_HIGH;
  } else if (c < 2) {
    y0 = Y_HIGH - DY * S(c - 1);
  } else if (c < 3.5) {
    y0 = Y_LOW;
    p = S((c - 2) / 1.5);
    dir = 1;
    qIn = p;
  } else if (c < 4.5) {
    y0 = Y_LOW + DY * S(c - 3.5);
    p = 1;
  } else if (c < 6) {
    y0 = Y_HIGH;
    p = 1;
  } else if (c < 7) {
    y0 = Y_HIGH - DY * S(c - 6);
    p = 1;
  } else if (c < 8.5) {
    y0 = Y_LOW;
    p = 1 - S((c - 7) / 1.5);
    dir = -1;
    qOut = 1 - p;
  } else if (c < 9.5) {
    y0 = Y_LOW + DY * S(c - 8.5);
  } else {
    y0 = Y_HIGH;
  }
  const lift = c >= 3.5 && c < 7 ? y0 - Y_LOW : 0;
  return { y0, p, lift, dir, qIn, qOut };
}

/** 「자동으로 보기」로 돌아갈 때: 허브가 아래(1.02)에 있고 압력이 p 인 자동 시각 c(0~10). dir > 0 이면 넣는 구간, < 0 이면 빼는 구간 */
export function autoTimeFor(p: number, dir: number): number {
  if (dir >= 0) return p >= 1 ? 3.5 : 2 + 1.5 * sInv(p);
  return p <= 0 ? 8.5 : 7 + 1.5 * sInv(1 - p);
}

// ───────────── 닿는 곡률 ─────────────
/** 100° 굽는 곡률(뿌리~끝 0.60 에 대해) */
export const KMAX = (100 * DEG) / 0.6;
export const KC_RF = [0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21, 0.22] as const;
export const KC_V = [1.23, 1.2043, 1.1759, 1.1445, 1.1094, 1.0701, 1.0256, 0.975] as const;

/** 물건 반지름 rf 에서 손가락이 물건에 처음 닿는 곡률(표를 선형 보간) */
export function kcOf(rf: number): number {
  const x = clamp(rf, KC_RF[0], KC_RF[KC_RF.length - 1]!);
  for (let i = 0; i + 1 < KC_RF.length; i++) {
    const a = KC_RF[i]!;
    const b = KC_RF[i + 1]!;
    if (x <= b + 1e-12) return KC_V[i]! + ((KC_V[i + 1]! - KC_V[i]!) * (x - a)) / (b - a);
  }
  return KC_V[KC_V.length - 1]!;
}

/** 닿는 압력(0~1) */
export const pTouch = (rf: number): number => kcOf(rf) / KMAX;
/** 「닿을 만큼」 단추의 값: 닿는 압력(%)을 5 칸 위로 올림 */
export const touchPct = (rf: number): number => Math.min(100, Math.ceil((100 * pTouch(rf)) / 5 - 1e-9) * 5);
/** 손가락 곡률 */
export const kappaOf = (p: number, rf: number): number => Math.min(p * KMAX, kcOf(rf));

// ───────────── 손가락 하나의 모양 ─────────────
export const LF = 0.6;
/** 뿌리의 안쪽 면 r */
export const R0 = 0.3;
export const N_IN = 0.03;
export const N_BASE = 0.06;
export const NCH = 7;
/** 폭(옆 방향 전체) */
export const wAt = (s: number): number => 0.16 - (0.04 * s) / LF;
export const sCh = (i: number): number => 0.08 + 0.075 * i;
export const hcOf = (p: number): number => 0.1 + 0.03 * p;
export const lenOf = (p: number, k: number): number => (0.062 + 0.011 * p) * (1 + 0.06 * k);

/** 안쪽 면의 점 (r, y 상대) — 손가락 평면 */
export function inner(k: number, s: number, out: [number, number]): void {
  if (Math.abs(k) < 1e-9) {
    out[0] = R0;
    out[1] = -s;
    return;
  }
  const x = k * s;
  const sh = Math.sin(x / 2);
  out[0] = R0 - (2 * sh * sh) / k;
  out[1] = -Math.sin(x) / k;
}

/** 바깥 법선 (r, y) */
export function normal(k: number, s: number, out: [number, number]): void {
  out[0] = Math.cos(k * s);
  out[1] = -Math.sin(k * s);
}

/** 손가락 평면의 한 점: 안쪽 면의 s 에서 법선 방향으로 n 만큼, 옆으로 l → (r, y 상대, 옆) */
export function surf(k: number, s: number, n: number, l: number, out: [number, number, number]): void {
  const a: [number, number] = [0, 0];
  const b: [number, number] = [0, 0];
  inner(k, s, a);
  normal(k, s, b);
  out[0] = a[0] + n * b[0];
  out[1] = a[1] + n * b[1];
  out[2] = l;
}

export const phiDeg = (k: number): number => (k * LF) / DEG;

// ───────────── 손가락 셋의 방향 ─────────────
export const GAMMAS = [0, 120 * DEG, 240 * DEG] as const;

// ───────────── 관 ─────────────
export const TUBE_X = -1.195;
export const TUBE_Y0 = 0.4;
export const TUBE_Y1 = 2.275;
/** 늘어진 관의 시작(F)과 허브 쪽 끝(H) */
export const F_PT: readonly [number, number] = [-0.3, 2.275];
/** 허브 윗면(y0 + .14)에 선 입구 이음쇠(높이 .03)의 위 끝. 설계표는 허브 윗면 y0 + .14 였으나 관 끝이 허브에 박혀 보이지 않게 이음쇠 위 끝에 댔다 */
export const HUB_INLET_TOP = 0.17;
export const hPt = (y0: number): [number, number] => [-0.2, y0 + HUB_INLET_TOP];
const cPt = (y0: number): [number, number] => [-0.7, (2.275 + (y0 + HUB_INLET_TOP)) / 2 - 0.1];

/** 늘어진 관의 점(2차 베지어) */
export function loopAt(y0: number, u: number, out: [number, number]): void {
  const h = hPt(y0);
  const c = cPt(y0);
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const d = u * u;
  out[0] = a * F_PT[0] + b * c[0] + d * h[0];
  out[1] = a * F_PT[1] + b * c[1] + d * h[1];
}

// ───────────── 흐름 점 ─────────────
export const N_PIPE_DOTS = 60;
export const N_SUPPLY_DOTS = 10;
export const N_EXHAUST_DOTS = 12;
/** 공급 관: 끝(마개 안쪽) → 밸브 앞면. 설계표는 밸브 뒤(−z)였으나 카메라(오른쪽 앞)에서 보면 뒤로 뻗은 관이 손가락 쪽으로 가는 것처럼 보여 앞(+z)으로 뻗게 했다(검사 선언의 앞쪽 한계 z 1.2 에 맞춰 길이 1.04) */
export const SUP_X = -1.08;
export const SUP_Y = 0.2;
export const SUP_Z0 = 1.17;
export const SUP_Z1 = 0.13;
/** 배기구 끝 → +x 로 0.25 */
export const EXH_X0 = -0.87;
export const EXH_Y = 0.3;
export const EXH_LEN = 0.25;

/** 점의 크기: 양 끝 0.05 안에서 0 으로 줄인다 */
export function endFade(u: number): number {
  return clamp(Math.min(u, 1 - u) / 0.05, 0, 1);
}
