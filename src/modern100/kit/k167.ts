// 167 디스크 읽는 렌즈 머리 — 치수와 식(three 없음). 설계표 docs/modern100-sheets/167.md
// 비율: 실물 1cm = 0.25칸. 원판 가운데(원판 모터 축)에서 +x 로 r 만큼 떨어진 곳에 렌즈가 있다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 14; // 자동 주기(초)
export const CM = 0.25; // 실물 1cm

// ── 자리 ──
export const SX = -0.35; // 원판 가운데 x
export const R_IN = 0.6; // 렌즈가 가장 안쪽일 때 반지름(24mm)
export const TRAVEL = 0.8; // 안쪽 → 바깥(32mm)
export const PITCH = 0.08; // 리드 나사 한 바퀴에 나아가는 거리(3.2mm)

// ── 원판 ──
export const DISC_R = 1.5;
export const PIV_Y = 0.928; // 원판 밑면(기우는 가운데)
export const DISC_T = 0.036;
export const DATA_DY = 0.03; // 밑면에서 자료 면까지
export const TILT = 0.03; // 원판이 기운 각(rad, 크게)
export const TURNS = 7; // 한 주기에 원판이 도는 바퀴
const S0 = 0.6;
const S1 = 2.0;
const S2 = 12.2;
const S3 = 13.4;
/** 일정한 빠르기(바퀴/초) — 처음과 끝은 천천히 */
export const SPIN = TURNS / (S2 - S1 + (S1 - S0) / 2 + (S3 - S2) / 2);
/** 원판이 돈 바퀴(0 → TURNS) */
export function discTurns(t: number): number {
  const c = mod(t, T);
  if (c <= S0) return 0;
  if (c < S1) return (SPIN * (c - S0) ** 2) / (2 * (S1 - S0));
  const a = (SPIN * (S1 - S0)) / 2;
  if (c <= S2) return a + SPIN * (c - S1);
  if (c < S3) return TURNS - (SPIN * (S3 - c) ** 2) / (2 * (S3 - S2));
  return TURNS;
}

/** 이동 0(안쪽) ~ 1(바깥) */
export function travelOf(t: number): number {
  const c = mod(t, T);
  if (c < 4.2) return 0;
  if (c < 7.2) return smooth((c - 4.2) / 3);
  if (c < 9.6) return 1;
  if (c < 12) return 1 - smooth((c - 9.6) / 2.4);
  return 0;
}
/** 초점을 찾은 정도 0(쉬는 자리) ~ 1(맞음) */
export function focusOf(t: number): number {
  const c = mod(t, T);
  if (c < 2.2) return 0;
  if (c < 3.2) return smooth((c - 2.2) / 1);
  if (c < 12) return 1;
  if (c < 12.6) return 1 - smooth((c - 12) / 0.6);
  return 0;
}
/** 불빛은 렌즈가 초점을 찾기 시작하기 조금 전부터 */
export const laserOn = (t: number): boolean => {
  const c = mod(t, T);
  return c >= 2 && c < 12.6;
};

export const screwTurns = (s: number): number => (TRAVEL * s) / PITCH;

// ── 렌즈 ──
export const H_REST = -0.045; // 쉬는 렌즈의 처짐(받침 쇠에 닿지 않는 만큼)
export const LENS_TOP = 0.825; // 렌즈 윗면(가운데 높이일 때)
/** 렌즈 위의 자료 면이 오르내린 높이 (turns: 원판이 돈 바퀴) */
export const wobble = (s: number, turns: number): number => (R_IN + TRAVEL * s) * Math.tan(TILT) * Math.cos(2 * Math.PI * turns);
/** 렌즈가 움직인 높이 */
export const lensH = (s: number, turns: number, f: number): number => H_REST + (wobble(s, turns) - H_REST) * clamp(f, 0, 1);
/** 빛이 모이는 점까지의 거리(렌즈 윗면에서) */
export const FOCAL = PIV_Y + DATA_DY - LENS_TOP;

export function phaseOf(t: number): string {
  const c = mod(t, T);
  if (c < S0 || c >= S3) return '쉼';
  if (c < 2.2) return '원판이 돌기 시작';
  if (c < 3.2) return '초점 맞춤';
  if (c < 4.2) return '읽는 중';
  if (c < 7.2) return '옮기는 중';
  if (c < 9.6) return '읽는 중';
  if (c < 12) return '돌아오는 중';
  return '멈추는 중';
}
