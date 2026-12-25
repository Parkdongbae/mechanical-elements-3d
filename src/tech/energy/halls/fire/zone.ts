// 불에서 전기까지의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 서쪽 벽 가운데 = 박물관 로비(이 관이 첫 관), 동쪽 벽 가운데 = 땅·물·바람·햇빛의 관(아직 닫혀 있으면 로비).
// 겉모습: 붉은 벽돌 기관실 — 벽돌 벽, 쇠 기둥과 쇠 보, 돌 바닥, 북쪽 벽 위 「에너지가 바뀌는 길」(물 → 물레방아 → 축 → 발전기 → 전선 → 전구).
// 구역(서 → 동):
//   들어가는 곳              x −26 ~ −22.5
//   A 불과 물과 바람          x −22.5 ~ −6
//   B 증기와 화석 연료        x −6 ~ 3
//   C 움직임이 전기로         x 3 ~ 15   (★ 손으로 돌리는 발전기 마당은 북쪽 벽 앞)
//   D 우리나라의 불빛과 다음   x 15 ~ 26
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
/** 천장 쇠 보 아랫면 높이 */
export const BEAM_Y = 6.4;
export const X_START = -26;
export const X_A = -22.5;
export const X_B = -6;
export const X_C = 3;
export const X_D = 15;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 발전기 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 8.6;
export const YARD_FRONT = -7.2;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'fire-what'
  | 'fire-flame'
  | 'fire-water'
  | 'fire-wind'
  | 'fire-steam'
  | 'fire-fossil'
  | 'fire-gen'
  | 'fire-grid'
  | 'fire-korea'
  | 'fire-problem'
  | 'fire-quiz';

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
  'fire-what': { id: 'fire-what', pos: [-19.0, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'fire-flame': { id: 'fire-flame', pos: [-16.2, 6.6], r: 2.2, yaw: S, zone: 'A', plinth: 'box' },
  'fire-water': { id: 'fire-water', pos: [-12.6, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'fire-wind': { id: 'fire-wind', pos: [-9.8, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'fire-steam': { id: 'fire-steam', pos: [-1.8, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'fire-fossil': { id: 'fire-fossil', pos: [-0.6, 6.6], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'fire-gen': { id: 'fire-gen', pos: [YARD_X, -5.9], r: 3.2, yaw: N, zone: 'C', plinth: 'wall' },
  'fire-grid': { id: 'fire-grid', pos: [9.4, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'fire-korea': { id: 'fire-korea', pos: [18.2, -6.6], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'fire-problem': { id: 'fire-problem', pos: [20.2, 6.6], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'fire-quiz': { id: 'fire-quiz', pos: [23.4, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 fire stations 와 같아야 한다) */
export const STATION_COUNT = 11;

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
