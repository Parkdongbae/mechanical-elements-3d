// 휴대전화관 구역 공통 꼴 — 주인(index.ts·early/)과 구역 작업자(cell/, now/)가 같은 모양을 쓴다(docs/lee-halls-plan.md).
// 방: 폭(x) 50 m × 깊이(z) 30 m, 높이 7 m, 가운데 [0,0]. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 다음 세대(early/, x −25~3, 주인) / ★ 전화가 이어지는 길(cell/, x 3~15) / 지금(now/, x 15~25).
// 이 관에는 창업 세대 구역이 없다. 바닥 「1987」 띠는 서쪽 벽 앞, 「2020 → 지금」 띠는 x = 15(주인이 만든다).

export interface Zone {
  /** 이 구역이 세운 전시대 수(kit.station 개수, extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 50;
export const ROOM_D = 30;
export const ROOM_H = 7;
/** 방 서쪽 끝 */
export const X0 = -ROOM_W / 2;
/** 다음 세대(주인) 구역과 ★ 체험 구역의 경계 */
export const CELL_X = 3;
/** ★ 체험 구역과 지금 구역의 경계 — 바닥 「2020 → 지금」 띠 */
export const NOW_X = 15;
/** 방 동쪽 끝 */
export const X1 = ROOM_W / 2;
/** 바닥 띠·입구 패널이 차지하는 폭(경계선 양쪽 0.8 m 는 비워 둔다) */
export const BAND_KEEP = 0.8;
