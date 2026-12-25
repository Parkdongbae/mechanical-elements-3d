// 힘을 옮기는 기계요소의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS), Zone·Slot.
// 방: 폭(x) 50 m × 깊이(z) 24 m, 높이 7.4 m(나무 들보 천장 — 묶음 'elem:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 박물관 로비 문 = 서쪽 벽 가운데, 다음 관(스스로 움직이는 장치의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 동쪽 문도 로비로 간다.
// 구역(서 → 동, docs/tech-text/robot/elem.md 2절 차례):
//   들어가는 곳             x −25 ~ −21
//   A 힘을 덜 들여요         x −21 ~ −9   기계는 무엇으로 · 지레 · 도르래
//   B 잇고 받치고 멈춰요      x −9 ~ 3     나사 · 축과 베어링 · 스프링과 브레이크 (x = −9 에 나무 문틀)
//   C 맞물려 돌려요          x 3 ~ 13     안티키테라 · ★ 톱니바퀴 작업대(북쪽 벽 앞)
//   D 멀리 옮기고 골라요      x 13 ~ 25    벨트와 체인 · 고르기 · 퀴즈
// 지킬 빈자리:
//   - 가운데 통로 z −2.4 ~ 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 0.6 ~ 1.4 · z 8.0 ~ 10.8(남쪽).
//   - 나무 문틀 기둥 x −9.4 ~ −8.6 · |z| 8.8 ~ 12, 벽에서 1 m 안(|z| > 11), 문 앞(|x| > 23.4 이고 |z| < 3), 천장 y 5.4 위.
//   - ★ 작업대 마당 x 4.8 ~ 11.2 · z −11.6 ~ −7.6.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 7.4;
/** 천장 들보 아랫면 높이 */
export const BEAM_Y = 6.2;
/** 구역 경계(x) */
export const X_START = -25;
export const X_A = -21;
export const X_B = -9;
export const X_C = 3;
export const X_D = 13;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 나무 문틀 자리(x)와 기둥 안쪽 면(|z|) */
export const PORTAL_X = X_B;
export const PORTAL_IN = 8.8;
/** ★ 작업대 마당 가운데 x 와 앞 가장자리 z, 폭 */
export const YARD_X = 8.0;
export const YARD_FRONT = -7.6;
export const YARD_BACK = -11.6;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'elem-machine'
  | 'elem-lever'
  | 'elem-pulley'
  | 'elem-screw'
  | 'elem-shaft'
  | 'elem-spring'
  | 'elem-antikythera'
  | 'elem-gear'
  | 'elem-belt-chain'
  | 'elem-choose'
  | 'elem-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이·높이(m). wall 은 받침 없음 */
  half: [number, number];
  h: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄 = 북쪽 줄, π = −z 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

/** 전시대 자리(서 → 동) */
export const SLOTS: Record<StationId, Slot> = {
  'elem-machine': { id: 'elem-machine', pos: [-17.6, -6.8], half: [1.3, 0.8], h: 0.8, yaw: N, zone: 'A' },
  'elem-lever': { id: 'elem-lever', pos: [-14.6, 6.6], half: [1.3, 0.7], h: 0.8, yaw: S, zone: 'A' },
  'elem-pulley': { id: 'elem-pulley', pos: [-12.2, -6.8], half: [1.1, 0.7], h: 0.8, yaw: N, zone: 'A' },
  'elem-screw': { id: 'elem-screw', pos: [-5.4, 6.6], half: [1.2, 0.7], h: 0.8, yaw: S, zone: 'B' },
  'elem-shaft': { id: 'elem-shaft', pos: [-3.0, -6.8], half: [1.2, 0.7], h: 0.8, yaw: N, zone: 'B' },
  'elem-spring': { id: 'elem-spring', pos: [0.2, 6.6], half: [1.3, 0.7], h: 0.8, yaw: S, zone: 'B' },
  'elem-antikythera': { id: 'elem-antikythera', pos: [7.4, 6.6], half: [1.2, 0.75], h: 0.8, yaw: S, zone: 'C' },
  'elem-gear': { id: 'elem-gear', pos: [YARD_X, -6.3], half: [3.2, 2.0], h: 0, yaw: N, zone: 'C' },
  'elem-belt-chain': { id: 'elem-belt-chain', pos: [15.6, -6.8], half: [1.3, 0.75], h: 0.8, yaw: N, zone: 'D' },
  'elem-choose': { id: 'elem-choose', pos: [17.8, 6.6], half: [1.45, 0.75], h: 0.8, yaw: S, zone: 'D' },
  'elem-quiz': { id: 'elem-quiz', pos: [20.8, -6.8], half: [0.8, 0.8], h: 0.75, yaw: N, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 elem stations 와 같아야 한다) */
export const STATION_COUNT = 11;

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
