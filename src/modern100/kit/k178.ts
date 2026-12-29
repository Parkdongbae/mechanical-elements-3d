// 178 공기 방석 배 — 식(three 없음). 설계표 docs/modern100-sheets/178.md
// 선풍(덕트 팬)이 공기를 치마 속에 밀어 넣으면 갇힌 공기가 배를 띄운다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;       // 자동 주기(초)
export const H0 = 0.34;   // 뜸 0 — 선체 밑면 y(치마 바닥이 노트판에 닿는 자리)
export const RISE = 0.10; // 뜸 1 — 상승폭(치마 밑 틈 0.10)
export const I25 = 1.25;  // ∫u (뜨는 구간)
export const I35 = 2.25;  // ∫u (뜨기+유지)

/** 뜸 u — 뜨는 중 0~2.5 · 뜸 · 내려오는 중 3.5~6 (S 왕복) */
export function liftU(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return smooth(c / 2.5);
  if (c < 3.5) return 1;
  return 1 - smooth((c - 3.5) / 2.5);
}
/** ∫u dt 의 주기 안 부분 */
export function liftI(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) { const x = c / 2.5; return 2.5 * (x ** 3 - (x ** 4) / 2); }
  if (c < 3.5) return I25 + (c - 2.5);
  const y = (c - 3.5) / 2.5;
  return I35 + 2.5 * (y - y ** 3 + (y ** 4) / 2);
}
/** 선풍각(라디안) — 선풍이 빨라질수록 빨리 도는 누적 */
export function fanTheta(t: number): number {
  const tt = Math.max(0, t);
  const cycles = Math.floor(tt / T);
  return 2.0 * (0.4 * tt + 0.6 * (cycles * 3.5 + liftI(tt)));
}
/** 선체 밑면 y */
export const hullH = (u: number): number => H0 + RISE * clamp(u, 0, 1);
/** 자동 주기 상태 */
export function state178(t: number): { u: number; h: number; theta: number } {
  const u = liftU(t);
  return { u, h: hullH(u), theta: fanTheta(t) };
}
