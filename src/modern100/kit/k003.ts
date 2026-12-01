// 003 에어컨의 소용돌이 압축기 — 식·주머니 버퍼·점의 식·소용돌이 윤곽. three 는 Shape 만 쓰지 않고 순수 숫자로 둔다(노드에서도 검산할 수 있게).
// 평면 (x, v) → 세계 (x, y, −v). 소용돌이 벽 P(φ, s) = a·(cos φ + (φ + sα) sin φ, sin φ − (φ + sα) cos φ), s = +1 바깥벽, −1 안벽.
export type V2 = [number, number];

export const TAU = Math.PI * 2;
export const A = 0.048;
export const T = 0.055;
export const ALPHA = T / (2 * A);
export const PITCH = TAU * A;
export const PS = 1.5; // φs — 바꾸지 않는다(1.2 로 줄이면 시작 끝이 겹친다)
export const PE = PS + 5 * Math.PI; // φe — 2.5 바퀴
export const R0 = PITCH / 2 - T; // 틈을 빼기 전의 공전 반지름 0.095796
export const R = R0 - 0.0006; // 공전 반지름 0.095196
export const PERIOD = 6;
export const PSI_S = PS + Math.PI; // 배출과 이어진 팔이 시작하는 ψ
export const WALL_SEG = 480;
export const CAP_SEG = 12;

export const wx = (phi: number, s: number): number => A * (Math.cos(phi) + (phi + s * ALPHA) * Math.sin(phi));
export const wv = (phi: number, s: number): number => A * (Math.sin(phi) - (phi + s * ALPHA) * Math.cos(phi));

/** 주기 안의 자세 */
export interface Phase {
  sigma: number;
  /** 닫힌 주머니의 바깥쪽 닿는 곳 */
  phi1: number;
  /** 축 각(rad). 시계 방향으로 줄어든다 */
  theta: number;
}
export function phaseAt(t: number, out: Phase): Phase {
  const q = t / PERIOD;
  const sigma = q - Math.floor(q);
  out.sigma = sigma;
  out.phi1 = PE - TAU * sigma;
  out.theta = out.phi1 - Math.PI / 2;
  return out;
}

/** 갇힌 기체의 부피(%) — 넓이 비율 */
export const volumePct = (phi1: number): number => (100 * (phi1 - 1.5 * Math.PI)) / (PE - 1.5 * Math.PI);

// ───────────── 소용돌이 윤곽(평면 점열) ─────────────
function wallPts(a: number, b: number, s: number, n: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const p = a + ((b - a) * i) / n;
    out.push([wx(p, s), wv(p, s)]);
  }
  return out;
}

/** 끝 반원의 안쪽 점들. end = false 면 시작 끝(안벽 → 바깥벽, 볼록한 쪽 −(cos, sin)), true 면 바깥벽 → 안벽(볼록한 쪽 +(cos, sin)). includeEnd 면 마지막 점까지 */
export function capArc(phi: number, end: boolean, n: number, includeEnd = false): V2[] {
  const cx = (wx(phi, 1) + wx(phi, -1)) / 2;
  const cv = (wv(phi, 1) + wv(phi, -1)) / 2;
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const dx = end ? s : -s; // 시작점 방향(안쪽으로 향하는 (−sin, cos), 끝은 바깥 (sin, −cos))
  const dv = end ? -c : c;
  const ex = end ? c : -c;
  const ev = end ? s : -s;
  const r = T / 2;
  const out: V2[] = [];
  const last = includeEnd ? n : n - 1;
  for (let i = 1; i <= last; i++) {
    const b = (Math.PI * i) / n;
    out.push([cx + r * (Math.cos(b) * dx + Math.sin(b) * ex), cv + r * (Math.cos(b) * dv + Math.sin(b) * ev)]);
  }
  return out;
}

/** 고정 소용돌이 F 의 윤곽: 바깥벽 φs→φe, 끝 반원, 안벽 φe→φs, 시작 반원 */
export function fixedPoly(): V2[] {
  return [...wallPts(PS, PE, 1, WALL_SEG), ...capArc(PE, true, CAP_SEG), ...wallPts(PE, PS, -1, WALL_SEG), ...capArc(PS, false, CAP_SEG)];
}

/** F 의 조각: 바깥벽 oa→ob, 안벽 ib→ia. 끝이 φs/φe 이면 반원을 붙인다 */
export function piecePoly(oa: number, ob: number, ia: number, ib: number): V2[] {
  const nOut = Math.max(2, Math.ceil((WALL_SEG * Math.abs(ob - oa)) / (PE - PS)));
  const nIn = Math.max(2, Math.ceil((WALL_SEG * Math.abs(ib - ia)) / (PE - PS)));
  const out: V2[] = wallPts(oa, ob, 1, nOut);
  if (ob === PE && ib === PE) out.push(...capArc(PE, true, CAP_SEG));
  out.push(...wallPts(ib, ia, -1, nIn));
  if (oa === PS && ia === PS) out.push(...capArc(PS, false, CAP_SEG));
  return out;
}

/** v = 0 을 지나는 φ (바깥벽 s=+1, 안벽 s=−1). 각각 네 개(c1~c4) */
export function crossings(): { outer: number[]; inner: number[] } {
  const res = { outer: [] as number[], inner: [] as number[] };
  for (const [s, list] of [[1, res.outer], [-1, res.inner]] as [number, number[]][]) {
    const g = (p: number): number => Math.sin(p) - (p + s * ALPHA) * Math.cos(p);
    const step = 0.005;
    for (let p = PS; p < PE; p += step) {
      const g0 = g(p);
      const g1 = g(p + step);
      if (g0 === 0 || g0 * g1 < 0) {
        let lo = p;
        let hi = p + step;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          if (g(lo) * g(mid) <= 0) hi = mid;
          else lo = mid;
        }
        list.push((lo + hi) / 2);
      }
    }
  }
  return res;
}

/** 반쪽(v ≥ 0 = 세계 z ≤ 0) 고정 소용돌이 조각들의 (바깥 a, 바깥 b, 안 a, 안 b) */
export function farFixedPieces(): [number, number, number, number][] {
  const c = crossings();
  const o = c.outer;
  const i = c.inner;
  return [
    [PS, o[0]!, PS, i[0]!],
    [o[1]!, o[2]!, i[1]!, i[2]!],
    [o[3]!, PE, i[3]!, PE]
  ];
}
/** 움직이는 판의 반쪽: F 의 [c1, c2] · [c3, c4] 조각을 180° 돌린 것 */
export function farOrbitPieces(): [number, number, number, number][] {
  const c = crossings();
  const o = c.outer;
  const i = c.inner;
  return [
    [o[0]!, o[1]!, i[0]!, i[1]!],
    [o[2]!, o[3]!, i[2]!, i[3]!]
  ];
}

// ───────────── 기체 주머니 띠(버퍼를 한 번 만들고 점 자리만 고친다) ─────────────
export const BAND_N = 96;
export const BAND_VERTS = (BAND_N + 1) * 2;
export function bandIndex(): number[] {
  const idx: number[] = [];
  for (let i = 0; i < BAND_N; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  return idx;
}

/** 띠 하나: ψ ∈ [psi0, psi1], 칸마다 A = P(ψ, −1) 와 B = −P(ψ − π, +1) + r·u. flip 이면 모든 점을 r·u − x 로 */
export function writeBand(pos: Float32Array, psi0: number, psi1: number, ux: number, uy: number, flip: boolean, y: number): void {
  for (let i = 0; i <= BAND_N; i++) {
    const p = psi0 + ((psi1 - psi0) * i) / BAND_N;
    let ax = wx(p, -1);
    let av = wv(p, -1);
    let bx = -wx(p - Math.PI, 1) + ux;
    let bv = -wv(p - Math.PI, 1) + uy;
    if (flip) {
      ax = ux - ax;
      av = uy - av;
      bx = ux - bx;
      bv = uy - bv;
    }
    const k = i * 6;
    pos[k] = ax;
    pos[k + 1] = y;
    pos[k + 2] = -av;
    pos[k + 3] = bx;
    pos[k + 4] = y;
    pos[k + 5] = -bv;
  }
}

// 가운데 부채꼴: 꼭짓점 m = r·u/2, 테두리 = 고정 안벽 φs+π → φs (24칸), 시작 반원 8칸(끝점 포함) — 그리고 같은 점들을 r·u − x 로 뒤집은 것
const CORE_BASE: V2[] = [...wallPts(PSI_S, PS, -1, 24), ...capArc(PS, false, 8, true).slice(0)];
export const CORE_N = CORE_BASE.length; // 25 + 8 = 33
export const CORE_VERTS = 1 + 2 * CORE_N;
export function coreIndex(): number[] {
  const idx: number[] = [];
  const m = 2 * CORE_N;
  for (let i = 0; i < m; i++) idx.push(0, 1 + i, 1 + ((i + 1) % m));
  return idx;
}
export function writeCore(pos: Float32Array, ux: number, uy: number, y: number): void {
  pos[0] = ux / 2;
  pos[1] = y;
  pos[2] = -uy / 2;
  for (let i = 0; i < CORE_N; i++) {
    const p = CORE_BASE[i]!;
    const k = (1 + i) * 3;
    pos[k] = p[0];
    pos[k + 1] = y;
    pos[k + 2] = -p[1];
    const k2 = (1 + CORE_N + i) * 3;
    pos[k2] = ux - p[0];
    pos[k2 + 1] = y;
    pos[k2 + 2] = -(uy - p[1]);
  }
}
export const coreBasePts = (): V2[] => CORE_BASE;

// ───────────── 기체 점 ─────────────
export const DOT_G = 4; // 세대 g = 0~3 (g = 3 은 주기 이음매에서 곧게 가는 구간의 점이 튀지 않게 더했다)
export const DOT_K = 12;
export const DOT_COUNT = DOT_G * DOT_K * 2;

/** 점 하나의 평면 자리와 크기: out = [x, v, size]. 크기 0 이면 안 보임 */
export function dotAt(g: number, k: number, side: number, phi1: number, ux: number, uy: number, out: Float64Array): void {
  const lam = 0.3 + 0.05 * k;
  const big = phi1 + TAU * (1 - g);
  const psi = big - TAU + TAU * lam;
  const mu = k % 2 === 0 ? 0.62 : 0.38;
  const w = R * (1 - Math.cos(TAU * (1 - lam)));
  let size = Math.min(0.013, 0.3 * w);
  const rhoE = Math.min(0.03, w / 2);
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  if (psi > PE + 1.3 || psi < PSI_S - 1.9) return;
  if (psi > PE + 0.8) size *= (PE + 1.3 - psi) / 0.5;
  let x = 0;
  let v = 0;
  let straight = false;
  let s = 0;
  let hx = 0;
  let hv = 0;
  const H = (p: number, rho: number): void => {
    hx = wx(p, -1) + rho * -Math.sin(p);
    hv = wv(p, -1) + rho * Math.cos(p);
  };
  const Q = (p: number): void => {
    const ax = wx(p, -1);
    const av = wv(p, -1);
    const bx = -wx(p - Math.PI, 1) + ux;
    const bv = -wv(p - Math.PI, 1) + uy;
    x = ax + (bx - ax) * mu;
    v = av + (bv - av) * mu;
  };
  if (psi >= PSI_S + 0.7) Q(psi);
  else if (psi >= PSI_S) {
    const b = (PSI_S + 0.7 - psi) / 0.7;
    const rho = (w / 2) * (1 - b) + rhoE * b;
    Q(psi);
    H(psi, rho);
    x = x * (1 - b) + hx * b;
    v = v * (1 - b) + hv * b;
  } else if (psi >= PSI_S - 1.1) {
    H(psi, rhoE);
    x = hx;
    v = hv;
  } else {
    s = (PSI_S - 1.1 - psi) / 0.8;
    H(PSI_S - 1.1, rhoE);
    x = hx * (1 - s);
    v = hv * (1 - s);
    if (s > 0.7) size *= (1 - s) / 0.3;
    straight = true;
  }
  if (side === 1) {
    if (straight) {
      x = (ux - hx) * (1 - s);
      v = (uy - hv) * (1 - s);
    } else {
      x = ux - x;
      v = uy - v;
    }
  }
  out[0] = x;
  out[1] = v;
  out[2] = size;
}

// ───────────── 색 ─────────────
export const COL_SKY = 0x7cc8ff;
export const COL_PURPLE = 0xb06ad8;
export const COL_RED = 0xe8432e;

// ───────────── 얇은 관로 점(숨 쉬는 흐름) ─────────────
export const SUCTION_PATH: V2[] = [[-2.05, 1.44], [-1.12, 1.44], [-1.06, 1.62], [-1.06, 1.93], [-1.01, 1.95], [-1.005, 2.34]];
export const DISCHARGE_PATH: V2[] = [[0, 2.46], [0, 3.28]];

export interface PathInfo {
  pts: V2[];
  len: number[];
  total: number;
}
export function makePath(pts: V2[]): PathInfo {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, len, total: len[len.length - 1]! };
}
/** 길의 f(0~1) 지점 → out = [a, b] (SUCTION 은 (x, y), DISCHARGE 는 (x, y)) */
export function pathAt(p: PathInfo, f: number, out: Float64Array): void {
  const d = f * p.total;
  let i = 1;
  while (i < p.len.length - 1 && p.len[i]! < d) i++;
  const l0 = p.len[i - 1]!;
  const l1 = p.len[i]!;
  const u = l1 > l0 ? (d - l0) / (l1 - l0) : 0;
  out[0] = p.pts[i - 1]![0] + (p.pts[i]![0] - p.pts[i - 1]![0]) * u;
  out[1] = p.pts[i - 1]![1] + (p.pts[i]![1] - p.pts[i - 1]![1]) * u;
}
