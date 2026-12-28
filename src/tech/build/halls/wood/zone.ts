// 나무 집의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 60 m × 깊이(z) 24 m, 높이 7 m(서까래가 보이는 천장 — 묶음 'wd:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(아치와 돔의 관) = 서쪽 벽 가운데, 다음 관(철과 콘크리트의 관) = 동쪽 벽 가운데. 닫혀 있으면 로비로 간다.
// 구역(서 → 동, docs/tech-text/build/wood.md 1절 차례):
//   들어가는 곳                         x −30 ~ −26.4
//   A 구들로 방바닥을 데워요            x −26.4 ~ −13.6   화덕에서 구들까지 · 뜯어 보기 · 불길과 연기 길 · 앉아 지내는 방
//   B 기둥과 보로 지붕을 받쳐요         x −13.6 ~ 0.4     뼈대 · 공포 · 처마 · 기와
//   C 거중기로 돌을 들어요              x 0.4 ~ 17.4      실마리 · 줄 걸기 · ★ 돌 들기 · 화성의 연장
//   D 그때 → 지금                       x 17.4 ~ 30       견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 28.4 이고 |z| < 5), ★ 마당 x 7.9 ~ 15.1 · z −11.6 ~ −7.2.

export const ROOM_W = 60;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26.4;
export const X_B = -13.6;
export const X_C = 0.4;
export const X_D = 17.4;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 거중기 마당 */
export const YARD_X = 11.5;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'wood-gudeul-why'
  | 'wood-gudeul-build'
  | 'wood-gudeul-game'
  | 'wood-gudeul-now'
  | 'wood-frame'
  | 'wood-gongpo'
  | 'wood-eaves'
  | 'wood-roof'
  | 'wood-geojung-why'
  | 'wood-geojung-build'
  | 'wood-geojung-game'
  | 'wood-hwaseong'
  | 'wood-compare'
  | 'wood-quiz';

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
  'wood-gudeul-why': { id: 'wood-gudeul-why', pos: [-22.9, -6.8], half: [1.75, 0.65], h: 0.65, yaw: N, zone: 'A' },
  'wood-gudeul-game': { id: 'wood-gudeul-game', pos: [-16.9, -6.8], half: [1.75, 0.65], h: 0.65, yaw: N, zone: 'A' },
  'wood-gudeul-build': { id: 'wood-gudeul-build', pos: [-22.0, 6.6], half: [1.75, 0.65], h: 0.65, yaw: S, zone: 'A' },
  'wood-gudeul-now': { id: 'wood-gudeul-now', pos: [-16.2, 6.6], half: [1.45, 0.65], h: 0.65, yaw: S, zone: 'A' },
  'wood-frame': { id: 'wood-frame', pos: [-9.8, -6.8], half: [1.6, 0.9], h: 0.55, yaw: N, zone: 'B' },
  'wood-eaves': { id: 'wood-eaves', pos: [-3.2, -6.8], half: [1.6, 0.65], h: 0.65, yaw: N, zone: 'B' },
  'wood-gongpo': { id: 'wood-gongpo', pos: [-9.2, 6.6], half: [1.5, 0.7], h: 0.65, yaw: S, zone: 'B' },
  'wood-roof': { id: 'wood-roof', pos: [-3.0, 6.6], half: [1.45, 0.75], h: 0.65, yaw: S, zone: 'B' },
  'wood-geojung-why': { id: 'wood-geojung-why', pos: [4.0, -6.8], half: [1.5, 0.65], h: 0.65, yaw: N, zone: 'C' },
  'wood-geojung-build': { id: 'wood-geojung-build', pos: [5.2, 6.6], half: [1.5, 0.7], h: 0.55, yaw: S, zone: 'C' },
  'wood-geojung-game': { id: 'wood-geojung-game', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'C' },
  'wood-hwaseong': { id: 'wood-hwaseong', pos: [12.4, 6.6], half: [1.75, 0.7], h: 0.6, yaw: S, zone: 'C' },
  'wood-compare': { id: 'wood-compare', pos: [22.6, -6.8], half: [1.65, 0.7], h: 0.65, yaw: N, zone: 'D' },
  'wood-quiz': { id: 'wood-quiz', pos: [23.6, 6.6], half: [0.85, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 wood stations 와 같아야 한다) */
export const STATION_COUNT = 14;
