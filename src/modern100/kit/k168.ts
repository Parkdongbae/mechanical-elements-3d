// 168 스캐너의 읽는 막대 — 식(three 없음). 설계표 docs/modern100-sheets/168.md
// 단추를 누르면 모터가 작은 기어·큰 기어를 거쳐 도르래를 돌리고, 벨트가 읽는 막대를 끈다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// 1cm = 0.075. 본체 38×25×5cm, 읽는 막대 21cm, 이동 25cm
export const CM = 0.075;
export const T = 8; // 자동 주기(초)
export const XA = -0.93; // 막대 왼쪽 끝(쉬는 자리)
export const XB = 0.93; // 막대 오른쪽 끝
export const R = 0.07; // 도르래의 벨트 피치 반지름
export const PX = 1.23; // 도르래 축 x(왼쪽 −PX)
export const PZ = 0.4; // 도르래 축 z
export const GEAR_M = 0.0075; // 감속 기어 모듈
export const GEAR_N = 36;
export const PINION_N = 12;
export const RIBBON_L = 1.0; // 납작 전선의 곧은 길이 합(굽은 곳 제외)

/** 구간 */
export const PRESS0 = 0.3;
export const PRESS1 = 1.0;
export const READ0 = 1.0;
export const READ1 = 5.0;
export const BACK0 = 5.6;
export const BACK1 = 7.6;

/** 모터의 빠르기 — 처음과 끝 10%만 서서히, 가운데는 일정 */
function ramp(u: number): number {
  const x = clamp(u, 0, 1);
  const a = 0.1;
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}

/** 막대 가운데 x */
export function barX(t: number): number {
  const c = mod(t, T);
  if (c < READ0) return XA;
  if (c < READ1) return XA + (XB - XA) * ramp((c - READ0) / (READ1 - READ0));
  if (c < BACK0) return XB;
  return XB - (XB - XA) * ramp((c - BACK0) / (BACK1 - BACK0));
}

/** 스캔 단추가 눌린 정도 0~1 */
export function press(c: number): number {
  return smooth((c - PRESS0 - 0.1) / 0.2) * (1 - smooth((c - PRESS1 + 0.3) / 0.2));
}

/** 읽는 중(불이 켜짐) */
export const reading = (c: number): boolean => c >= PRESS0 + 0.3 && c < READ1;

/** 화면에 나타난 그림의 비율 0~1 — 새 바퀴에 단추를 누르면 지워진다 */
export function reveal(t: number): number {
  const c = mod(t, T);
  if (c < PRESS0 + 0.3) return 1;
  if (c < READ1) return (barX(t) - XA) / (XB - XA);
  return 1;
}

/** 도르래(와 큰 기어) 회전각 — +y 둘레. 뒤쪽 벨트 줄이 +x 로 가면 음수 */
export const pulleyRot = (x: number): number => -(x - XA) / R;
