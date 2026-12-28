// 전기와 물류의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 7 m(평평한 천장 — 묶음 'now:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(우주의 관) = 서쪽 벽 가운데, 박물관 로비(마지막 관이라 돌아가는 문) = 동쪽 벽 가운데.
// 구역(서 → 동, docs/tech-text/trans/now.md 1절 차례):
//   들어가는 곳                    x −28 ~ −24
//   A 전기로 달려요                x −24 ~ −9      전기 자동차 이야기 · 전동기 · 리튬 이온 전지 · 동력 발생 장치
//   B 레일과 물길                  x −9 ~ 3        전동차 · 자기 부상 · 갑문
//   C 상자 하나로 온 세상          x 3 ~ 16        컨테이너 둘 · ★ 물류 체제 잇기
//   D 스스로 움직이고 다음으로     x 16 ~ 28       감지기 · 드론 · 앞으로의 수송 수단 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x 5.9 ~ 13.1 · z −11.6 ~ −7.2.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24;
export const X_B = -9;
export const X_C = 3;
export const X_D = 16;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 컨테이너 마당 */
export const YARD_X = 9.5;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'now-ev-history'
  | 'now-motor'
  | 'now-battery'
  | 'now-powertrain'
  | 'now-rail'
  | 'now-maglev'
  | 'now-lock'
  | 'now-container-why'
  | 'now-container-box'
  | 'now-logistics'
  | 'now-sensors'
  | 'now-drone'
  | 'now-future-think'
  | 'now-quiz';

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
  'now-ev-history': { id: 'now-ev-history', pos: [-19.6, -6.8], half: [1.6, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'now-motor': { id: 'now-motor', pos: [-13.2, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'now-battery': { id: 'now-battery', pos: [-18.4, 6.6], half: [1.5, 0.7], h: 0.7, yaw: S, zone: 'A' },
  'now-powertrain': { id: 'now-powertrain', pos: [-12.6, 6.6], half: [1.7, 0.8], h: 0.7, yaw: S, zone: 'A' },
  'now-rail': { id: 'now-rail', pos: [-5.2, -6.8], half: [1.6, 0.7], h: 0.65, yaw: N, zone: 'B' },
  'now-lock': { id: 'now-lock', pos: [0.2, -6.8], half: [1.7, 0.75], h: 0.6, yaw: N, zone: 'B' },
  'now-maglev': { id: 'now-maglev', pos: [-2.6, 6.6], half: [1.5, 0.7], h: 0.7, yaw: S, zone: 'B' },
  'now-container-why': { id: 'now-container-why', pos: [6.8, 6.6], half: [1.6, 0.75], h: 0.6, yaw: S, zone: 'C' },
  'now-container-box': { id: 'now-container-box', pos: [12.6, 6.6], half: [1.7, 0.75], h: 0.6, yaw: S, zone: 'C' },
  'now-logistics': { id: 'now-logistics', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'C' },
  'now-sensors': { id: 'now-sensors', pos: [19.4, -6.8], half: [1.6, 0.8], h: 0.65, yaw: N, zone: 'D' },
  'now-drone': { id: 'now-drone', pos: [24.6, -6.8], half: [1.2, 1.0], h: 0.6, yaw: N, zone: 'D' },
  'now-future-think': { id: 'now-future-think', pos: [20.4, 6.6], half: [1.7, 0.75], h: 0.65, yaw: S, zone: 'D' },
  'now-quiz': { id: 'now-quiz', pos: [25.0, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 now stations 와 같아야 한다) */
export const STATION_COUNT = 14;
