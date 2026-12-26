// 로봇의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 자리(SLOTS).
// 방: 폭(x) 48 m × 깊이(z) 24 m, 높이 6.6 m(평평한 천장과 네모 등판 — 묶음 'bot:ceiling'), 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽.
// 문: 앞 관(되먹임과 제어의 관) = 서쪽 벽 가운데, 박물관 로비 = 서쪽 벽 북쪽과 동쪽 벽 가운데(마지막 관이라 나가는 문도 로비로 간다).
// 구역(서 → 동, docs/tech-text/robot/bot.md 2절 차례):
//   들어가는 곳               x −24 ~ −20
//   A 말이 먼저 나왔어요       x −20 ~ −10    「로봇」이라는 말 · 로봇은 무엇으로 이루어졌나
//   B 공장에서 일해요         x −10 ~ 3      공장에서 일한 로봇 팔 · ★ 로봇 팔 관절로 상자 옮기기 · 길을 따라 짐을 나르는 로봇 (x = −10 에 주황 문틀)
//   C 집과 화성과 병원에서     x 3 ~ 13.5     집과 가게의 로봇 · 화성을 달린 로봇 · 의사를 돕는 로봇 팔
//   D 걷고, 함께 일해요        x 13.5 ~ 24    두 발로 걷는 로봇 · 사람과 함께 일하는 로봇 · 퀴즈
// 지킬 빈자리: 가운데 통로 |z| < 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 1.0 · z 9.3(문틀이 있는 B 는 z 7.2), 문 앞(|x| > 22.4 이고 |z| < 5), ★ 마당 x −6.9 ~ −0.1 · z −11.6 ~ −7.2.

export const ROOM_W = 48;
export const ROOM_D = 24;
export const ROOM_H = 6.6;

/** 구역 경계(x) */
export const X_START = -24;
export const X_A = -20;
export const X_B = -10;
export const X_C = 3;
export const X_D = 13.5;
export const X_END = 24;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 주황 문틀 자리(x)와 기둥 안쪽 면(|z|) */
export const PORTAL_X = X_B;
export const PORTAL_IN = 8.8;
/** ★ 로봇 팔 마당 */
export const YARD_X = -3.5;
export const YARD_FRONT = -7.2;
export const YARD_BACK = -11.6;
export const YARD_W = 6.8;
/** 서쪽 벽의 로비 문 자리(z) — 앞 관 문은 z = 0 */
export const DOOR_LOBBY_Z = -7;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-22.3, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'bot-word'
  | 'bot-parts'
  | 'bot-arm'
  | 'bot-arm-lab'
  | 'bot-agv'
  | 'bot-service'
  | 'bot-space'
  | 'bot-medical'
  | 'bot-hubo'
  | 'bot-together'
  | 'bot-quiz';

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
  'bot-word': { id: 'bot-word', pos: [-15.2, -6.8], half: [1.2, 0.75], h: 0.8, yaw: N, zone: 'A' },
  'bot-parts': { id: 'bot-parts', pos: [-14.6, 6.6], half: [1.45, 0.75], h: 0.75, yaw: S, zone: 'A' },
  'bot-arm': { id: 'bot-arm', pos: [-5.7, 6.6], half: [1.45, 0.85], h: 0.7, yaw: S, zone: 'B' },
  'bot-arm-lab': { id: 'bot-arm-lab', pos: [YARD_X, -5.9], half: [3.2, 2.2], h: 0, yaw: N, zone: 'B' },
  'bot-agv': { id: 'bot-agv', pos: [-0.2, 6.6], half: [1.5, 0.9], h: 0.7, yaw: S, zone: 'B' },
  'bot-service': { id: 'bot-service', pos: [8.3, -6.8], half: [1.6, 0.75], h: 0.75, yaw: N, zone: 'C' },
  'bot-space': { id: 'bot-space', pos: [6.5, 6.6], half: [1.6, 0.8], h: 0.7, yaw: S, zone: 'C' },
  'bot-medical': { id: 'bot-medical', pos: [11.2, 6.6], half: [1.2, 0.8], h: 0.75, yaw: S, zone: 'C' },
  'bot-hubo': { id: 'bot-hubo', pos: [18.4, -6.8], half: [1.6, 0.7], h: 0.65, yaw: N, zone: 'D' },
  'bot-together': { id: 'bot-together', pos: [17.0, 6.6], half: [1.4, 0.75], h: 0.35, yaw: S, zone: 'D' },
  'bot-quiz': { id: 'bot-quiz', pos: [21.0, 6.6], half: [0.8, 0.7], h: 0.75, yaw: S, zone: 'D' }
};

/** 전시대 수(퀴즈 포함 — registry 의 bot stations 와 같아야 한다) */
export const STATION_COUNT = 11;
