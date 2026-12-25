// 땅·물·바람·햇빛의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 불에서 전기까지의 관(`fire`), 동쪽 벽 가운데 = 새 에너지와 저장의 관(`future`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 들판의 유리 온실 — 벽에 이어 그린 풍경(햇빛 들판 → 댐과 강 → 바다 → 마을), 밝은 나무 기둥과 휜 나무 보, 하늘이 비치는 천장, 풀빛 바닥.
// 구역(서 → 동):
//   들어가는 곳            x −26 ~ −22.5
//   A 햇빛                x −22.5 ~ −5.5   (★ 태양 전지판 마당은 북쪽 벽 앞)
//   B 물과 바람            x −5.5 ~ 7
//   C 땅속 열과 생물        x 7 ~ 15.5
//   D 우리나라와 낮과 밤     x 15.5 ~ 26
// 빈자리: 가운데 통로 |z| < 2.2, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 0.6 ~ 1.4, z 8.4 ~ 11), 벽에서 0.9 m 안쪽, 문 앞(|x| > 24.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 7.6;
/** 천장 나무 보 아랫면 높이 */
export const BEAM_Y = 6.3;
export const X_START = -26;
export const X_A = -22.5;
export const X_B = -5.5;
export const X_C = 7;
export const X_D = 15.5;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 태양 전지판 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -11.4;
export const YARD_FRONT = -7.2;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'renew-what'
  | 'renew-pv'
  | 'renew-thermal'
  | 'renew-hydro'
  | 'renew-windpower'
  | 'renew-ocean'
  | 'renew-geo'
  | 'renew-bio'
  | 'renew-korea'
  | 'renew-limit'
  | 'renew-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침이 차지해도 되는 반지름(m) */
  r: number;
  /** 앞면이 보는 방향(rad, 0 = 북쪽 줄 → 남쪽을 봄, π = 남쪽 줄 → 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
  plinth: 'round' | 'box' | 'wall';
}

const N = 0;
const S = Math.PI;

export const SLOTS: Record<StationId, Slot> = {
  'renew-what': { id: 'renew-what', pos: [-18.6, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'renew-pv': { id: 'renew-pv', pos: [YARD_X, -5.9], r: 3.2, yaw: N, zone: 'A', plinth: 'wall' },
  'renew-thermal': { id: 'renew-thermal', pos: [-13.4, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'renew-hydro': { id: 'renew-hydro', pos: [-2.2, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'renew-windpower': { id: 'renew-windpower', pos: [0.6, 6.6], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'renew-ocean': { id: 'renew-ocean', pos: [3.8, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'renew-geo': { id: 'renew-geo', pos: [10.6, -6.6], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'renew-bio': { id: 'renew-bio', pos: [11.8, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'renew-korea': { id: 'renew-korea', pos: [18.4, -6.6], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'renew-limit': { id: 'renew-limit', pos: [20.4, 6.6], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'renew-quiz': { id: 'renew-quiz', pos: [23.4, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 renew stations 와 같아야 한다) */
export const STATION_COUNT = 11;
