// 기르고 발효하는 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 8개(본 전시 7 + 퀴즈)의 자리.
// 방: 폭(x) 44 m × 깊이(z) 22 m, 높이 7.2 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 박물관 로비, 동쪽 벽 가운데 = 작은 생명과 감염병의 관(`germ`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 밭과 장독대가 있는 마당을 온실 지붕이 덮은 꼴 — 벽에 이어 그린 풍경, 흙돌담, 나무 기둥, 흙 바닥.
// 구역(서 → 동):
//   들어가는 곳                x −22 ~ −18.6
//   A 옛날부터 이어 온 일        x −18.6 ~ −7.4
//   B 작은 생물과 유전의 규칙     x −7.4 ~ 4.6   (★ 완두 마당은 북쪽 벽 앞)
//   C 씨앗과 유전자             x 4.6 ~ 14.4
//   D 환경과 에너지             x 14.4 ~ 22
// 빈자리: 가운데 통로 |z| < 2.1, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 1, z 7.7 ~ 10.5), 문 앞(|x| > 20.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 44;
export const ROOM_D = 22;
export const ROOM_H = 7.2;
export const X_START = -22;
export const X_A = -18.6;
export const X_B = -7.4;
export const X_C = 4.6;
export const X_D = 14.4;
export const X_END = 22;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.1;
/** ★ 완두 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -0.6;
export const YARD_FRONT = -6.3;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-20.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId = 'grow-farm' | 'grow-kimchi' | 'grow-pasteur' | 'grow-pea' | 'grow-woo' | 'grow-gmo' | 'grow-eco' | 'grow-quiz';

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
  'grow-farm': { id: 'grow-farm', pos: [-12.6, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'grow-kimchi': { id: 'grow-kimchi', pos: [-11.6, 6.0], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'grow-pasteur': { id: 'grow-pasteur', pos: [-0.8, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'grow-pea': { id: 'grow-pea', pos: [YARD_X, -5.0], r: 3.2, yaw: N, zone: 'B', plinth: 'wall' },
  'grow-woo': { id: 'grow-woo', pos: [8.6, -6.0], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'grow-gmo': { id: 'grow-gmo', pos: [10.4, 6.0], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'grow-eco': { id: 'grow-eco', pos: [17.8, -6.0], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'grow-quiz': { id: 'grow-quiz', pos: [18.6, 6.0], r: 1.3, yaw: S, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 grow stations 와 같아야 한다) */
export const STATION_COUNT = 8;
