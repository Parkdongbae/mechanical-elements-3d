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

// ───────────── 줄 걸이 젖히기(12-10 추가) ─────────────
// 줄 걸이 철사·줄 걸이 바퀴는 한 몸(줄 걸이)으로, 두 팔 끝을 잇는 경첩 축(x .44, z 0 를 지나는 y 방향 직선)을 축으로
// 실패 앞쪽을 넘어 반대쪽(+z)으로 넘어간다. 젖히면 줄은 바퀴에서 벗어나 실패 앞 끝(앞 테)을 넘어 고리처럼 풀리고,
// 실패는 돌지 않는다(판 묶음의 마찰이 쓰이지 않는다).
/** 경첩 축의 x(축 기준 좌표, 두 팔 끝) */
export const BAIL_X = 0.44;
/** 철사 양 끝의 높이(경첩 축 위, 축에서 ±) */
export const BAIL_HALF = 0.355;
/** 철사가 경첩 축에서 가장 멀리 나간 거리 — 넘어갈 때 조임 손잡이·앞 테를 비켜 가도록 반원(.355)보다 길게 */
export const BAIL_W = 0.58;
/** 젖힌 각(앞쪽을 넘어 200°, 몸통 쪽으로 20° 기운 자리에서 멈춤) */
export const BAIL_OPEN = 200 * DEG;
/** 여닫는 데 걸리는 시간(모형 초) */
export const BAIL_TIME = 0.5;
/** 줄 걸이를 젖혔을 때 줄이 앞 테를 스치며 받는 작은 힘(모형 값) */
export const D_OPEN = 0.2;
export const tLineOpen = (p: number): number => Math.min(p, D_OPEN);
export const speedOpen = (p: number): number => KAPPA * Math.max(0, p - D_OPEN);
/** 젖힌 채 자동 당김으로 실패 앞으로 벗겨진 줄의 길이(닫힌 식) */
export function lOpenAuto(t: number): number {
  return KAPPA * (Math.floor(t / PERIOD) * slipInt(PERIOD, D_OPEN) + slipInt(cOf(t), D_OPEN));
}
/** 줄 걸이 철사의 점(경첩 기준, 닫힌 자세): α 0~π → (0, y, z) */
export function bailPoint(a: number): V3 {
  return [0, BAIL_HALF * Math.cos(a), -BAIL_W * Math.sin(a)];
}
/** 경첩 둘레로 β 돌린 점(경첩 기준 (x, z) → 세계 방향). 닫힘 β 0, 젖힘 β BAIL_OPEN */
export function bailRot(p: V3, b: number): V3 {
  const c = Math.cos(b);
  const s = Math.sin(b);
  return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
}

/** 젖혔을 때 줄이 앞 테를 넘는 반지름(테 .30 + 줄 .006 + 현이 테를 깎지 않게 .003) */
export const LIP_R = 0.309;
/** 실패 앞 끝을 넘은 고리가 축 둘레를 도는 구간의 끝 x(조임 손잡이 앞면 .84 보다 앞) */
export const LOOP_X1 = 0.87;
/** 벗겨져 나가는 점이 도는 반지름(감긴 줄 .25 + 줄 반지름) */
export const R_PEEL = 0.256;
/** 젖혔을 때의 줄 점열(세계): 감긴 줄 앞 끝 → 앞 테 뒷벽 → 앞 테 위 → 축 둘레 한 바퀴 → 첫 줄 고리로 모이는 반 바퀴 → G1.
 *  phi0 = 줄이 감긴 줄에서 떨어지는 각(시간에 따라 줄어든다). 뒤쪽 점일수록 먼저 떨어진 줄이라 각이 크다. */
export function openLinePath(phi0: number): V3[] {
  const pts: V3[] = [];
  const at = (x: number, r: number, a: number): V3 => [x, AX_Y + r * Math.cos(a), r * Math.sin(a)];
  pts.push(at(0.62, 0.258, phi0));
  pts.push(at(0.634, LIP_R, phi0 + 0.15));
  const a2 = phi0 + 0.35;
  pts.push(at(0.706, LIP_R, a2));
  // 축 둘레 한 바퀴(반지름 그대로, x .706 → .87)
  const nA = 36;
  for (let k = 1; k <= nA; k++) {
    const u = k / nA;
    pts.push(at(0.706 + (LOOP_X1 - 0.706) * u, LIP_R, a2 + 2 * Math.PI * u));
  }
  // 첫 줄 고리로 모이는 반 바퀴(가운데가 축에서 G1 으로, 반지름 → 0)
  const a3 = a2 + 2 * Math.PI;
  const nB = 18;
  for (let k = 1; k <= nB; k++) {
    const u = k / nB;
    const cx = LOOP_X1 + (G1[0] - LOOP_X1) * u;
    const cy = AX_Y + (G1[1] - AX_Y) * u;
    const r = LIP_R * (1 - u);
    const a = a3 + Math.PI * u;
    pts.push([cx, cy + r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}
/** 젖혔을 때의 줄 뒷부분(고정): G1 → G2 → 끝 고리 → E */
export const openTail = (): V3[] => [G1, G2, TIP_RING, LINE_END];
/** 벗겨진 길이 → 떨어지는 각 */
export const peelAngle = (lo: number): number => 0.6 - lo / R_PEEL;
