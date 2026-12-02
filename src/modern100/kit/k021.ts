// 021 곧게 떠는 진동 모터 — 식과 치수. 설계표 docs/modern100-sheets/021.md.
// three 를 쓰지 않는 순수한 식이다(검산 스크립트가 그대로 불러 쓴다). 모든 움직임은 시각 t 만의 닫힌 식이다(update 에서 적분하지 않는다).
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 위에서 보아 시계 방향 전류가 i > 0 → 추는 +x 로 힘을 받는다(부호를 바꾸지 않는다).

export type Box = [number, number, number, number, number, number];

/** 화면에서 1초에 한 번 떠는 각속도, 감쇠비, 공진에서 일정해진 떨림의 크기 */
export const W0 = 2 * Math.PI;
export const ZETA = 0.1;
export const WD = W0 * Math.sqrt(1 - ZETA * ZETA);
export const A0 = 0.3;
export const PERIOD = 14;
/** 용수철 쉬는 길이(추가 가운데일 때): 왼쪽 0.65 + x, 오른쪽 0.65 − x */
export const SPRING0 = 0.65;
/** 화살표 길이 = 0.55 × 값, |값| < 0.05 이면 숨김 */
export const ARROW_K = 0.55;
export const ARROW_MIN = 0.05;
/** 0단계에서 휴대폰이 추의 반대쪽으로 움직이는 비율 */
export const PHONE_K = 0.12;

// ───────────── 0~2단계: 여섯 구간(시각만의 정확한 해) ─────────────
interface Seg {
  t0: number;
  t1: number;
  f: number;
  P: number;
  Q: number;
}
const RAW: [number, number, number][] = [
  [0, 1, 0],
  [1, 4, 1],
  [4, 5, -1],
  [5, 8, 0],
  [8, 11, 1],
  [11, 14, 0]
];
const ZW = ZETA * W0;

function evalSeg(s: Seg, u: number): { x: number; v: number } {
  const e = Math.exp(-ZW * u);
  const cd = Math.cos(WD * u);
  const sd = Math.sin(WD * u);
  const sw = Math.sin(W0 * u);
  const cw = Math.cos(W0 * u);
  return {
    x: -s.f * A0 * cw + e * (s.P * cd + s.Q * sd),
    v: s.f * A0 * W0 * sw + e * ((s.Q * WD - ZW * s.P) * cd - (s.P * WD + ZW * s.Q) * sd)
  };
}

/** 앞 구간 끝의 x·v 로 P, Q 를 만든다. 12주기를 이어 주기의 끝과 시작이 같은 값이 되게 한다 */
function build(): { segs: Seg[]; gapX: number; gapV: number } {
  let x = 0;
  let v = 0;
  let segs: Seg[] = [];
  let x0 = 0;
  let v0 = 0;
  for (let k = 0; k < 12; k++) {
    x0 = x;
    v0 = v;
    segs = RAW.map(([t0, t1, f]) => {
      const P = x + f * A0;
      const Q = (v + ZW * P) / WD;
      const s: Seg = { t0, t1, f, P, Q };
      const e = evalSeg(s, t1 - t0);
      x = e.x;
      v = e.v;
      return s;
    });
  }
  // 마지막 주기 끝(x, v)과 그 주기를 시작할 때의 값(x0, v0) 차이
  return { segs, gapX: Math.abs(x - x0), gapV: Math.abs(v - v0) };
}
const BUILT = build();
export const SEGS: readonly Seg[] = BUILT.segs;
export const CLOSURE = { gapX: BUILT.gapX, gapV: BUILT.gapV };

export interface State {
  /** 추의 위치, 빠르기, 전류(위에서 볼 때 시계 방향이 +) */
  x: number;
  v: number;
  i: number;
  /** 0~2단계: 구간 번호(0~5), 구간의 f, 주기 안의 시각 c. 3단계: f 는 1, c 는 0 */
  seg: number;
  f: number;
  c: number;
}
export const newState = (): State => ({ x: 0, v: 0, i: 0, seg: 0, f: 0, c: 0 });

/** 0~2단계 시각 t 의 상태 */
export function state(t: number, o: State = newState()): State {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  let k = 0;
  while (k < SEGS.length - 1 && c >= SEGS[k + 1]!.t0) k++;
  const s = SEGS[k]!;
  const u = c - s.t0;
  const e = evalSeg(s, u);
  o.x = e.x;
  o.v = e.v;
  o.i = s.f * Math.sin(W0 * u);
  o.seg = k;
  o.f = s.f;
  o.c = c;
  return o;
}

// ───────────── 0~2단계에서 조작 값 p 를 쓰는 경우(p = 100 이면 위의 state 와 같다) ─────────────
// 전류 i = f·sin(w·(c − 묶음 시작)), w = (p/100)·W0. 묶음 시작은 켜기·제동이 한 묶음(1초, 8초)이다. 제동은 같은 신호를 뒤집은 것이다.
// 운동식의 한 구간 해: x = f·A·sin(w·u + θ − φ) + e^(−ζ·W0·u)·(P·cos(WD·u) + Q·sin(WD·u)), θ = w·(구간 시작 − 묶음 시작)
interface SegP extends Seg {
  w: number;
  th: number;
}
const GROUP_START = [0, 1, 1, 5, 8, 11];
const CHAINS = new Map<number, { segs: SegP[]; A: number; ph: number }>();

function evalSegP(s: SegP, A: number, ph: number, u: number): { x: number; v: number } {
  const e = Math.exp(-ZW * u);
  const cd = Math.cos(WD * u);
  const sd = Math.sin(WD * u);
  const a = s.w * u + s.th - ph;
  return {
    x: s.f * A * Math.sin(a) + e * (s.P * cd + s.Q * sd),
    v: s.f * A * s.w * Math.cos(a) + e * ((s.Q * WD - ZW * s.P) * cd - (s.P * WD + ZW * s.Q) * sd)
  };
}

function chainFor(p: number): { segs: SegP[]; A: number; ph: number } {
  const hit = CHAINS.get(p);
  if (hit !== undefined) return hit;
  const w = (p / 100) * W0;
  const A = tuneA(p);
  const ph = tunePhi(p);
  let x = 0;
  let v = 0;
  let segs: SegP[] = [];
  for (let k = 0; k < 12; k++) {
    segs = RAW.map(([t0, t1, f], idx) => {
      const th = w * (t0 - GROUP_START[idx]!);
      const xp0 = f * A * Math.sin(th - ph);
      const vp0 = f * A * w * Math.cos(th - ph);
      const P = x - xp0;
      const Q = (v - vp0 + ZW * P) / WD;
      const s: SegP = { t0, t1, f, P, Q, w, th };
      const e = evalSegP(s, A, ph, t1 - t0);
      x = e.x;
      v = e.v;
      return s;
    });
  }
  const out = { segs, A, ph };
  CHAINS.set(p, out);
  return out;
}

/** 0~2단계 시각 t 의 상태, 전류를 바꾸는 빠르기 p(%). p = 100 이면 state(t) 와 같다 */
export function stateP(p: number, t: number, o: State = newState()): State {
  if (p === 100) return state(t, o);
  const { segs, A, ph } = chainFor(p);
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  let k = 0;
  while (k < segs.length - 1 && c >= segs[k + 1]!.t0) k++;
  const s = segs[k]!;
  const u = c - s.t0;
  const e = evalSegP(s, A, ph, u);
  o.x = e.x;
  o.v = e.v;
  o.i = s.f * Math.sin(s.w * u + s.th);
  o.seg = k;
  o.f = s.f;
  o.c = c;
  return o;
}

/** 0~2단계 「지금 하는 일」 글 */
export function doing(c: number): string {
  if (c < 1) return '쉬는 중';
  if (c < 4) return '켜기: 움직이는 쪽으로 힘을 줌';
  if (c < 5) return '제동: 반대쪽으로 힘을 줌';
  if (c < 8) return '쉬는 중';
  if (c < 11) return '켜기: 움직이는 쪽으로 힘을 줌';
  return '전류를 끊음';
}

/** 화면을 누르는 때(보라 화살표) */
export const pressing = (c: number): boolean => (c >= 0.5 && c < 1.2) || (c >= 7.5 && c < 8.2);

/** 떨림의 크기 √(x² + (v/W0)²) — 일정해진 크기 A0 에 견준 비율(1 = 100%) */
export const ampRatio = (x: number, v: number): number => Math.hypot(x, v / W0) / A0;

// ───────────── 3단계: 일정해진 떨림 ─────────────
/** r = p/100. D = √((1 − r²)² + (2ζr)²) */
export const tuneD = (p: number): number => {
  const r = p / 100;
  return Math.hypot(1 - r * r, 2 * ZETA * r);
};
/** 떨림의 크기 A (공진 근처에서 최대) */
export const tuneA = (p: number): number => (2 * ZETA * A0) / tuneD(p);
/** 추의 위치가 힘보다 늦은 각(rad) */
export const tunePhi = (p: number): number => {
  const r = p / 100;
  return Math.atan2(2 * ZETA * r, 1 - r * r);
};
/** 3단계 시각 t 의 상태. i = sin(wt), x = A sin(wt − φ), v = A w cos(wt − φ) */
export function tune(p: number, t: number, o: State = newState()): State {
  const w = (p / 100) * W0;
  const A = tuneA(p);
  const ph = tunePhi(p);
  o.i = Math.sin(w * t);
  o.x = A * Math.sin(w * t - ph);
  o.v = A * w * Math.cos(w * t - ph);
  o.seg = 0;
  o.f = 1;
  o.c = 0;
  return o;
}

// ───────────── 그래프(3단계) ─────────────
export const GRAPH = { y0: 1.6, yMax: 2.45, scaleY: 0.8, kx: 0.03, xMin: -1.2, xMax: 1.2 };
export const graphX = (p: number): number => GRAPH.kx * (p - 100);
export const graphY = (p: number): number => GRAPH.y0 + (GRAPH.scaleY * tuneA(p)) / A0;
/** p 60~140 을 2 간격으로 이은 41 점 */
export function graphCurve(): [number, number][] {
  const out: [number, number][] = [];
  for (let p = 60; p <= 140; p += 2) out.push([graphX(p), graphY(p)]);
  return out;
}

// ───────────── 상자 목록(세계 좌표, 추가 가운데일 때) ─────────────
const T = 0.004;
/** 케이스: 바닥판 · 뒤벽 · 옆벽 둘. zFront = 옆벽·바닥판의 앞 끝(온전한 것 0.95, 가운데로 자른 것 0) */
export const caseBoxes = (zFront: number): Box[] => [
  [-1.88, 1.88, 0.18, 0.28, -0.95, zFront],
  [-1.8, 1.8, 0.28, 1.42, -0.95, -0.87],
  [-1.88, -1.8, 0.28, 1.42, -0.95, zFront],
  [1.8, 1.88, 0.28, 1.42, -0.95, zFront]
];
/** 떼어 낸 자리(위 테두리와 옆벽 앞면, 자른 것은 바닥판 앞면도)에 붙이는 살구색 얇은 판 */
export const caseCaps = (zFront: number, cutFloor: boolean): Box[] => {
  const b: Box[] = [
    [-1.8, 1.8, 1.42, 1.42 + T, -0.95, -0.87],
    [-1.88, -1.8, 1.42, 1.42 + T, -0.95, zFront],
    [1.8, 1.88, 1.42, 1.42 + T, -0.95, zFront],
    [-1.88, -1.8, 0.28, 1.42, zFront, zFront + T],
    [1.8, 1.88, 0.28, 1.42, zFront, zFront + T]
  ];
  if (cutFloor) b.push([-1.88, 1.88, 0.18, 0.28, zFront, zFront + T]);
  return b;
};
/** 코일 받침 */
export const boardBoxes = (zFront: number): Box[] => [[-0.72, 0.72, 0.28, 0.3, -0.82, zFront]];
/** 코일(네모 고리, 바깥 x ±0.61 z ±0.77, 안쪽 x ±0.39 z ±0.55, y 0.30~0.50) */
export const COIL_Y0 = 0.3;
export const COIL_Y1 = 0.5;
export const coilWhole = (): Box[] => [
  [-0.61, -0.39, COIL_Y0, COIL_Y1, -0.77, 0.77],
  [0.39, 0.61, COIL_Y0, COIL_Y1, -0.77, 0.77],
  [-0.39, 0.39, COIL_Y0, COIL_Y1, -0.77, -0.55],
  [-0.39, 0.39, COIL_Y0, COIL_Y1, 0.55, 0.77]
];
/** 가운데로 자른 코일의 왼쪽 변·오른쪽 변·뒤쪽 변(z ≤ 0) */
export const COIL_CUT_L: Box[] = [[-0.61, -0.39, COIL_Y0, COIL_Y1, -0.77, 0]];
export const COIL_CUT_R: Box[] = [[0.39, 0.61, COIL_Y0, COIL_Y1, -0.77, 0]];
export const COIL_CUT_BACK: Box[] = [[-0.39, 0.39, COIL_Y0, COIL_Y1, -0.77, -0.55]];
/** 윗면에 그린 짙은 홈 줄 세 겹(감긴 선): 바깥 가장자리에서 0.055, 0.11, 0.165 안쪽, 너비 0.008 */
export const coilGrooves = (): Box[] => {
  const b: Box[] = [];
  const h = 0.004;
  for (const s of [0.055, 0.11, 0.165]) {
    const hx = 0.61 - s;
    const hz = 0.77 - s;
    for (const sz of [-1, 1]) b.push([-hx - h, hx + h, COIL_Y1, COIL_Y1 + 0.002, sz * hz - h, sz * hz + h]);
    for (const sx of [-1, 1]) b.push([sx * hx - h, sx * hx + h, COIL_Y1, COIL_Y1 + 0.002, -hz + h, hz - h]);
  }
  return b;
};

/** 안내 막대: 가운데 y 1.07, z ±0.36, 반지름 0.035, x ±1.80 */
export const ROD = { y: 1.07, z: 0.36, r: 0.035, hx: 1.8 };
/** 추의 막대 구멍 반지름(틈 0.010) */
export const HOLE_R = 0.045;
/** 추 */
export const MASS = { zHalf: 0.52, y0: 0.58, y1: 1.24, yTop0: 0.92, xIn: 0.94, xOut: 1.15 };
