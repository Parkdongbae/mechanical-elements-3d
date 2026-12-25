// 기술이란 관 구역 공통 꼴 — 주인(index·room·common·data·sort/·c/quiz.ts)과 전시대 작업자(a/·b/·c/)가 같은 모양을 쓴다.
// 방: 폭(x) 40 m × 깊이(z) 22 m, 벽 높이 6.5 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 서쪽 벽 가운데 = 박물관 로비(이 관이 첫째 관), 동쪽 벽 가운데 = 기술과 사회의 관(닫혀 있으면 로비).
// 겉모습: 「사람이 만든 것」의 전시실 — 흙빛 타일 바닥, 아래는 토기빛 벽 띠·위는 밝은 회벽, 나무 천장 보, 벽 위쪽을 두르는
//   「돌 도구 → 토기 → 바퀴 → 등잔 → 전구 → 카메라 → 손전화」 그림 띠(인공물 줄). 구역 B 바닥은 「왜 그럴까(파랑) / 어떻게 만들까(주황)」 두 갈래 길,
//   구역 C 남쪽에는 좋은 영향·나쁜 영향 두 전시대가 함께 쓰는 큰 영향 저울이 선다.
// 구역(서 → 동, docs/tech-text/soc/meaning.md):
//   들어가는 곳                 x −20 ~ −16  (주인: 입구 패널)
//   A 기술이란 무엇일까요         x −16 ~ −4   (작업자 a/)
//   B 과학과 기술               x −4 ~ 6     (주인 ★ sort/ + 작업자 b/ 카메라)
//   C 좋은 영향과 나쁜 영향       x 6 ~ 20     (작업자 c/ — 저울·영향 평가 탁자, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.2 ~ 2.2(바닥 「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.4 ~ 1.3, z 8.4 ~ 10.6(남쪽, 서쪽을 보는 판).
//   - 벽에서 0.9 m 안쪽(|z| > 10.1)과 문 앞(|x| > 18.6 이고 |z| < 2.6): 벽 띠·패널·소품(주인).
//   - 천장 y 5.6 위(나무 보·매단 등).
//   - ★ 가려내기 탁자 자리(북쪽 벽 앞) x −1.9 ~ 3.1, z −10 ~ −4.4. 그 앞은 들어가는 자리.
//   - 나가는 패널: 동쪽 벽 z −5.4. 들어가는 패널: [−17.4, −5.4].

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 40;
export const ROOM_D = 22;
export const ROOM_H = 6.5;
/** 구역 경계(x) */
export const X_START = -20;
export const X_A = -16;
export const X_B = -4;
export const X_C = 6;
export const X_END = 20;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-18.4, 0];
/** ★ 가려내기 탁자 가운데(방 안 겉모습) */
export const SORT_X = 0.6;
export const SORT_Z = -7.2;
/** 큰 영향 저울(남쪽, 구역 C) 가운데 — 좋은 영향(서쪽 접시)·나쁜 영향(동쪽 접시) 두 전시대가 함께 쓴다 */
export const SCALE_X = 11.6;
export const SCALE_Z = 7.4;

export type ZoneKey = 'A' | 'B' | 'C';

export type StationId =
  | 'meaning-what'
  | 'meaning-fields'
  | 'meaning-traits'
  | 'meaning-sort'
  | 'meaning-camera'
  | 'meaning-good'
  | 'meaning-bad'
  | 'meaning-think'
  | 'meaning-quiz';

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
  /** 받침 꼴(껍데기 전시대가 쓰는 받침 — 작업자는 바꿔도 된다). none = 받침 없음(저울처럼 따로 짓는 것) */
  plinth: 'round' | 'box' | 'wall' | 'none';
}

const N = 0; // 북쪽 줄 → 남쪽(통로)을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽(통로)을 봄

/** 전시대 9개의 자리(서 → 동, meaning.md 2절 표 순서). 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 기술이란 무엇일까요(작업자 a/)
  'meaning-what': { id: 'meaning-what', pos: [-12.6, -6.2], r: 2.2, yaw: N, zone: 'A', owner: 'worker', plinth: 'box' },
  'meaning-fields': { id: 'meaning-fields', pos: [-9.8, 6.3], r: 2.4, yaw: S, zone: 'A', owner: 'worker', plinth: 'box' },
  'meaning-traits': { id: 'meaning-traits', pos: [-6.8, -6.2], r: 2.1, yaw: N, zone: 'A', owner: 'worker', plinth: 'round' },
  // B 과학과 기술(★ 주인 + 작업자 b/). ★ pos = 탁자 앞 들어가는 자리
  'meaning-sort': { id: 'meaning-sort', pos: [SORT_X, -5.2], r: 2.6, yaw: N, zone: 'B', owner: 'main', plinth: 'wall' },
  'meaning-camera': { id: 'meaning-camera', pos: [1.4, 6.3], r: 2.3, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 좋은 영향과 나쁜 영향(작업자 c/). good·bad 는 저울(SCALE_X, SCALE_Z)의 서쪽·동쪽 접시 앞
  'meaning-good': { id: 'meaning-good', pos: [9.9, 6.6], r: 1.6, yaw: S, zone: 'C', owner: 'worker', plinth: 'none' },
  'meaning-bad': { id: 'meaning-bad', pos: [13.3, 6.6], r: 1.6, yaw: S, zone: 'C', owner: 'worker', plinth: 'none' },
  'meaning-think': { id: 'meaning-think', pos: [11.4, -6.2], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'round' },
  'meaning-quiz': { id: 'meaning-quiz', pos: [16.9, -6.0], r: 1.3, yaw: N, zone: 'C', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 meaning stations 와 같아야 한다) */
export const STATION_COUNT = 9;

/** 구역마다 쓸 수 있는 x 범위(띠 자리 뺌) */
export const ZONE_X: Record<ZoneKey, [number, number]> = {
  A: [X_A + 0.7, X_B - 0.7],
  B: [X_B + 0.7, X_C - 0.7],
  C: [X_C + 0.7, X_END - 1.4]
};

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
