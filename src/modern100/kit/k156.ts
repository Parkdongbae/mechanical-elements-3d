// 156 채소 물기 털이 — 식(three 없음). 설계표 docs/modern100-sheets/156.md
// 평면 좌표 [x, z](바닥 평면), 높이는 y(전시대 면 0.18). 외통 중심 O, 크랭크 축 C = O + (−0.20, 0).
// 손잡이의 큰 기어(30니)가 바구니 축의 작은 기어(10니)를 물아 바구니를 3배 빨리 돌린다.
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
/** S 의 적분 ∫₀ˣ S = x³ − x⁴/2 */
export function integralS(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * t - (t * t * t * t) / 2;
}

export const O: [number, number] = [-0.3, 0.1];   // 외통·바구니 중심(평면)
export const C: [number, number] = [-0.5, 0.1];   // 크랭크(큰 기어) 축
export const WMAX = 540;                          // 바구니 최고 빠르기(도/초) = 1.5 회전/초
export const RATIO = 3;                           // 잇수비(바구니가 손잡이보다 3배)
export const BASKET_R_IN = 0.52;                  // 물방울이 앉는 자리(바구니 안면)
export const BOWL_R_IN = 0.70;                    // 외통 안면(물방울이 닿는 벽)
export const DROP_R = 0.018;                      // 물방울 반지름 — 날개 끝은 중심 0.682, 모서리가 0.70 에 닿는다
export const Y_POOL = 0.3;                        // 방울이 벽을 내려온 끝 높이
export const HANDLE_R = 0.26;                     // 크랭크 팔 길이
export const DROP_PHI = [210, 210, 270, 330];    // 방울의 바구니 홈 각(도) — 절단 단계에서 남는 쪽 홈
export const DROP_Y0 = [0.46, 0.6, 0.52, 0.58];  // 방울이 앉은 높이

/** 자동 시간표: c 0~2 돌리기(가속) · 2~4 최고(물이 날아간다) · 4~6 관성 감속 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 2) return smooth(c / 2);
  if (c < 4) return 1;
  return 1 - smooth((c - 4) / 2);
}

/** 바구니 누적 각(도) — 닫힌 조각식 */
export function thetaB(t: number): number {
  const c = mod(t, T);
  if (c < 2) return WMAX * 2 * integralS(c / 2);
  if (c < 4) return WMAX * (1 + (c - 2));
  return WMAX * (3 + (c - 4) - 2 * integralS((c - 4) / 2));
}

/** 손잡이 누적 각(도) — 기어가 맞물린 채 3:1 로 같이 돈다 */
export const thetaH = (t: number): number => thetaB(t) / RATIO;

/** 물방울이 나가는 정도(0 바구니 자리 ~ 1 외통 벽) */
export function dropG(t: number): number {
  return clamp((uAt(t) - 2 / 3) / (1 / 3), 0, 1);
}

/** 외통 벽을 미끄러져 내려오는 정도(0~1) */
export function dropS2(t: number): number {
  return clamp((dropG(t) - 0.6) / 0.4, 0, 1);
}

export interface DropPose {
  psi: number;  // 세계 각(도)
  r: number;    // 중심에서의 거리
  x: number;
  y: number;
  z: number;
}

/** k번 방울의 자리 — 벽을 지나는 동안(g ≤ 0.25)은 홈을 따라가고, 그 뒤로는 세계 각을 얼어 곧게 난다 */
export function dropPose(k: number, thetaBDeg: number, g: number, s2: number): DropPose {
  const h = clamp((g - 0.25) / 0.2, 0, 1);
  const psi = DROP_PHI[k]! - thetaBDeg * (1 - h);
  const r = BASKET_R_IN + (BOWL_R_IN - DROP_R - BASKET_R_IN) * g;
  const y = DROP_Y0[k]! - (DROP_Y0[k]! - Y_POOL) * s2;
  return { psi, r, x: O[0] + r * Math.cos(psi * DEG), y, z: O[1] + r * Math.sin(psi * DEG) };
}
