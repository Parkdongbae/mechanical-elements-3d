// 091 캡슐 뽑기 기계 — 식(three 없음). 설계표 docs/modern100-sheets/091.md
// 좌표: 원판 중심 (0, 0), x 오른쪽, y 위, z 앞. 위에서 본 각 a 의 점은 (r cos a, −r sin a)(x, z). 손잡이는 시계 방향 θ, 원판은 +θ/5.
// 모든 값은 시각 c = mod(t, 15) 만의 닫힌 식이다. 걸쇠의 표(1,441칸)는 만들 때 한 번만 계산한다.
export const DEG = Math.PI / 180;
export const T = 15;
export const CY = 1.38875;

export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** 손잡이의 시계 방향 각(도) */
export function theta(c: number): number {
  return 26 * (S((c - 0.5) / 0.7) - S((c - 1.8) / 0.6)) + 225.5 * S((c - 4.2) / 2.6) + 134.5 * S((c - 7.8) / 2.2);
}

// ───────────── 원판·캡슐 ─────────────
export const RD = 0.58;
export const RC = 0.2;
export const RH = 0.21;
export const RE = 0.24;
export const YF = 1.62;
export const E_DEG = -40;
export const W_DEG = 32;
export const EXIT_X = RD * Math.cos(E_DEG * DEG);
export const EXIT_Z = -RD * Math.sin(E_DEG * DEG);
export const W_X = RD * Math.cos(W_DEG * DEG);
export const W_Z = -RD * Math.sin(W_DEG * DEG);
export const TE = 9.4232;
export const TW = 9.7109;
/** 처음 구멍 각 −40°, 32°, 104°, 176°, 248° */
export const HOLE_DEG = [-40, 32, 104, 176, 248];

/** E 에서 본 구멍 각 q(도) = −72 + θ/5 */
export const qDeg = (c: number): number => -72 + theta(c) / 5;
/** 구멍 중심과 출구(또는 W) 중심의 거리 */
export const holeGap = (c: number): number => 2 * RD * Math.sin((Math.abs(qDeg(c)) * DEG) / 2);

/** 공의 겉면이 출구 모서리에 닿아 있을 때의 중심 높이 */
function exitEdgeY(c: number): number {
  const d = RE - holeGap(c);
  return d <= 0 ? 1.82 : YF + Math.sqrt(Math.max(0, RC * RC - d * d));
}
function waitEdgeY(c: number): number {
  const d = RH - holeGap(c);
  return d <= 0 ? 2.22 : 2.02 + Math.sqrt(Math.max(0, RC * RC - d * d));
}

const SL = 25 * DEG;
export const Y1 = exitEdgeY(TE);
export const V1 = (exitEdgeY(TE + 1e-4) - exitEdgeY(TE - 1e-4)) / 2e-4;
/** 미끄럼길에 닿을 때의 공 중심 높이 */
export const YL = 0.55 + Math.tan(SL) * (1.3 - EXIT_Z) + RC / Math.cos(SL);
export const TG = TE + (V1 + Math.sqrt(V1 * V1 + 12 * (Y1 - YL))) / 6;
export const AS = (5 / 7) * 6 * Math.sin(SL);
export const Z1 = 1.3 + (RC / Math.cos(SL) - RC) / Math.tan(SL);
export const LR = (Z1 - EXIT_Z) / Math.cos(SL);
export const TR = Math.sqrt((2 * LR) / AS);
export const VS = AS * TR;
export const LT = 1.7 - Z1;
export const TT = (2 * LT) / VS;
export const YW = waitEdgeY(TW);
export const VW = (waitEdgeY(TW + 1e-4) - waitEdgeY(TW - 1e-4)) / 2e-4;
/** 기다리던 캡슐이 구멍 바닥에 닿는 시각 */
export const TARR = TW + (VW + Math.sqrt(VW * VW + 12 * (YW - 1.82))) / 6;

export interface Ball {
  x: number;
  y: number;
  z: number;
  /** 크기 배율 */
  size: number;
  /** 축 +x 둘레 굴러 돈 각(rad) */
  rx: number;
  show: boolean;
}
export const newBall = (): Ball => ({ x: 0, y: 0, z: 0, size: 1, rx: 0, show: true });

/** 구멍에서 출구로 가 떨어져 미끄럼길을 지나 꺼내지는 캡슐 */
export function exitBall(c: number, o: Ball): Ball {
  o.size = 1;
  o.rx = 0;
  o.show = true;
  if (c >= 12.3) {
    o.show = false;
    o.size = 0;
    o.x = EXIT_X;
    o.y = 1.1;
    o.z = 1.7;
    return o;
  }
  const th = theta(c);
  const A = (-112 + th / 5) * DEG;
  const hx = RD * Math.cos(A);
  const hz = -RD * Math.sin(A);
  let raise = 0;
  if (c < TG) {
    if (c < TE) o.y = exitEdgeY(c);
    else {
      const u = c - TE;
      o.y = Y1 + V1 * u - 3 * u * u;
    }
    const w = 1 - S((c - 9.56) / 0.17);
    o.x = EXIT_X + (hx - EXIT_X) * w;
    o.z = EXIT_Z + (hz - EXIT_Z) * w;
  } else {
    const u = c - TG;
    o.x = EXIT_X;
    if (u <= TR) {
      const s = (AS * u * u) / 2;
      o.z = EXIT_Z + s * Math.cos(SL);
      o.y = YL - s * Math.sin(SL);
      o.rx = s / RC;
    } else {
      const b = Math.min(TT, u - TR);
      o.z = Z1 + VS * b - (VS * VS * b * b) / (4 * LT);
      o.y = 0.75;
      o.rx = (LR + (o.z - Z1)) / RC;
    }
  }
  raise = 0.35 * S((c - 11.5) / 0.5);
  o.y += raise;
  o.size = 1 - S((c - 12) / 0.3);
  return o;
}

/** 기다리는 줄의 맨 아래 캡슐 중심 높이(둘째·셋째는 .40, .80 위) */
export function waitY(c: number): number {
  if (c < TW) return waitEdgeY(c);
  if (c >= TARR) return 1.82;
  const u = c - TW;
  return YW + VW * u - 3 * u * u;
}
/** 통 위에 새로 채우는 캡슐의 크기 */
export const refillSize = (c: number): number => S((c - 12.6) / 0.8);

/** 원판의 구멍 속 캡슐(처음 각 32°, 104°, 176° 중 k = 0..2) — 구멍 중심 */
export function holeXZ(c: number, k: number, out: { x: number; z: number }): void {
  const a = (HOLE_DEG[k + 1]! + theta(c) / 5) * DEG;
  out.x = RD * Math.cos(a);
  out.z = -RD * Math.sin(a);
}

/** 멈춘 13개(첫 층 9개, 둘째 층 4개) — 반지름 .199 */
export const STACK: [number, number, number][] = [
  [-0.738, 2.22, -0.157],
  [-0.613, 2.22, 0.226],
  [-0.489, 2.22, 0.608],
  [-0.469, 2.22, -0.456],
  [-0.344, 2.22, -0.073],
  [-0.22, 2.22, 0.309],
  [-0.2, 2.22, -0.754],
  [-0.075, 2.22, -0.372],
  [0.194, 2.22, -0.671],
  [-0.565, 2.54578, -0.001],
  [-0.441, 2.54578, 0.381],
  [-0.296, 2.54578, -0.3],
  [-0.027, 2.54578, -0.599]
];

// ───────────── 동전 ─────────────
export interface Coin {
  /** M 에서 잰 중심 (x, y) */
  x: number;
  y: number;
  size: number;
  /** 동전 자신의 rotation.z(rad) */
  rotZ: number;
  show: boolean;
}
export const newCoin = (): Coin => ({ x: 0, y: 0, size: 1, rotZ: 0, show: false });
export const COIN_R = 0.11;
export const COIN_ANG = 135.5;
export const COIN_RAD = 0.17;
export const COIN_FALL_END = 0.73 - CY;

export function coinState(c: number, o: Coin): Coin {
  o.show = true;
  o.size = 1;
  o.rotZ = 0;
  if (c < 2.5 || c >= 13.6) {
    o.show = false;
    o.size = 0;
    o.x = 0;
    o.y = 0;
    return o;
  }
  const a = COIN_ANG * DEG;
  if (c < 4.2) {
    const r = c < 2.9 ? COIN_RAD + 0.6 : COIN_RAD + 0.6 * (1 - S((c - 2.9) / 0.9));
    o.size = S((c - 2.5) / 0.4);
    o.x = r * Math.cos(a);
    o.y = r * Math.sin(a);
  } else if (c < 6.8) {
    const th = theta(c);
    const b = (COIN_ANG - th) * DEG;
    o.x = COIN_RAD * Math.cos(b);
    o.y = COIN_RAD * Math.sin(b);
    o.rotZ = -th * DEG;
  } else {
    const u = c - 6.8;
    o.x = 0;
    o.y = Math.max(COIN_FALL_END, -COIN_RAD - 3 * u * u);
    o.rotZ = -225.5 * DEG;
    if (c >= 13) o.size = 1 - S((c - 13) / 0.6);
  }
  return o;
}

// ───────────── 두 걸쇠의 표(1,441칸) ─────────────
export const NCELL = 1441;
export type V2 = [number, number];
const polar = (r: number, aDeg: number): V2 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

/** 걸림 턱 원판 윤곽(원판 좌표, 반시계). 끝은 첫 점과 이어진다 */
export function stepDiscOutline(): V2[] {
  const pts: V2[] = [];
  const xo = -0.03;
  const yo = Math.sqrt(0.26 * 0.26 - 0.03 * 0.03);
  const yi = Math.sqrt(0.17 * 0.17 - 0.03 * 0.03);
  const c26 = Math.cos(26 * DEG);
  const s26 = Math.sin(26 * DEG);
  const aOut = Math.atan2(xo * s26 + yo * c26, xo * c26 - yo * s26) / DEG;
  const aIn = Math.atan2(xo * s26 + yi * c26, xo * c26 - yi * s26) / DEG;
  const a0 = aOut < 0 ? aOut + 360 : aOut; // 122.63
  const a3 = (aIn < 0 ? aIn + 360 : aIn) + 360; // 126.16 + 360
  // ① r .26 의 호 a0 → 400°, 1° 마다
  pts.push(polar(0.26, a0));
  for (let a = Math.floor(a0) + 1; a <= 400; a++) pts.push(polar(0.26, a));
  // ② 400 → 442°, 20칸
  for (let k = 1; k <= 20; k++) {
    const a = 400 + (42 * k) / 20;
    pts.push(polar(0.26 - 0.09 * S((a - 400) / 42), a));
  }
  // ③ 442° → a3, r .17, 1° 마다
  for (let a = 443; a < a3; a++) pts.push(polar(0.17, a));
  pts.push(polar(0.17, a3));
  return pts;
}

/** 톱니바퀴 윤곽(원판 좌표, 반시계): 126~180° 는 r .36 의 매끈한 호, 그 뒤 18° 마다 이 17개 */
export function ratchetOutline(): V2[] {
  const pts: V2[] = [];
  for (let a = 126; a <= 180; a++) pts.push(polar(0.36, a));
  for (let k = 0; k < 17; k++) {
    const a = 180 + 18 * k;
    pts.push(polar(0.36, a), polar(0.31, a));
    // a+3° 부터 3° 마다 같은 간격(.01)으로 늘어, 다음 이의 r .36(a+18°)에 닿는다
    for (let j = 0; j < 5; j++) pts.push(polar(0.31 + (0.05 * j) / 5, a + 3 + 3 * j));
  }
  return pts;
}

class Poly {
  xs: Float64Array;
  ys: Float64Array;
  n: number;
  constructor(p: V2[]) {
    this.n = p.length;
    this.xs = new Float64Array(this.n);
    this.ys = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.xs[i] = p[i]![0];
      this.ys[i] = p[i]![1];
    }
  }
  /** 점이 윤곽 밖이고 모든 선분에서 thr 이상 떨어졌는가 */
  clear(px: number, py: number, thr: number): boolean {
    const { xs, ys, n } = this;
    const t2 = thr * thr;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const ax = xs[i]!;
      const ay = ys[i]!;
      const dx = xs[j]! - ax;
      const dy = ys[j]! - ay;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      if (ex * ex + ey * ey < t2) return false;
    }
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = ys[i]!;
      const yj = ys[j]!;
      if (yi > py !== yj > py && px < ((xs[j]! - xs[i]!) * (py - yi)) / (yj - yi) + xs[i]!) inside = !inside;
    }
    return !inside;
  }
  /** 점에서 윤곽까지의 거리(밖이면 +, 안이면 −) */
  signed(px: number, py: number): number {
    const { xs, ys, n } = this;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const ax = xs[i]!;
      const ay = ys[i]!;
      const dx = xs[j]! - ax;
      const dy = ys[j]! - ay;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d < best) best = d;
    }
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = ys[i]!;
      const yj = ys[j]!;
      if (yi > py !== yj > py && px < ((xs[j]! - xs[i]!) * (py - yi)) / (yj - yi) + xs[i]!) inside = !inside;
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best);
  }
}

export const PR = 0.03;
export const Q_X = 0.4;
export const Q_Y = 0.2;
export const PAWL_L = 0.4;
/** 걸쇠를 λ 만큼 들었을 때 핀의 중심(M 에서 잰 세계 방향) */
export const pinX = (lam: number): number => Q_X - PAWL_L * Math.cos(lam);
export const pinY = (lam: number): number => Q_Y + PAWL_L * Math.sin(lam);

let stepPoly: Poly | null = null;
export const stepOutline = stepDiscOutline();
const getStepPoly = (): Poly => (stepPoly ??= new Poly(stepOutline));

/** 동전 걸쇠의 λ(rad) — 원판 각 th(도)에서 핀이 윤곽을 뚫지 않고, 동전이 있으면 동전과의 중심 거리도 .14 이상인 가장 작은 값 */
export function solveLambda(th: number, coin: boolean): number {
  const poly = getStepPoly();
  const ct = Math.cos(th * DEG);
  const st = Math.sin(th * DEG);
  const cb = (COIN_ANG - th) * DEG;
  const cx = COIN_RAD * Math.cos(cb);
  const cy = COIN_RAD * Math.sin(cb);
  const feas = (lam: number): boolean => {
    const px = pinX(lam);
    const py = pinY(lam);
    if (coin && Math.hypot(px - cx, py - cy) < COIN_R + PR - 1e-9) return false;
    // 원판 좌표 = 세계 점을 +th 만큼 돌린 값
    return poly.clear(px * ct - py * st, px * st + py * ct, PR - 1e-9);
  };
  if (feas(0)) return 0;
  let lo = 0;
  let hi = 0.5;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (feas(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** 거꾸로 막는 걸쇠 */
export const RP_AX = -0.537401;
export const RP_AY = 0.169706;
export const RP_TX = -0.231224;
export const RP_TY = 0.231224;
export const RP_L = Math.hypot(RP_TX - RP_AX, RP_TY - RP_AY);
export const RP_BASE = Math.atan2(RP_TY - RP_AY, RP_TX - RP_AX);
export const RP_TIP_R = 0.012;
let ratchPoly: Poly | null = null;
export const ratchOutline = ratchetOutline();
const getRatchPoly = (): Poly => (ratchPoly ??= new Poly(ratchOutline));

export function solveRatchet(th: number): number {
  const poly = getRatchPoly();
  const ct = Math.cos(th * DEG);
  const st = Math.sin(th * DEG);
  const feas = (m: number): boolean => {
    const a = RP_BASE + m;
    const px = RP_AX + RP_L * Math.cos(a);
    const py = RP_AY + RP_L * Math.sin(a);
    return poly.clear(px * ct - py * st, px * st + py * ct, RP_TIP_R - 1e-9);
  };
  if (feas(0)) return 0;
  // 끝이 올라갈수록 끝의 각도 함께 밀려 벽 쪽으로 돌아가므로 「가능한 m」은 이어진 구간이 아니다.
  // 이분법만 쓰면 가운데 값이 벽에 막혀 끝 높이(9.28°)로 튀므로, 0 에서 조금씩 올려 처음 가능한 m 을 찾고 그 앞 구간에서 36번 이분한다.
  let lo = 0;
  let hi = -1;
  for (let m = 0.004; m <= 0.5 + 1e-9; m += 0.004) {
    if (feas(m)) {
      hi = m;
      break;
    }
    lo = m;
  }
  if (hi < 0) hi = 0.5;
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) / 2;
    if (feas(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

export interface Tables {
  /** 동전 없을 때·있을 때의 λ(rad), θ 0~360° 를 .25° 마다 */
  lamNone: Float64Array;
  lamCoin: Float64Array;
  /** 톱니 걸쇠의 m(rad) */
  m: Float64Array;
}
let tables: Tables | null = null;
/** 표는 한 번만 만든다(update 는 읽기만 한다) */
export function getTables(): Tables {
  if (tables) return tables;
  const lamNone = new Float64Array(NCELL);
  const lamCoin = new Float64Array(NCELL);
  const m = new Float64Array(NCELL);
  for (let i = 0; i < NCELL; i++) {
    const th = i / 4;
    lamNone[i] = solveLambda(th, false);
    lamCoin[i] = solveLambda(th, true);
    m[i] = solveRatchet(th);
  }
  tables = { lamNone, lamCoin, m };
  return tables;
}
export function lookup(tab: Float64Array, th: number): number {
  const f = clamp01(th / 360) * (NCELL - 1);
  const i = Math.min(NCELL - 2, Math.floor(f));
  return tab[i]! + (tab[i + 1]! - tab[i]!) * (f - i);
}
/** 시각 c 의 동전 걸쇠 λ(rad): 3.8~6.8 에는 「있음」, 그 밖에는 「없음」 */
export function lambdaAt(c: number, tabs: Tables): number {
  const th = theta(c);
  return lookup(c >= 3.8 && c < 6.8 ? tabs.lamCoin : tabs.lamNone, th);
}
/**
 * 톱니 걸쇠 m(rad). 이의 급한 벽을 넘는 칸에서는 표 값이 한 번에 크게 떨어진다 —
 * 그 칸을 직선으로 이으면 끝이 벽에 박히므로, 값이 .03 rad(1.7°) 넘게 벌어진 칸은 높은 쪽 값을 쓴다(다음 칸에서 딱 걸린다)
 */
export function ratchetAt(c: number, tabs: Tables): number {
  const th = theta(c);
  const f = clamp01(th / 360) * (NCELL - 1);
  const i = Math.min(NCELL - 2, Math.floor(f));
  const a = tabs.m[i]!;
  const b = tabs.m[i + 1]!;
  if (Math.abs(b - a) > 0.03) return Math.max(a, b);
  return a + (b - a) * (f - i);
}

/** 용수철 윗점의 높이와 길이 */
export const springTop = (lam: number): number => 0.2 + 0.22 * Math.sin(lam) + 0.045 * Math.cos(lam) + 0.03;
export const springLen = (lam: number): number => 0.42 - 0.012 - springTop(lam);

/** 폴리곤 검사용(시험 파일이 쓴다) */
export function stepClear(th: number, lam: number): number {
  const ct = Math.cos(th * DEG);
  const st = Math.sin(th * DEG);
  const px = pinX(lam);
  const py = pinY(lam);
  return getStepPoly().signed(px * ct - py * st, px * st + py * ct) - PR;
}
export function ratchClear(th: number, m: number): number {
  const ct = Math.cos(th * DEG);
  const st = Math.sin(th * DEG);
  const a = RP_BASE + m;
  const px = RP_AX + RP_L * Math.cos(a);
  const py = RP_AY + RP_L * Math.sin(a);
  return getRatchPoly().signed(px * ct - py * st, px * st + py * ct) - RP_TIP_R;
}

// ───────────── 조작(2026-12-02): 손잡이의 각 θ 와 사건이 일어난 뒤의 시간 u 로 정하는 식 ─────────────
// 자동 움직임의 식(exitBall·waitY·coinState)과 같은 숫자를 쓰되, 시각 c 대신 「손잡이가 이 한 바퀴에서 돈 각 θ(도)」와
// 「사건(공이 떨어지기 시작, 기다리던 공이 떨어지기 시작, 동전이 떨어지기 시작)이 일어난 뒤 흐른 시간」으로 정한다.
/** 동전이 없을 때 손잡이가 막히는 각 */
export const TH_BLOCK = 26;
/** 톱니바퀴가 매끈해 거꾸로 돌릴 수 있는 각(이보다 더 돌린 뒤에는 거꾸로 못 돌림) */
export const TH_FREE = 43;
/** 동전이 걸림 턱 자리의 열린 쪽에 와서 떨어지기 시작하는 각 */
export const TH_COIN_OUT = 225.5;
/** 캡슐이 출구 모서리를 넘어 떨어지기 시작하는 각 */
export const TH_E = theta(TE);
/** 기다리던 캡슐이 빈 구멍으로 떨어지기 시작하는 각 */
export const TH_W = theta(TW);
/** 공의 가로 자리가 구멍에서 출구로 옮겨 가는 각의 처음과 끝 */
export const TH_A = theta(9.56);
export const TH_B = theta(9.73);
/** E 의 떨어짐이 시작된 뒤 미끄럼길에 닿기까지, W 의 떨어짐이 구멍 바닥에 닿기까지 걸리는 시간 */
export const U_G = TG - TE;
export const U_ARR = TARR - TW;
/** 동전이 떨어지는 데 걸리는 시간(자동: 6.8 → 7.204) */
export const U_COIN_FALL = 0.404;
/** 동전이 통에 누운 채로 있다가 비워지기 시작하는 때(자동: 6.8 → 13) */
export const U_COIN_EMPTY = 6.2;

/** S 의 역함수(0~1) */
export function invS(y: number): number {
  const t = clamp01(y);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < t) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

const gapTh = (th: number): number => 2 * RD * Math.sin((Math.abs(-72 + th / 5) * DEG) / 2);
export function exitEdgeYTh(th: number): number {
  const d = RE - gapTh(th);
  return d <= 0 ? 1.82 : YF + Math.sqrt(Math.max(0, RC * RC - d * d));
}
export function waitEdgeYTh(th: number): number {
  const d = RH - gapTh(th);
  return d <= 0 ? 2.22 : 2.02 + Math.sqrt(Math.max(0, RC * RC - d * d));
}

/** 이 한 바퀴의 캡슐: th = 손잡이가 돈 각, uE = 모서리를 넘은 뒤 흐른 시간(아직이면 음수) */
export function exitBallM(th: number, uE: number, o: Ball): Ball {
  o.size = 1;
  o.rx = 0;
  o.show = true;
  const cB = uE >= 0 ? TE + uE : 0;
  if (uE >= 0 && cB >= 12.3) {
    o.show = false;
    o.size = 0;
    o.x = EXIT_X;
    o.y = 1.1;
    o.z = 1.7;
    return o;
  }
  const A = (-112 + th / 5) * DEG;
  const hx = RD * Math.cos(A);
  const hz = -RD * Math.sin(A);
  // 구멍에서 출구로 옮겨 가는 비율: 손잡이의 각으로(자동 움직임과 거의 같음), 그리고 떨어지기 시작한 뒤 .25초 안에 출구 중심으로
  // (손잡이를 모서리 직전에 멈춰도 공이 출구 바닥판의 가장자리에 박히지 않고 구멍 가운데로 내려오게)
  const w = Math.min(1 - S((th - TH_A) / (TH_B - TH_A)), uE < 0 ? 1 : 1 - S(uE / 0.25));
  const ox = (hx - EXIT_X) * w;
  const oz = (hz - EXIT_Z) * w;
  if (uE < U_G) {
    o.y = uE < 0 ? exitEdgeYTh(th) : Y1 + V1 * uE - 3 * uE * uE;
    o.x = EXIT_X + ox;
    o.z = EXIT_Z + oz;
  } else {
    const u = uE - U_G;
    o.x = EXIT_X + ox;
    if (u <= TR) {
      const s = (AS * u * u) / 2;
      o.z = EXIT_Z + s * Math.cos(SL) + oz;
      o.y = YL - s * Math.sin(SL);
      o.rx = s / RC;
    } else {
      const b = Math.min(TT, u - TR);
      o.z = Z1 + VS * b - (VS * VS * b * b) / (4 * LT) + oz;
      o.y = 0.75;
      o.rx = (LR + (o.z - oz - Z1)) / RC;
    }
  }
  if (uE >= 0) {
    o.y += 0.35 * S((cB - 11.5) / 0.5);
    o.size = 1 - S((cB - 12) / 0.3);
  }
  return o;
}

/** 이 한 바퀴의 맨 아래 기다리는 캡슐 중심 높이(uW = 떨어지기 시작한 뒤 흐른 시간, 아직이면 음수) */
export function waitYM(th: number, uW: number): number {
  if (uW < 0) return waitEdgeYTh(th);
  if (uW >= U_ARR) return 1.82;
  return YW + VW * uW - 3 * uW * uW;
}

export function holeXZTh(th: number, k: number, out: { x: number; z: number }): void {
  const a = (HOLE_DEG[k + 1]! + th / 5) * DEG;
  out.x = RD * Math.cos(a);
  out.z = -RD * Math.sin(a);
}

/** 동전 자리에 들어앉은 동전이 손잡이와 함께 th 만큼 돈 모습 */
export function coinTurnM(th: number, o: Coin): Coin {
  const b = (COIN_ANG - th) * DEG;
  o.show = true;
  o.size = 1;
  o.x = COIN_RAD * Math.cos(b);
  o.y = COIN_RAD * Math.sin(b);
  o.rotZ = -th * DEG;
  return o;
}
/** 동전이 떨어지기 시작한 뒤 u 초(통에 누워 있다가 비워짐) */
export function coinFallM(u: number, o: Coin): Coin {
  o.x = 0;
  o.y = Math.max(COIN_FALL_END, -COIN_RAD - 3 * u * u);
  o.rotZ = -TH_COIN_OUT * DEG;
  o.size = u >= U_COIN_EMPTY ? 1 - S((u - U_COIN_EMPTY) / 0.6) : 1;
  o.show = o.size > 1e-4;
  return o;
}

/** θ 로 읽는 걸쇠 값(동전이 걸림 턱 자리에 있으면 coin = true) */
export const lambdaAtTh = (th: number, coin: boolean, tabs: Tables): number => lookup(coin ? tabs.lamCoin : tabs.lamNone, th);
export function ratchetAtTh(th: number, tabs: Tables): number {
  const f = clamp01(th / 360) * (NCELL - 1);
  const i = Math.min(NCELL - 2, Math.floor(f));
  const a = tabs.m[i]!;
  const b = tabs.m[i + 1]!;
  if (Math.abs(b - a) > 0.03) return Math.max(a, b);
  return a + (b - a) * (f - i);
}
