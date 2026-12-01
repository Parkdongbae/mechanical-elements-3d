// 019 어린이 보호 뚜껑 — 식만 모은 파일(three 를 쓰지 않아 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/019.md 의 상수·식 그대로. 각은 도(°) 가 기본이고, 시간은 초.
//   회전축은 x 0, z 0 의 세로선. 각 a 의 점은 (r cos a, y, −r sin a), 앞은 a = 270°. 위에서 보아 반시계가 rotation.y 의 + = 여는 쪽.

export const DEG = Math.PI / 180;
export const T = 15; // 되풀이 주기
export const PITCH = 0.24; // 나사 피치(한 바퀴에 올라가는 높이)
export const CEIL = 2.23; // 속 뚜껑 천장 윗면(병 입구 2.15 위)
export const TOOTH_N = 8; // 톱니 수
export const TOOTH_DEG = 45; // 톱니 한 칸
export const TOOTH_H = 0.08; // 톱니 높이
export const GAP0 = 0.5; // 안 눌렀을 때 두 천장 사이의 틈
export const PRESS_DROP = 0.24; // 누르면 내려가는 깊이
export const OPEN_END = 733; // 열고 난 뒤 겉 뚜껑의 각
export const R_LEG = 0.89; // 받침 길이를 펴서 잴 때의 반지름
export const LEG_R0 = 0.82;
export const LEG_R1 = 0.96;
export const LEG_T = 0.03; // 받침 두께
export const LEG_SEGS = 24;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** S(u) = u²(3 − 2u), 0~1 로 자름 */
export const S = (u: number): number => {
  const k = clamp01(u);
  return k * k * (3 - 2 * k);
};

/** M(c, a, b): 0.4초 동안 빨라지고 같은 빠르기로 돌다가 0.4초 동안 느려지는 0→1 의 식 */
export function M(c: number, a: number, b: number): number {
  const D = b - a;
  const v = 1 / (D - 0.4);
  const tau = c - a;
  if (tau <= 0) return 0;
  if (tau >= D) return 1;
  if (tau < 0.4) return (v * tau * tau) / 0.8;
  if (tau > D - 0.4) return 1 - (v * (D - tau) * (D - tau)) / 0.8;
  return v * (tau - 0.2);
}

/** 톱니 윗면의 높이(톱니 안의 각 u = 0~45°). 0~14° 는 평평한 자리(0), 14~43° 비스듬한 면, 43~45° 꼭대기 */
export function toothTop(u: number): number {
  if (u <= 14) return 0;
  if (u <= 43) return (TOOTH_H * (u - 14)) / 29;
  return TOOTH_H;
}

export interface State {
  /** 겉 뚜껑의 각(°) */
  O: number;
  /** 속 뚜껑의 각(°) */
  I: number;
  /** 서로 어긋난 각 O − I (°) */
  phi: number;
  /** 누름 0~1 */
  K: number;
  /** 톱니를 넘는 들썩임 높이 */
  H: number;
  /** 두 뚜껑 사이의 틈 */
  g: number;
  /** 속 뚜껑이 올라간 높이 */
  h: number;
}

export function newState(): State {
  return { O: 0, I: 0, phi: 0, K: 0, H: 0, g: GAP0, h: 0 };
}

/** 시각 c(0~15) 의 모든 값 */
export function state(c: number, out: State): State {
  const O = 371 * M(c, 0.5, 4.7) + 362 * M(c, 5.9, 9.0) - 373 * M(c, 10.3, 14.2);
  let I: number;
  if (c < 5.9) I = 0;
  else if (c < 10.3) I = Math.max(0, O - 373);
  else I = Math.min(360, O - 360);
  const phi = O - I;
  const Kp = S((c - 5.0) / 0.6) - S((c - 9.3) / 0.6);
  const H = Kp > 0 ? 0 : toothTop(mod(phi, TOOTH_DEG));
  out.O = O;
  out.I = I;
  out.phi = phi;
  out.K = Kp;
  out.H = H;
  out.g = GAP0 - PRESS_DROP * Kp + H;
  out.h = (PITCH * I) / 360;
  return out;
}

// ───────────── 탄성 받침의 모양 ─────────────
export const X0 = 30 * DEG * R_LEG; // 안 휘었을 때 가로 길이 0.466003
export const M0 = GAP0 / X0; // 처음 기울기 1.072955

/** 받침 아랫면의 높이(뿌리가 0, 끝이 −γ), u = 0(뿌리)~1(끝), X = 가로 길이, gamma = 끝의 깊이 */
export function legY(u: number, X: number, gamma: number): number {
  const mX = M0 * X;
  return -mX * u + ((mX - gamma) * (3 * u * u - u * u * u)) / 2;
}

/** 아랫면 곡선의 길이(400등분) */
export function legArc(X: number, gamma: number): number {
  const n = 400;
  let s = 0;
  let px = 0;
  let py = 0;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const x = X * u;
    const y = legY(u, X, gamma);
    s += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return s;
}

/** 길이가 늘 같게(안 휘었을 때의 길이) */
export const LEG_LEN = legArc(X0, GAP0);

const G_LO = GAP0 - PRESS_DROP;
const G_CELLS = 120;
/** γ 0.26~0.50 을 120칸으로 나눈 가로 길이 표(이분법). 쓸 때는 직선으로 잇는다 */
export const X_TABLE: number[] = (() => {
  const tab: number[] = [];
  for (let k = 0; k <= G_CELLS; k++) {
    const gamma = G_LO + ((GAP0 - G_LO) * k) / G_CELLS;
    let lo = 0.3;
    let hi = 0.8;
    for (let it = 0; it < 60; it++) {
      const mid = (lo + hi) / 2;
      if (legArc(mid, gamma) < LEG_LEN) lo = mid;
      else hi = mid;
    }
    tab.push((lo + hi) / 2);
  }
  return tab;
})();

export function legX(gamma: number): number {
  const f = clamp01((gamma - G_LO) / (GAP0 - G_LO)) * G_CELLS;
  const i = Math.min(G_CELLS - 1, Math.floor(f));
  return X_TABLE[i]! + (X_TABLE[i + 1]! - X_TABLE[i]!) * (f - i);
}

export type P3 = [number, number, number];

/** 받침 i = 0 의 단면 25개(겉 뚜껑 좌표). 단면마다 4점: 안쪽-아래, 바깥쪽-아래, 바깥쪽-위, 안쪽-위 */
export function legSections(X: number, gamma: number): P3[][] {
  const secs: P3[][] = [];
  for (let j = 0; j <= LEG_SEGS; j++) {
    const ring: P3[] = [];
    for (let m = 0; m < 4; m++) {
      const p: number[] = [0, 0, 0];
      legVertex(j, m, X, gamma, p, 0);
      ring.push([p[0]!, p[1]!, p[2]!]);
    }
    secs.push(ring);
  }
  return secs;
}

/** 받침의 한 꼭짓점(단면 j, 점 m)을 out[o..o+2] 에 쓴다 — 새 객체를 만들지 않는다 */
export function legVertex(j: number, m: number, X: number, gamma: number, out: ArrayLike<number> & { [i: number]: number }, o: number): void {
  const u = j / LEG_SEGS;
  const a = 30 * DEG - (X * u) / R_LEG;
  const r = m === 0 || m === 3 ? LEG_R0 : LEG_R1;
  const y = legY(u, X, gamma) + (m >= 2 ? LEG_T : 0);
  out[o] = r * Math.cos(a);
  out[o + 1] = y;
  out[o + 2] = -r * Math.sin(a);
}

/** 받침 끝이 안 휘었을 때의 자리(0°)에서 닫는 쪽으로 미끄러진 각(°) */
export function legTipShift(gamma: number): number {
  return (legX(gamma) - X0) / R_LEG / DEG;
}

// ───────────── 톱니 ─────────────
export const RAT_R0 = 0.8;
export const RAT_R1 = 0.98;
export const RAT_Y0 = 2.228;

/** 톱니 k(0~7) 의 단면 32개(속 뚜껑 좌표). a = 45k + 14 ~ 45k + 45, 1° 간격 */
export function toothSections(k: number): P3[][] {
  const secs: P3[][] = [];
  for (let u = 14; u <= 45; u++) {
    const a = (TOOTH_DEG * k + u) * DEG;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const yt = CEIL + toothTop(u);
    secs.push([
      [RAT_R0 * c, RAT_Y0, -RAT_R0 * s],
      [RAT_R1 * c, RAT_Y0, -RAT_R1 * s],
      [RAT_R1 * c, yt, -RAT_R1 * s],
      [RAT_R0 * c, yt, -RAT_R0 * s]
    ]);
  }
  return secs;
}

// ───────────── 나사 ─────────────
/** 속 뚜껑 나사산 조각 다섯: n(산 가운데가 y = 0.24 n 인 바퀴 수), th0(자른 면의 각, 도), 뒤쪽으로 가는 방향 */
export interface Stub {
  n: number;
  th0: number;
  dir: 1 | -1;
}
export const STUBS: readonly Stub[] = [
  { n: 7.25, th0: 90, dir: 1 },
  { n: 7.75, th0: 270, dir: -1 },
  { n: 8.25, th0: 90, dir: 1 },
  { n: 8.75, th0: 270, dir: -1 },
  { n: 9.25, th0: 90, dir: 1 }
];
export const STUB_SPAN = 10; // 자른 면에서 뒤쪽으로 가는 각(°)
/** 나사산 단면(r, 산 가운데에서 잰 높이) */
export const STUB_PROFILE: readonly [number, number][] = [
  [0.905, -0.1],
  [0.825, -0.075],
  [0.825, 0.075],
  [0.905, 0.1]
];

/** 조각이 보이는 때: N = I/360 */
export function stubVisible(idx: number, N: number): boolean {
  switch (idx) {
    case 0:
      return N < 0.333;
    case 1:
      return N < 0.833;
    case 2:
      return true;
    case 3:
      return N > 0.25;
    default:
      return N > 0.75;
  }
}

/** 병 나사의 산 가운데 높이(th 는 +z 에서 +x 쪽으로 잰 각, 도) */
export const bottleCrest = (k: number, th: number): number => PITCH * (k + 0.5) + (PITCH * th) / 360;

/** 조각의 산 가운데 높이 */
export const stubCenter = (s: Stub, th: number): number => PITCH * s.n + (PITCH * (th - s.th0)) / 360;
