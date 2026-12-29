// 흙과 돌의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 7 m(평평한 천장 — 묶음 'st:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 서쪽 벽 가운데 = 박물관 로비(첫 관), 동쪽 벽 가운데 = 아치와 돔의 관.
// 구역(서 → 동, docs/tech-text/build/stone.md 1절 차례 — 구역 띠는 연도 없는 주제 띠, 판정 「글 초안 판정(stone·arch)」):
//   들어가는 곳                    x −28 ~ −24.4
//   A 땅을 파고 지붕을 씌워요      x −24.4 ~ −10    움집 · 움집 짓기 · 흙벽돌
//   B 큰 돌을 옮겨 올려요          x −10 ~ 6        고인돌 · 돌 떼기 · ★ 큰 돌 옮기기 · 피라미드의 돌
//   C 돌 보와 돌 쌓기              x 6 ~ 17         돌 보 · 스톤헨지 · 돌 쌓는 법
//   D 성을 쌓고 재고 견줘요        x 17 ~ 28        성 쌓기 · 수평과 수직 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x −5.6 ~ 1.6 · z −11.6 ~ −7.2.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24.4;
export const X_B = -10;
export const X_C = 6;
export const X_D = 17;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 고인돌 마당 */
export const YARD_X = -2.0;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'stone-pit-house'
  | 'stone-pit-build'
  | 'stone-brick'
  | 'stone-megalith'
  | 'stone-quarry'
  | 'stone-move'
  | 'stone-pyramid'
  | 'stone-beam'
  | 'stone-henge'
  | 'stone-wall'
  | 'stone-fortress'
  | 'stone-level'
  | 'stone-compare'
  | 'stone-quiz';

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
  'stone-pit-house': { id: 'stone-pit-house', pos: [-20.6, -6.8], half: [1.75, 0.7], h: 0.65, yaw: N, zone: 'A' },
  'stone-brick': { id: 'stone-brick', pos: [-14.0, -6.8], half: [1.6, 0.65], h: 0.7, yaw: N, zone: 'A' },
  'stone-pit-build': { id: 'stone-pit-build', pos: [-17.0, 6.6], half: [1.7, 0.85], h: 0.6, yaw: S, zone: 'A' },
  'stone-move': { id: 'stone-move', pos: [YARD_X, -6.15], half: [3.2, 0], h: 0, yaw: N, zone: 'B' },
  'stone-megalith': { id: 'stone-megalith', pos: [-6.0, 6.6], half: [1.95, 0.7], h: 0.65, yaw: S, zone: 'B' },
  'stone-quarry': { id: 'stone-quarry', pos: [-0.8, 6.6], half: [1.4, 0.65], h: 0.65, yaw: S, zone: 'B' },
  'stone-pyramid': { id: 'stone-pyramid', pos: [3.9, 6.6], half: [1.55, 0.75], h: 0.65, yaw: S, zone: 'B' },
  'stone-beam': { id: 'stone-beam', pos: [9.0, -6.8], half: [1.65, 0.6], h: 0.65, yaw: N, zone: 'C' },
  'stone-henge': { id: 'stone-henge', pos: [14.2, -6.8], half: [1.5, 0.7], h: 0.55, yaw: N, zone: 'C' },
  'stone-wall': { id: 'stone-wall', pos: [12.2, 6.6], half: [1.35, 0.8], h: 0.5, yaw: S, zone: 'C' },
  'stone-level': { id: 'stone-level', pos: [20.0, -6.8], half: [1.75, 0.6], h: 0.65, yaw: N, zone: 'D' },
  'stone-compare': { id: 'stone-compare', pos: [24.8, -6.8], half: [1.6, 0.65], h: 0.65, yaw: N, zone: 'D' },
  'stone-fortress': { id: 'stone-fortress', pos: [20.4, 6.6], half: [1.75, 0.7], h: 0.65, yaw: S, zone: 'D' },
  'stone-quiz': { id: 'stone-quiz', pos: [25.2, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 stone stations 와 같아야 한다) */
export const STATION_COUNT = 14;
