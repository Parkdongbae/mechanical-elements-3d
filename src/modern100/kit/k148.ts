// 148 뒤로 당겼다 놓는 장난감 차 — 식(three 없음). 설계표 docs/modern100-sheets/148.md
// 좌표: 차 로컬(x 앞, y 바닥에서 위, z 오른쪽). 각은 +z 에서 보아 +x 에서 반시계로 잰다(rotation.z 와 같은 쪽).
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export type V2 = [number, number];

export const T = 12;
/** 흔들 기어가 옮겨 가는 동안 굴러간 거리 */
export const EPS = 0.02;
/** 바퀴 반지름 */
export const RW = 0.16;
/** 차의 처음 자리(가운데) */
export const X0 = -0.8;
/** 바퀴 기어 이 한 칸만큼 굴러간 거리(2π·Rw/10) */
export const STEP = (TAU * RW) / 10;
/** 당긴 거리 단계 k(1~6) → 당긴 거리 */
export const dOf = (k: number): number => 2 * EPS + STEP * k;
export const K_AUTO = 4;
export const K_MIN = 1;
export const K_MAX = 6;
/** 들어 올리는 높이 */
export const LIFT = 0.25;

export const PSI_A = 64 * DEG;
export const PSI_B = 30 * DEG;
/** 흔들 팔 길이(바퀴 축 → 흔들 기어 가운데) */
export const ARM = 0.12;

export const MODULE = 0.012;
/** 기어 가운데(차 로컬) */
export const GA: V2 = [-0.3, 0.16];
export const PS: V2 = [-0.3277, 0.357];
export const IC: V2 = [-0.1573, 0.299];
export const CC: V2 = [-0.02, 0.1826];
/** 이 위상 상수(c = 0 에서 맞물리게 정한 값) */
export const W0 = 3.2463;
export const PS0 = 5.0124;
export const I0 = 2.4995;
export const CS0 = 2.0021;
export const CB0 = 2.6182;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, m: number): number => ((a % m) + m) % m;
/** 부드럽게 출발·멈춤 */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
const dS = (u: number): number => (u <= 0 || u >= 1 ? 0 : 6 * u * (1 - u));
/** 빨리 빨라졌다가 천천히 멈춤 */
export const F = (u: number): number => {
  const x = clamp(u, 0, 1);
  return 6 * x * x - 8 * x * x * x + 3 * x * x * x * x;
};
const dF = (u: number): number => (u <= 0 || u >= 1 ? 0 : 12 * u * (1 - u) * (1 - u));

export type Phase = 'wait' | 'push' | 'hold' | 'release' | 'run' | 'stop' | 'lift' | 'carry' | 'lower';

export interface Pose {
  /** 고리 안 시각 */
  c: number;
  phase: Phase;
  /** 차 가운데 x(세계) */
  x: number;
  /** 들림 */
  lift: number;
  /** 바퀴가 굴러간 기준 x(들려 있는 동안 굴지 않음) */
  xg: number;
  /** 흔들 팔 각 */
  psi: number;
  /** 태엽이 감긴 각 */
  theta: number;
  /** 이번에 감긴 최대 각 */
  thetaW: number;
  /** 차의 빠르기(x 방향, 1초에) */
  v: number;
  /** 손 화살표: 0 없음, 1 −x(뒤로 밂), 2 +y(듦), 3 −x(옮김), 4 −y(내림) */
  hand: 0 | 1 | 2 | 3 | 4;
}

/** 당긴 거리 d 로 한 고리 안 시각 c 의 자세 */
export function poseAt(c: number, d: number): Pose {
  const x1 = X0 + d - 2 * EPS;
  const thW = (d - EPS) / RW;
  const p: Pose = { c, phase: 'wait', x: X0, lift: 0, xg: X0, psi: PSI_B, theta: 0, thetaW: thW, v: 0, hand: 0 };
  if (c < 0.5) return p;
  if (c < 2.5) {
    const u = (c - 0.5) / 2;
    p.phase = 'push';
    p.x = X0 - d * S(u);
    p.v = (-d * dS(u)) / 2;
    const back = X0 - p.x;
    p.psi = PSI_B + (PSI_A - PSI_B) * Math.min(1, back / EPS);
    p.theta = Math.max(0, back - EPS) / RW;
    p.hand = 1;
  } else if (c < 3.0) {
    p.phase = 'hold';
    p.x = X0 - d;
    p.psi = PSI_A;
    p.theta = thW;
    p.hand = 1;
  } else if (c < 3.15) {
    p.phase = 'release';
    p.x = X0 - d;
    p.psi = PSI_A + (PSI_B - PSI_A) * S((c - 3) / 0.15);
    p.theta = thW;
  } else if (c < 6.15) {
    const u = (c - 3.15) / 3;
    p.phase = 'run';
    p.x = X0 - d + 2 * (d - EPS) * F(u);
    p.v = (2 * (d - EPS) * dF(u)) / 3;
    p.theta = thW * (1 - F(u));
  } else if (c < 7.0) {
    p.phase = 'stop';
    p.x = x1;
  } else if (c < 7.6) {
    p.phase = 'lift';
    p.x = x1;
    p.lift = LIFT * S((c - 7) / 0.6);
    p.hand = 2;
  } else if (c < 9.9) {
    const u = (c - 7.6) / 2.3;
    p.phase = 'carry';
    p.x = x1 + (X0 - x1) * S(u);
    p.v = ((X0 - x1) * dS(u)) / 2.3;
    p.lift = LIFT;
    p.hand = 3;
  } else if (c < 10.5) {
    p.phase = 'lower';
    p.x = X0;
    p.lift = LIFT * (1 - S((c - 9.9) / 0.6));
    p.hand = 4;
  }
  p.xg = c <= 6.15 ? p.x : x1;
  return p;
}

/** 한 고리 동안 바퀴 각이 바뀌는 양(k 단계에서 바퀴 기어 이 k 칸) */
export const loopTurn = (k: number): number => -(dOf(k) - 2 * EPS) / RW;

/** 바퀴 각 */
export const wheelAngle = (phiLoop: number, xg: number): number => phiLoop - (xg - X0) / RW;

export interface GearAngles {
  ga: number;
  w: number;
  ps: number;
  i: number;
  cs: number;
  cb: number;
  /** 흔들 기어 가운데 */
  wc: V2;
  /** 북·태엽·북 기어 길이 실제로 돈 각(Θ + 옮겨 가는 동안의 작은 맞춤 δ) */
  th: number;
}

/** 이끝원 합(작은–작은 .144, 작은–큰 .204)에서 .004 안쪽: 이보다 가까우면 이를 맞춘다(검산 v148\margin.mjs — 박힘 0, 잇는 띠가 가장 넓음) */
const TIP_P = 0.14;
const TIP_C = 0.2;

/**
 * 흔들 기어가 두 길 사이를 옮겨 가는 동안(ψB < ψ < ψA) 북 기어 길이 따라 도는 작은 각 δ(검증에서 더함).
 * 흔들 기어는 바퀴 기어 위를 구르며 돌기 때문에, 떠나는 기어·닿는 기어가 그대로 서 있으면 이가 서로 파고든다(.008 쯤).
 * 실물에서는 짐이 없는 쪽 기어 길이 밀려 조금 돈다. 큰 기어와 닿아 있는 동안은 큰 기어에, 북 기어와 닿아 있는 동안은
 * 북 기어에 이를 맞추고, 둘 다 떨어진 사이는 부드럽게 잇는다. 양 끝(ψB·ψA)에서는 0 이라 이어짐이 그대로다.
 */
export function swingDelta(phiA: number, psi: number): number {
  if (psi <= PSI_B + 1e-9 || psi >= PSI_A - 1e-9) return 0;
  // 바퀴 각을 이 한 칸(2π/10) 안으로: 당길 때 0~ε/Rw(.125), 놓을 때 2ε/Rw(.25)
  const tooth = TAU / 10;
  const fr = phiA - tooth * Math.round(phiA / tooth);
  const release = fr > (1.5 * EPS) / RW;
  // 맞물림 조건 10(β − W) + N(β + π − 상대) 을 감지 않고(이어지게) 재서, 끝 자세(맞물린 자세)와의 차이만큼 상대를 돌린다
  const inv = (p: number, f: number, cj: V2, nj: number): number => {
    const x = GA[0] + ARM * Math.cos(p);
    const y = GA[1] + ARM * Math.sin(p);
    const b = Math.atan2(cj[1] - y, cj[0] - x);
    const w = W0 + 2 * (p - PSI_B) - f;
    return (10 * (b - w) + nj * (b + Math.PI)) / TAU;
  };
  const delC = ((inv(psi, fr, CC, 20) - inv(PSI_B, release ? fr : 0, CC, 20)) * TAU) / 20;
  const delP = ((inv(psi, fr, PS, 10) - inv(PSI_A, release ? fr : EPS / RW, PS, 10)) * TAU) / 10;
  const wc: V2 = [GA[0] + ARM * Math.cos(psi), GA[1] + ARM * Math.sin(psi)];
  const dP = Math.hypot(wc[0] - PS[0], wc[1] - PS[1]);
  const dC = Math.hypot(wc[0] - CC[0], wc[1] - CC[1]);
  const a = dC - TIP_C;
  const b = dP - TIP_P;
  let u: number;
  if (a <= 0) u = 0;
  else if (b <= 0) u = 1;
  else u = a / (a + b);
  const s = S(u);
  return delC * (1 - s) + delP * s;
}

export function gearAngles(phiA: number, psi: number, theta: number, out?: GearAngles): GearAngles {
  const o = out ?? { ga: 0, w: 0, ps: 0, i: 0, cs: 0, cb: 0, wc: [0, 0], th: 0 };
  const th = theta + swingDelta(phiA, psi);
  o.th = th;
  o.ga = phiA;
  o.w = W0 + 2 * (psi - PSI_B) - phiA;
  o.ps = PS0 + th;
  o.i = I0 - th / 2;
  o.cs = CS0 + th;
  o.cb = CB0 + th;
  o.wc[0] = GA[0] + ARM * Math.cos(psi);
  o.wc[1] = GA[1] + ARM * Math.sin(psi);
  return o;
}

/**
 * 맞물림 어긋남(이 칸 단위, 0 이면 딱 맞음): 기어 i(가운데 ci, 잇수 ni, 각 ai)와 j.
 * 이 0 이 로컬 +x. β 방향에서 i 는 이, j 는 이골이어야 한다.
 */
export function meshError(ci: V2, ni: number, ai: number, cj: V2, nj: number, aj: number): number {
  const b = Math.atan2(cj[1] - ci[1], cj[0] - ci[0]);
  const fi = mod((ni * (b - ai)) / TAU, 1);
  const fj = mod((nj * (b + Math.PI - aj)) / TAU, 1);
  return mod(fi + fj, 1) - 0.5;
}

// ───────────── 태엽 ─────────────
export const SPR_R0 = 0.025;
export const SPR_R1 = 0.118;
export const SPR_TURNS = 4;
export const SPR_IN = 90 * DEG;
export const THETA_MAX = (dOf(K_MAX) - EPS) / RW;
/**
 * 태엽 중심선(u 0 안 끝 ~ 1 바깥 끝) → [반지름, 각].
 * 설계표 r = R0 + (R1 − R0)·u^p 에, 감길수록 곧은 몫 a 를 섞어 안쪽 감김끼리 겹치지 않게 했다(제작 결과 참고).
 */
export function springParams(theta: number): { p: number; a: number } {
  const w = clamp(theta / THETA_MAX, 0, 1.2);
  return { p: 0.7 + 1.8 * w, a: SPR_A * clamp((0.7 + 1.8 * w - 1) / 0.6, 0, 1) };
}
/** 다 감겼을 때 곧은 몫(가장 안쪽 감김 틈 .0025 > 0) */
export const SPR_A = 0.36;
export function springPoint(u: number, theta: number, p: number, a: number): V2 {
  const q = a * u + (1 - a) * Math.pow(u, p);
  return [SPR_R0 + (SPR_R1 - SPR_R0) * q, SPR_IN + u * (SPR_TURNS * TAU + theta)];
}

// ───────────── 당긴 거리 일정(고리마다 k 가 다를 수 있다) ─────────────
interface Seg {
  n0: number;
  k: number;
  /** 고리 n0 의 처음 바퀴 각 */
  phi0: number;
}

/** 고리 n 의 당긴 단계와 처음 바퀴 각. 시각을 되돌려도(음수 dt) 같은 답을 준다 */
export class Schedule {
  private segs: Seg[] = [{ n0: -Infinity, k: K_AUTO, phi0: 0 }];

  private seg(n: number): Seg {
    let s = this.segs[0]!;
    for (const q of this.segs) if (q.n0 <= n) s = q;
    return s;
  }

  k(n: number): number {
    return this.seg(n).k;
  }

  phi(n: number): number {
    const s = this.seg(n);
    const base = s.n0 === -Infinity ? 0 : s.n0;
    return s.phi0 + (n - base) * loopTurn(s.k);
  }

  /** 고리 n0 부터 k 로 */
  set(k: number, n0: number): void {
    if (this.k(n0) === k && this.segs.every((q) => q.n0 <= n0)) return;
    const phi0 = this.phi(n0);
    this.segs = this.segs.filter((q) => q.n0 < n0);
    if (this.segs.length === 0) this.segs.push({ n0: -Infinity, k, phi0: 0 });
    const prev = this.segs[this.segs.length - 1]!;
    if (prev.k !== k) this.segs.push({ n0, k, phi0 });
    // 너무 길어지지 않게 오래된 것은 합친다(앞 구간의 식이 그대로 이어지므로 phi 는 바뀌지 않는다)
    if (this.segs.length > 64) this.segs.splice(1, this.segs.length - 64);
  }
}
