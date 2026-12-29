// 172 가위 모양 차 받침 — 식(three 없음). 설계표 docs/modern100-sheets/172.md
// 크랭크가 리드 나사를 돌리면 두 미끄럼이 모이고 가위 팔이 펴져 받침대(차)가 올라간다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;         // 자동 주기(초)
export const HALF = 0.28;   // 팔 절반 길이(칸)
export const Y0 = 0.32;     // 미끄럼 중심 높이(칸) — 노트판(0.18~0.22) 위
export const TH0 = 25;      // 내려간 팔 각(도, 수평에서)
export const TH1 = 55;      // 올라간 팔 각(도)
export const PITCH = 0.055; // 나사 한 바퀴당 미끄럼 이동(칸)

/** 크랭크 p — c 0~2.5 올림(S) · 2.5~3.5 유지 · 3.5~6 내림(S) */
export function crank(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return smooth(c / 2.5);
  if (c < 3.5) return 1;
  return 1 - smooth((c - 3.5) / 2.5);
}
/** 팔 각(라디안, 수평에서) */
export const thRad = (p: number): number => ((TH0 + (TH1 - TH0) * clamp(p, 0, 1)) * Math.PI) / 180;
/** 아래 미끄럼 x(±) */
export const sliderX = (p: number): number => HALF * Math.cos(thRad(p));
/** 받침대 아래면 높이 */
export const platY = (p: number): number => Y0 + 2 * HALF * Math.sin(thRad(p));
/** 나사 회전(바퀴) */
export const turns = (p: number): number => (HALF * Math.cos(((TH0 * Math.PI) / 180)) - sliderX(p)) / PITCH;
/** 교차 핀 높이 */
export const pinY = (p: number): number => (Y0 + platY(p)) / 2;
