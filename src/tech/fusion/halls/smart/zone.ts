// 똑똑해진 공장·건물·농장의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 합쳐서 새로워지는 기술의 관(`blend`), 동쪽 벽 가운데 = 이어 가는 지속가능한 기술의 관(`sustain`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 유리 온실 지붕을 얹은 일터 — 흰 철골과 유리 천장, 벽 위를 지나는 다섯 색 관(로비와 같은 색), 천장에 매달려 도는 상자 나르는 줄, 전시대마다 합쳐진 갈래의 관이 내려온 기둥.
// 구역(서 → 동):
//   들어가는 곳        x −26 ~ −22.5
//   A 공장과 창고       x −22.5 ~ −8
//   B 건물             x −8 ~ 2.5
//   C 농장             x 2.5 ~ 18.5   (★ 온실 마당은 북쪽 벽 앞)
//   D 사람과 일         x 18.5 ~ 26
// 빈자리: 가운데 통로 |z| < 2.2, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 0.6 ~ 1.4, z 8.4 ~ 11), 벽에서 0.9 m 안쪽, 문 앞(|x| > 24.4, |z| < 3).

export interface Zone {
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 7.6;
export const X_START = -26;
export const X_A = -22.5;
export const X_B = -8;
export const X_C = 2.5;
export const X_D = 18.5;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 온실 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 13.2;
export const YARD_FRONT = -7.2;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'smart-factory'
  | 'smart-plan'
  | 'smart-building'
  | 'smart-energy'
  | 'smart-fulfill'
  | 'smart-farm'
  | 'smart-house'
  | 'smart-model'
  | 'smart-ai'
  | 'smart-think'
  | 'smart-quiz';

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
  'smart-factory': { id: 'smart-factory', pos: [-18.4, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'smart-plan': { id: 'smart-plan', pos: [-15.6, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'smart-fulfill': { id: 'smart-fulfill', pos: [-11.6, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'smart-building': { id: 'smart-building', pos: [-3.6, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'smart-energy': { id: 'smart-energy', pos: [-1.2, 6.6], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'smart-farm': { id: 'smart-farm', pos: [6.4, -6.6], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'smart-house': { id: 'smart-house', pos: [YARD_X, -5.9], r: 3.2, yaw: N, zone: 'C', plinth: 'wall' },
  'smart-model': { id: 'smart-model', pos: [8.0, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'smart-ai': { id: 'smart-ai', pos: [14.6, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'smart-think': { id: 'smart-think', pos: [22.6, 6.6], r: 2.0, yaw: S, zone: 'D', plinth: 'box' },
  'smart-quiz': { id: 'smart-quiz', pos: [22.6, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};
