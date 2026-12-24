// 이동 통신·위성관 구역 공통 꼴 — 주인과 구역 작업자(cell/·near/)가 같은 모양을 쓴다(docs/tech-text/comm/mobile.md 1절).
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 8 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽에서 동쪽(+x)으로 시간이 흐른다.
// 문: 컴퓨터·인터넷관 문 = 서쪽 벽 가운데(들어서는 자리 [−24.4, 0], 동쪽을 봄), 로비 문 = 동쪽 벽 가운데(통신 박물관의 마지막 관).
// 구역(서 → 동):
//   A 셀과 세대            x −26 ~ −12   (구역 작업자 cell/: 칸 칠하기 · 손에 드는 전화 · 세대 견줌판)
//   B 하늘 위의 중계기      x −12 ~ 10    (주인: 바다를 건너는 길 · 첫 통신 위성들 · ★ 정지 궤도 · 대답 기다리기 · 우리나라의 위성)
//   C 하늘에서 길 찾기      x 10 ~ 17     (주인: ★ 위성 거리로 내 자리 찾기)
//   D 가까운 무선과 앞으로   x 17 ~ 26     (구역 작업자 near/: 닿는 거리 줄자 · 생각 카드 · 퀴즈)
// 바닥 띠(구역 첫 사건 연도): x = −23.4 「1940년대 후반」, x = −12 「1945」, x = 10 「2000」, x = 17 「1997」(주인 room.ts).
// 가운데 통로(z −2.2 ~ 2.2)는 비워 둔다 — 전시물은 아래 SLOTS 의 자리와 반지름 안에. 북쪽 줄(z < 0) 전시물은 남쪽(+z)을,
// 남쪽 줄(z > 0) 전시물은 북쪽(−z)을 본다(yaw). 방 벽·바닥·조명·띠·구역 입구 패널·입구·나가는 패널·천장의 큰 지구는 주인 몫.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 8;
/** 구역 경계(x) */
export const X_A0 = -26;
export const X_B = -12;
export const X_C = 10;
export const X_D = 17;
export const X_END = 26;
/** 바닥 연도 띠 자리(x) */
export const X_BAND_A = -23.4;
export const X_BAND_B = X_B;
export const X_BAND_C = X_C;
export const X_BAND_D = X_D;
/** 들어서는 자리(컴퓨터·인터넷관 문 앞)와 바라보는 방향(동쪽) */
export const SPAWN: [number, number] = [-24.4, 0];
export const SPAWN_YAW = Math.PI / 2;
/** 가운데 통로 반폭(m) — 이 안에는 아무것도 두지 않는다 */
export const AISLE = 2.2;
/** 천장의 큰 지구(주인) 가운데 — 구역 B 위, 통로 위 */
export const BIG_EARTH: [number, number, number] = [-1.0, 6.2, 0];

export interface Slot {
  /** 전시대 id */
  id: string;
  /** 전시물 가운데 [x, z] */
  pos: [number, number];
  /** 전시물이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄, π = −z 북쪽을 봄) */
  yaw: number;
  /** 구역 */
  zone: 'A' | 'B' | 'C' | 'D';
  /** 만드는 사람 */
  owner: 'main' | 'cell' | 'near';
}

const N = 0; // 북쪽 줄 → 남쪽을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽을 봄

/** 전시대 12개의 자리(서 → 동, 지그재그). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<string, Slot> = {
  'mobile-cell': { id: 'mobile-cell', pos: [-21.2, -6.4], r: 2.2, yaw: N, zone: 'A', owner: 'cell' },
  'mobile-handheld': { id: 'mobile-handheld', pos: [-19.4, 6.4], r: 1.7, yaw: S, zone: 'A', owner: 'cell' },
  'mobile-generations': { id: 'mobile-generations', pos: [-15.6, -6.6], r: 2.4, yaw: N, zone: 'A', owner: 'cell' },
  'mobile-sat-why': { id: 'mobile-sat-why', pos: [-9.0, 6.4], r: 2.0, yaw: S, zone: 'B', owner: 'main' },
  'mobile-sat-first': { id: 'mobile-sat-first', pos: [-6.4, -6.4], r: 2.0, yaw: N, zone: 'B', owner: 'main' },
  'mobile-geo-orbit': { id: 'mobile-geo-orbit', pos: [-0.6, -7.8], r: 2.9, yaw: N, zone: 'B', owner: 'main' },
  'mobile-delay': { id: 'mobile-delay', pos: [2.6, 6.4], r: 2.0, yaw: S, zone: 'B', owner: 'main' },
  'mobile-sat-korea': { id: 'mobile-sat-korea', pos: [6.8, -6.4], r: 1.8, yaw: N, zone: 'B', owner: 'main' },
  'mobile-position': { id: 'mobile-position', pos: [13.6, 6.6], r: 2.6, yaw: S, zone: 'C', owner: 'main' },
  'mobile-near': { id: 'mobile-near', pos: [19.8, -6.4], r: 1.9, yaw: N, zone: 'D', owner: 'near' },
  'mobile-now': { id: 'mobile-now', pos: [20.2, 6.4], r: 1.7, yaw: S, zone: 'D', owner: 'near' },
  'mobile-quiz': { id: 'mobile-quiz', pos: [23.6, -6.4], r: 1.4, yaw: N, zone: 'D', owner: 'near' }
};

/** 전시대 수(registry 의 mobile stations 와 같아야 한다) */
export const STATION_COUNT = 12;
