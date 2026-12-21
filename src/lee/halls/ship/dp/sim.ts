// ★ 시추선 자리 지키기 — 계산(모형 값). 평면(x 동쪽, z 남쪽 = 북쪽은 −z)에서 배의 위치·속도, 바다의 힘(바람·파도·해류), 추진기 4개의 힘.
// 숫자는 모두 「모형 값」(실제 배의 값 아님). 힘의 단위는 「눈금」, 길이는 모형 장면의 m.
//   가속도 = ACC × (남는 힘) − DRAG × 속도 → 남는 힘이 0 이면 멈추고, 남는 힘이 있으면 그쪽으로 점점 빨라진다.

export type Level = 0 | 1;
export interface V2 {
  x: number;
  z: number;
}

/** 과녁 원 반지름 · 관이 버티는 한계 반지름(넘으면 실패) · 머물러야 하는 시간(초) */
export const TARGET_R = 10;
export const LIMIT_R = 19;
export const HOLD_T = 15;
export const ACC = 0.5;
export const DRAG = 1.0;
/** 추진기 한 개의 최대 힘 · 「맞음」으로 보는 남는 힘 */
export const THR_MAX = 4;
export const TOL = 0.4;
/** 바람이 바뀌는 때(보통 단계, 출발 뒤 초) · 바뀌는 데 걸리는 시간 */
export const WIND_T0 = 7;
export const WIND_DT = 6;
export const WIND_FROM = 300;
export const WIND_TO = 345;

const rad = (d: number): number => (d * Math.PI) / 180;
/** 나침반 방위(북 0, 동 90)와 크기 → 벡터(북쪽 = −z) */
export const vecOf = (bearing: number, len: number): V2 => ({ x: Math.sin(rad(bearing)) * len, z: -Math.cos(rad(bearing)) * len });

export interface Sea {
  wind: V2;
  wave: V2;
  curr: V2;
  sum: V2;
  /** 바람이 지금 미는 방위 */
  windBearing: number;
  /** 바람을 맞는 면의 비율(0.3 ~ 1) */
  exposure: number;
}

/** 배 머리 방위 h 에서 바람 방위 w 가 미는 힘의 비율: 옆에서 맞을수록 크다 */
export function exposure(windBearing: number, heading: number): number {
  return 0.3 + 0.7 * Math.abs(Math.sin(rad(windBearing - heading)));
}

/** 출발 뒤 tRun 초의 바다 힘. 쉬움: 고정, 보통: 바람 방향이 돌아가고 배 머리에 따라 바람 힘이 달라진다 */
export function seaAt(level: Level, tRun: number, heading: number): Sea {
  let wb = WIND_FROM;
  if (level === 1) {
    const k = Math.min(1, Math.max(0, (tRun - WIND_T0) / WIND_DT));
    const e = k * k * (3 - 2 * k);
    wb = WIND_FROM + (WIND_TO - WIND_FROM) * e;
  }
  const ex = level === 1 ? exposure(wb, heading) : 1;
  const wind = vecOf(wb, 2.6 * ex);
  const wave = vecOf(20, 1.4);
  const curr = vecOf(90, 2.2);
  return { wind, wave, curr, sum: { x: wind.x + wave.x + curr.x, z: wind.z + wave.z + curr.z }, windBearing: wb, exposure: ex };
}

export interface Ship {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export function stepShip(s: Ship, dt: number, fx: number, fz: number): void {
  // 안정한 적분(작은 걸음으로 나눈다)
  const n = Math.max(1, Math.ceil(dt / 0.02));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.vx += (ACC * fx - DRAG * s.vx) * h;
    s.vz += (ACC * fz - DRAG * s.vz) * h;
    s.x += s.vx * h;
    s.z += s.vz * h;
  }
}

export type WhyKind = 'good' | 'same' | 'short' | 'over' | 'wind' | null;

/**
 * 틀린 까닭 판정. thr = 추진기 합력, sea = 바다 합력, res = 남는 힘(= thr + sea), windFresh = 바람이 바뀐 지 얼마 안 됨.
 * - 추진기가 바다 합력과 같은 쪽(내적 > 0)이면 'same'(더 빨리 밀려가요)
 * - 남는 힘이 허용 안이면 'good'
 * - 바람이 막 바뀌었으면 'wind'
 * - 남는 힘이 바다 합력과 같은 쪽이면 'short'(모자람), 반대쪽이면 'over'(너무 큼). 방향이 비스듬해 남는 힘이 옆으로 생기면 'short' 글(남는 힘이 길다)
 */
export function judge(thr: V2, sea: V2, windFresh: boolean): WhyKind {
  const res = { x: thr.x + sea.x, z: thr.z + sea.z };
  const rl = Math.hypot(res.x, res.z);
  const sl = Math.hypot(sea.x, sea.z);
  if (rl <= TOL) return 'good';
  const tl = Math.hypot(thr.x, thr.z);
  if (tl > 0.3 && thr.x * sea.x + thr.z * sea.z > 0) return 'same';
  if (windFresh) return 'wind';
  const along = res.x * sea.x + res.z * sea.z;
  if (along < 0 && rl > TOL && Math.abs(along) / Math.max(sl, 0.01) > TOL * 0.7) return 'over';
  return 'short';
}
