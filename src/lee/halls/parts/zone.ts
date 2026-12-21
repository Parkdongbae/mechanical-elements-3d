// 전기·부품관 구역 공통 꼴 — 주인(index.ts·room.ts·cap/)과 전지 작업자(cell/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 44 m × 깊이(z) 28 m, 높이 7 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 창업 세대(x −22~−4) / 다음 세대(x −4~6) / 지금(x 6~22).
// 바닥 「1987」 띠는 x = −4, 「2020 → 지금」 띠는 x = 6(주인이 만든다).
// 구역 몫: 부품(cap/, 주인) = 창업 세대 전체 + 다음 세대 남쪽 장식 + 지금 구역 남쪽 절반(z 0~14) / 전지(cell/) = 다음 세대 북쪽(x −4~6) + 지금 구역 북쪽 절반(x 6~22, z −14~0).

export interface Zone {
  /** 이 구역이 세운 전시대 수(kit.station 개수, extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 44;
export const ROOM_D = 28;
export const ROOM_H = 7;
/** 방 서쪽 끝 */
export const X0 = -ROOM_W / 2;
/** 창업 세대와 다음 세대 구역의 경계 — 바닥 「1987」 띠 */
export const NEXT_X = -4;
/** 다음 세대와 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 6;
/** 방 동쪽 끝 */
export const X1 = ROOM_W / 2;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
