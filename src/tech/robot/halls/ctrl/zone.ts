// 되먹임과 제어의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 48 m × 깊이(z) 24 m, 높이 7.2 m(톱날 지붕 — 묶음 'ctrl:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(스스로 움직이는 장치의 관) = 서쪽 벽 가운데, 박물관 로비 = 서쪽 벽 북쪽, 다음 관(로봇의 관) = 동쪽 벽 가운데 — 닫혀 있으면 로비로 간다.
// 구역(서 → 동, docs/tech-text/robot/ctrl.md 2절 차례):
//   들어가는 곳               x −24 ~ −20
//   A 재고 견주고 고쳐요       x −20 ~ −5     스스로 맞추는 기계 · 빨라지면 늦추는 쇠공 · 왜 어떤 조속기는 흔들릴까
//   B 돌리고 느껴요           x −5 ~ 4       전기로 돌리는 힘 · 기계의 감각 (x = −5 에 쇠 문틀)
//   C 정한 순서, 재는 바퀴     x 4 ~ 15       순서대로 움직이기 · ★ 선 따라가는 운반 차량
//   D 고리를 이어요           x 15 ~ 24      인식 → 제어 → 구동 → 피드백 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3(문틀이 있는 B 는 z 7.2),문 앞(|x| > 22.4 이고 |z| < 5), ★ 마당 x 6.6 ~ 13.4 · z −11.6 ~ −7.2.

export const ROOM_W = 48;
export const ROOM_D = 24;
export const ROOM_H = 7.2;
/** 톱날 지붕: 골 높이 · 마루 높이 · 한 칸 폭 · 비스듬한 면의 폭 */
export const VALLEY = 5.7;
export const RIDGE = 7.05;
export const BAY = 4;
export const SLOPE_W = 3.3;
/** x 자리의 천장 높이 */
export function roofY(x: number): number {
  const u = (((x + ROOM_W / 2) % BAY) + BAY) % BAY;
  return u < SLOPE_W ? VALLEY + ((RIDGE - VALLEY) * u) / SLOPE_W : RIDGE - ((RIDGE - VALLEY) * (u - SLOPE_W)) / (BAY - SLOPE_W);
}

/** 구역 경계(x) */
export const X_START = -24;
export const X_A = -20;
export const X_B = -5;
export const X_C = 4;
export const X_D = 15;
export const X_END = 24;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 쇠 문틀 자리(x)와 기둥 안쪽 면(|z|) */
export const PORTAL_X = X_B;
export const PORTAL_IN = 8.8;
/** ★ 길 마당 */
export const YARD_X = 10;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 6.8;
/** 서쪽 벽의 로비 문 자리(z) — 앞 관 문은 z = 0 */
export const DOOR_LOBBY_Z = -7;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-22.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'ctrl-intro'
  | 'ctrl-governor'
  | 'ctrl-maxwell'
  | 'ctrl-motor'
  | 'ctrl-sensor'
  | 'ctrl-sequence'
  | 'ctrl-line'
  | 'ctrl-flow'
  | 'ctrl-quiz';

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
  'ctrl-intro': { id: 'ctrl-intro', pos: [-16.8, -6.8], half: [1.25, 0.7], h: 0.8, yaw: N, zone: 'A' },
  'ctrl-governor': { id: 'ctrl-governor', pos: [-12.6, 6.6], half: [1.75, 0.75], h: 0.7, yaw: S, zone: 'A' },
  'ctrl-maxwell': { id: 'ctrl-maxwell', pos: [-8.6, -6.8], half: [1.15, 0.7], h: 0.8, yaw: N, zone: 'A' },
  'ctrl-motor': { id: 'ctrl-motor', pos: [-0.9, 6.6], half: [1.45, 0.75], h: 0.8, yaw: S, zone: 'B' },
  'ctrl-sensor': { id: 'ctrl-sensor', pos: [0.4, -6.8], half: [1.1, 0.95], h: 0.7, yaw: N, zone: 'B' },
  'ctrl-sequence': { id: 'ctrl-sequence', pos: [8.6, 6.6], half: [1.2, 0.7], h: 0.8, yaw: S, zone: 'C' },
  'ctrl-line': { id: 'ctrl-line', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'C' },
  'ctrl-flow': { id: 'ctrl-flow', pos: [18.8, -6.8], half: [1.3, 0.85], h: 0.75, yaw: N, zone: 'D' },
  'ctrl-quiz': { id: 'ctrl-quiz', pos: [18.8, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 ctrl stations 와 같아야 한다) */
export const STATION_COUNT = 9;
