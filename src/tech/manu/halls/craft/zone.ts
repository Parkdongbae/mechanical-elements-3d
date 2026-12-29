// 장인의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 58 m × 깊이(z) 24 m, 높이 6.6 m(서까래 천장 — 묶음 'craft:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(돌과 불의 관) = 서쪽 벽 가운데, 다음 관(기계와 공장의 관) = 동쪽 벽 가운데. 그 관이 닫혀 있으면 문은 로비로 간다.
// 구역(서 → 동, docs/tech-text/manu/craft.md 1절 차례):
//   들어가는 곳                    x −29 ~ −25
//   A 실을 잣고 옷감을 짜요         x −25 ~ −9     가락바퀴와 물레 · 베틀 뜯어 보기 · ★ 베틀로 옷감 짜기
//   B 그릇을 빚고 구워요            x −9 ~ 5       도자기 물레 · 청자 왜·누가 · 청자 굽기 · 상감
//   C 치수를 재요                  x 5 ~ 11       치수와 자
//   D 나무와 놋쇠와 종이를 다뤄요    x 11 ~ 29      대패 · 짜맞춤 · 방짜 · 한지 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 27.4 이고 |z| < 5), ★ 마당 x −20.5 ~ −13.5 · z −11.6 ~ −7.2.

export const ROOM_W = 58;
export const ROOM_D = 24;
export const ROOM_H = 6.6;

/** 구역 경계(x) */
export const X_START = -29;
export const X_A = -25;
export const X_B = -9;
export const X_C = 5;
export const X_D = 11;
export const X_END = 29;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 베틀 마당 */
export const YARD_X = -17;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-27.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'craft-spin'
  | 'craft-loom-build'
  | 'craft-loom-game'
  | 'craft-wheel'
  | 'craft-celadon-why'
  | 'craft-celadon-build'
  | 'craft-inlay'
  | 'craft-ruler'
  | 'craft-wood'
  | 'craft-joint'
  | 'craft-bangjja'
  | 'craft-hanji'
  | 'craft-compare'
  | 'craft-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이·높이(m) */
  half: [number, number];
  h: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = 남쪽을 봄 = 북쪽 줄, π = 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

/** 전시대 자리 */
export const SLOTS: Record<StationId, Slot> = {
  'craft-spin': { id: 'craft-spin', pos: [-20.4, 6.6], half: [1.7, 0.75], h: 0.65, yaw: S, zone: 'A' },
  'craft-loom-build': { id: 'craft-loom-build', pos: [-13.6, 6.6], half: [1.5, 0.8], h: 0.6, yaw: S, zone: 'A' },
  'craft-loom-game': { id: 'craft-loom-game', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'A' },
  'craft-wheel': { id: 'craft-wheel', pos: [-5.4, -6.8], half: [1.6, 0.8], h: 0.55, yaw: N, zone: 'B' },
  'craft-celadon-why': { id: 'craft-celadon-why', pos: [-4.4, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'craft-celadon-build': { id: 'craft-celadon-build', pos: [1.0, -6.8], half: [1.8, 0.85], h: 0.6, yaw: N, zone: 'B' },
  'craft-inlay': { id: 'craft-inlay', pos: [1.6, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'craft-ruler': { id: 'craft-ruler', pos: [8.0, -6.8], half: [1.75, 0.75], h: 0.7, yaw: N, zone: 'C' },
  'craft-wood': { id: 'craft-wood', pos: [14.4, -6.8], half: [1.7, 0.75], h: 0.7, yaw: N, zone: 'D' },
  'craft-joint': { id: 'craft-joint', pos: [19.7, -6.8], half: [1.6, 0.75], h: 0.65, yaw: N, zone: 'D' },
  'craft-bangjja': { id: 'craft-bangjja', pos: [24.9, -6.8], half: [1.7, 0.85], h: 0.55, yaw: N, zone: 'D' },
  'craft-hanji': { id: 'craft-hanji', pos: [15.4, 6.6], half: [1.7, 0.85], h: 0.55, yaw: S, zone: 'D' },
  'craft-compare': { id: 'craft-compare', pos: [20.6, 6.6], half: [1.6, 0.75], h: 0.65, yaw: S, zone: 'D' },
  'craft-quiz': { id: 'craft-quiz', pos: [25.0, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 craft stations 와 같아야 한다) */
export const STATION_COUNT = 14;
