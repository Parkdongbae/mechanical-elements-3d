// 지식재산의 관 공통 꼴 — 방·구역·전시대 자리(index·room·구역 폴더가 같은 모양을 쓴다).
// 방: 폭(x) 40 m × 깊이(z) 22 m, 벽 높이 6.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(발명 이야기의 관) 문 = 서쪽 벽 가운데(그 관이 아직 닫혀 있으면 로비), 동쪽 벽 가운데 문 = 박물관 로비(나가는 길).
// 겉모습: 특허 문서 서고와 출원 창구 — 벽을 따라 서류 상자가 꽂힌 나무 서가, 남보라 깔개 통로, 녹색 갓 책상 등, 서류 더미·도장 책상. 실제 기관 표지·로고는 없다.
// 구역(서 → 동, docs/tech-text/inv/right.md):
//   들어가는 곳            x −20 ~ −17
//   A 권리의 갈래           x −17 ~ −5   (a/)
//   B 가려내고 놓아 봐요     x −5 ~ 8     (b/ + ★ star/ — 북쪽 출원 창구)
//   C 찾고 지켜요           x 8 ~ 20     (c/, 퀴즈 포함)
// 빈자리(방 꾸밈 몫): 가운데 통로 z −2.2 ~ 2.2(바닥 그림만), 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 0.85 · z 8.2 ~ 11,
//   벽에서 1.2 m 안(|z| > 9.8 — 서가·사진 액자), 문 앞(|x| > 18.6 이고 |z| < 2.6), 천장 y 5 위.

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 40;
export const ROOM_D = 22;
export const ROOM_H = 6.5;
export const X_START = -20;
export const X_A = -17;
export const X_B = -5;
export const X_C = 8;
export const X_END = 20;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-18.6, 0];

export type ZoneKey = 'A' | 'B' | 'C';

export type StationId =
  | 'right-what'
  | 'right-types'
  | 'right-copy'
  | 'right-star'
  | 'right-period'
  | 'right-need'
  | 'right-find'
  | 'right-day'
  | 'right-respect'
  | 'right-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) */
  r: number;
  /** 전시물 앞면이 보는 방향(0 = 남쪽을 봄 = 북쪽 줄, π = 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
  plinth: 'round' | 'box' | 'wall';
}

const N = 0;
const S = Math.PI;

/** ★ 출원 창구(북쪽, 둘째 구역): 돌림판 가운데와 서류 길 시작·끝 x, 길 z */
export const STAR = {
  /** 들어가는 자리(통로 쪽) */
  front: [-0.6, -3.2] as [number, number],
  turn: [-2.7, -6.9] as [number, number],
  pathX: [-0.9, 3.7] as [number, number],
  pathZ: -7.6,
  /** 차지하는 네모(x0, x1, z0, z1) */
  box: [-4.4, 4.3, -9.9, -4.4] as [number, number, number, number]
};

/** 전시대 10개의 자리(서 → 동, right.md 2절 표 순서) */
export const SLOTS: Record<StationId, Slot> = {
  // A 권리의 갈래
  'right-what': { id: 'right-what', pos: [-13.8, -6.4], r: 2.1, yaw: N, zone: 'A', plinth: 'box' },
  'right-types': { id: 'right-types', pos: [-10.8, 6.4], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'right-copy': { id: 'right-copy', pos: [-7.8, -6.4], r: 2.0, yaw: N, zone: 'A', plinth: 'box' },
  // B 가려내고 놓아 봐요(★ 북쪽 출원 창구)
  'right-star': { id: 'right-star', pos: STAR.front, r: 4.2, yaw: N, zone: 'B', plinth: 'wall' },
  'right-period': { id: 'right-period', pos: [-1.4, 6.5], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'right-need': { id: 'right-need', pos: [4.6, 6.5], r: 2.2, yaw: S, zone: 'B', plinth: 'box' },
  // C 찾고 지켜요
  'right-find': { id: 'right-find', pos: [10.8, -6.4], r: 2.0, yaw: N, zone: 'C', plinth: 'box' },
  'right-day': { id: 'right-day', pos: [12.9, 6.4], r: 2.1, yaw: S, zone: 'C', plinth: 'box' },
  'right-respect': { id: 'right-respect', pos: [15.6, -6.4], r: 2.0, yaw: N, zone: 'C', plinth: 'box' },
  'right-quiz': { id: 'right-quiz', pos: [17.6, 6.0], r: 1.3, yaw: S, zone: 'C', plinth: 'round' }
};

/** 전시대 수(registry 의 right stations 와 같아야 한다) */
export const STATION_COUNT = 10;

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
