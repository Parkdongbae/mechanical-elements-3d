// 건설관 구역 공통 꼴 — 주인(index.ts·room.ts·early/·west/)과 구역 작업자(tall/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 48 m × 깊이(z) 30 m, 높이 14 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 13.5].
// 구역(서쪽 → 동쪽): 창업 세대(x −24~−17) / 다음 세대(x −17~15) / 지금(x 15~24).
// 바닥 「1987」 띠는 x = −17, 「2020 → 지금」 띠는 x = 15(주인이 만든다).

export interface Zone {
  /** 이 구역이 세운 전시대 수(kit.station 개수, extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 48;
export const ROOM_D = 30;
export const ROOM_H = 14;
/** 방 서쪽·동쪽 끝, 북쪽(−z)·남쪽(+z) 끝 */
export const X0 = -ROOM_W / 2;
export const X1 = ROOM_W / 2;
export const Z0 = -ROOM_D / 2;
export const Z1 = ROOM_D / 2;
/** 창업 세대와 다음 세대 구역의 경계 — 바닥 「1987」 띠 */
export const NEXT_X = -17;
/** 다음 세대와 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 15;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
/** 주인(서쪽)과 구역 작업자(동쪽 tall/)의 몫을 가르는 x */
export const SPLIT_X = -2.4;
