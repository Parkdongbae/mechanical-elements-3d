// 문제 해결의 관 구역 공통 꼴 — 주인(index·room·common·data·bridge/·d/quiz.ts)과 구역 작업자(a/·b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 52 m × 깊이(z) 22 m, 벽 높이 6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 여섯 걸음의 길은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 서쪽 벽 가운데 = 앞 관(표준과 적정 기술의 관, 닫혀 있으면 로비), 동쪽 벽 가운데 = 박물관 로비(문제 해결의 관이 마지막 관).
// 겉모습: 기술 교실·만들기 작업실 — 아래는 나무 징두리 판, 위는 옅은 크림 벽, 북쪽 벽에 초록 칠판, 남쪽 벽에 창, 벽 곳곳에 구멍 판(공구 걸이),
//   천장은 흰 판과 형광등 줄, 바닥은 옅은 회색 타일 위 구역색 테두리와 가운데 「여섯 걸음」 발자국 길.
// 구역(서 → 동, docs/tech-text/soc/solve.md):
//   들어가는 곳                    x −26 ~ −22  (주인: 입구 패널)
//   A 문제를 알아내요              x −22 ~ −10  (작업자 a/)
//   B 생각을 넓히고 좁혀요          x −10 ~ 2    (작업자 b/)
//   C 그리고 만들고 돌아봐요        x 2 ~ 19     (작업자 c/ + 주인 ★ bridge/ — 북쪽 벽 시험실)
//   D 생각해 보기와 퀴즈            x 19 ~ 26    (작업자 d/, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(바닥 발자국 길) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.85 언저리, z 8.4 ~ 10.6(남쪽, 서쪽을 보는 판).
//   - 벽에서 0.9 m 안쪽(|z| > 10.1)과 문 앞(|x| > 24.4 이고 |z| < 3): 벽 꾸밈·칠판·패널·소품(주인).
//   - 천장 y 4.8 위(형광등 줄).
//   - ★ 시험실(북쪽 벽 앞) x 9.4 ~ 15.6, z −11 ~ −7.6. 앞(z −7.6 ~ −5.4)은 들어가는 자리.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 22;
export const ROOM_H = 6;
/** 구역 경계(x) */
export const X_START = -26;
export const X_A = -22;
export const X_B = -10;
export const X_C = 2;
export const X_D = 19;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 시험실 가운데 x·너비·앞면 z */
export const LAB_X = 12.5;
export const LAB_W = 6.2;
export const LAB_FRONT = -7.6;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'solve-flow'
  | 'solve-find'
  | 'solve-diverge'
  | 'solve-converge'
  | 'solve-draw'
  | 'solve-make'
  | 'solve-judge'
  | 'solve-bridge'
  | 'solve-think'
  | 'solve-quiz';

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

/** 전시대 10개의 자리(서 → 동, solve.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 문제를 알아내요(작업자 a/)
  'solve-flow': { id: 'solve-flow', pos: [-17.6, -6.4], r: 2.6, yaw: N, zone: 'A', owner: 'worker', plinth: 'box' },
  'solve-find': { id: 'solve-find', pos: [-14.4, 6.4], r: 2.4, yaw: S, zone: 'A', owner: 'worker', plinth: 'box' },
  // B 생각을 넓히고 좁혀요(작업자 b/)
  'solve-diverge': { id: 'solve-diverge', pos: [-5.6, -6.4], r: 2.4, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'solve-converge': { id: 'solve-converge', pos: [-2.2, 6.4], r: 2.4, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 그리고 만들고 돌아봐요(작업자 c/ + ★ 주인)
  'solve-draw': { id: 'solve-draw', pos: [5.6, -6.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'solve-make': { id: 'solve-make', pos: [6.8, 6.4], r: 2.3, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'solve-judge': { id: 'solve-judge', pos: [13.6, 6.4], r: 2.4, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // ★ 시험실(북쪽 벽 앞, 앞면 z −7.6). pos = 들어가는 자리
  'solve-bridge': { id: 'solve-bridge', pos: [LAB_X, -6.2], r: 3.3, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  // D 생각해 보기와 퀴즈(작업자 d/, 퀴즈는 주인)
  'solve-think': { id: 'solve-think', pos: [22.0, -6.4], r: 2.2, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'solve-quiz': { id: 'solve-quiz', pos: [22.4, 6.2], r: 1.3, yaw: S, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 solve stations 와 같아야 한다) */
export const STATION_COUNT = 10;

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
