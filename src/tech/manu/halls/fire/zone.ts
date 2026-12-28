// 돌과 불의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 6.6 m(나무 보가 걸린 천장 — 묶음 'mfire:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 박물관 로비 = 서쪽 벽 가운데(첫 관이라 앞 관이 없다), 다음 관(장인의 관) = 동쪽 벽 가운데(닫혀 있으면 로비).
// 구역(서 → 동, docs/tech-text/manu/fire.md 1절 차례):
//   들어가는 곳               x −28 ~ −24
//   A 돌을 깨고 갈아요         x −24 ~ −16    돌을 깨고 갈아요
//   B 흙을 빚어 불에 구워요     x −16 ~ −3     흙 그릇은 왜 · 토기와 가마를 뜯어 봐요 · 흙 빚어 굽기 (x = −17 에 흙벽돌 둥근 문)
//   C 청동을 틀에 부어요       x −3 ~ 6       구리에 주석을 섞어요 · 거푸집에 부어요
//   D 쇠를 얻어요             x 6 ~ 28       쇠는 왜 · 풀무와 노 · ★ 쇠 부리기 · 덩이쇠 · 대장간 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x 12.6 ~ 19.4 · z −11.6 ~ −7.4.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 6.6;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24;
export const X_B = -16;
export const X_C = -3;
export const X_D = 6;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 흙벽돌 둥근 문: 자리(x)와 안쪽 반지름, 둥글게 굽기 시작하는 높이 */
export const ARCH_X = -17.1;
export const ARCH_R = 3.0;
export const ARCH_Y = 1.5;
/** ★ 쇠 부리는 마당 */
export const YARD_X = 16;
export const YARD_FRONT = -7.4;
export const YARD_BACK = -11.6;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'fire-stone'
  | 'fire-pot-why'
  | 'fire-pot-build'
  | 'fire-clay-game'
  | 'fire-bronze-mix'
  | 'fire-bronze-cast'
  | 'fire-iron-why'
  | 'fire-bellows'
  | 'fire-iron-game'
  | 'fire-ingot'
  | 'fire-forge'
  | 'fire-compare'
  | 'fire-quiz';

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

/** 전시대 자리(서 → 동) */
export const SLOTS: Record<StationId, Slot> = {
  'fire-stone': { id: 'fire-stone', pos: [-20.2, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'fire-pot-why': { id: 'fire-pot-why', pos: [-12.6, -6.8], half: [1.35, 0.75], h: 0.6, yaw: N, zone: 'B' },
  'fire-pot-build': { id: 'fire-pot-build', pos: [-10.6, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'fire-clay-game': { id: 'fire-clay-game', pos: [-7.0, -6.8], half: [1.6, 0.75], h: 0.7, yaw: N, zone: 'B' },
  'fire-bronze-mix': { id: 'fire-bronze-mix', pos: [1.6, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'C' },
  'fire-bronze-cast': { id: 'fire-bronze-cast', pos: [2.4, 6.6], half: [1.35, 0.75], h: 0.7, yaw: S, zone: 'C' },
  'fire-iron-why': { id: 'fire-iron-why', pos: [9.6, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'D' },
  'fire-bellows': { id: 'fire-bellows', pos: [9.6, -6.8], half: [1.6, 0.75], h: 0.6, yaw: N, zone: 'D' },
  'fire-iron-game': { id: 'fire-iron-game', pos: [YARD_X, -6.2], half: [3.2, 2.2], h: 0, yaw: N, zone: 'D' },
  'fire-ingot': { id: 'fire-ingot', pos: [14.2, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'D' },
  'fire-forge': { id: 'fire-forge', pos: [18.9, 6.6], half: [1.6, 0.75], h: 0.6, yaw: S, zone: 'D' },
  'fire-compare': { id: 'fire-compare', pos: [23.2, -6.8], half: [1.7, 0.6], h: 0.6, yaw: N, zone: 'D' },
  'fire-quiz': { id: 'fire-quiz', pos: [23.2, 6.6], half: [0.9, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 fire stations 와 같아야 한다) */
export const STATION_COUNT = 13;
