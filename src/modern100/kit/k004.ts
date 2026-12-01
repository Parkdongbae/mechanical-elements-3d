// 004 압력솥의 압력 추 — 시각 t 만의 닫힌 식(설계표 docs/modern100-sheets/004.md 「구동」). 주기 12 초.
// f = 압력비(추가 들리는 압력 78.0 kPa = 1), h = 추가 들린 높이, E = 구멍으로 나간 증기의 양(점의 길), fl = 불의 세기.
export const T = 12;
export const H_MAX = 0.045;
export const P_LIFT = 78.0; // kPa — 추 100 g(0.98 N) ÷ 구멍 넓이 12.57 mm²
export const F_WEIGHT = 0.98; // N

const PI = Math.PI;
export const C = (s: number): number => (1 - Math.cos(PI * s)) / 2;
export const IC = (s: number): number => (s - Math.sin(PI * s) / PI) / 2;
export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const frac = (x: number): number => x - Math.floor(x);

/** 지금(phase) 의 뜻 */
export type Phase = 'seal' | 'rise' | 'fall' | 'gapBefore' | 'gapAfter' | 'low';

export interface State {
  x: number; // 12 초 안의 시각
  f: number;
  h: number;
  tilt: number; // 라디안
  E: number;
  fl: number;
  j: number;
  v: number;
  phase: Phase;
}

export function newState(): State {
  return { x: 0, f: 0.62, h: 0, tilt: 0, E: 0, fl: 1, j: 0, v: 0, phase: 'seal' };
}

export function state(t: number, o: State): State {
  const x = ((t % T) + T) % T;
  o.x = x;
  o.j = 0;
  o.v = 0;
  o.h = 0;
  o.tilt = 0;
  // 불
  let fl = 1;
  if (x >= 7.5 && x < 8.1) fl = 1 - 0.65 * C((x - 7.5) / 0.6);
  else if (x >= 8.1 && x < 10.8) fl = 0.35;
  else if (x >= 10.8 && x < 11.4) fl = 0.35 + 0.65 * C((x - 10.8) / 0.6);
  o.fl = fl;
  if (x < 3 || x >= 11.4) {
    const s = (x < 3 ? x + 0.6 : x - 11.4) / 3.6;
    o.f = 0.62 + 0.32 * (1 - Math.cos((PI * s) / 2));
    o.E = 0;
    o.phase = 'seal';
    return o;
  }
  if (x >= 7.5) {
    const s = (x - 7.5) / 3.9;
    o.f = 0.62 + 0.32 * (1 - C(s));
    o.E = 5;
    o.phase = 'low';
    return o;
  }
  // 3 ~ 7.5 : 0.9 초짜리 들썩임 다섯 번
  const j = Math.min(4, Math.floor((x - 3) / 0.9));
  const v = (x - 3 - 0.9 * j) / 0.9;
  o.j = j;
  o.v = v;
  o.f = v < 0.35 ? 0.94 + 0.12 * C(v / 0.35) : 1.06 - 0.12 * C((v - 0.35) / 0.65);
  let h = 0;
  if (v > 0.175 && v < 0.65) h = H_MAX * C((v - 0.175) / 0.475);
  else if (v >= 0.65 && v < 0.92) h = H_MAX * (1 - C((v - 0.65) / 0.27));
  o.h = h;
  const sg = j % 2 === 1 ? -1 : 1;
  o.tilt = ((3 * (h / H_MAX) * Math.sin((4 * PI * (v - 0.175)) / 0.745) * sg) * PI) / 180;
  let ev = 0;
  if (v <= 0.175) ev = 0;
  else if (v < 0.65) ev = 0.475 * IC((v - 0.175) / 0.475);
  else if (v < 0.92) {
    const s = (v - 0.65) / 0.27;
    ev = 0.2375 + 0.27 * (s - IC(s));
  } else ev = 0.3725;
  o.E = j + ev / 0.3725;
  o.phase = v <= 0.175 ? 'gapBefore' : v < 0.65 ? 'rise' : v < 0.92 ? 'fall' : 'gapAfter';
  return o;
}

/** 압력 kPa(바깥보다 높은 만큼) */
export const pressure = (f: number): number => P_LIFT * f;
/** 물이 끓는 온도(앙투안 식, ℃) */
export const boilTemp = (p: number): number => 1810.94 / (8.14019 - Math.log10((101.325 + p) * 7.50062)) - 244.485;

// ── 점의 흩뿌림 상수 ──
export const hash1 = (k: number): number => frac((k + 0.5) * 0.618034);
export const hash2 = (k: number): number => frac((k + 0.5) * 0.754878);
export const hash3 = (k: number): number => frac((k + 0.5) * 0.56984);

// ── 구멍을 지나는 증기의 길(오른쪽 sg = +1). 설계표 길에서 관 속의 끝(원뿔 아래)을 원뿔 속으로 파고들지 않게 다듬음 ──
export const VENT_PTS: [number, number][] = [
  [0, 1.76],
  [0, 2.24],
  [0.03, 2.272],
  [0.042, 2.312],
  [0.075, 2.332],
  [0.095, 2.318],
  [0.095, 2.1],
  [0.2, 2.085],
  [0.32, 2.085]
];
const cum: number[] = [0];
for (let i = 1; i < VENT_PTS.length; i++) {
  const a = VENT_PTS[i - 1]!;
  const b = VENT_PTS[i]!;
  cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const VENT_LEN = cum[cum.length - 1]!;
/** 추가 닫혔을 때 원뿔이 막는 자리(관 속의 끝)의 길이 비율 */
export const VENT_SEAL = cum[2]! / VENT_LEN;

/** 길이 비율 q(0~1) 의 점. x 는 sg 를 곱해 돌려준다 */
export function ventAt(q: number, sg: number, out: [number, number]): void {
  const L = q * VENT_LEN;
  let i = 1;
  while (i < cum.length - 1 && cum[i]! < L) i++;
  const a = VENT_PTS[i - 1]!;
  const b = VENT_PTS[i]!;
  const u = (L - cum[i - 1]!) / (cum[i]! - cum[i - 1]!);
  out[0] = (a[0] + (b[0] - a[0]) * u) * sg;
  out[1] = a[1] + (b[1] - a[1]) * u;
}
