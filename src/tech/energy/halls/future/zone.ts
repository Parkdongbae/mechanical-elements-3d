// 새 에너지와 저장의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 10개(본 전시 9 + 퀴즈)의 자리.
// 방: 폭(x) 50 m × 깊이(z) 24 m, 높이 7.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 땅·물·바람·햇빛의 관(`renew`), 동쪽 벽 가운데 = 에너지 문제 해결 작업실(`lab`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 산속 물 창고 — 흰 둥근 갈비뼈와 푸른 빛 줄, 벽을 따라 이어지는 큰 물관, 바닥은 짙은 회청색 돌에 푸른 물길 무늬.
// 구역(서 → 동):
//   들어가는 곳            x −25 ~ −21.5
//   A 신에너지와 수소       x −21.5 ~ −6.5
//   B 원자력 발전           x −6.5 ~ 0.5
//   C 전기를 모아 두기       x 0.5 ~ 14.5   (★ 마을의 하루 전기 맞추기는 북쪽 벽 앞)
//   D 알뜰하게 쓰기          x 14.5 ~ 25
// 빈자리: 가운데 통로 |z| < 2.2, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 0.6 ~ 1.4, z 8.4 ~ 11), 벽에서 0.9 m 안쪽, 문 앞(|x| > 23.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 7.6;
export const X_START = -25;
export const X_A = -21.5;
export const X_B = -6.5;
export const X_C = 0.5;
export const X_D = 14.5;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 마을 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 7.4;
export const YARD_FRONT = -7.0;
export const YARD_W = 7.0;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'future-new'
  | 'future-h2'
  | 'future-fc'
  | 'future-nuclear'
  | 'future-store'
  | 'future-pumped'
  | 'future-battery'
  | 'future-convert'
  | 'future-save'
  | 'future-quiz';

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
  'future-new': { id: 'future-new', pos: [-17.6, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'future-h2': { id: 'future-h2', pos: [-13.6, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'future-fc': { id: 'future-fc', pos: [-10.4, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'future-nuclear': { id: 'future-nuclear', pos: [-2.8, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'future-store': { id: 'future-store', pos: [4.4, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'future-pumped': { id: 'future-pumped', pos: [YARD_X, -5.7], r: 3.4, yaw: N, zone: 'C', plinth: 'wall' },
  'future-battery': { id: 'future-battery', pos: [10.6, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'future-convert': { id: 'future-convert', pos: [17.6, -6.6], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'future-save': { id: 'future-save', pos: [19.6, 6.6], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'future-quiz': { id: 'future-quiz', pos: [22.3, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 future stations 와 같아야 한다) */
export const STATION_COUNT = 10;
