// 029 눌러 넣고 눌러 빼는 카드 칸 — 시각만의 닫힌 식(주기 10초), 하트 홈의 길과 바닥 표, 레버·판 용수철 계산.
// 설계표 docs/modern100-sheets/029.md · 이 파일은 three 를 쓰지 않는 순수 계산이다.
// 밀대 좌표 (u, w): 세계 x = 0.50 + s + u, 세계 z = 0.55 + w. 홈은 밀대에, 핀은 레버(본체의 축에서 도는 철사)에 있다.
// 길 G(홈 가운데)와 길 P(핀의 중심)는 B·C·D 세 점만 0.010 다르다. 둘을 섞지 않는다.

export type V2 = [number, number];

export const T = 10;
export const RG = 0.065; // 홈 반너비
export const RP = 0.055; // 핀 반지름
export const DELTA = 0.055; // 턱 높이(= 핀 반지름)
export const R_LEVER = 1.35;
export const PIVOT_X = 1.85;
export const PIVOT_Z = 0.55;
export const S_FULL = 1.0234;

/** 홈 가운데 길 G (닫힌 길, 모두 곧은 구간) */
export const G: V2[] = [
  [0, 0], // A
  [-0.52, -0.3], // S1a
  [-0.8, -0.36], // S1b
  [-1.0, -0.19], // B
  [-0.7, 0], // C
  [-1.0, 0.16], // D
  [-0.74, 0.22], // S2b
  [-0.28, 0.28] // S2a
];
/** 핀의 길 P: G 와 같고 B′ C′ D′ 세 점만 바깥으로 0.010 */
export const P: V2[] = [
  [0, 0],
  [-0.52, -0.3],
  [-0.8, -0.36],
  [-1.01, -0.19],
  [-0.69, 0],
  [-1.01, 0.16],
  [-0.74, 0.22],
  [-0.28, 0.28]
];
export const NV = G.length;

/** 부드러운 걸음 S(x) = x²(3 − 2x), x 는 0~1 로 자른다 */
export const S = (x: number): number => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

/** 벽 선: G 를 d 만큼 바깥(+) 또는 안(−)으로 옮긴 닫힌 선. 설계표의 함수 그대로 */
export function offsetLoop(pts: V2[], d: number, n = 16): V2[] {
  const N = pts.length;
  let area = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % N]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sg = area > 0 ? 1 : -1;
  const out: V2[] = [];
  for (let i = 0; i < N; i++) {
    const p = pts[(i + N - 1) % N]!;
    const v = pts[i]!;
    const q = pts[(i + 1) % N]!;
    const ax = v[0] - p[0];
    const ay = v[1] - p[1];
    const bx = q[0] - v[0];
    const by = q[1] - v[1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    const n1 = [(sg * ay) / la, (-sg * ax) / la];
    const n2 = [(sg * by) / lb, (-sg * bx) / lb];
    if (sg * (ax * by - ay * bx) * d > 0) {
      // 둥근 모서리
      const a1 = Math.atan2(n1[1]! * d, n1[0]! * d);
      let da = Math.atan2(n2[1]! * d, n2[0]! * d) - a1;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      for (let k = 0; k <= n; k++) {
        const a = a1 + (da * k) / n;
        out.push([v[0] + Math.abs(d) * Math.cos(a), v[1] + Math.abs(d) * Math.sin(a)]);
      }
    } else {
      // 뾰족한 모서리
      const k = d / (1 + n1[0]! * n2[0]! + n1[1]! * n2[1]!);
      out.push([v[0] + k * (n1[0]! + n2[0]!), v[1] + k * (n1[1]! + n2[1]!)]);
    }
  }
  return out;
}

// ───────────── 구간 표 ─────────────
interface Seg {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  len: number;
}
function segsOf(pts: V2[]): Seg[] {
  const out: Seg[] = [];
  for (let i = 0; i < NV; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % NV]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    out.push({ x0: a[0], y0: a[1], dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, len: l });
  }
  return out;
}
export const GS = segsOf(G);
export const PS = segsOf(P);
/** P 위 꼭짓점까지의 거리(0 ~ L, 마지막은 한 바퀴) */
export const PC: number[] = (() => {
  const c = [0];
  for (const s of PS) c.push(c[c.length - 1]! + s.len);
  return c;
})();
export const L = PC[NV]!;
export const QB = PC[3]!;
export const QC = PC[4]!;
export const QD = PC[5]!;
export const QE = L;

/** 바닥 높이 h(구간, 구간 시작점에서 G 선을 따라 잰 거리 q). 높이가 0 인 바닥이 가장 낮은 곳(밀대 몸통 윗면) */
export function stepH(seg: number, q: number): number {
  switch (seg) {
    case 0:
      return q <= 0.12 ? 0 : q >= 0.56 ? 0.165 : (0.165 * (q - 0.12)) / 0.44;
    case 1:
      return 0.165;
    case 2:
      return q < 0.1425 ? 0.165 : 0.11;
    case 3:
      return q < 0.19 ? 0.11 : 0.055;
    case 4:
      return q < 0.15 ? 0.055 : 0;
    case 5:
      return 0;
    case 6:
      return q <= 0.03 ? 0 : q >= 0.43 ? 0.055 : (0.055 * (q - 0.03)) / 0.4;
    default:
      return q < 0.236 ? 0.055 : 0;
  }
}
/** 턱의 위치: [구간, q, 위쪽 높이] */
export const STEPS: [number, number, number][] = [
  [2, 0.1425, 0.165],
  [3, 0.19, 0.11],
  [4, 0.15, 0.055],
  [7, 0.236, 0.055]
];
export const MARK_LEN = 0.022;

const wrapQ = (Q: number): number => ((Q % L) + L) % L;
function segOfQ(Qw: number): number {
  let i = 0;
  while (i < NV - 1 && PC[i + 1]! <= Qw) i++;
  return i;
}

/** 길 P 위 거리 Q 의 점 (u, w) */
export function pinAt(Q: number, out: V2): void {
  const Qw = wrapQ(Q);
  const i = segOfQ(Qw);
  const s = PS[i]!;
  const d = Qw - PC[i]!;
  out[0] = s.x0 + s.dx * d;
  out[1] = s.y0 + s.dy * d;
}

const _pt: V2 = [0, 0];
/** floorQ(Q): P 위의 점을 그 구간의 G 선에 내린 발까지의 거리 q 로 읽은 바닥 높이 */
export function floorQ(Q: number): number {
  const Qw = wrapQ(Q);
  const i = segOfQ(Qw);
  pinAt(Qw, _pt);
  const g = GS[i]!;
  let q = (_pt[0] - g.x0) * g.dx + (_pt[1] - g.y0) * g.dy;
  if (q < 0) q = 0;
  else if (q > g.len) q = g.len;
  return stepH(i, q);
}

/** 공 끝의 높이 tip(Q) 표(Q 0.001 간격). 움직일 때는 두 값 사이를 곧게 잇는다 */
const TIP_N = Math.round(L / 0.001);
const TIP_DQ = L / TIP_N;
const TIP_TAB: Float64Array = (() => {
  const tab = new Float64Array(TIP_N + 1);
  const nx = Math.round(RP / 0.001);
  for (let k = 0; k <= TIP_N; k++) {
    const Q = k * TIP_DQ;
    let best = -1;
    for (let j = -nx; j <= nx; j++) {
      const x = (j * RP) / nx;
      const v = floorQ(Q + x) + Math.sqrt(Math.max(0, RP * RP - x * x));
      if (v > best) best = v;
    }
    tab[k] = best - RP;
  }
  tab[TIP_N] = tab[0]!;
  return tab;
})();
export function tipOf(Q: number): number {
  const f = wrapQ(Q) / TIP_DQ;
  const k = Math.min(TIP_N - 1, Math.floor(f));
  const a = f - k;
  return TIP_TAB[k]! * (1 - a) + TIP_TAB[k + 1]! * a;
}

/** 턱을 내려서는 Q (P 위에서 floorQ 가 가장 크게 떨어지는 곳) */
export const STEP_Q: number[] = (() => {
  const out: number[] = [];
  const n = 60000;
  let prev = floorQ(0);
  for (let k = 1; k <= n; k++) {
    const Q = (k * L) / n;
    const h = floorQ(Q);
    if (prev - h > 0.04) out.push(Q);
    prev = h;
  }
  return out;
})();

// ───────────── 밀대의 자리 ─────────────
/** 핀의 (u, w) → 밀대가 들어간 양 s */
export function sOf(u: number, w: number): number {
  return R_LEVER - Math.sqrt(R_LEVER * R_LEVER - w * w) - u;
}
/** 레버의 각 ψ (rotation.y = +ψ) */
export function psiOf(w: number): number {
  return Math.asin(w / R_LEVER);
}

// ───────────── 구동 ─────────────
export function qOf(p: number): number {
  if (p < 1) return 0;
  if (p < 3.4) return QB * S((p - 1) / 2.4);
  if (p < 3.8) return QB;
  if (p < 4.6) return QB + (QC - QB) * S((p - 3.8) / 0.8);
  if (p < 6.2) return QC;
  if (p < 7.2) return QC + (QD - QC) * S(p - 6.2);
  if (p < 7.5) return QD;
  if (p < 8.7) return QD + (QE - QD) * S((p - 7.5) / 1.2);
  return QE;
}

export interface Drive {
  p: number;
  Q: number;
  u: number;
  w: number;
  s: number;
  psi: number;
  tip: number;
  /** 손이 누르는 중(화살표) */
  hand: boolean;
  /** 되밀림 용수철이 미는 중(화살표) */
  spring: boolean;
  /** 0 ~ 8: notes 의 「지금」 문장 번호 */
  phase: number;
  /** 핀이 내려선 턱의 수(0 ~ 4) */
  steps: number;
}
export const newDrive = (): Drive => ({ p: 0, Q: 0, u: 0, w: 0, s: 0, psi: 0, tip: 0, hand: false, spring: false, phase: 0, steps: 0 });

const _uw: V2 = [0, 0];
export function drive(t: number, D: Drive): void {
  const p = ((t % T) + T) % T;
  const Q = qOf(p);
  pinAt(Q, _uw);
  D.p = p;
  D.Q = Q;
  D.u = _uw[0];
  D.w = _uw[1];
  D.s = sOf(D.u, D.w);
  D.psi = psiOf(D.w);
  D.tip = tipOf(Q);
  D.hand = (p >= 0.7 && p < 3.8) || (p >= 5.9 && p < 7.5);
  D.spring = (p >= 3.8 && p < 5.9) || (p >= 7.5 && p < 8.7);
  D.phase = p < 1 ? 0 : p < 3.4 ? 1 : p < 3.8 ? 2 : p < 4.6 ? 3 : p < 6.2 ? 4 : p < 7.2 ? 5 : p < 7.5 ? 6 : p < 8.7 ? 7 : 8;
  let n = 0;
  if (p < 8.7) for (const q of STEP_Q) if (Q > q) n++;
  D.steps = n;
}

export const PHASE_TEXT = [
  '카드가 나와 있음',
  '첫 번째로 누르는 중',
  '끝까지 누름',
  '손을 놓아 조금 되밀려 나옴',
  '오목한 자리에 걸림',
  '두 번째로 누르는 중',
  '다시 끝까지 누름',
  '용수철이 카드를 밀어냄',
  '카드가 나와 있음'
];

// ───────────── 조작: 손으로 밀어 넣고 떼기 ─────────────
// 상태는 핀이 길 P 위에서 간 거리 Q 하나. 손이 미는 깊이 h 는 밀대가 들어간 양 s 의 아래 한계(s ≥ h),
// 되밀림 용수철은 s 를 줄이는 쪽으로 핀을 민다. 핀은 한 길 위를 앞으로는 얼마든지, 뒤로는 마지막으로 내려선 턱의 벽까지만 간다.
/** 길 위 거리 Q 에서 밀대가 들어간 양 */
export function sAtQ(Q: number): number {
  pinAt(Q, _pt);
  return sOf(_pt[0], _pt[1]);
}
/** 손이 밀 수 있는 가장 깊은 곳(= B 에서의 s). 조작 100% */
export const S_PUSH = sAtQ(QB);
/** 턱의 벽에 공이 닿는 Q(턱을 내려선 공은 이보다 뒤로 못 간다) */
export const WALL_Q: number[] = STEP_Q.map((q) => q + RP);
/** Q 에서 뒤로 갈 수 있는 가장 먼 곳 */
export function lowQ(Q: number): number {
  let lo = 0;
  for (const w of WALL_Q) if (Q >= w - 1e-9) lo = w;
  return lo;
}
function nextVertex(Q: number): number {
  for (let k = 1; k <= NV; k++) if (PC[k]! > Q + 1e-9) return PC[k]!;
  return L;
}
function prevVertex(Q: number): number {
  for (let k = NV - 1; k >= 0; k--) if (PC[k]! < Q - 1e-9) return PC[k]!;
  return 0;
}
const E_DIR = 1e-5;
const DQ_STEP = 0.002;
/** s 를 줄이는 방향(+1 앞, −1 뒤, 0 없음). 앞이 줄이면 앞을 먼저 */
function downDir(Q: number, s0: number): number {
  if (Q < L - 1e-9 && sAtQ(Q + E_DIR) < s0 - 1e-12) return 1;
  if (Q - lowQ(Q) > 1e-9 && sAtQ(Q - E_DIR) < s0 - 1e-12) return -1;
  return 0;
}
/** s 를 늘리는 방향 */
function upDir(Q: number, s0: number): number {
  if (Q < L - 1e-9 && sAtQ(Q + E_DIR) > s0 + 1e-12) return 1;
  if (Q - lowQ(Q) > 1e-9 && sAtQ(Q - E_DIR) > s0 + 1e-12) return -1;
  return 0;
}
/** 한 걸음 뒤(또는 앞)의 Q. 꼭짓점과 벽에는 정확히 멈춘다 */
function stepQ(Q: number, dir: number, maxd: number): number {
  const d = Math.min(maxd, DQ_STEP);
  let Q2 = Q + dir * d;
  if (dir > 0) {
    const v = nextVertex(Q);
    if (v - Q <= d + 1e-12) Q2 = v;
  } else {
    const v = prevVertex(Q);
    if (Q - v <= d + 1e-12) Q2 = v;
    const lo = lowQ(Q);
    if (Q2 < lo) Q2 = lo;
  }
  return Q2;
}
function bisectS(Qa: number, Qb: number, h: number): number {
  let a = Qa;
  let b = Qb;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if ((sAtQ(m) - h) * (sAtQ(a) - h) > 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export interface Rest {
  Q: number;
  /** 아직 가는 중(거리가 모자라 멈추지 못함) */
  moving: boolean;
  /** 마지막으로 간 방향 */
  dir: number;
}
/** 손이 h 에서 받치고 있을 때, 용수철이 핀을 dist 만큼 밀어 갔을 때의 자리 */
export function relax(Q0: number, h: number, dist: number): Rest {
  let Q = Q0;
  let rem = dist;
  let last = 0;
  for (let g = 0; g < 30000; g++) {
    const s0 = sAtQ(Q);
    if (s0 <= h + 1e-9) return { Q, moving: false, dir: last };
    const dir = downDir(Q, s0);
    if (dir === 0) return { Q, moving: false, dir: last };
    if (rem <= 1e-12) return { Q, moving: true, dir };
    const Q2 = stepQ(Q, dir, rem);
    rem -= Math.abs(Q2 - Q);
    last = dir;
    if (sAtQ(Q2) < h - 1e-9) return { Q: bisectS(Q, Q2, h), moving: false, dir };
    Q = Q2;
    if (Q >= L - 1e-9) return { Q: 0, moving: false, dir };
  }
  return { Q, moving: false, dir: last };
}
/** 손이 깊이 h 까지 밀었을 때 핀의 자리(막히면 막힌 곳에서 멈춤) */
export function pushTo(Q0: number, h: number): number {
  let Q = Q0;
  for (let g = 0; g < 30000; g++) {
    const s0 = sAtQ(Q);
    if (s0 >= h - 1e-9) return Q;
    const dir = upDir(Q, s0);
    if (dir === 0) return Q;
    const Q2 = stepQ(Q, dir, DQ_STEP);
    if (sAtQ(Q2) >= h) return bisectS(Q, Q2, h);
    Q = Q2;
  }
  return Q;
}
/** 자동 움직임에서 Q 에 처음 닿는 시각 p(손을 놓고 자동으로 돌아갈 때 이어 받는 자리) */
export function pOfQ(Q: number): number {
  if (Q <= 1e-9) return 0;
  let lo = 1;
  let hi = 8.7;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (qOf(m) >= Q - 1e-12) hi = m;
    else lo = m;
  }
  return hi;
}
/** 핀이 있는 길의 이름 */
export function wayOf(Q: number): string {
  if (Q <= 1e-6) return '출발 자리(들어가는 길의 시작)';
  if (Math.abs(Q - QC) < 1e-6) return '오목한 자리(걸림 자리)';
  if (Q < QB - 1e-6) return '들어가는 길';
  if (Math.abs(Q - QB) < 1e-6) return '가장 깊은 모퉁이(B)';
  if (Q < QC) return '오목한 자리로 가는 길';
  if (Q < QD - 1e-6) return '두 번째로 미는 길';
  if (Math.abs(Q - QD) < 1e-6) return '두 번째로 가장 깊은 모퉁이(D)';
  return '나오는 길';
}

// ───────────── 누름 판 용수철 ─────────────
export const LEAF_X0 = 1.89;
export const LEAF_Y0 = 1.15;
export const LEAF_LEN = 0.5;
export const LEAF_N = 40;
export const LEAF_A0 = (40 * Math.PI) / 180;
/** 레버 그룹의 높이 */
export const leverY = (tip: number): number => 0.44 + tip + 0.36;
/** 판의 각(고정 끝에서 ξ 만큼 간 곳, 수평에서 아래로) */
export const leafAngle = (xi: number, th: number): number => LEAF_A0 - th * (2 * xi - xi * xi);

/** 판의 중심선 점 41 개(x, y)를 xs, ys 에. 각은 구간 가운데 값 */
export function leafPoints(th: number, xs: number[], ys: number[]): void {
  const ds = LEAF_LEN / LEAF_N;
  let x = LEAF_X0;
  let y = LEAF_Y0;
  xs[0] = x;
  ys[0] = y;
  for (let k = 1; k <= LEAF_N; k++) {
    const a = leafAngle((k - 0.5) / LEAF_N, th);
    x -= ds * Math.cos(a);
    y -= ds * Math.sin(a);
    xs[k] = x;
    ys[k] = y;
  }
}
function leafEndY(th: number): number {
  const ds = LEAF_LEN / LEAF_N;
  let y = LEAF_Y0;
  for (let k = 1; k <= LEAF_N; k++) y -= ds * Math.sin(leafAngle((k - 0.5) / LEAF_N, th));
  return y;
}
/** 판의 끝이 레버 막대 윗면에 닿는 휨 θ(rad): 이분법 40 번 */
export function leafTheta(tip: number): number {
  const target = leverY(tip) + 0.035 + 0.03;
  let lo = -0.2;
  let hi = 1.2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (leafEndY(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ───────────── 바닥 조각 ─────────────
export interface Piece {
  seg: number;
  q0: number;
  q1: number;
  h0: number;
  h1: number;
  /** 0 이면 파란 바닥, 1~4 면 그 턱 바로 앞의 빨간 조각 */
  mark: number;
}
export function buildPieces(): Piece[] {
  const out: Piece[] = [];
  const add = (seg: number, q0: number, q1: number, h0: number, h1: number, mark = 0): void => {
    out.push({ seg, q0, q1, h0, h1, mark });
  };
  const l = GS.map((s) => s.len);
  add(0, 0.12, 0.56, 0, 0.165);
  add(0, 0.56, l[0]!, 0.165, 0.165);
  add(1, 0, l[1]!, 0.165, 0.165);
  const m1 = 0.1425;
  add(2, 0, m1 - MARK_LEN, 0.165, 0.165);
  add(2, m1 - MARK_LEN, m1, 0.165, 0.165, 1);
  add(2, m1, l[2]!, 0.11, 0.11);
  const m2 = 0.19;
  add(3, 0, m2 - MARK_LEN, 0.11, 0.11);
  add(3, m2 - MARK_LEN, m2, 0.11, 0.11, 2);
  add(3, m2, l[3]!, 0.055, 0.055);
  const m3 = 0.15;
  add(4, 0, m3 - MARK_LEN, 0.055, 0.055);
  add(4, m3 - MARK_LEN, m3, 0.055, 0.055, 3);
  add(6, 0.03, 0.43, 0, 0.055);
  add(6, 0.43, l[6]!, 0.055, 0.055);
  const m4 = 0.236;
  add(7, 0, m4 - MARK_LEN, 0.055, 0.055);
  add(7, m4 - MARK_LEN, m4, 0.055, 0.055, 4);
  return out;
}
/**
 * 꼭짓점 원판: [꼭짓점 번호, 높이]. 두 조각이 꺾이는 바깥쪽의 빈 쐐기를 메운다.
 * 들어오는 조각의 끝선 앞쪽 반원만 만든다(원판 전체를 만들면 비탈 끝 위로 둥글게 불룩 튀어나와 핀이 0.01 박힌다).
 */
export const DISCS: [number, number][] = [
  [1, 0.165],
  [2, 0.165],
  [3, 0.11],
  [4, 0.055],
  [7, 0.055]
];
/** 높이 → 색(0 은 밀대 몸통 색) */
export const FLOOR_COLORS: [number, number][] = [
  [0, 0x1f4f7a],
  [0.055, 0x2f78ad],
  [0.11, 0x58a6d6],
  [0.165, 0x9ad0ee]
];
