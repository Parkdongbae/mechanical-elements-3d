// 스스로 움직이는 장치의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 50 m × 깊이(z) 24 m, 높이 7.4 m(둥근 천장 — 묶음 'auto:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(힘을 옮기는 기계요소의 관) = 서쪽 벽, 박물관 로비 = 서쪽 벽(북쪽으로 비낌), 다음 관(되먹임과 제어의 관) = 동쪽 벽 — 닫혀 있으면 로비로 간다.
// 구역(서 → 동, docs/tech-text/robot/auto.md 2절 차례):
//   들어가는 곳               x −25 ~ −21
//   A 도는 힘을 바꿔요         x −21 ~ −8     스스로 움직인다는 말 · 돌을 켜는 물레바퀴 · 캠으로 움직이는 물시계 인형
//   B 물이 때를 알려요         x −8 ~ 3.6     자격루 ① ② ③ (x = −8 에 둥근 문틀)
//   C 움직임을 담아 둬요       x 3.6 ~ 14     글 쓰는 인형 · 기계 오리 · 구멍 카드
//   D 내 손으로 움직여요       x 14 ~ 25      ★ 오토마타 작업대(북쪽 벽 앞) · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 23.4 이고 |z| < 5), ★ 마당 x 15.8 ~ 22.2 · z −11.6 ~ −7.6.

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 7.4;
/** 둥근 천장이 벽과 만나는 높이 */
export const SPRING_Y = 5.0;
/** 구역 경계(x) */
export const X_START = -25;
export const X_A = -21;
export const X_B = -8;
export const X_C = 3.6;
export const X_D = 14;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 둥근 문틀 자리(x)와 기둥 안쪽 면(|z|) */
export const PORTAL_X = X_B;
export const PORTAL_IN = 8.8;
/** ★ 작업대 마당 */
export const YARD_X = 19.0;
export const YARD_FRONT = -7.6;
export const YARD_BACK = -11.6;
export const YARD_W = 6.4;
/** 서쪽 벽의 로비 문 자리(z) — 앞 관 문은 z = 0 */
export const DOOR_LOBBY_Z = -7;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'auto-intro'
  | 'auto-crank'
  | 'auto-jazari'
  | 'auto-jagyeong-why'
  | 'auto-jagyeong-how'
  | 'auto-jagyeong-now'
  | 'auto-writer'
  | 'auto-duck'
  | 'auto-card'
  | 'auto-lab'
  | 'auto-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이·높이(m) */
  half: [number, number];
  h: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = 남쪽을 봄 = 북쪽 줄, π = 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

/** 전시대 자리(서 → 동) */
export const SLOTS: Record<StationId, Slot> = {
  'auto-intro': { id: 'auto-intro', pos: [-17.8, -6.8], half: [0.9, 0.7], h: 0.8, yaw: N, zone: 'A' },
  'auto-crank': { id: 'auto-crank', pos: [-14.4, 6.6], half: [1.45, 0.75], h: 0.8, yaw: S, zone: 'A' },
  'auto-jazari': { id: 'auto-jazari', pos: [-11.6, -6.8], half: [1.25, 0.75], h: 0.8, yaw: N, zone: 'A' },
  'auto-jagyeong-why': { id: 'auto-jagyeong-why', pos: [-4.4, 6.6], half: [1.3, 0.75], h: 0.8, yaw: S, zone: 'B' },
  'auto-jagyeong-how': { id: 'auto-jagyeong-how', pos: [-2.4, -6.8], half: [1.6, 0.75], h: 0.7, yaw: N, zone: 'B' },
  'auto-jagyeong-now': { id: 'auto-jagyeong-now', pos: [0.6, 6.6], half: [1.4, 0.75], h: 0.8, yaw: S, zone: 'B' },
  'auto-writer': { id: 'auto-writer', pos: [6.4, -6.8], half: [1.2, 0.75], h: 0.8, yaw: N, zone: 'C' },
  'auto-duck': { id: 'auto-duck', pos: [8.8, 6.6], half: [1.2, 0.7], h: 0.8, yaw: S, zone: 'C' },
  'auto-card': { id: 'auto-card', pos: [11.2, -6.8], half: [1.45, 0.8], h: 0.8, yaw: N, zone: 'C' },
  'auto-lab': { id: 'auto-lab', pos: [YARD_X, -6.3], half: [3.2, 2.0], h: 0, yaw: N, zone: 'D' },
  'auto-quiz': { id: 'auto-quiz', pos: [19.0, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 auto stations 와 같아야 한다) */
export const STATION_COUNT = 11;
