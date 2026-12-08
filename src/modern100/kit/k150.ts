// 150 스키 신발 잠금 — 식(three 없음). 설계표 docs/modern100-sheets/150.md
// 좌표: 옆에서 본 평면 (x = 스키 방향, y = 위). 턱 각 φ 는 반시계(열림), 신발은 발끝 둘레로 −β(시계, 뒤꿈치가 들림) 돈다.
// 자동 움직임은 시각 c = t mod 12 만의 닫힌 식. 조작 값(눈금 set, 드는 힘 lift)은 식의 매개변수.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const PERIOD = 12;
export const SET_MIN = 3;
export const SET_MAX = 10;
export const SET_DEF = 6;
export const LIFT_MIN = 10;
export const LIFT_MAX = 25;
export const LIFT_DEF = 20;

/** 턱 굴대 */
export const PJ: V2 = [-1.4, 0.56];
/** 턱 핀: 굴대에서 B_PIN 만큼, 닫혔을 때 α0(156°) 방향 */
export const B_PIN = 0.16;
/** 사점 각 */
export const PHC = 24 * DEG;
export const A0 = Math.PI - PHC;
/** 용수철 세기 */
export const K_SPR = 12000;
/** 드는 힘의 팔 */
export const L_ARM = 0.4;
/** 신발이 도는 발끝, 뒤꿈치 턱 윗모서리, 밑창 뒤 아래 모서리 */
export const TOE: V2 = [1.06, 0.5];
export const HEEL_TOP: V2 = [-1.0, 0.5];
export const SOLE_BACK: V2 = [-1.0, 0.4];
/** 입술 밑면(턱 로컬 y) */
export const LIP_BOTTOM = -0.06;
/** 집 멈춤에 닿는 각 */
export const PHI_MAX = 40 * DEG;
/** 신발이 빠질 때 들리는 각 */
export const BETA_OUT = 25 * DEG;
/** 발판 윗면 두 모서리(턱 로컬) */
export const PEDAL_TOP: V2[] = [
  [0.41, -0.2],
  [0.45, -0.2]
];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

export function rot(p: V2, c: V2, a: number): V2 {
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca];
}

/** 턱 로컬 점 → 세계(턱 각 φ) */
export function jawPt(rel: V2, phi: number): V2 {
  return rot([PJ[0] + rel[0], PJ[1] + rel[1]], PJ, phi);
}

/** 신발 로컬(쉬는 자세의 세계 좌표) 점 → 세계(들린 각 β, 옮김 dx·dy) */
export function bootPt(p: V2, beta: number, dx: number, dy: number): V2 {
  const r = rot(p, TOE, -beta);
  return [r[0] + dx, r[1] + dy];
}

/** 용수철이 턱을 닫는 모멘트 */
export function moment(phi: number, set: number): number {
  const fp = 10 * set;
  return (fp + K_SPR * B_PIN * (Math.cos(A0) - Math.cos(A0 + phi))) * B_PIN * Math.sin(PHC - phi);
}

export interface Tbl {
  set: number;
  m0: number;
  peak: number;
  phiPk: number;
  /** 열리기 시작하는 힘 */
  fs: number;
  /** 풀리는 힘 */
  fr: number;
  /** 흔들림 힘 */
  fb: number;
}

const tblCache = new Map<number, Tbl>();
export function table(setIn: number): Tbl {
  const set = clamp(Math.round(setIn * 1000) / 1000, SET_MIN, SET_MAX);
  const hit = tblCache.get(set);
  if (hit) return hit;
  const m0 = moment(0, set);
  let peak = m0;
  let phiPk = 0;
  for (let i = 0; i <= 12000; i++) {
    const ph = i * 0.002 * DEG;
    const m = moment(ph, set);
    if (m > peak) {
      peak = m;
      phiPk = ph;
    }
  }
  const t: Tbl = { set, m0, peak, phiPk, fs: m0 / L_ARM, fr: peak / L_ARM, fb: (m0 + 0.6 * (peak - m0)) / L_ARM };
  tblCache.set(set, t);
  return t;
}

/** 탄성 φe(F): [0, φpk] 에서 M(φ) = F·L 인 가장 작은 φ */
export function phiE(F: number, tb: Tbl): number {
  const m = F * L_ARM;
  if (m <= tb.m0) return 0;
  if (m >= tb.peak) return tb.phiPk;
  let lo = 0;
  let hi = tb.phiPk;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (moment(mid, tb.set) < m) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 입술 밑면이 신발 뒤꿈치 턱 윗모서리를 지나도록 하는 신발 들림 β(φ) */
export function betaOfPhi(phi: number): number {
  let lo = 0;
  let hi = 20 * DEG;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    const H = rot(HEEL_TOP, TOE, -m);
    const loc = rot(H, PJ, -phi);
    if (loc[1] - PJ[1] > LIP_BOTTOM) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}

/** 신발이 β 만큼 들렸을 때 입술 밑면이 뒤꿈치 턱 윗모서리를 지나는 φ(입술이 턱을 타고 닫힘) */
export function phiL(beta: number): number {
  const H = rot(HEEL_TOP, TOE, -beta);
  let lo = 0;
  let hi = 60 * DEG;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    const loc = rot(H, PJ, -m);
    if (loc[1] - PJ[1] > LIP_BOTTOM) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 발판 윗면 두 모서리 중 먼저 밑창 밑면에 닿는 φ */
export function phiP(beta: number): number {
  const B = rot(SOLE_BACK, TOE, -beta);
  const dx = Math.cos(-beta);
  const dy = Math.sin(-beta);
  const side = (ph: number): number => {
    let mn = Infinity;
    for (const q of PEDAL_TOP) {
      const p = jawPt(q, ph);
      mn = Math.min(mn, (p[0] - B[0]) * dy - (p[1] - B[1]) * dx);
    }
    return mn;
  };
  let lo = 0;
  let hi = 80 * DEG;
  if (side(hi) > 0) return hi;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (side(m) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 다시 신을 때 사점을 넘어 용수철이 닫기 시작하는 시각(c) — β(c) = 25°(1 − S(c − 8)) 에서 φP 가 24° 가 되는 때 */
export const C_SNAP = (() => {
  let lo = 8;
  let hi = 9;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const be = BETA_OUT * (1 - S(m - 8));
    if (Math.min(PHI_MAX, phiP(be)) < PHC) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
})();
/** 딸깍 닫히는 데 걸리는 시간 */
export const SNAP_T = 0.12;
/** 사점을 넘은 턱의 입술이 신발 뒤꿈치 턱에 얹히는(딸깍 소리가 나는) 시각 */
export const C_CLICK = C_SNAP + SNAP_T;

export type Phase = 'stand' | 'bump' | 'fall' | 'out' | 'held' | 'back' | 'step';

export interface St {
  c: number;
  phase: Phase;
  /** 풀려서 신발이 빠지는 한 바퀴인가 */
  release: boolean;
  /** 드는 힘(모형 단위, 쓰지 않을 때 0) */
  F: number;
  phi: number;
  beta: number;
  dx: number;
  dy: number;
  /** 다리 화살표: 방향(단위, 세계)과 길이, 0 이면 없음 */
  ax: number;
  ay: number;
  aLen: number;
  /** 다시 닫히는 딸깍 중(자동 닫힘) */
  snapping: boolean;
  /** 풀리는 시각(풀리지 않는 바퀴면 Infinity) */
  cr: number;
}

/** 넘어질 때 풀리는 시각 */
export function releaseAt(set: number, lift: number): number {
  const tb = table(set);
  return 3.5 + (0.8 * tb.fr) / lift;
}

/** 시각 c(0~12) 의 상태 */
export function stateAt(cIn: number, setIn: number, liftIn: number): St {
  const c = mod(cIn, PERIOD);
  const set = clamp(setIn, SET_MIN, SET_MAX);
  const lift = clamp(liftIn, LIFT_MIN, LIFT_MAX);
  const tb = table(set);
  const rel = lift >= tb.fr;
  const st: St = { c, phase: 'stand', release: rel, F: 0, phi: 0, beta: 0, dx: 0, dy: 0, ax: 0, ay: 1, aLen: 0, snapping: false, cr: rel ? releaseAt(set, lift) : Infinity };
  const elastic = (F: number): void => {
    st.F = F;
    st.phi = phiE(F, tb);
    st.beta = st.phi > 0 ? betaOfPhi(st.phi) : 0;
    st.ay = 1;
    st.ax = 0;
    st.aLen = F > 0.05 ? 0.15 + 0.02 * F : 0;
  };
  if (c < 1) return st;
  if (c < 2.4) {
    st.phase = 'bump';
    elastic(tb.fb * Math.sin((Math.PI * (c - 1)) / 1.4));
    return st;
  }
  if (c < 3.5) return st;
  st.phase = 'fall';
  if (!rel) {
    let F: number;
    if (c < 4.3) F = (lift * (c - 3.5)) / 0.8;
    else if (c < 4.6) F = lift;
    else if (c < 5) F = lift * (1 - S((c - 4.6) / 0.4));
    else {
      st.phase = 'stand';
      return st;
    }
    elastic(F);
    return st;
  }
  const cr = releaseAt(set, lift);
  if (c < cr) {
    elastic((lift * (c - 3.5)) / 0.8);
    return st;
  }
  const F = Math.min(lift, (lift * (c - 3.5)) / 0.8);
  if (c < 5) {
    const betaR = betaOfPhi(tb.phiPk);
    st.beta = betaR + (BETA_OUT - betaR) * S((c - cr) / (5 - cr));
    st.phi = Math.min(tb.phiPk + (PHI_MAX - tb.phiPk) * S((c - cr) / 0.15), phiP(st.beta));
    st.F = F;
    st.ax = 0;
    st.ay = 1;
    st.aLen = 0.15 + 0.02 * F;
    return st;
  }
  st.beta = BETA_OUT;
  st.phi = PHI_MAX;
  if (c < 8) {
    st.phase = c < 6 ? 'out' : c < 7 ? 'held' : 'back';
    let u: number;
    if (c < 6) u = S(c - 5);
    else if (c < 7) u = 1;
    else u = 1 - S(c - 7);
    st.dx = -0.25 * Math.min(1, 2 * u);
    st.dy = 0.45 * Math.max(0, 2 * u - 1);
    st.aLen = 0.35;
    if (c < 6) {
      st.ax = 2 * u < 1 ? -1 : 0;
      st.ay = 2 * u < 1 ? 0 : 1;
    } else if (c < 7) {
      st.ax = 0;
      st.ay = 1;
    } else {
      const w = 2 * u;
      st.ax = w > 1 ? 0 : 1;
      st.ay = w > 1 ? -1 : 0;
    }
    return st;
  }
  if (c < 9) {
    st.phase = 'step';
    st.beta = BETA_OUT * (1 - S(c - 8));
    const pp = Math.min(PHI_MAX, phiP(st.beta));
    let ph = pp;
    if (c >= C_SNAP) {
      // 사점을 넘으면 용수철이 턱을 딸깍 닫는다: 입술이 신발 뒤꿈치 턱에 얹힐 때까지(발판이 밑창에서 떨어진다)
      const lo = phiL(st.beta);
      const k = S((c - C_SNAP) / SNAP_T);
      ph = Math.max(lo, Math.min(pp, lo + (PHC - lo) * (1 - k)));
      st.snapping = k < 1;
    }
    st.phi = ph;
    st.ax = 0;
    st.ay = -1;
    st.aLen = 0.35;
    return st;
  }
  st.beta = 0;
  st.phi = 0;
  st.phase = 'stand';
  return st;
}

/** 지금 상태의 「결과」 글 */
export function resultText(st: St): string {
  const c = st.c;
  if (c < 3.5) return '—';
  if (!st.release) return c < 4.3 ? '재는 중' : '버팀(다시 닫힘)';
  // 풀리는 바퀴라도 풀리는 순간 전에는 아직 「재는 중」(결과를 미리 말하지 않는다)
  if (c < st.cr) return '재는 중';
  if (c < 9) return '풀림';
  return '다시 잠김';
}

/** 지금 단계 글 */
export function phaseText(st: St, set: number, lift: number): string {
  switch (st.phase) {
    case 'bump':
      return '흔들림';
    case 'fall':
      return st.release && st.c >= releaseAt(set, lift) ? '풀림' : '넘어짐';
    case 'out':
    case 'held':
    case 'back':
      return '풀림';
    case 'step':
      return '다시 신음';
    default:
      return '서 있음';
  }
}

/** 눈금 판 앞면 x */
export const plateX = (set: number): number => -1.78 + 0.0025 * set;
/** 미는 막대 앞면 x (핀 x − .015) */
export function plungerFront(phi: number): number {
  return PJ[0] + B_PIN * Math.cos(A0 + phi) - 0.015;
}

// ───────────── 모멘트 그래프(판 위 좌표) ─────────────
export const G_X0 = -2.04;
export const G_X1 = -1.34;
export const G_YZ = 1.07;
export const G_SC = 0.0275;
export const gx = (phi: number): number => G_X0 + ((G_X1 - G_X0) * phi) / PHI_MAX;
export const gy = (m: number): number => G_YZ + G_SC * m;
