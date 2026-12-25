// 발명 기법의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·match/·d/quiz.ts)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 50 m × 깊이(z) 24 m, 벽 높이 6.4 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 생각의 걸음은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 로비 문 = 서쪽 벽 가운데, 다음 관(발명 이야기의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 동쪽 문은 박물관 로비로 간다.
// 겉모습: 발명 공방·아이디어 작업실 — 아래는 나무 징두리 판, 위는 크림색 회벽, 벽마다 코르크 판(스케치 종이가 꽂힘)과 구멍 판(공구가 걸림),
//         천장 나무 보에 매단 알전구 줄, 바닥은 밝은 나무 널빤지 위 가운데 「생각 길」(모눈 도면 띠 + 화살표).
// 구역(서 → 동, docs/tech-text/inv/idea.md — 글 초안의 세 구역 가운데 B 「일곱 질문과 발명품」을 둘로 나눠 넷으로):
//   들어가는 곳                    x −25 ~ −21  (주인: 입구 패널)
//   A 발견과 발명                  x −21 ~ −11  (주인 a/)
//   B 일곱 질문으로 읽어요          x −11 ~ 1    (작업자 b/)
//   C 빌려 오고 다르게 써요         x 1 ~ 14     (작업자 c/ + 주인 ★ match/ — 북쪽 벽 발명 작업실)
//   D 문제를 푸는 길               x 14 ~ 25    (작업자 d/, 퀴즈는 주인이 지어 둠)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(「생각 길」 바닥 그림과 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x ~ 경계 x + 1.2, z 8.7 ~ 11.3(남쪽, 서쪽을 보는 판).
//   - 벽에서 1.0 m 안쪽(|z| > 11.0)과 문 앞(|x| > 23.4 이고 |z| < 3): 벽·코르크 판·구멍 판·소품(주인).
//   - 천장 y 4.6 위(나무 보·알전구 줄·구역 표지).
//   - ★ 발명 작업실(북쪽 벽 앞) x 5.4 ~ 11.4, z −12 ~ −7.9. 앞(z −7.9 ~ −5.6)은 들어가는 자리.
//   - 이미 놓인 소품(README.md 표).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 6.4;
/** 구역 경계(x) */
export const X_START = -25;
export const X_A = -21;
export const X_B = -11;
export const X_C = 1;
export const X_D = 14;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 발명 작업실 가운데 x 와 앞면 z, 너비 */
export const SHOP_X = 8.4;
export const SHOP_FRONT = -7.9;
export const SHOP_W = 6.0;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'idea-find'
  | 'idea-effect'
  | 'idea-seven'
  | 'idea-add'
  | 'idea-swap'
  | 'idea-borrow'
  | 'idea-reuse'
  | 'idea-match'
  | 'idea-steps'
  | 'idea-conflict'
  | 'idea-quiz';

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

/** 전시대 11개의 자리(서 → 동, idea.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 발견과 발명(주인)
  'idea-find': { id: 'idea-find', pos: [-17.4, -6.6], r: 2.2, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'idea-effect': { id: 'idea-effect', pos: [-14.4, 6.6], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  // B 일곱 질문으로 읽어요(작업자 b/)
  'idea-seven': { id: 'idea-seven', pos: [-7.6, -6.6], r: 2.0, yaw: N, zone: 'B', owner: 'worker', plinth: 'round' },
  'idea-add': { id: 'idea-add', pos: [-4.4, 6.6], r: 2.2, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'idea-swap': { id: 'idea-swap', pos: [-1.6, -6.6], r: 2.1, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 빌려 오고 다르게 써요(작업자 c/ + ★ 주인)
  'idea-borrow': { id: 'idea-borrow', pos: [4.4, 6.6], r: 2.1, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // ★ 발명 작업실(북쪽 벽 앞, 앞면 z −7.9). pos = 들어가는 자리
  'idea-match': { id: 'idea-match', pos: [SHOP_X, -6.4], r: 3.2, yaw: N, zone: 'C', owner: 'main', plinth: 'wall' },
  'idea-reuse': { id: 'idea-reuse', pos: [10.4, 6.6], r: 2.2, yaw: S, zone: 'C', owner: 'worker', plinth: 'box' },
  // D 문제를 푸는 길(작업자 d/)
  'idea-steps': { id: 'idea-steps', pos: [17.6, -6.6], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'idea-conflict': { id: 'idea-conflict', pos: [18.4, 6.6], r: 2.1, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'idea-quiz': { id: 'idea-quiz', pos: [22.6, -6.2], r: 1.3, yaw: N, zone: 'D', owner: 'main', plinth: 'round' }
};

/** 전시대 수(registry 의 idea stations 와 같아야 한다) */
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
