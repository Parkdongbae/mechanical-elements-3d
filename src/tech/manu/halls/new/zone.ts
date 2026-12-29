// 새 제조의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 56 m × 깊이(z) 24 m, 높이 6.4 m(평평한 천장 — 묶음 'mnew:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(반도체와 자동화의 관) = 서쪽 벽 가운데(닫혀 있으면 로비), 동쪽 벽 가운데 = 박물관 로비(여섯 관 가운데 마지막 관).
// 구역(서 → 동, docs/tech-text/manu/new.md 1절 차례. 때의 차례가 아니라 이야기 묶음이라 띠에 해를 적지 않는다):
//   들어가는 곳                 x −28 ~ −24
//   A 쌓아 만들어요              x −24 ~ −12    깎을까, 쌓을까 · 빛으로 굳혀 쌓기 · 녹여 쌓기 (x = −12.9 에 층층이 쌓은 문)
//   B 설계에서 제품까지           x −12 ~ 3      층 두께와 받침 · 설계 도면 · ★ 제품 개발 과정
//   C 새 재료를 섞어요           x 3 ~ 13.4     플라스틱에 섬유 · 가볍고 센 까닭 · 어디에 쓰고
//   D 스마트 공장과 다시 쓰기      x 13.4 ~ 28    스마트 공장 · 재활용 · 생각 카드 · 견줌 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 26.4 이고 |z| < 5), ★ 마당 x −5.4 ~ 1.4 · z −11.6 ~ −7.4.

export const ROOM_W = 56;
export const ROOM_D = 24;
export const ROOM_H = 6.4;

/** 구역 경계(x) */
export const X_START = -28;
export const X_A = -24;
export const X_B = -12;
export const X_C = 3;
export const X_D = 13.4;
export const X_END = 28;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 층층이 쌓은 문 자리(x) */
export const GATE_X = -12.95;
/** ★ 제품 개발 마당 */
export const YARD_X = -2;
export const YARD_FRONT = -7.4;
export const YARD_BACK = -11.6;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-26.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'new-add-vs-cut'
  | 'new-resin'
  | 'new-melt'
  | 'new-layer'
  | 'new-cad'
  | 'new-product-game'
  | 'new-fiber-why'
  | 'new-fiber-lab'
  | 'new-fiber-use'
  | 'new-smart'
  | 'new-recycle'
  | 'new-think'
  | 'new-compare'
  | 'new-quiz';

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
  'new-add-vs-cut': { id: 'new-add-vs-cut', pos: [-20.6, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'new-resin': { id: 'new-resin', pos: [-18.4, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'A' },
  'new-melt': { id: 'new-melt', pos: [-15.6, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'A' },
  'new-layer': { id: 'new-layer', pos: [-8.6, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'B' },
  'new-cad': { id: 'new-cad', pos: [-5.0, 6.6], half: [1.7, 0.75], h: 0.7, yaw: S, zone: 'B' },
  'new-product-game': { id: 'new-product-game', pos: [YARD_X, -6.2], half: [3.2, 2.2], h: 0, yaw: N, zone: 'B' },
  'new-fiber-why': { id: 'new-fiber-why', pos: [5.6, -6.8], half: [1.4, 0.75], h: 0.7, yaw: N, zone: 'C' },
  'new-fiber-lab': { id: 'new-fiber-lab', pos: [10.4, -6.8], half: [1.5, 0.75], h: 0.7, yaw: N, zone: 'C' },
  'new-fiber-use': { id: 'new-fiber-use', pos: [8.6, 6.6], half: [1.6, 0.75], h: 0.7, yaw: S, zone: 'C' },
  'new-smart': { id: 'new-smart', pos: [16.6, -6.8], half: [1.8, 0.75], h: 0.7, yaw: N, zone: 'D' },
  'new-recycle': { id: 'new-recycle', pos: [16.8, 6.6], half: [1.5, 0.75], h: 0.7, yaw: S, zone: 'D' },
  'new-think': { id: 'new-think', pos: [20.8, 6.6], half: [1.4, 0.7], h: 0.75, yaw: S, zone: 'D' },
  'new-compare': { id: 'new-compare', pos: [22.6, -6.8], half: [1.7, 0.65], h: 0.6, yaw: N, zone: 'D' },
  'new-quiz': { id: 'new-quiz', pos: [24.4, 6.6], half: [0.9, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 new stations 와 같아야 한다) */
export const STATION_COUNT = 14;
