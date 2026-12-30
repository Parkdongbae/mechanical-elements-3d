// 185 돌 깨는 턱 분쇄기 — 식(three 없음). 설계표 docs/modern100-sheets/185.md
// 두 밀판식(블레이크형): 편심 축 → 연결봉이 오르내림 → 두 밀판이 펴짐 → 움직이는 턱의 아래가 고정 턱으로.
// 옆모습 평면 (x 오른쪽 = 고정 턱, y 높이). 1칸 = 1m. 상 Φ: 정수 = 턱이 가장 닫힘, 정수 + 0.5 = 가장 벌어짐.
export type P2 = [number, number];
export type P3 = [number, number, number];
export const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const smooth = (x: number): number => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

export const T = 4; // 편심 축 한 바퀴(초)

// ───────────── 기구 치수 ─────────────
export const E: P2 = [-0.2, 1.9]; // 편심 축(큰 축) 중심
export const ECC = 0.07; // 치우친 거리
export const PIV: P2 = [0.24, 1.86]; // 움직이는 턱을 매단 축
export const R: P2 = [-0.787, 0.98]; // 뒤 밀판이 기대는 자리(고정)
export const L2 = 0.5; // 뒤 밀판
export const PIT_H = 1.05; // 연결봉: 편심 원판 중심 → 아래 두 자리의 높이
export const PIT_W = 0.09; // 연결봉: 두 자리의 옆 거리(반)
export const J0: P2 = [0.46, 0.98]; // 턱 뒤 밀판 자리(가장 닫혔을 때)
export const NIP = 22; // 가장 닫혔을 때 움직이는 턱 면의 기울기(도)
export const F0: P2 = [0.83, 0.8]; // 움직이는 턱 면의 아래 끝(가장 닫혔을 때)
export const FACE_TOP = 1.74;
export const FIX_X = 0.95; // 고정 턱 면
export const EXIT_Y = 0.8; // 배출구 높이

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
export const rot = (p: P2, a: number): P2 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];

/** 두 원의 만나는 점(a→b 의 왼쪽이면 side +1) */
function meet(a: P2, ra: number, b: P2, rb: number, side: number): P2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const m = (d * d + ra * ra - rb * rb) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - m * m)) * side;
  return [a[0] + (dx * m - dy * h) / d, a[1] + (dy * m + dx * h) / d];
}

const RHO = Math.hypot(PIT_W, PIT_H);
const RJ = Math.hypot(J0[0] - PIV[0], J0[1] - PIV[1]);
const A_J0 = Math.atan2(J0[1] - PIV[1], J0[0] - PIV[0]);
const A_B1 = Math.atan2(-PIT_H, -PIT_W);

export interface Mech {
  phi: number; // 편심 축 각(라디안)
  c: P2; // 편심 원판 중심
  pit: number; // 연결봉 기울기(라디안, 0 = 곧게 매달림)
  b1: P2; // 연결봉 뒤 자리
  b2: P2; // 연결봉 앞 자리
  j: P2; // 턱의 밀판 자리
  jaw: number; // 턱 각(라디안, 0 = 가장 닫힘, 음수 = 벌어짐)
  a1: number; // 앞 밀판 각(b2 → j)
  a2: number; // 뒤 밀판 각(R → b1)
}

function solve(phi: number, l1: number): Mech {
  const c: P2 = [E[0] + ECC * Math.cos(phi), E[1] + ECC * Math.sin(phi)];
  const b1 = meet(c, RHO, R, L2, 1);
  const pit = Math.atan2(b1[1] - c[1], b1[0] - c[0]) - A_B1;
  const o = rot([PIT_W, -PIT_H], pit);
  const b2: P2 = [c[0] + o[0], c[1] + o[1]];
  const j = meet(b2, l1, PIV, RJ, -1);
  return {
    phi, c, pit, b1, b2, j,
    jaw: Math.atan2(j[1] - PIV[1], j[0] - PIV[0]) - A_J0,
    a1: Math.atan2(j[1] - b2[1], j[0] - b2[0]),
    a2: Math.atan2(b1[1] - R[1], b1[0] - R[0])
  };
}

function best(l1: number, sign: number): { phi: number; v: number } {
  let phi = 0;
  let v = -1e9;
  let lo = 0;
  let step = TAU / 72;
  for (let pass = 0; pass < 4; pass++) {
    const n = pass === 0 ? 72 : 20;
    for (let i = 0; i <= n; i++) {
      const p = lo + i * step;
      const w = sign * solve(p, l1).jaw;
      if (w > v) (v = w), (phi = p);
    }
    lo = phi - step;
    step /= 10;
  }
  return { phi, v: v * sign };
}

/** 앞 밀판 길이: 가장 밀린 때 턱 각이 꼭 0 이 되도록 */
export const L1 = ((): number => {
  let lo = 0.5;
  let hi = 0.62;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (best(m, 1).v > 0) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
})();
const PHI_C = best(L1, 1).phi; // 가장 닫힘
const PHI_O = best(L1, -1).phi; // 가장 벌어짐
export const JAW_OPEN = best(L1, -1).v; // 가장 벌어진 턱 각(음수)
const HALF = mod(PHI_C - PHI_O, TAU); // 닫힘 → 벌어짐까지 도는 각(시계 방향)

/** 상 Φ → 편심 축 각(시계 방향, 고르게 돈다) */
export const phiOf = (ph: number): number => PHI_C - TAU * ph;
/** 가장 벌어지는 상(0.5 언저리) */
export const U_OPEN = HALF / TAU;

export const mech = (ph: number): Mech => solve(phiOf(ph), L1);

/** 턱 각에서 움직이는 턱 면의 한 점과 돌 쪽 법선 */
function face(jaw: number): { f: P2; n: P2 } {
  const o = rot(sub(F0, PIV), jaw);
  return { f: [PIV[0] + o[0], PIV[1] + o[1]], n: rot([Math.cos(NIP * DEG), Math.sin(NIP * DEG)], jaw) };
}

/** 배출구 틈(두 턱 아래 끝 사이) */
export function exitGap(ph: number): number {
  return FIX_X - face(mech(ph).jaw).f[0];
}

// ───────────── 돌 모양(볼록한 점 구름) ─────────────
export interface Rock {
  pts: P3[];
  dim: P3;
}
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 모난 돌: 크기 dim 의 상자에 꼭 맞는 볼록한 점들 */
export function makeRock(seed: number, dim: P3, n = 20): Rock {
  const r = rng(seed);
  const pts: P3[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996 + r() * 0.9;
    const q = Math.sqrt(1 - y * y);
    const sharp = 0.8 + 0.35 * r();
    // 공과 상자의 가운데쯤 되는 모난 덩어리
    const v: P3 = [Math.cos(a) * q, y, Math.sin(a) * q];
    const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
    const k = sharp / (0.45 + 0.55 * m);
    pts.push([v[0] * k, v[1] * k, v[2] * k]);
  }
  for (let ax = 0; ax < 3; ax++) {
    const vs = pts.map((p) => p[ax]!);
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    for (const p of pts) p[ax] = ((p[ax]! - lo) / (hi - lo) - 0.5) * dim[ax]!;
  }
  return { pts, dim };
}
/** 돌을 z 둘레로 a 만큼 돌렸을 때, 방향 (dx, dy) 로 튀어나온 거리 */
export function reach(k: Rock, dx: number, dy: number, a = 0): number {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const ex = dx * c + dy * s; // 방향을 돌의 좌표로
  const ey = -dx * s + dy * c;
  let m = -1e9;
  for (const p of k.pts) m = Math.max(m, p[0] * ex + p[1] * ey);
  return m;
}

/** 돌 가운데가 있을 수 있는 x 범위(높이 y) */
function span(k: Rock, y: number, jaw: number): [number, number] {
  const { f, n } = face(jaw);
  const h = reach(k, -n[0], -n[1]);
  return [f[0] + (h - n[1] * (y - f[1])) / n[0], FIX_X - reach(k, 1, 0)];
}
/** 두 턱 사이에 끼는 높이(더 내려갈 수 없는 자리) */
function wedgeY(k: Rock, jaw: number): number {
  const { f, n } = face(jaw);
  return f[1] + (reach(k, -n[0], -n[1]) - n[0] * (FIX_X - reach(k, 1, 0) - f[0])) / n[1];
}

// ───────────── 돌의 일생 ─────────────
// 큰 돌 k: 받이에서 다가옴 → Φ = k 에 굴러 들어옴 → k + BREAK 에 깨져 조각 넷 → 좁은 곳에 끼었다가 벌어지면 더 내려감 →
// k + 1 + BREAK 에 다시 깨져 자갈 스물 → 틈보다 작으므로 바로 배출구로 떨어짐 → 벨트 → 더미
export const BREAK = 0.6;
export const G = 4; // 느린 그림의 떨어지는 빠르기(칸/초²)
export const LIP: P2 = [0.94, 1.8]; // 받이의 끝
export const SLOPE = 10; // 받이의 기울기(도)
export const FEED = 0.5; // 받이에서 한 바퀴마다 다가오는 거리
const ROLL = 0.2; // 굴러 넘어가는 동안(상)

export const BELT_TOP = 0.42;
export const BELT_V = 0.5; // 칸/초
export const BELT_X0 = 0.62;
export const BELT_X1 = 1.6;
export const HIDE_Y = 0.27;

export const BIG: Rock[] = [makeRock(11, [0.4, 0.38, 0.44], 24), makeRock(27, [0.41, 0.4, 0.42], 24)];
export const BIG_Z = [-0.07, 0.07];
export const BIG_FROM = -1.55; // 큰 돌이 받이의 돌 더미 속에서 나오기 시작하는 나이
export const MID: Rock[] = [
  makeRock(31, [0.24, 0.23, 0.185]), makeRock(47, [0.235, 0.22, 0.18]),
  makeRock(53, [0.245, 0.225, 0.185]), makeRock(64, [0.24, 0.215, 0.18])
];
export const BIT: Rock[] = [
  makeRock(71, [0.105, 0.1, 0.1], 14), makeRock(82, [0.095, 0.105, 0.095], 14),
  makeRock(93, [0.11, 0.09, 0.1], 14), makeRock(104, [0.1, 0.095, 0.105], 14)
];
const MID_Z = [-0.292, -0.097, 0.097, 0.292];
const MID_OFF: P3[] = [[0, -0.1, -0.1], [1, 0.1, -0.1], [0, 0.1, 0.1], [1, -0.1, 0.1]]; // [x 자리 0~1, 높이, z]
const MID_LANE = [0, 1, 3, 2]; // 깨진 자리 → 내려가서 놓이는 z 자리
const BIT_OFF: P3[] = [[0, -0.055, -0.045], [1, -0.055, 0.05], [0, 0.05, 0.045], [1, 0.05, -0.05], [0.5, 0.15, 0]];
export const BITS = MID.length * BIT_OFF.length;

export interface Pose {
  on: boolean;
  x: number;
  y: number;
  z: number;
  r: number; // z 둘레로 구른 각
}
const OFF: Pose = { on: false, x: 0, y: 0, z: 0, r: 0 };

interface Track {
  p0: number;
  dp: number;
  y: number[];
}
/** 상 p0 에서 높이 y0 로 놓은 돌이 떨어지고, 끼고, 턱을 따라 내려가는 높이 표 */
function drop(k: Rock, p0: number, y0: number, v0: number, p1: number, shutTill = -9): Track {
  const dp = 1 / 800;
  const dt = dp * T;
  const ys: number[] = [y0];
  let y = y0;
  let v = v0;
  for (let p = p0 + dp; p <= p1 + dp; p += dp) {
    v -= G * dt;
    let ny = y + v * dt;
    if (y > EXIT_Y) {
      const w = wedgeY(k, p < shutTill ? 0 : mech(p).jaw);
      if (w > EXIT_Y && ny < w) {
        ny = w;
        v = Math.min(0, (ny - y) / dt);
      }
    }
    y = ny;
    ys.push(y);
  }
  return { p0, dp, y: ys };
}
function at(tr: Track, p: number): number {
  const i = clamp((p - tr.p0) / tr.dp, 0, tr.y.length - 1.0001);
  const a = Math.floor(i);
  return tr.y[a]! + (tr.y[a + 1]! - tr.y[a]!) * (i - a);
}

// 받이 위의 큰 돌
const sl = SLOPE * DEG;
const DECK: P2 = [Math.cos(sl), Math.sin(sl)];
const DECK_N: P2 = [-Math.sin(sl), Math.cos(sl)];
const A0 = Math.PI / 2 + sl; // 굴러 넘기 시작할 때 받이 끝에서 본 돌 가운데 방향
const A1 = 174 * DEG;
/** 받이에서 구르는 각: 턱에 들어갈 때 0 */
const ROLL0 = -(A1 - A0);

const bigEnd = BIG.map((k): P2 => {
  const h = reach(k, -Math.cos(A1), -Math.sin(A1), 0);
  return [LIP[0] + h * Math.cos(A1), LIP[1] + h * Math.sin(A1)];
});
const bigTr = BIG.map((k, i) => drop(k, ROLL, bigEnd[i]![1], -0.7, BREAK));
const bigBreakY = bigTr.map((t) => at(t, BREAK));

export function bigPose(variant: number, p: number): Pose {
  const k = BIG[variant]!;
  const z = BIG_Z[variant]!;
  if (p >= BREAK) return OFF;
  if (p < 0) {
    const s = -p * FEED;
    const h = reach(k, -DECK_N[0], -DECK_N[1], ROLL0);
    return { on: true, x: LIP[0] + DECK[0] * s + DECK_N[0] * h, y: LIP[1] + DECK[1] * s + DECK_N[1] * h, z, r: ROLL0 };
  }
  if (p < ROLL) {
    const q = p / ROLL;
    const a = A0 + (A1 - A0) * q * (0.35 + 0.65 * q);
    const r = ROLL0 + (a - A0);
    const h = reach(k, -Math.cos(a), -Math.sin(a), r);
    return { on: true, x: LIP[0] + h * Math.cos(a), y: LIP[1] + h * Math.sin(a), z, r };
  }
  const y = at(bigTr[variant]!, p);
  const xe = FIX_X - reach(k, 1, 0);
  return { on: true, x: bigEnd[variant]![0] + (xe - bigEnd[variant]![0]) * smooth((p - ROLL) / 0.1), y, z, r: 0 };
}

// 가운데 조각(변형 2 × 4개)
// 깨진 뒤 아래 것부터 떨어져, 턱이 가장 닫혔을 때 끼는 자리에서 받쳐지고, 턱이 벌어지면 더 내려간다
const midRel = (i: number): number => BREAK + [0.05, 0.1, 0.1, 0.05][i]!;
const midTr = BIG.map((_, v) => MID.map((k, i) => drop(k, midRel(i), bigBreakY[v]! + MID_OFF[i]![1], 0, 1 + BREAK, 1)));
export function midPose(variant: number, i: number, p: number): Pose {
  if (p < BREAK || p >= 1 + BREAK) return OFF;
  const k = MID[i]!;
  const o = MID_OFF[i]!;
  const y = at(midTr[variant]![i]!, p);
  const [a, b] = span(k, y, mech(p).jaw);
  const z0 = BIG_Z[variant]! + o[2];
  return { on: true, x: a + (b - a) * o[0], y, z: z0 + (MID_Z[MID_LANE[i]!]! - z0) * smooth((p - midRel(i)) / 0.14), r: 0 };
}

// 자갈(변형 2 × 20개)
interface BitTr {
  y0: number;
  z: number;
  tr: Track;
  land: number; // 벨트에 닿는 상
  xLand: number;
  yBelt: number;
}
/** 자갈이 떨어지기 시작하는 상: 깨진 뒤 아래 것부터 차례로 */
const bitRel = (j: number): number => 1 + BREAK + [0.02, 0.03, 0.06, 0.07, 0.1][j % 5]! + 0.008 * Math.floor(j / 5);
export const bitRock = (j: number): number => (j * 7 + Math.floor(j / 5)) % BIT.length;
const bitTr: BitTr[][] = BIG.map((_, v) =>
  Array.from({ length: BITS }, (_x, j) => {
    const m = Math.floor(j / BIT_OFF.length);
    const o = BIT_OFF[j % BIT_OFF.length]!;
    const k = BIT[bitRock(j)]!;
    const y0 = at(midTr[v]![m]!, 1 + BREAK) + o[1];
    const rel = bitRel(j);
    const tr = drop(k, rel, y0, 0, rel + 0.6);
    const yBelt = BELT_TOP + reach(k, 0, -1);
    let land = rel;
    while (land < 3 && at(tr, land) > yBelt) land += 1 / 800;
    return { y0, z: MID_Z[MID_LANE[m]!]! + o[2], tr, land, xLand: 0, yBelt };
  })
);
const OUT_Y = EXIT_Y - 0.055; // 자갈이 턱 아래 끝을 다 벗어나는 높이
function bitX(j: number, p: number, y: number): number {
  const f = BIT_OFF[j % BIT_OFF.length]![0];
  const [a, b] = span(BIT[bitRock(j)]!, Math.max(y, OUT_Y), mech(p).jaw);
  return a + (b - a) * f;
}
/** 배출구를 지난 뒤에는 x 를 그대로 */
const bitOut = bitTr.map((row) =>
  row.map((b, j) => {
    let p = bitRel(j);
    while (p < 3 && at(b.tr, p) > OUT_Y) p += 1 / 800;
    const x = bitX(j,p, OUT_Y);
    b.xLand = x;
    return p;
  })
);
export function bitPose(v: number, j: number, p: number): Pose {
  if (p < 1 + BREAK) return OFF;
  const b = bitTr[v]![j]!;
  if (p < bitRel(j)) return { on: true, x: bitX(j,p, b.y0), y: b.y0, z: b.z, r: 0 };
  if (p < b.land) {
    const y = at(b.tr, p);
    return { on: true, x: p < bitOut[v]![j]! ? bitX(j,p, y) : b.xLand, y, z: b.z, r: 0 };
  }
  const x = b.xLand + BELT_V * T * (p - b.land);
  if (x <= BELT_X1) return { on: true, x, y: b.yBelt, z: b.z, r: 0 };
  const tt = (x - BELT_X1) / BELT_V;
  const y = b.yBelt - 0.5 * G * tt * tt;
  if (y < HIDE_Y) return OFF;
  return { on: true, x, y, z: b.z, r: -2.5 * tt };
}
export const bitExit = (v: number, j: number): number => bitOut[v]![j]!;
