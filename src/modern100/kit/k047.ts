// 047 전동차의 집전 팔 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/047.md
// 팔의 좌표는 주축 A = (0, 0) 기준(x 는 달리는 방향, y 는 위). 주기 12초, 모든 값은 시각 t 만의 닫힌 식이다.
export const DEG = Math.PI / 180;
export const PERIOD = 12;
export const V = 0.8; // 전선이 −x 로 흐르는 빠르기(열차에서 본 모습)
export const TAU2 = Math.PI * 2;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

// ───────────── 네 마디 연결 ─────────────
export const LA = 1.1; // 아래 팔 A → B
export const LC = 1.25; // 위 팔 B → D
export const C_PT: readonly [number, number] = [-0.28, -0.16]; // 이음 막대가 밑틀에 붙는 C
export const LE = 0.16; // 위 팔의 짧은 뒤쪽 B → E
export const EPS = 0.071;
export const LROD = 1.0292; // 이음 막대 C → E
// 머리 자세를 잡는 막대
export const HF = 0.0745;
export const KAPPA = 2.296;
export const HG = 0.14;
export const HN = 1.2496;
export const GAMMA = -1.2741;

export interface Pose {
  bx: number;
  by: number;
  ex: number;
  ey: number;
  alpha: number;
  phi: number;
  dx: number;
  dy: number;
  fx: number;
  fy: number;
  eta: number;
  gx: number;
  gy: number;
  tau: number;
}
export const newPose = (): Pose => ({ bx: 0, by: 0, ex: 0, ey: 0, alpha: 0, phi: 0, dx: 0, dy: 0, fx: 0, fy: 0, eta: 0, gx: 0, gy: 0, tau: 0 });

/** −π ~ π 로 정리 */
export const wrapPi = (a: number): number => {
  let r = mod(a + Math.PI, TAU2);
  if (r < 0) r += TAU2;
  return r - Math.PI;
};
const acosC = (x: number): number => Math.acos(clamp(x, -1, 1));

/** 아래 팔의 각 θ 에서 모든 점. 두 acos 앞의 부호를 바꾸지 않는다(α 는 빼기, η 는 더하기) */
export function pose(theta: number, o: Pose): Pose {
  const bx = LA * Math.cos(theta);
  const by = LA * Math.sin(theta);
  const vx = C_PT[0] - bx;
  const vy = C_PT[1] - by;
  const d = Math.hypot(vx, vy);
  const alpha = Math.atan2(vy, vx) - acosC((d * d + LE * LE - LROD * LROD) / (2 * d * LE));
  o.bx = bx;
  o.by = by;
  o.alpha = alpha;
  o.ex = bx + LE * Math.cos(alpha);
  o.ey = by + LE * Math.sin(alpha);
  o.phi = wrapPi(alpha + Math.PI - EPS);
  o.dx = bx + LC * Math.cos(o.phi);
  o.dy = by + LC * Math.sin(o.phi);
  o.fx = bx + HF * Math.cos(theta + KAPPA);
  o.fy = by + HF * Math.sin(theta + KAPPA);
  const wx = o.fx - o.dx;
  const wy = o.fy - o.dy;
  const L = Math.hypot(wx, wy);
  const eta = Math.atan2(wy, wx) + acosC((L * L + HG * HG - HN * HN) / (2 * L * HG));
  o.eta = eta;
  o.gx = o.dx + HG * Math.cos(eta);
  o.gy = o.dy + HG * Math.sin(eta);
  o.tau = wrapPi(eta - GAMMA);
  return o;
}

// ───────────── 전선과 접촉 ─────────────
export const WIRE_R = 0.014;
export const PLATE_R = 0.16;
export const KC = WIRE_R + PLATE_R; // 0.174
export const H_MID = 1.274;
export const H_LOW = 0.934;
export const H_SPAN = 0.68;
const W_PERIOD = 9.6;

/** 자동의 전선 높이 f(X)와 기울기 */
export const wireAuto = (X: number): number => H_MID + 0.34 * Math.cos((TAU2 * X) / W_PERIOD);
export const wireSlope = (X: number): number => -0.34 * (TAU2 / W_PERIOD) * Math.sin((TAU2 * X) / W_PERIOD);
/** 좌우 자리 zX: 4.8 마다 되풀이, 4.8 의 반마다 꺾인다 */
export function zig(X: number): number {
  const u = mod(X / 4.8, 1);
  return 0.4 * (u < 0.5 ? 1 - 4 * u : 4 * u - 3);
}
/** 조작 값 p(0~100%) 의 전선 높이 */
export const heightOf = (p: number): number => 0.934 + 0.0068 * p;
/** 전선의 높이: fixedH 가 null 이면 자동 */
/** 정한 높이로 넘어가는 중의 비율(1 이면 정한 높이 그대로)과 넘어오기 전의 바탕(null 이면 자동) */
export const wireBlend: { w: number; base: number | null } = { w: 1, base: null };
export const wireF = (X: number, fixedH: number | null): number => {
  if (fixedH === null) return wireAuto(X);
  const w = wireBlend.w;
  if (w >= 1) return fixedH;
  const b = wireBlend.base === null ? wireAuto(X) : wireBlend.base;
  return b + (fixedH - b) * w;
};
export const wireDF = (X: number, fixedH: number | null): number => {
  if (fixedH === null) return wireSlope(X);
  const w = wireBlend.w;
  return w >= 1 || wireBlend.base !== null ? 0 : (1 - w) * wireSlope(X);
};

export interface Contact {
  theta: number;
  /** 닿은 자리의 전선 중심 x(팔 그룹 로컬) */
  x: number;
  beta: number;
  /** 닿은 자리의 전선 중심 높이 */
  f: number;
  z: number;
  /** 판 위의 실제 닿는 점(x, y) — z 는 위의 z */
  hx: number;
  hy: number;
}
export const newContact = (): Contact => ({ theta: 0, x: 0, beta: 0, f: 0, z: 0, hx: 0, hy: 0 });

const TMP = newPose();
const TH_LO = 132 * DEG;
const TH_HI = 166 * DEG;

/** 기울어진 전선까지 포함해, 판의 윗면(반지름 0.16, 중심 D)과 전선(반지름 0.014)이 틈도 박힘도 없이 닿는 θ 를 찾는다 */
export function contact(vt: number, fixedH: number | null, ps: Pose, out: Contact): Contact {
  let lo = TH_LO;
  let hi = TH_HI;
  let x = 0;
  let beta = 0;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    pose(mid, TMP);
    x = TMP.dx;
    beta = 0;
    for (let k = 0; k < 12; k++) {
      beta = Math.atan(wireDF(x + vt, fixedH));
      x = TMP.dx - KC * Math.sin(beta);
    }
    const resid = TMP.dy + KC * Math.cos(beta) - wireF(x + vt, fixedH);
    if (resid > 0) lo = mid;
    else hi = mid;
  }
  const th = (lo + hi) / 2;
  pose(th, ps);
  x = ps.dx;
  beta = 0;
  for (let k = 0; k < 12; k++) {
    beta = Math.atan(wireDF(x + vt, fixedH));
    x = ps.dx - KC * Math.sin(beta);
  }
  out.theta = th;
  out.x = x;
  out.beta = beta;
  out.f = wireF(x + vt, fixedH);
  out.z = zig(x + vt);
  out.hx = x + WIRE_R * Math.sin(beta);
  out.hy = out.f - WIRE_R * Math.cos(beta);
  return out;
}

// ───────────── 용수철과 힘 ─────────────
export const S_PT: readonly [number, number] = [-1.14, -0.19];
export const LEV_ANG = 1.646;
export const LEV_LEN = 0.26;
export const SPRING_K = 30;
export const SPRING_FREE = 0.503;
export const FORCE_MID = 1.08;
export const SPRING_LONG = 1.0625;

/** 지레 끝 P(아래 팔 그룹에 고정, 팔과 함께 돈다) */
export const leverEndX = (theta: number): number => LEV_LEN * Math.cos(theta + LEV_ANG);
export const leverEndY = (theta: number): number => LEV_LEN * Math.sin(theta + LEV_ANG);
export const springLen = (theta: number): number => Math.hypot(leverEndX(theta) - S_PT[0], leverEndY(theta) - S_PT[1]);

const PA = newPose();
const PB = newPose();
const FRES = { tq: 0, lever: 0, force: 0 }; // 매 프레임 새 객체를 만들지 않도록 같은 객체를 고쳐 쓴다
/** 마찰과 흔들림이 없이 천천히 움직인다고 보고 구한 판이 위로 미는 힘(모형 값) */
export function liftForce(theta: number): { tq: number; lever: number; force: number } {
  const px = leverEndX(theta);
  const py = leverEndY(theta);
  const L = Math.hypot(px - S_PT[0], py - S_PT[1]);
  const tq = SPRING_K * (L - SPRING_FREE);
  const lever = Math.abs(S_PT[0] * py - S_PT[1] * px) / L;
  const h = 1e-4;
  pose(theta + h, PA);
  pose(theta - h, PB);
  const vOf = (p: Pose): number => (0.5 * p.by) / 2 + (0.4 * (p.by + p.dy)) / 2 + 0.3 * p.dy;
  const dV = (vOf(PA) - vOf(PB)) / (2 * h);
  const dDy = (PA.dy - PB.dy) / (2 * h);
  FRES.tq = tq;
  FRES.lever = lever;
  FRES.force = (tq * lever - Math.abs(dV)) / Math.abs(dDy);
  return FRES;
}

// ───────────── 전류의 길 ─────────────
export const XR = { arm: 1.62, ride: 3.27 }; // 전선의 오른쪽 끝(로컬 x)
export const XL = { arm: -2.5, ride: -4.36 };
export const SCALE0 = 0.55;
export const ORIGIN0: readonly [number, number, number] = [0.3, 1.78, 0];
export const ORIGIN1: readonly [number, number, number] = [0.42, 1.06, 0];
export const WIRE_BELOW = 0.037;

/** 0단계에서 팔 바깥의 이어짐(세계 좌표) */
export const RIDE_EXT: readonly (readonly [number, number, number])[] = [
  [0.641, 1.1, 0.15125],
  [0.641, 1.1, 0.23],
  [0.641, 0.95, 0.23],
  [0.25, 0.95, 0.25],
  [-1.05, 0.95, 0.25],
  [-1.05, 0.95, 0.425],
  [-1.05, 0.528, 0.425],
  [-1.05, 0.36, 0.345],
  [-2.1, 0.36, 0.345]
];

export const MAX_PTS = 96;
export interface FlowPath {
  pts: Float64Array;
  cum: Float64Array;
  n: number;
  /** D 를 길의 0 으로 놓는 점 번호 */
  dIdx: number;
}
export const newFlowPath = (): FlowPath => ({ pts: new Float64Array(MAX_PTS * 3), cum: new Float64Array(MAX_PTS), n: 0, dIdx: 0 });

function put(fp: FlowPath, x: number, y: number, z: number): void {
  const i = fp.n++;
  fp.pts[i * 3] = x;
  fp.pts[i * 3 + 1] = y;
  fp.pts[i * 3 + 2] = z;
  fp.cum[i] = i === 0 ? 0 : fp.cum[i - 1]! + Math.hypot(x - fp.pts[i * 3 - 3]!, y - fp.pts[i * 3 - 2]!, z - fp.pts[i * 3 - 1]!);
}

/** 전선 → 닿는 판 → 팔 → (0단계는) 차 안 → 바퀴 → 레일. 모두 팔 그룹의 로컬 좌표(0단계의 바깥 이어짐은 0.55 배 그룹에 맞게 바꾼다) */
export function buildFlowPath(fp: FlowPath, vt: number, fixedH: number | null, ct: Contact, ps: Pose, ride: boolean): void {
  fp.n = 0;
  const xr = ride ? XR.ride : XR.arm;
  for (let k = 0; ; k++) {
    const x = xr - 0.1 * k;
    if (x <= ct.x + 0.05) break;
    put(fp, x, wireF(x + vt, fixedH) - WIRE_BELOW, zig(x + vt));
  }
  put(fp, ct.x, ct.f - WIRE_BELOW, ct.z);
  put(fp, ct.hx, ct.hy, ct.z);
  put(fp, ps.dx, ps.dy + 0.184, 0);
  put(fp, ps.dx, ps.dy + 0.1, 0.075);
  put(fp, ps.dx, ps.dy, 0.075);
  put(fp, ps.dx, ps.dy, -0.035);
  fp.dIdx = fp.n - 1;
  put(fp, ps.bx, ps.by, -0.035);
  put(fp, ps.bx, ps.by, 0.075);
  put(fp, 0, 0, 0.075);
  put(fp, 0, 0, 0.275);
  put(fp, 0, -0.39, 0.275);
  put(fp, 0.62, -0.39, 0.275);
  put(fp, 0.62, -0.6, 0.275);
  if (ride) {
    for (const [x, y, z] of RIDE_EXT) put(fp, (x - ORIGIN0[0]) / SCALE0, (y - ORIGIN0[1]) / SCALE0, (z - ORIGIN0[2]) / SCALE0);
  }
}

export const DOT_GAP = 0.12;
export const DOT_V = 0.36;
export const DOT_END = 0.1;

/** i 번째 점의 자리와 크기 배율. 점이 없으면 false. 길의 처음 세 번째 값은 호출자가 갱신 */
export function dotsAt(fp: FlowPath, vt: number, out: Float64Array): number {
  const total = fp.cum[fp.n - 1]!;
  const u = mod(DOT_V * vt, DOT_GAP);
  let a = mod(fp.cum[fp.dIdx]! + u, DOT_GAP);
  let seg = 0;
  let cnt = 0;
  for (; a <= total; a += DOT_GAP) {
    while (seg < fp.n - 2 && fp.cum[seg + 1]! < a) seg++;
    const c0 = fp.cum[seg]!;
    const c1 = fp.cum[seg + 1]!;
    const f = c1 > c0 ? clamp((a - c0) / (c1 - c0), 0, 1) : 0;
    const o = cnt * 4;
    out[o] = fp.pts[seg * 3]! + (fp.pts[seg * 3 + 3]! - fp.pts[seg * 3]!) * f;
    out[o + 1] = fp.pts[seg * 3 + 1]! + (fp.pts[seg * 3 + 4]! - fp.pts[seg * 3 + 1]!) * f;
    out[o + 2] = fp.pts[seg * 3 + 2]! + (fp.pts[seg * 3 + 5]! - fp.pts[seg * 3 + 2]!) * f;
    out[o + 3] = clamp(Math.min(a, total - a) / DOT_END, 0, 1);
    cnt++;
  }
  return cnt;
}
