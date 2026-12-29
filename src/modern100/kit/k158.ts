// 158 돌려 조이는 신발 끈 — 식(three 없음). 설계표 docs/modern100-sheets/158.md
// 평면도(floorStand 위, 보드 면 y 0.18). 신발 입구 테(frame) 안에 조임 레일 둘이 z 방향으로 미끄러져 폭이 좁아진다.
// 엄지 나사(다이얼, 위층 원판)를 돌리면 끈이 감겨 짧아지고, 끈이 레일 앞 고리를 당겨 폭이 좁아진다.
// 끈 두 가닥: 고정 구멍(포트, x 1.16 z ±0.16 — 앞 탭 옆 프레임 판 위) → 레일 앞 고리(x 0.62, z ±(0.26 − 0.08u)).
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const RAIL_IN0 = 0.24;         // 열림 때 레일 안면 z (±0.24 — 폭 0.48)
export const RAIL_SLIDE = 0.08;       // 레일이 안쪽으로 미끄러진 거리
export const RAIL_X0 = 0.4;           // 레일 뒤 끝 x
export const RAIL_LEN = 0.66;         // 레일 길이
export const PORT: [number, number] = [1.16, 0.16];     // 끈 구멍(고정 포스트, 앞 탭 옆 — 프레임 판 위)
export const EYELET_X = 0.62;         // 레일 앞 고리 x
export const DIAL: [number, number] = [1.14, 0.0];      // 엄지 나사 중심(평면), r 0.12
export const DIAL_R = 0.12;

/** 자동 시간표: c 0~1.5 조여짐 · 1.5~3.5 조인 상태 · 3.5~5 풀림 · 5~6 열림 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 3.5) return 1;
  if (c < 5) return 1 - smooth((c - 3.5) / 1.5);
  return 0;
}

/** 레일 안면 z 절대값 (u=1 조임 0.16 · u=0 열림 0.24) */
export const railHalf = (u: number): number => RAIL_IN0 - RAIL_SLIDE * clamp(u, 0, 1);

/** 폭 (두 레일 안면 사이) */
export const width = (u: number): number => 2 * railHalf(u);

/** 엄지 나사 각(도) — 조일수록 감긴다 */
export const dialAngle = (u: number): number => 120 * clamp(u, 0, 1);

/** 끈 한 가닥 길이(포트 → 레일 앞 고리 직선) */
export function laceLen(u: number): number {
  const ey = railHalf(u) + 0.02;
  return Math.hypot(PORT[0] - EYELET_X, PORT[1] - ey);
}

/** 끈 고리의 z (레일 안면 + 0.02) */
export const eyeletZ = (u: number): number => railHalf(u) + 0.02;
