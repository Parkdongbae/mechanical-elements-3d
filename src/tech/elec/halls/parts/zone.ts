// 부품 도감의 관 자리 표 — 방 크기, 구역 경계, 전시대 9개 + 퀴즈의 자리(SLOTS).
// 방: 폭(x) 48 m × 깊이(z) 24 m, 높이 6.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 북쪽 = 박물관 로비, 서쪽 벽 남쪽 = 전기를 다루기까지의 관, 동쪽 벽 가운데 = 회로 작업대의 관(아직 닫혀 있으면 로비).
// 구역(서 → 동):
//   들어가는 곳            x −24 ~ −19.4
//   A 회로의 바탕          x −19.4 ~ −6    a/  parts-circuit · parts-power · parts-switch
//   B 흐름을 맞추는 부품    x −6 ~ 4        b/  parts-resistor · dim/ ★ parts-dim(북쪽 벽 앞 마당)
//   C 모으고 여닫는 부품    x 4 ~ 12.6      c/  parts-cap · parts-active
//   D 느끼고 움직이는 부품   x 12.6 ~ 24     d/  parts-sensor · parts-machine · 퀴즈
// 지킬 빈자리: 가운데 통로 z −2.2 ~ 2.2, 구역 입구 패널 경계 x + 1 · z 8.4 ~ 11.2, 벽에서 0.9 m 안(서랍장·벽 패널), 문 앞.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 48;
export const ROOM_D = 24;
export const ROOM_H = 6.6;
export const X_START = -24;
export const X_A = -19.4;
export const X_B = -6;
export const X_C = 4;
export const X_D = 12.6;
export const X_END = 24;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 서쪽 벽 두 문의 z(로비 · 첫 관) */
export const DOOR_LOBBY_Z = -3.2;
export const DOOR_PREV_Z = 3.2;
/** 들어서는 자리(서쪽 로비 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-22.2, -1.2];
/** ★ 마당 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -1.0;
export const YARD_FRONT = -7.4;
export const YARD_W = 6.6;

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId = 'parts-circuit' | 'parts-power' | 'parts-switch' | 'parts-resistor' | 'parts-dim' | 'parts-cap' | 'parts-active' | 'parts-sensor' | 'parts-machine';

export interface Slot {
  id: StationId;
  /** 받침 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이(m) */
  hw: number;
  hd: number;
  /** 전시물 앞면이 보는 방향(0 = 북쪽 줄 → 남쪽 통로를 봄, π = 남쪽 줄 → 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

export const SLOTS: Record<StationId, Slot> = {
  'parts-circuit': { id: 'parts-circuit', pos: [-16.4, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'A' },
  'parts-power': { id: 'parts-power', pos: [-12.6, 6.8], hw: 1.45, hd: 0.8, yaw: S, zone: 'A' },
  'parts-switch': { id: 'parts-switch', pos: [-9.4, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'A' },
  'parts-resistor': { id: 'parts-resistor', pos: [-1.0, 6.8], hw: 1.45, hd: 0.8, yaw: S, zone: 'B' },
  // ★ 마당 앞 들어가는 자리
  'parts-dim': { id: 'parts-dim', pos: [YARD_X, -6.0], hw: 0, hd: 0, yaw: N, zone: 'B' },
  'parts-cap': { id: 'parts-cap', pos: [7.6, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'C' },
  'parts-active': { id: 'parts-active', pos: [9.0, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'C' },
  'parts-sensor': { id: 'parts-sensor', pos: [15.6, -6.8], hw: 1.6, hd: 0.8, yaw: N, zone: 'D' },
  'parts-machine': { id: 'parts-machine', pos: [17.6, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'D' }
};

/** 퀴즈 자리(전시대 수에 넣지 않는다) */
export const QUIZ_POS: [number, number] = [20.6, -5.6];

/** 전시대 수(registry 의 parts stations 와 같아야 한다) */
export const STATION_COUNT = 9;
