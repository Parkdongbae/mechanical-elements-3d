// 146 낚시 릴의 풀림 조절 — 식(three 없음). 설계표 docs/modern100-sheets/146.md
// 물고기가 당기는 힘 P(t)(눈금), 풀림 힘 D = 2 + 8f, 줄에 걸린 힘 Tline = min(P, D),
// 줄이 풀리는 빠르기 v = κ·max(0, P − D), 풀린 길이 L = ∫v dt. 좌표는 세계 좌표.
export const DEG = Math.PI / 180;
export type V3 = [number, number, number];

export const PERIOD = 12;
export const KAPPA = 0.12;
export const R_WOUND = 0.25; // 감긴 줄 바깥 반지름(풀린 길이 → 실패 각)
export const AX_Y = 1.25; // 실패 축의 높이
export const LINE_LIMIT = 8; // 줄이 견디는 힘(모형 값)

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 물고기가 당기는 힘 꺾은선 (c, P) */
const PTS: [number, number][] = [
  [0, 1],
  [2, 4],
  [3, 9],
  [5, 9],
  [6, 3],
  [8, 3],
  [9, 7.5],
  [10, 7.5],
  [11, 2],
  [12, 1]
];

export const cOf = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;

/** 자동으로 당기는 힘 */
export function pAuto(t: number): number {
  const c = cOf(t);
  for (let i = 1; i < PTS.length; i++) {
    const a = PTS[i - 1]!;
    const b = PTS[i]!;
    if (c <= b[0]) return a[1] + ((b[1] - a[1]) * (c - a[0])) / (b[0] - a[0]);
  }
  return PTS[PTS.length - 1]![1];
}

/** 조임 손잡이 f(0~1) → 풀림 힘 */
export const dOf = (f: number): number => 2 + 8 * f;
/** 손잡이가 나사로 들어간 길이 */
export const knobIn = (f: number): number => 0.06 * f;
/** 용수철 길이(W1 앞면 x .555 → 손잡이 통 뒷면) */
export const springLen = (f: number): number => 0.125 - 0.06 * f;
/** 용수철이 줄어든 길이 */
export const squash = (f: number): number => 0.14 - springLen(f);

export const tLine = (p: number, d: number): number => Math.min(p, d);
/** 줄이 풀리는 빠르기(1초에 풀리는 줄의 길이) */
export const speedOf = (p: number, d: number): number => KAPPA * Math.max(0, p - d);

/** 한 마디(t0,p0)→(t1,p1) 에서 max(0, p − D) 를 t0 부터 upTo 까지 더한 값 */
function segInt(t0: number, p0: number, t1: number, p1: number, d: number, upTo: number): number {
  const h = t1 - t0;
  const u = clamp(upTo - t0, 0, h);
  if (u <= 0) return 0;
  const pu = p0 + ((p1 - p0) * u) / h;
  const a = p0 - d;
  const b = pu - d;
  if (a >= 0 && b >= 0) return ((a + b) / 2) * u;
  if (a <= 0 && b <= 0) return 0;
  if (a > 0) {
    const uz = (u * a) / (a - b);
    return (a * uz) / 2;
  }
  const uz = (u * -a) / (b - a);
  return (b * (u - uz)) / 2;
}

/** I(c, D) = ∫₀ᶜ max(0, P − D) dt (c 0~12) */
export function slipInt(c: number, d: number): number {
  let s = 0;
  for (let i = 1; i < PTS.length; i++) {
    const a = PTS[i - 1]!;
    const b = PTS[i]!;
    s += segInt(a[0], a[1], b[0], b[1], d, c);
  }
  return s;
}

/** 자동으로 풀린 줄의 길이 L(t) */
export function lAuto(t: number, f: number): number {
  const d = dOf(f);
  return KAPPA * (Math.floor(t / PERIOD) * slipInt(PERIOD, d) + slipInt(cOf(t), d));
}

/** 자동 실패 각 θ(t) — rotation.x = +θ */
export const thetaAuto = (t: number, f: number): number => lAuto(t, f) / R_WOUND;

// ───────────── 줄 길 ─────────────
/** 줄 걸이 바퀴 둘레(축 x .40): 중심 (y, z) = (1.605, 0), 반지름 .022 */
export const ROLLER_Y = 1.605;
export const ROLLER_R = 0.022;
export const LINE_X = 0.4;
/** 줄 중심이 바퀴 둘레를 도는 반지름(바퀴 .022 + 줄 반지름 .006: 줄이 바퀴 겉에 얹힌다) */
export const ARC_R = 0.028;

/** 줄이 실패에서 떨어지는 점 T: 바퀴의 닿는 점 Rf 에서 감긴 줄(r .25)에 그은 접선의 접점 */
export function tangentPoint(): V3 {
  const dy = ROLLER_Y - AX_Y;
  const dz = -ARC_R;
  const d = Math.hypot(dy, dz);
  const phi = Math.atan2(dz, dy) - Math.acos(R_WOUND / d);
  return [LINE_X, AX_Y + R_WOUND * Math.cos(phi), R_WOUND * Math.sin(phi)];
}

/** 대 끝 고리(대 끝에 닿는 작은 고리)의 중심 */
export const TIP_RING: V3 = [2.058, 1.915, 0];
export const LINE_END: V3 = [2.08, 1.4, 0];
export const G1: V3 = [0.95, 1.8, 0];
export const G2: V3 = [1.55, 1.875, 0];

/** 줄의 점열(고정): T → Rf → 바퀴 1/4 호 → Ro → G1 → G2 → 끝 고리 → E */
export function linePath(): V3[] {
  const pts: V3[] = [tangentPoint(), [LINE_X, ROLLER_Y, -ARC_R]];
  for (let k = 1; k <= 6; k++) {
    const a = (-90 + (90 * k) / 6) * DEG;
    pts.push([LINE_X, ROLLER_Y + ARC_R * Math.cos(a), ARC_R * Math.sin(a)]);
  }
  pts.push(G1, G2, TIP_RING, LINE_END);
  return pts;
}

export interface Path {
  pts: V3[];
  cum: number[];
  len: number;
}

export function makePath(pts: V3[]): Path {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1]! };
}

/** 길 위 s 의 점과 방향(단위) */
export function pathAt(p: Path, s: number, pos: V3, dir: V3): void {
  const q = clamp(s, 0, p.len);
  let i = 1;
  while (i < p.pts.length - 1 && p.cum[i]! < q) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.cum[i]! - p.cum[i - 1]!;
  const u = seg > 1e-9 ? (q - p.cum[i - 1]!) / seg : 0;
  for (let k = 0; k < 3; k++) {
    pos[k] = a[k]! + (b[k]! - a[k]!) * u;
    dir[k] = seg > 1e-9 ? (b[k]! - a[k]!) / seg : 0;
  }
}

export const N_MARKS = 10;
export const MARK_GAP = 0.25;
export const MARK_FADE = 0.05;
