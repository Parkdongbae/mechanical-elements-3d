// 040 스쿠터의 무단 변속기 — 식과 표(three 없이). 설계표 docs/modern100-sheets/040.md
// 좌표: 세계 좌표. 축은 z, 앞 바퀴 F(+x)·뒤 바퀴 R(−x)의 높이 1.25. 바퀴의 z 는 각 바퀴 로컬 z = 세계 z.
// 벨트 길이 L 은 변하지 않는다. r1(엔진 쪽 감긴 반지름)을 정하면 r2 는 길이 조건으로 이분법으로 푼다.
export const PI = Math.PI;
export const TAU = 2 * PI;
export const DEG = PI / 180;

export const ALPHA = 15 * DEG;
export const TT = Math.tan(ALPHA);
export const C = 2.269705;
export const FX = 1.1348525;
export const RX = -1.1348525;
export const AY = 1.25;
/** 벨트의 길이를 재는 선의 반폭 */
export const HH = 0.15;
export const OUT = 0.05;
export const INN = 0.11;
export const HW_OUT = HH + OUT * TT;
export const HW_IN = HH - INN * TT;
/** 비탈: z = Z0 − r·tanβ, tanβ = 2·tan α */
export const TB = 2 * TT;
export const Z0 = 0.7724105;
export const RHO = 0.115;
export const R1_MIN = 0.34;
export const R1_MAX = 0.68;
export const R2_MAX = 0.72;

export const T = 16;
export const B_HOLD = 3.040515;
/** 엔진 100% 에서 앞 바퀴가 1초에 도는 바퀴 수 */
export const F100 = 6 / 10.4283605;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** S(x) = x²(3 − 2x), x 는 0~1 로 자른다 */
export const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** 두 바퀴 반지름 r1·r2 에 대한 벨트 길이 */
export function lenOf(r1: number, r2: number): number {
  const g = Math.asin((r1 - r2) / C);
  return 2 * C * Math.cos(g) + PI * (r1 + r2) + 2 * g * (r1 - r2);
}
/** 벨트 길이(변하지 않음) */
export const L = lenOf(R1_MIN, R2_MAX);
/** dLen/dr2 > 0 이므로 r2 는 0.20~0.90 에서 이분법 45번으로 하나로 모인다 */
export function solveR2(r1: number): number {
  let lo = 0.2;
  let hi = 0.9;
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2;
    if (lenOf(r1, mid) < L) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/** 두 반지름이 같은 자리 */
export const RS = (L - 2 * C) / (2 * PI);
/** 앞 고정 원판·뒤 고정 원판의 원뿔면을 r = 0 까지 늘인 z */
export const ZF = RS * TT - HH;
export const ZG = HH - RS * TT;

/** 한 자세(엔진 n%)의 모든 값 */
export interface Pose {
  n: number;
  r1: number;
  r2: number;
  gamma: number;
  /** 벨트 가운데 z: 앞 호·뒤 호 */
  zb1: number;
  zb2: number;
  /** 앞 움직이는 원판 안쪽 그룹의 z, 평평한 앞면 z */
  zM: number;
  zB: number;
  /** 뒤 움직이는 원판 안쪽 그룹의 z, 평평한 뒷면 z */
  zN: number;
  zE: number;
  /** 추 중심 반지름·z */
  rp: number;
  zc: number;
  /** 누름 용수철의 길이 */
  spring: number;
  /** 앞 바퀴·뒤 바퀴의 각속도(rad/s), 벨트 빠르기 */
  w1: number;
  w2: number;
  v: number;
}
export const newPose = (): Pose => ({ n: 0, r1: 0, r2: 0, gamma: 0, zb1: 0, zb2: 0, zM: 0, zB: 0, zN: 0, zE: 0, rp: 0, zc: 0, spring: 0, w1: 0, w2: 0, v: 0 });

/** 엔진 빠르기 n(%)에서 r1, 그리고 길이 조건으로 r2 */
export function poseOf(n: number, o: Pose): Pose {
  const nn = clamp(n, 0, 100);
  const sigma = smooth((nn - 40) / 50);
  const r1 = R1_MIN + (R1_MAX - R1_MIN) * sigma;
  const r2 = solveR2(r1);
  o.n = nn;
  o.r1 = r1;
  o.r2 = r2;
  o.gamma = Math.asin((r1 - r2) / C);
  o.zb1 = -(r1 - RS) * TT;
  o.zb2 = (r2 - RS) * TT;
  o.zM = ZF - 2 * r1 * TT + 2 * HH;
  o.zB = o.zM + 0.8 * TT + 0.05;
  o.zN = (2 * r2 - RS) * TT - HH;
  o.zE = o.zN - 0.84 * TT - 0.05;
  o.rp = 0.28 + (r1 - R1_MIN);
  o.zc = o.zB + RHO;
  o.spring = o.zE + 0.9;
  o.w1 = TAU * F100 * (nn / 100);
  o.v = o.w1 * r1;
  o.w2 = o.v / r2;
  return o;
}

/** 자동 움직임의 엔진 빠르기(%) — 시각만의 식, 주기 16초 */
export function autoN(t: number): number {
  const p = mod(t, T);
  if (p < 1) return 30;
  if (p < 6) return 30 + 70 * smooth((p - 1) / 5);
  if (p < 6 + B_HOLD) return 100;
  if (p < 11 + B_HOLD) return 100 - 70 * smooth((p - 6 - B_HOLD) / 5);
  return 30;
}

// ───────────── 회전각 적분 표(만들 때 Simpson 식으로 한 번만) ─────────────
export const NTAB = 6400;
interface Tab {
  th1: Float64Array;
  th2: Float64Array;
  dd: Float64Array;
}
let TAB: Tab | null = null;
export function autoTable(): Tab {
  if (TAB) return TAB;
  const th1 = new Float64Array(NTAB + 1);
  const th2 = new Float64Array(NTAB + 1);
  const dd = new Float64Array(NTAB + 1);
  const h = T / NTAB;
  const sc = newPose();
  const f = (t: number): [number, number, number] => {
    poseOf(autoN(t), sc);
    return [sc.w1, sc.w2, sc.v];
  };
  let f0 = f(0);
  for (let k = 0; k < NTAB; k++) {
    const t0 = k * h;
    const fm = f(t0 + h / 2);
    const f1 = f(t0 + h);
    th1[k + 1] = th1[k]! + (h / 6) * (f0[0] + 4 * fm[0] + f1[0]);
    th2[k + 1] = th2[k]! + (h / 6) * (f0[1] + 4 * fm[1] + f1[1]);
    dd[k + 1] = dd[k]! + (h / 6) * (f0[2] + 4 * fm[2] + f1[2]);
    f0 = f1;
  }
  TAB = { th1, th2, dd };
  return TAB;
}

export interface Spin {
  /** 엔진 빠르기(%) */
  n: number;
  th1: number;
  th2: number;
  d: number;
}
export const newSpin = (): Spin => ({ n: 30, th1: 0, th2: 0, d: 0 });

/** 자동: 시각 t 의 엔진 빠르기와, 적분 표에서 잇는 두 바퀴의 회전각·벨트가 간 길이(한 주기에 6·8바퀴, 33/12 L 라 주기마다 이어진다) */
export function autoAt(t: number, o: Spin): Spin {
  const tab = autoTable();
  const p = mod(t, T);
  const x = (p / T) * NTAB;
  const i = Math.min(NTAB - 1, Math.floor(x));
  const fr = x - i;
  o.n = autoN(t);
  o.th1 = tab.th1[i]! + fr * (tab.th1[i + 1]! - tab.th1[i]!);
  o.th2 = tab.th2[i]! + fr * (tab.th2[i + 1]! - tab.th2[i]!);
  o.d = tab.dd[i]! + fr * (tab.dd[i + 1]! - tab.dd[i]!);
  return o;
}

/** 조작: n 을 고정하고 θ1 = ω1 t, θ2 = ω2 t, D = v t */
export function manualAt(n: number, t: number, P: Pose, o: Spin): Spin {
  o.n = n;
  o.th1 = mod(P.w1 * t, TAU);
  o.th2 = mod(P.w2 * t, TAU);
  o.d = mod(P.v * t, L);
  return o;
}

// ───────────── 벨트의 길(다섯 구간) ─────────────
/** 구간 0 앞 아래 호 · 1 아래 직선 · 2 뒤 호 · 3 위 직선 · 4 앞 위 호 */
export const SEG = [28, 28, 56, 28, 28] as const;
export const NPATH = SEG[0] + SEG[1] + SEG[2] + SEG[3] + SEG[4];
export interface BeltPt {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
}
export const newBeltPt = (): BeltPt => ({ x: 0, y: 0, z: 0, tx: 1, ty: 0 });

export function secLens(P: Pose, out: Float64Array): void {
  const g = P.gamma;
  out[0] = P.r1 * (PI / 2 + g);
  out[1] = C * Math.cos(g);
  out[2] = P.r2 * (PI - 2 * g);
  out[3] = out[1]!;
  out[4] = out[0]!;
}

/** 구간 sec 의 비율 u(0~1)에 있는 길의 점과 진행 방향(시계 방향) */
export function pathAt(P: Pose, sec: number, u: number, o: BeltPt): BeltPt {
  const g = P.gamma;
  const sg = Math.sin(g);
  const cg = Math.cos(g);
  if (sec === 0 || sec === 4 || sec === 2) {
    let phi: number;
    let cx: number;
    let r: number;
    let z: number;
    if (sec === 0) {
      phi = -u * (PI / 2 + g);
      cx = FX;
      r = P.r1;
      z = P.zb1;
    } else if (sec === 2) {
      phi = -(PI / 2 + g) - u * (PI - 2 * g);
      cx = RX;
      r = P.r2;
      z = P.zb2;
    } else {
      phi = (PI / 2 + g) * (1 - u);
      cx = FX;
      r = P.r1;
      z = P.zb1;
    }
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    o.x = cx + r * c;
    o.y = AY + r * s;
    o.z = z;
    o.tx = s;
    o.ty = -c;
    return o;
  }
  if (sec === 1) {
    const sx = FX - P.r1 * sg;
    const sy = AY - P.r1 * cg;
    const ex = RX - P.r2 * sg;
    const ey = AY - P.r2 * cg;
    o.x = sx + (ex - sx) * u;
    o.y = sy + (ey - sy) * u;
    o.z = P.zb1 + (P.zb2 - P.zb1) * u;
    o.tx = -cg;
    o.ty = sg;
    return o;
  }
  const sx = RX - P.r2 * sg;
  const sy = AY + P.r2 * cg;
  const ex = FX - P.r1 * sg;
  const ey = AY + P.r1 * cg;
  o.x = sx + (ex - sx) * u;
  o.y = sy + (ey - sy) * u;
  o.z = P.zb2 + (P.zb1 - P.zb2) * u;
  o.tx = cg;
  o.ty = sg;
  return o;
}

const LENS = new Float64Array(5);
/** 앞 바퀴의 가장 오른쪽 점(F 에서 각 0)을 s = 0 으로 잰 길이 s 의 점 */
export function beltAt(P: Pose, s: number, o: BeltPt): BeltPt {
  secLens(P, LENS);
  let q = mod(s, L);
  for (let k = 0; k < 5; k++) {
    const len = LENS[k]!;
    if (q <= len || k === 4) return pathAt(P, k, clamp(q / len, 0, 1), o);
    q -= len;
  }
  return o;
}

/** 길의 각 점(정점 번호 → 구간·비율) */
const PSEC = new Uint8Array(NPATH);
const PU = new Float64Array(NPATH);
{
  let i = 0;
  for (let k = 0; k < 5; k++) {
    for (let j = 0; j < SEG[k]!; j++) {
      PSEC[i] = k;
      PU[i] = j / SEG[k]!;
      i++;
    }
  }
}

const SIN_A = Math.sin(ALPHA);
const COS_A = Math.cos(ALPHA);
/** 단면 네 모서리(바깥 방향 성분, z 성분): 바깥+z, 바깥−z, 안쪽−z, 안쪽+z */
const CORN: readonly (readonly [number, number])[] = [
  [OUT, HW_OUT],
  [OUT, -HW_OUT],
  [-INN, -HW_IN],
  [-INN, HW_IN]
];
/** 네 면의 법선(바깥 방향 성분, z 성분): 바깥 윗면, −z 옆면, 안쪽, +z 옆면 */
const FNOR: readonly (readonly [number, number])[] = [
  [1, 0],
  [-SIN_A, -COS_A],
  [-1, 0],
  [-SIN_A, COS_A]
];

/** 벨트 정점 수: 길의 점마다 네 면 × 2 */
export const BELT_VERTS = NPATH * 8;

/** 미리 만든 버퍼의 위치·법선을 고쳐 쓴다(새 객체를 만들지 않는다) */
const BP = newBeltPt();
export function fillBelt(P: Pose, pos: Float32Array, nor: Float32Array): void {
  for (let i = 0; i < NPATH; i++) {
    pathAt(P, PSEC[i]!, PU[i]!, BP);
    const nx = -BP.ty;
    const ny = BP.tx;
    for (let f = 0; f < 4; f++) {
      const fn = FNOR[f]!;
      for (let c = 0; c < 2; c++) {
        const cn = CORN[(f + c) % 4]!;
        const o = ((i * 4 + f) * 2 + c) * 3;
        pos[o] = BP.x + nx * cn[0];
        pos[o + 1] = BP.y + ny * cn[0];
        pos[o + 2] = BP.z + cn[1];
        nor[o] = nx * fn[0];
        nor[o + 1] = ny * fn[0];
        nor[o + 2] = fn[1];
      }
    }
  }
}

/** 바깥 방향이 앞면이 되는 순서: (X_i, Y_i+1, Y_i), (X_i, X_i+1, Y_i+1) */
export function beltIndex(): Uint16Array {
  const idx = new Uint16Array(NPATH * 4 * 6);
  let k = 0;
  for (let i = 0; i < NPATH; i++) {
    const j = (i + 1) % NPATH;
    for (let f = 0; f < 4; f++) {
      const xi = (i * 4 + f) * 2;
      const yi = xi + 1;
      const xj = (j * 4 + f) * 2;
      const yj = xj + 1;
      idx[k++] = xi;
      idx[k++] = yj;
      idx[k++] = yi;
      idx[k++] = xi;
      idx[k++] = xj;
      idx[k++] = yj;
    }
  }
  return idx;
}

/** 벨트 위의 노란 표시 개수(s_i = mod(D + i·L/12, L)) */
export const MARK_N = 12;

// ───────────── 원판 단면 (r, z) — 닫는 점은 쓰는 쪽에서 더한다 ─────────────
export type RZ = [number, number];
export const frontFixedPts = (): RZ[] => [
  [0.08, ZF - 0.18 * TT],
  [0.18, ZF - 0.18 * TT],
  [0.8, ZF - 0.8 * TT],
  [0.8, ZF - 0.8 * TT - 0.05],
  [0.08, ZF - 0.8 * TT - 0.05]
];
export const frontMovePts = (): RZ[] => [
  [0.082, 0.18 * TT],
  [0.18, 0.18 * TT],
  [0.8, 0.8 * TT],
  [0.8, 0.8 * TT + 0.05],
  [0.082, 0.8 * TT + 0.05]
];
export const rearFixedPts = (): RZ[] => [
  [0.08, ZG + 0.22 * TT],
  [0.22, ZG + 0.22 * TT],
  [0.84, ZG + 0.84 * TT],
  [0.84, ZG + 0.84 * TT + 0.05],
  [0.08, ZG + 0.84 * TT + 0.05]
];
export const rearMovePts = (): RZ[] => [
  [0.082, -0.22 * TT],
  [0.22, -0.22 * TT],
  [0.84, -0.84 * TT],
  [0.84, -0.84 * TT - 0.05],
  [0.082, -0.84 * TT - 0.05]
];
/** 비탈 판 팔 한 개의 단면(r, z) */
export const rampArmPts = (): RZ[] => [
  [0.16, Z0 - 0.16 * TB],
  [0.71, Z0 - 0.71 * TB],
  [0.71, 0.76],
  [0.16, 0.76]
];
/** 단면 그림용: 비탈 판 한 팔과 가운데 관을 합친 윤곽(r, z) */
export const rampCutPts = (): RZ[] => [
  [0.08, 0.69],
  [0.16, 0.69],
  [0.16, Z0 - 0.16 * TB],
  [0.71, Z0 - 0.71 * TB],
  [0.71, 0.76],
  [0.08, 0.76]
];

/** 앞·뒤 고정 원판의 평평한 바깥면 z */
export const ZF_FLAT = ZF - 0.8 * TT - 0.05;
export const ZG_FLAT = ZG + 0.84 * TT + 0.05;
