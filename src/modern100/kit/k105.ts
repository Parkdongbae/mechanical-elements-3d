// 105 캡슐 커피 기계 — 식(three 없음). 설계표 docs/modern100-sheets/105.md
// 좌표: x 앞(오른쪽) · y 위 · 속 부품은 z 0.10 이 가운데. 손잡이 각 α 는 도(°)이고 닫힘 −3°, 열림 90°.
// 자동 움직임은 시각만의 닫힌 식(T = 20 초), 조작 중에는 Brewer 가 같은 모양의 상태(St)를 만든다.
export const DEG = Math.PI / 180;
export type P2 = [number, number];
export const PERIOD = 20;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 0~1 로 자른 S 곡선 */
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const frac = (x: number): number => x - Math.floor(x);

// ───────────── 손잡이·크랭크·연결 막대 ─────────────
export const O: P2 = [-0.55, 2.25];
export const R_CR = 0.25;
export const L_CP = 0.8;
export const Y_P = 1.8;
export const TH0 = -25.377 * DEG;
export const A_CLOSED = -3;
export const A_OPEN = 90;
/** 조작 값(0 = 닫힘 ~ 100 = 열림)과 α */
export const alphaOfV = (v: number): number => A_CLOSED + 0.93 * v;

export function crankK(a: number): P2 {
  const th = TH0 + a * DEG;
  return [O[0] + R_CR * Math.cos(th), O[1] + R_CR * Math.sin(th)];
}
/** 캡슐 집 핀 P 의 x */
export function xP(a: number): number {
  const k = crankK(a);
  return k[0] + Math.sqrt(L_CP * L_CP - (Y_P - k[1]) * (Y_P - k[1]));
}

// ───────────── 캡슐·칼날·틈 ─────────────
export const CAP_BACK = 0.5682;
export const CAP_FRONT = 0.8482;
export const CAP_RIM_FRONT = 0.8602;
export const BLADE_TIP = 0.195;
/** 칼날 끝이 캡슐 뒷면에 닿기 시작하는 α */
function solveAlpha(xTarget: number): number {
  let lo = 0;
  let hi = 90;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (xP(mid) > xTarget) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const A_PIERCE = solveAlpha(CAP_BACK - BLADE_TIP);
/** 캡슐이 들어오거나 떨어지는 동안 손잡이가 내려가지 못하게 하는 아래 한계(캡슐 집 앞쪽 테가 캡슐 뒷면에서 0.02 이상 물러난 자리 + 3°) */
export const A_LOCK = solveAlpha(CAP_BACK - 0.02 - 0.45) + 3;

// 크랭크 닫힘 멈춤(고무)
export const STOP_X = -0.3671;

// ───────────── 점이 따라가는 길 ─────────────
function unit(a: P2, b: P2): P2 {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

/** 꺾인 점 p 를 반지름 r 로 둥글게 한 호의 점들(prev→p→next) */
export function fillet(prev: P2, p: P2, next: P2, r: number, segs = 8): P2[] {
  const u1 = unit(p, prev);
  const u2 = unit(p, next);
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
  const a1 = Math.atan2(b[1] - cy, b[0] - cx);
  let da = a1 - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const out: P2[] = [];
  for (let i = 0; i <= segs; i++) {
    const w = a0 + (da * i) / segs;
    out.push([cx + r * Math.cos(w), cy + r * Math.sin(w)]);
  }
  return out;
}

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

/** 물통 → 펌프 관 */
export const TUBE1: P2[] = [
  [-1.27, 0.7],
  [-1.05, 0.7]
];
/** 펌프 → 히터 관 */
export const TUBE2: P2[] = roundedPath(
  [
    [-0.65, 0.7],
    [-0.55, 0.7],
    [-0.55, 1.1],
    [-0.45, 1.1]
  ],
  [0, 0.04, 0.04, 0],
  8
);
/** 히터 위로 나오는 짧은 관 */
export const RISER: P2[] = [
  [-0.2, 1.1],
  [-0.2, 1.3]
];
/** 꼭지(캡슐 판 앞 → 컵 위) */
export const SPOUT: P2[] = roundedPath(
  [
    [0.92, 1.74],
    [1.2, 1.74],
    [1.3, 1.64],
    [1.3, 1.3]
  ],
  [0, 0.06, 0.06, 0],
  8
);
export const SPOUT_END: P2 = [1.3, 1.3];

/** 호스: 히터 위 (−0.20, 1.30) 에서 캡슐 집 뒤 관 (x_back − 0.05, 1.62) 까지 2차 베지어 */
export function hosePts(xBack: number, n: number): P2[] {
  const p0: P2 = [-0.2, 1.3];
  const p1: P2 = [-0.2, 1.62];
  const p2: P2 = [xBack - 0.05, 1.62];
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return out;
}
export const HOSE_N = 16;

/** 길(점열)과 누적 길이. 구간마다 빠르기(f)가 달라 「가상 거리」(실제 길이 ÷ f)로 점을 놓는다 */
export class VPath {
  xs: number[] = [];
  ys: number[] = [];
  fs: number[] = [];
  cum: number[] = [];
  vlen = 0;
  /** 가상 거리로 이 값 앞은 찬물, 뒤는 뜨거운 물 */
  vHot = 0;
  /** 한 조각을 잇는다(첫 점이 앞 조각의 끝점이면 겹치는 점은 버린다) */
  build(pieces: { pts: P2[]; f: number; mark?: boolean }[]): void {
    this.xs.length = 0;
    this.ys.length = 0;
    this.fs.length = 0;
    this.cum.length = 0;
    let v = 0;
    for (const pc of pieces) {
      pc.pts.forEach((p, i) => {
        if (this.xs.length === 0) {
          this.xs.push(p[0]);
          this.ys.push(p[1]);
          this.cum.push(0);
          return;
        }
        if (i === 0) return; // 앞 조각 끝점과 같다
        const lx = this.xs[this.xs.length - 1]!;
        const ly = this.ys[this.ys.length - 1]!;
        const l = Math.hypot(p[0] - lx, p[1] - ly);
        v += l / pc.f;
        this.xs.push(p[0]);
        this.ys.push(p[1]);
        this.fs.push(pc.f);
        this.cum.push(v);
      });
      if (pc.mark === true) this.vHot = v;
    }
    this.vlen = v;
  }
  /** 가상 거리 d 의 자리 */
  at(d: number, out: P2): void {
    const dd = clamp(d, 0, this.vlen);
    let lo = 0;
    let hi = this.xs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid]! <= dd) lo = mid;
      else hi = mid;
    }
    const a = this.cum[lo]!;
    const b = this.cum[hi]!;
    const f = b > a ? (dd - a) / (b - a) : 0;
    out[0] = this.xs[lo]! + (this.xs[hi]! - this.xs[lo]!) * f;
    out[1] = this.ys[lo]! + (this.ys[hi]! - this.ys[lo]!) * f;
  }
}

/** 물의 길을 xBack(캡슐 집 뒤판 뒷면 x) 에 맞춰 다시 놓는다 */
export function buildWaterPath(vp: VPath, xBack: number): void {
  const hose = hosePts(xBack, HOSE_N);
  vp.build([
    { pts: [[-1.62, 0.7], [-1.27, 0.7], [-1.05, 0.7]], f: 1 },
    { pts: [[-1.05, 0.7], [-0.65, 0.7]], f: 1 },
    { pts: TUBE2, f: 1 },
    { pts: [[-0.45, 1.1], [-0.3, 1.1]], f: 1, mark: true },
    { pts: roundedPath([[-0.3, 1.1], [-0.2, 1.1], [-0.2, 1.3]], [0, 0.03, 0], 6), f: 1 },
    { pts: hose, f: 1 },
    {
      pts: roundedPath(
        [
          [xBack - 0.05, 1.62],
          [xBack + 0.025, 1.62],
          [xBack + 0.025, 1.86],
          [xBack + 0.05, 1.86]
        ],
        [0, 0.01, 0.01, 0],
        5
      ),
      f: 1
    },
    { pts: [[xBack + 0.05, 1.86], [CAP_BACK + 0.008, 1.86]], f: 1 },
    { pts: [[CAP_BACK + 0.008, 1.86], [0.6, 1.85], [0.7, 1.835], [0.8, 1.815], [0.855, 1.8]], f: 0.375 }
  ]);
}

/** 커피의 길: 찢어진 은박 가운데 구멍 → 판 속 → 꼭지 → 꼭지 끝 */
export function buildCoffeePath(vp: VPath): void {
  vp.build([
    { pts: [[0.8735, 1.8], [0.878, 1.775], [0.885, 1.745], [0.8902, 1.74], [0.92, 1.74]], f: 1 },
    { pts: SPOUT, f: 1.25 }
  ]);
}

const COFFEE_VP = new VPath();
buildCoffeePath(COFFEE_VP);
/** 커피 점이 꼭지 끝까지 가는 가상 거리 */
export const V_NOZZLE = COFFEE_VP.vlen;
export const FLOW_SPEED = 0.8;
export const GAP = 0.1;

// ───────────── 끓이는 차례(p = 펌프를 켠 뒤의 초) ─────────────
export const P_TEAR = 1.0;
export const P_COFFEE = 1.1;
export const P_END = 8.2;
/** 커피가 꼭지 끝에 닿아 컵에 떨어지기 시작하는 p */
export const P_ARRIVE = P_COFFEE + V_NOZZLE / FLOW_SPEED;
export const BF_MAX = 0.01;
export const TANK_FULL = 2.05;
export const TANK_DROP = 0.08;
export const CUP_Y0 = 0.4;
export const CUP_DY = 0.3;

export interface Brew {
  pump: boolean;
  bf: number;
  torn: boolean;
  wScale: number;
  wD: number;
  cOn: boolean;
  cFront: number;
  cTail: number;
  cupOn: boolean;
  cupY: number;
  tankY: number;
  ang: number;
}

export function brewAt(p: number, endP: number): Brew {
  if (p < 0) return { pump: false, bf: 0, torn: false, wScale: 0, wD: 0, cOn: false, cFront: 0, cTail: 0, cupOn: false, cupY: CUP_Y0, tankY: TANK_FULL, ang: 0 };
  const pe = Math.min(p, endP);
  const bfEnd = BF_MAX * S(endP / 0.7);
  const bfNow = BF_MAX * S(p / 0.7);
  const tearedAt = endP >= P_TEAR;
  const bf = p < endP ? bfNow : tearedAt ? BF_MAX : bfEnd * (1 - clamp((p - endP) / 0.3, 0, 1));
  const wScale = p < endP ? 1 : clamp(1 - (p - endP) / 0.2, 0, 1);
  const cStart = endP >= P_COFFEE;
  const cEndT = endP + 0.2;
  const cOn = cStart && p >= P_COFFEE && FLOW_SPEED * (p - cEndT) < V_NOZZLE;
  const cupEnd = endP + 0.3;
  const cupOn = cStart && p >= P_ARRIVE;
  const cupY = CUP_Y0 + CUP_DY * S((Math.min(p, cupEnd) - P_ARRIVE) / Math.max(0.2, 8.5 - P_ARRIVE));
  return {
    pump: p < endP,
    bf,
    torn: p >= P_TEAR && tearedAt,
    wScale,
    wD: FLOW_SPEED * Math.min(p, endP + 0.2),
    cOn,
    cFront: FLOW_SPEED * Math.max(0, p - P_COFFEE),
    cTail: FLOW_SPEED * Math.max(0, p - cEndT),
    cupOn,
    cupY: cupOn ? cupY : CUP_Y0,
    tankY: TANK_FULL - (TANK_DROP * pe) / P_END,
    ang: 2 * Math.PI * 2 * pe
  };
}

// ───────────── 화면에 그릴 상태 ─────────────
export interface St {
  alpha: number;
  capOn: boolean;
  capY: number;
  capOp: number;
  capPierced: boolean;
  capTorn: boolean;
  /** 찢어진 은박이 펴진 정도(0 = 피라미드에 눌림, 1 = 펴짐) */
  tornRelax: number;
  bf: number;
  binOn: boolean;
  binOp: number;
  binTorn: boolean;
  tabs: number;
  pump: boolean;
  pumpAng: number;
  wScale: number;
  wD: number;
  cOn: boolean;
  cFront: number;
  cTail: number;
  cupOn: boolean;
  cupY: number;
  tankY: number;
  btn: number;
  /** 0 없음 · 1 손잡이를 내림 · 2 손잡이를 올림 · 3 캡슐을 넣음 · 4 단추를 누름 */
  hand: number;
  /** 캡슐 상태 글 */
  capLabel: string;
  now: string;
}

export const FALL_T = 0.2 + Math.sqrt((1.8 - 1.13) / 3);
export const Y_BIN = 1.13;

const T_PIERCE = ((): number => {
  // α = 90 − 93·S(u) 가 A_PIERCE 가 되는 u (손잡이를 내리는 2.5~4.5 초 안)
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (A_OPEN - 93 * S(mid) > A_PIERCE) lo = mid;
    else hi = mid;
  }
  return 2.5 + 2 * ((lo + hi) / 2);
})();

export function alphaAuto(c: number): number {
  if (c < 2.5) return A_OPEN;
  if (c < 4.5) return A_OPEN - 93 * S((c - 2.5) / 2);
  if (c < 15) return A_CLOSED;
  if (c < 17) return A_CLOSED + 93 * S((c - 15) / 2);
  return A_OPEN;
}

export function nowAuto(c: number): string {
  if (c < 1) return '손잡이가 올라가 있어요';
  if (c < 2) return '캡슐을 넣어요';
  if (c < 2.5) return '캡슐이 받침 턱에 얹혔어요';
  if (c < 4.5) return '손잡이를 내려요: 캡슐 집이 앞으로 가며 칼날이 뒷면을 뚫어요';
  if (c < 5) return '꺾임 고리로 잠겼어요';
  if (c < 5.3) return '단추를 눌러요';
  if (c < 6.3) return '펌프가 뜨거운 물을 밀어 넣어요';
  if (c < 5.3 + P_END) return '은박이 찢어져 커피가 나와요';
  if (c < 15) return '커피가 다 나왔어요';
  if (c < 17) return '손잡이를 올려요';
  if (c < 17.2) return '받침 턱이 벌어져요';
  if (c < 17.2 + FALL_T - 0.2) return '쓴 캡슐이 통으로 떨어져요';
  return '쓴 캡슐이 통에 있어요';
}

export function autoAt(t: number): St {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const alpha = alphaAuto(c);
  const br = brewAt(c - 5.3, P_END);
  const capOn = c >= 0.5 && c < 17.2 + FALL_T - 0.2;
  const capOp = c < 1 ? clamp((c - 0.5) / 0.5, 0, 1) : 1;
  const capY = c < 1 ? 2.6 : c < 2 ? 2.6 - 0.8 * S(c - 1) : c < 17.2 ? 1.8 : Math.max(Y_BIN, 1.8 - 3 * (c - 17.2) * (c - 17.2));
  const capPierced = c >= T_PIERCE;
  const binOn = c >= 17.2 + FALL_T - 0.2 && c < 20;
  const binOp = c < 18.5 ? 1 : clamp(1 - (c - 18.5) / 1.5, 0, 1);
  const tabs = c < 17 ? 0 : c < 17.2 ? (c - 17) / 0.2 : c < 17.9 ? 1 : c < 18.2 ? 1 - (c - 17.9) / 0.3 : 0;
  const tankY = c < 5.3 ? TANK_FULL : c < 5.3 + P_END ? br.tankY : c < 18.5 ? TANK_FULL - TANK_DROP : TANK_FULL - TANK_DROP + (TANK_DROP * (c - 18.5)) / 1.5;
  const btn = c >= 5 && c < 5.3 ? Math.sin((Math.PI * (c - 5)) / 0.3) : 0;
  const hand = c >= 1 && c < 2 ? 3 : c >= 2.5 && c < 4.5 ? 1 : c >= 5 && c < 5.3 ? 4 : c >= 15 && c < 17 ? 2 : 0;
  const capTorn = br.torn && capOn;
  return {
    alpha,
    capOn,
    capY,
    capOp,
    capPierced,
    capTorn,
    tornRelax: capTorn ? S(clamp(alpha / 15, 0, 1)) : 0,
    bf: capOn ? br.bf : 0,
    binOn,
    binOp,
    binTorn: true,
    tabs,
    pump: br.pump,
    pumpAng: br.ang,
    wScale: br.wScale,
    wD: br.wD,
    cOn: br.cOn,
    cFront: br.cFront,
    cTail: br.cTail,
    cupOn: br.cupOn && c < 18.5,
    cupY: br.cupY,
    tankY,
    btn,
    hand,
    capLabel: !capOn ? '없음' : c < T_PIERCE ? '새것' : c < 13.5 ? '뚫림' : '씀',
    now: nowAuto(c)
  };
}

// ───────────── 조작 중 상태 기계 ─────────────
export type CapState = 'none' | 'enter' | 'new' | 'pierced' | 'brew' | 'spent' | 'fall';
export const A_PRESS = -2.5;
export const BTN_T = 0.5;
export const LEVER_SPEED = 60;

export class Brewer {
  alpha = A_OPEN;
  target = A_OPEN;
  cs: CapState = 'none';
  /** enter: 들어온 뒤 초 */
  aT = 0;
  /** 단추를 누른 뒤 초(−1 이면 안 누름) */
  btnT = -1;
  /** 펌프를 켠 뒤 초(−1 이면 아직) */
  p = -1;
  pEnd = P_END;
  capTorn = false;
  /** 떨어뜨리기를 시작한 뒤 초(−1 이면 없음) */
  fT = -1;
  binOn = false;
  binTorn = false;
  tankY = TANK_FULL;
  cupOn = false;
  cupY = CUP_Y0;
  handT = 0;
  handDir = 0;
  now = '';
  /** 마지막 p 로 만든 끓임 결과를 새 컵까지 붙들어 둔다 */
  private cup = brewAt(-1, P_END);

  /** 자동 상태 한 장면에서 조작을 이어 받는다 */
  static from(t: number, lever: number): Brewer {
    const b = new Brewer();
    const c = ((t % PERIOD) + PERIOD) % PERIOD;
    const st = autoAt(t);
    b.alpha = st.alpha;
    b.target = alphaOfV(lever);
    b.binOn = st.binOn && st.binOp > 0.5;
    b.binTorn = true;
    b.tankY = st.tankY;
    b.capTorn = st.capTorn;
    b.pEnd = P_END;
    b.p = c >= 5.3 && c < 18.5 ? c - 5.3 : -1;
    if (c < 0.5) b.cs = 'none';
    else if (c < 2) {
      b.cs = 'enter';
      b.aT = c - 0.5;
    } else if (c < T_PIERCE) b.cs = 'new';
    else if (c < 5.3) {
      b.cs = 'pierced';
      b.btnT = c >= 5 ? c - 5 : -1;
    } else if (c < 5.3 + P_END) b.cs = 'brew';
    else if (c < 17) b.cs = 'spent';
    else if (c < 17.2 + FALL_T - 0.2) {
      b.cs = 'fall';
      b.fT = c - 17;
    } else {
      b.cs = 'none';
      b.fT = c - 17;
    }
    b.cupOn = st.cupOn;
    b.cupY = st.cupY;
    return b;
  }

  private lowLimit(): number {
    return this.cs === 'enter' || this.cs === 'fall' || (this.cs === 'none' && this.fT >= 0) ? A_LOCK : -99;
  }

  setTarget(lever: number, instant: boolean): void {
    this.target = alphaOfV(lever);
    if (instant) this.step(0, true);
  }

  /** dt 초가 흐른다. instant 면 시간이 흐르지 않아도(정지 중에도) 사건을 바로 끝까지 처리한다 */
  step(dt: number, instant = false): void {
    const prev = this.alpha;
    const goal = Math.max(this.target, this.lowLimit());
    if (instant) this.alpha = goal;
    else {
      const d = clamp(goal - this.alpha, -LEVER_SPEED * dt, LEVER_SPEED * dt);
      this.alpha += d;
    }
    const dA = this.alpha - prev;
    if (Math.abs(dA) > 1e-9) {
      this.handDir = dA < 0 ? 1 : 2;
      this.handT = 0.2;
    } else this.handT = Math.max(0, this.handT - dt);

    // 캡슐이 없는데 손잡이를 활짝 열면 새 캡슐이 들어온다
    if (this.cs === 'none' && this.fT < 0 && this.alpha >= 85) {
      this.cs = 'enter';
      this.aT = instant ? 1.5 : 0;
      this.p = -1;
      this.capTorn = false;
      this.cupOn = false;
    }
    // 캡슐 들어옴
    if (this.cs === 'enter') {
      this.aT = instant ? 1.5 : this.aT + dt;
      if (this.aT >= 1.5) this.cs = 'new';
    }
    if (this.cs === 'new' && this.alpha < A_PIERCE) this.cs = 'pierced';
    // 단추
    if (this.cs === 'pierced') {
      if (this.alpha > 0) this.btnT = -1;
      else if (this.alpha <= A_PRESS) {
        if (this.btnT < 0) this.btnT = 0;
        this.btnT += instant ? BTN_T : dt;
        if (this.btnT >= BTN_T) {
          this.cs = 'brew';
          this.p = 0;
          this.pEnd = P_END;
          this.btnT = -1;
          this.capTorn = false;
          this.cupOn = false;
          this.cupY = CUP_Y0;
        }
      } else this.btnT = -1;
    }
    // 끓임
    if (this.cs === 'brew') {
      if (!instant) this.p += dt;
      if (this.alpha > 0) {
        this.pEnd = Math.max(0, this.p);
        this.cs = 'spent';
        // 정지 중에 손잡이를 올렸으면 흐름이 사라지는 끝(물 0.2초, 꼭지 속 커피가 다 빠질 때)까지 바로 간다
        if (instant) this.p = this.pEnd + 0.25 + V_NOZZLE / FLOW_SPEED;
      } else if (this.p >= P_END) {
        this.pEnd = P_END;
        this.cs = 'spent';
      }
    } else if (this.p >= 0 && !instant) this.p += dt;
    // 떨어뜨리기 시작
    if (this.cs === 'spent' && this.alpha >= 88) {
      this.cs = 'fall';
      this.fT = 0;
      this.binOn = false;
    }
    if (this.fT >= 0) {
      this.fT = instant ? 3.5 : this.fT + dt;
      if (this.cs === 'fall' && this.fT >= FALL_T) {
        this.cs = 'none';
        this.binOn = true;
        this.binTorn = this.capTorn;
      }
      if (this.cs === 'none' && this.fT >= 1.0) {
        // 새 캡슐과 새 컵
        this.cs = 'enter';
        this.aT = instant ? 1.5 : this.fT - 1.0;
        this.p = -1;
        this.capTorn = false;
        this.cupOn = false;
        if (this.aT >= 1.5) this.cs = 'new';
      }
      if (this.fT >= 1.2 && this.cs !== 'none' && this.cs !== 'fall') this.fT = -1;
    }
    // 끓임 결과
    const br = brewAt(this.p, this.pEnd);
    this.cup = br;
    if (br.cupOn) {
      this.cupOn = true;
      this.cupY = br.cupY;
    }
    // 물통
    if (this.p >= 0) this.tankY = br.tankY;
    else this.tankY = Math.min(TANK_FULL, this.tankY + (instant ? 1 : (TANK_DROP * dt) / 1.5));
    if (br.torn) this.capTorn = true;
    this.now = this.nowText();
  }

  private nowText(): string {
    // 잠금에 걸려 손잡이가 목표까지 못 내려가면 까닭을 알린다
    const held = this.target < this.lowLimit() - 0.5 && this.alpha <= this.lowLimit() + 0.5;
    switch (this.cs) {
      case 'none':
        if (held) return '쓴 캡슐이 떨어지고 새 캡슐이 들어올 때까지 손잡이가 멈춰 기다려요';
        return this.fT >= 0 ? '쓴 캡슐이 통으로 떨어졌어요' : '캡슐이 없어요';
      case 'enter':
        return held ? '캡슐이 받침 턱에 놓일 때까지 손잡이가 멈춰 기다려요' : '캡슐을 넣어요';
      case 'fall':
        if (held) return '쓴 캡슐이 떨어지는 동안은 손잡이가 멈춰 기다려요';
        return '쓴 캡슐이 통으로 떨어져요';
      case 'new':
        return '손잡이를 내리면 캡슐을 뚫어요';
      case 'pierced':
        return this.alpha <= A_PRESS ? '꺾임 고리로 잠겼어요' : '칼날이 캡슐을 뚫었어요';
      case 'brew':
        return this.p < 1 ? '펌프가 뜨거운 물을 밀어 넣어요' : '은박이 찢어져 커피가 나와요';
      case 'spent':
        return this.pEnd < P_END - 0.01 ? '손잡이를 올려 펌프가 멈췄어요' : '커피가 다 나왔어요';
      default:
        return '쓴 캡슐이 통으로 떨어져요';
    }
  }

  snapshot(): St {
    const a = this.alpha;
    const br = this.cup;
    const brewOn = this.cs === 'brew';
    const capVis = this.cs !== 'none' && this.cs !== 'fall' ? true : this.cs === 'fall' && this.fT < FALL_T;
    let capY = 1.8;
    let capOp = 1;
    if (this.cs === 'enter') {
      capOp = clamp(this.aT / 0.5, 0, 1);
      capY = this.aT < 0.5 ? 2.6 : 2.6 - 0.8 * S(this.aT - 0.5);
    } else if (this.cs === 'fall') capY = this.fT < 0.2 ? 1.8 : Math.max(Y_BIN, 1.8 - 3 * (this.fT - 0.2) * (this.fT - 0.2));
    const fT = this.fT;
    const tabs = fT < 0 ? 0 : fT < 0.2 ? fT / 0.2 : fT < 0.9 ? 1 : fT < 1.2 ? 1 - (fT - 0.9) / 0.3 : 0;
    const pierced = this.cs === 'pierced' || this.cs === 'brew' || this.cs === 'spent' || this.cs === 'fall';
    const btn = this.btnT >= 0 ? Math.sin((Math.PI * clamp(this.btnT / BTN_T, 0, 1))) : 0;
    let hand = this.handT > 0 ? this.handDir : 0;
    if (this.cs === 'enter' && this.aT >= 0.5) hand = 3;
    if (this.btnT >= 0) hand = 4;
    const pumping = this.p >= 0 && brewOn;
    return {
      alpha: a,
      capOn: capVis,
      capY,
      capOp,
      capPierced: pierced,
      capTorn: this.capTorn && (this.cs === 'brew' || this.cs === 'spent' || this.cs === 'fall'),
      tornRelax: this.capTorn ? S(clamp(a / 15, 0, 1)) : 0,
      bf: this.cs === 'brew' || this.cs === 'spent' ? br.bf : 0,
      binOn: this.binOn,
      binOp: 1,
      binTorn: this.binTorn,
      tabs,
      pump: pumping,
      pumpAng: this.p >= 0 ? br.ang : 0,
      wScale: this.p >= 0 ? br.wScale : 0,
      wD: br.wD,
      cOn: this.p >= 0 && br.cOn,
      cFront: br.cFront,
      cTail: br.cTail,
      cupOn: this.cupOn,
      cupY: this.cupY,
      tankY: this.tankY,
      btn,
      hand,
      capLabel: this.cs === 'none' || this.cs === 'fall' && fT >= FALL_T ? '없음' : this.cs === 'enter' || this.cs === 'new' ? '새것' : this.cs === 'pierced' || this.cs === 'brew' ? '뚫림' : '씀',
      now: this.now
    };
  }
}
