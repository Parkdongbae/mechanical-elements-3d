// 유전자와 생명 윤리의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 10개(본 전시 9 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 22 m, 높이 6.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 몸속을 보고 돕는 관(`body`), 동쪽 벽 가운데 = 박물관 로비(이 박물관의 마지막 관).
// 겉모습: 유전 정보의 서고 — 옅은 라일락빛 벽과 좁고 높은 창, 벽 위를 따라 도는 네 색 짝 띠, 책장과 읽는 책상, 나무 쪽마루 바닥.
// 구역(서 → 동):
//   들어가는 곳          x −26 ~ −22.6
//   A 유전자의 모양       x −22.6 ~ −14.6
//   B 이어 붙이기         x −14.6 ~ −3.6   (★ 작업대는 북쪽 벽 앞)
//   C 몸 밖의 세포        x −3.6 ~ 5.6
//   D 읽고 고치기         x 5.6 ~ 17.2
//   E 함께 생각해 보기    x 17.2 ~ 26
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
export const X_B = -14.6;
export const X_C = -3.6;
export const X_D = 5.6;
export const X_E = 17.2;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.1;
/** ★ 작업대 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -8.8;
export const YARD_FRONT = -6.3;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type StationId =
  | 'gene-dna'
  | 'gene-recomb'
  | 'gene-medicine'
  | 'gene-cell'
  | 'gene-dolly'
  | 'gene-genome'
  | 'gene-scissors'
  | 'gene-therapy'
  | 'gene-ethics'
  | 'gene-quiz';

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
  'gene-dna': { id: 'gene-dna', pos: [-18.6, -6.0], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'gene-recomb': { id: 'gene-recomb', pos: [YARD_X, -5.0], r: 3.2, yaw: N, zone: 'B', plinth: 'wall' },
  'gene-medicine': { id: 'gene-medicine', pos: [-8.8, 6.0], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'gene-cell': { id: 'gene-cell', pos: [1.0, -6.0], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'gene-dolly': { id: 'gene-dolly', pos: [1.8, 6.0], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'gene-genome': { id: 'gene-genome', pos: [8.6, -6.0], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'gene-scissors': { id: 'gene-scissors', pos: [12.0, 6.0], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'gene-therapy': { id: 'gene-therapy', pos: [14.2, -6.0], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'gene-ethics': { id: 'gene-ethics', pos: [21.4, -6.0], r: 2.6, yaw: N, zone: 'E', plinth: 'box' },
  'gene-quiz': { id: 'gene-quiz', pos: [22.0, 6.0], r: 1.3, yaw: S, zone: 'E', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 gene stations 와 같아야 한다) */
export const STATION_COUNT = 10;
