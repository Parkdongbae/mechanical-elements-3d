// 전신관 구역 공통 꼴 — 주인(room.ts·b/·office/)과 구역 작업자(a/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 64 m × 깊이(z) 28 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 앞 관(신호와 글의 관) 문은 서쪽 벽 가운데, 전화관 문은 동쪽 벽 가운데.
// 구역(서 → 동, docs/tech-text/comm/telegraph.md 1절):
//   들어가는 곳       x −32 ~ −27  (주인: 입구 패널·관람 순서 지도)
//   A 준비된 과학      x −27 ~ −14  (작업자) — x = −27 바닥에 「1800」 띠
//   B 모스 전신기      x −14 ~ 12   (주인)   — x = −14 바닥에 「1840」 띠, ★ 전신국 체험 포함
//   C 바다를 건너다    x 12 ~ 22    (작업자) — x = 12 바닥에 「1850」 띠
//   D 퍼져 가는 전신   x 22 ~ 32    (작업자) — x = 22 바닥에 「1849」 띠, 퀴즈 포함
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(걷는 길, 바닥 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7(띠 위에 물체를 두지 않는다).
//   - 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.0, z 9.0 ~ 11.8(남쪽, 서쪽을 보는 판).
//   - 천장 y 6.3 위(천장 등·구역 표지), 벽 위쪽 y 4.6 ~ 5.4 의 전신선 띠(관 전체를 따라 북·남 벽에 걸린 전신 기둥과 선).
//   - D: 동쪽 끝 x 30.2 ~ 32 · z −6 ~ 6 (전화관 문과 「다음 관으로」 패널).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 64;
export const ROOM_D = 28;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_A = -27;
export const X_B = -14;
export const X_C = 12;
export const X_D = 22;
export const X_END = 32;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-29.0, 0];
/** 구역마다 쓸 수 있는 자리(x 범위). z 는 −13.4 ~ 13.4(벽에서 0.6 띄움)에서 가운데 통로를 뺀 곳 */
export const ZONE_X = {
  A: [X_A + 0.7, X_B - 0.7],
  B: [X_B + 0.7, X_C - 0.7],
  C: [X_C + 0.7, X_D - 0.7],
  D: [X_D + 0.7, X_END - 0.6]
} as const;
