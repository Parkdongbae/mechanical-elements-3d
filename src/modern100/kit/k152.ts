// 152 창문의 초승달 잠금 — 식(three 없음). 설계표 docs/modern100-sheets/152.md
// 좌표: 정면 x(오른쪽 +x)·y(위), z 는 실내 쪽이 +z. 손잡이 각 θ는 +z 축 둘레 반시계(+).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 8;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const RP = 0.025; // 걸쇠 반지름
export const CX = 0.325; // 걸쇠 중심
export const CY = 1.6;
export const PX_OPEN = 0.175; // 열림 축 x
export const PX_NEAR = 0.65;  // 미끄러짐이 끝난 축 x(접촉 시작과 같은 값)
export const SPIRAL0 = 0.275; // 나선: β 10° 에서의 안 반지름
export const SPIRAL_K = 0.12; // 180° 마다 커지는 양
export const TH_OPEN = 30 * DEG;
export const TH_CLOSED = 190 * DEG;
export const BETA_MIN = -15 * DEG; // 팔 끝단
export const BETA_MAX = 122.5 * DEG; // 팔 등 = 접촉 시작 각(등이 걸쇠에 닿는 순간 당김이 시작된다 — 닿기 전 당김 없음)
export const PLATE_Z0 = 0.38;      // 판 앞면 아래
export const PLATE_T = 0.035;      // 판 두께
/** 접촉 시작 β: 나선 모서리가 걸쇠 끝단(0.325+0.025 지점)에 닿는 각도 = 122.5° */
export const BETA_TOUCH = (10 + ((PX_NEAR - CX + RP - SPIRAL0) * 180) / SPIRAL_K) * DEG;
/** 닫힘 축 x = 걸쇠 + Ri(−10°) − RP */
export const PX_CLOSED = CX + Ri(-10) - RP;

/** 나선 안 반지름: Ri(β) = 0.275 + 0.12·(β−10°)/180° (β 는 도) */
export function Ri(betaDeg: number): number {
  return SPIRAL0 + (SPIRAL_K * (betaDeg - 10)) / 180;
}
/** 판 바깥 반지름: 끝단 얇게(0.06), 등 두껍게(+0.06) */
export function Ro(betaDeg: number): number {
  return Ri(betaDeg) + 0.06 + (0.06 * (betaDeg + 15)) / 120;
}

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 자동 시간표(T = 8 초): 3초 잠금 · 1.5초 유지 · 2.5초 열기 · 1초 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 3) return smooth(c / 3);
  if (c < 4.5) return 1;
  if (c < 7) return 1 - smooth((c - 4.5) / 2.5);
  return 0;
}

export interface Pose {
  u: number;
  px: number;      // 안쪽 창틀 축 x
  th: number;      // 손잡이 각(라디안)
  beta: number;    // 걸쇠의 팔 각도(도)
  inContact: boolean;
  press: number;   // 나선이 걸쇠를 민 거리(모형)
}

/** 잠금 정도 u(0 열림 ~ 1 잠김)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const slideK = clamp(x / 0.5, 0, 1);
  const rotK = clamp((x - 0.5) / 0.5, 0, 1);
  let px = PX_OPEN + (PX_NEAR - PX_OPEN) * smooth(slideK);
  const th = TH_OPEN + (TH_CLOSED - TH_OPEN) * smooth(rotK);
  const beta = 180 - th / DEG;
  const inContact = x > 0.5 && beta <= BETA_TOUCH / DEG;
  if (inContact) px = CX + Ri(beta) - RP;
  const press = inContact ? Math.max(0, PX_NEAR - px) : 0;
  return { u: x, px, th, beta, inContact, press };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
