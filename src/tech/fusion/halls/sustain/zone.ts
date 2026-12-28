// 이어 가는 지속가능한 기술의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 50 m × 깊이(z) 24 m, 높이 7.4 m(나무 서까래를 얹은 맞배지붕 — 묶음 'sustain:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 서쪽 벽 가운데 = 똑똑해진 공장·건물·농장의 관(`smart`, 닫혀 있으면 로비), 동쪽 벽 가운데 = 박물관 로비.
// 구역(서 → 동):
//   들어가는 곳            x −25 ~ −21.5
//   A 뜻과 목표            x −21.5 ~ −10.5
//   B 줄이고 다시 써요      x −10.5 ~ 2.5
//   C 고리를 이어요         x 2.5 ~ 13     (★ 고리 마당은 북쪽 벽 앞)
//   D 나의 문제로 이어요     x 13 ~ 25
// 빈자리: 가운데 통로 |z| < 2.3, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 1.0, z 9.3), 문 앞(|x| > 23.2, |z| < 3).

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 7.4;
/** 지붕: 처마 높이와 용마루 높이 */
export const EAVE = 5.2;
export const RIDGE = 7.2;
/** z 자리의 천장 높이 */
export const roofY = (z: number): number => RIDGE - ((RIDGE - EAVE) * Math.abs(z)) / (ROOM_D / 2);

export const X_START = -25;
export const X_A = -21.5;
export const X_B = -10.5;
export const X_C = 2.5;
export const X_D = 13;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.3;
/** ★ 고리 마당: 가운데 x, 앞·뒤 가장자리 z, 폭 */
export const YARD_X = 7.8;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 6.6;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'sustain-mean'
  | 'sustain-goals'
  | 'sustain-reduce'
  | 'sustain-reuse'
  | 'sustain-upcycle'
  | 'sustain-loop'
  | 'sustain-revisit'
  | 'sustain-appro'
  | 'sustain-build'
  | 'sustain-idea'
  | 'sustain-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이·높이(m) */
  half: [number, number];
  h: number;
  /** 앞면이 보는 방향(rad, 0 = 북쪽 줄 → 남쪽을 봄, π = 남쪽 줄 → 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

/** 전시대 자리(보는 차례) */
export const SLOTS: Record<StationId, Slot> = {
  'sustain-mean': { id: 'sustain-mean', pos: [-15.8, -6.8], half: [1.25, 0.8], h: 0.75, yaw: N, zone: 'A' },
  'sustain-goals': { id: 'sustain-goals', pos: [-15.8, 6.6], half: [1.2, 0.7], h: 0.75, yaw: S, zone: 'A' },
  'sustain-reduce': { id: 'sustain-reduce', pos: [-7.0, -6.8], half: [1.35, 0.8], h: 0.75, yaw: N, zone: 'B' },
  'sustain-reuse': { id: 'sustain-reuse', pos: [-4.0, 6.6], half: [1.35, 0.75], h: 0.75, yaw: S, zone: 'B' },
  'sustain-upcycle': { id: 'sustain-upcycle', pos: [-1.0, -6.8], half: [1.25, 0.75], h: 0.75, yaw: N, zone: 'B' },
  'sustain-loop': { id: 'sustain-loop', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'C' },
  'sustain-revisit': { id: 'sustain-revisit', pos: [7.8, 6.6], half: [1.35, 0.75], h: 0.75, yaw: S, zone: 'C' },
  'sustain-appro': { id: 'sustain-appro', pos: [16.6, -6.8], half: [1.3, 0.8], h: 0.7, yaw: N, zone: 'D' },
  'sustain-build': { id: 'sustain-build', pos: [16.2, 6.6], half: [1.25, 0.7], h: 0.75, yaw: S, zone: 'D' },
  'sustain-idea': { id: 'sustain-idea', pos: [21.4, 6.6], half: [1.15, 0.7], h: 0.75, yaw: S, zone: 'D' },
  'sustain-quiz': { id: 'sustain-quiz', pos: [21.6, -6.8], half: [0.8, 0.7], h: 0.75, yaw: N, zone: 'D' }
};
