// 에너지 문제 해결 작업실 구역 공통 꼴 — 방 크기, 구역 경계, 전시대 9개(본 전시 8 + 퀴즈)의 자리.
// 방: 폭(x) 50 m × 깊이(z) 24 m, 높이 7.2 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽(−x)에서 동쪽(+x)으로 걷는다.
// 문: 서쪽 벽 가운데 = 새 에너지와 저장의 관(`future`), 동쪽 벽 가운데 = 박물관 로비(판정 21).
// 겉모습: 하루가 흐르는 작업실 — 서쪽은 낮 하늘, 동쪽으로 갈수록 노을을 지나 밤하늘. 벽 아래는 나무 공구 선반, 천장은 흰 트러스.
// 구역(서 → 동):
//   들어가는 곳              x −25 ~ −21.5
//   A 문제를 알고 방법을 골라요  x −21.5 ~ −4.5   (걸음 ①②③)
//   B 그리고 만들어요           x −4.5 ~ 8.5      (걸음 ④⑤, ★ 회로 잇기는 북쪽 벽 앞)
//   C 돌아보고 나눠요           x 8.5 ~ 17.5      (걸음 ⑥)
//   D 내일을 생각해요           x 17.5 ~ 25
// 빈자리: 가운데 통로 |z| < 2.2, 띠 자리(경계 x ± 0.6), 구역 입구 패널(경계 x + 0.6 ~ 1.4, z 8.4 ~ 11), 벽에서 0.9 m 안쪽, 문 앞(|x| > 23.4, |z| < 3).

export interface Zone {
  /** 이 구역이 단 본 전시대 수 */
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const ROOM_W = 50;
export const ROOM_D = 24;
export const ROOM_H = 7.2;
export const X_START = -25;
export const X_A = -21.5;
export const X_B = -4.5;
export const X_C = 8.5;
export const X_D = 17.5;
export const X_END = 25;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** ★ 회로 마당: 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 2.0;
export const YARD_FRONT = -7.0;
export const YARD_W = 7.0;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-23.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId = 'lab-problem' | 'lab-info' | 'lab-choose' | 'lab-design' | 'lab-make' | 'lab-eval' | 'lab-card' | 'lab-tomorrow' | 'lab-quiz';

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
  'lab-problem': { id: 'lab-problem', pos: [-17.4, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'lab-info': { id: 'lab-info', pos: [-13.0, 6.6], r: 2.3, yaw: S, zone: 'A', plinth: 'box' },
  'lab-choose': { id: 'lab-choose', pos: [-8.6, -6.6], r: 2.3, yaw: N, zone: 'A', plinth: 'box' },
  'lab-design': { id: 'lab-design', pos: [YARD_X, -5.7], r: 3.4, yaw: N, zone: 'B', plinth: 'wall' },
  'lab-make': { id: 'lab-make', pos: [3.4, 6.6], r: 2.3, yaw: S, zone: 'B', plinth: 'box' },
  'lab-eval': { id: 'lab-eval', pos: [12.8, -6.6], r: 2.3, yaw: N, zone: 'C', plinth: 'box' },
  'lab-card': { id: 'lab-card', pos: [13.6, 6.6], r: 2.3, yaw: S, zone: 'C', plinth: 'box' },
  'lab-tomorrow': { id: 'lab-tomorrow', pos: [20.8, 6.6], r: 2.3, yaw: S, zone: 'D', plinth: 'box' },
  'lab-quiz': { id: 'lab-quiz', pos: [21.0, -6.4], r: 1.3, yaw: N, zone: 'D', plinth: 'round' }
};

/** 본 전시대 수 + 퀴즈(registry 의 lab stations 와 같아야 한다) */
export const STATION_COUNT = 9;
