// 증기와 철도의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·engine/)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 7.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(바퀴와 돛의 관) 문 = 서쪽 벽 가운데, 다음 관(자동차의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 구역(서 → 동, docs/tech-text/trans/steam.md 1절) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째 … 구역):
//   들어가는 곳            x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 탄광의 물을 퍼내요    x −26 ~ −6   (주인 a/ + ★ engine/) — x = −26 바닥에 「1698」 띠
//   B 기관이 쇠길을 달려요  x −6 ~ 12    (작업자 b/)  — x = −6 바닥에 「1801」 띠, 바닥에 실제 레일(z ≈ −3.9)이 구역을 가로지른다
//   C 바다와 우리 땅        x 12 ~ 21    (작업자 c/)  — x = 12 바닥에 「1807」 띠
//   D 철도가 바꾼 것        x 21 ~ 30    (작업자 d/)  — x = 21 바닥에 「1841」 띠, 퀴즈 포함
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(걷는 길, 바닥 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - B 구역 레일 자리 x −5.4 ~ 11.4, z −5.3 ~ −2.5(침목과 레일 두 줄, 충돌 없음) — 이 위에 물체를 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽돌 벽·무쇠 기둥·벽 패널·시대 소품(주인).
//   - 천장 y 6.0 위(무쇠 트러스·등), 벽 위쪽 y 4.8 ~ 6.0(아치 보).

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
export const X_B = -6;
export const X_C = 12;
export const X_D = 21;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** B 구역 레일(가운데 z, 두 레일 사이 반폭 — 그림 비례, 숫자는 화면에 쓰지 않는다) */
export const RAIL_Z = -3.9;
export const RAIL_HALF = 0.72;
export const RAIL_X: [number, number] = [-5.4, 11.4];
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'steam-mine-why'
  | 'steam-newcomen-build'
  | 'steam-watt-why'
  | 'steam-watt-build'
  | 'steam-engine-game'
  | 'steam-trevithick'
  | 'steam-rainhill'
  | 'steam-railway'
  | 'steam-flange'
  | 'steam-ship'
  | 'steam-korea'
  | 'steam-time'
  | 'steam-compare'
  | 'steam-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) — 이웃·통로·레일과 겹치지 않는 크기 */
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

/** 전시대 14개의 자리(서 → 동, steam.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 탄광의 물을 퍼내요(주인)
  'steam-mine-why': { id: 'steam-mine-why', pos: [-22.4, -7.2], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'steam-newcomen-build': { id: 'steam-newcomen-build', pos: [-19.8, 7.2], r: 2.1, yaw: S, zone: 'A', owner: 'main', plinth: 'round' },
  'steam-watt-why': { id: 'steam-watt-why', pos: [-14.4, 7.2], r: 2.0, yaw: S, zone: 'A', owner: 'main', plinth: 'round' },
  'steam-watt-build': { id: 'steam-watt-build', pos: [-8.8, -7.4], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'round' },
  // ★ 기관실(북쪽 벽 앞 벽돌 기관실, 앞면 z −7.9). pos = 들어가는 자리
  'steam-engine-game': { id: 'steam-engine-game', pos: [-14.6, -6.4], r: 3.4, yaw: N, zone: 'A', owner: 'main', plinth: 'wall' },
  // B 기관이 쇠길을 달려요(작업자 b/) — 북쪽 줄은 레일 너머(z −8 쯤)
  'steam-trevithick': { id: 'steam-trevithick', pos: [-2.4, -8.3], r: 2.0, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'steam-rainhill': { id: 'steam-rainhill', pos: [4.6, -8.3], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'steam-railway': { id: 'steam-railway', pos: [0.6, 7.2], r: 2.1, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'steam-flange': { id: 'steam-flange', pos: [7.6, 7.2], r: 2.0, yaw: S, zone: 'B', owner: 'worker', plinth: 'round' },
  // C 바다와 우리 땅(작업자 c/)
  'steam-ship': { id: 'steam-ship', pos: [16.2, -7.4], r: 2.3, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'steam-korea': { id: 'steam-korea', pos: [16.8, 7.2], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 철도가 바꾼 것(작업자 d/)
  'steam-time': { id: 'steam-time', pos: [23.8, -7.4], r: 2.0, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' },
  'steam-compare': { id: 'steam-compare', pos: [25.0, 7.6], r: 2.0, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'steam-quiz': { id: 'steam-quiz', pos: [27.8, -6.6], r: 1.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' }
};

/** 전시대 수(registry 의 steam stations 와 같아야 한다) */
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
