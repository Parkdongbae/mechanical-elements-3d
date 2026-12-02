// 042 안전벨트 잠금 — 식과 윤곽(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/042.md
// 주기 15초, 모든 값은 시각 p 만의 닫힌 식이다. 화면의 오른쪽(+x)이 차의 앞쪽, 통은 벨트가 풀릴 때 정면에서 반시계(+).
// 윤곽 점은 모두 (x, y) 이고 회전축 O 가 원점인 로컬 좌표(통에 붙은 판·톱니바퀴·고정 톱니), 걸쇠는 회전 핀 P 가 원점이다.
export const DEG = Math.PI / 180;
export const PERIOD = 15;
export type V2 = [number, number];

/** S(u) = u²(3 − 2u), u 는 0~1 로 자른다 */
export const S = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
export const wrap = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;

// ───────────── 통·톱니바퀴·멈춤쇠 ─────────────
export const Q_LOCK = 26; // 통이 잠기는 각(°)
export const W_STOP = 6; // 톱니바퀴가 걸쇠에 걸려 서는 각(°)
export const E_MAX = 0.17; // 멈춤쇠가 나오는 길이
export const D_MAX = 20; // 통이 톱니바퀴보다 더 도는 각(°) = Q_LOCK − W_STOP

/** 통의 돈 각 q(°). 0 / 150S / 150 / 150[1−S] / 0 / 26S / 26 / 26[1−S] / 0 */
export function qDeg(t: number): number {
  const p = wrap(t);
  if (p < 1) return 0;
  if (p < 3) return 150 * S((p - 1) / 2);
  if (p < 3.6) return 150;
  if (p < 5.6) return 150 * (1 - S((p - 3.6) / 2));
  if (p < 6.9) return 0;
  if (p < 7.5) return Q_LOCK * S((p - 6.9) / 0.6);
  if (p < 9) return Q_LOCK;
  if (p < 10.2) return Q_LOCK * (1 - S((p - 9) / 1.2));
  return 0;
}
/** 톱니바퀴의 돈 각 w(°): p < 6.9 이면 q, 그 뒤에는 min(q, 6°) */
export function wDeg(t: number): number {
  const p = wrap(t);
  const q = qDeg(p);
  return p < 6.9 ? q : Math.min(q, W_STOP);
}
/** 통이 톱니바퀴보다 더 돈 각 Δ = q − w (°, 0~20) */
export const deltaDeg = (t: number): number => qDeg(t) - wDeg(t);
/** 멈춤쇠가 나온 길이 e = 0.17·Δ/20° */
export const eOf = (t: number): number => (E_MAX * deltaDeg(t)) / D_MAX;

/** 톱니바퀴가 서는 시각(q = 6°)과 풀리기 시작하는 시각 */
function solveS(target: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (S(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const T_WHEEL_STOP = 6.9 + 0.6 * solveS(W_STOP / Q_LOCK); // 7.0869
export const T_WHEEL_FREE = 9 + 1.2 * (1 - solveS(W_STOP / Q_LOCK)); // 9.8260

/** 벨트가 풀린 길이(통 반지름 0.45 × q) — 평소 150° 에서 1.178, 급정거에서 0.2042 */
export const R_SPOOL = 0.45;
export const beltOut = (t: number): number => R_SPOOL * qDeg(t) * DEG;

// ───────────── 구슬·접시·걸쇠 ─────────────
export const TILT = 25 * DEG; // 접시 비탈
export const DM = 0.16 / Math.cos(TILT); // 구슬이 비탈을 따라 간 최대 길이 0.1765405
export const BALL_R = 0.2;
export const BALL_C0: V2 = [0.3, 0.61];
export const PIVOT: V2 = [1.05, 0.81]; // 걸쇠의 회전 핀 P

/** 구슬이 접시의 비탈을 따라 간 길이 d */
export function dOf(t: number): number {
  const p = wrap(t);
  if (p < 6.5) return 0;
  if (p < 6.8) return DM * ((p - 6.5) / 0.3) ** 2;
  if (p < 8) return DM;
  if (p < 8.35) return DM * (1 - ((p - 8) / 0.35) ** 2);
  return 0;
}
export const ballCenter = (d: number): V2 => [BALL_C0[0] + d * Math.cos(TILT), BALL_C0[1] + d * Math.sin(TILT)];
/** 걸쇠의 왼쪽 끝이 올라간 각 λ(rad) — 밑면의 선이 구슬에 접하고 P 를 지난다 */
export function lamOfD(d: number): number {
  const [cx, cy] = ballCenter(d);
  const D = Math.hypot(PIVOT[0] - cx, cy - PIVOT[1]);
  return Math.asin(BALL_R / D) + Math.atan2(cy - PIVOT[1], PIVOT[0] - cx);
}
export const LAMBDA_E = lamOfD(DM); // 7.3661844°
/** 걸쇠 λ(rad) */
export function lambdaOf(t: number): number {
  const p = wrap(t);
  if (p < 6.5) return 0;
  if (p < 6.8) return lamOfD(dOf(p));
  if (p < 10.2) return LAMBDA_E;
  if (p < 10.5) return LAMBDA_E * (1 - ((p - 10.2) / 0.3) ** 2);
  return 0;
}

// ───────────── 길(배경) ─────────────
/** 길이 움직인 거리 X(p). 한 주기에 9.5(선 간격 0.5 의 19배) */
export function roadX(t: number): number {
  const p = wrap(t);
  if (p < 6.5) return p;
  if (p < 8) return 6.5 + (p - 6.5) - (p - 6.5) ** 2 / 3;
  if (p < 10.5) return 7.25;
  return 7.25 + (p - 10.5) ** 2 / 9;
}

/** 지금 하는 일 */
export function doing(t: number): string {
  const p = wrap(t);
  if (p >= 1 && p < 3) return '천천히 풀림';
  if (p >= 3.6 && p < 5.6) return '태엽이 감음';
  if (p >= 6.5 && p < T_WHEEL_STOP) return '차가 급히 느려짐';
  if (p >= T_WHEEL_STOP && p < 7.5) return '톱니바퀴가 멈춤';
  if (p >= 7.5 && p < 9) return '통이 잠김';
  if (p >= 9 && p < 10.5) return '벨트가 조금 감기며 풀림';
  return '평소 상태';
}

// ───────────── 윤곽 ─────────────
const pol = (r: number, aDeg: number): V2 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];
/** 방향 φ(°) 에서 (옆 s: 반시계가 +, 바깥 u) → (x, y) */
export function sideOut(phiDeg: number, s: number, u: number): V2 {
  const c = Math.cos(phiDeg * DEG);
  const sn = Math.sin(phiDeg * DEG);
  return [u * c - s * sn, u * sn + s * c];
}

// 고정 안쪽 톱니(앞쪽 받침의 구멍): 18개, 간격 20°, 끝 0.88·뿌리 0.98, 걸리는 면은 중심 방향에서 반시계 쪽으로 0.08 떨어진 평행선
export const FT_N = 18;
export const FT_STEP = 20;
export const FT_PHI0 = 90;
export const FT_SIDE = 0.08;
export const FT_R_IN = 0.88;
export const FT_R_OUT = 0.98;
/** 구멍 윤곽(반시계). 면의 바깥 끝에서 시계 방향으로 18° 동안 반지름이 0.98 → 0.88, 그 뒤 면의 안쪽 끝까지 0.88 */
export function frameHolePts(): V2[] {
  const out: V2[] = [];
  const aOut = Math.asin(FT_SIDE / FT_R_OUT) / DEG;
  for (let k = 0; k < FT_N; k++) {
    const phi = FT_PHI0 + FT_STEP * k;
    for (let y = 18; y >= 0; y--) out.push(pol(FT_R_OUT - (0.1 * y) / 18, phi + aOut - y));
    // 면의 안쪽 끝(반지름 0.88)
    out.push(sideOut(phi, FT_SIDE, Math.sqrt(FT_R_IN * FT_R_IN - FT_SIDE * FT_SIDE)));
  }
  return out;
}
/** 걸리는 면의 두 점(중심 방향 φ 일 때 세계 좌표, O 가 원점): 바깥 → 안쪽 */
export function faceOfTooth(k: number): [V2, V2] {
  const phi = FT_PHI0 + FT_STEP * k;
  return [sideOut(phi, FT_SIDE, Math.sqrt(FT_R_OUT ** 2 - FT_SIDE ** 2)), sideOut(phi, FT_SIDE, Math.sqrt(FT_R_IN ** 2 - FT_SIDE ** 2))];
}

// 통에 붙은 판과 멈춤쇠(로컬 64° 방향)
export const PAWL_PHI = 64;
export const PAWL_HALF = 0.08;
export const CH_HALF = 0.082; // 판의 길 반폭(너비 0.164)
export const CH_U0 = 0.2; // 길의 안쪽 끝
export const CARRIER_R = 0.8;
/** 멈춤쇠 윤곽: [옆, 바깥] = (−0.08, 0.22), (0.08, 0.22), (0.08, 0.79), (−0.08, 0.73) — 통에 붙은 판의 좌표(나오기 전 자세) */
export function pawlPts(): V2[] {
  return [
    sideOut(PAWL_PHI, -PAWL_HALF, 0.22),
    sideOut(PAWL_PHI, PAWL_HALF, 0.22),
    sideOut(PAWL_PHI, PAWL_HALF, 0.79),
    sideOut(PAWL_PHI, -PAWL_HALF, 0.73)
  ];
}
/** 멈춤쇠 위의 점: [옆, 바깥] → 통에 붙은 판 좌표(나오기 전) */
export const pawlLocal = (s: number, u: number): V2 => sideOut(PAWL_PHI, s, u);
/** 앞쪽 원판(길이 뚫림): 바깥 원 r 0.8 에서 길의 두 모서리까지 + 길의 안쪽 끝 */
export function carrierFrontPts(): V2[] {
  const d = Math.asin(CH_HALF / CARRIER_R) / DEG;
  const out: V2[] = [];
  const a0 = PAWL_PHI + d;
  const a1 = PAWL_PHI + 360 - d;
  const n = Math.round(a1 - a0);
  for (let i = 0; i <= n; i++) out.push(pol(CARRIER_R, a0 + ((a1 - a0) * i) / n));
  out.push(sideOut(PAWL_PHI, -CH_HALF, CH_U0), sideOut(PAWL_PHI, CH_HALF, CH_U0));
  return out;
}

// 톱니바퀴: 24개, 끝 0.62·뿌리 0.52, 걸리는 면의 로컬 각 −96° + 15°k, 면의 반시계 쪽으로 반지름이 0.52 → 0.62
export const WT_N = 24;
export const WT_R_IN = 0.52;
export const WT_R_OUT = 0.62;
export function wheelPts(): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < WT_N; k++) {
    for (let y = 0; y <= 15; y++) out.push(pol(WT_R_IN + (0.1 * y) / 15, -96 + 15 * k + y));
  }
  return out;
}
/** 톱니바퀴 걸리는 면의 두 점(로컬, 안쪽 → 바깥) */
export const wheelFace = (k: number): [V2, V2] => [pol(WT_R_IN, -96 + 15 * k), pol(WT_R_OUT, -96 + 15 * k)];
/** 홈 가운데 선의 점: (0.28 + 0.17u, 64° + 20°u) */
export const slotCenter = (u: number): V2 => pol(0.28 + 0.17 * u, 64 + 20 * u);
export const SLOT_HALF = 0.042;
/** 홈 윤곽(21점 가운데 선 + 반폭 0.042 + 양 끝 둥글게) */
export function camSlotPts(): V2[] {
  const N = 20;
  const c: V2[] = [];
  for (let i = 0; i <= N; i++) c.push(slotCenter(i / N));
  const tang = (i: number): V2 => {
    const a = c[Math.max(0, i - 1)]!;
    const b = c[Math.min(N, i + 1)]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  };
  const left: V2[] = [];
  const right: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const t = tang(i);
    const nx = -t[1];
    const ny = t[0];
    left.push([c[i]![0] + SLOT_HALF * nx, c[i]![1] + SLOT_HALF * ny]);
    right.push([c[i]![0] - SLOT_HALF * nx, c[i]![1] - SLOT_HALF * ny]);
  }
  const out: V2[] = [...left];
  const cap = (centre: V2, t: V2, from: number): void => {
    const a = Math.atan2(t[1], t[0]);
    for (let s = 1; s < 12; s++) {
      const ang = a + from - (Math.PI * s) / 12;
      out.push([centre[0] + SLOT_HALF * Math.cos(ang), centre[1] + SLOT_HALF * Math.sin(ang)]);
    }
  };
  cap(c[N]!, tang(N), Math.PI / 2);
  for (let i = N; i >= 0; i--) out.push(right[i]!);
  cap(c[0]!, tang(0), -Math.PI / 2);
  return out;
}
/** 창 셋: 108~188°, 208~288°, 308~388°, 반지름 0.18~0.44 */
export const WINDOWS: [number, number][] = [
  [108, 188],
  [208, 288],
  [308, 388]
];
export function windowPts(a0: number, a1: number): V2[] {
  const out: V2[] = [];
  const n = Math.round(a1 - a0);
  for (let i = 0; i <= n; i++) out.push(pol(0.44, a0 + ((a1 - a0) * i) / n));
  for (let i = n; i >= 0; i--) out.push(pol(0.18, a0 + ((a1 - a0) * i) / n));
  return out;
}

// 걸쇠: 걸린 자세의 세계 윤곽에서 P 를 뺀 모양(회전 핀 둘레 r 0.06 의 고리와 하나로 합침)
export const LEVER_WORLD: V2[] = [
  [1.05, 0.81],
  [0, 0.94574],
  [0, 1.085],
  [0.045, 1.045],
  [0.085, 1.0054],
  [1.059, 0.8794]
];
export const LEVER_BOSS_R = 0.06;
export const LEVER_HOLE_R = 0.027;
export function leverPts(): V2[] {
  const rel: V2[] = LEVER_WORLD.map(([x, y]): V2 => [x - PIVOT[0], y - PIVOT[1]]);
  // rel[0] = P(0,0). 윤곽 순서(시계): P → B(왼쪽 끝 아래) → C → D → E → F → P
  const B = rel[1]!;
  const F = rel[5]!;
  const unit = (v: V2): V2 => {
    const L = Math.hypot(v[0], v[1]);
    return [v[0] / L, v[1] / L];
  };
  const uB = unit(B);
  const uF = unit(F);
  const e2: V2 = [LEVER_BOSS_R * uB[0], LEVER_BOSS_R * uB[1]];
  const e1: V2 = [LEVER_BOSS_R * uF[0], LEVER_BOSS_R * uF[1]];
  const out: V2[] = [e2, B, rel[2]!, rel[3]!, rel[4]!, F, e1];
  // e1 → e2: 시계 방향으로 돌아 고리의 바깥쪽(270°) 호
  const a1 = Math.atan2(e1[1], e1[0]);
  let a2 = Math.atan2(e2[1], e2[0]);
  while (a2 > a1) a2 -= 2 * Math.PI;
  const n = 90;
  for (let i = 1; i < n; i++) {
    const a = a1 + ((a2 - a1) * i) / n;
    out.push([LEVER_BOSS_R * Math.cos(a), LEVER_BOSS_R * Math.sin(a)]);
  }
  return out;
}
/** 걸쇠의 걸린 자세에서 밑면의 방향각 = LAMBDA_E, 왼쪽 면은 x = 0(세계) */

// ───────────── 구슬 접시 단면 ─────────────
export const DISH_C: V2 = [0.3, 0.42]; // (x, z) 중심
export const DISH_APEX = BALL_C0[1] - BALL_R / Math.cos(TILT); // 0.389324 — 쉴 때 구슬이 비탈에 정확히 닿는 높이
export const DISH_CONE_R = 0.36;
export const DISH_CONE_TOP = DISH_APEX + DISH_CONE_R * Math.tan(TILT); // 0.557195
/** 닫힌 (r, y) 단면 — 바깥이 앞면이 되도록 반시계 */
export const DISH_SECTION: V2[] = [
  [0, DISH_APEX],
  [0, 0.33],
  [0.41, 0.33],
  [0.41, 0.7],
  [0.36, 0.7],
  [DISH_CONE_R, DISH_CONE_TOP],
  [0, DISH_APEX]
];
/** 잘린 면(z = 0.42 평면)의 윤곽: 세계 (x, y) */
export function dishCutPts(): V2[] {
  const cx = DISH_C[0];
  return [
    [cx - 0.41, 0.33],
    [cx + 0.41, 0.33],
    [cx + 0.41, 0.7],
    [cx + 0.36, 0.7],
    [cx + DISH_CONE_R, DISH_CONE_TOP],
    [cx, DISH_APEX],
    [cx - DISH_CONE_R, DISH_CONE_TOP],
    [cx - 0.36, 0.7],
    [cx - 0.41, 0.7]
  ];
}

// ───────────── 조작(2026-12-02): 걸쇠·톱니바퀴·멈춤쇠의 접촉 계산 ─────────────
// 자동 움직임의 식은 그대로 두고, 학생이 벨트를 당기고 급정거를 정할 때 실제 윤곽(톱니바퀴의 톱니 · 걸쇠 · 고정 톱니)이
// 서로 박히지 않게 한다. 모든 윤곽은 위의 같은 식(wheelPts 와 같은 톱니 모양, leverPts, frameHolePts, pawlPts)이다.
export const AXIS_Y = 1.65;
export const TAN_TILT = Math.tan(TILT);
/** 급정거 100% 의 느려짐(중력의 배수, 설명을 위한 예) */
export const BRAKE_G = 0.7;
/** 구슬이 비탈을 오르기 시작하는 급정거 정도(0~1): 느려짐이 중력의 tan25° 배(0.466)보다 커야 한다 */
export const BRAKE_START = TAN_TILT / BRAKE_G;
const mod15 = (x: number): number => ((x % 15) + 15) % 15;

/** 화면용 차 빠르기 V(p)(자동 움직임). roadX 의 미분과 같다 */
export function speedV(t: number): number {
  const p = wrap(t);
  if (p < 6.5) return 1;
  if (p < 8) return 1 - (p - 6.5) / 1.5;
  if (p < 10.5) return 0;
  return (p - 10.5) / 4.5;
}

/** 걸쇠가 λ(rad) 일 때 밑면이 구슬에 닿는 비탈 길이 d(lamOfD 의 거꾸로) */
export function dOfLam(lam: number): number {
  if (lam <= 0) return 0;
  if (lam >= LAMBDA_E) return DM;
  let lo = 0;
  let hi = DM;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (lamOfD(m) < lam) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

let leverNearCache: V2[] | null = null;
/** 걸쇠 윤곽(P 기준)을 0.004 간격으로 나눈 점 중 톱니바퀴 가까이(걸린 자세에서 O 로부터 0.8 안)에 오는 것 */
function leverNear(): V2[] {
  if (leverNearCache === null) {
    const poly = leverPts();
    const out: V2[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.004));
      for (let j = 0; j < n; j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / n;
        const y = a[1] + ((b[1] - a[1]) * j) / n;
        if (Math.hypot(PIVOT[0] + x, PIVOT[1] + y - AXIS_Y) < 0.8) out.push([x, y]);
      }
    }
    leverNearCache = out;
  }
  return leverNearCache;
}

/** 걸쇠(λ)와 톱니바퀴(w°)의 윤곽이 겹치는가. 걸쇠 윤곽의 점이 톱니(바깥 반지름 0.52 + 0.10·y/15, y 는 걸리는 면에서 반시계로 잰 각) 속에 들어가는지 본다 */
export function leverOverlap(wDeg: number, lam: number): boolean {
  const pts = leverNear();
  const a = LAMBDA_E - lam;
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const X = PIVOT[0] + p[0] * c - p[1] * s;
    const Y = PIVOT[1] + p[0] * s + p[1] * c - AXIS_Y;
    const r = Math.hypot(X, Y);
    if (r >= WT_R_OUT || r <= 0.44) continue;
    const y = mod15((Math.atan2(Y, X) / DEG) - wDeg + 96);
    if (r < WT_R_IN + (0.1 * y) / 15 - 1e-9) return true;
  }
  return false;
}

/** 걸쇠를 λ 에서 target 쪽으로 최대 maxMove(rad) 움직인다. 톱니에 닿으면 거기서 멈춘다(톱니 위에 얹히거나 걸려 남는다) */
export function moveLever(w: number, lam: number, target: number, maxMove: number): number {
  const dir = target > lam ? 1 : -1;
  let rem = Math.min(Math.abs(target - lam), maxMove);
  const st = 0.05 * DEG;
  let l = lam;
  while (rem > 1e-12) {
    const s = Math.min(rem, st);
    const cand = l + dir * s;
    if (leverOverlap(w, cand)) break;
    l = cand;
    rem -= s;
  }
  return l;
}

const WL = { w: 0, lam: 0 };
function pushLeverDown(w: number, lam: number): number {
  let l = lam;
  while (l > 0 && leverOverlap(w, l)) l = Math.max(0, l - 0.05 * DEG);
  return l;
}
/**
 * 톱니바퀴를 w 에서 target(°) 쪽으로 돌린다. 반시계(늘어남)로 돌 때 걸쇠가 걸리는 면에 닿으면 거기서 서고,
 * 시계(감김) 방향은 톱니의 비탈이 걸쇠를 밀어 내리며 넘어간다. 결과는 공용 객체 WL 에 담아 돌려준다.
 */
export function moveWheel(w: number, lam: number, target: number): { w: number; lam: number } {
  let ww = w;
  let ll = lam;
  if (target >= ww) {
    while (ww < target - 1e-12) {
      const cand = Math.min(target, ww + 0.2);
      if (leverOverlap(cand, ll)) {
        let lo = ww;
        let hi = cand;
        for (let i = 0; i < 16; i++) {
          const mid = (lo + hi) / 2;
          if (leverOverlap(mid, ll)) hi = mid;
          else lo = mid;
        }
        ww = lo;
        break;
      }
      ww = cand;
    }
  } else {
    while (ww > target + 1e-12) {
      const cand = Math.max(target, ww - 0.2);
      if (leverOverlap(cand, ll)) ll = pushLeverDown(cand, ll);
      ww = cand;
    }
  }
  WL.w = ww;
  WL.lam = ll;
  return WL;
}

// 멈춤쇠와 고정 톱니
let holeCache: V2[] | null = null;
function pip(poly: V2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
let pawlSampleCache: V2[] | null = null;
/** 멈춤쇠 윗부분 윤곽의 점([옆, 바깥]). 맞닿는 것은 겹침으로 세지 않게 2e-5 안쪽으로 들인다 */
function pawlSamples(): V2[] {
  if (pawlSampleCache === null) {
    const IN = 2e-5;
    const h = PAWL_HALF - IN;
    const out: V2[] = [];
    for (let u = 0.7; u <= 0.79 - IN; u += 0.005) out.push([h, u]);
    for (let i = 0; i <= 32; i++) {
      const s = h - (2 * h * i) / 32;
      out.push([s, 0.79 - (0.06 / 0.16) * (PAWL_HALF - s) - IN]);
    }
    for (let u = 0.7; u <= 0.73 - IN; u += 0.005) out.push([-h, u]);
    pawlSampleCache = out;
  }
  return pawlSampleCache;
}
/** 통이 q°, 톱니바퀴보다 Δ° 더 돌았을 때 멈춤쇠(e = 0.17Δ/20 나옴)가 고정 톱니의 구멍 밖(톱니 속)으로 들어가는가 */
export function pawlCollide(qDeg0: number, delta: number): boolean {
  if (holeCache === null) holeCache = frameHolePts();
  const e = (E_MAX * delta) / D_MAX;
  const pts = pawlSamples();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    if (Math.hypot(p[0], p[1] + e) < FT_R_IN - 1e-6) continue;
    const [x, y] = sideOut(PAWL_PHI + qDeg0, p[0], p[1] + e);
    if (!pip(holeCache, x, y)) return true;
  }
  return false;
}
const stopCache = new Map<number, number>();
/** 톱니바퀴가 w° 에서 걸쇠에 막혀 있을 때 통이 더 돌 수 있는 끝(°): 멈춤쇠가 고정 톱니에 걸리는 자리(Δ 는 20° 를 넘지 않는다) */
export function qStopFor(w: number): number {
  const key = Math.round(w * 1000);
  const hit = stopCache.get(key);
  if (hit !== undefined) return hit;
  let lo = w;
  let hi = -1;
  for (let d = 0.25; d <= D_MAX + 1e-9; d += 0.25) {
    if (pawlCollide(w + d, d)) {
      hi = d;
      break;
    }
    lo = w + d;
  }
  let res = w + D_MAX;
  if (hi >= 0) {
    let a = lo - w;
    let b = hi;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (pawlCollide(w + m, m)) b = m;
      else a = m;
    }
    res = w + a;
  }
  stopCache.set(key, res);
  return res;
}
