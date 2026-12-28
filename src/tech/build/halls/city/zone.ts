// 도시와 미래 건설의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 7 m(평평한 천장 — 묶음 'ct:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(다리와 터널의 관) = 서쪽 벽 가운데, 로비 = 동쪽 벽 가운데(이 박물관의 마지막 관).
// 구역(서 → 동, 구역 띠는 연도 없는 주제 띠 — _rulings.md 「글 초안 판정(bridge·city)」):
//   들어가는 곳                    x −28 ~ −24.4
//   A 도시의 물길                  x −24.4 ~ −10   물이 집까지 · 정수 차례 · 하수 처리
//   B 지진에 견디는 구조           x −10 ~ 6       흔들리는 시간 · 세 방법 · ★ 지진에 견디는 건물 · 면진 받침
//   C 짓는 차례와 새 방법          x 6 ~ 17        건설 과정 · 컴퓨터 속 모형 · 공장 조립과 3차원 프린터
//   D 에너지를 아끼는 도시         x 17 ~ 28       에너지를 아끼는 집 · 물의 고리 · 생각 카드 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3(넷째 구역은 z 10.4), 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x −2.2 ~ 5.0 · z −11.6 ~ −7.2.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24.4;
export const X_B = -10;
export const X_C = 6;
export const X_D = 17;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 흔들림 마당 */
export const YARD_X = 1.4;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'city-water-why'
  | 'city-water-treat'
  | 'city-sewage'
  | 'city-quake-why'
  | 'city-quake-three'
  | 'city-quake-game'
  | 'city-quake-today'
  | 'city-process'
  | 'city-bim'
  | 'city-future-build'
  | 'city-energy'
  | 'city-infra-map'
  | 'city-think'
  | 'city-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이·높이(m) */
  half: [number, number];
  h: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = 남쪽을 봄 = 북쪽 줄, π = 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

/** 전시대 자리 */
export const SLOTS: Record<StationId, Slot> = {
  'city-water-why': { id: 'city-water-why', pos: [-20.8, -6.8], half: [1.9, 0.75], h: 0.65, yaw: N, zone: 'A' },
  'city-sewage': { id: 'city-sewage', pos: [-14.0, -6.8], half: [2.0, 0.65], h: 0.65, yaw: N, zone: 'A' },
  'city-water-treat': { id: 'city-water-treat', pos: [-16.6, 6.6], half: [2.1, 0.65], h: 0.65, yaw: S, zone: 'A' },
  'city-quake-why': { id: 'city-quake-why', pos: [-6.4, -6.8], half: [1.3, 0.7], h: 0.6, yaw: N, zone: 'B' },
  'city-quake-game': { id: 'city-quake-game', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'B' },
  'city-quake-three': { id: 'city-quake-three', pos: [-4.1, 6.6], half: [2.0, 0.65], h: 0.6, yaw: S, zone: 'B' },
  'city-quake-today': { id: 'city-quake-today', pos: [1.8, 6.6], half: [1.3, 0.7], h: 0.7, yaw: S, zone: 'B' },
  'city-bim': { id: 'city-bim', pos: [9.2, -6.8], half: [1.3, 0.85], h: 0.65, yaw: N, zone: 'C' },
  'city-future-build': { id: 'city-future-build', pos: [14.0, -6.8], half: [1.9, 0.7], h: 0.65, yaw: N, zone: 'C' },
  'city-process': { id: 'city-process', pos: [11.8, 6.6], half: [2.0, 0.65], h: 0.65, yaw: S, zone: 'C' },
  'city-energy': { id: 'city-energy', pos: [20.9, -6.8], half: [1.5, 0.65], h: 0.65, yaw: N, zone: 'D' },
  'city-think': { id: 'city-think', pos: [25.0, -6.8], half: [1.3, 0.55], h: 0.65, yaw: N, zone: 'D' },
  'city-infra-map': { id: 'city-infra-map', pos: [22.2, 6.6], half: [1.9, 0.8], h: 0.6, yaw: S, zone: 'D' },
  'city-quiz': { id: 'city-quiz', pos: [25.6, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 city stations 와 같아야 한다) */
export const STATION_COUNT = 14;
