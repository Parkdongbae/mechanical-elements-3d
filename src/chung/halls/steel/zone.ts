// 제철관 구역 공통 꼴 — 구역 작업자(mill/)와 주인이 같은 모양을 쓴다(docs/musk-halls-plan.md).
// 방: 폭(x) 44 m × 깊이(z) 28 m, 높이 10 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 11.5].
// 구역: x −22~6 전시(주인, works/) / x 6~22 압연 체험(mill/).
export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 44;
export const ROOM_D = 28;
export const ROOM_H = 10;
/** 주인 구역과 mill 구역의 경계(x) */
export const MILL_X = 6;
/** 「그때」(서쪽 띠)와 「지금」의 경계(x) — 바닥 「2001 → 지금」 띠 */
export const NOW_X = -17.2;
