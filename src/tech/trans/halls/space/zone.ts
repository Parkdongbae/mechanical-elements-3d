// 우주의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 54 m × 깊이(z) 24 m, 높이 7 m(별이 그려진 평평한 천장 — 묶음 'space:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(하늘의 관) = 서쪽 벽 가운데, 다음 관(전기와 물류의 관 — 닫혀 있으면 로비) = 동쪽 벽 가운데.
// 구역(서 → 동, docs/tech-text/trans/space.md 1절 차례):
//   들어가는 곳               x −27 ~ −23
//   A 불을 뿜어 나아가요       x −23 ~ −8     신기전 · 내뿜기 시험 · 연료와 노즐 · 액체 연료 로켓
//   B 떨어지면서 돌아요        x −8 ~ 1       궤도 · 떠 있는 까닭
//   C 궤도에 올라요           x 1 ~ 16       스푸트니크 · ★ 단 나누어 궤도 오르기 · 나로호와 누리호 · 3단이 일찍 꺼지면
//   D 사람이 우주로           x 16 ~ 27      사람이 우주로 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 25.4 이고 |z| < 5), ★ 마당 x 5 ~ 12 · z −11.6 ~ −7.2.

export const ROOM_W = 54;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -27;
export const X_A = -23;
export const X_B = -8;
export const X_C = 1;
export const X_D = 16;
export const X_END = 27;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 발사장 마당 */
export const YARD_X = 8.5;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-25.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'space-singijeon'
  | 'space-recoil'
  | 'space-nozzle'
  | 'space-goddard'
  | 'space-orbit-throw'
  | 'space-float'
  | 'space-sputnik'
  | 'space-nuri-table'
  | 'space-stages'
  | 'space-nuri-first'
  | 'space-people'
  | 'space-compare'
  | 'space-quiz';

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
  'space-singijeon': { id: 'space-singijeon', pos: [-18.6, -6.8], half: [1.75, 0.85], h: 0.7, yaw: N, zone: 'A' },
  'space-recoil': { id: 'space-recoil', pos: [-17.6, 6.6], half: [1.6, 0.7], h: 0.75, yaw: S, zone: 'A' },
  'space-nozzle': { id: 'space-nozzle', pos: [-12.2, -6.8], half: [1.6, 0.7], h: 0.75, yaw: N, zone: 'A' },
  'space-goddard': { id: 'space-goddard', pos: [-11.8, 6.6], half: [1.75, 0.8], h: 0.7, yaw: S, zone: 'A' },
  'space-orbit-throw': { id: 'space-orbit-throw', pos: [-3.5, -6.8], half: [1.3, 0.75], h: 0.6, yaw: N, zone: 'B' },
  'space-float': { id: 'space-float', pos: [-3.2, 6.6], half: [1.3, 0.75], h: 0.6, yaw: S, zone: 'B' },
  'space-sputnik': { id: 'space-sputnik', pos: [4.2, 6.6], half: [1.2, 0.75], h: 0.7, yaw: S, zone: 'C' },
  'space-nuri-table': { id: 'space-nuri-table', pos: [8.7, 6.6], half: [1.3, 0.75], h: 0.5, yaw: S, zone: 'C' },
  'space-stages': { id: 'space-stages', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'C' },
  'space-nuri-first': { id: 'space-nuri-first', pos: [13.3, 6.6], half: [1.3, 0.75], h: 0.6, yaw: S, zone: 'C' },
  'space-people': { id: 'space-people', pos: [20.4, -6.8], half: [1.4, 0.9], h: 0.65, yaw: N, zone: 'D' },
  'space-compare': { id: 'space-compare', pos: [19.6, 6.6], half: [1.3, 0.75], h: 0.65, yaw: S, zone: 'D' },
  'space-quiz': { id: 'space-quiz', pos: [23.4, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 space stations 와 같아야 한다) */
export const STATION_COUNT = 13;
