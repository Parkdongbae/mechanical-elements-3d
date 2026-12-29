// 184 뱀 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/184.md
// 마디 8개가 45°씩 늦게 굽혀(위상 −45°·i) 파도 꼭짓점이 머리→꼬리로 달려간다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 6;          // 자동 주기(초)
export const N = 8;          // 마디 수
export const A_MAX = 0.09;   // 물결 크기(100%)
export const DELAY = 45;     // 마디마다 늦는 각(도)
export const X0 = 0.3;       // 머리 x
export const DX = 0.075;     // 마디 간격
export const Y0 = 0.25;      // 마디 밑면(노트판 윗면 — 접촉)

/** 마디 i의 세계 x — 고정 */
export function segX(i: number): number {
  return X0 - DX * i;
}

/** 진행 변수 u(0~1) — 시간 또는 조작 */
export function uOf(t: number): number {
  return mod(t, T) / T;
}

/** 마디 i의 옆 밀림(세계 z) */
export function segZ(i: number, u: number, amp: number): number {
  const ph = (2 * Math.PI * u) - (DELAY * i * Math.PI) / 180;
  return amp * Math.sin(ph);
}

export interface Pose184 {
  u: number;
  amp: number;
  zs: number[];      // 마디 옆 밀림 여덟
  crestI: number;    // 파도 꼭짓점의 마디 자리(0~7, 소수 — 머리→꼬리로 증가)
  crestX: number;    // 꼭짓점의 보간 x
  crestZ: number;    // 꼭짓점의 보간 z
}

/** 물결 크기 amp → 자세 */
export function state184(u: number, amp: number): Pose184 {
  const zs: number[] = [];
  for (let i = 0; i < N; i++) zs.push(segZ(i, u, amp));
  // 꼭짓점: 2πu − (DELAY·i in rad) = π/2 → i* = (u·360° − 90°)/45° (8 주기)
  const iStar = mod((u * 360 - 90) / DELAY, N);
  const i0 = Math.floor(iStar) % N;
  const i1 = (i0 + 1) % N;
  const f = iStar - Math.floor(iStar);
  const crestX = segX(i0) + f * (segX(i1) - segX(i0));
  const crestZ = zs[i0]! + f * (zs[i1]! - zs[i0]!);
  return { u, amp, zs, crestI: iStar, crestX, crestZ };
}
