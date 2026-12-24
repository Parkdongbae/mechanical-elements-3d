// 신호와 글의 관 구역 공통 꼴 — 주인(room.ts·fire/)과 구역 작업자(print/·far/)가 같은 모양을 쓴다(docs/tech-text/comm/signal.md A절).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽에서 동쪽(+x)으로 걷는다.
// 문: 로비 문 = 서쪽 벽 가운데(들어서는 자리 [−26.4, 0], 동쪽을 봄), 다음 관(전신관) 문 = 동쪽 벽 가운데.
// 구역(서 → 동). 세 구역의 일은 시간이 서로 겹치므로 바닥 띠는 구역마다 따로 놓는다(구역 첫머리 x 에, 방을 가로질러):
//   들어가는 곳          x −28 ~ −25   (주인: 입구 패널·관람 순서 지도)
//   A 불과 달리기        x −25 ~ −6    (주인 fire/: 소리 신호 소품 · 봉수 기둥 묶음 3 · 파발과 비둘기)
//   B 글과 인쇄          x −6 ~ 9      (구역 작업자 print/: 금속 활자 기둥 묶음 3 · 신문)
//   C 눈으로 보는 먼 신호 x 9 ~ 21      (구역 작업자 far/: 완목 신호탑 기둥 묶음 3)
//   D 견줌과 퀴즈        x 21 ~ 28     (구역 작업자 far/: 견줌 · 퀴즈)
// 가운데 통로(z −2.2 ~ 2.2)는 비워 둔다 — 전시물은 아래 SLOTS 의 자리와 반지름 안에. 북쪽 줄(z < 0) 전시물은 남쪽(+z)을,
// 남쪽 줄(z > 0) 전시물은 북쪽(−z)을 본다(yaw). 방 벽·바닥·조명·띠·구역 입구 패널·입구·나가는 패널은 주인(room.ts) 몫.
// 주인이 쓰는 빈자리(구역 작업자는 물체를 두지 않는다):
//   - 띠 자리: 경계 x ± 0.6.
//   - 구역 입구 패널: 경계 x + 0.5 ~ + 1.3, z 3.4 ~ 6.0(남쪽 줄 앞, 서쪽을 보는 판). → GATE 참고.
//   - 벽에서 0.5 m 안쪽(벽 무늬·벽 패널·소품), 천장 y 6.2 위.
//   - 동쪽 끝 x 26.8 ~ 28 · z −6 ~ 6(전신관 문과 「다음 관으로」 패널).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_A = -25;
export const X_B = -6;
export const X_C = 9;
export const X_D = 21;
export const X_END = 28;
/** 들어서는 자리(로비 문 앞)와 바라보는 방향(동쪽) */
export const SPAWN: [number, number] = [-26.4, 0];
export const SPAWN_YAW = Math.PI / 2;
/** 가운데 통로 반폭(m) — 이 안에는 아무것도 두지 않는다 */
export const AISLE = 2.2;
/** 구역 입구 패널 자리(주인) — 경계 x + 0.9, z 4.7 */
export const GATE = { dx: 0.9, z: 4.7 } as const;

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export interface Slot {
  /** 전시대 id */
  id: string;
  /** 전시물 가운데 [x, z] */
  pos: [number, number];
  /** 전시물이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄, π = −z 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
  /** 만드는 사람 */
  owner: 'main' | 'print' | 'far';
}

const N = 0; // 북쪽 줄 → 남쪽을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽을 봄

/** 전시대 13개의 자리(서 → 동, 지그재그). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<string, Slot> = {
  // A 불과 달리기(주인)
  'signal-beacon-model': { id: 'signal-beacon-model', pos: [-21.2, -6.4], r: 2.0, yaw: N, zone: 'A', owner: 'main' },
  'signal-beacon-play': { id: 'signal-beacon-play', pos: [-16.6, 7.0], r: 2.6, yaw: S, zone: 'A', owner: 'main' },
  'signal-beacon-route': { id: 'signal-beacon-route', pos: [-12.6, -6.6], r: 2.3, yaw: N, zone: 'A', owner: 'main' },
  'signal-relay': { id: 'signal-relay', pos: [-9.0, 6.6], r: 2.2, yaw: S, zone: 'A', owner: 'main' },
  // B 글과 인쇄(print/)
  'signal-type-wax': { id: 'signal-type-wax', pos: [-3.0, -6.4], r: 1.9, yaw: N, zone: 'B', owner: 'print' },
  'signal-type-press': { id: 'signal-type-press', pos: [0.8, 6.8], r: 2.4, yaw: S, zone: 'B', owner: 'print' },
  'signal-type-compare': { id: 'signal-type-compare', pos: [3.6, -6.4], r: 1.9, yaw: N, zone: 'B', owner: 'print' },
  'signal-news': { id: 'signal-news', pos: [6.6, 6.4], r: 1.6, yaw: S, zone: 'B', owner: 'print' },
  // C 눈으로 보는 먼 신호(far/)
  'signal-semaphore-model': { id: 'signal-semaphore-model', pos: [11.6, -6.4], r: 1.9, yaw: N, zone: 'C', owner: 'far' },
  'signal-semaphore-play': { id: 'signal-semaphore-play', pos: [14.6, 6.6], r: 2.1, yaw: S, zone: 'C', owner: 'far' },
  'signal-semaphore-limit': { id: 'signal-semaphore-limit', pos: [18.0, -6.8], r: 2.4, yaw: N, zone: 'C', owner: 'far' },
  // D 견줌과 퀴즈(far/)
  'signal-compare': { id: 'signal-compare', pos: [24.2, 6.8], r: 1.7, yaw: S, zone: 'D', owner: 'far' },
  'signal-quiz': { id: 'signal-quiz', pos: [24.4, -6.2], r: 1.4, yaw: N, zone: 'D', owner: 'far' }
};

/** 전시대 수(registry 의 signal stations 와 같아야 한다) */
export const STATION_COUNT = 13;
