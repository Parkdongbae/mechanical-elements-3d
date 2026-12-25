// 표준과 적정 기술의 관 구역 공통 꼴 — 주인(index·room·common·data·village/·d/quiz.ts)과 전시대 작업자(a/·b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 52 m × 깊이(z) 24 m, 벽 높이 6.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(기술과 사회의 관) 문 = 서쪽 벽 가운데, 다음 관(문제 해결의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 서쪽 반(A·B)은 모눈이 그어진 밝은 「규격 시험실」(파랑·청록), 동쪽 반(C)은 흙빛 마을 마당(황토), D 는 차분한 회보라 전시실.
// 구역(서 → 동, docs/tech-text/soc/standard.md) — 바닥 띠는 연도 없이 구역 이름만 쓴다(B 1841·C 1960년대·D 1865 로 시간순이 어긋나서):
//   들어가는 곳                 x −26 ~ −22  (주인: 입구 패널)
//   A 표준이란 무엇일까요        x −22 ~ −13  (a/)
//   B 맞춰서 끼워 봐요           x −13 ~ 3    (b/)
//   C 그 마을에 맞는 기술        x 3 ~ 19     (c/ + 주인 ★ village/)
//   D 정하는 곳과 견줌           x 19 ~ 26    (d/, 퀴즈는 주인 d/quiz.ts)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4 — 물체·충돌을 두지 않는다(바닥 그림만).
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.6 ~ + 1.2, z 8.0 ~ 11.0(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 11.0)과 문 앞(|x| > 24.4 이고 |z| < 3): 벽 패널·소품(주인).
//   - 들어가는 곳 입구 패널: [−23.6, −4.6](통로 북쪽, 서쪽 문을 봄).
//   - 천장 y 5.4 위(매단 조명·천장 띠).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 6.5;
/** 구역 경계(x) */
export const X_START = -26;
export const X_A = -22;
export const X_B = -13;
export const X_C = 3;
export const X_D = 19;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'standard-what'
  | 'standard-fit'
  | 'standard-paper'
  | 'standard-move'
  | 'standard-appro'
  | 'standard-cool'
  | 'standard-carry'
  | 'standard-village'
  | 'standard-compare'
  | 'standard-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄 = 북쪽 줄, π = −z 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
  /** 만드는 사람(main = 주인, worker = 전시대 작업자) */
  owner: 'main' | 'worker';
  /** 받침 꼴(plinthFor 가 그 꼴대로 짓고 윗면 높이를 돌려준다) */
  plinth: 'round' | 'box' | 'wide' | 'wall';
}

const N = 0; // 북쪽 줄 → 남쪽(통로)을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽(통로)을 봄

/** 전시대 10개의 자리(서 → 동, standard.md 2절 표 순서). 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 표준이란 무엇일까요
  'standard-what': { id: 'standard-what', pos: [-17.4, -6.6], r: 2.4, yaw: N, zone: 'A', owner: 'worker', plinth: 'wide' },
  // B 맞춰서 끼워 봐요
  'standard-fit': { id: 'standard-fit', pos: [-9.4, 6.6], r: 2.3, yaw: S, zone: 'B', owner: 'worker', plinth: 'wide' },
  'standard-paper': { id: 'standard-paper', pos: [-5.4, -6.6], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'standard-move': { id: 'standard-move', pos: [-0.6, 6.6], r: 2.4, yaw: S, zone: 'B', owner: 'worker', plinth: 'wide' },
  // C 그 마을에 맞는 기술
  'standard-appro': { id: 'standard-appro', pos: [5.6, -6.6], r: 2.1, yaw: N, zone: 'C', owner: 'worker', plinth: 'round' },
  'standard-cool': { id: 'standard-cool', pos: [6.8, 6.6], r: 2.2, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  'standard-carry': { id: 'standard-carry', pos: [11.2, -6.6], r: 2.3, yaw: N, zone: 'C', owner: 'worker', plinth: 'wide' },
  // ★ 마을 모형 탁자(남쪽 줄, 넓은 낮은 탁자). pos = 탁자 가운데
  'standard-village': { id: 'standard-village', pos: [13.8, 7.0], r: 3.0, yaw: S, zone: 'C', owner: 'main', plinth: 'wall' },
  // D 정하는 곳과 견줌
  'standard-compare': { id: 'standard-compare', pos: [22.2, -6.6], r: 2.4, yaw: N, zone: 'D', owner: 'worker', plinth: 'wide' },
  'standard-quiz': { id: 'standard-quiz', pos: [23.0, 6.8], r: 1.3, yaw: S, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 standard stations 와 같아야 한다) */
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
