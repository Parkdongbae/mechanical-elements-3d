// 반도체관 구역 공통 꼴 — 주인과 구역 작업자(fab/·now/)가 같은 모양을 쓴다(docs/lee-halls-plan.md 「구역 약속」).
// 방: 폭(x) 56 m × 깊이(z) 32 m, 높이 8 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서 → 동):
//   창업 세대 early/   x −28 ~ −13  (주인)
//   다음 세대 stack/   x −13 ~ 4    (주인) — x = −13 바닥에 「1987」 띠
//   ★ 칩 만들기 체험 fab/  x 4 ~ 18  (체험 작업자)
//   지금 now/          x 18 ~ 28    (지금 작업자) — x = 18 바닥에 「2020 → 지금」 띠(주인)
// 남쪽 문 앞 통로(x −2 ~ 2, z 9 ~ 16)는 비워 둔다. 방 벽·바닥·조명·띠·구역 입구 패널·퀴즈는 주인 몫.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 56;
export const ROOM_D = 32;
export const ROOM_H = 8;
/** 창업 세대 ↔ 다음 세대 경계(x) — 바닥 「1987」 띠 */
export const X_1987 = -13;
/** 다음 세대(주인) ↔ 칩 만들기 체험 경계(x) */
export const X_FAB = 4;
/** 체험 ↔ 지금 경계(x) — 바닥 「2020 → 지금」 띠 */
export const X_NOW = 18;
/** 들어서는 자리(로비 문 앞) */
export const SPAWN: [number, number] = [0, 12.5];
