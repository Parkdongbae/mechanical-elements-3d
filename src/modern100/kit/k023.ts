// 023 카메라 자동 초점 — 시각만의 닫힌 식과 회전체 단면(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/023.md
// 광축은 x 방향(센서 쪽이 +x), 광축의 y 1.16 · z 0. 단면 꼭짓점은 (r, x) 반시계(바깥벽에서 x 가 증가).

export type V2 = [number, number];

export const T = 14; // 되풀이 주기(초)
export const AXIS_Y = 1.16;
export const F = 0.8; // 얇은 렌즈의 초점 거리
export const X_SENSOR = 1.9; // 센서 앞면의 x
export const X_FLOWER = -2.0; // 꽃의 한 점의 x
export const X_FAR = -2.1; // 먼 빛이 시작하는 x
export const D = X_SENSOR - X_FLOWER; // 꽃에서 센서까지 3.9
/** 가까운 초점에서 렌즈 뒤 거리 b: 1/a + 1/b = 1/f, a + b = D */
export const B_NEAR = (D - Math.sqrt(D * D - 4 * F * D)) / 2;
/** 먼 초점에서 가까운 초점이 될 때 렌즈가 센서에서 더 멀어지는 거리 */
export const S_N = B_NEAR - F;
export const X_LENS0 = 1.1; // 먼 초점(전류 0)일 때 렌즈 가운데의 x = 센서 앞면 − f
export const LIGHT_H: readonly number[] = [-0.4, -0.2, 0, 0.2, 0.4];
export const ARROW_K = 0.42; // 힘 화살표 길이 = ARROW_K · u
export const ARROW_MIN = 0.22; // u 가 이보다 작으면 화살표를 숨긴다
export const R0 = 0.03; // 센서가 한 점일 때 그리는 점의 반지름

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** u²(3−2u): 시작과 끝이 부드러운 0→1 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 시각 t 의 모든 값(새 객체 없이 채운다) */
export interface State {
  c: number;
  /** 코일 전류(0~1) */
  u: number;
  /** 렌즈가 먼 초점 자리에서 센서와 멀어진 거리 */
  s: number;
  /** 렌즈 가운데의 x */
  xL: number;
  /** 꽃이 비킨 정도(0~1), 꽃 묶음의 z */
  q: number;
  fz: number;
  /** 빛의 진하기: 가까운 빛, 먼 빛 */
  kN: number;
  kF: number;
  /** 가까운 빛이 렌즈 뒤에서 모이는 거리, 모이는 x, 센서에서 번진 원의 반지름 */
  bN: number;
  xIN: number;
  rbN: number;
  /** 먼 빛: 모이는 x, 번진 원의 반지름 */
  xIF: number;
  rbF: number;
  /** 찍는 물체의 한 점의 x(자동 움직임에서는 꽃의 −2.0) */
  ox: number;
}
export const newState = (): State => ({ c: 0, u: 1, s: 0, xL: 0, q: 0, fz: 0, kN: 1, kF: 0, bN: 0, xIN: 0, rbN: 0, xIF: 0, rbF: 0, ox: X_FLOWER });

export function state(t: number, o: State): State {
  const c = mod(t, T);
  o.c = c;
  const u = 1 - S((c - 4.2) / 2.4) + S((c - 10.4) / 2.4);
  o.u = u;
  const s = S_N * u;
  o.s = s;
  const xL = X_LENS0 - s;
  o.xL = xL;
  const q = S((c - 1.5) / 1.5) - S((c - 8) / 1.5);
  o.q = q;
  o.fz = -1.25 * q;
  o.kN = 1 - S((c - 1.5) / 0.2) + S((c - 9.5) / 0.3);
  o.kF = S((c - 3.0) / 0.3) - S((c - 7.8) / 0.2);
  const a = xL - X_FLOWER; // 꽃에서 렌즈까지
  const bN = 1 / (1 / F - 1 / a);
  o.bN = bN;
  o.xIN = xL + bN;
  o.rbN = (0.4 * Math.abs(bN - (X_SENSOR - xL))) / bN;
  o.xIF = xL + F;
  o.rbF = (0.4 * Math.abs(F - (X_SENSOR - xL))) / F;
  o.ox = X_FLOWER;
  return o;
}

// ── 조작(2026-12-02): 물체까지 거리 ──
// 「거리」 v(0~100%): 카메라 앞면(x 0.22)에서 물체까지 d = 2.22 / (1 − v/100). v = 0 이 꽃(d 2.22), v = 100 이 아주 먼 산(d = ∞, 평행한 빛).
// 초점이 맞는 렌즈 자리: 물체-센서 거리 K = 1.9 − ox = 1.68 + d, 렌즈 뒤 거리 b 는 b² − K·b + f·K = 0 의 작은 뿌리, 렌즈가 나온 거리 s = b − f, 전류 u* = s / sN.
export const X_FRONT = 0.22;
export const D_MIN = X_FRONT - X_FLOWER; // 2.22
export const D_INF = 1e6;
export const FLOWER_MIN_OX = -2.12; // 이보다 멀면 바닥 밖이라 꽃을 숨긴다
export const distOf = (v: number): number => (v >= 100 ? D_INF : D_MIN / (1 - v / 100));
/** 거리 v 의 물체에 초점이 맞는 전류 u* (0~1) */
export function uFor(v: number): number {
  if (v >= 100) return 0;
  const K = X_SENSOR - X_FRONT + distOf(v);
  const b = (2 * F * K) / (K + Math.sqrt(K * K - 4 * F * K));
  return clamp01((b - F) / S_N);
}
export const kNOf = (v: number): number => 1 - S((v - 90) / 10);
export const kFOf = (v: number): number => S((v - 90) / 10);

const V_RATE = 70; // 물체가 멀어지거나 가까워지는 빠르기(%/초)
const TAU_SENSE = 0.3; // 흐린 정도를 읽고 판단하는 데 걸리는 시간(초)
const TAU_I = 0.15; // 전류가 따라가는 시간(초)
const I_RATE = 0.5; // 전류가 바뀌는 가장 빠른 빠르기(1/초)
const Z_RATE = 1.25; // 비켰던 꽃이 돌아오는 빠르기(1/초)
const K_RATE = 3.5; // 빛의 진하기가 바뀌는 빠르기(1/초)

export interface Man {
  /** 물체의 지금 거리(%), 학생이 정한 거리(%) */
  v: number;
  vT: number;
  /** 제어가 읽은 목표 전류, 지금 전류 */
  sens: number;
  u: number;
  fz: number;
  kN: number;
  kF: number;
}
export const newMan = (): Man => ({ v: 0, vT: 0, sens: 1, u: 1, fz: 0, kN: 1, kF: 0 });
/** 자동 움직임의 지금 값 o 에서 이어 시작한다 */
export function startMan(m: Man, o: State): void {
  m.v = o.kF > o.kN || o.q >= 0.999 ? 100 : 0;
  m.vT = m.v;
  m.u = o.u;
  m.sens = o.u;
  m.fz = o.fz;
  m.kN = o.kN;
  m.kF = o.kF;
}
const toward = (x: number, t: number, step: number): number => (Math.abs(t - x) <= step ? t : x + Math.sign(t - x) * step);
export function stepMan(m: Man, h: number): void {
  m.v = toward(m.v, m.vT, V_RATE * h);
  const us = uFor(m.v);
  m.sens += (us - m.sens) * (1 - Math.exp(-h / TAU_SENSE));
  if (Math.abs(us - m.sens) < 2e-4) m.sens = us;
  const du = Math.max(-I_RATE * h, Math.min(I_RATE * h, (m.sens - m.u) * (1 - Math.exp(-h / TAU_I))));
  m.u = clamp01(m.u + du);
  if (Math.abs(m.sens - m.u) < 2e-4) m.u = m.sens;
  m.fz = toward(m.fz, 0, Z_RATE * h);
  m.kN = toward(m.kN, kNOf(m.v), K_RATE * h);
  m.kF = toward(m.kF, kFOf(m.v), K_RATE * h);
}
/** 모든 값이 목표에 닿았는가(자동 움직임으로 돌아갈 수 있다) */
export const manSettled = (m: Man): boolean =>
  m.v === m.vT && m.sens === uFor(m.v) && m.u === m.sens && m.fz === 0 && m.kN === kNOf(m.v) && m.kF === kFOf(m.v);
/** 조작 상태 m 의 모든 값을 o 에 채운다(자동 움직임의 state 와 같은 식) */
export function manFill(m: Man, o: State): State {
  o.c = 0;
  o.u = m.u;
  const s = S_N * m.u;
  o.s = s;
  const xL = X_LENS0 - s;
  o.xL = xL;
  o.fz = m.fz;
  o.q = -m.fz / 1.25;
  o.kN = m.kN;
  o.kF = m.kF;
  const ox = X_FRONT - distOf(m.v);
  o.ox = ox;
  const bN = 1 / (1 / F - 1 / (xL - ox));
  o.bN = bN;
  o.xIN = xL + bN;
  o.rbN = (0.4 * Math.abs(bN - (X_SENSOR - xL))) / bN;
  o.xIF = o.xIN;
  o.rbF = o.rbN;
  return o;
}

/** 렌즈 뒤에서 높이 h 인 빛줄기의 y (x 는 세계 좌표, bp 는 모이는 거리 b′) */
export const rayY = (h: number, xL: number, bp: number, x: number): number => AXIS_Y + h * (1 - (x - xL) / bp);

/** 센서에 찍히는 점의 반지름과 진하기 */
export const blurR = (rb: number): number => Math.hypot(R0, rb);
export const blurOpacity = (k: number, rb: number): number => k * Math.pow(R0 / blurR(rb), 1.3);

// ── 판 용수철의 팔 ──
export const LEAF = {
  xFront: 0.71,
  xRear: 1.65,
  r0: 0.52,
  r1: 0.9,
  half: 0.025, // 반지름 방향 폭의 절반
  t: 0.006, // x 방향 두께의 절반
  segs: 48
};
const DEG = Math.PI / 180;
/** 팔 k 의 v(0~1) 지점: [r, φ(라디안), x]. φ 는 +y 에서 −z 쪽으로 잰 각 → y = 1.16 + r cos φ, z = −r sin φ */
export function armAt(k: number, v: number, s: number, x0: number): [number, number, number] {
  const r = LEAF.r0 + (LEAF.r1 - LEAF.r0) * v;
  const phi = (8 + 90 * k + 75 * v) * DEG;
  return [r, phi, x0 - s * (1 - S(v))];
}

// ── 찍힌 모습의 점 ──
export const PIC = { cx: 1.05, cy: 2.63, z: 0.006 };
export interface PicDot {
  x: number;
  y: number;
  /** 0 분홍, 1 노랑(꽃 가운데) */
  tone: number;
}
/** 꽃 30점: 분홍 25 + 노랑 5(노랑이 나중에 그려진다) */
export function flowerDots(): PicDot[] {
  const out: PicDot[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (90 + 72 * k) * DEG;
    for (const [d, da] of [[0.14, 0], [0.22, 0], [0.29, 0], [0.22, 13], [0.22, -13]] as [number, number][]) {
      out.push({ x: d * Math.cos(a + da * DEG), y: d * Math.sin(a + da * DEG), tone: 0 });
    }
  }
  out.push({ x: 0, y: 0, tone: 1 });
  for (let m = 0; m < 4; m++) {
    const a = (45 + 90 * m) * DEG;
    out.push({ x: 0.05 * Math.cos(a), y: 0.05 * Math.sin(a), tone: 1 });
  }
  return out;
}
/** 산 30점: 꺾은선을 길이로 같게 나눈다(끝점 포함) */
export function mountDots(): PicDot[] {
  const line: V2[] = [[-0.55, -0.25], [-0.2, 0.22], [0.02, -0.02], [0.25, 0.3], [0.58, -0.25]];
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const l = Math.hypot(line[i + 1]![0] - line[i]![0], line[i + 1]![1] - line[i]![1]);
    lens.push(l);
    total += l;
  }
  const out: PicDot[] = [];
  const N = 30;
  for (let n = 0; n < N; n++) {
    let d = (total * n) / (N - 1);
    let i = 0;
    while (i < lens.length - 1 && d > lens[i]!) {
      d -= lens[i]!;
      i++;
    }
    const f = Math.min(1, d / lens[i]!);
    const a = line[i]!;
    const b = line[i + 1]!;
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, tone: 0 });
  }
  return out;
}

// ── 회전체 단면 (r, x) ──
/** 고리(관) 단면: 안쪽 면까지 닫는다 */
export const tubeP = (r0: number, r1: number, x0: number, x1: number): V2[] => [[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]];
/** 렌즈 가운데는 두껍고 가장자리(r 0.46)는 얇은 닫힌 단면: 열두 점 */
export function lensP(): V2[] {
  const R = 0.46;
  const edge = (r: number): number => 0.02 + 0.06 * (1 - (r / R) * (r / R));
  const p: V2[] = [];
  for (let k = 0; k <= 5; k++) p.push([(R * k) / 5, -edge((R * k) / 5)]);
  for (let k = 5; k >= 0; k--) p.push([(R * k) / 5, edge((R * k) / 5)]);
  return p;
}
export const BARREL = { r0: 0.46, r1: 0.52, x0: -0.4, x1: 0.56 };
export const COIL = { r: 0.547, tube: 0.027, xs: [0.046, 0.1, 0.154] as readonly number[] };
export const YOKE = { r0: 0.76, r1: 0.9, x0: 0.78, x1: 1.3 };
export const MAG = { rIn: 0.61, rMid: 0.685, rOut: 0.76, x0: 0.78, x1: 1.3 };
