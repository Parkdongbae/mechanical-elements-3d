// 생활 산업관 구역 공통 꼴 — 주인(index.ts·room.ts·early/)과 구역 작업자(bio/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 44 m × 깊이(z) 28 m, 높이 7 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 창업 세대(early/, x −22~3, 주인) / (1987~2020 사이의 좁은 길, x 3~6.5, 전시대 없음) / 지금(bio/, x 6.5~22).
// 바닥 「1987」 띠는 x = 3, 「2020 → 지금」 띠는 x = 6.5(주인이 만든다).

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
/** 창업 세대와 사이 길의 경계 — 바닥 「1987」 띠 */
export const NEXT_X = 3;
/** 사이 길과 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 6.5;
/** 방 동쪽 끝 */
export const X1 = ROOM_W / 2;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
