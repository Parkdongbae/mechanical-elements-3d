// 다리와 터널의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 7 m(평평한 천장 — 묶음 'br:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(철과 콘크리트의 관) = 서쪽 벽 가운데, 다음 관(도시와 미래 건설의 관, 닫혀 있으면 로비) = 동쪽 벽 가운데.
// 구역(서 → 동, docs/tech-text/build/bridge.md 1절 차례 — 구역 띠는 연도 없는 주제 띠, 판정 「글 초안 판정(bridge·city)」):
//   들어가는 곳                    x −28 ~ −24.4
//   A 다리의 힘과 꼴               x −24.4 ~ −9    거더와 트러스 · 아치 · 현수교와 사장교 · ★ 다리 놓기
//   B 줄에 매단 다리               x −9 ~ 3        왜 줄인가 · 케이블 감기 · 남해대교와 물속 기초
//   C 강 밑과 산을 뚫는 길         x 3 ~ 15        방패 · 터널 뚫는 차례 · 바다 밑과 산
//   D 물을 막고 우리 땅을 잇는 길  x 15 ~ 28       댐 · 우리나라 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x −17.2 ~ −9.9 · z −11.6 ~ −7.2.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 7;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24.4;
export const X_B = -9;
export const X_C = 3;
export const X_D = 15;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** ★ 다리 마당 */
export const YARD_X = -13.6;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 7.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'bridge-force'
  | 'bridge-arch'
  | 'bridge-cable-types'
  | 'bridge-build'
  | 'bridge-susp-why'
  | 'bridge-susp-cable'
  | 'bridge-susp-nam'
  | 'bridge-tunnel-why'
  | 'bridge-tunnel-dig'
  | 'bridge-tunnel-today'
  | 'bridge-dam'
  | 'bridge-korea'
  | 'bridge-compare'
  | 'bridge-quiz';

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
  'bridge-force': { id: 'bridge-force', pos: [-20.8, -6.8], half: [1.6, 0.6], h: 0.7, yaw: N, zone: 'A' },
  'bridge-build': { id: 'bridge-build', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'A' },
  'bridge-arch': { id: 'bridge-arch', pos: [-20.4, 6.6], half: [1.6, 0.6], h: 0.65, yaw: S, zone: 'A' },
  'bridge-cable-types': { id: 'bridge-cable-types', pos: [-13.4, 6.6], half: [2.1, 0.6], h: 0.65, yaw: S, zone: 'A' },
  'bridge-susp-why': { id: 'bridge-susp-why', pos: [-6.0, -6.8], half: [1.6, 0.75], h: 0.65, yaw: N, zone: 'B' },
  'bridge-susp-nam': { id: 'bridge-susp-nam', pos: [0.0, -6.8], half: [1.6, 0.7], h: 0.65, yaw: N, zone: 'B' },
  'bridge-susp-cable': { id: 'bridge-susp-cable', pos: [-2.8, 6.6], half: [1.75, 0.65], h: 0.65, yaw: S, zone: 'B' },
  'bridge-tunnel-why': { id: 'bridge-tunnel-why', pos: [6.0, -6.8], half: [1.3, 0.8], h: 0.65, yaw: N, zone: 'C' },
  'bridge-tunnel-today': { id: 'bridge-tunnel-today', pos: [12.2, -6.8], half: [1.4, 0.65], h: 0.65, yaw: N, zone: 'C' },
  'bridge-tunnel-dig': { id: 'bridge-tunnel-dig', pos: [9.4, 6.6], half: [1.7, 0.7], h: 0.65, yaw: S, zone: 'C' },
  'bridge-dam': { id: 'bridge-dam', pos: [18.8, -6.8], half: [1.5, 0.8], h: 0.6, yaw: N, zone: 'D' },
  'bridge-compare': { id: 'bridge-compare', pos: [24.6, -6.8], half: [1.6, 0.65], h: 0.65, yaw: N, zone: 'D' },
  'bridge-korea': { id: 'bridge-korea', pos: [19.2, 6.6], half: [1.8, 0.7], h: 0.65, yaw: S, zone: 'D' },
  'bridge-quiz': { id: 'bridge-quiz', pos: [25.0, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 bridge stations 와 같아야 한다) */
export const STATION_COUNT = 14;
