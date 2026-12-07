// 103 천천히 닫히는 싱크대 경첩 — 식(three 없음). 설계표 docs/modern100-sheets/103.md
// 평면 좌표 (p, q): 세계 x = p − 0.60, z = q + 0.20. 문 회전각 θ(라디안, 닫힘 0, 열면 +).
// 문 로컬 점 (a, b) 의 평면 자리 = O(θ) + (a cosθ − b sinθ, a sinθ + b cosθ).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(x) = x²(3 − 2x), x 는 0~1 로 자름 */
export const sm = (x: number): number => {
  const v = clamp(x, 0, 1);
  return v * v * (3 - 2 * v);
};
/** S 의 기울기 dS/dx */
export const smD = (x: number): number => (x <= 0 || x >= 1 ? 0 : 6 * x * (1 - x));

/** 평면 → 세계 */
export const WX = (p: number): number => p - 0.6;
export const WZ = (q: number): number => q + 0.2;

// ───────────── 네 마디 고리 ─────────────
export const A: V2 = [0.333, -0.173];
export const B: V2 = [0.184, -0.215];
export const C: V2 = [0.193, 0.082];
export const D: V2 = [0.113, 0.095];
export const O0: V2 = [-0.16, 0.01];
export const LA = Math.hypot(O0[0] + C[0] - A[0], O0[1] + C[1] - A[1]);
export const LB = Math.hypot(O0[0] + D[0] - B[0], O0[1] + D[1] - B[1]);
export const TH_MAX = 105 * DEG;
/** 꼬리 길이 */
export const TAIL_A = 0.13;
export const TAIL_B = 0.1;
/** 용수철 기둥 */
export const SA: V2 = [0.1533, -0.5134];
export const SPRING_L0 = 0.3;
export const SPRING_K = 2000;
/** 완충기 막대 끝면이 쉬는 자리(p) */
export const TIP0 = 0.4137;
export const NOSE_R = 0.025;
export const DAMP_Q = -0.275;
export const XD_MAX = 0.0417;
export const CD_ON = 4500;

/** 문 로컬 (a, b) → 평면 */
export function doorPt(o: V2, th: number, a: number, b: number): V2 {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return [o[0] + a * c - b * s, o[1] + a * s + b * c];
}

const STEP = 0.1 * DEG;
export const N_TAB = 1051;
const OP = new Float64Array(N_TAB);
const OQ = new Float64Array(N_TAB);
const PSA = new Float64Array(N_TAB);
const PSB = new Float64Array(N_TAB);
const XD = new Float64Array(N_TAB);
const DXD = new Float64Array(N_TAB);
const DPSB = new Float64Array(N_TAB);
/** 뉴턴법이 풀리지 않은 칸 수(검산용) */
export let tabFail = 0;
/** 표에서 고리 길이가 어긋난 가장 큰 양(검산용) */
export let tabErr = 0;

function resid(op: number, oq: number, th: number, out: number[]): void {
  const cw = doorPt([op, oq], th, C[0], C[1]);
  const dw = doorPt([op, oq], th, D[0], D[1]);
  out[0] = Math.hypot(cw[0] - A[0], cw[1] - A[1]) - LA;
  out[1] = Math.hypot(dw[0] - B[0], dw[1] - B[1]) - LB;
}

(function build(): void {
  let op = O0[0];
  let oq = O0[1];
  const f = [0, 0];
  const f1 = [0, 0];
  const f2 = [0, 0];
  for (let i = 0; i < N_TAB; i++) {
    const th = i * STEP;
    let ok = false;
    for (let it = 0; it < 20; it++) {
      resid(op, oq, th, f);
      if (Math.abs(f[0]!) + Math.abs(f[1]!) < 1e-10) {
        ok = true;
        break;
      }
      const e = 1e-7;
      resid(op + e, oq, th, f1);
      resid(op, oq + e, th, f2);
      const j11 = (f1[0]! - f[0]!) / e;
      const j21 = (f1[1]! - f[1]!) / e;
      const j12 = (f2[0]! - f[0]!) / e;
      const j22 = (f2[1]! - f[1]!) / e;
      const det = j11 * j22 - j12 * j21;
      op -= (f[0]! * j22 - f[1]! * j12) / det;
      oq -= (j11 * f[1]! - j21 * f[0]!) / det;
    }
    resid(op, oq, th, f);
    if (!ok && Math.abs(f[0]!) + Math.abs(f[1]!) > 1e-9) tabFail++;
    tabErr = Math.max(tabErr, Math.abs(f[0]!), Math.abs(f[1]!));
    OP[i] = op;
    OQ[i] = oq;
    const cw = doorPt([op, oq], th, C[0], C[1]);
    const dw = doorPt([op, oq], th, D[0], D[1]);
    PSA[i] = Math.atan2(cw[1] - A[1], cw[0] - A[0]);
    PSB[i] = Math.atan2(dw[1] - B[1], dw[0] - B[0]);
    const np = A[0] - TAIL_A * Math.cos(PSA[i]!);
    XD[i] = Math.max(0, np + NOSE_R - TIP0);
  }
  for (let i = 0; i < N_TAB; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(N_TAB - 1, i + 1);
    DPSB[i] = (PSB[b]! - PSB[a]!) / ((b - a) * STEP);
    DXD[i] = (XD[b]! - XD[a]!) / ((b - a) * STEP);
  }
})();

function lerpTab(t: Float64Array, th: number): number {
  const x = clamp(th, 0, TH_MAX) / STEP;
  const i = Math.min(N_TAB - 2, Math.floor(x));
  const f = x - i;
  return t[i]! + (t[i + 1]! - t[i]!) * f;
}

export interface Pose {
  th: number;
  /** 문 원점 */
  o: V2;
  /** 문 핀 C·D 의 평면 자리 */
  cw: V2;
  dw: V2;
  /** 고리 각(A→C, B→D) — 실제 핀 자리에서 다시 잰다 */
  psiA: number;
  psiB: number;
  /** 돌기 중심, 용수철 끝 */
  nose: V2;
  sl: V2;
  /** 완충기 막대 들어간 양, 끝면 p */
  xd: number;
  tip: number;
  /** 용수철 길이, 힘(벡터), 돌림힘 */
  ls: number;
  f: V2;
  tau: number;
}

export const newPose = (): Pose => ({ th: 0, o: [0, 0], cw: [0, 0], dw: [0, 0], psiA: 0, psiB: 0, nose: [0, 0], sl: [0, 0], xd: 0, tip: TIP0, ls: 0, f: [0, 0], tau: 0 });

/** 용수철 돌림힘 τ_s(θ) (음수 = 닫는 쪽) */
export function tauS(th: number): number {
  const psb = lerpTab(PSB, th);
  const sl: V2 = [B[0] - TAIL_B * Math.cos(psb), B[1] - TAIL_B * Math.sin(psb)];
  const dx = sl[0] - SA[0];
  const dy = sl[1] - SA[1];
  const L = Math.hypot(dx, dy);
  const fm = (SPRING_K * (SPRING_L0 - L)) / L;
  const fx = fm * dx;
  const fy = fm * dy;
  const rx = sl[0] - B[0];
  const ry = sl[1] - B[1];
  return (rx * fy - ry * fx) * lerpTab(DPSB, th);
}

export const xdOf = (th: number): number => lerpTab(XD, th);
export const dxdOf = (th: number): number => lerpTab(DXD, th);

export function poseAt(th: number, o: Pose): Pose {
  const t = clamp(th, 0, TH_MAX);
  o.th = t;
  o.o[0] = lerpTab(OP, t);
  o.o[1] = lerpTab(OQ, t);
  const cw = doorPt(o.o, t, C[0], C[1]);
  const dw = doorPt(o.o, t, D[0], D[1]);
  o.cw[0] = cw[0];
  o.cw[1] = cw[1];
  o.dw[0] = dw[0];
  o.dw[1] = dw[1];
  o.psiA = Math.atan2(cw[1] - A[1], cw[0] - A[0]);
  o.psiB = Math.atan2(dw[1] - B[1], dw[0] - B[0]);
  o.nose[0] = A[0] - TAIL_A * Math.cos(o.psiA);
  o.nose[1] = A[1] - TAIL_A * Math.sin(o.psiA);
  o.sl[0] = B[0] - TAIL_B * Math.cos(o.psiB);
  o.sl[1] = B[1] - TAIL_B * Math.sin(o.psiB);
  o.xd = Math.max(0, o.nose[0] + NOSE_R - TIP0);
  o.tip = TIP0 + o.xd;
  const dx = o.sl[0] - SA[0];
  const dy = o.sl[1] - SA[1];
  o.ls = Math.hypot(dx, dy);
  const fm = (SPRING_K * (SPRING_L0 - o.ls)) / o.ls;
  o.f[0] = fm * dx;
  o.f[1] = fm * dy;
  o.tau = tauS(t);
  return o;
}

// ───────────── 움직임(손을 놓았을 때) ─────────────
export const SUB_DT = 1 / 2000;

function acc(th: number, w: number, cd: number): number {
  const d = dxdOf(th);
  return tauS(th) - 1.0 * w - cd * d * d * w;
}

export interface Free {
  th: number;
  w: number;
  /** 이번 걸음에 닫혔는가 */
  closed: boolean;
}

/** RK4 한 걸음(h ≤ SUB_DT). θ ≤ 0 이면 닫힘, θ ≥ 105° 면 멈춤 */
export function rk4(s: Free, h: number, cd: number): void {
  const { th, w } = s;
  const k1t = w;
  const k1w = acc(th, w, cd);
  const k2t = w + 0.5 * h * k1w;
  const k2w = acc(th + 0.5 * h * k1t, k2t, cd);
  const k3t = w + 0.5 * h * k2w;
  const k3w = acc(th + 0.5 * h * k2t, k3t, cd);
  const k4t = w + h * k3w;
  const k4w = acc(th + h * k3t, k4t, cd);
  s.th = th + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
  s.w = w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
  s.closed = false;
  if (s.th <= 0) {
    s.th = 0;
    s.w = 0;
    s.closed = true;
  } else if (s.th >= TH_MAX) {
    s.th = TH_MAX;
    if (s.w > 0) s.w = 0;
  }
}

/** h 초를 SUB_DT 로 나눠 푼다. 닫힌 때(시작부터 잰 초)를 돌려준다(닫히지 않았으면 −1) */
export function integrate(s: Free, h: number, cd: number): number {
  if (h <= 0) return -1;
  const n = Math.max(1, Math.ceil(h / SUB_DT - 1e-9));
  const dt = h / n;
  for (let k = 0; k < n; k++) {
    if (s.th <= 0 && s.w <= 0) {
      s.th = 0;
      s.w = 0;
      return k * dt;
    }
    rk4(s, dt, cd);
    if (s.closed) return (k + 1) * dt;
  }
  return -1;
}

// ───────────── 미리 표 Θ40 (40° 에서 놓아 8초, 1/200 초 간격) ─────────────
const T40_N = 1601;
const T40 = new Float64Array(T40_N);
/** 미리 표에서 닫힌 때 */
export let close40 = -1;
/** 미리 표에서 25° 를 지난 때 */
export let pass25 = -1;
(function build40(): void {
  const s: Free = { th: 40 * DEG, w: 0, closed: false };
  T40[0] = s.th;
  let t = 0;
  for (let i = 1; i < T40_N; i++) {
    for (let k = 0; k < 10; k++) {
      const before = s.th;
      rk4(s, SUB_DT, CD_ON);
      t += SUB_DT;
      if (pass25 < 0 && before > 25 * DEG && s.th <= 25 * DEG) pass25 = t;
      if (close40 < 0 && s.closed) close40 = t;
    }
    T40[i] = s.th;
  }
})();

export function theta40(tau: number): number {
  const x = clamp(tau, 0, 8) * 200;
  const i = Math.min(T40_N - 2, Math.floor(x));
  const f = x - i;
  return T40[i]! + (T40[i + 1]! - T40[i]!) * f;
}

// ───────────── 자동 (T = 12 초) ─────────────
export const PERIOD = 12;
/** 자동에서 손이 여는 각(°) */
export const OPEN_DEG = 90;
/** 손 화살표: 0 없음, 1 당김(+b, 김), 2 잡고 있음(짧음), 3 밂(−b, 김) */
export interface Auto {
  th: number;
  hand: number;
  phase: number;
}

export const PHASE_TEXT = [
  '닫혀 있어요',
  '손으로 문을 열어요: 문이 앞으로 빠지며 돌아요',
  '45° 넘게 열면 용수철이 여는 쪽으로 밀어요',
  '손으로 40°까지 밀어 닫아요',
  '손을 놓았어요: 용수철이 닫고, 25°부터 완충기가 늦춰요',
  '닫혔어요'
];

export function autoAt(t: number, o: Auto): Auto {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 1) {
    o.th = 0;
    o.hand = 0;
    o.phase = 0;
  } else if (c < 3) {
    // 90° 까지 연다(설계표의 100° 는 여는 쪽 평형 97.4° 를 넘어 용수철이 닫는 쪽으로 미는 자리라, 「45° 넘게 열면 여는 쪽으로 밀어요」와 수치가 엇갈렸다)
    o.th = OPEN_DEG * DEG * sm((c - 1) / 2);
    o.hand = 1;
    o.phase = 1;
  } else if (c < 4) {
    o.th = OPEN_DEG * DEG;
    o.hand = 2;
    o.phase = 2;
  } else if (c < 5.5) {
    o.th = (OPEN_DEG - (OPEN_DEG - 40) * sm((c - 4) / 1.5)) * DEG;
    o.hand = 3;
    o.phase = 3;
  } else {
    o.th = theta40(c - 5.5);
    o.hand = 0;
    o.phase = o.th <= 0 ? 5 : 4;
  }
  return o;
}
