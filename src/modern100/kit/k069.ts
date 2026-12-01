// 069 굴착기의 팔 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/069.md
// 좌표: x 오른쪽(굴착기의 앞), y 위, z 보는 쪽. 각은 +x 에서 위로 잰 세계각. 0·1단계의 팔 중심은 z 0.
// 0단계는 자세(α, rel, ρ)에서 길이를, 1단계는 길이에서 자세를 구한다. 모든 움직임은 시각 t 만의 닫힌 식(T = 16초).
export const DEG = Math.PI / 180;
export const PI = Math.PI;
export const PERIOD = 16;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** S(u) = u²(3−2u), 0~1 로 자른다 */
export function S(u: number): number {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
}
/** m(x, y, t0, t1) = x + (y − x) S((c − t0)/(t1 − t0)) */
export const mix = (x: number, y: number, c: number, t0: number, t1: number): number => x + (y - x) * S((c - t0) / (t1 - t0));
/** 1단계의 봉우리(0~1 밖은 0) */
export function Fpeak(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return 1.299038105676658 * Math.sin(PI * u) * Math.sin(2 * PI * u);
}
/** 각 차이를 −π~π 로 */
export function wrap(a: number): number {
  let x = (a + PI) % (2 * PI);
  if (x < 0) x += 2 * PI;
  return x - PI;
}

// ───────────── 치수 ─────────────
export const AX = -1.4;
export const AY = 1.25;
export const L1 = 1.85; // 큰 팔 A → B
export const L2 = 0.98; // 작은 팔 B → C
export const LT = 0.56; // 바가지 C → 날 끝 T
export const D1X = AX + 0.27; // 큰 팔 실린더의 고정 핀(세계)
export const D1Y = AY - 0.2;
export const E1L: readonly [number, number] = [0.9, 0.2]; // 큰 팔 로컬
export const FL: readonly [number, number] = [0.7, 0.52]; // 큰 팔 로컬
export const GL: readonly [number, number] = [-0.31, 0.12]; // 작은 팔 로컬
export const HL: readonly [number, number] = [0.1, 0.25];
export const ML: readonly [number, number] = [0.73, 0.04];
export const NLEN = 0.185; // C → N
export const NANG = 85 * DEG; // 바가지 로컬에서 N 의 방향
export const ELEV = 0.285; // 레버 M–K
export const GLNK = 0.27; // 링크 K–N

// 길이
export const BARREL: readonly number[] = [0.62, 0.98, 0.5]; // 큰 팔·팔꿈치·바가지 통의 길이
export const ROD: readonly number[] = [0.6, 0.74, 0.48]; // 막대의 길이
export const LEN_MIN: readonly number[] = [0.84, 1.16, 0.57];
export const LEN_MAX: readonly number[] = [1.0, 1.56, 0.9];

export interface Pose {
  alpha: number; // 큰 팔의 세계각
  psi: number; // 작은 팔
  beta: number; // 바가지
  rel: number; // ψ − α
  rho: number; // β − ψ
  bx: number;
  by: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  e1x: number;
  e1y: number;
  fx: number;
  fy: number;
  gx: number;
  gy: number;
  hx: number;
  hy: number;
  mx: number;
  my: number;
  kx: number;
  ky: number;
  nx: number;
  ny: number;
  /** 작은 팔 로컬의 K 와 N */
  klx: number;
  kly: number;
  nlx: number;
  nly: number;
  l1: number;
  l2: number;
  l3: number;
}
export const newPose = (): Pose => ({
  alpha: 0, psi: 0, beta: 0, rel: 0, rho: 0, bx: 0, by: 0, cx: 0, cy: 0, tx: 0, ty: 0, e1x: 0, e1y: 0, fx: 0, fy: 0, gx: 0, gy: 0, hx: 0, hy: 0,
  mx: 0, my: 0, kx: 0, ky: 0, nx: 0, ny: 0, klx: 0, kly: 0, nlx: 0, nly: 0, l1: 0, l2: 0, l3: 0
});

const ang = (x: number, y: number): number => Math.atan2(y, x);
const AC = (a: number, b: number, c: number): number => Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
const rotX = (x: number, y: number, a: number): number => x * Math.cos(a) - y * Math.sin(a);
const rotY = (x: number, y: number, a: number): number => x * Math.sin(a) + y * Math.cos(a);

// ───────────── 길이 → 각 ─────────────
/** 큰 팔: α = ang(D1−A) + AC(|D1−A|, |E1|, l1) − ang(E1) */
export function alphaOfLen(l1: number): number {
  const dx = D1X - AX;
  const dy = D1Y - AY;
  return ang(dx, dy) + AC(Math.hypot(dx, dy), Math.hypot(E1L[0], E1L[1]), l1) - ang(E1L[0], E1L[1]);
}
/** 팔꿈치: rel = wrap[ang(f) − AC(|f|, |G|, l2) − ang(G)], f = F − (L1, 0) */
export function relOfLen(l2: number): number {
  const fx = FL[0] - L1;
  const fy = FL[1];
  return wrap(ang(fx, fy) - AC(Math.hypot(fx, fy), Math.hypot(GL[0], GL[1]), l2) - ang(GL[0], GL[1]));
}
/** 바가지 실린더: 작은 팔 로컬의 K 와 N(둘 다 out 에), 그리고 ρ 를 돌려준다 */
export function kOfLen(l3: number, out: { klx: number; kly: number; nlx: number; nly: number }): number {
  const hx = HL[0] - ML[0];
  const hy = HL[1] - ML[1];
  const eta = ang(hx, hy) - AC(Math.hypot(hx, hy), ELEV, l3);
  const kx = ML[0] + ELEV * Math.cos(eta);
  const ky = ML[1] + ELEV * Math.sin(eta);
  const ax = L2 - kx;
  const ay = 0 - ky;
  const d = Math.hypot(ax, ay);
  const q = (GLNK * GLNK - NLEN * NLEN + d * d) / (2 * d);
  const v = Math.sqrt(Math.max(0, GLNK * GLNK - q * q));
  const nx = kx + (q * ax) / d + (v * -ay) / d;
  const ny = ky + (q * ay) / d + (v * ax) / d;
  out.klx = kx;
  out.kly = ky;
  out.nlx = nx;
  out.nly = ny;
  return wrap(ang(nx - L2, ny) - NANG);
}

// ───────────── 각 → 길이 ─────────────
/** 작은 팔 로컬에서 ρ 로 정해진 N 과, M 중심 e 원과 N 중심 g 원의 교점 가운데 M→N 왼쪽(+)인 K */
export function kOfRho(rho: number, out: { klx: number; kly: number; nlx: number; nly: number }): void {
  const nx = L2 + NLEN * Math.cos(rho + NANG);
  const ny = NLEN * Math.sin(rho + NANG);
  const dx = nx - ML[0];
  const dy = ny - ML[1];
  const d = Math.hypot(dx, dy);
  const a = (ELEV * ELEV - GLNK * GLNK + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ELEV * ELEV - a * a));
  const ux = dx / d;
  const uy = dy / d;
  out.klx = ML[0] + ux * a - uy * h;
  out.kly = ML[1] + uy * a + ux * h;
  out.nlx = nx;
  out.nly = ny;
}

/** α, ψ, β 와 K 의 로컬에서 모든 점과 길이를 채운다 */
function fill(o: Pose): Pose {
  const a = o.alpha;
  const p = o.psi;
  o.rel = wrap(p - a);
  o.rho = wrap(o.beta - p);
  o.bx = AX + L1 * Math.cos(a);
  o.by = AY + L1 * Math.sin(a);
  o.cx = o.bx + L2 * Math.cos(p);
  o.cy = o.by + L2 * Math.sin(p);
  o.tx = o.cx + LT * Math.cos(o.beta);
  o.ty = o.cy + LT * Math.sin(o.beta);
  o.e1x = AX + rotX(E1L[0], E1L[1], a);
  o.e1y = AY + rotY(E1L[0], E1L[1], a);
  o.fx = AX + rotX(FL[0], FL[1], a);
  o.fy = AY + rotY(FL[0], FL[1], a);
  o.gx = o.bx + rotX(GL[0], GL[1], p);
  o.gy = o.by + rotY(GL[0], GL[1], p);
  o.hx = o.bx + rotX(HL[0], HL[1], p);
  o.hy = o.by + rotY(HL[0], HL[1], p);
  o.mx = o.bx + rotX(ML[0], ML[1], p);
  o.my = o.by + rotY(ML[0], ML[1], p);
  o.kx = o.bx + rotX(o.klx, o.kly, p);
  o.ky = o.by + rotY(o.klx, o.kly, p);
  o.nx = o.bx + rotX(o.nlx, o.nly, p);
  o.ny = o.by + rotY(o.nlx, o.nly, p);
  o.l1 = Math.hypot(D1X - o.e1x, D1Y - o.e1y);
  o.l2 = Math.hypot(o.fx - o.gx, o.fy - o.gy);
  o.l3 = Math.hypot(o.hx - o.kx, o.hy - o.ky);
  return o;
}

/** 자세(α, rel, ρ)에서 — 0단계 */
export function poseFromAngles(alpha: number, rel: number, rho: number, o: Pose): Pose {
  o.alpha = alpha;
  o.psi = alpha + rel;
  o.beta = o.psi + rho;
  kOfRho(rho, o);
  return fill(o);
}
/** 세 길이에서 — 1단계 */
export function poseFromLengths(l1: number, l2: number, l3: number, o: Pose): Pose {
  o.alpha = alphaOfLen(l1);
  o.psi = o.alpha + relOfLen(l2);
  o.beta = o.psi + kOfLen(l3, o);
  return fill(o);
}

// ───────────── 0단계의 자세 ─────────────
export const GROUND_Y = 0.75;
export const XQ = 0.02;
export const RQ = 1.2;
export const HALFW = 0.58;
export const A0 = Math.asin(HALFW / RQ);
export const YQ = GROUND_Y + Math.sqrt(RQ * RQ - HALFW * HALFW);

/** 날 끝이 원호의 a 에 있을 때 α, rel, ρ(두 팔은 팔꿈치가 위로 간 해) */
export function scrapeAngles(a: number, out: [number, number, number]): void {
  const beta = -97 * DEG + a;
  const tx = XQ + RQ * Math.sin(a);
  const ty = YQ - RQ * Math.cos(a);
  const cx = tx - LT * Math.cos(beta);
  const cy = ty - LT * Math.sin(beta);
  const dx = cx - AX;
  const dy = cy - AY;
  const d = Math.hypot(dx, dy);
  const alpha = Math.atan2(dy, dx) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const psi = Math.atan2(dy - L1 * Math.sin(alpha), dx - L1 * Math.cos(alpha));
  out[0] = alpha;
  out[1] = wrap(psi - alpha);
  out[2] = wrap(beta - psi);
}
const _s: [number, number, number] = [0, 0, 0];
scrapeAngles(A0, _s);
export const AS = _s[0];
export const RELS = _s[1];
export const RHOS = _s[2];
scrapeAngles(-A0, _s);
export const AE = _s[0];
export const RELE = _s[1];
export const RHOE = _s[2];

/** 0단계 한 주기의 α, rel, ρ. c = mod(t, 16) */
export function digAngles(c: number, out: [number, number, number]): void {
  if (c < 3) {
    out[0] = mix(38 * DEG, AS, c, 1.7, 2.7);
    out[1] = mix(-69 * DEG, RELS, c, 0.3, 1.6);
    out[2] = RHOS;
  } else if (c < 6) {
    const u = S((c - 3) / 3);
    scrapeAngles(A0 * (1 - 2 * u), out);
  } else {
    out[0] = mix(AE, 38 * DEG, c, 7.3, 8.5);
    out[1] = mix(RELE, -69 * DEG, c, 8.7, 10.2);
    let rho: number;
    if (c < 8.6) rho = mix(RHOE, -60 * DEG, c, 6.1, 7.2);
    else if (c < 10.3) rho = mix(-60 * DEG, -100 * DEG, c, 8.7, 10.2);
    else if (c < 12.4) rho = mix(-100 * DEG, 33 * DEG, c, 10.4, 12.0);
    else rho = mix(33 * DEG, RHOS, c, 12.6, 13.6);
    out[2] = rho;
  }
}
const _d: [number, number, number] = [0, 0, 0];
export function digPose(c: number, o: Pose): Pose {
  digAngles(c, _d);
  return poseFromAngles(_d[0], _d[1], _d[2], o);
}

/** 긁는 동안 날 끝이 원호 위에서 있는 각 a(c<3 이면 a0, c≥6 이면 −a0) */
export function bladeAngle(c: number): number {
  if (c <= 3) return A0;
  if (c >= 6) return -A0;
  return A0 * (1 - 2 * S((c - 3) / 3));
}

// ───────────── 1단계: 길이에서 ─────────────
/** 큰 팔(조작 중 75%)·팔꿈치·바가지의 % */
export function linkPercent(c: number, o: [number, number, number]): void {
  o[0] = 75 + 25 * Fpeak((c - 0.4) / 4.6);
  o[1] = 50 + 50 * Fpeak((c - 5.6) / 4.6);
  o[2] = 50 + 50 * Fpeak((c - 10.8) / 4.6);
}
export const lenBoom = (pct: number): number => 0.84 + 0.16 * (pct / 100);
export const lenElbow = (pct: number): number => 1.16 + 0.34 * (pct / 100);
export const lenBucket = (pct: number): number => 0.58 + 0.3 * (pct / 100);
export function linkPose(boomPct: number, elbowPct: number, bucketPct: number, o: Pose): Pose {
  return poseFromLengths(lenBoom(boomPct), lenElbow(elbowPct), lenBucket(bucketPct), o);
}

// ───────────── 흙 ─────────────
export const NC = 120;
export const SOIL_IN = 1.134;
export const DA = (2 * A0) / NC;
/** 칸 k(오른쪽 a0 에서 시작, k=0)의 가운데 각 */
export const cellAngle = (k: number): number => A0 - (k + 0.5) * DA;
export const cellInner = (k: number): number => Math.max(SOIL_IN, (YQ - GROUND_Y) / Math.cos(cellAngle(k)));
const cellArea: number[] = [];
export const CUM: number[] = [0];
for (let k = 0; k < NC; k++) {
  const r = cellInner(k);
  cellArea.push(0.5 * (RQ * RQ - r * r) * DA);
  CUM.push(CUM[k]! + cellArea[k]!);
}
export const SOIL_TOTAL = CUM[NC]!;
/** 날 끝이 a 에 있을 때 없어진 흙의 비율(0~1) */
export function removedFraction(a: number): number {
  const p = clamp((A0 - a) / DA, 0, NC);
  const i = Math.min(NC - 1, Math.floor(p));
  return (CUM[i]! + (p - i) * cellArea[i]!) / SOIL_TOTAL;
}
/** 땅의 왼쪽 칸이 몇 개 남아 있나(왼쪽에서부터 센다). c<3 전부, 긁는 동안 날 끝 왼쪽, 6~13.8 없음, 13.8~15.4 왼쪽부터 되돌림 */
export function groundCells(c: number): number {
  if (c < 3) return NC;
  if (c < 6) {
    const a = bladeAngle(c);
    // 왼쪽 j(0 = 가장 왼쪽)의 가운데 각 = −a0 + (j + .5)·da ≤ a
    return clamp(Math.floor((a + A0) / DA - 0.5) + 1, 0, NC);
  }
  if (c < 13.8) return 0;
  if (c < 15.4) return Math.floor(NC * S((c - 13.8) / 1.6));
  return NC;
}

// 쏟는 24알
export const NG = 24;
export const GRAIN_R = 0.045;
export const BOX_TOP = 0.885; // 알이 닿는 높이(통 바닥 y .79 + 알 r .045 + 흙 살짝)
export const tGrain = (i: number): number => 11.15 + (0.7 * (i + 0.5)) / NG;
export const grainLocal = (i: number): [number, number, number] => [
  0.36 + (0.16 * ((7 * i) % 24)) / 23,
  -0.03,
  -0.2 + (0.4 * ((11 * i) % 24)) / 23
];
export interface Grain {
  x: number;
  y: number;
  z: number;
  t0: number;
  t1: number;
}
export const GRAINS: Grain[] = [];
{
  const p = newPose();
  for (let i = 0; i < NG; i++) {
    const t0 = tGrain(i);
    digPose(t0, p);
    const [lx, ly, lz] = grainLocal(i);
    const x = p.cx + rotX(lx, ly, p.beta);
    const y = p.cy + rotY(lx, ly, p.beta);
    GRAINS.push({ x, y, z: lz, t0, t1: t0 + Math.sqrt(Math.max(0, (y - BOX_TOP) / 2.5)) });
  }
}
/** 알 i 의 y(c) — 놓기 전·닿은 뒤는 null */
export function grainY(i: number, c: number): number | null {
  const g = GRAINS[i]!;
  if (c < g.t0 || c >= g.t1) return null;
  return g.y - 2.5 * (c - g.t0) * (c - g.t0);
}
/** 바가지 흙의 비율 f(0~1) */
export function bucketSoilFrac(c: number): number {
  if (c < 3) return 0;
  if (c < 6) return removedFraction(bladeAngle(c));
  let s = 0;
  for (let i = 0; i < NG; i++) s += S((c - tGrain(i)) / 0.1);
  return 1 - s / NG;
}
/** 통 흙의 비율(0~1) */
export function boxSoilFrac(c: number): number {
  let s = 0;
  for (let i = 0; i < NG; i++) s += S((c - GRAINS[i]!.t1) / 0.1);
  s /= NG;
  if (c >= 13.8 && c < 15.4) s *= 1 - S((c - 13.8) / 1.6);
  else if (c >= 15.4) s = 0;
  return s;
}

/** 0단계의 「지금 하는 일」 번호 */
export function stepOf(c: number): number {
  const edges = [1.6, 2.7, 3, 6, 7.2, 8.5, 10.2, 11.15, 12.5];
  for (let i = 0; i < edges.length; i++) if (c < edges[i]!) return i;
  return edges.length;
}

// ───────────── 2단계: 기름의 길 ─────────────
export const SP = 0.14; // 점 간격
export const OIL_T = 16;
export const L_IN = 1.17;
export const L_A = 0.51 + 1.54 + 0.62; // 2.67
export const L_B = 0.75 + 0.74 + 0.38; // 1.87
export const L_E = 0.85;
export const L_CONN = 0.3;
/** 막대의 나온 길이 x */
export function rodX(c: number): number {
  return 1.1 * (S((c - 1.5) / 3.5) - S((c - 9.3) / 3.5));
}
/** 밸브 막대의 자리 σ(0 은 가운데, 음수는 왼쪽 = 펴기) */
export function spoolSigma(c: number): number {
  return -0.15 * (S((c - 0.8) / 0.4) - S((c - 5.2) / 0.4)) + 0.15 * (S((c - 8.6) / 0.4) - S((c - 13) / 0.4));
}
export const openOf = (sigma: number): number => Math.max(0, Math.min(0.12, Math.abs(sigma) - 0.03));
export interface OilState {
  c: number;
  x: number;
  sigma: number;
  open: number;
  /** 점 무늬의 위상(길이) — 각 길의 u = mod(위상, SP) + j·SP */
  inP: number;
  aP: number;
  bP: number;
  eaP: number;
  ebP: number;
  /** 밸브 속 잇는 길(IN→A/B, A→EA, B→EB) */
  connIn: number;
  connEA: number;
  connEB: number;
  /** 기름통 윗면의 높이 */
  level: number;
  /** 길과 방의 색 섞임: 0 주황 · 빨강으로 · 노랑으로 */
  redA: number;
  yelA: number;
  redB: number;
  yelB: number;
  redIn: number;
}
export const newOil = (): OilState => ({ c: 0, x: 0, sigma: 0, open: 0, inP: 0, aP: 0, bP: 0, eaP: 0, ebP: 0, connIn: 0, connEA: 0, connEB: 0, level: 0.46, redA: 0, yelA: 0, redB: 0, yelB: 0, redIn: 0 });
export function oilAt(t: number, o: OilState): OilState {
  const n = Math.floor(t / OIL_T);
  const c = t - n * OIL_T;
  const x = rodX(c);
  const p = x / 1.1;
  const sg = spoolSigma(c);
  const vc = 12 * SP * p;
  const vr = 9 * SP * p;
  const din = 21 * n * SP + (c < 8.6 ? vc : 12 * SP + 9 * SP - vr);
  const dea = 12 * n * SP + (c < 8.6 ? 0 : 12 * SP - vc);
  const deb = 9 * n * SP + (c < 8.6 ? vr : 9 * SP);
  const phi = -(L_IN + L_CONN);
  o.c = c;
  o.x = x;
  o.sigma = sg;
  o.open = openOf(sg);
  o.inP = din;
  o.aP = vc + phi;
  o.bP = -vr + phi;
  o.eaP = dea - phi - L_CONN;
  o.ebP = deb - phi - L_CONN;
  o.connIn = din - L_IN;
  o.connEA = dea - phi;
  o.connEB = deb - phi;
  o.level = 0.46 - 0.060273 * p;
  o.redA = S((-sg - 0.03) / 0.12);
  o.yelA = S((sg - 0.03) / 0.12);
  o.redB = S((sg - 0.03) / 0.12);
  o.yelB = S((-sg - 0.03) / 0.12);
  o.redIn = S((Math.abs(sg) - 0.03) / 0.12);
  return o;
}
