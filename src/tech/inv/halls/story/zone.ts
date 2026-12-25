// 발명 이야기의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·note/·d/quiz.ts)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 56 m × 깊이(z) 24 m, 벽 높이 6.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(발명 기법의 관) 문 = 서쪽 벽 가운데, 다음 관(지식재산의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 발명 이야기를 따라 걷는 책 속 전시실 — 크림빛 종이 벽에 이야기 띠(책장 무늬), 나무 바닥 위로 굽이치는 「이야기 길」,
//   천장에 매단 전구 꼴 등, 벽마다 실물 사진 액자, 구역 끝마다 서 있는 책 꼴 입구 판.
// 구역(서 → 동, docs/tech-text/inv/story.md 1절 — 넷째 구역은 C 를 나눠 「우리 생활 속 발명」과 퀴즈로):
//   들어가는 곳                    x −28 ~ −24  (주인: 입구 패널)
//   A 우리 땅의 오래된 발명         x −24 ~ −14  (주인 a/)
//   B 옷과 책상과 부엌과 방의 발명   x −14 ~ 3    (작업자 b/)
//   C 쓸모가 늦게 열린 발명         x 3 ~ 19     (작업자 c/ + 주인 ★ note/ — 북쪽 벽 앞 이야기 길 모형)
//   D 우리 생활 속 발명             x 19 ~ 28    (작업자 d/, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(바닥의 「이야기 길」과 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 판 자리: 경계 x + 0.85 언저리, z 8.9 ~ 11.6(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 11.0)과 문 앞(|x| > 26.4 이고 |z| < 3): 벽 사진 액자·벽 패널·책장 소품(주인).
//   - 천장 y 4.6 위(매단 전구 꼴 등·보).
//   - ★ 이야기 길 모형(북쪽) x 9.4 ~ 17.0, z −9.4 ~ −5.0. 앞(z −5.0 ~ −3.0)은 보는 자리.
//   - 이미 놓인 소품(README.md 표).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 6.5;
/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24;
export const X_B = -14;
export const X_C = 3;
export const X_D = 19;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'story-type'
  | 'story-rain'
  | 'story-small'
  | 'story-zipper'
  | 'story-can'
  | 'story-bulb'
  | 'story-straw'
  | 'story-velcro'
  | 'story-note'
  | 'story-life'
  | 'story-quiz';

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
  /** 받침 꼴(껍데기 전시대가 쓰는 받침 — 작업자는 바꿔도 된다). wide = ★ 이야기 길 모형의 낮은 넓은 단 */
  plinth: 'round' | 'box' | 'wide';
}

const N = 0; // 북쪽 줄 → 남쪽(통로)을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽(통로)을 봄

/** 전시대 11개의 자리(서 → 동, story.md 2절 표 순서 — 북·남을 번갈아 걷는다). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 우리 땅의 오래된 발명(주인)
  'story-type': { id: 'story-type', pos: [-20.6, -6.6], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'story-rain': { id: 'story-rain', pos: [-17.2, 6.6], r: 2.1, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  // B 옷과 책상과 부엌과 방의 발명(작업자 b/)
  'story-small': { id: 'story-small', pos: [-10.8, -6.6], r: 2.1, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'story-zipper': { id: 'story-zipper', pos: [-7.2, 6.6], r: 2.1, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'story-can': { id: 'story-can', pos: [-3.4, -6.6], r: 2.0, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  'story-bulb': { id: 'story-bulb', pos: [0.0, 6.6], r: 2.0, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 쓸모가 늦게 열린 발명(작업자 c/ + ★ 주인 note/)
  'story-straw': { id: 'story-straw', pos: [6.0, -6.6], r: 2.0, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'story-velcro': { id: 'story-velcro', pos: [9.0, 6.6], r: 2.1, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // ★ 이야기 길 모형(북쪽, 낮은 넓은 단 6.8 × 3.6 m). pos = 모형 가운데
  'story-note': { id: 'story-note', pos: [13.2, -7.2], r: 3.8, yaw: N, zone: 'C', owner: 'main', plinth: 'wide' },
  // D 우리 생활 속 발명(작업자 d/, 퀴즈는 주인)
  'story-life': { id: 'story-life', pos: [22.6, 6.6], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'story-quiz': { id: 'story-quiz', pos: [24.4, -6.4], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 story stations 와 같아야 한다) */
export const STATION_COUNT = 11;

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
