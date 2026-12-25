// 합쳐서 새로워지는 기술의 관 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 11개(본 전시 10 + 퀴즈)의 자리.
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7.6 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 박물관 로비, 동쪽 벽 가운데 = 똑똑해진 공장·건물·농장의 관(`smart`, 아직 닫혀 있으면 박물관 로비).
// 겉모습: 띠 공방 — 벽 위를 흐르는 다섯 색 띠(로비와 같은 색), 천장 아래에서 서 → 동으로 갈수록 한 가닥으로 꼬이는 띠, 색 실패, 전시대마다 합쳐진 갈래의 띠가 내려와 꼬인 기둥.
// 구역(서 → 동):
//   들어가는 곳              x −26 ~ −22.5
//   A 합치면 달라져요         x −22.5 ~ −6.5   (★ 카드 공방은 북쪽 벽 앞)
//   B 이어지고 빌려 오고      x −6.5 ~ 6
//   C 몸과 만나는 기술        x 6 ~ 14.5
//   D 길과 생활로            x 14.5 ~ 26
// 빈자리: 가운데 통로 |z| < 2.2, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 0.6 ~ 1.4, z 8.4 ~ 11), 벽에서 0.9 m 안쪽, 문 앞(|x| > 24.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 7.6;
export const X_START = -26;
export const X_A = -22.5;
export const X_B = -6.5;
export const X_C = 6;
export const X_D = 14.5;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 카드 공방: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = -11.6;
export const YARD_FRONT = -7.2;
export const YARD_W = 6.4;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'blend-card'
  | 'blend-phone'
  | 'blend-trio'
  | 'blend-iot'
  | 'blend-nature'
  | 'blend-wear'
  | 'blend-print'
  | 'blend-drive'
  | 'blend-fourth'
  | 'blend-think'
  | 'blend-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침이 차지해도 되는 반지름(m) */
  r: number;
  /** 앞면이 보는 방향(rad, 0 = 북쪽 줄 → 남쪽을 봄, π = 남쪽 줄 → 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
  plinth: 'round' | 'box' | 'wall';
}

const N = 0;
const S = Math.PI;

export const SLOTS: Record<StationId, Slot> = {
  'blend-phone': { id: 'blend-phone', pos: [-18.8, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'blend-card': { id: 'blend-card', pos: [YARD_X, -5.9], r: 3.2, yaw: N, zone: 'A', plinth: 'wall' },
  'blend-trio': { id: 'blend-trio', pos: [-14.0, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'blend-iot': { id: 'blend-iot', pos: [-1.2, -6.6], r: 2.3, yaw: N, zone: 'B', plinth: 'box' },
  'blend-nature': { id: 'blend-nature', pos: [0.4, 6.6], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'blend-wear': { id: 'blend-wear', pos: [9.8, -6.6], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'blend-print': { id: 'blend-print', pos: [11.0, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'blend-drive': { id: 'blend-drive', pos: [18.2, -6.6], r: 2.3, yaw: N, zone: 'D', plinth: 'box' },
  'blend-fourth': { id: 'blend-fourth', pos: [18.4, 6.6], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'blend-think': { id: 'blend-think', pos: [23.0, 6.6], r: 2.0, yaw: S, zone: 'D', plinth: 'box' },
  'blend-quiz': { id: 'blend-quiz', pos: [23.4, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 blend stations 와 같아야 한다) */
export const STATION_COUNT = 11;
