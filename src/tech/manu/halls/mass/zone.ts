// 대량 생산의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·line/·d/quiz.ts)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 벽 높이 7.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(기계와 공장의 관) 문 = 서쪽 벽 가운데, 다음 관(반도체와 자동화의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 흐름 작업 공장 — 회색 강판 벽과 철골 기둥, 콘크리트 바닥(노란 통로 선), 톱니 지붕 창. 천장 아래로 걸이 컨베이어(사슬로 도는 고리 줄)가
//   서쪽 끝에서 동쪽 끝까지 방을 가로지르며 한 바퀴 돈다(동쪽 끝 구동 바퀴와 전동기가 사슬을 끈다). 걸이에 차 몸체가 매달려 흘러간다.
// 구역(서 → 동, docs/tech-text/manu/mass.md):
//   들어가는 곳                    x −30 ~ −26  (주인: 입구 패널 — 문 정면이 아니라 남쪽으로 비켜 둔다)
//   A 선철에서 강철로               x −26 ~ −9   (주인 a/)
//   B 쇠와 플라스틱을 모양 지어요    x −9 ~ 2     (작업자 b/)
//   C 흐름으로 많이 만들어요         x 2 ~ 19     (작업자 c/ + 주인 ★ line/ — 북쪽 벽 앞 조립 작업장)
//   D 우리 땅의 제철소와 견줌        x 19 ~ 30    (작업자 d/, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(콘크리트 위 노란 선과 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽·기둥·벽 패널·소품(주인).
//   - 천장 y 3.2 위, 통로 위 z −1.6 ~ 1.6: 걸이 컨베이어(레일 y 4.6, 걸린 차 몸체 아랫면 y 3.3 이상). 동쪽 끝 구동 바퀴 [27.2, 0].
//   - ★ 조립 작업장(북쪽 벽 앞) x 7.4 ~ 13.8, z −13 ~ −7.9. 앞(z −7.9 ~ −5.6)은 들어가는 자리.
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
export const X_B = -9;
export const X_C = 2;
export const X_D = 19;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 걸이 컨베이어: 레일 높이, 두 줄의 z(± LOOP_Z), 서·동 끝 돌아가는 곳 x */
export const LOOP_Y = 4.6;
export const LOOP_Z = 1.05;
export const LOOP_X0 = -25.2;
export const LOOP_X1 = 27.2;
/** ★ 조립 작업장 가운데 x 와 앞면 z, 너비 */
export const SHOP_X = 10.6;
export const SHOP_FRONT = -7.9;
export const SHOP_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'mass-steel-why'
  | 'mass-bessemer'
  | 'mass-bessemer-blow'
  | 'mass-steel-after'
  | 'mass-shape'
  | 'mass-weld'
  | 'mass-plastic'
  | 'mass-line-why'
  | 'mass-line-build'
  | 'mass-line-game'
  | 'mass-quality'
  | 'mass-korea-steel'
  | 'mass-compare'
  | 'mass-quiz';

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

/** 전시대 14개의 자리(서 → 동, mass.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 선철에서 강철로(주인)
  'mass-steel-why': { id: 'mass-steel-why', pos: [-22.4, -7.4], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'mass-bessemer': { id: 'mass-bessemer', pos: [-19.2, 7.4], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  'mass-bessemer-blow': { id: 'mass-bessemer-blow', pos: [-15.6, -7.4], r: 2.3, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'mass-steel-after': { id: 'mass-steel-after', pos: [-12.2, 7.4], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  // B 쇠와 플라스틱을 모양 지어요(작업자 b/)
  'mass-shape': { id: 'mass-shape', pos: [-6.0, -7.4], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'mass-weld': { id: 'mass-weld', pos: [-3.4, 7.4], r: 2.1, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'mass-plastic': { id: 'mass-plastic', pos: [-0.9, -7.4], r: 2.0, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 흐름으로 많이 만들어요(작업자 c/ + ★ 주인)
  'mass-line-why': { id: 'mass-line-why', pos: [4.6, -7.4], r: 2.0, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'mass-line-build': { id: 'mass-line-build', pos: [8.6, 7.4], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // ★ 조립 작업장(북쪽 벽 앞, 앞면 z −7.9). pos = 들어가는 자리
  'mass-line-game': { id: 'mass-line-game', pos: [SHOP_X, -6.4], r: 3.4, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  'mass-quality': { id: 'mass-quality', pos: [16.4, -7.4], r: 2.0, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 우리 땅의 제철소와 견줌(작업자 d/)
  'mass-korea-steel': { id: 'mass-korea-steel', pos: [22.4, -7.4], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'mass-compare': { id: 'mass-compare', pos: [23.4, 7.6], r: 2.2, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'mass-quiz': { id: 'mass-quiz', pos: [27.2, -6.6], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 mass stations 와 같아야 한다) */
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
