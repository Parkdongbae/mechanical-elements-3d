// 143 밀면 열리는 비상문 막대 — 식(three 없음). 설계표 docs/modern100-sheets/143.md
// 좌표: 위에서 본 x(오른쪽)·z(방 안쪽 +). 문 위 부품의 좌표는 「문이 닫혔을 때의 세계 좌표」로 적는다.
// 문은 경첩 축 H 둘레로 rotation.y = γ(γ > 0 이면 −z 로 열림).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 부드러운 걸음 S(u) = u²(3 − 2u) */
export const S = (u: number): number => {
  const v = clamp(u, 0, 1);
  return v * v * (3 - 2 * v);
};
/** S 의 역함수(0~1) */
export const Sinv = (y: number): number => 0.5 - Math.sin(Math.asin(clamp(1 - 2 * y, -1, 1)) / 3);

export const PERIOD = 12;
/** 경첩 축 */
export const HX = -0.7;
export const HZ = -0.05;
/** 미는 깊이 최대, 문 각 최대(도) */
export const D_MAX = 0.05;
export const G_MAX = 30;

// ───────────── 꺾인 지레·연결 막대·걸쇠 ─────────────
export const KX = 0.42;
/** 지레 축 z — 설계표 .06 이면 다 눌렀을 때 팔 1 둥근 끝(r .0125)이 문 면을 .0025 뚫어 .063 으로(검증 때 고침) */
export const KZ = 0.063;
export const L1 = 0.08;
export const L2 = 0.12;
export const LINK = 0.1;
/** 연결 막대 끝 핀(걸쇠 홈 속)의 z */
export const ZPIN = 0.18;
/** 링크 핀 → 걸쇠 끝(아랫면 앞 끝) */
export const PIN_TO_TIP = 0.18;
/** 걸쇠 꼬리 → 링크 핀(링크가 정한 자리) */
export const TAIL_TO_PIN = 0.012;
export const BOLT_LEN = PIN_TO_TIP + TAIL_TO_PIN;
/** 걸쇠 홈 길이(꼬리 쪽 .004 부터) */
export const SLOT0 = 0.004;
export const SLOT_LEN = 0.08;
/** 걸쇠 두께 띠(닫힌 세계 z) */
export const BZ0 = 0.165;
export const BZ1 = 0.195;
/** 빗면: 아랫면 앞 끝(끝, BZ0) → 윗면(끝 − BEVEL, BZ1). 두께 전체를 비스듬히 자른다 */
export const BEVEL = 0.07;
/** 받침쇠 앞면(문틀 모서리를 감싼다): x .66, z −.12 ~ .155(턱 윗면) */
export const FACE_X = 0.66;
export const FACE_Z0 = -0.12;
export const FACE_Z1 = 0.155;

/** 꺾인 지레가 돈 각 κ(라디안) — 팔 1 끝이 판 걸이와 함께 δ 만큼 들어간다 */
export const kappa = (d: number): number => Math.asin(clamp(d / L1, 0, 1));
export const arm1End = (k: number): V2 => [KX - L1 * Math.cos(k), KZ - L1 * Math.sin(k)];
export const arm2End = (k: number): V2 => [KX - L2 * Math.sin(k), KZ + L2 * Math.cos(k)];
/** 링크 핀의 x */
export function pinX(k: number): number {
  const t = arm2End(k);
  return t[0] + Math.sqrt(LINK * LINK - (ZPIN - t[1]) ** 2);
}
/** 링크가 정하는 걸쇠 끝(닫힌 세계 x) */
export const tipLink = (d: number): number => pinX(kappa(d)) + PIN_TO_TIP;
export const TIP_OUT = tipLink(0);
export const TIP_IN = tipLink(D_MAX);

/** 고정된 세계 점 → 문이 γ(도) 열렸을 때 문 위에서의 자리(닫힌 세계 좌표로) */
export function toDoor(X: number, Z: number, gDeg: number): V2 {
  const g = gDeg * DEG;
  const dx = X - HX;
  const dz = Z - HZ;
  return [dx * Math.cos(g) - dz * Math.sin(g) + HX, dx * Math.sin(g) + dz * Math.cos(g) + HZ];
}
/** 문 위의 점(닫힌 세계 좌표) → 문이 γ 열렸을 때의 세계 자리 */
export function onDoor(x: number, z: number, gDeg: number): V2 {
  const g = gDeg * DEG;
  const lx = x - HX;
  const lz = z - HZ;
  return [HX + lx * Math.cos(g) + lz * Math.sin(g), HZ - lx * Math.sin(g) + lz * Math.cos(g)];
}

/**
 * 받침쇠 앞면이 걸쇠 띠(z .165~.195)에 들어와 있으면, 빗면을 밀어 허용하는 걸쇠 끝(닫힌 세계 x).
 * 없으면 Infinity. 앞면은 선분이고 걸쇠 윤곽은 x ≤ 끝 − BEVEL·(z − BZ0)/(BZ1 − BZ0) 이라, 띠 안의 두 끝점만 보면 된다.
 */
export function allowance(gDeg: number): number {
  const a = toDoor(FACE_X, FACE_Z0, gDeg);
  const b = toDoor(FACE_X, FACE_Z1, gDeg);
  if (b[1] < BZ0 || a[1] > BZ1) return Infinity;
  const dz = b[1] - a[1];
  const s0 = clamp((BZ0 - a[1]) / dz, 0, 1);
  const s1 = clamp((BZ1 - a[1]) / dz, 0, 1);
  const f = (s: number): number => {
    const x = a[0] + (b[0] - a[0]) * s;
    const z = a[1] + dz * s;
    return x + (BEVEL * (z - BZ0)) / (BZ1 - BZ0);
  };
  return Math.min(f(s0), f(s1));
}

/** 걸쇠 끝(닫힌 세계 x) = min(링크, 빗면) */
export const tipAt = (d: number, gDeg: number): number => Math.min(tipLink(d), allowance(gDeg));

/** 턱 윗모서리(.66, .155)가 문을 열 때 걸쇠 아랫면 높이에 오는 각과 그때의 x — 걸쇠 끝이 이보다 나와 있으면 문이 안 열린다 */
function lockCalc(): { g: number; x: number } {
  let lo = 0;
  let hi = 5;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (toDoor(FACE_X, FACE_Z1, m)[1] < BZ0) lo = m;
    else hi = m;
  }
  return { g: lo, x: toDoor(FACE_X, FACE_Z1, lo)[0] };
}
const LK = lockCalc();
export const LOCK_G = LK.g;
export const LOCK_X = LK.x;
/** 닫힌 문에서 이 깊이로 누르면 열 수 있는가 */
export const canOpen = (d: number): boolean => tipLink(d) < LOCK_X;

// ───────────── 문 닫힘 장치 ─────────────
/** 몸통 축 P(닫힌 세계 −.35, .04)의 지금 세계 자리 */
export const closerP = (gDeg: number): V2 => onDoor(-0.35, 0.04, gDeg);
export const ARM_LEN = 0.4;
export const SLIDER_Z = 0.04;
export function sliderX(gDeg: number): number {
  const p = closerP(gDeg);
  return p[0] + Math.sqrt(ARM_LEN * ARM_LEN - (SLIDER_Z - p[1]) ** 2);
}

// ───────────── 자동(T = 12 초) ─────────────
export type Phase = 'closed' | 'press' | 'open' | 'release' | 'closing' | 'rest';
export interface Auto {
  c: number;
  d: number;
  g: number;
  phase: Phase;
}
export function autoAt(t: number): Auto {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 1) return { c, d: 0, g: 0, phase: 'closed' };
  if (c < 1.8) return { c, d: D_MAX * S((c - 1) / 0.8), g: 0, phase: 'press' };
  if (c < 3.8) return { c, d: D_MAX, g: G_MAX * S((c - 1.8) / 2), phase: 'open' };
  if (c < 4.4) return { c, d: D_MAX * (1 - S((c - 3.8) / 0.6)), g: G_MAX, phase: 'release' };
  if (c < 9.4) return { c, d: 0, g: G_MAX * (1 - S((c - 4.4) / 5)), phase: 'closing' };
  return { c, d: 0, g: 0, phase: 'rest' };
}

/** 조작 상태(δ, γ)와 가장 잘 맞는 자동 시각(한 주기 안) — 「자동으로 보기」로 돌아갈 때 그 자리에서 이어 간다 */
export function matchPhase(d: number, g: number): { c: number; dGoal: number } {
  if (g < 0.5) {
    if (d <= 1e-4) return { c: 0.5, dGoal: 0 };
    return { c: 1 + 0.8 * Sinv(d / D_MAX), dGoal: d };
  }
  if (d >= D_MAX / 2) return { c: 1.8 + 2 * Sinv(g / G_MAX), dGoal: D_MAX };
  return { c: 4.4 + 5 * Sinv(1 - g / G_MAX), dGoal: 0 };
}

/** 되돌림 용수철 길이(왼쪽 벽 안쪽 x .32 → 걸쇠 꼬리판 왼면) */
export const springLen = (tip: number): number => tip - BOLT_LEN - 0.01 - 0.32;
