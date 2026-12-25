// 기술과 사회의 관(change) 구역 공통 꼴 — 주인(index·room·common·data·chain/·d/quiz)과 구역 작업자(a/·b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 64 m × 깊이(z) 22 m, 벽 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐르는 긴 전시실이다.
// 문: 서쪽 벽 가운데 = 앞 관(기술이란 관, 닫혀 있으면 로비), 동쪽 벽 가운데 = 다음 관(표준과 적정 기술의 관, 닫혀 있으면 로비).
// 겉모습: 구역마다 벽이 시대를 따라 바뀐다 — A 흙벽과 돌(움집 터), B 벽돌과 나무 들보(인쇄소·공장), C 회벽과 전등(전기의 시대), D 흰 판과 푸른 빛줄(정보의 시대).
// 구역(서 → 동, docs/tech-text/soc/change.md 1절):
//   들어가는 곳                   x −32 ~ −28 (주인: 들어가는 글)
//   A 돌과 불과 농사               x −28 ~ −14 (작업자 a/)
//   B 인쇄와 기계의 시대           x −14 ~ 6   (작업자 b/)
//   C 전기와 먼 곳                 x 6 ~ 18    (작업자 c/)
//   D 정보와 지능, 그리고 사슬     x 18 ~ 32   (작업자 d/ + 주인 ★ chain/ 사슬 선반·d/quiz)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(바닥 「시간의 길」 띠) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.5 ~ + 1.2, z 7.0 ~ 10.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 0.9 m 안쪽(|z| > 10.1)과 문 앞(|x| > 30.4 이고 |z| < 3): 벽·벽 패널·소품(주인).
//   - 천장 y 5.2 위(구역 표지).
//   - ★ 사슬 선반(북쪽 벽 앞) x 22.6 ~ 27.4, z −11 ~ −8.2. 앞(z −8.2 ~ −5.8)은 들어가는 자리.

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM 등)을 버린다 */
  dispose(): void;
}

export const ROOM_W = 64;
export const ROOM_D = 22;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_START = -32;
export const X_A = -28;
export const X_B = -14;
export const X_C = 6;
export const X_D = 18;
export const X_END = 32;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 사슬 선반 가운데 x 와 앞면 z, 폭 */
export const SHELF_X = 25;
export const SHELF_FRONT = -8.2;
export const SHELF_W = 4.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-30.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'change-tool'
  | 'change-farm'
  | 'change-print'
  | 'change-steam'
  | 'change-rail'
  | 'change-power'
  | 'change-near'
  | 'change-info'
  | 'change-chain'
  | 'change-time'
  | 'change-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) */
  r: number;
  /** 전시물 앞면이 보는 방향(0 = +z 남쪽을 봄 = 북쪽 줄, π = −z 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
  owner: 'main' | 'worker';
  /** 받침 꼴(plinthFor 가 짓는다). wall = 받침 없음 */
  plinth: 'round' | 'box' | 'wall';
}

const N = 0;
const S = Math.PI;

/** 전시대 11개의 자리(서 → 동, change.md 2절 표 순서) */
export const SLOTS: Record<StationId, Slot> = {
  // A 돌과 불과 농사(작업자 a/)
  'change-tool': { id: 'change-tool', pos: [-23.4, -6.2], r: 2.2, yaw: N, zone: 'A', owner: 'worker', plinth: 'box' },
  'change-farm': { id: 'change-farm', pos: [-18.4, 6.2], r: 2.3, yaw: S, zone: 'A', owner: 'worker', plinth: 'box' },
  // B 인쇄와 기계의 시대(작업자 b/)
  'change-print': { id: 'change-print', pos: [-9.6, -6.2], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'change-steam': { id: 'change-steam', pos: [-3.6, 6.2], r: 2.4, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'change-rail': { id: 'change-rail', pos: [2.2, -6.2], r: 2.3, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 전기와 먼 곳(작업자 c/)
  'change-power': { id: 'change-power', pos: [10.0, 6.2], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'change-near': { id: 'change-near', pos: [14.4, -6.2], r: 2.3, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 정보와 지능, 그리고 사슬(작업자 d/ + ★ 주인)
  'change-info': { id: 'change-info', pos: [21.6, 6.2], r: 2.3, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  // ★ 사슬 선반(북쪽 벽 앞, 앞면 z −8.2). pos = 들어가는 자리
  'change-chain': { id: 'change-chain', pos: [SHELF_X, -6.6], r: 2.4, yaw: N, zone: 'D', owner: 'main', plinth: 'wall' },
  'change-time': { id: 'change-time', pos: [27.0, 6.2], r: 2.2, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'change-quiz': { id: 'change-quiz', pos: [29.8, -5.6], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 change stations 와 같아야 한다) */
export const STATION_COUNT = 11;

/** 구역마다 쓸 수 있는 x 범위(띠 자리 뺌) */
export const ZONE_X: Record<ZoneKey, [number, number]> = {
  A: [X_A + 0.7, X_B - 0.7],
  B: [X_B + 0.7, X_C - 0.7],
  C: [X_C + 0.7, X_D - 0.7],
  D: [X_D + 0.7, X_END - 1.6]
};

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
