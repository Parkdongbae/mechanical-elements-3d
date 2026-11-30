// 467 로버트슨의 수압 잭 전용 키트 — 상수와 닫힌 식 운동(state467)
// 설계표 docs/mm507-sheets/467.md 동작 1 ~ 7 그대로. 모든 값은 시간 t 만의 함수(누적 상태 없음).
const D2R = Math.PI / 180;

export const K467 = {
  F: [-0.95, 1.162] as [number, number], // 지레 받침점
  A: 0.5, // 받침점 → 펌프 핀 K
  RL: 2.25, // 받침점 → 손잡이 끝
  XP: -0.56, // 플런저 x
  LK: 0.3, // 이음 고리 길이
  TP: 1.5, // 한 번 누르는 시간
  N: 12, // 누르는 횟수
  TC: 24, // 한 주기
  RAT: 0.16, // 폭을 지름으로 본 면적 비 (0.12/0.30)²
  H: [1.83, 1.32] as [number, number], // 경첩
  C0: 0.8, // 갈고리 윗모서리 x
  YTOP: 0,
  YBOT: 0,
  S: 0,
  DR: 0,
  RM: 0
};

/** 각 θ(rad) 에서 펌프 핀 K 와 플런저 핀 높이 Yp */
function geoAt(theta: number): { kx: number; ky: number; yp: number } {
  const kx = K467.F[0] + K467.A * Math.cos(theta);
  const ky = K467.F[1] + K467.A * Math.sin(theta);
  const dx = kx - K467.XP;
  return { kx, ky, yp: ky - Math.sqrt(K467.LK * K467.LK - dx * dx) };
}

K467.YTOP = geoAt(52 * D2R).yp;
K467.YBOT = geoAt(25 * D2R).yp;
K467.S = K467.YTOP - K467.YBOT;
K467.DR = K467.RAT * K467.S;
K467.RM = K467.N * K467.DR;

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** g(s) = s − sin(2πs)/(2π) */
const g = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

/** 지레 각(rad) */
export function theta467(t: number): number {
  const tc = mod(t, K467.TC);
  return tc < K467.TP * K467.N ? (38.5 + 13.5 * Math.cos((2 * Math.PI * tc) / K467.TP)) * D2R : 52 * D2R;
}

/** 엄지나사 물러남 m */
function screw467(t: number): number {
  const u = mod(t, K467.TC) - K467.TP * K467.N;
  if (u < 0) return 0;
  if (u < 1) return 0.08 * g(u);
  if (u < 5) return 0.08;
  if (u < 6) return 0.08 * (1 - g(u - 5));
  return 0.08 * (1 - g(1));
}

/** 실린더가 오른 높이 R */
export function rise467(t: number): number {
  const tc = mod(t, K467.TC);
  const tp = K467.TP * K467.N;
  if (tc < tp) {
    const n = Math.floor(tc / K467.TP);
    const ph = tc - K467.TP * n;
    return n * K467.DR + (ph < 0.75 ? K467.RAT * (K467.YTOP - geoAt(theta467(t)).yp) : K467.DR);
  }
  const u = tc - tp;
  if (u < 0.8) return K467.RM;
  if (u < 4.8) return K467.RM * (1 - g((u - 0.8) / 4));
  return 0;
}

export interface Dot467 {
  x: number;
  y: number;
  visible: boolean;
}

type P2 = [number, number];
const SUCTION_PATH: P2[] = [
  [-0.62, 0.36],
  [-0.62, 0.57],
  [-0.56, 0.62]
];
const PRESS_PATH: P2[] = [
  [-0.56, 0.62],
  [-0.45, 0.56],
  [-0.3, 0.53],
  [0.05, 0.53],
  [0.05, 1.88]
];
const RETURN_PATH: P2[] = [
  [0.05, 1.88],
  [0.05, 0.33],
  [-0.025, 0.33],
  [-0.03, 0.28],
  [-0.4, 0.27]
];

function pathLen(p: P2[]): number {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
  return L;
}
const L_SUCTION = pathLen(SUCTION_PATH);
const L_PRESS = pathLen(PRESS_PATH);
const L_RETURN = pathLen(RETURN_PATH);

function at(p: P2[], s: number): P2 {
  let rest = s;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= l || i === p.length - 1) {
      const f = l > 0 ? Math.min(1, rest / l) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    rest -= l;
  }
  return p[p.length - 1]!;
}

export const N_SUCTION = 6;
export const N_PRESS = 26;
export const N_RETURN = 26;

export interface State467 {
  tc: number;
  theta: number;
  dtheta: number; // rad/s
  K: P2;
  Yp: number;
  pb: number;
  tip: P2;
  v: number;
  phiS: number;
  phiD: number;
  R: number;
  dR: number; // /s
  m: number;
  alpha: number;
  Lw: number;
  Us: number;
  D: number;
  B: number;
  suction: Dot467[];
  press: Dot467[];
  ret: Dot467[];
}

/** t(초) → 모든 자세·수위·입자. 설계표 동작 1 ~ 7 */
export function state467(t: number): State467 {
  const tc = mod(t, K467.TC);
  const tp = K467.TP * K467.N;
  const theta = theta467(t);
  const gm = geoAt(theta);
  const Yp = gm.yp;
  const tip: P2 = [K467.F[0] + K467.RL * Math.cos(theta), K467.F[1] + K467.RL * Math.sin(theta)];
  const dtheta = (theta467(t + 0.01) - theta467(t - 0.01)) / 0.02;
  const m = screw467(t);

  // 플런저 빠르기와 두 덮개
  let v = 0;
  if (!(tc >= 17.99 || tc < 0.01)) v = (geoAt(theta467(t + 0.001)).yp - geoAt(theta467(t - 0.001)).yp) / 0.002;
  const phiS = 40 * D2R * clamp01(v / 0.06);
  const phiD = 40 * D2R * clamp01(-v / 0.06);

  const R = rise467(t);
  const dR = (rise467(t + 0.01) - rise467(t - 0.01)) / 0.02;

  // 짐 들보
  const dx = K467.H[0] - K467.C0;
  const dy = 0.04 + R;
  const alpha = Math.atan2(dy, dx) + Math.asin(0.04 / Math.hypot(dx, dy));

  // 누적 길이
  let Us = 0;
  let D = 0;
  let B = 0;
  let w: number;
  if (tc < tp) {
    const n = Math.floor(tc / K467.TP);
    const ph = tc - K467.TP * n;
    Us = n * K467.S + (ph > 0.75 ? Yp - K467.YBOT : 0);
    D = R / K467.RAT;
    w = K467.RAT * Us;
  } else {
    const u = tc - tp;
    if (u > 0.8) B = K467.RM - R;
    w = R;
  }
  const Lw = 0.7 - 0.2479 * w;

  // 입자
  const suction: Dot467[] = [];
  const press: Dot467[] = [];
  const ret: Dot467[] = [];
  const pumping = tc < tp;
  for (let i = 0; i < N_SUCTION; i++) {
    const [x, y] = at(SUCTION_PATH, mod((i * L_SUCTION) / N_SUCTION + 2 * Us, L_SUCTION));
    suction.push({ x, y, visible: pumping && !(y > 0.485 && y < 0.535) });
  }
  for (let i = 0; i < N_PRESS; i++) {
    const [x, y] = at(PRESS_PATH, mod((i * L_PRESS) / N_PRESS + 3 * D, L_PRESS));
    press.push({ x, y, visible: pumping && !(x > -0.4 && x < -0.36) });
  }
  const u = tc - tp;
  for (let i = 0; i < N_RETURN; i++) {
    const [x, y] = at(RETURN_PATH, mod((i * L_RETURN) / N_RETURN + 10 * B, L_RETURN));
    ret.push({ x, y, visible: !pumping && u > 0.8 && u < 4.8 });
  }

  return {
    tc,
    theta,
    dtheta,
    K: [gm.kx, gm.ky],
    Yp,
    pb: Yp - 0.41,
    tip,
    v,
    phiS,
    phiD,
    R,
    dR,
    m,
    alpha,
    Lw,
    Us,
    D,
    B,
    suction,
    press,
    ret
  };
}
