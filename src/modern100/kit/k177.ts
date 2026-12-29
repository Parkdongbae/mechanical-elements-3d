// 177 돌아서는 배 추진기 — 식(three 없음). 설계표 docs/modern100-sheets/177.md
// 꺾인 기어(베벨) 두 쌍이 회전을 두 번 꺾어 프로펠러까지 전하고, 아래유닛이 조종축 두레
// 좌우로 돌아 추진 방향을 바꾼다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;             // 자동 주기(초)
export const SWIVEL_MAX = 25;   // 조종각 최대(도)
export const IN_SPD = 1.6;      // 가로축 회전 속도(라디안/초)

/** 조종각(도) — 직진(0초) → 좌(1.5초, −25°) → 직진 → 우(4.5초, +25°) 왕복 */
export function swOf(t: number): number {
  return -SWIVEL_MAX * Math.sin((2 * Math.PI * mod(t, T)) / T);
}
/** 가로축 회전(라디안) — 엔진이 늘 돈다 */
export const thetaIn = (t: number): number => IN_SPD * t;
/** 조종 u(−1~1, −1 좌 · +1 우) */
export const swU = (t: number): number => Math.sin((2 * Math.PI * mod(t, T)) / T);
/** 상태(ψ는 도) — steer(−100~100)를 주면 조작값, 없으면 자동 왕복. 프로펠러는 입력축과 반대 부호 */
export function state177(t: number, steer?: number): { psi: number; thetaIn: number; thetaP: number } {
  const psi = steer === undefined ? swOf(t) : (clamp(steer, -100, 100) / 100) * SWIVEL_MAX;
  const th = thetaIn(t);
  return { psi, thetaIn: th, thetaP: -th };
}
