// 116 움직임을 느끼는 작은 칩 — 식(three 없음). 설계표 docs/modern100-sheets/116.md
// 좌표: 세계 x(앞에서 보아 오른쪽 +) · z(보는 사람 쪽 +). 받침판 묶음은 position = X(t) 만큼 움직이고, 칩은 그 안의 좌표를 쓴다.
export const DEG = Math.PI / 180;
export const T = 8;
/** 쉴 때의 빗살 틈 */
export const GAP = 0.05;
/** 추가 가장 많이 밀리는 거리(S = 1, θ = 0) */
export const U_MAX = 0.035;
/** 판이 흔들리는 거리(S = 1) */
export const SWING = 0.25;
/** 읽은 값 막대의 길이(R = 1 일 때) */
export const BAR_LEN = 0.85;

/** 재생 중 자동↔조작이 바뀔 때 세기·각을 이어 주는 시간(초) */
export const BLEND = 0.6;
/** 0~1 → 부드러운 0~1 */
export const ease = (k: number): number => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};

export const clamp =(v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 자동으로 흔드는 세기 S(t): 0.10 ~ 1.00, 8초에 한 번 */
export const autoS = (t: number): number => 0.55 - 0.45 * Math.cos((Math.PI * t) / 4);

export interface Shake {
  /** 세기 0~1 */
  s: number;
  /** 비스듬한 각(라디안) */
  th: number;
}

/** 조작 값(세기 %, 각도 °) 또는 자동(null) → 세기와 각 */
export function shakeOf(manual: { shake: number; tilt: number } | null, t: number): Shake {
  if (manual === null) return { s: autoS(t), th: 0 };
  return { s: clamp(manual.shake, 0, 100) / 100, th: clamp(manual.tilt, 0, 90) * DEG };
}

/** 받침판의 자리 X = 0.25·S·sin(πt)·d, d = (cosθ, 0, sinθ) */
export function plateAt(t: number, k: Shake): [number, number] {
  const a = SWING * k.s * Math.sin(Math.PI * t);
  return [a * Math.cos(k.th), a * Math.sin(k.th)];
}

/** 추가 칩에 대해 밀린 거리(x 방향만): 판과 같은 부호 */
export const pushU = (t: number, k: Shake): number => U_MAX * k.s * Math.cos(k.th) * Math.sin(Math.PI * t);

/** 왼쪽 고정 빗살 A 와의 틈, 오른쪽 고정 빗살 B 와의 틈 */
export const gapA = (u: number): number => GAP + u;
export const gapB = (u: number): number => GAP - u;
/** 전기를 모으는 정도(쉴 때 1): 틈에 반비례 */
export const capA = (u: number): number => GAP / gapA(u);
export const capB = (u: number): number => GAP / gapB(u);
/** 읽은 값 R = (CB − CA)/(CB + CA) = u/0.05 */
export function readR(u: number): number {
  const a = capA(u);
  const b = capB(u);
  return (b - a) / (b + a);
}

/** 손이 미는 힘 화살표: 판 테두리까지의 거리 rim(θ) */
export function rim(th: number): number {
  const c = Math.abs(Math.cos(th));
  const s = Math.abs(Math.sin(th));
  const a = c < 1e-9 ? Infinity : 1.75 / c;
  const b = s < 1e-9 ? Infinity : 1.55 / s;
  return Math.min(a, b);
}

/** 용수철 다리 k(1~4)의 x. sx = ±1(오른쪽·왼쪽), u = 추의 밀림. k = 0 은 추 끝, k = 5 는 기둥 */
export function legX(sx: number, u: number, k: number): number {
  const x0 = sx * 0.62 + u;
  return x0 + (sx * 1.22 - x0) * (k / 5);
}

/** 모든 시각에서 쓰는 한 묶음 */
export interface State {
  s: number;
  th: number;
  /** 받침판 자리 */
  X: [number, number];
  u: number;
  dA: number;
  dB: number;
  CA: number;
  CB: number;
  R: number;
  /** 손이 미는 힘의 부호(방향 d 에 대한 +1/−1) */
  sg: number;
  /** 손이 미는 힘의 길이 */
  hand: number;
}

export function stateAt(t: number, manual: { shake: number; tilt: number } | null): State {
  return stateWith(t, shakeOf(manual, t));
}

/** 세기·각을 직접 주어 계산(자동↔조작 사이를 부드럽게 이을 때) */
export function stateWith(t: number, k: Shake): State {
  const X = plateAt(t, k);
  const u = pushU(t, k);
  const sn = Math.sin(Math.PI * t);
  return {
    s: k.s,
    th: k.th,
    X,
    u,
    dA: gapA(u),
    dB: gapB(u),
    CA: capA(u),
    CB: capB(u),
    R: readR(u),
    sg: sn > 0 ? -1 : 1,
    hand: 0.55 * k.s * Math.abs(sn)
  };
}
