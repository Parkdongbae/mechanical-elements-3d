// 174 연료량 뜨개 — 식(three 없음). 설계표 docs/modern100-sheets/174.md
// 뜨개는 연료 표면에 떠 있고, 팔이 도는 축에 문지르개가 함께 붙어 둥근 저항 판 위를 지난다.
// 1칸 = 실물 약 20cm.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
export const DEG = Math.PI / 180;

export const T = 12; // 자동 주기(초)

// 탱크 안쪽
export const YB = 0.25; // 바닥
export const YT = 1.45; // 천장
export const XL = -1.35;
export const XR = 0.75;
export const WALL = 0.07;

export const SURF0 = 0.312; // 빈 채의 연료 표면
export const SURF1 = 1.33; // 가득의 연료 표면
export const LIFT = 0.02; // 뜨개 중심 − 표면
export const FLOAT_R = 0.082;

export const PX = 0.45; // 팔 도는 축
export const PY = (SURF0 + SURF1) / 2 + LIFT;
export const LEN = 0.9; // 축 → 뜨개 중심
export const WIPE_R = 0.22; // 문지르개·저항 판 반지름
export const WIPE_OFF = 45 * DEG; // 문지르개는 팔보다 45° 아래쪽
export const CARD_E0 = -88 * DEG; // 저항 판 아래 끝(수평 왼쪽에서 잰 올림각)
export const CARD_E1 = -2 * DEG; // 저항 판 위 끝 — 선이 이어진 단자

export const surf = (f: number): number => SURF0 + (SURF1 - SURF0) * clamp(f, 0, 1);
export const floatC = (f: number): number => surf(f) + LIFT;
/** 팔 올림각(라디안, 수평 0, 위 +) f 0 → −34.4° · f 1 → +34.4° */
export const armA = (f: number): number => Math.asin(clamp((floatC(f) - PY) / LEN, -1, 1));
/** 문지르개 올림각 */
export const wiperE = (f: number): number => armA(f) - WIPE_OFF;

/** 자동: 가득 0~1 → 달리며 줄어듦 1~6 → 빈 채 6~7 → 주유 7.8~10.8 → 가득 */
export function fuel(t: number): number {
  const c = mod(t, T);
  if (c < 1) return 1;
  if (c < 6) return 1 - smooth((c - 1) / 5);
  if (c < 7.8) return 0;
  if (c < 10.8) return smooth((c - 7.8) / 3);
  return 1;
}
/** 주유구 뚜껑이 열린 정도 0~1 */
export function lidOpen(t: number): number {
  const c = mod(t, T);
  return smooth((c - 6.9) / 0.4) * (1 - smooth((c - 11.3) / 0.4));
}
/** 주유총이 꽂힌 정도 0~1 (뚜껑이 다 열린 뒤에 들어오고, 뚜껑이 닫히기 전에 나간다) */
export function nozzleIn(t: number): number {
  const c = mod(t, T);
  return smooth((c - 7.3) / 0.45) * (1 - smooth((c - 10.85) / 0.45));
}
