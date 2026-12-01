// 036 충격 흡수 장치 — 시각 t 만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/036.md.
// 길의 턱 위를 지나는 바퀴 하나(기름 없음 ζ 0.05 / 기름 있음 ζ 0.4)의 차체 흔들림을 한 주기(12초) 닫힌 해로 구한다.
// e = 차체 − 바퀴 받침의 높이 차(+ 는 용수철이 늘어남), 식 e″ + 2ζω e′ + ω² e = −w″. 앞 주기의 흔들림까지 들어 있어 이음매가 없다.

export const PERIOD = 12;
/** 턱이 바퀴에 닿기 시작하는 시각 */
export const T0 = 1;
export const BUMP_H = 0.14;
export const BUMP_L = 1.4;
export const WHEEL_R = 0.34;
/** 용수철과 차체의 고유 각진동수(주기 1.6초) */
export const OMEGA = (2 * Math.PI) / 1.6;
/** 기름 없음 / 기름 있음의 감쇠비(설명용으로 정한 값) */
export const ZETA_NO = 0.05;
export const ZETA_OIL = 0.4;
const TAU = 2 * Math.PI;
const NT = 400;

const wU = (u: number): number => ((Math.PI * BUMP_H) / BUMP_L) * Math.sin((TAU * u) / BUMP_L);
const wOf = (u: number): number => (BUMP_H / 2) * (1 - Math.cos((TAU * u) / BUMP_L));
const dsOf = (u: number): number => Math.sqrt(1 + wU(u) * wU(u));

/** 턱 위 바퀴 중심 길(u = 0~L)의 표 401점: 길의 X 와 높이 H(X), 중심이 간 길이의 누적 S */
export const TAB_X = new Float64Array(NT + 1);
export const TAB_H = new Float64Array(NT + 1);
export const TAB_S = new Float64Array(NT + 1);
(() => {
  const du = BUMP_L / NT;
  let s = 0;
  for (let i = 0; i <= NT; i++) {
    const u = i * du;
    const wu = wU(u);
    const q = Math.sqrt(1 + wu * wu);
    TAB_X[i] = u + (WHEEL_R * wu) / q;
    TAB_H[i] = wOf(u) + WHEEL_R - WHEEL_R / q;
    TAB_S[i] = s;
    if (i < NT) s += (du / 6) * (dsOf(u) + 4 * dsOf(u + du / 2) + dsOf(u + du)); // 심프슨
  }
})();

/** 턱 위 중심 길의 길이 SL = ∫√(1 + w_u²)du */
export const SL = TAB_S[NT]!;
/** 길이 가는 빠르기. 반올림하지 않으면 한 주기에 바퀴가 정확히 10바퀴 돈다 */
export const V = (TAU * 10 * WHEEL_R + BUMP_L - SL) / PERIOD;
/** 바퀴 중심이 턱을 넘는 데 걸리는 시간 */
export const TB = BUMP_L / V;
/** 턱의 흔들림 각진동수 */
export const BIG_OMEGA = TAU / TB;
/** 길의 흰 표시 간격(길이 12초에 43칸을 간다) */
export const MARK_SP = (PERIOD * V) / 43;

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 길의 X 에서의 높이(0.42 에 더한다). 표는 u 가 아니라 X 로 찾는다 */
export function roadH(X: number): number {
  if (X <= 0 || X >= BUMP_L) return 0;
  let lo = 0;
  let hi = NT;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (TAB_X[mid]! <= X) lo = mid;
    else hi = mid;
  }
  const x0 = TAB_X[lo]!;
  const f = (X - x0) / (TAB_X[hi]! - x0);
  return TAB_H[lo]! + (TAB_H[hi]! - TAB_H[lo]!) * f;
}

/** 바퀴 중심이 길에서 간 거리(xt = 0~12). 턱에서는 중심 길의 누적 길이 표를 쓴다 */
export function rollDist(xt: number): number {
  if (xt >= TB) return SL + V * (xt - TB);
  const f = ((V * xt) / BUMP_L) * NT;
  const i = Math.min(NT - 1, Math.floor(f));
  return TAB_S[i]! + (TAB_S[i + 1]! - TAB_S[i]!) * (f - i);
}

/** 바퀴 받침의 높이 w (xt = 0~12) */
export function wheelW(xt: number): number {
  return xt < TB ? (BUMP_H / 2) * (1 - Math.cos(BIG_OMEGA * xt)) : 0;
}

export interface Mode {
  zeta: number;
  lamRe: number;
  lamIm: number;
  pc: number;
  ps: number;
  caRe: number;
  caIm: number;
  cbRe: number;
  cbIm: number;
}

/** 감쇠비 ζ 의 주기 닫힌 해의 상수(만들 때 한 번만 구한다) */
export function makeMode(zeta: number): Mode {
  const w = OMEGA;
  const O = BIG_OMEGA;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  const lr = -zeta * w;
  const li = wd;
  const F = (-BUMP_H * O * O) / 2;
  const a = w * w - O * O;
  const b = 2 * zeta * w * O;
  const D = a * a + b * b;
  const pc = (F * a) / D;
  const ps = (F * b) / D;
  const cx = (re: number, im: number) => ({ re, im });
  const mul = (p: { re: number; im: number }, q: { re: number; im: number }) => cx(p.re * q.re - p.im * q.im, p.re * q.im + p.im * q.re);
  const ex = (re: number, im: number) => {
    const m = Math.exp(re);
    return cx(m * Math.cos(im), m * Math.sin(im));
  };
  const Z = (e: number, ed: number) => cx(e, -(ed + zeta * w * e) / wd);
  // 특수해 p 의 시작(x = 0)과 끝(x = Tb)의 상태
  const pAt = (x: number) => ({ e: pc * Math.cos(O * x) + ps * Math.sin(O * x), ed: O * (-pc * Math.sin(O * x) + ps * Math.cos(O * x)) });
  const p0 = pAt(0);
  const p1 = pAt(TB);
  const Z0 = Z(p0.e, p0.ed);
  const Z1 = Z(p1.e, p1.ed);
  const eLTb = ex(lr * TB, li * TB);
  const eLT = ex(lr * PERIOD, li * PERIOD);
  const eLrest = ex(lr * (PERIOD - TB), li * (PERIOD - TB));
  const num = mul(cx(Z1.re - mul(Z0, eLTb).re, Z1.im - mul(Z0, eLTb).im), eLrest);
  const den = cx(1 - eLT.re, -eLT.im);
  const dd = den.re * den.re + den.im * den.im;
  const C0 = cx((num.re * den.re + num.im * den.im) / dd, (num.im * den.re - num.re * den.im) / dd);
  const CA = cx(C0.re - Z0.re, C0.im - Z0.im);
  const CB0 = mul(CA, eLTb);
  const CB = cx(CB0.re + Z1.re, CB0.im + Z1.im);
  return { zeta, lamRe: lr, lamIm: li, pc, ps, caRe: CA.re, caIm: CA.im, cbRe: CB.re, cbIm: CB.im };
}

export const MODE_NO = makeMode(ZETA_NO);
export const MODE_OIL = makeMode(ZETA_OIL);

/** 결과 한 쌍: e(+ 늘어남)와 e′ */
export interface EOut {
  e: number;
  ed: number;
}

/** xt = 0~12 에서의 e, e′ */
export function evalE(m: Mode, xt: number, out: EOut): EOut {
  if (xt < TB) {
    const mg = Math.exp(m.lamRe * xt);
    const ang = m.lamIm * xt;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const zr = mg * (m.caRe * c - m.caIm * s);
    const zi = mg * (m.caRe * s + m.caIm * c);
    const co = Math.cos(BIG_OMEGA * xt);
    const si = Math.sin(BIG_OMEGA * xt);
    out.e = zr + m.pc * co + m.ps * si;
    out.ed = m.lamRe * zr - m.lamIm * zi + BIG_OMEGA * (-m.pc * si + m.ps * co);
  } else {
    const dx = xt - TB;
    const mg = Math.exp(m.lamRe * dx);
    const ang = m.lamIm * dx;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const zr = mg * (m.cbRe * c - m.cbIm * s);
    const zi = mg * (m.cbRe * s + m.cbIm * c);
    out.e = zr;
    out.ed = m.lamRe * zr - m.lamIm * zi;
  }
  return out;
}

const _tmp: EOut = { e: 0, ed: 0 };
/** 시각 t 에서 차체의 높이 변화 y = e + w (기록선의 지난 시각에도 쓴다) */
export function bodyY(m: Mode, t: number): number {
  const xt = mod(t - T0, PERIOD);
  evalE(m, xt, _tmp);
  return _tmp.e + wheelW(xt);
}

export interface Drive {
  /** 턱이 닿기 시작한 뒤의 시각 0~12 */
  xt: number;
  /** 길의 X 를 찾을 때 쓰는 시각 −6~6(턱이 오른쪽에서 이어져 들어온다) */
  xs: number;
  /** 바퀴 받침의 높이 */
  w: number;
  /** 바퀴가 돈 각(rad, 길이 −x 로 가므로 wheel.rotation.z = −ang) */
  ang: number;
  /** 길의 흰 표시가 가는 거리(0 ~ 표시 간격) */
  markPh: number;
  /** 기름 없음 */
  e0: number;
  ed0: number;
  y0: number;
  /** 기름 있음 */
  e1: number;
  ed1: number;
  y1: number;
}

export function newDrive(): Drive {
  return { xt: 0, xs: 0, w: 0, ang: 0, markPh: 0, e0: 0, ed0: 0, y0: 0, e1: 0, ed1: 0, y1: 0 };
}

const _o0: EOut = { e: 0, ed: 0 };
const _o1: EOut = { e: 0, ed: 0 };
export function drive(t: number, d: Drive): Drive {
  const xt = mod(t - T0, PERIOD);
  d.xt = xt;
  d.xs = xt > PERIOD / 2 ? xt - PERIOD : xt;
  d.w = wheelW(xt);
  d.ang = rollDist(xt) / WHEEL_R;
  d.markPh = mod(-V * xt, MARK_SP);
  evalE(MODE_NO, xt, _o0);
  evalE(MODE_OIL, xt, _o1);
  d.e0 = _o0.e;
  d.ed0 = _o0.ed;
  d.y0 = _o0.e + d.w;
  d.e1 = _o1.e;
  d.ed1 = _o1.ed;
  d.y1 = _o1.e + d.w;
  return d;
}

/** 1단계의 확대: 눌림 S = −2.5 e (+ 는 눌림), 피스톤 중심 yP = 1.62 − S */
export const ZOOM = 2.5;
export const A_TUBE = Math.PI * 0.36 * 0.36;
export const A_ROD = Math.PI * 0.13 * 0.13;
export const A_RATIO = A_ROD / A_TUBE;
export const pistonY = (e: number): number => 1.62 + ZOOM * e;
/** 움직이는 칸막이 윗면 yF = 0.98 − S·a/A */
export const dividerTop = (e: number): number => 0.98 + ZOOM * e * A_RATIO;

const sstep = (x: number): number => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

export const OIL_DOTS = 56;
/** 기름 점이 쓰는 부피(기름 0.462213 + 구멍 0.02) */
export const OIL_VOL = 0.48221;
const FJ: number[] = [];
for (let j = 0; j < OIL_DOTS; j++) FJ.push(j * 0.618 - Math.floor(j * 0.618));

/** 기름 점 j 의 자리(장치 가운데 기준 x, y). 피스톤의 자리 yP 와 칸막이 윗면 yF 만으로 정한다 */
export function oilDot(j: number, yP: number, yF: number, out: { x: number; y: number }): void {
  const q = ((j + 0.5) / OIL_DOTS) * OIL_VOL;
  const VL = A_TUBE * (yP - 0.07 - yF);
  const VH = 0.02;
  const AU = A_TUBE - A_ROD;
  const sg = j % 2 === 0 ? 1 : -1;
  const f = FJ[j]!;
  let y: number;
  let ax: number;
  if (q < VL) {
    y = yF + q / A_TUBE;
    const m = 0.05 + 0.26 * f;
    const d = yP - 0.07 - y;
    const k = sstep(1 - d / 0.18);
    ax = m + (0.245 - m) * k;
  } else if (q < VL + VH) {
    y = yP - 0.07 + (0.14 * (q - VL)) / VH;
    ax = 0.245;
  } else {
    y = yP + 0.07 + (q - VL - VH) / AU;
    const m = 0.16 + 0.16 * f;
    const d = y - yP - 0.07;
    const k = sstep(1 - d / 0.18);
    ax = m + (0.245 - m) * k;
  }
  out.x = sg * ax;
  out.y = y;
}
