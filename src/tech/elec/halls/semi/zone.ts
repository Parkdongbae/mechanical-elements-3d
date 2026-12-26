// 전자의 시대 관 자리 표 — 방 크기, 구역 경계, 전시대 7개 + 퀴즈의 자리(SLOTS).
// 방: 폭(x) 46 m × 깊이(z) 24 m, 높이 6.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 서쪽 벽 북쪽 = 박물관 로비, 서쪽 벽 남쪽 = 전기를 다루기까지의 관, 동쪽 벽 가운데 = 부품 도감의 관(닫혀 있으면 로비).
// 구역(서 → 동):
//   들어가는 곳              x −23 ~ −18.4
//   A 뜨거운 전극의 시대       x −18.4 ~ −9    a/  semi-tube
//   B 반도체로 만든 스위치     x −9 ~ 0.6      b/  semi-transistor · semi-pn
//   C 한쪽으로만 흐르는 길     x 0.6 ~ 9       diode/ ★ semi-diode(북쪽 벽 앞 마당)
//   D 모이고, 빛나고          x 9 ~ 23        d/  semi-ic · semi-led · semi-korea · 퀴즈
// 지킬 빈자리: 가운데 통로 z −2.2 ~ 2.2, 구역 입구 패널 경계 x + 1 · z 8.4 ~ 11.2, 벽에서 0.9 m 안, 문 앞.

export const ROOM_W = 46;
export const ROOM_D = 24;
export const ROOM_H = 6.6;
export const X_START = -23;
export const X_A = -18.4;
export const X_B = -9;
export const X_C = 0.6;
export const X_D = 9;
export const X_END = 23;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 서쪽 벽 두 문의 z(로비 · 앞 관) */
export const DOOR_LOBBY_Z = -3.2;
export const DOOR_PREV_Z = 3.2;
/** 들어서는 자리(서쪽 로비 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-21.2, -1.2];
/** ★ 마당 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 4.8;
export const YARD_FRONT = -7.4;
export const YARD_W = 6.6;

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId = 'semi-tube' | 'semi-transistor' | 'semi-pn' | 'semi-diode' | 'semi-ic' | 'semi-led' | 'semi-korea';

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
  'semi-tube': { id: 'semi-tube', pos: [-14.2, -6.8], hw: 1.5, hd: 0.8, yaw: N, zone: 'A' },
  'semi-transistor': { id: 'semi-transistor', pos: [-4.4, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'B' },
  'semi-pn': { id: 'semi-pn', pos: [-3.4, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'B' },
  // ★ 마당 앞 들어가는 자리
  'semi-diode': { id: 'semi-diode', pos: [YARD_X, -6.0], hw: 0, hd: 0, yaw: N, zone: 'C' },
  'semi-ic': { id: 'semi-ic', pos: [13.4, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'D' },
  'semi-led': { id: 'semi-led', pos: [13.8, -6.8], hw: 1.6, hd: 0.8, yaw: N, zone: 'D' },
  'semi-korea': { id: 'semi-korea', pos: [18.8, 6.8], hw: 1.5, hd: 0.8, yaw: S, zone: 'D' }
};

/** 퀴즈 자리(전시대 수에 넣지 않는다) */
export const QUIZ_POS: [number, number] = [19.6, -5.6];

/** 전시대 수(registry 의 semi stations 와 같아야 한다) */
export const STATION_COUNT = 7;
