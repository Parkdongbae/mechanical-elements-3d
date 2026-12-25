// 바퀴와 돛의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·sail/·d/quiz.ts)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 7.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 「힘의 줄기」(사람·짐승 → 바람)를 따라 걷는다.
// 문: 서쪽 벽 가운데 = 박물관 로비(이 관이 첫 관), 동쪽 벽 가운데 = 증기와 철도의 관(닫혀 있으면 로비).
// 겉모습: 나무 창고와 나루 — 아래는 막돌 벽, 위는 나무 널판 벽, 나무 기둥·도리·지붕틀, 매단 등불. 바닥은 나무 마루,
//   가운데 통로는 첫째·둘째 구역에서 바퀴 자국 난 흙길, 셋째 구역에서 물결 그린 바다, 넷째 구역에서 나침반 그림으로 바뀐다.
// 구역(서 → 동, docs/tech-text/trans/wheel.md 1절) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째 … 구역):
//   들어가는 곳            x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 끌기에서 굴리기로     x −26 ~ −13  (주인 a/) — x = −26 바닥 띠 「5,000여 년 전 무렵」
//   B 우리 수레와 길        x −13 ~ −1   (작업자 b/) — x = −13 바닥 띠 「1414」
//   C 돛배                 x −1 ~ 18    (작업자 c/ + ★ 주인 sail/) — x = −1 바닥 띠 「기원전 6,000년 무렵」, 북쪽 벽 앞에 ★ 바다 마당
//   D 길 찾기와 견줌        x 18 ~ 30    (작업자 d/, 퀴즈는 주인 d/quiz.ts) — x = 18 바닥 띠 「12세기」
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(흙길·바다·나침반 바닥 그림) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽·나무 기둥·벽 패널·소품(주인).
//   - 천장 y 6.0 위(지붕틀·등불).
//   - ★ 바다 마당(북쪽 벽 앞) x 6.4 ~ 12.8, z −13 ~ −8.0. 앞(z −8.0 ~ −5.6)은 들어가는 자리.
//   - 이미 놓인 소품(README.md 표).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 60;
export const ROOM_D = 26;
export const ROOM_H = 7.5;
/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26;
export const X_B = -13;
export const X_C = -1;
export const X_D = 18;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 바다 마당 가운데 x, 앞면 z, 너비 */
export const POOL_X = 9.6;
export const POOL_FRONT = -8.0;
export const POOL_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'wheel-drag-roll'
  | 'wheel-oldest'
  | 'wheel-axle'
  | 'wheel-korea-cart'
  | 'wheel-road-layers'
  | 'wheel-station'
  | 'wheel-boat-why'
  | 'wheel-sail-how'
  | 'wheel-sail-game'
  | 'wheel-panokseon'
  | 'wheel-joun'
  | 'wheel-navigate'
  | 'wheel-compare'
  | 'wheel-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄 = 북쪽 줄, π = −z 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
  /** 만드는 사람(main = 주인, worker = 구역 작업자) */
  owner: 'main' | 'worker';
  /** 받침 꼴(껍데기 전시대가 쓰는 받침 — 작업자는 바꿔도 된다) */
  plinth: 'round' | 'box' | 'wall';
}

const N = 0; // 북쪽 줄 → 남쪽(통로)을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽(통로)을 봄

/** 전시대 14개의 자리(서 → 동, wheel.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 끌기에서 굴리기로(주인)
  'wheel-drag-roll': { id: 'wheel-drag-roll', pos: [-21.8, -7.3], r: 2.3, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'wheel-oldest': { id: 'wheel-oldest', pos: [-20.6, 7.2], r: 2.1, yaw: S, zone: 'A', owner: 'main', plinth: 'round' },
  'wheel-axle': { id: 'wheel-axle', pos: [-16.2, -7.3], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  // B 우리 수레와 길(작업자 b/)
  'wheel-korea-cart': { id: 'wheel-korea-cart', pos: [-9.4, 7.3], r: 2.3, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'wheel-road-layers': { id: 'wheel-road-layers', pos: [-9.2, -7.4], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'wheel-station': { id: 'wheel-station', pos: [-4.4, 7.3], r: 2.1, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 돛배(작업자 c/ + ★ 주인 sail/)
  'wheel-boat-why': { id: 'wheel-boat-why', pos: [2.2, -7.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'wheel-sail-how': { id: 'wheel-sail-how', pos: [3.8, 7.3], r: 2.1, yaw: S, zone: 'C', owner: 'worker', plinth: 'round' },
  // ★ 바다 마당(북쪽 벽 앞, 앞면 z −8.0). pos = 들어가는 자리
  'wheel-sail-game': { id: 'wheel-sail-game', pos: [POOL_X, -6.5], r: 3.4, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  'wheel-panokseon': { id: 'wheel-panokseon', pos: [10.2, 7.4], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'wheel-joun': { id: 'wheel-joun', pos: [15.4, -7.4], r: 2.1, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 길 찾기와 견줌(작업자 d/, 퀴즈는 주인)
  'wheel-navigate': { id: 'wheel-navigate', pos: [21.8, 7.3], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'round' },
  'wheel-compare': { id: 'wheel-compare', pos: [22.4, -7.4], r: 2.2, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'wheel-quiz': { id: 'wheel-quiz', pos: [26.8, 6.8], r: 1.3, yaw: S, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 wheel stations 와 같아야 한다) */
export const STATION_COUNT = 14;

/** 구역마다 쓸 수 있는 x 범위(띠 자리 뺌) */
export const ZONE_X: Record<ZoneKey, [number, number]> = {
  A: [X_A + 0.7, X_B - 0.7],
  B: [X_B + 0.7, X_C - 0.7],
  C: [X_C + 0.7, X_D - 0.7],
  D: [X_D + 0.7, X_END - 1.6]
};

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
