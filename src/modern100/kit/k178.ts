// 178 공기 방석 배 — 식(three 없음). 설계표 docs/modern100-sheets/178.md
// 쓰는 순서: 띄우는 송풍기가 돈다 → 치마에 공기가 차 배가 뜬다 → 미는 송풍기가 돌아 나아간다
//            → 미는 송풍기를 끄고 멈춘다 → 띄우는 송풍기를 끄면 내려앉는다. 1 = 1 m, 주기 12초.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 12; // 자동 주기(초)
export const W = 0.21; // 물 윗면 y
export const H0 = 0.235; // 쉬는 때 선체 밑면 y(물에 거의 닿게 떠 있음)
export const RISE = 0.2; // 다 떴을 때 오른 높이(약 20 cm)

/** 0 → 1 로 a~b 에서 올라가는 계단(부드럽게) */
const step = (c: number, a: number, b: number): number => smooth((c - a) / (b - a));
/** step 의 0 부터 c 까지 적분 */
function stepI(c: number, a: number, b: number): number {
  if (c <= a) return 0;
  const len = b - a;
  if (c >= b) return len / 2 + (c - b);
  const x = (c - a) / len;
  return len * (x ** 3 - x ** 4 / 2);
}
/** a~b 에서 켜지고 p~q 에서 꺼지는 모양 */
const pulse = (c: number, a: number, b: number, p: number, q: number): number => step(c, a, b) - step(c, p, q);
const pulseI = (t: number, a: number, b: number, p: number, q: number): number => {
  const tt = Math.max(0, t);
  const c = mod(tt, T);
  const per = stepI(T, a, b) - stepI(T, p, q);
  return Math.floor(tt / T) * per + stepI(c, a, b) - stepI(c, p, q);
};

/** 띄우는 송풍기 빠르기 0~1 */
export const liftSpeed = (t: number): number => pulse(mod(t, T), 0.8, 2.0, 10.0, 11.0);
/** 선체가 뜬 정도 0~1 — 송풍기보다 조금 늦게 */
export const liftU = (t: number): number => pulse(mod(t, T), 1.4, 3.4, 10.3, 11.8);
/** 미는 송풍기 빠르기 0~1 — 다 뜬 뒤에만 */
export const pushSpeed = (t: number): number => pulse(mod(t, T), 3.9, 5.0, 8.0, 9.0);
/** 배가 나아가는 빠르기 0~1 */
export const glideSpeed = (t: number): number => pulse(mod(t, T), 4.4, 6.0, 8.3, 9.9);

export const liftTurn = (t: number): number => pulseI(t, 0.8, 2.0, 10.0, 11.0);
export const pushTurn = (t: number): number => pulseI(t, 3.9, 5.0, 8.0, 9.0);
export const glideDist = (t: number): number => pulseI(t, 4.4, 6.0, 8.3, 9.9);

export const LIFT_RATE = 13; // 띄우는 송풍기 각속도(rad/s, 빠르기 1)
export const PUSH_RATE = 17; // 미는 송풍기 각속도

/** 선체 밑면 y */
export const hullH = (u: number): number => H0 + RISE * clamp(u, 0, 1);

export type Phase = '멈춤' | '뜨는 중' | '뜸' | '달리는 중' | '내려오는 중';
export function phase(t: number): Phase {
  const c = mod(t, T);
  if (c < 0.8 || c >= 11.8) return '멈춤';
  if (c < 3.4) return '뜨는 중';
  if (c < 4.4) return '뜸';
  if (c < 9.9) return '달리는 중';
  if (c < 10.3) return '뜸';
  return '내려오는 중';
}
