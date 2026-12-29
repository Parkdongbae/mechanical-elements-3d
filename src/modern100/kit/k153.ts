// 153 딩동 초인종 — 식(three 없음). 설계표 docs/modern100-sheets/153.md
// 좌표: 정면 x(오른쪽 +x)·y(위), z 는 실내 쪽이 +z. 쇠막대는 x 로 미끄러진다(오른쪽 +0.06 당김).
export const T = 6;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const RP = 0.02;       // 쇠막대 반지름
export const HAM = 0.015;     // 막대 양 끝 망치 두께
export const ROD = 0.11;      // 막대 몸통 길이(총 0.14 = 두 판 사이 0.20 − 스트로크 0.06)
export const CY = 1.454;      // 쇠판·막대 축 높이
export const BAR_Y0 = 1.44;   // 쇠판 아랫면
export const BAR_Y1 = 1.468;  // 쇠판 윗면
export const LBAR_L = -0.62;  // 긴 쇠판(낮은 음) 왼 끝
export const LBAR_R = -0.10;  // 긴 쇠판 오른 끝면(왼 망치 접촉면)
export const RBAR_L = 0.10;   // 짧은 쇠판(높은 음) 왼 끝면(오른 망치 접촉면)
export const RBAR_R = 0.52;
export const COIL_L = 0.04;   // 전자석 왼 판(용수철 오른 끝 받침)
export const COIL_R = 0.14;   // 전자석 오른 판
export const STROKE = 0.06;   // 전자석 당김 거리
export const ROD_L0 = -0.1;   // u=0 막대 왼 끝(긴 판 끝면 접촉)
export const SPRING_FREE = 0.1;   // 용수철 자유 길이(u=0)
export const DING_F = 1310;   // 짧은 판 음(높음)
export const DONG_F = 870;    // 긴 판 음(낮음)

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 자동 시간표(T = 6 초): 0.5초 당김(딩) · 2.3초 유지 · 0.5초 되돌림(동) · 2.7초 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 0.5) return smooth(c / 0.5);
  if (c < 2.8) return 1;
  if (c < 3.3) return 1 - smooth((c - 2.8) / 0.5);
  return 0;
}

export interface Pose {
  u: number;
  dx: number;      // 막대가 오른쪽으로 미끄러진 양
  left: number;    // 왼 망치 왼면(긴 판 끝면과 닿는 면)
  right: number;   // 오른 망치 오른면(짧은 판 끝면과 닿는 면)
  slen: number;    // 용수철 길이
  ding: boolean;   // 짧은 판 접촉(u = 1)
  dong: boolean;   // 긴 판 접촉(u = 0)
}

/** 누름 정도 u(0 떼기 ~ 1 누름)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const dx = STROKE * x;
  const left = ROD_L0 + dx;
  const right = left + 2 * HAM + ROD;
  const slen = SPRING_FREE - dx;
  return { u: x, dx, left, right, slen, ding: x >= 0.999, dong: x <= 0.001 };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
