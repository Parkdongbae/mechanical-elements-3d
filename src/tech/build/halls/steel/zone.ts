// 철과 콘크리트의 관 구역 공통 꼴 — 주인(index·room·common·data·beam/·d/quiz)과 구역 작업자(a/·b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 8 m(평평한 콘크리트 천장 아래 강철 I자 보 격자 — 천장 묶음 'steel:ceiling'), 가운데 [0,0].
// 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(나무 집의 관) 문 = 서쪽 벽 가운데, 다음 관(다리와 터널의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 거푸집 자국이 남은 노출 콘크리트 벽, 벽 앞 강철 H자 기둥, 천장의 I자 보, 매끈한 콘크리트 바닥, 첫째·둘째 구역 경계의 강철 문틀(걸어서 지나감),
//         소품: 시멘트 포대·철근 묶음·거푸집 판·안전 고깔.
// 구역(서 → 동, docs/tech-text/build/steel.md 1절 — 구역 띠는 연도로 시작하는 띠 글):
//   들어가는 곳                   x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 시멘트로 붙여요              x −26 ~ −11  (작업자 a/)
//   B 철근으로 당겨요              x −11 ~ 3    (★ 철근 콘크리트 보 마당은 주인 beam/, 나머지는 작업자 b/) — x = −11 에 강철 문틀
//   C 오르내리고 높이 올려요        x 3 ~ 19     (작업자 c/)
//   D 우리 땅과 견줌               x 19 ~ 30    (작업자 d/, 견줌 포함 — 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4 — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.6 ~ 경계 x + 1.4, z 9.0 ~ 11.8(남쪽, 서쪽을 보는 판).
//   - 강철 문틀의 두 기둥: x −11.4 ~ −10.6, |z| 9.6 ~ 13.
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽·벽 기둥·벽 패널·소품(주인).
//   - 천장 y 6.6 위(I자 보), 벽 기둥(북·남 벽 x = −27, −21, −15, −9, −3, 3, 9, 15, 21, 27, 벽에서 0.3 m).
//   - ★ 보 마당(북쪽 벽 앞) x −9.4 ~ −2.6, z −12.6 ~ −8.0. 앞(z −8.0 ~ −5.6)은 들어가는 자리.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 60;
export const ROOM_D = 26;
export const ROOM_H = 8.0;
/** 천장 I자 보 아랫면 높이 */
export const BEAM_Y = 6.6;
/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26;
export const X_B = -11;
export const X_C = 3;
export const X_D = 19;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 강철 문틀 자리(x)와 기둥 안쪽 면(|z|) */
export const PORTAL_X = X_B;
export const PORTAL_IN = 9.6;
/** ★ 보 마당 가운데 x 와 앞 가장자리 z, 폭 */
export const YARD_X = -6.0;
export const YARD_FRONT = -8.0;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'steel-cement-why'
  | 'steel-cement-build'
  | 'steel-mix'
  | 'steel-formwork'
  | 'steel-rebar-why'
  | 'steel-beam'
  | 'steel-truss'
  | 'steel-elevator'
  | 'steel-frame'
  | 'steel-curtain'
  | 'steel-crane'
  | 'steel-korea'
  | 'steel-compare'
  | 'steel-quiz';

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

/** 전시대 14개의 자리(서 → 동, steel.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 시멘트로 붙여요(작업자 a/)
  'steel-cement-why': { id: 'steel-cement-why', pos: [-22.6, -7.4], r: 2.2, yaw: N, zone: 'A', owner: 'worker', plinth: 'box' },
  'steel-cement-build': { id: 'steel-cement-build', pos: [-20.0, 7.4], r: 2.4, yaw: S, zone: 'A', owner: 'worker', plinth: 'box' },
  'steel-mix': { id: 'steel-mix', pos: [-17.0, -7.4], r: 2.3, yaw: N, zone: 'A', owner: 'worker', plinth: 'box' },
  'steel-formwork': { id: 'steel-formwork', pos: [-14.2, 7.4], r: 2.2, yaw: S, zone: 'A', owner: 'worker', plinth: 'box' },
  // B 철근으로 당겨요 — ★ 철근 콘크리트 보 마당(주인, 북쪽 벽 앞, 앞 가장자리 z −8.0). pos = 들어가는 자리
  'steel-rebar-why': { id: 'steel-rebar-why', pos: [-7.8, 7.4], r: 2.2, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'steel-beam': { id: 'steel-beam', pos: [YARD_X, -6.6], r: 3.4, yaw: N, zone: 'B', owner: 'main', plinth: 'wall' },
  'steel-truss': { id: 'steel-truss', pos: [-0.6, 7.4], r: 2.2, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 오르내리고 높이 올려요(작업자 c/)
  'steel-elevator': { id: 'steel-elevator', pos: [6.0, -7.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'steel-frame': { id: 'steel-frame', pos: [8.8, 7.4], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'steel-curtain': { id: 'steel-curtain', pos: [12.2, -7.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'steel-crane': { id: 'steel-crane', pos: [15.6, 7.4], r: 2.6, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 우리 땅과 견줌(작업자 d/, 퀴즈는 주인이 지어 둠)
  'steel-korea': { id: 'steel-korea', pos: [22.4, -7.4], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'steel-compare': { id: 'steel-compare', pos: [24.8, 7.4], r: 2.3, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'steel-quiz': { id: 'steel-quiz', pos: [27.4, -7.2], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 steel stations 와 같아야 한다) */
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
