// 컴퓨터·인터넷관 구역 공통 꼴 — 주인과 구역 작업자(bits/·web/)가 같은 모양을 쓴다(docs/tech-text/comm/net.md 관 머리).
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽에서 동쪽(+x)으로 시간이 흐른다.
// 문: 앞 관 문 = 서쪽 벽 가운데(들어서는 자리 [−24.4, 0], 동쪽을 봄), 다음 관(이동 통신·위성관) 문 = 동쪽 벽 가운데.
// 구역(서 → 동) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째·셋째 구역):
//   첫째 「0과 1」        x −26 ~ −10  (구역 작업자 bits/: 이진수 글자 · 소리 표본 뜨기 · 짝수 맞춤 비트)
//   둘째 「그물을 잇다」  x −10 ~ 10   (주인: 계산 기계와 전화선 · 패킷 교환 ①②③ · ★ 패킷 길 찾기)
//   셋째 「인터넷이 퍼지다」 x 10 ~ 26 (구역 작업자 web/: 우리나라 · 웹 · 광섬유 · 바다 밑 케이블 · 퀴즈)
// 바닥 띠: x = −10 「1946」, x = 10 「1982」(주인 room.ts). 첫째 구역은 연도 순서가 아니라 바꾸는 법의 순서라 띠가 없다.
// 가운데 통로(z −2.2 ~ 2.2)는 비워 둔다 — 전시물은 아래 SLOTS 의 자리와 반지름 안에. 북쪽 줄(z < 0) 전시물은 남쪽(+z)을,
// 남쪽 줄(z > 0) 전시물은 북쪽(−z)을 본다(yaw). 방 벽·바닥·조명·띠·구역 입구 패널·입구·나가는 패널·벽 패널·시대 소품은 주인 몫.
// 벽에서 0.9 m 안쪽(|z| > 11.1)과 문 앞(|x| > 24.6 이고 |z| < 2.6)에는 아무것도 두지 않는다(주인의 벽 패널·소품 자리).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_START = -26;
export const X_GRID = -10;
export const X_WEB = 10;
export const X_END = 26;
/** 바닥 연도 띠 자리(x) */
export const X_1946 = X_GRID;
export const X_1982 = X_WEB;
/** 들어서는 자리(서쪽 문 앞)와 바라보는 방향(동쪽) */
export const SPAWN: [number, number] = [-24.4, 0];
export const SPAWN_YAW = Math.PI / 2;
/** 가운데 통로 반폭(m) — 이 안에는 아무것도 두지 않는다 */
export const AISLE = 2.2;

export type ZoneKey = 'bits' | 'grid' | 'web';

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
  zone: ZoneKey;
  /** 만드는 사람 */
  owner: 'main' | 'bits' | 'web';
}

const N = 0; // 북쪽 줄 → 남쪽을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽을 봄

/** 전시대 13개의 자리(서 → 동). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<string, Slot> = {
  // 첫째 구역 「0과 1」(bits/)
  'net-binary': { id: 'net-binary', pos: [-19.6, -6.2], r: 1.9, yaw: N, zone: 'bits', owner: 'bits' },
  'net-sampling': { id: 'net-sampling', pos: [-16.2, 6.2], r: 1.9, yaw: S, zone: 'bits', owner: 'bits' },
  'net-parity': { id: 'net-parity', pos: [-12.8, -6.2], r: 1.9, yaw: N, zone: 'bits', owner: 'bits' },
  // 둘째 구역 「그물을 잇다」(주인) — 패킷 교환 넷은 북쪽 줄 한 지붕 아래
  'net-eniac-modem': { id: 'net-eniac-modem', pos: [-5.6, 6.6], r: 2.6, yaw: S, zone: 'grid', owner: 'main' },
  'net-packet-why': { id: 'net-packet-why', pos: [-4.4, -6.4], r: 1.7, yaw: N, zone: 'grid', owner: 'main' },
  'net-packet-how': { id: 'net-packet-how', pos: [-0.8, -6.4], r: 1.7, yaw: N, zone: 'grid', owner: 'main' },
  'net-packet-quest': { id: 'net-packet-quest', pos: [3.0, -7.4], r: 2.2, yaw: N, zone: 'grid', owner: 'main' },
  'net-arpanet-first': { id: 'net-arpanet-first', pos: [6.8, -6.4], r: 1.7, yaw: N, zone: 'grid', owner: 'main' },
  // 셋째 구역 「인터넷이 퍼지다」(web/)
  'net-korea': { id: 'net-korea', pos: [13.0, 6.2], r: 1.9, yaw: S, zone: 'web', owner: 'web' },
  'net-web': { id: 'net-web', pos: [14.6, -6.2], r: 1.9, yaw: N, zone: 'web', owner: 'web' },
  'net-fiber': { id: 'net-fiber', pos: [18.0, 6.2], r: 1.9, yaw: S, zone: 'web', owner: 'web' },
  'net-submarine': { id: 'net-submarine', pos: [19.8, -6.2], r: 1.9, yaw: N, zone: 'web', owner: 'web' },
  'net-quiz': { id: 'net-quiz', pos: [22.8, 6.4], r: 1.4, yaw: S, zone: 'web', owner: 'web' }
};

/** 전시대 수(registry 의 net stations 와 같아야 한다) */
export const STATION_COUNT = 13;

/** 그리기 호출 몫(위 시점, 관 전체 300 이하): 주인(방 + 둘째 구역) 165 · bits 55 · web 80 */
export const DRAW_BUDGET = { main: 165, bits: 55, web: 80 } as const;
