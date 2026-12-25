// 기계와 공장의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·lathe/)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 벽 높이 7.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(장인의 관) 문 = 서쪽 벽 가운데, 다음 관(대량 생산의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 옛 방직 공장·기계 공방 — 붉은 벽돌 벽과 무쇠 기둥, 나무 바닥, 톱니 지붕 창, 천장을 가로지르는 긴 축과 풀리에서 기계마다 벨트가 내려온다.
// 구역(서 → 동, docs/tech-text/manu/machine.md) — 판정(_rulings.md)대로 바닥 띠에는 연도 없이 주제만 쓴다:
//   들어가는 곳                 x −30 ~ −26  (주인: 입구 패널)
//   A 실을 여러 가닥 자아요      x −26 ~ −8   (주인 a/)
//   B 공장을 돌리는 힘          x −8 ~ 2     (작업자 b/) — 남쪽 벽 앞 수차(주인 소품)
//   C 정밀하게 깎고 맞춰요       x 2 ~ 19     (작업자 c/ + 주인 ★ lathe/ — 북쪽 벽 공작실)
//   D 우리 땅과 견줌            x 19 ~ 30    (작업자 d/, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(나무 바닥 위 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽돌 벽·무쇠 기둥·벽 패널·소품(주인).
//   - 천장 y 5.2 위(긴 축·풀리·톱니 지붕). 기계마다 내려오는 벨트는 주인이 단다(전시대 자리 위 y 2.6 이상).
//   - ★ 공작실(북쪽 벽 앞) x 7.6 ~ 14.0, z −13 ~ −7.9. 앞(z −7.9 ~ −5.6)은 들어가는 자리.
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
export const X_B = -8;
export const X_C = 2;
export const X_D = 19;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 천장 긴 축(라인 샤프트) 높이와 z(북·남 두 줄) */
export const SHAFT_Y = 5.35;
export const SHAFT_Z = 7.4;
/** ★ 공작실 가운데 x 와 앞면 z */
export const SHOP_X = 10.8;
export const SHOP_FRONT = -7.9;
export const SHOP_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'machine-spin-why'
  | 'machine-jenny'
  | 'machine-waterframe'
  | 'machine-cromford'
  | 'machine-shaft'
  | 'machine-belt'
  | 'machine-moudslay'
  | 'machine-interchange'
  | 'machine-measure'
  | 'machine-lathe-game'
  | 'machine-screw-standard'
  | 'machine-korea'
  | 'machine-compare'
  | 'machine-quiz';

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

/** 전시대 14개의 자리(서 → 동, machine.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 실을 여러 가닥 자아요(주인)
  'machine-spin-why': { id: 'machine-spin-why', pos: [-22.4, -7.4], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'machine-jenny': { id: 'machine-jenny', pos: [-19.0, 7.3], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  'machine-waterframe': { id: 'machine-waterframe', pos: [-15.4, -7.4], r: 2.3, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'machine-cromford': { id: 'machine-cromford', pos: [-11.6, 7.4], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  // B 공장을 돌리는 힘(작업자 b/)
  'machine-shaft': { id: 'machine-shaft', pos: [-4.4, -7.4], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'machine-belt': { id: 'machine-belt', pos: [-0.9, 7.4], r: 2.1, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 정밀하게 깎고 맞춰요(작업자 c/ + ★ 주인)
  'machine-moudslay': { id: 'machine-moudslay', pos: [5.4, 7.4], r: 2.2, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'machine-interchange': { id: 'machine-interchange', pos: [5.0, -7.4], r: 2.0, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'machine-measure': { id: 'machine-measure', pos: [10.6, 7.4], r: 2.1, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // ★ 공작실(북쪽 벽 앞, 앞면 z −7.9). pos = 들어가는 자리
  'machine-lathe-game': { id: 'machine-lathe-game', pos: [SHOP_X, -6.4], r: 3.4, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  'machine-screw-standard': { id: 'machine-screw-standard', pos: [16.4, -7.4], r: 2.0, yaw: N, zone: 'C', owner: 'worker', plinth: 'round' },
  // D 우리 땅과 견줌(작업자 d/)
  'machine-korea': { id: 'machine-korea', pos: [22.2, -7.4], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'machine-compare': { id: 'machine-compare', pos: [23.2, 7.6], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'machine-quiz': { id: 'machine-quiz', pos: [27.2, -6.6], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 machine stations 와 같아야 한다) */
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
