// 083 전기 차단기 — three 없이 만든 식: 링크(손잡이·이음 막대·걸쇠·접점 판), 트립 막대, 열과 시간, 흐른 거리.
// 설계표 docs/modern100-sheets/083.md. 좌표는 x 오른쪽·y 위(세계), 각은 반시계가 +, 식에는 라디안.
// 자동 움직임은 시각 t 만의 닫힌 식(주기 15초). 조작 중에는 같은 h 의 식에 전류 J 만 바꿔 쓴다.
// 노드에서 바로 읽을 수 있게 지울 수 있는 타입만 쓴다.

export const DEG = Math.PI / 180;
export const PERIOD = 15;
export const HALF = 7.5;

/** 고정 핀: 접점 판 O, 손잡이 H */
export const OX = 0.05;
export const OY = 2.6;
export const HX = 1.2;
export const HY = 1.88;
export const ARM = 0.36;
export const LR = 0.7919916602970226;
export const PSI_DOWN = 127 * DEG;
export const PSI_UP = 185 * DEG;
export const PSI_SPAN = 58 * DEG;
export const THETA_OFF = 14.995444704775252 * DEG;
/** 접점 판 로컬의 점 */
export const BLX = 0;
export const BLY = -1.05;
export const TLX = -0.62;
export const TLY = -0.42;
export const DLY = -0.72;
export const DB_R = 0.33;
export const TAU_R = 2 * Math.asin(0.03 / 0.62);
/** 열: 작동 값과 시간 값 */
export const TH_C = 1.69;
export const TH_K = 6;
/** 두 장치가 끝까지 간 자리: 트립 막대가 τr 이 되는 미는 끝(설계표 값 −0.6006843, 0.1210074 를 식에서 다시 계산) */
export const X_REST = -0.765;
export const X_END = cxOf(TAU_R, 1.72);
export const BR = cxOf(TAU_R, 1.96) + 0.745;
/** 여는 용수철의 고정 끝 F 와 접점 판의 Q(로컬) */
export const FX = -0.72;
export const FY = 1.18;
export const QLX = -0.09;
export const QLY = -1.42;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** S(x) = x²(3 − 2x), 0~1 로 자름 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

// ───────────── 두 원의 교점 ─────────────
const _ip = [0, 0];
/** 원 A(중심 a, 반지름 ra)와 원 B 의 교점 중 A→B 방향의 side(+1 왼쪽, −1 오른쪽)에 있는 것을 _ip 에 */
function circleX(ax: number, ay: number, ra: number, bx: number, by: number, rb: number, side: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);
  const a = (d * d + ra * ra - rb * rb) / (2 * d);
  const hh = Math.sqrt(Math.max(0, ra * ra - a * a));
  const mx = ax + (a * dx) / d;
  const my = ay + (a * dy) / d;
  _ip[0] = mx - (side * hh * dy) / d;
  _ip[1] = my + (side * hh * dx) / d;
}

export interface Link {
  theta: number;
  beta: number;
  Cx: number;
  Cy: number;
  Dx: number;
  Dy: number;
  /** 두 원의 교점 높이의 제곱(검산용) */
  h2: number;
}
export const newLink = (): Link => ({ theta: 0, beta: 0, Cx: 0, Cy: 0, Dx: 0, Dy: 0, h2: 0 });

/** 손잡이 각 ψ 에서의 C */
export function handleC(psi: number, out: Link): void {
  out.Cx = HX + ARM * Math.cos(psi);
  out.Cy = HY + ARM * Math.sin(psi);
}

/** 걸려 있을 때(β = 0): D 는 O 중심 0.72 와 C 중심 Lr 의 교점 중 O→C 의 오른쪽 */
export function latched(psi: number, out: Link): void {
  handleC(psi, out);
  circleX(OX, OY, -DLY, out.Cx, out.Cy, LR, -1);
  out.Dx = _ip[0]!;
  out.Dy = _ip[1]!;
  out.theta = Math.atan2(out.Dy - OY, out.Dx - OX) + Math.PI / 2;
  out.beta = 0;
}

/** 접점 판 로컬 → 세계 */
export function plateX(px: number, py: number, theta: number): number {
  return OX + px * Math.cos(theta) - py * Math.sin(theta);
}
export function plateY(px: number, py: number, theta: number): number {
  return OY + px * Math.sin(theta) + py * Math.cos(theta);
}

/** 풀렸을 때: θ 와 ψ 가 따로. D 는 B 중심 0.33 과 C 중심 Lr 의 교점 중 B→C 의 왼쪽 */
export function released(psi: number, theta: number, out: Link): void {
  handleC(psi, out);
  const bx = plateX(BLX, BLY, theta);
  const by = plateY(BLX, BLY, theta);
  circleX(bx, by, DB_R, out.Cx, out.Cy, LR, 1);
  out.Dx = _ip[0]!;
  out.Dy = _ip[1]!;
  out.theta = theta;
  out.beta = Math.atan2(out.Dy - by, out.Dx - bx) - Math.PI / 2 - theta;
  const dx = out.Cx - bx;
  const dy = out.Cy - by;
  const d = Math.hypot(dx, dy);
  const a = (d * d + DB_R * DB_R - LR * LR) / (2 * d);
  out.h2 = DB_R * DB_R - a * a;
}

/** 움직이는 접점의 들어감 e (θ = 0 에서 .04). 0 이면 접점이 떨어짐 */
export function padE(theta: number): number {
  return Math.max(0, (-0.16 - 1.66 * Math.sin(theta)) / Math.cos(theta) + 0.2);
}
/** e 가 0 이 되는 θ (1.3788°) — 한 번만 이분법으로 */
export const THETA_PAD0 = (() => {
  let lo = 0;
  let hi = 0.2;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if ((-0.16 - 1.66 * Math.sin(m)) / Math.cos(m) + 0.2 > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();

/** 미는 끝 (cx, cy) 가 트립 막대의 꼬리를 미는 각 τ (θ = 0 일 때) */
export function tauContact(cx: number, cy: number): number {
  const A = cx + 0.57;
  const E = cy - 2.18;
  const rho = Math.hypot(A, E);
  const f = Math.atan2(E, A);
  return Math.max(0, f + Math.acos(-0.075 / rho));
}
/** 거꾸로: τ 에서 닿는 cx */
export function cxOf(tau: number, cy: number): number {
  const E = cy - 2.18;
  return -0.57 + (-0.075 - E * Math.sin(tau)) / Math.cos(tau);
}

// ───────────── 시간과 열 ─────────────
const psiRaise = (h: number): number => PSI_DOWN + PSI_SPAN * S((h - 0.4) / 0.9);

const _lk = newLink();
/** 올리는 중 접점이 처음 닿는 시각 HC: θ(ψ(h)) 가 THETA_PAD0 이 되는 때 */
export const HC = (() => {
  let lo = 0.4;
  let hi = 1.3;
  for (let i = 0; i < 90; i++) {
    const m = (lo + hi) / 2;
    latched(psiRaise(m), _lk);
    if (_lk.theta > THETA_PAD0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();
export const PSI_HC = psiRaise(HC);
/** HC 에서의 열(0.6 의 제곱으로 2.6 초까지) */
export const TH0 = 0.36 * (1 - Math.exp(-(2.6 - HC) / TH_K));
/** 손으로 내리는 시각(J = 1): ψ 를 127° 로 되돌린다 */
export const HAND_T = 6.2;
export const HAND_D = 0.7;
const psiHand = (h: number): number => PSI_DOWN + PSI_SPAN * (S((h - 0.4) / 0.9) - S((h - HAND_T) / HAND_D));
export const HO = (() => {
  let lo = HAND_T;
  let hi = HAND_T + HAND_D;
  for (let i = 0; i < 90; i++) {
    const m = (lo + hi) / 2;
    latched(psiHand(m), _lk);
    if (_lk.theta < THETA_PAD0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();

const heatRaw = (h: number, J: number): number => {
  if (h < HC) return 0;
  if (h < 2.6) return 0.36 * (1 - Math.exp(-(h - HC) / TH_K));
  if (J < 5) return J * J - (J * J - TH0) * Math.exp(-(h - 2.6) / TH_K);
  return TH0;
};

export interface Plan {
  J: number;
  /** 걸쇠가 풀리는 시각(없으면 Infinity) */
  tt: number;
  /** 0 없음(손으로 내림), 1 바이메탈, 2 전자석 */
  kind: 0 | 1 | 2;
  /** 접점이 실제로 떨어지는 시각 */
  td: number;
  /** 흐름이 끝나는 시각(td 또는 HO) */
  tend: number;
  heatEnd: number;
  Qt: number;
  lam: number;
}
const plans = new Map<number, Plan>();
export function planFor(J: number): Plan {
  const hit = plans.get(J);
  if (hit) return hit;
  let tt = Infinity;
  let kind: 0 | 1 | 2 = 0;
  if (J >= 5) {
    tt = 2.9;
    kind = 2;
  } else if (J * J > TH_C) {
    tt = 2.6 + TH_K * Math.log((J * J - TH0) / (J * J - TH_C));
    kind = 1;
  }
  let td = Infinity;
  let tend = HO;
  let heatEnd = heatRaw(HO, J);
  if (kind !== 0) {
    let lo = tt;
    let hi = tt + 0.25;
    for (let i = 0; i < 90; i++) {
      const m = (lo + hi) / 2;
      if (THETA_OFF * S((m - tt) / 0.25) < THETA_PAD0) lo = m;
      else hi = m;
    }
    td = (lo + hi) / 2;
    tend = td;
    heatEnd = heatRaw(tt, J);
  }
  const v06 = 0.36 * Math.sqrt(0.6);
  const vJ = 0.36 * Math.sqrt(J);
  const Qt = v06 * (2.6 - HC) + vJ * (tend - 2.6);
  const n = Math.round(Qt / 0.14);
  const p: Plan = { J, tt, kind, td, tend, heatEnd, Qt, lam: (0.14 * n) / Qt };
  plans.set(J, p);
  return p;
}

/** 자동: c < 7.5 이면 J = 8, 그 뒤는 J = 2 */
export const autoJ = (t: number): number => (mod(t, PERIOD) < HALF ? 8 : 2);

export interface St {
  h: number;
  J: number;
  plan: Plan;
  psi: number;
  theta: number;
  beta: number;
  tau: number;
  X: number;
  b: number;
  Theta: number;
  e: number;
  Cx: number;
  Cy: number;
  Dx: number;
  Dy: number;
  /** 풀린 뒤(h ≥ tt) */
  tripped: boolean;
  /** 접점이 닿아 전류가 흐르는 때: HC ≤ h < tend */
  closed: boolean;
  /** 지금 전류(정한 전류 = 1): 흐르지 않으면 0, h < 2.6 이면 0.6 */
  cur: number;
  /** 흐른 거리 q(λ 곱함) */
  q: number;
  /** 0 파랑 / 1 빨강 / 2 주황 */
  dot: 0 | 1 | 2;
}
export const newSt = (): St => ({
  h: 0,
  J: 8,
  plan: planFor(8),
  psi: PSI_DOWN,
  theta: THETA_OFF,
  beta: 0,
  tau: 0,
  X: X_REST,
  b: 0,
  Theta: 0,
  e: 0,
  Cx: 0,
  Cy: 0,
  Dx: 0,
  Dy: 0,
  tripped: false,
  closed: false,
  cur: 0,
  q: 0,
  dot: 0
});

const _pl = newLink();
/** 시각 t, 조작 전류 Jm(0 이면 자동)으로 모든 값을 out 에 */
export function pose(t: number, Jm: number, out: St): St {
  const J = Jm > 0 ? Jm : autoJ(t);
  const h = mod(t, HALF);
  const p = planFor(J);
  out.h = h;
  out.J = J;
  out.plan = p;
  const tt = p.tt;
  const trip = h >= tt;
  out.tripped = trip;
  // ψ: 올림 다음, 풀린 뒤에는 tt + 0.6 부터 0.8 초, 손으로 내릴 때는 6.2 부터 0.7 초
  let psi: number;
  if (p.kind === 0) psi = psiHand(h);
  else psi = PSI_DOWN + PSI_SPAN * (S((h - 0.4) / 0.9) - S((h - tt - 0.6) / 0.8));
  out.psi = psi;
  if (trip) {
    const th = THETA_OFF * S((h - tt) / 0.25);
    released(psi, th, _pl);
    out.theta = th;
    out.beta = _pl.beta < 1e-12 ? 0 : _pl.beta;
    out.Cx = _pl.Cx;
    out.Cy = _pl.Cy;
    out.Dx = _pl.Dx;
    out.Dy = _pl.Dy;
  } else {
    latched(psi, _pl);
    out.theta = _pl.theta;
    out.beta = 0;
    out.Cx = _pl.Cx;
    out.Cy = _pl.Cy;
    out.Dx = _pl.Dx;
    out.Dy = _pl.Dy;
  }
  out.e = padE(out.theta);
  // 열
  let Th = heatRaw(h, J);
  if (p.kind !== 0 && trip) Th = p.heatEnd * (1 - S((h - tt) / 1.3));
  else if (p.kind === 0 && h >= HO) Th = p.heatEnd * (1 - S((h - HO) / 0.8));
  out.Theta = Th;
  out.b = (BR * Th) / TH_C;
  // 전자석의 쇠막대
  out.X = J >= 5 ? X_REST + (X_END - X_REST) * (S((h - 2.6) / 0.3) - S((h - tt - 0.25) / 0.3)) : X_REST;
  // 트립 막대
  if (trip) out.tau = TAU_R * (1 - S((h - tt - 1.4) / 0.12));
  else out.tau = Math.max(J >= 5 ? tauContact(out.X, 1.72) : 0, tauContact(-0.745 + out.b, 1.96));
  // 흐름
  out.closed = h >= HC && h < p.tend;
  out.cur = out.closed ? (h < 2.6 ? 0.6 : J) : 0;
  let q = 0;
  if (h > HC) {
    q = 0.36 * Math.sqrt(0.6) * (Math.min(h, 2.6) - HC);
    if (h > 2.6) q += 0.36 * Math.sqrt(J) * (Math.min(h, p.tend) - 2.6);
  }
  out.q = q * p.lam;
  out.dot = out.closed && h >= 2.6 ? (J >= 5 ? 1 : J > 1.3 ? 2 : 0) : 0;
  return out;
}

/** 손잡이 끝 E = H + .68(cos(ψ − 156°), sin(ψ − 156°)) */
export const handleEx = (psi: number): number => HX + 0.68 * Math.cos(psi - 156 * DEG);
export const handleEy = (psi: number): number => HY + 0.68 * Math.sin(psi - 156 * DEG);

// ───────────── 전류의 길(세계 좌표) ─────────────
/** 점 사이 간격 */
export const DOT_GAP = 0.14;
/** 한 선분: 점열(x,y,z 가 번갈아), 누적 길이 */
interface Seg {
  pts: Float64Array;
  cum: Float64Array;
  n: number;
  nominal: number;
  start: number;
}
const mkSeg = (n: number, nominal: number): Seg => ({ pts: new Float64Array(n * 3), cum: new Float64Array(n), n, nominal, start: 0 });
const cumOf = (s: Seg): number => {
  s.cum[0] = 0;
  for (let i = 1; i < s.n; i++) {
    s.cum[i] = s.cum[i - 1]! + Math.hypot(s.pts[i * 3]! - s.pts[i * 3 - 3]!, s.pts[i * 3 + 1]! - s.pts[i * 3 - 2]!, s.pts[i * 3 + 2]! - s.pts[i * 3 - 1]!);
  }
  return s.cum[s.n - 1]!;
};
const polySeg = (pts: number[][], nominal: number | null): Seg => {
  const s = mkSeg(pts.length, 0);
  pts.forEach((p, i) => {
    s.pts[i * 3] = p[0]!;
    s.pts[i * 3 + 1] = p[1]!;
    s.pts[i * 3 + 2] = p[2]!;
  });
  const L = cumOf(s);
  s.nominal = nominal ?? L;
  return s;
};

export const COIL_X0 = -1.35;
export const COIL_X1 = -1.0;
export const COIL_Y = 1.72;
export const COIL_Z = 0.17;
export const COIL_R_WIRE = 0.17;
/** 코일의 나선 점: 감은 수 u(0~5)에서 반지름 r */
export function coilPoint(u: number, r: number, out: number[]): void {
  const a = (90 + 360 * u) * DEG;
  out[0] = COIL_X0 + ((COIL_X1 - COIL_X0) * u) / 5;
  out[1] = COIL_Y + r * Math.sin(a);
  out[2] = COIL_Z + r * Math.cos(a);
}
/** 구부러지는 전기선의 z: 처음 10% 동안 .245 → .10 */
const wireZ = (u: number): number => 0.245 + (0.1 - 0.245) * S(u / 0.1);

export const FLEX_N = 24;
export const BIM_N = 20;

export class FlowPath {
  segs: Seg[];
  total = 0;
  constructor() {
    const helix = mkSeg(121, 0);
    const t = [0, 0, 0];
    for (let i = 0; i <= 120; i++) {
      coilPoint((5 * i) / 120, 0.21, t);
      helix.pts[i * 3] = t[0]!;
      helix.pts[i * 3 + 1] = t[1]!;
      helix.pts[i * 3 + 2] = t[2]!;
    }
    helix.nominal = cumOf(helix);
    this.segs = [
      polySeg([[-1.35, 3.28, 0.235], [-1.35, 1.93, 0.235], [-1.35, 1.93, 0.17]], null),
      helix,
      polySeg([[-1.0, 1.93, 0.17], [-1.0, 1.93, 0.235], [-1.0, 2.86, 0.235], [-0.8, 2.86, 0.245], [-0.8, 2.8, 0.245]], null),
      mkSeg(BIM_N + 1, 0.88),
      mkSeg(FLEX_N + 1, 1.1),
      mkSeg(5, 0.76),
      polySeg([[-0.23, 0.94, 0.175], [-1.35, 0.94, 0.175], [-1.35, 0.18, 0.235]], null)
    ];
    // 4·5·6 은 기준 길이를 고정(위 값), 나머지는 실제 길이
    let s0 = 0;
    for (const sg of this.segs) {
      sg.start = s0;
      s0 += sg.nominal;
    }
    this.total = s0;
    this.update(newSt());
  }
  /** 바이메탈·전기선·접점 판 위의 점을 지금 자세로 다시 놓는다 */
  update(st: St): void {
    const b = st.b;
    const s4 = this.segs[3]!;
    for (let i = 0; i <= BIM_N; i++) {
      const y = 2.8 - (0.88 * i) / BIM_N;
      const k = (2.8 - y) / 0.84;
      s4.pts[i * 3] = -0.8 + b * k * k;
      s4.pts[i * 3 + 1] = y;
      s4.pts[i * 3 + 2] = 0.245;
    }
    cumOf(s4);
    const s5 = this.segs[4]!;
    const p0x = -0.8 + b * (0.88 / 0.84) * (0.88 / 0.84);
    const p2x = plateX(-0.07, -1.22, st.theta);
    const p2y = plateY(-0.07, -1.22, st.theta);
    for (let i = 0; i <= FLEX_N; i++) {
      const u = i / FLEX_N;
      const w0 = (1 - u) * (1 - u);
      const w1 = 2 * (1 - u) * u;
      const w2 = u * u;
      s5.pts[i * 3] = w0 * p0x + w1 * -0.7 + w2 * p2x;
      s5.pts[i * 3 + 1] = w0 * 1.92 + w1 * 1.25 + w2 * p2y;
      s5.pts[i * 3 + 2] = wireZ(u);
    }
    cumOf(s5);
    const s6 = this.segs[5]!;
    const L: number[][] = [[-0.07, -1.22, 0.1], [0, -1.26, 0.125], [0, -1.6, 0.125], [0, -1.66, 0.165], [-0.32 + st.e, -1.66, 0.165]];
    for (let i = 0; i < 5; i++) {
      s6.pts[i * 3] = plateX(L[i]![0]!, L[i]![1]!, st.theta);
      s6.pts[i * 3 + 1] = plateY(L[i]![0]!, L[i]![1]!, st.theta);
      s6.pts[i * 3 + 2] = L[i]![2]!;
    }
    cumOf(s6);
  }
  /** 기준 거리 s 의 점을 out 에. 길 밖이면 false */
  at(s: number, out: number[]): boolean {
    if (s < 0 || s > this.total) return false;
    let k = this.segs.length - 1;
    for (let i = 0; i < this.segs.length; i++) {
      const sg = this.segs[i]!;
      if (s <= sg.start + sg.nominal) {
        k = i;
        break;
      }
    }
    const sg = this.segs[k]!;
    const f = clamp01((s - sg.start) / sg.nominal);
    const actual = sg.cum[sg.n - 1]!;
    const d = f * actual;
    let j = 1;
    while (j < sg.n - 1 && sg.cum[j]! < d) j++;
    const c0 = sg.cum[j - 1]!;
    const c1 = sg.cum[j]!;
    const u = c1 > c0 ? (d - c0) / (c1 - c0) : 0;
    for (let a = 0; a < 3; a++) out[a] = sg.pts[(j - 1) * 3 + a]! + (sg.pts[j * 3 + a]! - sg.pts[(j - 1) * 3 + a]!) * u;
    return true;
  }
}
