// 190 승강기의 두 짝 문 — 식(three 없음). 설계표 docs/modern100-sheets/190.md
// 톱니 벨트의 위 줄에 왼문, 아래 줄에 오른문 — 두 줄이 반대로 흘러 두 문이 동시에 반대로 열린다.
// 단위: 1 = 1 m(실물 크기 그대로).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;                 // 자동 시연 주기(초)
export const TRAVEL = 0.45;          // 한 짝이 미끄러지는 거리(열림 폭 0.9 의 반)
export const X0 = 0.23;              // 닫힘 상태의 문 중심 |x|
export const BELT_R = 0.055;         // 벨트 가운데선의 풀리 반지름
export const TEETH = 16;             // 풀리 잇수
export const PITCH = (2 * Math.PI * BELT_R) / TEETH; // 벨트 이 간격
export const SPAN = 91 * PITCH;      // 두 풀리 축 사이(이 간격의 정수 배 — 이가 홈에 맞는다)
export const LOOP = 2 * SPAN + 2 * Math.PI * BELT_R; // 벨트 길이
export const PX = SPAN / 2;          // 풀리 축 |x|
export const BY = 2.6;               // 풀리 축 높이
export const BIG_R = 0.075;          // 왼 풀리 축의 큰 바퀴(모터 벨트)
export const SMALL_R = 0.028;        // 모터 축의 작은 바퀴
export const MOTOR_X = -0.8;
export const MOTOR_Y = 2.83;

// 자동 시연의 시각(초): 닫힘 → 단추 → 열림 → 머무름 → 닫힘
export const T_PRESS = 0.4;
export const T_OPEN0 = 1.0;
export const T_OPEN1 = 3.5;
export const T_CLOSE0 = 6.5;
export const T_CLOSE1 = 9.0;

const wrap = (t: number): number => ((t % T) + T) % T;
/** 천천히 떠나 천천히 멈춘다 */
export const ease = (u: number): number => {
  const k = clamp(u, 0, 1);
  return k * k * (3 - 2 * k);
};

/** 자동 시연의 열림 정도 s(0 닫힘 ~ 1 열림) */
export function sOf(t: number): number {
  const p = wrap(t);
  if (p < T_OPEN0) return 0;
  if (p < T_OPEN1) return ease((p - T_OPEN0) / (T_OPEN1 - T_OPEN0));
  if (p < T_CLOSE0) return 1;
  if (p < T_CLOSE1) return 1 - ease((p - T_CLOSE0) / (T_CLOSE1 - T_CLOSE0));
  return 0;
}

/** 열리는 구간에서 열림 정도가 s 가 되는 시각(자동으로 돌아갈 때 그 자리에서 잇는다) */
export function timeOfS(s: number): number {
  const k = clamp(s, 0, 1);
  if (k <= 0) return 0;
  if (k >= 1) return T_OPEN1;
  const u = 0.5 - Math.sin(Math.asin(1 - 2 * k) / 3); // smoothstep 의 역함수
  return T_OPEN0 + u * (T_OPEN1 - T_OPEN0);
}

export type Phase190 = '열리는 중' | '열림' | '닫히는 중' | '닫힘';

/** 문 위상 이름 */
export function phaseOf(t: number): Phase190 {
  const p = wrap(t);
  if (p < T_OPEN0) return '닫힘';
  if (p < T_OPEN1) return '열리는 중';
  if (p < T_CLOSE0) return '열림';
  if (p < T_CLOSE1) return '닫히는 중';
  return '닫힘';
}

/** 부름 단추가 눌린 깊이(0~1) */
export function pressOf(t: number): number {
  const p = wrap(t);
  return ease((p - T_PRESS) / 0.15) * (1 - ease((p - T_PRESS - 0.4) / 0.15));
}

/** 부름 단추 불: 누른 때부터 문이 다 열릴 때까지 */
export function lampOf(t: number): boolean {
  const p = wrap(t);
  return p >= T_PRESS + 0.1 && p < T_OPEN1;
}

/** 왼문 중심 x */
export function panelLX(s: number): number {
  return -X0 - TRAVEL * s;
}

/** 오른문 중심 x */
export function panelRX(s: number): number {
  return X0 + TRAVEL * s;
}

/** 조작 door(0~100)의 열림 정도 s */
export function sOfControl(v: number): number {
  return clamp(v, 0, 100) / 100;
}
