// 작은 생명과 감염병의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 22 m, 높이 6.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 기르고 발효하는 관(`grow`), 동쪽 벽 가운데 = 몸속을 보고 돕는 관(`body`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 옛 실험실 — 짙은 나무 판벽과 큰 아치 창, 유리병이 놓인 선반과 실험대, 두 색 네모 돌바닥.
// 구역(서 → 동):
//   들어가는 곳                x −26 ~ −22.6
//   A 작은 생명을 보다          x −22.6 ~ −10.8
//   B 감염병을 막는 길(종두법)   x −10.8 ~ 1.4
//   C 약과 백신                x 1.4 ~ 11.6
//   D 유전자로 찾기             x 11.6 ~ 26   (★ 실험대는 북쪽 벽 앞)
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
export const X_B = -10.8;
export const X_C = 1.4;
export const X_D = 11.6;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.1;
/** ★ 실험대 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 17.6;
export const YARD_FRONT = -6.3;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'germ-scope'
  | 'germ-bacteria'
  | 'germ-clean'
  | 'germ-pox-why'
  | 'germ-pox-who'
  | 'germ-pox-kr'
  | 'germ-donguibogam'
  | 'germ-mold'
  | 'germ-vaccine'
  | 'germ-pcr'
  | 'germ-quiz';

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
  'germ-scope': { id: 'germ-scope', pos: [-19.2, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'germ-bacteria': { id: 'germ-bacteria', pos: [-15.8, 6.0], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'germ-clean': { id: 'germ-clean', pos: [-13.4, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'germ-pox-why': { id: 'germ-pox-why', pos: [-7.6, -6.0], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'germ-pox-who': { id: 'germ-pox-who', pos: [-6.6, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'germ-pox-kr': { id: 'germ-pox-kr', pos: [-1.8, -6.0], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'germ-donguibogam': { id: 'germ-donguibogam', pos: [-0.8, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'germ-mold': { id: 'germ-mold', pos: [6.4, -6.0], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'germ-vaccine': { id: 'germ-vaccine', pos: [8.2, 6.0], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'germ-pcr': { id: 'germ-pcr', pos: [YARD_X, -5.0], r: 3.2, yaw: N, zone: 'D', plinth: 'wall' },
  'germ-quiz': { id: 'germ-quiz', pos: [20.6, 6.0], r: 1.3, yaw: S, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 germ stations 와 같아야 한다) */
export const STATION_COUNT = 11;
