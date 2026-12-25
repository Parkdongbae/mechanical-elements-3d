// 자동차의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·stroke/)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 7.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(증기와 철도의 관) 문 = 서쪽 벽 가운데, 다음 관(하늘의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 정비소·시험장 — 블록 벽과 강철 기둥, 천장 철골과 긴 형광등, 바닥은 차선을 칠한 시험 주행로(가운데 통로)와 주차 칸 선.
// 구역(서 → 동, docs/tech-text/trans/car.md 1절) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째 … 구역):
//   들어가는 곳                x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 기관에 불이 붙어요        x −26 ~ −9   (주인 a/ + ★ stroke/) — x = −26 바닥에 「1859」 띠, 북쪽 벽에 ★ 엔진 시험실
//   B 달리는 차                x −9 ~ 6     (작업자 b/) — x = −9 바닥에 「1885」 띠
//   C 다루고 멈추고 지켜요      x 6 ~ 17     (작업자 c/) — x = 6 바닥에 「1893」 띠
//   D 우리나라의 길과 차        x 17 ~ 30    (작업자 d/) — x = 17 바닥에 「1903」 띠, 견줌·퀴즈 포함
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(시험 주행로: 차선·화살표·건널목 그림) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 블록 벽·강철 기둥·벽 패널·소품(주인).
//   - 천장 y 6.0 위(철골·형광등).
//   - ★ 엔진 시험실(북쪽 벽 앞) x −17.2 ~ −10.8, z −13 ~ −7.9. 앞(z −7.9 ~ −5.6)은 들어가는 자리.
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
export const X_C = 6;
export const X_D = 17;
export const X_END = 30;
/** 가운데 통로(시험 주행로) 반폭(z) */
export const AISLE = 2.4;
/** ★ 엔진 시험실 가운데 x 와 앞면 z */
export const BOOTH_X = -14.0;
export const BOOTH_FRONT = -7.9;
export const BOOTH_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'car-engine-history'
  | 'car-engine-model'
  | 'car-four-stroke'
  | 'car-benz'
  | 'car-chassis'
  | 'car-gear'
  | 'car-differential'
  | 'car-steer-brake'
  | 'car-diesel'
  | 'car-safety'
  | 'car-korea'
  | 'car-road'
  | 'car-compare'
  | 'car-quiz';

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

/** 전시대 14개의 자리(서 → 동, car.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 기관에 불이 붙어요(주인)
  'car-engine-history': { id: 'car-engine-history', pos: [-22.0, -7.4], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'car-engine-model': { id: 'car-engine-model', pos: [-19.6, 7.2], r: 2.1, yaw: S, zone: 'A', owner: 'main', plinth: 'round' },
  // ★ 엔진 시험실(북쪽 벽 앞, 앞면 z −7.9). pos = 들어가는 자리
  'car-four-stroke': { id: 'car-four-stroke', pos: [BOOTH_X, -6.4], r: 3.4, yaw: N, zone: 'A', owner: 'main', plinth: 'wall' },
  // B 달리는 차(작업자 b/)
  'car-benz': { id: 'car-benz', pos: [-5.4, -7.6], r: 2.3, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'car-chassis': { id: 'car-chassis', pos: [-4.4, 7.4], r: 2.2, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'car-gear': { id: 'car-gear', pos: [1.8, -7.4], r: 2.0, yaw: N, zone: 'B', owner: 'worker', plinth: 'round' },
  'car-differential': { id: 'car-differential', pos: [2.6, 7.4], r: 2.0, yaw: S, zone: 'B', owner: 'worker', plinth: 'round' },
  // C 다루고 멈추고 지켜요(작업자 c/)
  'car-steer-brake': { id: 'car-steer-brake', pos: [9.2, -7.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'car-diesel': { id: 'car-diesel', pos: [11.4, 7.4], r: 2.0, yaw: S, zone: 'C', owner: 'worker', plinth: 'round' },
  'car-safety': { id: 'car-safety', pos: [14.2, -7.4], r: 2.1, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 우리나라의 길과 차(작업자 d/)
  'car-korea': { id: 'car-korea', pos: [21.2, 7.4], r: 2.3, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'car-road': { id: 'car-road', pos: [21.6, -7.4], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'car-compare': { id: 'car-compare', pos: [26.0, 7.6], r: 2.0, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'car-quiz': { id: 'car-quiz', pos: [27.4, -6.6], r: 1.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' }
};

/** 전시대 수(registry 의 car stations 와 같아야 한다) */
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
