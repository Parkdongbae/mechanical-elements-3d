// 177 돌아서는 배 추진기 — 식(three 없음). 설계표 docs/modern100-sheets/177.md 「업그레이드 결과」.
// 엔진 가로축 → 꺾인 기어 1쌍(1:1) → 세로축(= 조종축) → 꺾인 기어 2쌍(11:18) → 프로펠러축.
// 아래유닛은 조종 모터의 작은 기어(12)와 큰 기어 고리(48)로 세로축 둘레를 돈다.
// 좌표: −x 뱃머리(앞), +x 배꼬리(뒤), y 위, +z 왼쪽(뱃머리를 보고 섰을 때 = 카메라 쪽).
export const RAD = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ───────────── 자동 이야기(16초) ─────────────
export const T = 16;
/** 곧게 2 → 왼쪽으로 돌림 2 → 그대로 2 → 되돌림 2 → 곧게 2 → 오른쪽으로 돌림 2 → 그대로 2 → 되돌림 2 */
const D = 2;
export const SWIVEL_MAX = 40; //  조종각 최대(도)
export const YAW_MAX = 7; //      배가 돌아 보이는 각 최대(도)
export const IN_SPD = 3; //       가로축 회전 속도(라디안/초)
export const STEER_RATE = 1; //   조작 중 조종이 따라가는 빠르기(1/초)
export const YAW_RATE = 0.6; //   조작 중 배가 따라가는 빠르기(1/초)

/** 사다리꼴 하나(0 → 1 → 0, 길이 3D) */
const hump = (s: number): number => smooth(s / D) - smooth((s - 2 * D) / D);
/** smooth 의 적분(0 ~ x) */
const smoothInt = (s: number): number => {
  if (s <= 0) return 0;
  if (s >= D) return D / 2 + (s - D);
  const x = s / D;
  return D * (x * x * x - (x * x * x * x) / 2);
};
const humpInt = (s: number): number => smoothInt(s) - smoothInt(s - 2 * D);

/** 조종 u(−1 왼쪽 ~ +1 오른쪽) */
export function steerOf(t: number): number {
  const x = mod(t, T);
  return -hump(x - D) + hump(x - 5 * D);
}
/** 뱃머리가 돌아간 정도(왼쪽 +) 0 → 1 → 0 — 조종 u 를 시간으로 쌓은 값 */
export function yawOf(t: number): number {
  const x = mod(t, T);
  return (humpInt(x - D) - humpInt(x - 5 * D)) / (2 * D);
}

// ───────────── 기어 ─────────────
export const Z1 = 15; // 1쌍 두 기어(1:1)
export const M1 = 0.014;
export const ZE = 11; // 2쌍 세로축 쪽
export const ZF = 18; // 2쌍 프로펠러축 쪽
export const M2 = 0.0125;
export const ZR = 48; // 큰 기어 고리
export const ZP = 12; // 조종 모터의 작은 기어
export const MR = 0.009;

/** 가로축(+x 둘레) */
export const inputAng = (t: number): number => IN_SPD * t;
/** 세로축(+y 둘레) — 가로축 기어가 앞(−x), 세로축 기어가 아래에 있어 부호가 반대 */
export const vertAng = (t: number): number => -IN_SPD * t;
/** 프로펠러축(아래유닛 안에서 +x 둘레). psi = 아래유닛이 돌아간 각(라디안, +y 둘레) */
export const propAng = (t: number, psi: number): number => (-ZE / ZF) * (vertAng(t) - psi);
/** 조종 모터의 작은 기어(+y 둘레) */
export const pinionAng = (psi: number): number => (-ZR / ZP) * psi;
/** 조종 u → 아래유닛 각(라디안, +y 둘레). 왼쪽(−)이면 프로펠러 물살이 왼쪽(+z)으로 간다 */
export const psiOf = (u: number): number => u * SWIVEL_MAX * RAD;
/** 프로펠러 회전수(모형, 조종하지 않을 때) */
export const PROP_RPM = ((IN_SPD * ZE) / ZF / (2 * Math.PI)) * 60;
