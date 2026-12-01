// 077 전동 드릴의 힘 조절 고리 — 식(three 없음). 설계표 docs/modern100-sheets/077.md 의 「움직임의 식」을 그대로 옮겼다.
// 각은 모두 도(°). q 는 고리 기어가 −쪽으로 돈 양(0 이상), φ 는 캐리어(출력축)와 나사가 돈 각, θs 는 태양 기어(모터)가 돈 각.
// 윌리스 식: 4φ = θs − 3q. 모든 값은 시각 c(0~15초)와 숫자 n 만의 닫힌 식이다. 기어와 나사의 자리를 저장하거나 적분하지 않는다.

export const DEG = Math.PI / 180;
export const T = 15;

// 구슬과 돌기
export const RB = 0.91; // 구슬 중심의 반지름
export const BR = 0.12; // 구슬 반지름
export const BH = 0.09; // 돌기 높이
export const ALPHA = 40 * DEG; // 비탈
export const TANA = Math.tan(ALPHA);
export const VS = RB * Math.sin(15 * DEG);
export const U0 = BR * Math.tan(20 * DEG);
export const BB = VS - U0; // 돌기 아래 반폭
export const WW = BB - BH / TANA; // 돌기 윗면 반폭
export const QP = 4.7629905; // 곧은 비탈이 끝나는 q
export const TR = 0.3546167; // 기준 돌림힘(n = 10, q = QP)

export const mod = (x: number, m: number): number => x - Math.floor(x / m) * m;

/** 구슬이 올라간 거리 y(q) (q: 도, 양수) */
export function ballY(q: number): number {
  const delta = 15 - mod(q, 30);
  const v = Math.abs(RB * Math.sin(delta * DEG));
  if (v >= BB + U0) return 0;
  if (v >= WW + BR * Math.sin(ALPHA)) return (BB - v) * TANA + BR / Math.cos(ALPHA) - BR;
  if (v >= WW) return BH + Math.sqrt(Math.max(0, BR * BR - (v - WW) * (v - WW))) - BR;
  return BH;
}

/** 누름 용수철의 모형 힘의 바닥 e(n) */
export const eOf = (n: number): number => 0.14 + 0.03 * (n - 1);
/** 누름판 뒷면 z */
export const znOf = (n: number): number => 0.71 - 0.03 * (n - 1);

/** 곧은 비탈(0 ≤ q ≤ QP)에서 기준 돌림힘에 대한 비율 U(n, q) */
export function torqueU(n: number, q: number): number {
  const F = eOf(n) + ballY(q);
  return (F * TANA * RB * Math.cos((15 - q) * DEG)) / TR;
}

/** 나사가 더 돌아간 각 φ 에 대한 저항 W */
export function loadW(phi: number): number {
  return phi <= 540 ? 0.1 + (0.5 * phi) / 540 : 0.6 + 0.08 * (phi - 540);
}
/** 저항 W 에서의 각 */
export function phiOfW(W: number): number {
  return W <= 0.6 ? ((W - 0.1) * 540) / 0.5 : 540 + (W - 0.6) / 0.08;
}

/** 숫자 n 하나에 정해지는 값들 */
export interface Params {
  n: number;
  zn: number;
  e: number;
  S: number; // 밀리기 시작하는 값
  P: number; // 넘는 값(정한 힘)
  phiE: number; // 멈춘 각
  thetaP: number; // 헛돌기 시작하는 태양 각
  m: number;
  thetaEnd: number;
}
const cache = new Map<number, Params>();
export function paramsOf(nIn: number): Params {
  const n = Math.max(1, Math.min(10, Math.round(nIn)));
  const hit = cache.get(n);
  if (hit) return hit;
  const S = torqueU(n, 0);
  const P = torqueU(n, QP);
  const phiE = phiOfW(P);
  const m = 2 * Math.round((2880 - 4 * phiE) / 180);
  const p: Params = { n, zn: znOf(n), e: eOf(n), S, P, phiE, thetaP: 4 * phiE + 3 * QP, m, thetaEnd: 4 * phiE + 90 * m };
  cache.set(n, p);
  return p;
}

/** 부드러운 오르내림(a = 0.4 초 동안 가속·감속) */
export function G(x: number, D: number, a = 0.4): number {
  if (x <= 0) return 0;
  if (x >= D) return 1;
  const V = 1 / (D - a);
  if (x < a) return (V * x * x) / (2 * a);
  if (x < D - a) return V * (x - a / 2);
  return 1 - (V * (D - x) * (D - x)) / (2 * a);
}

export const Qs = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * x * (10 - 15 * x + 6 * x * x);
};

/** 한 시각의 모든 값 */
export interface State {
  c: number;
  n: number;
  thetaS: number;
  phi: number;
  q: number;
  y: number;
  /** 저항 W(φ) */
  W: number;
  /** 초록 막대의 값 B */
  B: number;
  /** 0 준비, 1 조임, 2 구슬이 비탈을 오름, 3 헛돎, 4 모터를 끔, 5 풂, 6 쉼 */
  phase: number;
  /** 구슬이 비탈을 오르는 중인가(q > 0 이고 아직 헛돌지 않음) */
  climbing: boolean;
}
export const newState = (): State => ({ c: 0, n: 5, thetaS: 0, phi: 0, q: 0, y: 0, W: 0.1, B: 0, phase: 0, climbing: false });

export function sunAngle(c: number, p: Params): number {
  if (c < 0.5) return 0;
  if (c < 7.7) return p.thetaEnd * G(c - 0.5, 7.2);
  if (c < 8.7) return p.thetaEnd;
  if (c < 14.3) return p.thetaEnd - 4 * p.phiE * G(c - 8.7, 5.6);
  return 90 * p.m;
}

export function state(tIn: number, nIn: number, out: State): State {
  const p = paramsOf(nIn);
  const c = mod(tIn, T);
  const th = sunAngle(c, p);
  out.c = c;
  out.n = p.n;
  out.thetaS = th;
  let phi: number;
  let q: number;
  let phase: number;
  if (c < 8.7) {
    if (th >= p.thetaP) {
      phi = p.phiE;
      q = (th - 4 * p.phiE) / 3;
      phase = c < 7.7 ? 3 : 4;
    } else if (loadW(th / 4) <= p.S) {
      phi = th / 4;
      q = 0;
      phase = c < 0.5 ? 0 : 1;
    } else {
      let lo = 0;
      let hi = QP;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (torqueU(p.n, mid) < loadW((th - 3 * mid) / 4)) lo = mid;
        else hi = mid;
      }
      q = (lo + hi) / 2;
      phi = (th - 3 * q) / 4;
      phase = 2;
    }
  } else if (c < 14.3) {
    const g = G(c - 8.7, 5.6);
    phi = p.phiE * (1 - g);
    q = 30 * p.m;
    phase = 5;
  } else {
    phi = 0;
    q = 30 * p.m;
    phase = 6;
  }
  out.phi = phi;
  out.q = q;
  out.phase = phase;
  out.climbing = phase === 2;
  out.y = ballY(q);
  out.W = loadW(phi);
  out.B = loadW(phi) * Qs((c - 0.1) / 0.4) * (1 - Qs((c - 8.0) / 0.6));
  return out;
}

/** 고리 기어 돌기(고리 로컬 30i°) 가운데 세계 각 target 에 가장 가까운 것의 세계 각(도) */
export function nearestBumpAngle(q: number, target: number): number {
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < 12; i++) {
    const a = 30 * i - q;
    let d = mod(a - target + 180, 360) - 180;
    d = Math.abs(d);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best;
}

/** 지금의 구슬 쪽 돌림힘 비율 U(곧은 비탈 위에서만 쓴다) */
export const forceF = (n: number, y: number): number => eOf(n) + y;
