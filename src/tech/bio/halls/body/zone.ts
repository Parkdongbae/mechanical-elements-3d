// 몸속을 보고 돕는 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 12개(본 전시 11 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 22 m, 높이 6.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 작은 생명과 감염병의 관(`germ`), 동쪽 벽 가운데 = 유전자와 생명 윤리의 관(`gene`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 밝은 의공학 연구실 — 옅은 하늘빛 벽과 모서리가 둥근 큰 창, 벽을 따라 이어진 물결 줄, 흰 장과 밝은 나무 작업대, 물결무늬 바닥.
// 구역(서 → 동):
//   들어가는 곳              x −26 ~ −22.6
//   A 듣고 보는 진단          x −22.6 ~ −8.0
//   B 피와 몸을 돕는 기술      x −8.0 ~ 4.6   (★ 작업대는 북쪽 벽 앞)
//   C 몸의 일부를 대신하는 기술 x 4.6 ~ 17.0
//   D 앞날을 생각해 보기       x 17.0 ~ 26
// 빈자리: 가운데 통로 |z| < 2.1, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 1, z 7.7 ~ 10.5), 문 앞(|x| > 24.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 22;
export const ROOM_H = 6.6;
export const X_START = -26;
export const X_A = -22.6;
export const X_B = -8.0;
export const X_C = 4.6;
export const X_D = 17.0;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.1;
/** ★ 작업대 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -1.7;
export const YARD_FRONT = -6.3;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'body-steth'
  | 'body-xray-find'
  | 'body-xray-how'
  | 'body-imaging'
  | 'body-blood'
  | 'body-insulin'
  | 'body-kidney'
  | 'body-organ'
  | 'body-heart'
  | 'body-robot'
  | 'body-longevity'
  | 'body-quiz';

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
  'body-steth': { id: 'body-steth', pos: [-19.2, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'body-xray-find': { id: 'body-xray-find', pos: [-16.6, 6.0], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'body-xray-how': { id: 'body-xray-how', pos: [-12.6, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'body-imaging': { id: 'body-imaging', pos: [-10.6, 6.0], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'body-blood': { id: 'body-blood', pos: [YARD_X, -5.0], r: 3.2, yaw: N, zone: 'B', plinth: 'wall' },
  'body-insulin': { id: 'body-insulin', pos: [-4.0, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'body-kidney': { id: 'body-kidney', pos: [1.8, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'body-organ': { id: 'body-organ', pos: [7.6, -6.0], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'body-heart': { id: 'body-heart', pos: [10.6, 6.0], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'body-robot': { id: 'body-robot', pos: [13.8, -6.0], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'body-longevity': { id: 'body-longevity', pos: [20.6, -6.0], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'body-quiz': { id: 'body-quiz', pos: [21.0, 6.0], r: 1.3, yaw: S, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 body stations 와 같아야 한다) */
export const STATION_COUNT = 12;
