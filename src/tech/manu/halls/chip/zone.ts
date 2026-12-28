// 반도체와 자동화의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 60 m × 깊이(z) 24 m, 높이 6.6 m(깨끗한 방 같은 네모 등 천장 — 묶음 'chip:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(대량 생산의 관) = 서쪽 벽 가운데, 다음 관(새 제조의 관) = 동쪽 벽 가운데. 그 관이 닫혀 있으면 문은 로비로 간다.
// 구역(서 → 동, docs/tech-text/manu/chip.md 1절 차례). 때가 앞뒤로 섞여 있어 바닥 띠에 연도를 쓰지 않는다(판정 chip·new):
//   들어가는 곳                    x −30 ~ −26
//   A 작은 스위치를 만들어요        x −26 ~ −11     진공관 · 트랜지스터가 태어남 · 뜯어 보기
//   B 한 조각에 여러 소자를         x −11 ~ 6       집적 회로 · ★ 회로 새기기 · 깨끗한 방 · 더 작게
//   C 숫자로 움직이는 기계          x 6 ~ 18        손으로 맞추던 때 · 좌표로 깎기 · 로봇 팔
//   D 스스로 맞추는 공장            x 18 ~ 30       되먹임 · 자동 창고 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 28.4 이고 |z| < 5), ★ 마당.

export const ROOM_W = 60;
export const ROOM_D = 24;
export const ROOM_H = 6.6;

/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26;
export const X_B = -11;
export const X_C = 6;
export const X_D = 18;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 웨이퍼 마당 */
export const YARD_X = -6;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.4;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'chip-tube-why'
  | 'chip-transistor-who'
  | 'chip-transistor-how'
  | 'chip-ic-who'
  | 'chip-wafer-game'
  | 'chip-cleanroom'
  | 'chip-smaller'
  | 'chip-nc-who'
  | 'chip-nc-coord'
  | 'chip-robot-arm'
  | 'chip-feedback'
  | 'chip-warehouse'
  | 'chip-compare'
  | 'chip-quiz';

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

/** 전시대 자리 */
export const SLOTS: Record<StationId, Slot> = {
  'chip-tube-why': { id: 'chip-tube-why', pos: [-21.6, -6.8], half: [1.6, 0.75], h: 0.65, yaw: N, zone: 'A' },
  'chip-transistor-who': { id: 'chip-transistor-who', pos: [-15.6, -6.8], half: [1.6, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'chip-transistor-how': { id: 'chip-transistor-how', pos: [-18.2, 6.6], half: [1.6, 0.75], h: 0.7, yaw: S, zone: 'A' },
  'chip-ic-who': { id: 'chip-ic-who', pos: [-6.4, 6.6], half: [1.6, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'chip-wafer-game': { id: 'chip-wafer-game', pos: [YARD_X, -5.9], half: [2.8, 2.2], h: 0, yaw: N, zone: 'B' },
  'chip-cleanroom': { id: 'chip-cleanroom', pos: [1.6, -6.8], half: [1.6, 0.8], h: 0.55, yaw: N, zone: 'B' },
  'chip-smaller': { id: 'chip-smaller', pos: [1.2, 6.6], half: [1.6, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'chip-nc-who': { id: 'chip-nc-who', pos: [9.4, -6.8], half: [1.6, 0.8], h: 0.6, yaw: N, zone: 'C' },
  'chip-nc-coord': { id: 'chip-nc-coord', pos: [14.6, -6.8], half: [1.6, 0.8], h: 0.6, yaw: N, zone: 'C' },
  'chip-robot-arm': { id: 'chip-robot-arm', pos: [12.4, 6.6], half: [1.7, 0.95], h: 0.5, yaw: S, zone: 'C' },
  'chip-feedback': { id: 'chip-feedback', pos: [21.2, -6.8], half: [1.7, 0.75], h: 0.65, yaw: N, zone: 'D' },
  'chip-warehouse': { id: 'chip-warehouse', pos: [26.2, -6.8], half: [1.7, 0.9], h: 0.55, yaw: N, zone: 'D' },
  'chip-compare': { id: 'chip-compare', pos: [22.0, 6.6], half: [1.6, 0.75], h: 0.65, yaw: S, zone: 'D' },
  'chip-quiz': { id: 'chip-quiz', pos: [26.4, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 chip stations 와 같아야 한다) */
export const STATION_COUNT = 14;
