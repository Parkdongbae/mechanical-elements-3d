// 로보틱스관 구역 공통 꼴 — 구역 작업자(others/)와 주인이 같은 모양을 쓴다(docs/musk-halls-plan.md).
// 방: 폭(x) 40 m × 깊이(z) 26 m, 높이 7 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 10.5].
// 구역: x −20~4 다리 로봇(주인, legs/) / x 4~20 그 밖의 로봇(others/).
export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 40;
export const ROOM_D = 26;
export const ROOM_H = 7;
/** 주인 구역과 others 구역의 경계(x) */
export const OTHERS_X = 4;
