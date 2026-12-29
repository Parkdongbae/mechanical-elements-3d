// 157 종이 구멍 뚫개 — 식(three 없음). 설계표 docs/modern100-sheets/157.md
// 옆모습. 받침점 P = (−0.30, 0.78)(기둥 맨 위). 지레 전체가 점 앞쪽에 있고 앞쪽 끝이 내려온다.
// 손잡이(그립)는 지레 끝 (1.35, 0.16), 둥근 칼 관은 (0.90, −0.02~−0.18)에 매달린다.
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const P: [number, number] = [-0.3, 0.78];  // 받침점(세계 x, y)
export const A_REST = 9;                          // 쉼 때 지레 각(도, CCW +)
export const A_PRESS = -17.7;                     // 끝까지 눌렀을 때 각(도)
export const GRIP: [number, number] = [1.35, 0.16];   // 손잡이 그립 윗면(지레 로컬)
export const HEAD: [number, number] = [0.9, -0.02];   // 지레 머리 밑면(로컬) — 칼 관 윗면이 언제나 여기에 닿는다
export const TUBE_LEN = 0.164;                    // 칼 관 길이
export const TUBE_R = 0.075;                      // 칼 관 반지름
export const SPRING_AT: [number, number] = [0.35, -0.02]; // 용수철이 지레를 받치는 자리(로컬)
export const HOLE_X = 0.4924;                     // 패 구멍 중심 x = 칼 관 x(세로 미끄럼)
export const SCRAP_TOP = 0.316;                   // 종이 조각 윗면
export const PAPER_TOP = 0.361;                   // 종이 두 장 윗면

/** 자동 시간표: c 0~1.2 누름 · 1.2~2.2 누른 상태 · 2.2~3.4 용수철로 복귀 · 3.4~6 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2.2) return 1;
  if (c < 3.4) return 1 - smooth((c - 2.2) / 1.2);
  return 0;
}

/** 지레 각(도) — 눌림 정도 u 에 따라 직선 보관 */
export const leverAngle = (u: number): number => A_REST + (A_PRESS - A_REST) * clamp(u, 0, 1);

/** 로컬 점 (lx, ly) 의 세계 좌표 */
export function world(lx: number, ly: number, aDeg: number): [number, number] {
  const a = aDeg * DEG;
  return [P[0] + lx * Math.cos(a) - ly * Math.sin(a), P[1] + lx * Math.sin(a) + ly * Math.cos(a)];
}

/** 칼 관 아랫면(세계) — 관은 세로로 미끄러진다: 윗면은 기울어진 지레 밑면의 낮은 쪽 가장자리에 닿는다 */
export function tubeBottomY(u: number): number {
  const a = leverAngle(u) * DEG;
  const yAt = (xw: number): number => {
    const lxx = (xw - P[0] - 0.02 * Math.sin(a)) / Math.cos(a);
    return P[1] + lxx * Math.sin(a) - 0.02 * Math.cos(a);
  };
  return Math.min(yAt(HOLE_X - TUBE_R), yAt(HOLE_X + TUBE_R)) - TUBE_LEN;
}

/** 손잡이 그립 윗면(세계) */
export const gripTop = (u: number): [number, number] => world(GRIP[0], GRIP[1], leverAngle(u));

/** 용수철 윗면(세계) — 아랫면은 받침대 0.30 에 고정 */
export const springTop = (u: number): [number, number] => world(SPRING_AT[0], SPRING_AT[1], leverAngle(u));

/** 용수철 길이 */
export const springLen = (u: number): number => springTop(u)[1] - 0.3;
