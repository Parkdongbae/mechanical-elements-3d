// 차 움직임(자전거 모형)·관측(차로 중심 오차·방향 오차·앞쪽 굽음)·모범 운전. 순수 계산.

import type { Track } from './track';

export const WHEELBASE = 2.9;
export const SPEED = 8; // m/s
export const MAX_STEER = 0.5; // rad(앞바퀴)
export const STEER_RATE = 1.6; // rad/s
/** 바퀴가 차로 선을 넘는 오차(차로 폭 3.6 m, 차 폭 약 1.9 m) */
export const LANE_OUT = 0.85;
/** 이만큼 벗어나면 도로 밖 → 도로로 되돌린다 */
export const ROAD_OUT = 3.6;

export interface Car {
  x: number;
  z: number;
  yaw: number;
  steer: number;
  /** 가까운 중심선 점 번호 */
  i: number;
  /** 지나온 길이(바퀴 수 셈) */
  dist: number;
}

export interface Obs {
  /** 차로 중심 오차(m, + = 왼쪽) */
  e: number;
  /** 방향 오차(rad, + = 왼쪽을 봄) */
  psi: number;
  /** 앞쪽 굽음(1/m, + = 왼쪽으로 굽음) */
  kap: number;
  /** 지금 자리 곡률 */
  k: number;
  i: number;
}

export function placeCar(c: Car, t: Track, i: number): void {
  const p = t.pt(i);
  c.x = p.x;
  c.z = p.z;
  c.yaw = p.th;
  c.steer = 0;
  c.i = i;
}

export function newCar(t: Track, i = 0): Car {
  const c: Car = { x: 0, z: 0, yaw: 0, steer: 0, i: 0, dist: 0 };
  placeCar(c, t, i);
  return c;
}

export function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function observe(c: Car, t: Track): Obs {
  const i = t.nearest(c.x, c.z, c.i);
  c.i = i;
  const p = t.pt(i);
  // 왼쪽 = (cos θ, −sin θ)
  const e = (c.x - p.x) * Math.cos(p.th) - (c.z - p.z) * Math.sin(p.th);
  return { e, psi: wrap(c.yaw - p.th), kap: t.kAhead(i), k: p.k, i };
}

/** 신경망 입력(대략 −1…1 범위로) */
export function features(o: Obs): [number, number, number] {
  return [o.e / 1.5, o.psi / 0.35, o.kap * 12];
}

/** 조향 명령을 따라 한 걸음(조향은 STEER_RATE 로만 바뀐다) */
export function stepCar(c: Car, cmd: number, dt: number, speed = SPEED): void {
  const want = Math.max(-MAX_STEER, Math.min(MAX_STEER, cmd));
  const ds = Math.max(-STEER_RATE * dt, Math.min(STEER_RATE * dt, want - c.steer));
  c.steer += ds;
  c.yaw += ((speed * Math.tan(c.steer)) / WHEELBASE) * dt;
  c.x += Math.sin(c.yaw) * speed * dt;
  c.z += Math.cos(c.yaw) * speed * dt;
  c.dist += speed * dt;
}

/** 모범 운전(앞쪽 굽음만큼 미리 꺾고, 오차는 부드럽게 바로잡는다) */
export function expert(o: Obs): number {
  return Math.atan(WHEELBASE * o.kap) - 0.2 * o.e - 0.8 * o.psi;
}
