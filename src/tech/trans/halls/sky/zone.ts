// 하늘의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·wing/)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 8.4 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(자동차의 관) 문 = 서쪽 벽 가운데, 다음 관(우주의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 격납고 — 아래는 골진 금속 벽, 위는 높은 창 띠, 천장에 둥근 지붕 뼈대(강철 아치)와 매달린 열기구·글라이더·두 겹 날개 비행기 모형,
//         바닥 가운데로 활주로(흰 가운데 점선·문턱 줄·가장자리 등), 동남쪽 끝에 바람 자루.
// 구역(서 → 동, docs/tech-text/trans/sky.md 1절) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째 … 구역):
//   들어가는 곳                x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 공기보다 가벼운 풍선      x −26 ~ −13  (주인 a/) — x = −26 바닥에 「1783」 띠
//   B 날개로 나는 길            x −13 ~ 1    (작업자 b/) — x = −13 바닥에 「1891」 띠
//   C 나는 힘과 조종            x 1 ~ 12     (★ 주인 wing/ + 작업자 c/) — x = 1 바닥에 「1902」 띠, 북쪽 벽에 ★ 바람 굴 시험실
//   D 더 멀리 더 빠르게         x 12 ~ 30    (작업자 d/) — x = 12 바닥에 「1922」 띠, 견줌·퀴즈 포함
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(활주로: 가운데 점선·화살표·가장자리 등) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 금속 벽·벽 패널·소품(주인).
//   - 천장 y 5.0 위(아치 뼈대·매단 모형·구역 표지).
//   - ★ 바람 굴 시험실(북쪽 벽 앞) x 2.8 ~ 9.2, z −13 ~ −7.9. 앞(z −7.9 ~ −5.6)은 들어가는 자리.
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
export const ROOM_H = 8.4;
/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26;
export const X_B = -13;
export const X_C = 1;
export const X_D = 12;
export const X_END = 30;
/** 가운데 통로(활주로) 반폭(z) */
export const AISLE = 2.4;
/** ★ 바람 굴 시험실 가운데 x 와 앞면 z, 폭 */
export const BOOTH_X = 6.0;
export const BOOTH_FRONT = -7.9;
export const BOOTH_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'sky-balloon'
  | 'sky-balloon-lift'
  | 'sky-glider'
  | 'sky-wright-tunnel'
  | 'sky-wright-flyer'
  | 'sky-wing-test'
  | 'sky-control'
  | 'sky-engine'
  | 'sky-helicopter'
  | 'sky-airliner'
  | 'sky-airport'
  | 'sky-korea'
  | 'sky-compare'
  | 'sky-quiz';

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

/** 전시대 14개의 자리(서 → 동, sky.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 공기보다 가벼운 풍선(주인)
  'sky-balloon': { id: 'sky-balloon', pos: [-21.4, -7.4], r: 2.2, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'sky-balloon-lift': { id: 'sky-balloon-lift', pos: [-18.0, 7.2], r: 2.2, yaw: S, zone: 'A', owner: 'main', plinth: 'round' },
  // B 날개로 나는 길(작업자 b/)
  'sky-glider': { id: 'sky-glider', pos: [-9.6, -7.4], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'sky-wright-tunnel': { id: 'sky-wright-tunnel', pos: [-6.4, 7.4], r: 2.2, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'sky-wright-flyer': { id: 'sky-wright-flyer', pos: [-3.0, -7.6], r: 2.3, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 나는 힘과 조종 — ★ 바람 굴 시험실(북쪽 벽 앞, 앞면 z −7.9, 주인 wing/). pos = 들어가는 자리
  'sky-wing-test': { id: 'sky-wing-test', pos: [BOOTH_X, -6.4], r: 3.4, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  'sky-control': { id: 'sky-control', pos: [6.6, 7.4], r: 2.2, yaw: S, zone: 'C', owner: 'worker', plinth: 'round' },
  // D 더 멀리 더 빠르게(작업자 d/)
  'sky-engine': { id: 'sky-engine', pos: [14.8, -7.4], r: 2.1, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'sky-helicopter': { id: 'sky-helicopter', pos: [15.2, 7.4], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'round' },
  'sky-airliner': { id: 'sky-airliner', pos: [19.6, -7.4], r: 2.1, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'sky-airport': { id: 'sky-airport', pos: [24.2, -7.6], r: 2.0, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'sky-korea': { id: 'sky-korea', pos: [20.0, 7.4], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'sky-compare': { id: 'sky-compare', pos: [24.8, 7.6], r: 2.0, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'sky-quiz': { id: 'sky-quiz', pos: [27.9, -7.0], r: 1.1, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' }
};

/** 전시대 수(registry 의 sky stations 와 같아야 한다) */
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
