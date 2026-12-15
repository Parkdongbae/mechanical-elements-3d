// 조선소 배치(실제 크기, 1 = 1 m): 마른 도크·배·블록 자리·대기 자리. 체험 장면과 방 안 모형이 함께 쓴다.
// x = 도크 길이(+x 쪽 끝에 바다로 나가는 문), z = 도크 폭, y = 위(부두 땅 y = 0).
// 이 숫자들은 모형을 짓는 데 쓰는 값이고 화면에 「실제 값」으로 쓰지 않는다.

import type { BlockId } from './data';
import { SHIP, BULB } from './hull';

export const DOCK = { x0: -122, x1: 121, hw: 25, floor: -14 };
export const SEA_Y = -2;
export const KEEL_H = 1.6;
/** 배 자리 u = 0(선미 끝)이 놓이는 x */
export const SHIP_X0 = -100;
/** 블록 바닥이 놓이는 높이(받침목 위) */
export const SEAT_Y = DOCK.floor + KEEL_H;
/** 바다 쪽 부두 끝 */
export const QUAY_END = 126;
/** 대기 운반차 짐판 높이 */
export const BED_Y = 1.7;
/** 갑판 높이(블록 위) */
export const DECK_Y = SEAT_Y + SHIP.D;

export interface BlockDef {
  id: BlockId;
  /** 배 길이 구간(선교는 -1) */
  u0: number;
  u1: number;
  capStart: boolean;
  capEnd: boolean;
  stern?: boolean;
  house?: boolean;
  /** 대기 자리(운반차 위) 가운데 x, z */
  stage: [number, number];
  /** 이 블록이 놓일 때 이어지는 이음매(u) */
  seams: number[];
}

export const BLOCKS: BlockDef[] = [
  { id: 'mid1', u0: 62, u1: 94, capStart: true, capEnd: true, stage: [12, 42], seams: [62, 94] },
  { id: 'mid2', u0: 124, u1: 152, capStart: true, capEnd: true, stage: [74, -42], seams: [124] },
  { id: 'stern', u0: 0, u1: 30, capStart: false, capEnd: true, stern: true, stage: [-50, 42], seams: [30] },
  { id: 'bow', u0: 152, u1: BULB, capStart: true, capEnd: false, stage: [97, 42], seams: [152] },
  { id: 'house', u0: -1, u1: -1, capStart: false, capEnd: false, house: true, stage: [-58, -42], seams: [] }
];

/** 미리 올려 둔 블록 */
export const PREBUILT: [number, number][] = [
  [30, 62],
  [94, 124]
];

/** 블록 위 들보(스프레더 빔) 높이: 고리 위로 */
export const BEAM_UP = 5;
export const BEAM_UP_HOUSE = 9;
/** 들보 → 갈고리 줄 높이 */
export const SLING_UP = 4;
