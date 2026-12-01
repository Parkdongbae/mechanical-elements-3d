// 049 제트 엔진 — 두 길·날개 곡면·공기 점의 표·펼친 그림의 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/049.md. 엔진의 축은 +x, 공기는 앞(−x) → 뒤(+x). 점의 자리 θ: (x, r cosθ, r sinθ) (위가 0, 보는 쪽 +z 가 90°).
// lpGroup.rotation.x = OL·t, hpGroup.rotation.x = OH·t (둘 다 +x 둘레의 +방향 = θ 가 커지는 방향). 8초에 1바퀴와 2바퀴.

export const DEG = Math.PI / 180;
export const TWO_PI = Math.PI * 2;
/** 엔진 축의 높이 */
export const CY = 1.74;
/** 한 줄의 날개 수 · 날개 사이 각 */
export const NB = 16;
export const P = TWO_PI / NB;
export const OL = TWO_PI / 8;
export const OH = TWO_PI / 4;
/** 점을 내보내는 간격(초) · 전체 주기 */
export const TAU = 0.5;
export const PERIOD = 8;
/** 점의 시작 각 */
export const A0 = -30 * DEG;

export const mod = (a: number, m: number): number => ((a % m) + m) % m;
export const cl = (x: number): number => Math.min(1, Math.max(0, x));

export type Pt = readonly [number, number];

/** 점들 사이를 x 에 대해 직선으로 잇는다(바깥은 끝 값을 그대로) */
export function lin(pts: readonly Pt[], x: number): number {
  const n = pts.length;
  if (x <= pts[0]![0]) return pts[0]![1];
  if (x >= pts[n - 1]![0]) return pts[n - 1]![1];
  let i = 0;
  while (i < n - 2 && pts[i + 1]![0] < x) i++;
  const a = pts[i]!;
  const b = pts[i + 1]!;
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
}

// ───────────── 공기가 지나는 길 ─────────────
export const CI: Pt[] = [[-0.8, 0.38], [-0.44, 0.4], [-0.3, 0.37], [0.34, 0.43], [0.42, 0.36], [0.74, 0.36], [0.8, 0.4], [1.02, 0.39], [1.28, 0.36], [1.56, 0.25]];
export const CO: Pt[] = [[-0.8, 0.675], [-0.44, 0.61], [-0.3, 0.56], [0.34, 0.51], [0.42, 0.56], [0.74, 0.56], [0.8, 0.53], [1.02, 0.56], [1.28, 0.64], [1.56, 0.56]];
export const BI: Pt[] = [[-0.8, 0.675], [-0.45, 0.76], [-0.2, 0.77], [0.6, 0.74]];
export const BO: Pt[] = [[-0.8, 1.18], [-0.2, 1.16], [0.6, 1.02]];
export const UC: Pt[] = [[-2.1, 0.5], [0.34, 0.5], [0.42, 0.3], [0.5, 0.3], [0.74, 0.5], [1.28, 0.5], [1.56, 1.0], [2.15, 1.0]];
export const UB: Pt[] = [[-2.1, 0.5], [-0.26, 0.5], [0.6, 0.8], [2.15, 0.8]];
export const ciAt = (x: number): number => lin(CI, x);
export const coAt = (x: number): number => lin(CO, x);
export const biAt = (x: number): number => lin(BI, x);
export const boAt = (x: number): number => lin(BO, x);

// ───────────── 날개 줄 ─────────────
export type PathName = 'inner' | 'outer';
export type Group = 'lp' | 'hp' | 'static';
export interface Row {
  name: string;
  path: PathName;
  x0: number;
  x1: number;
  w0: number;
  w1: number;
  /** 바퀴의 회전(0 이면 서 있는 날개) */
  wheel: number;
  group: Group;
  /** 날개 가운데 부분의 반두께 */
  hm: number;
  /** 설계표의 「처음 각(검산)」 도 */
  checkDeg: number;
  /** 서 있는 날개가 도는 원통 위에 있어 안쪽 끝이 원통에서 떨어져 시작하는가 */
  overRotor?: boolean;
}

const R = (name: string, path: PathName, x0: number, x1: number, w0: number, w1: number, wheel: number, group: Group, hm: number, checkDeg: number, overRotor = false): Row => ({
  name,
  path,
  x0,
  x1,
  w0,
  w1,
  wheel,
  group,
  hm,
  checkDeg,
  overRotor
});

export const ROWS: Row[] = [
  R('fanBlades', 'inner', -1.14, -0.92, 0, 0.2 * OL, OL, 'lp', 0.012, 7.35),
  R('coreVane0', 'inner', -0.76, -0.68, 0.2 * OL, 0, 0, 'static', 0.008, 8.61, true),
  R('lpcBlades', 'inner', -0.64, -0.56, 0, 0.2 * OL, OL, 'lp', 0.008, 12.93),
  R('lpcVane', 'inner', -0.52, -0.44, 0.2 * OL, 0, 0, 'static', 0.008, 10.77),
  R('frameStrut', 'inner', -0.4, -0.34, 0, 0, 0, 'static', 0.006, 11.49),
  R('hpcBlades1', 'inner', -0.28, -0.21, 0, 0.3 * OH, OH, 'hp', 0.008, 21.39),
  R('hpcVane1', 'inner', -0.17, -0.1, 0.3 * OH, 0, 0, 'static', 0.008, 15.54, true),
  R('hpcBlades2', 'inner', -0.06, 0.01, 0, 0.3 * OH, OH, 'hp', 0.008, 10.23),
  R('hpcVane2', 'inner', 0.05, 0.12, 0.3 * OH, 0, 0, 'static', 0.008, 21.48, true),
  R('hpcBlades3', 'inner', 0.16, 0.23, 0, 0.3 * OH, OH, 'hp', 0.008, 21.57),
  R('hpcVane3', 'inner', 0.27, 0.34, 0.3 * OH, 0, 0, 'static', 0.008, 4.92),
  R('hptVane', 'inner', 0.82, 0.9, 0, OH, 0, 'static', 0.008, 6.81),
  R('hptBlades', 'inner', 0.94, 1.02, OH, 0, OH, 'hp', 0.008, 10.9511),
  R('lptVane', 'inner', 1.06, 1.14, 0, OL, 0, 'static', 0.008, 5.91),
  R('lptBlades', 'inner', 1.18, 1.26, OL, 0, OL, 'lp', 0.008, 20.1306),
  R('rearStrut', 'inner', 1.32, 1.38, 0, 0, 0, 'static', 0.006, 16.71),
  R('bypassVane', 'outer', -0.42, -0.26, 0.2 * OL, 0, 0, 'static', 0.008, 14.73)
];
export const rowByName = (name: string): Row => {
  const r = ROWS.find((q) => q.name === name);
  if (!r) throw new Error(`no row ${name}`);
  return r;
};
/** 한 길이 지나는 줄들(앞에서 뒤 순서) */
export const INNER_ROWS: Row[] = ROWS.filter((r) => r.path === 'inner');
export const OUTER_ROWS: Row[] = [rowByName('fanBlades'), rowByName('bypassVane')];
export const rowsOf = (p: PathName): Row[] => (p === 'inner' ? INNER_ROWS : OUTER_ROWS);
export const speedOf = (p: PathName): readonly Pt[] => (p === 'inner' ? UC : UB);

interface Seg {
  x0: number;
  x1: number;
  w0: number;
  w1: number;
}
/** 공기가 θ 가 커지는 방향으로 도는 빠르기: 줄 안은 직선, 줄 사이는 앞 줄의 w1 을 유지 */
export function wAt(rows: readonly Seg[], x: number): number {
  let w = rows[0]!.w0;
  for (const r of rows) {
    if (x < r.x0) return w;
    if (x <= r.x1) return r.w0 + ((r.w1 - r.w0) * (x - r.x0)) / (r.x1 - r.x0);
    w = r.w1;
  }
  return w;
}

// ───────────── (x, t, θ) 표 ─────────────
export const X_START = -2.1;
export const X_END = 2.15;
export interface FlowTable {
  xa: number;
  xb: number;
  n: number;
  dx: number;
  /** 각 칸 경계에서 걸린 시간·움직인 각 */
  t: Float64Array;
  th: Float64Array;
  total: number;
}
export function buildTable(path: PathName, n = 8500): FlowTable {
  const U = speedOf(path);
  const rows = rowsOf(path);
  const dx = (X_END - X_START) / n;
  const t = new Float64Array(n + 1);
  const th = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const xm = X_START + (i + 0.5) * dx;
    const u = lin(U, xm);
    t[i + 1] = t[i]! + dx / u;
    th[i + 1] = th[i]! + (wAt(rows, xm) * dx) / u;
  }
  return { xa: X_START, xb: X_END, n, dx, t, th, total: t[n]! };
}
/** x 에서 (걸린 시간, 움직인 각) */
export function atX(tab: FlowTable, x: number, out: [number, number] = [0, 0]): [number, number] {
  const f = cl((x - tab.xa) / (tab.xb - tab.xa)) * tab.n;
  const i = Math.min(tab.n - 1, Math.floor(f));
  const u = f - i;
  out[0] = tab.t[i]! + (tab.t[i + 1]! - tab.t[i]!) * u;
  out[1] = tab.th[i]! + (tab.th[i + 1]! - tab.th[i]!) * u;
  return out;
}
/** 시간(age) 에서 (x, 움직인 각). age 가 표 밖이면 끝 값 */
export function atT(tab: FlowTable, age: number, out: [number, number] = [0, 0]): [number, number] {
  const tt = Math.min(tab.total, Math.max(0, age));
  let lo = 0;
  let hi = tab.n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tab.t[mid]! <= tt) lo = mid;
    else hi = mid;
  }
  const u = (tt - tab.t[lo]!) / (tab.t[lo + 1]! - tab.t[lo]!);
  out[0] = tab.xa + (lo + u) * tab.dx;
  out[1] = tab.th[lo]! + (tab.th[lo + 1]! - tab.th[lo]!) * u;
  return out;
}

export const TABLES: Record<PathName, FlowTable> = { inner: buildTable('inner'), outer: buildTable('outer') };

// ───────────── 날개 한 줄 ─────────────
/** 줄의 처음 각 ph(0 ≤ ph < P): A0 + θE − 바퀴의 회전·tE − P/2 를 P 로 나눈 나머지 */
export function rowPhase(row: Row): number {
  const [tE, thE] = atX(TABLES[row.path], row.x0);
  return mod(A0 + thE - row.wheel * tE - P / 2, P);
}
/** 날개 중심선의 휜 각 g(x) = ∫[x0→x] (w − 바퀴의 회전)/U ds (60칸 중점) */
export function gAt(row: Row, x: number): number {
  const U = speedOf(row.path);
  const rows = rowsOf(row.path);
  const N = 60;
  const h = (x - row.x0) / N;
  let s = 0;
  for (let k = 0; k < N; k++) {
    const xm = row.x0 + (k + 0.5) * h;
    s += ((wAt(rows, xm) - row.wheel) / lin(U, xm)) * h;
  }
  return s;
}
/** g′(x) */
export const dgAt = (row: Row, x: number): number => (wAt(rowsOf(row.path), x) - row.wheel) / lin(speedOf(row.path), x);

const FAN_IN: Pt[] = [[-1.14, 0.315], [-0.92, 0.36]];
export const FAN_TIP = 1.16;
export const SINK = 0.005;
export const TIP_GAP = 0.012;
export const STAND_GAP = 0.012;
/** 줄의 안쪽·바깥쪽 반지름(x 에서) */
export function rBounds(row: Row, x: number): [number, number] {
  if (row.name === 'bypassVane') return [biAt(x), boAt(x)];
  if (row.group === 'static') return [ciAt(x) + (row.overRotor ? STAND_GAP : 0), coAt(x)];
  if (row.name === 'fanBlades') return [lin(FAN_IN, x) - SINK, FAN_TIP];
  return [ciAt(x) - SINK, coAt(x) - TIP_GAP];
}

export const NX = 11;
export const NR = 5;
export interface BladeGrid {
  /** x 11개 */
  x: number[];
  /** r[i][j] */
  r: number[][];
  /** 중심선 θ(날개 k = 0, 바퀴가 처음 자세일 때) */
  thc: number[];
  /** 양옆 θ 의 반폭 dth[i][j] */
  dth: number[][];
  /** 반두께 h[i] */
  h: number[];
}
export function bladeGrid(row: Row, nx = NX, nr = NR): BladeGrid {
  const ph = rowPhase(row);
  const x: number[] = [];
  const r: number[][] = [];
  const thc: number[] = [];
  const dth: number[][] = [];
  const h: number[] = [];
  for (let i = 0; i < nx; i++) {
    const s = i / (nx - 1);
    const xi = row.x0 + (row.x1 - row.x0) * s;
    x.push(xi);
    thc.push(ph + gAt(row, xi));
    const hi = 0.003 + (row.hm - 0.003) * 4 * s * (1 - s);
    h.push(hi);
    const gp = dgAt(row, xi);
    const [ri, ro] = rBounds(row, xi);
    const rr: number[] = [];
    const dd: number[] = [];
    for (let j = 0; j < nr; j++) {
      const rj = ri + ((ro - ri) * j) / (nr - 1);
      rr.push(rj);
      dd.push((hi * Math.sqrt(1 + rj * gp * (rj * gp))) / rj);
    }
    r.push(rr);
    dth.push(dd);
  }
  return { x, r, thc, dth, h };
}
/** 날개(k, 바퀴의 회전각 rot)의 옆면 정점(side −1 = θ 가 작은 쪽, +1 = 큰 쪽): (x, y, z) — 엔진 중심선이 y=0 */
export function bladePoint(g: BladeGrid, i: number, j: number, side: -1 | 1, k: number, rot: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const th = g.thc[i]! + side * g.dth[i]![j]! + k * P + rot;
  const r = g.r[i]![j]!;
  out[0] = g.x[i]!;
  out[1] = r * Math.cos(th);
  out[2] = r * Math.sin(th);
  return out;
}

// ───────────── 공기 점 ─────────────
export interface DotLine {
  th0: number;
  f: number;
}
export interface DotPath {
  path: PathName;
  lines: DotLine[];
  /** 한 줄의 점 수 */
  count: number;
  radius: number;
  /** 길의 끝까지 걸리는 시간 */
  total: number;
  /** 처음·마지막에 크기가 바뀌는 시간 */
  fade: number;
}
const innerLines: DotLine[] = [];
for (const a of [A0, A0 + Math.PI]) for (const f of [0.3, 0.7]) innerLines.push({ th0: a, f });
const outerLines: DotLine[] = [];
for (const a of [0, 22.5, 202.5, 225]) for (const f of [0.2, 0.5, 0.8]) outerLines.push({ th0: A0 + a * DEG, f });
export const DOTS: Record<PathName, DotPath> = {
  inner: { path: 'inner', lines: innerLines, count: 17, radius: 0.018, total: TABLES.inner.total, fade: 0.12 },
  outer: { path: 'outer', lines: outerLines, count: 14, radius: 0.024, total: TABLES.outer.total, fade: 0.12 }
};
/** 흐름 자리의 반지름 r(x) = √(ri² + f(ro² − ri²)) (벽의 x 범위 밖은 끝 값) */
export function flowR(path: PathName, f: number, x: number): number {
  const ri = path === 'inner' ? ciAt(x) : biAt(x);
  const ro = path === 'inner' ? coAt(x) : boAt(x);
  return Math.sqrt(ri * ri + f * (ro * ro - ri * ri));
}
/**
 * 점의 반지름. 설계표(안쪽 0.018, 바깥 0.024)보다 보기 쉽게, 길이 넓은 곳에서만 키운다.
 * 안쪽 길: 벽까지 여유(f 줄에서 가까운 벽 쪽 폭 − 반지름)가 0.012 를 넘는 만큼의 0.6 배를 더하고 0.012 를 넘지 않는다(좁은 압축기 끝에서는 0.018 그대로).
 * 바깥 길: 벽 틈이 0.0256 이라 0.036 으로(틈 0.0136 이상 남음)
 */
export function dotRadius(path: PathName, f: number, x: number): number {
  if (path === 'outer') return 0.036;
  const w = coAt(x) - ciAt(x);
  const avail = Math.min(f, 1 - f) * w - 0.018;
  return 0.018 + Math.min(0.012, Math.max(0, 0.6 * (avail - 0.012)));
}
/** age 에서 점의 (x, r, θ, 크기 배율) */
export function dotAt(dp: DotPath, line: number, age: number, out: [number, number, number, number] = [0, 0, 0, 0]): [number, number, number, number] {
  const tmp: [number, number] = [0, 0];
  atT(TABLES[dp.path], age, tmp);
  const ln = dp.lines[line]!;
  out[0] = tmp[0];
  out[1] = flowR(dp.path, ln.f, tmp[0]);
  out[2] = ln.th0 + tmp[1];
  out[3] = age < dp.total ? Math.min(1, age / dp.fade, (dp.total - age) / dp.fade) : 0;
  if (out[3] < 0) out[3] = 0;
  return out;
}
/** 줄의 점 n(0 ≤ n < count) 의 age */
export const dotAge = (n: number, t: number): number => TAU * n + mod(t, TAU);

/** 안쪽 길의 색 바뀜: 하늘 → (−0.64~0.34) 진파랑 → (0.45~0.70) 빨강 → (0.80~1.56) 주황. 각 단계의 섞는 비율 */
export function innerColorMix(x: number): { blue: number; red: number; orange: number } {
  const sm = (u: number): number => u * u * (3 - 2 * u);
  const blue = sm(cl((x + 0.64) / (0.34 + 0.64)));
  const red = sm(cl((x - 0.45) / (0.7 - 0.45)));
  const orange = sm(cl((x - 0.8) / (1.56 - 0.8)));
  return { blue, red, orange };
}

// ───────────── 3단계: 펼친 두 날개 줄 ─────────────
export const U3 = 0.46;
export const P3 = 0.45;
export const V3 = P3 / 0.8;
export const DT3 = 0.8;
export const LEN3 = 1.7;
export const Y3 = 1.7;
/** 한 칸의 도는 날개 묶음이 한 바퀴 도는 높이(다섯 장) */
export const LOOP3 = 5 * P3;
export interface Row3 {
  id: string;
  side: 'L' | 'R';
  rot: boolean;
  q0: number;
  q1: number;
  w0: number;
  w1: number;
  wheel: number;
  checkPhase: number;
  /** 도는 날개의 세로 기준 바닥 */
  base: number;
}
export const ROWS3: Row3[] = [
  { id: 'Lrot', side: 'L', rot: true, q0: 0.22, q1: 0.72, w0: 0, w1: 0.4 * V3, wheel: V3, checkPhase: 0.40598, base: 0.82 },
  { id: 'Lstand', side: 'L', rot: false, q0: 0.82, q1: 1.24, w0: 0.4 * V3, w1: 0, wheel: 0, checkPhase: 0.3962, base: 0 },
  { id: 'Rstand', side: 'R', rot: false, q0: 0.22, q1: 0.64, w0: 0, w1: 1.3 * V3, wheel: 0, checkPhase: 0.225, base: 0 },
  { id: 'Rrot', side: 'R', rot: true, q0: 0.74, q1: 1.24, w0: 1.3 * V3, w1: 0, wheel: V3, checkPhase: 0.26291, base: 0.66 }
];
export const rows3Of = (side: 'L' | 'R'): Row3[] => ROWS3.filter((r) => r.side === side);
const toSeg3 = (r: Row3): { x0: number; x1: number; w0: number; w1: number } => ({ x0: r.q0, x1: r.q1, w0: r.w0, w1: r.w1 });
/** 칸의 세로 흐름 속도 w(q) */
export const w3At = (side: 'L' | 'R', q: number): number => wAt(rows3Of(side).map(toSeg3), q);
/** 흐름의 세로 변화 ∫[0→q] w/U dq */
export function y3At(side: 'L' | 'R', q: number): number {
  const N = Math.max(1, Math.ceil(q / 0.0005));
  const h = q / N;
  let s = 0;
  for (let k = 0; k < N; k++) s += (w3At(side, (k + 0.5) * h) / U3) * h;
  return s;
}
export const phase3 = (row: Row3): number => mod(y3At(row.side, row.q0) - (row.wheel * row.q0) / U3 - P3 / 2, P3);
/** 날개 중심선의 세로 휨 F(q) (q 는 칸의 로컬 x) */
export function f3At(row: Row3, q: number): number {
  const L = row.q1 - row.q0;
  const d = q - row.q0;
  return ((row.w0 - row.wheel) * d + ((row.w1 - row.w0) * d * d) / (2 * L)) / U3;
}
/** 도는 날개 k 의 세로 기준 yBase(t) */
export const yBase3 = (row: Row3, k: number, t: number): number => row.base + mod(Y3 + phase3(row) + k * P3 + V3 * t - row.base, LOOP3);
/** 서 있는 날개 k 의 세로 기준 */
export const yStand3 = (row: Row3, k: number): number => Y3 + phase3(row) + k * P3;
/** 실제 x */
export const x3Of = (side: 'L' | 'R', q: number): number => (side === 'L' ? -2.05 : 0.35) + q;
/** 점의 줄 시작 y (압축기 n −2~1, 터빈 n −3~1) */
export const dotStarts3 = (side: 'L' | 'R'): number[] => {
  const out: number[] = [];
  for (let n = side === 'L' ? -2 : -3; n <= 1; n++) out.push(Y3 + n * P3);
  return out;
};
/** 점 i(0~4) 의 age */
export const dotAge3 = (i: number, t: number): number => DT3 * i + mod(t, DT3);
export const DOT3_COUNT = 5;
export const DOT3_END = LEN3 / U3;
