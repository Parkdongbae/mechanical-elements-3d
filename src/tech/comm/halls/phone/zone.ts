// 전화관 구역 공통 꼴 — 주인과 구역 작업자(b2/·c/)가 같은 모양을 쓴다(docs/tech-text/comm/phone.md 1절).
// 방: 폭(x) 48 m × 깊이(z) 24 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽에서 동쪽(+x)으로 시간이 흐른다.
// 문: 앞 관 문 = 서쪽 벽 가운데(들어서는 자리 [−22.4, 0], 동쪽을 봄), 다음 관(전파관) 문 = 동쪽 벽 가운데.
// 구역(서 → 동):
//   A 목소리가 전기가 되다  x −24 ~ −6   (주인: 실 전화 · 왜 · 전화기 속 · 첫 통화 · 탄소 송화기)
//   B 선을 이어 주다        x −6 ~ 14    (주인: ★ 교환대 / 구역 B 작업자 b2/: 우리나라 · 자동 교환기 · 다이얼 · 증폭)
//   C 다이얼에서 단추로      x 14 ~ 24    (구역 C 작업자 c/: 누름 단추 · 퀴즈)
// 바닥 띠: x = −21 「1861」, x = −6 「1878」, x = 14 「1963」(주인 room.ts).
// 가운데 통로(z −2.2 ~ 2.2)는 비워 둔다 — 전시물은 아래 SLOTS 의 자리와 반지름 안에. 북쪽 줄(z < 0) 전시물은 남쪽(+z)을,
// 남쪽 줄(z > 0) 전시물은 북쪽(−z)을 본다(yaw). 방 벽·바닥·조명·띠·구역 입구 패널·입구·나가는 패널은 주인 몫.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 48;
export const ROOM_D = 24;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_A0 = -24;
export const X_B = -6;
export const X_C = 14;
export const X_END = 24;
/** 바닥 연도 띠 자리(x) */
export const X_1861 = -21;
export const X_1878 = X_B;
export const X_1963 = X_C;
/** 들어서는 자리(서쪽 문 앞)와 바라보는 방향(동쪽) */
export const SPAWN: [number, number] = [-22.4, 0];
export const SPAWN_YAW = Math.PI / 2;
/** 가운데 통로 반폭(m) — 이 안에는 아무것도 두지 않는다 */
export const AISLE = 2.2;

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
  zone: 'A' | 'B' | 'C';
  /** 만드는 사람 */
  owner: 'main' | 'b2' | 'c';
}

const N = 0; // 북쪽 줄 → 남쪽을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽을 봄

/** 전시대 12개의 자리(서 → 동, 지그재그). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<string, Slot> = {
  'phone-string': { id: 'phone-string', pos: [-19.6, -6.2], r: 1.7, yaw: N, zone: 'A', owner: 'main' },
  'phone-why': { id: 'phone-why', pos: [-17.2, 6.2], r: 1.7, yaw: S, zone: 'A', owner: 'main' },
  'phone-build': { id: 'phone-build', pos: [-14.4, -6.2], r: 1.9, yaw: N, zone: 'A', owner: 'main' },
  'phone-first': { id: 'phone-first', pos: [-11.4, 6.2], r: 1.6, yaw: S, zone: 'A', owner: 'main' },
  'phone-carbon': { id: 'phone-carbon', pos: [-9.0, -6.2], r: 1.6, yaw: N, zone: 'A', owner: 'main' },
  'phone-switchboard': { id: 'phone-switchboard', pos: [-1.2, -8.2], r: 3.0, yaw: N, zone: 'B', owner: 'main' },
  'phone-korea': { id: 'phone-korea', pos: [-1.6, 6.4], r: 1.9, yaw: S, zone: 'B', owner: 'b2' },
  'phone-strowger': { id: 'phone-strowger', pos: [4.8, -6.2], r: 1.7, yaw: N, zone: 'B', owner: 'b2' },
  'phone-dial': { id: 'phone-dial', pos: [6.6, 6.2], r: 1.6, yaw: S, zone: 'B', owner: 'b2' },
  'phone-amp': { id: 'phone-amp', pos: [10.6, -6.2], r: 2.2, yaw: N, zone: 'B', owner: 'b2' },
  'phone-tone': { id: 'phone-tone', pos: [17.4, -6.2], r: 1.7, yaw: N, zone: 'C', owner: 'c' },
  'phone-quiz': { id: 'phone-quiz', pos: [19.8, 6.2], r: 1.4, yaw: S, zone: 'C', owner: 'c' }
};

/** 전시대 수(registry 의 phone stations 와 같아야 한다) */
export const STATION_COUNT = 12;
