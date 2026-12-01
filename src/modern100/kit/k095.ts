// 095 낙하 놀이기구의 자석 브레이크 — 식(three 없음). 설계표 docs/modern100-sheets/095.md · 주기 T = 15초.
// 모든 속도 v 는 위쪽이 +, 떨어지는 빠르기는 |v|. 좌석 틀의 중심 높이 y.
export const T = 15;
export const G = 1.2;
export const C = 800;
export const Y0 = 2.45;
/** 금속 브레이크 판의 위 끝 */
export const YF = 1.4;
/** 자석의 높이 절반 */
export const HM = 0.17;
/** 완충기에 닿는 y, 멈추는 y */
export const YB = 0.72;
export const YS = 0.62;
/** 자석이 판과 겹치기 시작하는 y */
export const YT = YF + HM;
export const T_WAIT = 0.8;
export const T_LIFT = 7.0;
export const T_LIFT_END = 14.6;
export const HX = 0.0005;
/** 2단계 확대 배율 */
export const SC = 3.53;
export const M_DEF = 140;

export const Q1 = Math.sqrt((2 * (Y0 - YT)) / G);
/** 판에 닿을 때의 빠르기 */
export const V1 = G * Q1;

export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const mod = (x: number, n: number): number => x - n * Math.floor(x / n);
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
/** 자석과 판이 겹친 비율 */
export const ov = (y: number): number => clamp((YT - y) / (2 * HM), 0, 1);

// ── 올림 속도: (u, 속도) 직선 이음 ──
const LV: [number, number][] = [
  [0, 0],
  [0.4, 0.22],
  [3.9, 0.22],
  [4.5, 0.3114754098],
  [6.9, 0.3114754098],
  [7.6, 0]
];
const LS: number[] = (() => {
  const s = [0];
  for (let i = 1; i < LV.length; i++) s.push(s[i - 1]! + ((LV[i]![0] - LV[i - 1]![0]) * (LV[i]![1] + LV[i - 1]![1])) / 2);
  return s;
})();
export const LIFT_TOTAL = LS[LS.length - 1]!;
export const LIFT_T = LV[LV.length - 1]![0];

/** 올릴 때 u = p − 7 에서 올라간 거리와 속도(닫힌 식) */
export function liftAt(u: number, out: { d: number; v: number }): void {
  if (u <= 0) {
    out.d = 0;
    out.v = 0;
    return;
  }
  if (u >= LIFT_T) {
    out.d = LIFT_TOTAL;
    out.v = 0;
    return;
  }
  let i = 1;
  while (u > LV[i]![0]) i++;
  const a = LV[i - 1]!;
  const b = LV[i]!;
  const w = u - a[0];
  const v = a[1] + ((b[1] - a[1]) * w) / (b[0] - a[0]);
  out.v = v;
  out.d = LS[i - 1]! + (w * (a[1] + v)) / 2;
}

// ── 자석 구간의 미리 계산(RK4) ──
export interface Profile {
  m: number;
  /** 시간표: 판에 닿은 뒤 k·HX 초의 y, 빠르기 */
  Y: Float64Array;
  V: Float64Array;
  n: number;
  /** 완충기에 닿는 q, 그때의 빠르기, 멈추는 데 걸리는 시간 */
  q2: number;
  v2: number;
  B: number;
  /** 좌석이 멈추는 p */
  pStop: number;
}

export function makeProfile(m: number): Profile {
  const kc = C / m;
  const f = (y: number, s: number): [number, number] => [-s, G - kc * ov(y) * s];
  const cap = 24000;
  const Y = new Float64Array(cap);
  const V = new Float64Array(cap);
  let y = YT;
  let s = V1;
  let n = 0;
  Y[0] = y;
  V[0] = s;
  while (y > YB && n < cap - 1) {
    const a = f(y, s);
    const b = f(y + (a[0] * HX) / 2, s + (a[1] * HX) / 2);
    const c = f(y + (b[0] * HX) / 2, s + (b[1] * HX) / 2);
    const d = f(y + c[0] * HX, s + c[1] * HX);
    y += (HX * (a[0] + 2 * b[0] + 2 * c[0] + d[0])) / 6;
    s += (HX * (a[1] + 2 * b[1] + 2 * c[1] + d[1])) / 6;
    n++;
    Y[n] = y;
    V[n] = s;
  }
  const yA = Y[n - 1]!;
  const yB = Y[n]!;
  const fr = (yA - YB) / (yA - yB);
  const q2 = Q1 + (n - 1 + fr) * HX;
  const v2 = V[n - 1]! + (V[n]! - V[n - 1]!) * fr;
  const B = 0.2 / v2;
  return { m, Y, V, n, q2, v2, B, pStop: T_WAIT + q2 + B };
}

// ── 한 시각의 상태 ──
export const PH_WAIT = 0;
export const PH_FALL = 1;
export const PH_MAGNET = 2;
export const PH_BUFFER = 3;
export const PH_REST = 4;
export const PH_HOOK = 5;
export const PH_LIFT = 6;
export const PH_TOP = 7;

export interface St {
  p: number;
  phase: number;
  /** 좌석 틀 중심 높이, 위쪽 + 속도 */
  y: number;
  v: number;
  /** 겹친 비율 */
  o: number;
  /** 자석이 좌석에 주는 힘(위쪽 +) = −C·o·v */
  fb: number;
  /** 완충기가 받치는 힘(위쪽 +) */
  ff: number;
  /** 완충기가 눌린 거리 */
  bc: number;
  /** 올림 틀의 기준 높이 */
  yl: number;
  /** 걸쇠의 여는 각(도) */
  open: number;
}

export function newSt(): St {
  return { p: 0, phase: 0, y: Y0, v: 0, o: 0, fb: 0, ff: 0, bc: 0, yl: Y0, open: 0 };
}

const LT = { d: 0, v: 0 };

export function openAt(p: number): number {
  if (p < 0.74) return 0;
  if (p < 0.86) return 30 * S((p - 0.74) / 0.12);
  if (p < 6.85) return 30;
  if (p < 7.0) return 30 * (1 - S((p - 6.85) / 0.15));
  return 0;
}

export function lifterAt(p: number, ySeat: number): number {
  if (p < 4.8) return Y0;
  if (p < 6.85) return Y0 - (Y0 - YS) * S((p - 4.8) / 2.05);
  if (p < T_LIFT) return YS;
  return ySeat;
}

/** p = mod(t, T). 좌석의 위치·속도·힘 */
export function stateAt(p: number, pr: Profile, st: St): St {
  const m = pr.m;
  st.p = p;
  let y = Y0;
  let v = 0;
  let ph = PH_WAIT;
  let ff = 0;
  if (p < T_WAIT) {
    ph = PH_WAIT;
  } else if (p < pr.pStop) {
    const q = p - T_WAIT;
    if (q < Q1) {
      ph = PH_FALL;
      y = Y0 - (G * q * q) / 2;
      v = -G * q;
    } else if (q < pr.q2) {
      ph = PH_MAGNET;
      const x = (q - Q1) / HX;
      let i = Math.floor(x);
      if (i > pr.n - 1) i = pr.n - 1;
      const f = x - i;
      y = pr.Y[i]! + (pr.Y[i + 1]! - pr.Y[i]!) * f;
      v = -(pr.V[i]! + (pr.V[i + 1]! - pr.V[i]!) * f);
    } else {
      ph = PH_BUFFER;
      const u = q - pr.q2;
      y = YB - pr.v2 * u + (pr.v2 * u * u) / (2 * pr.B);
      v = -pr.v2 * (1 - u / pr.B);
      ff = m * (G + pr.v2 / pr.B) - C * Math.abs(v);
    }
  } else if (p < T_LIFT) {
    ph = p < 6.85 ? PH_REST : PH_HOOK;
    y = YS;
    ff = m * G;
  } else if (p < T_LIFT_END) {
    ph = PH_LIFT;
    liftAt(p - T_LIFT, LT);
    y = YS + LT.d;
    v = LT.v;
  } else {
    ph = PH_TOP;
    y = Y0;
  }
  st.phase = ph;
  st.y = y;
  st.v = v;
  st.o = ov(y);
  st.fb = -C * st.o * v;
  st.bc = clamp(YB - y, 0, 0.1);
  if (ph === PH_LIFT && st.bc > 0) ff = (m * G * st.bc) / 0.1;
  st.ff = ff;
  st.yl = lifterAt(p, y);
  st.open = openAt(p);
  return st;
}
