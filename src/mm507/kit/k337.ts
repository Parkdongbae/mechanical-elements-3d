// 337 짧은 진동 막대 평행 운동 전용 키트 — 상수·닫힌 식 운동(state337)·테이퍼 팔·납작 링크·받침 윤곽.
// 설계표 docs/mm507-sheets/337.md 의 치수 그대로.
import * as THREE from 'three';
import { circlePath, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

export const K337 = {
  /** 빔 축 */
  OB: [1.6, 2.65] as V2,
  RB: 2.0,
  /** 반지름 막대 고정 핀 */
  R: [-1.85, 1.775] as V2,
  RR: 1.5,
  /** 짧은 진동 막대 길이 */
  CL: 0.875,
  /** 피스톤 막대가 서는 세로선 */
  X0: -0.3771,
  AMP: 0.15708,
  PERIOD: 6,
  ZC: 0.01,
  LP: 1.3
} as const;

export interface State337 {
  phi: number;
  A: V2;
  B: V2;
  M: V2;
  /** 반지름 막대 각(R→B) */
  rodAng: number;
  /** 진동 막대 각(A→B) */
  vibAng: number;
}

/** t 에서의 모든 자세 — 빔 각만 시간으로, 나머지는 닫힌 식 */
export function state337(t: number): State337 {
  const phi = K337.AMP * Math.sin((2 * Math.PI * t) / K337.PERIOD);
  const A: V2 = [K337.OB[0] - K337.RB * Math.cos(phi), K337.OB[1] - K337.RB * Math.sin(phi)];
  const R = K337.R;
  const wx = R[0] - A[0];
  const wy = R[1] - A[1];
  const d = Math.hypot(wx, wy);
  const a = (K337.CL * K337.CL - K337.RR * K337.RR + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K337.CL * K337.CL - a * a));
  const mx = A[0] + (a * wx) / d;
  const my = A[1] + (a * wy) / d;
  // x 가 큰 해
  const B: V2 = [mx + (h * -wy) / d, my + (h * wx) / d];
  const M: V2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  return { phi, A, B, M, rodAng: Math.atan2(B[1] - R[1], B[0] - R[0]), vibAng: Math.atan2(B[1] - A[1], B[0] - A[0]) };
}

/** 두 원(원점 r0, (L, 0) r1)을 바깥 접선으로 이은 테이퍼 팔 윤곽 점 */
export function taperArm337(L: number, r0: number, r1: number, n = 16): V2[] {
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
export function beam337(): THREE.Shape {
  const s = shapeFrom(taperArm337(K337.RB, 0.2, 0.06));
  s.holes.push(circlePath(0, 0, 0.056), circlePath(K337.RB, 0, 0.027));
  return s;
}

/** 반지름 막대: 스타디움 + 구멍 둘 0.027 */
export function link337(L: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}

/** 진동 막대: 스타디움 + 끝 구멍 0.027 둘 + 가운데 구멍 0.029(틈 0.004) */
export function vib337(): THREE.Shape {
  const s = stadiumShape(0, 0, K337.CL, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(K337.CL / 2, 0, 0.029), circlePath(K337.CL, 0, 0.027));
  return s;
}

/** 위가 반원(15° 간격)인 받침 윤곽: 아래 두 점 + 반원 끝점에서 시작 */
export function post337(base: [V2, V2], c: V2, r: number): THREE.Shape {
  const pts: V2[] = [base[0], base[1]];
  for (let k = 0; k <= 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return shapeFrom(pts);
}
