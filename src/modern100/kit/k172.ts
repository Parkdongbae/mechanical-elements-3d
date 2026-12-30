// 172 가위 모양 차 받침 — 식(three 없음). 설계표 docs/modern100-sheets/172.md
// 마름모 잭: 크랭크 → 가로 나사 → 양옆 이음이 가운데로 모임 → 팔 넷이 일어섬 → 받침대(차)가 올라감. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 8;          // 자동 주기(초)
export const L = 0.9;        // 팔 길이(핀 사이, 칸). 1칸 ≈ 20cm
export const D = 0.09;       // 아래·위 핀의 가운데선에서 거리 = 팔 끝 톱니의 피치 반지름
export const YB = 0.32;      // 아래 핀 높이
export const TH0 = 16;       // 내려간 팔 각(도, 수평에서)
export const TH1 = 55;       // 올라간 팔 각(도)
export const LEAD = 0.1;     // 나사 한 바퀴에 너트가 움직이는 거리(3줄 나사)

/** 올림 정도 p — 0~1초 내려간 채 · 1~4.2 올림 · 4.2~5.2 유지 · 5.2~7.6 내림 · 7.6~8 내려간 채 */
export function crank(t: number): number {
  const c = mod(t, T);
  if (c < 1) return 0;
  if (c < 4.2) return smooth((c - 1) / 3.2);
  if (c < 5.2) return 1;
  if (c < 7.6) return 1 - smooth((c - 5.2) / 2.4);
  return 0;
}
/** 팔 각(라디안) */
export const thRad = (p: number): number => ((TH0 + (TH1 - TH0) * clamp(p, 0, 1)) * Math.PI) / 180;
/** 옆 이음의 x(±) */
export const jointX = (p: number): number => D + L * Math.cos(thRad(p));
/** 옆 이음(나사 축) 높이 */
export const jointY = (p: number): number => YB + L * Math.sin(thRad(p));
/** 위 핀 높이 */
export const topY = (p: number): number => YB + 2 * L * Math.sin(thRad(p));
/** 나사 회전각(라디안, +x 축). 오른나사 — 올릴 때 음의 방향 */
export const screwAngle = (p: number): number => ((2 * (jointX(p) - jointX(0))) / LEAD) * 2 * Math.PI;
