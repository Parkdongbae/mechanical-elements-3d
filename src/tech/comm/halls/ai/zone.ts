// 인공지능 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 8 m(이동 통신·위성관과 같은 꼴), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(이동 통신·위성관) = 서쪽 벽 가운데, 박물관 로비 = 동쪽 벽 가운데(통신 박물관의 마지막 관).
// 구역(서 → 동, docs/tech-text/comm/ai.md 1절):
//   들어가는 곳              x −26 ~ −23.4
//   A 기계에게 묻다           x −23.4 ~ −12.5   벽 너머의 답 · 이름과 두 겨울 · 규칙으로 시키기
//   B 본보기로 배우다         x −12.5 ~ 3       본보기에서 답까지 · ★ 본보기로 가르치기 · 눈밭의 늑대 · 퍼셉트론
//   C 글자와 말과 그림        x 3 ~ 13.5        신경망 · 다음 낱말 · 잡음을 걷은 그림
//   D 활용과 영향             x 13.5 ~ 26       우리 곁의 인공지능 · 저울 · 생각 카드 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.2, 띠 자리 경계 x ± 0.6, 구역 입구 패널 경계 x + 1.0 · z 9.3, 문 앞(|x| > 24.2 이고 |z| < 4).

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 8;

/** 구역 경계(x) */
export const X_START = -26;
export const X_A = -23.4;
export const X_B = -12.5;
export const X_C = 3;
export const X_D = 13.5;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.4, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'ai-question'
  | 'ai-name'
  | 'ai-rules'
  | 'ai-learn'
  | 'ai-teach'
  | 'ai-bias'
  | 'ai-perceptron'
  | 'ai-layers'
  | 'ai-word'
  | 'ai-picture'
  | 'ai-use'
  | 'ai-balance'
  | 'ai-think'
  | 'ai-quiz';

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
  'ai-question': { id: 'ai-question', pos: [-20.4, -6.8], half: [1.6, 0.8], h: 0.65, yaw: N, zone: 'A' },
  'ai-rules': { id: 'ai-rules', pos: [-15.2, -6.8], half: [1.8, 0.8], h: 0.65, yaw: N, zone: 'A' },
  'ai-name': { id: 'ai-name', pos: [-17.2, 6.8], half: [2.3, 0.9], h: 0.6, yaw: S, zone: 'A' },
  'ai-learn': { id: 'ai-learn', pos: [-9.0, -6.8], half: [1.8, 0.8], h: 0.65, yaw: N, zone: 'B' },
  'ai-teach': { id: 'ai-teach', pos: [-6.6, 7.0], half: [2.5, 1.75], h: 0.62, yaw: S, zone: 'B' },
  'ai-bias': { id: 'ai-bias', pos: [-2.4, -6.8], half: [1.8, 0.9], h: 0.6, yaw: N, zone: 'B' },
  'ai-perceptron': { id: 'ai-perceptron', pos: [0.2, 6.8], half: [1.5, 0.8], h: 0.65, yaw: S, zone: 'B' },
  'ai-layers': { id: 'ai-layers', pos: [5.8, -6.8], half: [1.6, 0.9], h: 0.55, yaw: N, zone: 'C' },
  'ai-word': { id: 'ai-word', pos: [8.6, 6.8], half: [1.7, 0.8], h: 0.65, yaw: S, zone: 'C' },
  'ai-picture': { id: 'ai-picture', pos: [10.8, -6.8], half: [1.4, 0.75], h: 0.6, yaw: N, zone: 'C' },
  'ai-use': { id: 'ai-use', pos: [17.0, 6.8], half: [1.9, 1.1], h: 0.6, yaw: S, zone: 'D' },
  'ai-balance': { id: 'ai-balance', pos: [17.0, -6.8], half: [1.6, 0.75], h: 0.6, yaw: N, zone: 'D' },
  'ai-think': { id: 'ai-think', pos: [22.4, 6.8], half: [1.4, 0.9], h: 0.6, yaw: S, zone: 'D' },
  'ai-quiz': { id: 'ai-quiz', pos: [22.4, -6.8], half: [0.8, 0.7], h: 0.75, yaw: N, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 ai stations 와 같아야 한다) */
export const STATION_COUNT = 14;
