// 338 반지름 막대가 위에 있는 평행 운동 전용 키트 — 상수·닫힌 식 운동(state338)·테이퍼 팔·납작 링크·받침 윤곽.
// 설계표 docs/mm507-sheets/338.md 의 치수 그대로.
import * as THREE from 'three';
import { circlePath, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

export const K338 = {
  /** 빔 축 */
  O: [-1.16, 2.2] as V2,
  RB: 2.4,
  /** 반지름 막대 고정 핀 */
  R: [0.11, 2.67] as V2,
  RR: 1.155,
  QE: 0.47,
  LAM: 1.89,
  X0: 1.2176,
  AMP: 0.15708,
  PERIOD: 6,
  ZC: 0.01,
  LP: 1.0
} as const;

export interface State338 {
  phi: number;
  E: V2;
  Q: V2;
  P: V2;
  /** 반지름 막대 각(R→Q) */
  rodAng: number;
  /** 진동 막대 각(Q→P) */
  vibAng: number;
}

/** t 에서의 모든 자세 — 빔 각만 시간으로, 나머지는 닫힌 식 */
export function state338(t: number): State338 {
  const phi = K338.AMP * Math.sin((2 * Math.PI * t) / K338.PERIOD);
  const E: V2 = [K338.O[0] + K338.RB * Math.cos(phi), K338.O[1] + K338.RB * Math.sin(phi)];
  const R = K338.R;
  const wx = R[0] - E[0];
  const wy = R[1] - E[1];
  const d = Math.hypot(wx, wy);
  const a = (K338.QE * K338.QE - K338.RR * K338.RR + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K338.QE * K338.QE - a * a));
  const mx = E[0] + (a * wx) / d;
  const my = E[1] + (a * wy) / d;
  // x 가 큰 해: m − h·n, n = (−w.y, w.x)/d
  const Q: V2 = [mx - (h * -wy) / d, my - (h * wx) / d];
  const P: V2 = [Q[0] + K338.LAM * (E[0] - Q[0]), Q[1] + K338.LAM * (E[1] - Q[1])];
  return { phi, E, Q, P, rodAng: Math.atan2(Q[1] - R[1], Q[0] - R[0]), vibAng: Math.atan2(P[1] - Q[1], P[0] - Q[0]) };
}

/** 두 원(원점 r0, (L, 0) r1)을 바깥 접선으로 이은 테이퍼 팔 윤곽 점 */
export function taperArm338(L: number, r0: number, r1: number, n = 16): V2[] {
  const al = Math.acos((r0 - r1) / L);
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -al + (2 * al * i) / n;
    pts.push([L + r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let i = 1; i < 2 * n; i++) {
    const a = al + ((2 * Math.PI - 2 * al) * i) / (2 * n);
    pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return pts;
}

/** 빔(로컬 +x 가 끝): 테이퍼 윤곽 + 축 구멍 0.056 + 끝 구멍 0.027 */
export function beam338(): THREE.Shape {
  const s = shapeFrom(taperArm338(K338.RB, 0.25, 0.07));
  s.holes.push(circlePath(0, 0, 0.056), circlePath(K338.RB, 0, 0.027));
  return s;
}

/** 반지름 막대: 스타디움 + 구멍 둘 0.027 */
export function link338(L: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}

/** 진동 막대(Q–E–P): 스타디움 + 구멍 셋 0.027 */
export function vib338(): THREE.Shape {
  const L = K338.QE * K338.LAM;
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(K338.QE, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}

/** 위가 반원(15° 간격)인 받침 윤곽 + 구멍 */
export function post338(base: [V2, V2], c: V2, r: number, hole: number): THREE.Shape {
  const pts: V2[] = [base[0], base[1]];
  for (let k = 0; k <= 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(c[0], c[1], hole));
  return s;
}
