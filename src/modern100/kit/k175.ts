// 175 날개 각을 바꾸는 프로펠러 — 식(three 없음). 설계표 docs/modern100-sheets/175.md
// 밀대가 앞뒤로 움직이면 기울어진 홈 벽이 뿌리의 핀 끝을 밀어 두 날개의 각을 함께 바꾼다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;         // 자동 주기(초)
export const S_MAX = 0.018; // 밀대 이동(칸)
export const ALPHA = 20;    // 홈 기울기(도)
export const PIV_X = 0.156; // 도는 축의 x
export const PIV_Z = 0.04;  // 도는 축의 z
export const L = 0.036;     // 핏치 핀 길이(도는 축에서 뒤로)
export const XF0 = 0.11;    // 홈선이 지나는 x
export const Z00 = 0.0514;  // s=0 일 홈선의 z(밀대 로컬)
export const WALL_X0 = 0.04;  // 홈선(홈 벽)의 x 범위
export const WALL_X1 = 0.138;

/** 밀대 u — 잘게에서 시작해 3초에 굵게, 6초에 잘게(늘 움직이는 왕복) */
export function rodU(t: number): number {
  return (1 - Math.cos((2 * Math.PI * mod(t, T)) / T)) / 2;
}
/** 조작 u(0~1)의 밀대 위치 */
export const rodS = (u: number): number => S_MAX * clamp(u, 0, 1);

/** 접촉식: 핀 끝이 홈선 위. L·sin τ − tan α·L·cos τ = s + Z00 − PIV_Z + tan α·(XF0 − PIV_X) 의 해(이분법, 라디안) */
export function tauOf(s: number): number {
  const t = Math.tan((ALPHA * Math.PI) / 180);
  const f = (tau: number): number =>
    L * Math.sin(tau) - t * L * Math.cos(tau) - (clamp(s, 0, S_MAX) + Z00 - PIV_Z + t * (XF0 - PIV_X));
  let lo = 0;
  let hi = (70 * Math.PI) / 180;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(lo) * f(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
/** 자동 주기의 상태 — u: 밀대 0~1, tau: 날개 각(라디안) */
export function state175(t: number): { u: number; tau: number } {
  const u = rodU(t);
  return { u, tau: tauOf(rodS(u)) };
}
