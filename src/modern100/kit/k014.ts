// 014 수정 테이프 — 시각만의 식과 접선 계산(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/014.md.
// 좌표는 공구 그룹 로컬(+x 오른쪽, +y 위, +z 앞). 시계 방향이 음수 각.

export type V2 = [number, number];

export const TAU = Math.PI * 2;
/** 속 모형 한 주기(초) / 0단계 한 주기 */
export const T = 15;
export const T0 = 7.5;
/** 띠의 빠르기(단위/초), 한 주기에 간 띠의 길이 */
export const V = Math.PI / 3;
export const D = 5 * Math.PI;

export const Z_BIG = 40;
export const Z_SMALL = 16;
export const MODULE = 0.034;

/** 새 테이프 바퀴 축 S, 감는 바퀴 축 K, 누름 끝 둥근 끝의 중심 N, 코의 중심선 반지름 */
export const S0: V2 = [0.8, 1.3];
export const K0: V2 = [-0.152, 1.3];
export const N0: V2 = [-1.5, 0.295];
export const RN = 0.061;
export const TAPE_T = 0.012;
export const TAPE_W = 0.3;

/** 누름 끝 막대: 각도 20.5°, 길이 0.70, 반폭 0.055 */
export const TIP_ANG = (20.5 * Math.PI) / 180;
export const TIP_LEN = 0.7;
export const TIP_HW = 0.055;
export const TIP_END: V2 = [N0[0] + TIP_LEN * Math.cos(TIP_ANG), N0[1] + TIP_LEN * Math.sin(TIP_ANG)];

export const CASE_OUTLINE: V2[] = [
  [-1.3, 0.29],
  [-0.8, 0.28],
  [0.3, 0.4],
  [1.25, 0.42],
  [1.62, 0.85],
  [1.62, 1.75],
  [1.3, 2.1],
  [-0.2, 2.1],
  [-0.7, 1.75],
  [-1.3, 0.6]
];

/** 롤의 움직임 반지름(투명 띠 중심) */
export interface Reel {
  rs: number;
  rt: number;
}
export const NEW: Reel = { rs: 0.5, rt: 0.25 };
export const USED: Reel = { rs: 0.3125, rt: 1 / 3 };

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 시작과 끝이 부드러운 0 → 1 (u 를 0~1로 자른다) */
export const S = (u: number): number => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};

// ───────────── 접선 ─────────────

export interface Line {
  /** 진행 방향 각 */
  th: number;
  a: V2;
  b: V2;
  len: number;
}

/** 원 1(c1, r1, s1)에서 원 2(c2, r2, s2)로 가는 접선. s: 반시계 +1, 시계 −1. 접점 = 중심 − s·r·왼쪽 법선 */
export function tangent(c1: V2, r1: number, s1: number, c2: V2, r2: number, s2: number): Line {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const dist = Math.hypot(dx, dy);
  const th = Math.atan2(dy, dx) - Math.asin((s2 * r2 - s1 * r1) / dist);
  const nx = -Math.sin(th);
  const ny = Math.cos(th);
  const a: V2 = [c1[0] - s1 * r1 * nx, c1[1] - s1 * r1 * ny];
  const b: V2 = [c2[0] - s2 * r2 * nx, c2[1] - s2 * r2 * ny];
  return { th, a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

export interface TapePath {
  /** 새 롤 → 누름 끝 (s = −1, −1) */
  feed: Line;
  /** 누름 끝 → 감는 롤 (−1, +1) */
  ret: Line;
  /** 누름 끝에서 들어오는 각, 나가는 각(라디안) */
  inA: number;
  outA: number;
  /** 코를 시계로 돌아간 각, 호의 길이 */
  sweep: number;
  arc: number;
  total: number;
}

export function tapePath(r: Reel): TapePath {
  const feed = tangent(S0, r.rs, -1, N0, RN, -1);
  const ret = tangent(N0, RN, -1, K0, r.rt, 1);
  const inA = Math.atan2(feed.b[1] - N0[1], feed.b[0] - N0[0]);
  const outA = Math.atan2(ret.a[1] - N0[1], ret.a[0] - N0[0]);
  const sweep = mod(inA - outA, TAU);
  const arc = RN * sweep;
  return { feed, ret, inA, outA, sweep, arc, total: feed.len + arc + ret.len };
}

/** 투명 띠 중심선 위 길이 u 의 점(공구 로컬 x, y). 범위 밖이면 false */
export function pathAt(P: TapePath, u: number, out: V2): boolean {
  if (u < 0 || u > P.total) return false;
  if (u <= P.feed.len) {
    const f = u / P.feed.len;
    out[0] = P.feed.a[0] + (P.feed.b[0] - P.feed.a[0]) * f;
    out[1] = P.feed.a[1] + (P.feed.b[1] - P.feed.a[1]) * f;
  } else if (u <= P.feed.len + P.arc) {
    const ang = P.inA - (u - P.feed.len) / RN;
    out[0] = N0[0] + RN * Math.cos(ang);
    out[1] = N0[1] + RN * Math.sin(ang);
  } else {
    const f = (u - P.feed.len - P.arc) / P.ret.len;
    out[0] = P.ret.a[0] + (P.ret.b[0] - P.ret.a[0]) * f;
    out[1] = P.ret.a[1] + (P.ret.b[1] - P.ret.a[1]) * f;
  }
  return true;
}

// ───────────── 속 모형의 바퀴 각(시각 p 만의 식) ─────────────

export interface Drive {
  /** 한 주기 안의 시각 */
  p: number;
  /** 띠가 간 길이 v·p */
  vp: number;
  /** 새 테이프 바퀴의 각 */
  qS: number;
  /** 큰 기어의 각(감는 바퀴에서 거꾸로 정한다) */
  qG: number;
  /** 감는 바퀴의 각(처음 맞물림 각을 빼고) */
  qT: number;
}

export function drive(t: number, r: Reel, out: Drive): Drive {
  const p = mod(t, T);
  const vp = V * p;
  out.p = p;
  out.vp = vp;
  out.qS = -vp / r.rs;
  out.qT = vp / r.rt;
  out.qG = (-out.qT * Z_SMALL) / Z_BIG;
  return out;
}

export const newDrive = (): Drive => ({ p: 0, vp: 0, qS: 0, qG: 0, qT: 0 });

// ───────────── 점과 글자 ─────────────

export const DOT_GAP = D / 63;
export const DOT_N = 18;
export const dotU = (i: number, p: number): number => i * DOT_GAP + mod(V * p, DOT_GAP);

/** 종이의 글자: 간격 b, 줄 z, 줄의 시작 차이 w, 글자 번호 j = −1 ~ 10 */
export const LETTER_B = D / 30;
export const LETTER_ROWS: { z: number; w: number }[] = [
  { z: -0.5, w: -0.1 },
  { z: 0, w: 0 },
  { z: 0.5, w: 0.1 }
];
export const LETTER_J0 = -1;
export const LETTER_N = 12;
/** 글자 하나 = 짧은 상자 셋: [x0, x1, z 길이] (y 0.216 ~ 0.217) */
export const STROKES: [number, number, number][] = [
  [-0.06, -0.02, 0.15],
  [0, 0.05, 0.1],
  [0.07, 0.11, 0.17]
];
export const PAPER_Y = 0.216;
export const INK_H = 0.001;

/** 글자의 세계 x */
export function letterX(row: number, j: number, p: number): number {
  return -2.1 + LETTER_B * j - mod(V * p, LETTER_B) + LETTER_ROWS[row]!.w;
}
export const letterScale = (x: number): number => clamp01((2.0 - Math.abs(x)) / 0.12);

// ───────────── 0단계의 되풀이(c = p mod 7.5) ─────────────

export interface Look {
  c: number;
  /** 공구가 끌려간 거리 */
  d: number;
  /** 들림 */
  lift: number;
  /** 종이·글자·흰 테이프의 불투명도 */
  op: number;
  /** 종이에 붙은 흰 테이프의 길이(0 이면 없음) */
  tape: number;
}
export const newLook = (): Look => ({ c: 0, d: 0, lift: 0, op: 1, tape: 0 });

export const LOOK_LEN = 2.1;
export const LOOK_LIFT = 0.45;

export function look(t: number, out: Look): Look {
  const c = mod(t, T0);
  let d = 0;
  let lift = 0;
  if (c < 0.7) {
    d = 0;
  } else if (c < 4.2) {
    d = LOOK_LEN * S((c - 0.7) / 3.5);
  } else if (c < 4.8) {
    d = LOOK_LEN;
    lift = LOOK_LIFT * S((c - 4.2) / 0.6);
  } else if (c < 5.8) {
    lift = LOOK_LIFT;
    d = LOOK_LEN * (1 - S(c - 4.8));
  } else if (c < 6.4) {
    d = 0;
    lift = LOOK_LIFT * (1 - S((c - 5.8) / 0.6));
  }
  let op = 1;
  if (c >= 4.9 && c < 5.3) op = 1 - S((c - 4.9) / 0.4);
  else if (c >= 5.3 && c < 5.6) op = 0;
  else if (c >= 5.6 && c < 6.0) op = S((c - 5.6) / 0.4);
  out.c = c;
  out.d = d;
  out.lift = lift;
  out.op = op;
  out.tape = c < 4.2 ? d : c < 5.45 ? LOOK_LEN : 0;
  return out;
}

// ───────────── 다각형을 안쪽으로 줄이기(반시계 다각형, 자른 면의 둘레 띠용) ─────────────

export function insetPolygon(pts: V2[], d: number): V2[] {
  const n = pts.length;
  const out: V2[] = [];
  const norm = (a: V2, b: V2): V2 => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    return [-dy / l, dx / l];
  };
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const n1 = norm(p0, p1);
    const n2 = norm(p1, p2);
    const k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    out.push([p1[0] + (n1[0] + n2[0]) * k, p1[1] + (n1[1] + n2[1]) * k]);
  }
  return out;
}
