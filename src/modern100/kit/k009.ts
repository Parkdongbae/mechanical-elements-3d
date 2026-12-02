// 009 변기 물탱크 — 물의 양을 푸는 표와 식, 물의 점이 가는 길. three 를 쓰지 않는 순수 계산(시험하기 쉽게).
// 설계표 docs/modern100-sheets/009.md · 수면 h(안쪽 바닥에서 잰 높이), 마개 각 γ, 나가는 양 qo, 들어오는 양 qi 는 모두 이 표 하나에서 읽는다.
// 수면 표는 만들 때 한 번 RK4(간격 1/480 초)로 풀고, 부레·밸브·마개·물의 점·이름표가 모두 같은 표를 읽는다.

export const DEG = Math.PI / 180;
/** 한 주기(초) */
export const T = 14;
export const DT = 1 / 480;
export const NSTEP = T * 480;
/** 탱크 안쪽 바닥의 세계 y */
export const WY = 1.7;
/** 사슬 길이 */
export const LC = 0.955;
/** 가득 찬 수면 */
export const HFULL = 0.9;

/** 0~1 구간을 부드럽게 오르는 값 e(u) = u − sin(2πu)/(2π) */
export const ease = (u: number): number => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x - Math.sin(2 * Math.PI * x) / (2 * Math.PI);
};
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

// ───────────── 손잡이 · 사슬 · 마개 ─────────────
export const HANDLE = { x: -0.62, h: 1.06, len: 0.59, max: 17.5 * DEG };
export const HINGE = { x: -0.42, h: 0.16, armLen: 0.387, armAng0: 5.9 * DEG };

/** 손잡이 각 δ(라디안). t 는 0~14 */
export function handleDelta(t: number): number {
  return HANDLE.max * (ease((t - 0.8) / 0.5) - ease((t - 1.7) / 0.5));
}
/** 안쪽 팔 끝 E = (x, h) */
export function armEnd(delta: number, out: number[]): void {
  out[0] = HANDLE.x + HANDLE.len * Math.cos(delta);
  out[1] = HANDLE.h + HANDLE.len * Math.sin(delta);
}
/** 마개 팔 끝(사슬 고리 자리) B(γ) = (x, h) */
export function flapEnd(gamma: number, out: number[]): void {
  const a = gamma - HINGE.armAng0;
  out[0] = HINGE.x + HINGE.armLen * Math.cos(a);
  out[1] = HINGE.h + HINGE.armLen * Math.sin(a);
}
const tmpE = [0, 0];
const tmpB = [0, 0];
export function chainDist(delta: number, gamma: number): number {
  armEnd(delta, tmpE);
  flapEnd(gamma, tmpB);
  return Math.hypot(tmpE[0]! - tmpB[0]!, tmpE[1]! - tmpB[1]!);
}
/** 손잡이를 누르는 동안 사슬이 팽팽해 마개를 끌어올린 각(0°~45° 이분법 40번) */
export function chainGamma(delta: number): number {
  if (chainDist(delta, 0) <= LC) return 0;
  let lo = 0;
  let hi = 45 * DEG;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (chainDist(delta, mid) > LC) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/** 공기통이 수면을 따라 내려갈 때의 각 γf(h) */
export function gammaFloat(h: number): number {
  const u = (h - 0.21) / 0.228;
  if (u >= Math.sin(29.7 * DEG)) return 45 * DEG;
  return 15.3 * DEG + Math.asin(Math.max(u, -0.2));
}
/** 나가는 양(수면 높이/초) */
export function qOut(h: number, gamma: number): number {
  return 0.345 * Math.sqrt((h + 0.35) / 1.25) * Math.min(1, Math.sin(gamma) / 0.25);
}
/** 물탱크로 들어오는 양(수면 높이/초) */
export function qIn(h: number): number {
  return 0.101 * Math.min(1, Math.sqrt(Math.max(0, HFULL - h) / 0.146));
}

// ───────────── 수면 표(RK4) ─────────────
const G1 = chainGamma(HANDLE.max);
export interface WaterTable {
  h: Float64Array;
  g: Float64Array;
  qo: Float64Array;
  qi: Float64Array;
  /** 정규화한 누적: 나간 점 수(한 주기에 60), 밸브 전체의 점 수(한 주기에 72) */
  cumO: Float64Array;
  cumV: Float64Array;
  /** 마개가 닫히기 시작하는 때와 그때의 γf */
  tc: number;
  gtc: number;
  /** 한 주기에 물탱크로 들어온 양과 나간 양, 밸브 전체의 양(표 합) */
  totIn: number;
  totOut: number;
  totV: number;
  /** 표의 간격(초)·전체 길이(초)·칸 수 */
  dt: number;
  len: number;
  n: number;
}

function buildTable(): WaterTable {
  const n = NSTEP + 1;
  const H = new Float64Array(n);
  const G = new Float64Array(n);
  const QO = new Float64Array(n);
  const QI = new Float64Array(n);
  let h = HFULL;
  let tc = -1;
  let gtc = 0;
  const gammaAt = (t: number, hh: number): number => {
    if (t < 1.3) return chainGamma(handleDelta(t));
    if (tc >= 0 && t >= tc) return gtc * (1 - ease((t - tc) / 0.25));
    return Math.min(G1 + (45 * DEG - G1) * ease((t - 1.3) / 0.4), gammaFloat(hh));
  };
  const slope = (t: number, hh: number): number => qIn(hh) - qOut(hh, gammaAt(t, hh));
  for (let i = 0; i <= NSTEP; i++) {
    const t = i * DT;
    if (tc < 0 && t > 2 && h <= 0.22) {
      tc = t;
      gtc = gammaFloat(h);
    }
    const g = gammaAt(t, h);
    H[i] = h;
    G[i] = g;
    QO[i] = qOut(h, g);
    QI[i] = qIn(h);
    if (i === NSTEP) break;
    const k1 = slope(t, h);
    const k2 = slope(t + DT / 2, h + (DT / 2) * k1);
    const k3 = slope(t + DT / 2, h + (DT / 2) * k2);
    const k4 = slope(t + DT, h + DT * k3);
    h += (DT / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (tc >= 0 && h > HFULL - 1e-5) h = HFULL;
    if (h > HFULL) h = HFULL;
  }
  const cumO = new Float64Array(n);
  const cumV = new Float64Array(n);
  let sO = 0;
  let sI = 0;
  for (let i = 1; i < n; i++) {
    sO += 0.5 * (QO[i - 1]! + QO[i]!) * DT;
    sI += 0.5 * (QI[i - 1]! + QI[i]!) * DT;
    cumO[i] = sO;
    cumV[i] = sI / 0.75;
  }
  const totV = sI / 0.75;
  for (let i = 0; i < n; i++) {
    cumO[i] = 60 * (cumO[i]! / sO);
    cumV[i] = 72 * (cumV[i]! / totV);
  }
  return { h: H, g: G, qo: QO, qi: QI, cumO, cumV, tc, gtc, totIn: sI, totOut: sO, totV, dt: DT, len: T, n: NSTEP };
}
export const TAB = buildTable();

export interface Water {
  h: number;
  g: number;
  qo: number;
  qi: number;
}
/** 시각 t(아무 값, 주기로 접음)의 수면·마개 각·나가는 양·들어오는 양 — 표 사이는 직선 */
export function at(t: number, out: Water): Water {
  const u = mod(t, T) / DT;
  const i = Math.min(NSTEP - 1, Math.floor(u));
  const f = u - i;
  out.h = TAB.h[i]! + (TAB.h[i + 1]! - TAB.h[i]!) * f;
  out.g = TAB.g[i]! + (TAB.g[i + 1]! - TAB.g[i]!) * f;
  out.qo = TAB.qo[i]! + (TAB.qo[i + 1]! - TAB.qo[i]!) * f;
  out.qi = TAB.qi[i]! + (TAB.qi[i + 1]! - TAB.qi[i]!) * f;
  return out;
}
export const newWater = (): Water => ({ h: HFULL, g: 0, qo: 0, qi: 0 });

function cumAt(cum: Float64Array, u: number): number {
  const x = u / DT;
  const i = Math.min(NSTEP - 1, Math.floor(x));
  return cum[i]! + (cum[i + 1]! - cum[i]!) * (x - i);
}
/** 시각 t 까지 마개를 지난 점의 수(주기마다 +60) */
export function countO(t: number): number {
  const p = Math.floor(t / T);
  return 60 * p + cumAt(TAB.cumO, t - p * T);
}
/** 시각 t 까지 밸브를 지난 점의 수(주기마다 +72) */
export function countV(t: number): number {
  const p = Math.floor(t / T);
  return 72 * p + cumAt(TAB.cumV, t - p * T);
}
/** 누적이 처음으로 n(0 초과, 총수 이하)에 닿는 시각 — 멈춘 구간에서는 앞쪽 끝 */
function crossTable(cum: Float64Array, n: number): number {
  let lo = 0;
  let hi = NSTEP;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! >= n) hi = mid;
    else lo = mid + 1;
  }
  if (lo === 0) return 0;
  const a = cum[lo - 1]!;
  const b = cum[lo]!;
  return (lo - 1) * DT + (DT * (n - a)) / (b - a);
}
/** k 번째 점이 마개를 지난 시각(주기를 넘어가면 앞 주기의 값에 14 초씩 더한다) */
export function crossO(k: number): number {
  const c = Math.ceil(k / 60) - 1;
  return c * T + crossTable(TAB.cumO, k - 60 * c);
}
/** j 번째 점이 밸브를 지난 시각 */
export function crossV(j: number): number {
  const c = Math.ceil(j / 72) - 1;
  return c * T + crossTable(TAB.cumV, j - 72 * c);
}

// ───────────── 물의 점이 가는 길 ─────────────
export interface Poly {
  /** x, y, z 셋씩 */
  p: Float64Array;
  /** 각 점까지의 누적 길이 */
  len: Float64Array;
  n: number;
  total: number;
}
export function makePoly(pts: readonly (readonly [number, number, number])[]): Poly {
  const n = pts.length;
  const p = new Float64Array(n * 3);
  const len = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = pts[i]![0];
    p[i * 3 + 1] = pts[i]![1];
    p[i * 3 + 2] = pts[i]![2];
    if (i > 0) len[i] = len[i - 1]! + Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!, p[i * 3 + 2]! - p[i * 3 - 1]!);
  }
  return { p, len, n, total: len[n - 1]! };
}
/** 길 위 s 만큼 간 자리를 out 에(범위 밖은 양 끝) */
export function polyAt(poly: Poly, s: number, out: number[]): void {
  const { p, len, n } = poly;
  if (s <= 0) {
    out[0] = p[0]!;
    out[1] = p[1]!;
    out[2] = p[2]!;
    return;
  }
  if (s >= len[n - 1]!) {
    out[0] = p[(n - 1) * 3]!;
    out[1] = p[(n - 1) * 3 + 1]!;
    out[2] = p[(n - 1) * 3 + 2]!;
    return;
  }
  let i = 1;
  while (len[i]! < s) i++;
  const f = (s - len[i - 1]!) / (len[i]! - len[i - 1]!);
  out[0] = p[(i - 1) * 3]! + (p[i * 3]! - p[(i - 1) * 3]!) * f;
  out[1] = p[(i - 1) * 3 + 1]! + (p[i * 3 + 1]! - p[(i - 1) * 3 + 1]!) * f;
  out[2] = p[(i - 1) * 3 + 2]! + (p[i * 3 + 2]! - p[(i - 1) * 3 + 2]!) * f;
}
/** 길의 i 번째 마디(0 시작)의 방향(단위) */
export function segDir(poly: Poly, i: number, out: number[]): void {
  const { p } = poly;
  const dx = p[(i + 1) * 3]! - p[i * 3]!;
  const dy = p[(i + 1) * 3 + 1]! - p[i * 3 + 1]!;
  const dz = p[(i + 1) * 3 + 2]! - p[i * 3 + 2]!;
  const l = Math.hypot(dx, dy, dz) || 1;
  out[0] = dx / l;
  out[1] = dy / l;
  out[2] = dz / l;
}

const hy = (h: number): number => WY + h;

/** 마개 앞 물탱크 속 길 셋(k 를 3 으로 나눈 나머지) — 모두 구멍 S 로 모인다 */
export const S_HOLE: [number, number, number] = [-0.2, hy(0.1), -0.32];
export const APPROACH: Poly[] = [
  makePoly([[0.5, hy(0.14), -0.4], [0.0, hy(0.16), -0.34], [-0.16, hy(0.135), -0.32], S_HOLE]),
  makePoly([[0.4, hy(0.28), -0.28], [0.02, hy(0.2), -0.32], [-0.17, hy(0.14), -0.32], S_HOLE]),
  makePoly([[0.15, hy(0.5), -0.25], [-0.02, hy(0.3), -0.3], [-0.16, hy(0.15), -0.32], S_HOLE])
];
/** 마개를 지난 뒤의 길: 구멍 → 물길 → 변기 → 굽은 길 → 턱 → 하수관 (x, y, z) */
export const OUT_PATH: Poly = makePoly([
  [-0.2, 1.8, -0.32],
  [-0.2, 1.42, -0.32],
  [-0.15, 1.345, -0.27],
  [0.012, 1.29, 0.3],
  [0.012, 1.215, 0.4],
  [0.012, 0.885, 0.67],
  [0.012, 0.64, 0.87],
  [0.012, 0.54, 0.8],
  [0.012, 0.48, 0.66],
  [0.012, 0.55, 0.47],
  [0.012, 0.76, 0.3],
  [0.012, 0.86, 0.19],
  [0.012, 0.893, 0.05],
  [0.012, 0.893, -0.02],
  [0.012, 0.86, -0.085],
  [0.012, 0.72, -0.12],
  [0.012, 0.2, -0.13]
]);
/** 이어진 물줄기: 길의 처음부터 물에 닿는 점(여섯째 점)까지, 턱을 넘는 점(열세째 점)부터 끝까지 */
export const OUT_SPEED = 1.4;
export const OUT_WATER_IDX = 5;
export const OUT_WEIR_IDX = 12;

/** 급수관 겸 속 관 아래에서 밸브까지 같이 가는 길 */
export const SUPPLY_X = 0.755;
export const SUPPLY_Z = -0.62;
export const COMMON: Poly = makePoly([[SUPPLY_X, 0.2, SUPPLY_Z], [SUPPLY_X, hy(0.785), SUPPLY_Z]]);
export const IN_STEP = 0.07;
export const OUT_STEP = 0.03;

/** 보충 물 관(세계 좌표) */
export const REFILL_PTS: [number, number, number][] = [
  [0.69, hy(0.88), -0.7],
  [0.69, hy(1.0), -0.77],
  [0.55, hy(1.09), -0.77],
  [-0.4, hy(1.09), -0.77],
  [-0.5, hy(1.02), -0.55],
  [-0.5, hy(1.0), -0.36],
  [-0.5, hy(0.94), -0.32]
];
/** 보충 물이 관을 나와 넘침 관 속을 지나 구멍으로 가는 길 — 마지막은 OUT_PATH 의 둘째 점부터 이어진다 */
export const REFILL_TAIL: [number, number, number][] = [
  [-0.5, hy(0.94), -0.32],
  [-0.5, hy(0.032), -0.32],
  [-0.3, hy(0.032), -0.32],
  [-0.2, hy(0.0), -0.32]
];
function joinOut(head: readonly (readonly [number, number, number])[]): Poly {
  const pts: [number, number, number][] = head.map((q) => [q[0], q[1], q[2]]);
  for (let i = 1; i < OUT_PATH.n; i++) pts.push([OUT_PATH.p[i * 3]!, OUT_PATH.p[i * 3 + 1]!, OUT_PATH.p[i * 3 + 2]!]);
  return makePoly(pts);
}
export const REFILL_AFTER: Poly = joinOut(REFILL_TAIL);

/** 밸브 앞 같이 가는 길이 끝난 뒤, 보충 물이 보충 물 관 끝까지 가는 길(들림에 따라 첫 점만 바뀐다) */
export interface DynPoly extends Poly {
  set(i: number, x: number, y: number, z: number): void;
  update(): void;
}
export function dynPoly(n: number): DynPoly {
  const p = new Float64Array(n * 3);
  const len = new Float64Array(n);
  const o: DynPoly = {
    p,
    len,
    n,
    total: 0,
    set(i, x, y, z) {
      p[i * 3] = x;
      p[i * 3 + 1] = y;
      p[i * 3 + 2] = z;
    },
    update() {
      for (let i = 1; i < n; i++) len[i] = len[i - 1]! + Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!, p[i * 3 + 2]! - p[i * 3 - 1]!);
      o.total = len[n - 1]!;
    }
  };
  return o;
}
/** 통 속 길(양쪽): 같이 가는 길의 끝 → 원판 밑 틈 → 속 관과 통 사이 → 통 아래. side = ±1 */
export function fillTub(path: DynPoly, side: number, lift: number): void {
  const x = SUPPLY_X;
  path.set(0, x, hy(0.785), SUPPLY_Z);
  path.set(1, x + side * 0.05, hy(0.8 + lift / 2), SUPPLY_Z);
  path.set(2, x + side * 0.066, hy(0.785), SUPPLY_Z);
  path.set(3, x + side * 0.066, hy(0.12), SUPPLY_Z);
  path.set(4, x + side * 0.12, hy(0.06), SUPPLY_Z);
  path.update();
}
/** 보충 물이 관 끝까지 가는 길: 같이 가는 길의 끝 → 틈 → 관 입구 → 관 */
export function fillRefill(path: DynPoly, lift: number): void {
  path.set(0, SUPPLY_X, hy(0.785), SUPPLY_Z);
  path.set(1, SUPPLY_X, hy(0.8 + lift / 2), -0.67);
  path.set(2, 0.72, hy(0.88), -0.68);
  for (let i = 0; i < REFILL_PTS.length; i++) path.set(3 + i, REFILL_PTS[i]![0], REFILL_PTS[i]![1], REFILL_PTS[i]![2]);
  path.update();
}
export const TUB_N = 5;
export const REFILL_N = 3 + REFILL_PTS.length;

/** 점이 놓일 수 있는 칸 수 */
export const SLOT_APPROACH = 48;
export const SLOT_OUT = 96;
export const SLOT_TUB = 64;
export const SLOT_REFILL = 48;

// ───────────── 부레 · 밸브 ─────────────
/** 부레 팔 각 φ(음수 = 부레가 핀보다 아래): sin φ = h − 1.00 */
export const floatPhi = (h: number): number => Math.asin(Math.max(-1, Math.min(1, h - 1.0)));
/** 밸브 들림 = 짧은 팔 끝이 올라간 높이 */
export const valveLift = (h: number): number => Math.max(0, 0.12 * (HFULL - h));
/** 부레 팔 핀 P (x, h) */
export const PIN = { x: 0.66, h: 1.02, z: -0.62 };

// ───────────── 조작(손잡이를 누른 정도) ─────────────
// 같은 식(qOut·qIn·gammaFloat·chainGamma·ease)을 쓰되 손잡이를 학생이 누른다. 누르는 순간 tf 에서 새 수면 표를 만들고,
// 그 뒤의 수면·마개·점 수는 모두 (시각 − tf)와 조작 값(누른 깊이 pk, 뗀 때 tr)만으로 정해진다.
/** 수동으로 물이 빠질 때 수면의 아래 끝(부레 바닥이 탱크 바닥에 닿지 않는 높이) */
export const HMIN = 0.15;
/** 사슬이 팽팽해져 마개가 들리기 시작하는 누름(0~1). 이보다 덜 누르면 마개는 그대로 */
export const PRESS_TRIG = (() => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (chainDist(HANDLE.max * mid, 0) > LC) hi = mid;
    else lo = mid;
  }
  return hi;
})();
/** 마개가 사슬에 잡혀 있는 각(누름 0~1) — 사슬이 느슨하면 0 */
export const gammaChain = (press: number): number => chainGamma(HANDLE.max * press);

/** 누른 깊이 pk(0~1)·h0(처음 수면)·뗀 시각 tr(안 뗐으면 Infinity)로 만드는 수면 표. 시각은 누른 때부터 잰 값 */
export function buildManual(h0: number, pk: number, tr: number, g0 = -1, mode = 0): WaterTable {
  // g0 ≥ 0: 이미 마개가 g0 로 열려 있는 채 시작(자동에서 넘어올 때). mode 1: 마개가 닫혀 있어 물만 참, mode 2: 마개가 닫히는 중
  const dt = 1 / 200;
  const len = 60;
  const n = Math.round(len / dt);
  const gh = gammaChain(pk);
  const H = new Float64Array(n + 1);
  const G = new Float64Array(n + 1);
  const QO = new Float64Array(n + 1);
  const QI = new Float64Array(n + 1);
  let h = h0;
  let tc = mode === 1 ? -0.25 : mode === 2 ? 0 : -1;
  let gtc = mode === 2 ? g0 : 0;
  const tMin = g0 >= 0 ? 0 : 1.2;
  // 사슬이 잡아 주는 각: 누르는 동안 gh, 뗀 뒤 0.2 초 동안 줄어듦
  const hold = (s: number): number => (s < tr ? gh : gh * (1 - ease((s - tr) / 0.2)));
  const gFree = (s: number, hh: number): number =>
    g0 >= 0
      ? Math.max(Math.min(g0 + (45 * DEG - g0) * ease(s / 0.4), gammaFloat(hh)), hold(s))
      : s < 0.5
        ? gh * ease(s / 0.5)
        : Math.max(Math.min(gh + (45 * DEG - gh) * ease((s - 0.5) / 0.4), gammaFloat(hh)), hold(s));
  const gammaAt = (s: number, hh: number): number => (tc > -0.5 && s >= tc ? gtc * (1 - ease((s - tc) / 0.25)) : gFree(s, hh));
  const slope = (s: number, hh: number): number => qIn(hh) - qOut(hh, gammaAt(s, hh));
  for (let i = 0; i <= n; i++) {
    const s = i * dt;
    if (tc < -0.5 && s > tMin && s >= tr && h <= 0.22) {
      tc = s;
      gtc = gFree(s, h);
    }
    const g = gammaAt(s, h);
    const qi = qIn(h);
    let qo = qOut(h, g);
    if (h <= HMIN + 1e-12 && qo > qi) qo = qi; // 바닥까지 빠지면 들어오는 만큼만 계속 나간다
    H[i] = h;
    G[i] = g;
    QO[i] = qo;
    QI[i] = qi;
    if (i === n) break;
    const k1 = slope(s, h);
    const k2 = slope(s + dt / 2, h + (dt / 2) * k1);
    const k3 = slope(s + dt / 2, h + (dt / 2) * k2);
    const k4 = slope(s + dt, h + dt * k3);
    h += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (h < HMIN) h = HMIN;
    if (tc > -0.5 && h > HFULL - 1e-5) h = HFULL;
    if (h > HFULL) h = HFULL;
  }
  const cumO = new Float64Array(n + 1);
  const cumV = new Float64Array(n + 1);
  const kO = 60 / TAB.totOut;
  const kV = 72 / TAB.totIn;
  let sO = 0;
  let sI = 0;
  for (let i = 1; i <= n; i++) {
    sO += 0.5 * (QO[i - 1]! + QO[i]!) * dt;
    sI += 0.5 * (QI[i - 1]! + QI[i]!) * dt;
    cumO[i] = sO * kO;
    cumV[i] = sI * kV;
  }
  return { h: H, g: G, qo: QO, qi: QI, cumO, cumV, tc, gtc, totIn: sI, totOut: sO, totV: sI / 0.75, dt, len, n };
}
/** 아무 일도 없는 표(가득 찬 채 멈춤) */
export function buildIdle(): WaterTable {
  const mk = (v: number): Float64Array => new Float64Array([v, v]);
  return { h: mk(HFULL), g: mk(0), qo: mk(0), qi: mk(0), cumO: mk(0), cumV: mk(0), tc: -1, gtc: 0, totIn: 0, totOut: 0, totV: 0, dt: 1, len: 1, n: 1 };
}
/** 표 tab 의 시각 s(범위 밖은 양 끝)의 수면·마개 각·나가는 양·들어오는 양 */
export function atTab(tab: WaterTable, s: number, out: Water): Water {
  const c = s < 0 ? 0 : s > tab.len ? tab.len : s;
  const u = c / tab.dt;
  const i = Math.min(tab.n - 1, Math.floor(u));
  const f = u - i;
  out.h = tab.h[i]! + (tab.h[i + 1]! - tab.h[i]!) * f;
  out.g = tab.g[i]! + (tab.g[i + 1]! - tab.g[i]!) * f;
  out.qo = tab.qo[i]! + (tab.qo[i + 1]! - tab.qo[i]!) * f;
  out.qi = tab.qi[i]! + (tab.qi[i + 1]! - tab.qi[i]!) * f;
  return out;
}
/** 표의 누적(cumO 또는 cumV)을 시각 s 에서 읽는다 */
export function cumTab(tab: WaterTable, cum: Float64Array, s: number): number {
  const c = s < 0 ? 0 : s > tab.len ? tab.len : s;
  const u = c / tab.dt;
  const i = Math.min(tab.n - 1, Math.floor(u));
  return cum[i]! + (cum[i + 1]! - cum[i]!) * (u - i);
}
/** 누적이 처음으로 m(0 초과)에 닿는 시각(표의 시각) */
export function crossTab(tab: WaterTable, cum: Float64Array, m: number): number {
  let lo = 0;
  let hi = tab.n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! >= m) hi = mid;
    else lo = mid + 1;
  }
  if (lo === 0) return 0;
  const a = cum[lo - 1]!;
  const b = cum[lo]!;
  return b > a ? (lo - 1) * tab.dt + (tab.dt * (m - a)) / (b - a) : lo * tab.dt;
}
