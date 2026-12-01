// 072 지게차의 올림 기둥 — 움직임의 식(모양 없음). 모든 값은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 기둥의 로컬(+x 포크 쪽, +y 위). h = 실린더와 안 기둥이 올라간 거리, 포크는 땅에서 2h.
// 다른 파일을 부르지 않으므로 node 로 바로 검산할 수 있다.

export const PERIOD = 15;
export const DEG = Math.PI / 180;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** 0~1 로 자른 5차 완만 곡선(양 끝의 속도와 가속도가 0) */
export function Q(u: number): number {
  const x = clamp01(u);
  return x * x * x * (10 - 15 * x + 6 * x * x);
}

// ───────────── 올림·내림 ─────────────
export const HMAX = 0.7;
/** 실린더·안 기둥·사슬 바퀴의 높이 h(시각 t) */
export function hAt(t: number): number {
  const c = mod(t, PERIOD);
  return HMAX * (Q((c - 1) / 5) - Q((c - 8) / 5.5));
}
/** h 의 변화 빠르기(±1e-4 초 차분) */
export function hvAt(t: number): number {
  return (hAt(t + 1e-4) - hAt(t - 1e-4)) / 2e-4;
}

// ───────────── 사슬 ─────────────
/** 사슬 바퀴의 핀 중심 반지름 */
export const R_PIN = 0.1;
export const PI_R = Math.PI * R_PIN;
/** 고정 핀(바깥 기둥의 사슬 묶은 곳) */
export const ANCH_X = -0.1;
export const ANCH_Y = 0.5;
/** 포크 받침 쪽 끝 핀의 x 와 h = 0 일 때의 y */
export const LUG_X = 0.1;
export const LUG_Y = 0.62;
/** 사슬 바퀴 중심 높이(h = 0) */
export const WHEEL_Y = 1.66;
export const REAR0 = 1.16;
export const FRONT0 = 1.04;
/** 사슬 전체 길이(늘 일정) */
export const S_TOTAL = REAR0 + FRONT0 + PI_R;
export const N_LINK = 50;
export const LINK_PITCH = S_TOTAL / N_LINK;

/** 고정 끝에서 잰 길이 s 인 점(핀 중심선) */
export function chainAt(s: number, h: number, out: [number, number]): void {
  const Lr = REAR0 + h;
  if (s <= Lr) {
    out[0] = ANCH_X;
    out[1] = ANCH_Y + s;
    return;
  }
  const q = s - Lr;
  if (q < PI_R) {
    const a = q / R_PIN;
    out[0] = -R_PIN * Math.cos(a);
    out[1] = WHEEL_Y + h + R_PIN * Math.sin(a);
    return;
  }
  out[0] = R_PIN;
  out[1] = WHEEL_Y + h - (q - PI_R);
}

/** 사슬 바퀴가 안 기둥에서 본 각(반시계 +) */
export const wheelRot = (h: number): number => h / R_PIN;
/** 안 기둥·받침의 굴림 바퀴(반지름 0.088)의 각 */
export const ROLL_R = 0.088;
export const rollRot = (h: number): number => -h / ROLL_R;

// ───────────── 기름 ─────────────
export const DOT_STEP = 0.12;
export const VOL_SCALE = 1.44;
/** 올리는 누적량, 내리는 누적량 */
export const vUp = (c: number): number => VOL_SCALE * Q((c - 1) / 5);
export const vDown = (c: number): number => VOL_SCALE * Q((c - 8) / 5.5);
/** 올림 밸브 · 내림 조절 밸브의 열림(0~1) */
export const openRaise = (c: number): number => Q((c - 0.7) / 0.3) * (1 - Q((c - 6) / 0.3));
export const openLower = (c: number): number => Q((c - 7.7) / 0.3) * (1 - Q((c - 13.5) / 0.3));
export const raiseBarRot = (c: number): number => (Math.PI / 2) * (1 - openRaise(c));
export const lowerBarRot = (c: number): number => (Math.PI / 4) * (2 - openLower(c));
/** 펌프의 각(올릴 때 여섯 바퀴, 시계 방향) */
export const pumpRot = (c: number): number => -12 * Math.PI * Q((c - 1) / 5);
/** 기름통의 기름 윗면(h 가 커질수록 내려간다) */
export const TANK_AREA = 0.64 * 0.34;
export const CYL_VOL = 0.005497787;
export const tankTop = (h: number): number => 0.52 - (CYL_VOL * (h / HMAX)) / TANK_AREA;

// ───────────── 관의 길(기름 점이 가는 길) ─────────────
export interface Path {
  n: number;
  x: Float64Array;
  y: Float64Array;
  cum: Float64Array;
  len: number;
}

/** 꺾은선의 모서리를 반지름 rad 로 둥글게 한 점열(일직선인 꼭짓점은 그대로) */
export function buildPath(pts: readonly (readonly [number, number])[], rad = 0.04, arcSeg = 8): Path {
  const px: number[] = [];
  const py: number[] = [];
  px.push(pts[0]![0]);
  py.push(pts[0]![1]);
  for (let i = 1; i + 1 < pts.length; i++) {
    const P = pts[i]!;
    const A = pts[i - 1]!;
    const B = pts[i + 1]!;
    let ux = A[0] - P[0];
    let uy = A[1] - P[1];
    let vx = B[0] - P[0];
    let vy = B[1] - P[1];
    const lu = Math.hypot(ux, uy);
    const lv = Math.hypot(vx, vy);
    ux /= lu;
    uy /= lu;
    vx /= lv;
    vy /= lv;
    const cr = ux * vy - uy * vx;
    if (Math.abs(cr) < 1e-9) {
      px.push(P[0]);
      py.push(P[1]);
      continue;
    }
    const cosT = ux * vx + uy * vy;
    const th = Math.acos(Math.max(-1, Math.min(1, cosT)));
    const t = rad / Math.tan(th / 2);
    const bx = ux + vx;
    const by = uy + vy;
    const bl = Math.hypot(bx, by);
    const cd = rad / Math.sin(th / 2);
    const cx = P[0] + (bx / bl) * cd;
    const cy = P[1] + (by / bl) * cd;
    const t1x = P[0] + ux * t;
    const t1y = P[1] + uy * t;
    const t2x = P[0] + vx * t;
    const t2y = P[1] + vy * t;
    const a1 = Math.atan2(t1y - cy, t1x - cx);
    let a2 = Math.atan2(t2y - cy, t2x - cx);
    let da = a2 - a1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    a2 = a1 + da;
    for (let k = 0; k <= arcSeg; k++) {
      const a = a1 + (da * k) / arcSeg;
      px.push(cx + rad * Math.cos(a));
      py.push(cy + rad * Math.sin(a));
    }
  }
  px.push(pts[pts.length - 1]![0]);
  py.push(pts[pts.length - 1]![1]);
  const n = px.length;
  const cum = new Float64Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1]! + Math.hypot(px[i]! - px[i - 1]!, py[i]! - py[i - 1]!);
  return { n, x: Float64Array.from(px), y: Float64Array.from(py), cum, len: cum[n - 1]! };
}

/** 길의 시작에서 d 만큼 간 점 */
export function pathAt(p: Path, d: number, out: [number, number]): void {
  const dd = clamp(d, 0, p.len);
  let lo = 0;
  let hi = p.n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p.cum[mid]! <= dd) lo = mid;
    else hi = mid;
  }
  const seg = p.cum[hi]! - p.cum[lo]!;
  const f = seg > 1e-12 ? (dd - p.cum[lo]!) / seg : 0;
  out[0] = p.x[lo]! + (p.x[hi]! - p.x[lo]!) * f;
  out[1] = p.y[lo]! + (p.y[hi]! - p.y[lo]!) * f;
}

// 세계 좌표(2단계). J = (−0.70, 0.80) 에서 올림 길·내림 길·공통 길이 만난다.
export const J: readonly [number, number] = [-0.7, 0.8];
export const PORT_X = -0.17;
export const PORT_Y = 0.345;
export const PUMP_C: readonly [number, number] = [-1.8, 1.3];
export const RAISE_V_C: readonly [number, number] = [-1.2, 1.3];
export const LOWER_V_C: readonly [number, number] = [-1.12, 0.8];
/** 점이 지나는 길(펌프 속은 가려진다) */
export const RAISE_PTS: readonly (readonly [number, number])[] = [[-1.8, 0.35], [-1.8, 1.17], [-1.8, 1.3], [-1.67, 1.3], [-0.7, 1.3], [-0.7, 0.8]];
export const COMMON_PTS: readonly (readonly [number, number])[] = [[-0.7, 0.8], [-0.7, PORT_Y], [PORT_X, PORT_Y]];
export const RETURN_PTS: readonly (readonly [number, number])[] = [[-0.7, 0.8], [-1.55, 0.8], [-1.55, 0.35]];
/** 관(모양)의 중심선 */
export const SUCTION_PTS: readonly (readonly [number, number])[] = [[-1.8, 0.35], [-1.8, 1.17]];
export const OUT_PTS: readonly (readonly [number, number])[] = [[-1.67, 1.3], [-0.7, 1.3], [-0.7, PORT_Y], [PORT_X, PORT_Y]];
export const RETURN_TUBE_PTS: readonly (readonly [number, number])[] = [[-1.55, 0.35], [-1.55, 0.8], [-0.7, 0.8]];

// ───────────── 글 ─────────────
/** 2단계 「지금」 */
export function phase2(c: number): number {
  return c >= 1 && c < 6 ? 0 : c >= 6 && c < 8 ? 1 : c >= 8 && c < 13.5 ? 2 : 3;
}
