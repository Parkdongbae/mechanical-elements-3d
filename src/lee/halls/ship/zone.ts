// 조선관 구역 공통 꼴 — 주인(index.ts·room.ts·early/·dp/)과 가스 구역 작업자(gas/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 54 m × 깊이(z) 32 m, 높이 12 m, 가운데 [0,0]. 로비 문은 남쪽 벽(z = +16) 가운데, 들어서는 자리 [0, 14.2].
// 시기 구역(서쪽 → 동쪽): 창업 세대 x −27~−19 / 다음 세대 x −19~17 / 지금 x 17~27.
// 바닥 「1987」 띠는 x = −19, 「2020 → 지금」 띠는 x = 17(주인이 만든다).
// 작업 구역: 주인(서쪽, x −27~−1: 창업 세대 + 다음 세대의 자리 지키기) / 가스(gas/, 동쪽, x −1~27).

export interface Zone {
  /** 이 구역이 세운 전시대 수(kit.station 개수, extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 54;
export const ROOM_D = 32;
export const ROOM_H = 12;
/** 방 서쪽 끝 · 동쪽 끝 · 북쪽 벽 z · 남쪽 벽 z */
export const X0 = -ROOM_W / 2;
export const X1 = ROOM_W / 2;
export const Z0 = -ROOM_D / 2;
export const Z1 = ROOM_D / 2;
/** 창업 세대와 다음 세대 구역의 경계 — 바닥 「1987」 띠 */
export const NEXT_X = -19;
/** 다음 세대와 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 17;
/** 주인 구역(서쪽)과 가스 구역(동쪽)의 경계 */
export const GAS_X0 = -1;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
