// 화면·가전관 구역 공통 꼴 — 주인(index.ts·room.ts·early/)과 구역 작업자(panel/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 46 m × 깊이(z) 28 m, 높이 7 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 창업 세대(early/, x −23~−3, 주인) / 다음 세대(panel/, x −3~11) / 지금(panel/, x 11~23).
// 바닥 「1987」 띠는 x = −3, 「2020 → 지금」 띠는 x = 11(주인이 만든다).

export interface Zone {
  /** 이 구역이 세운 전시대 수(kit.station 개수, extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 46;
export const ROOM_D = 28;
export const ROOM_H = 7;
/** 방 서쪽 끝 */
export const X0 = -ROOM_W / 2;
/** 창업 세대(주인)와 다음 세대 구역의 경계 — 바닥 「1987」 띠 */
export const NEXT_X = -3;
/** 다음 세대와 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 11;
/** 방 동쪽 끝 */
export const X1 = ROOM_W / 2;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
