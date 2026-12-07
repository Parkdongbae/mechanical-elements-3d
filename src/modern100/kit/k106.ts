// 106 가스레인지의 불꽃 지킴 장치 — 식(three 없이). 설계표 docs/modern100-sheets/106.md.
// 자동 움직임은 시각 c = ((t % 16) + 16) % 16 만의 닫힌 식이다. 조작 중의 식(h 의 변화·붙잡음 등)은 모델(d106.ts)이 쌓아 간다.

export const DEG = Math.PI / 180;
export const PERIOD = 16;
export const TH = 1.2; // 막대가 데워지는 시간 상수(초)
export const TC = 1.5; // 식는 시간 상수(초)
export const U = 6; // 식는 구간의 끝(초)
export const HT = 0.3; // 전자석이 붙잡는 데 필요한 전기
export const T_IGN = 2.0;
export const T_OUT = 10.0;
export const PD_MAX = 0.1; // 손잡이를 끝까지 누른 깊이
export const S_MAX = 0.1; // 밸브 막대가 열린 길이
export const SNAP = 0.12; // 용수철이 밸브를 닫는 시간

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const S = (x: number): number => {
  const y = clamp(x, 0, 1);
  return y * y * (3 - 2 * y);
};
export const mod16 = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;
export const frac = (x: number): number => x - Math.floor(x);

const E4 = Math.exp(-U / TC);
export const H10 = 1 - Math.exp(-(T_OUT - T_IGN) / TH);
/** 불이 꺼진 뒤 전기가 0.30 으로 줄어 용수철이 밸브를 닫기 시작하는 시각(≈ 11.7414) */
export const T_REL = T_OUT - TC * Math.log((HT * (1 - E4)) / H10 + E4);
/** 막대가 데워져 전기가 0.30 이 되는 시각(이 뒤부터 전자석이 붙잡을 수 있다) */
export const T_HELD = T_IGN - TH * Math.log(1 - HT);

/** 누른 깊이 0~0.10 */
export const pdOf = (c: number): number => PD_MAX * (S((c - 1.0) / 0.4) - S((c - 6.3) / 0.4));
/** 돌린 각(도) 0~90 */
export const thOf = (c: number): number => 90 * (S((c - 1.4) / 0.6) - S((c - 12.6) / 0.8));
/** 막대가 만든 전기 0~1 */
export function hOf(c: number): number {
  if (c < T_IGN) return 0;
  if (c < T_OUT) return 1 - Math.exp(-(c - T_IGN) / TH);
  return H10 * ((Math.exp(-(c - T_OUT) / TC) - E4) / (1 - E4));
}
/** 전자석이 밸브를 붙잡고 있는가(자동) */
export const heldAuto = (c: number): boolean => c >= T_HELD && c < T_REL;
/** 밸브 막대의 열림 s 0~0.10 */
export function sOf(c: number): number {
  const pd = pdOf(c);
  if (c >= 1.4 && c < T_REL) return Math.max(pd, S_MAX);
  if (c >= T_REL && c < T_REL + SNAP) {
    const x = (c - T_REL) / SNAP;
    return Math.max(pd, S_MAX * (1 - x * x));
  }
  return pd;
}
/** 밸브가 열린 정도 0~1 */
export const vOpenOf = (s: number): number => Math.min(1, s / 0.04);
/** 마개 구멍과 출구가 겹친 정도 0~1(각 θ 도) */
export const aOf = (th: number): number => clamp((th - 45) / 45, 0, 1);
/** 가스 흐름 */
export const qOf = (c: number): number => vOpenOf(sOf(c)) * aOf(thOf(c));
/** 불꽃의 켜짐 0~1 */
export function flOf(c: number): number {
  if (c >= T_IGN && c < T_IGN + 0.15) return S((c - T_IGN) / 0.15);
  if (c >= T_IGN + 0.15 && c < T_OUT) return 1;
  if (c >= T_OUT && c < T_OUT + 0.1) return 1 - S((c - T_OUT) / 0.1);
  return 0;
}
/** 점화 불꽃이 켜진 순간(전극) */
export const sparkOf = (c: number): boolean => pdOf(c) >= 0.09 && thOf(c) >= 80 && frac(c / 0.25) < 0.24;
/** 타지 않은 가스의 양 */
export function cloudOf(c: number): number {
  const a = c >= 1.7 && c <= 2.0 ? 0.4 : 0;
  const b = S((c - T_OUT) / 0.3) * (1 - S((c - T_REL - 0.2) / 1.2));
  return Math.max(a, b);
}
export const windOf = (c: number): boolean => c >= 9.5 && c <= 10.3;
/** 손잡이를 돌리는 힘 화살표(자동): +1 켜는 쪽, -1 끄는 쪽, 0 없음 */
export const turnDirOf = (c: number): number => (c >= 1.4 && c < 2.0 ? 1 : c >= 12.6 && c < 13.4 ? -1 : 0);

// ── 흐름 점의 이동 거리 표(0.005초 간격, 선형 보간) ──
const STEP = 0.005;
const NT = Math.round(PERIOD / STEP);
const cumQ = new Float64Array(NT + 1);
const cumH = new Float64Array(NT + 1);
for (let i = 1; i <= NT; i++) {
  const a = (i - 1) * STEP;
  const b = i * STEP;
  cumQ[i] = cumQ[i - 1]! + 0.5 * (qOf(a) + qOf(b)) * STEP;
  cumH[i] = cumH[i - 1]! + 0.5 * (hOf(a) + hOf(b)) * STEP;
}
export const INT_Q = cumQ[NT]!;
export const INT_H = cumH[NT]!;
export const GAP = 0.08; // 점 사이 간격
/** 한 주기에 가스는 75칸, 전류는 26칸(간격 0.08 의 정수배)이라 이음매에서 튀지 않는다 */
export const KG = (75 * GAP) / INT_Q; // ≈ 0.597852
export const KC = (26 * GAP) / INT_H; // ≈ 0.254036

function interp(arr: Float64Array, c: number): number {
  const x = clamp(c, 0, PERIOD - 1e-9) / STEP;
  const i = Math.floor(x);
  const f = x - i;
  return arr[i]! * (1 - f) + arr[i + 1]! * f;
}
/** 가스 점이 간 거리(자동) */
export const dgOf = (c: number): number => KG * interp(cumQ, c);
/** 전류 점이 간 거리(자동) */
export const dcOf = (c: number): number => KC * interp(cumH, c);

// ── 점이 따라가는 길(꺾인 곳은 둥글게) ──
export type P2 = [number, number];

/** 꺾인 점 p 를 반지름 r 로 둥글게 한 호의 점들(prev→p→next) */
export function fillet(prev: P2, p: P2, next: P2, r: number, segs = 8): P2[] {
  const d1x = prev[0] - p[0];
  const d1y = prev[1] - p[1];
  const d2x = next[0] - p[0];
  const d2y = next[1] - p[1];
  const l1 = Math.hypot(d1x, d1y);
  const l2 = Math.hypot(d2x, d2y);
  const u1: P2 = [d1x / l1, d1y / l1];
  const u2: P2 = [d2x / l2, d2y / l2];
  const ang = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1));
  const t = r / Math.tan(ang / 2);
  const a: P2 = [p[0] + u1[0] * t, p[1] + u1[1] * t];
  const bx = u1[0] + u2[0];
  const by = u1[1] + u2[1];
  const bl = Math.hypot(bx, by);
  const dc = r / Math.sin(ang / 2);
  const cx = p[0] + (bx / bl) * dc;
  const cy = p[1] + (by / bl) * dc;
  const a0 = Math.atan2(a[1] - cy, a[0] - cx);
  const b: P2 = [p[0] + u2[0] * t, p[1] + u2[1] * t];
  let a1 = Math.atan2(b[1] - cy, b[0] - cx);
  let da = a1 - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  a1 = a0 + da;
  const out: P2[] = [];
  for (let i = 0; i <= segs; i++) {
    const w = a0 + (da * i) / segs;
    out.push([cx + r * Math.cos(w), cy + r * Math.sin(w)]);
  }
  return out;
}

/** 점열 pts 의 꺾인 곳(radii[i] > 0)을 둥글게 한 새 점열 */
export function roundedPath(pts: P2[], radii: number[], segs = 8): P2[] {
  const out: P2[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const r = radii[i] ?? 0;
    if (r > 0) out.push(...fillet(pts[i - 1]!, pts[i]!, pts[i + 1]!, r, segs));
    else out.push(pts[i]!);
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** 길(점열)과 누적 길이. 점의 자리는 at(d) */
export class Poly {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  readonly cum: Float64Array;
  readonly n: number;
  len = 0;
  constructor(pts: P2[]) {
    this.n = pts.length;
    this.xs = new Float64Array(this.n);
    this.ys = new Float64Array(this.n);
    this.cum = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.xs[i] = pts[i]![0];
      this.ys[i] = pts[i]![1];
    }
    this.recompute();
  }
  /** 점의 자리를 바꾼 뒤 누적 길이를 다시 잰다(새 객체를 만들지 않는다) */
  recompute(): void {
    this.cum[0] = 0;
    for (let i = 1; i < this.n; i++) this.cum[i] = this.cum[i - 1]! + Math.hypot(this.xs[i]! - this.xs[i - 1]!, this.ys[i]! - this.ys[i - 1]!);
    this.len = this.cum[this.n - 1]!;
  }
  /** 거리 d 의 자리를 out 에 */
  at(d: number, out: P2): void {
    const dd = clamp(d, 0, this.len);
    let lo = 0;
    let hi = this.n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.cum[m]! <= dd) lo = m;
      else hi = m;
    }
    const seg = this.cum[hi]! - this.cum[lo]!;
    const w = seg > 1e-12 ? (dd - this.cum[lo]!) / seg : 0;
    out[0] = this.xs[lo]! + (this.xs[hi]! - this.xs[lo]!) * w;
    out[1] = this.ys[lo]! + (this.ys[hi]! - this.ys[lo]!) * w;
  }
}

// ── 가스 길(1단계·2단계): s 가 바뀌면 안전 밸브 틈의 두 점(VAR0, VAR0 + 1)만 고친다 ──
const GAS_HEAD: P2[] = (() => {
  const p0: P2 = [1.75, 0.2];
  const c1: P2 = [1.75, 0.45];
  const c2: P2 = [0.36, 0.45];
  const p3: P2 = [0.36, 1.0];
  return [p0, ...fillet(p0, c1, c2, 0.1), ...fillet(c1, c2, p3, 0.1), p3];
})();
export const GAS_VAR0 = GAS_HEAD.length; // 틈 아래 점의 번호
const GAS_TAIL: P2[] = [
  [0.2, 1.02], // 변수(x = 0.20 + s/2)
  [0.2, 1.14], // 변수
  [-0.2, 1.14],
  [-0.6, 1.14],
  [-0.6, 1.4],
  [-0.6, 2.3]
];
export function makeGasPath(): Poly {
  return new Poly([...GAS_HEAD, ...GAS_TAIL]);
}
/** 안전 밸브가 s 만큼 열렸을 때의 가스 길로 고친다(두 점의 x 만 바뀐다) */
export function setGasS(poly: Poly, s: number): void {
  poly.xs[GAS_VAR0] = 0.2 + s / 2;
  poly.xs[GAS_VAR0 + 1] = 0.2 + s / 2;
  poly.recompute();
}

// ── 전류 길: 막대 끝에서 첫째 금속 선을 따라 코일로 내려오고, 코일을 지나 둘째 금속 선을 타고 올라온다 ──
/** 첫째 금속 선(아래 단자 → 막대 오른쪽) */
export const WIRE_A: P2[] = [
  [1.18, 1.17],
  [1.27, 1.17],
  [1.27, 1.83],
  [-0.05, 1.83],
  [-0.05, 1.88]
];
/** 둘째 금속 선(위 단자 → 막대 왼쪽) */
export const WIRE_B: P2[] = [
  [1.18, 1.23],
  [1.21, 1.23],
  [1.21, 1.77],
  [-0.11, 1.77],
  [-0.11, 1.88]
];
export const WIRE_R = 0.03; // 금속 선이 꺾이는 둥근 반지름
export const wireAPath = (): P2[] => roundedPath(WIRE_A, [0, WIRE_R, WIRE_R, WIRE_R, 0]);
export const wireBPath = (): P2[] => roundedPath(WIRE_B, [0, WIRE_R, WIRE_R, WIRE_R, 0]);
export function makeCurrentPath(): Poly {
  const b = wireBPath(); // 단자 → 막대 왼쪽
  const a = wireAPath().reverse(); // 막대 오른쪽 → 단자
  const top: P2[] = [
    [-0.11, 2.44],
    [-0.05, 2.44]
  ];
  return new Poly([...b, ...top, ...a]);
}
