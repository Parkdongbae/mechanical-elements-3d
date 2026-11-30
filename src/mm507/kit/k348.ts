// 348 축 한 바퀴에 두 번 왕복(스나이더 재봉틀 바늘) 전용 키트 — 상수·닫힌 식 운동·십자 홈·연결봉·안내 틀 윤곽.
// 설계표 docs/mm507-sheets/348.md 의 치수 그대로.
import * as THREE from 'three';
import { circlePath, pathFrom, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

export const K348 = {
  O: [0, 1.15] as V2,
  DISK_R: 0.9,
  D: 0.64,
  LR: 1.4,
  SLOT_HL: 0.8,
  SLOT_W: 0.16,
  THETA0: 0.5235988,
  PERIOD: 8
} as const;

export interface State348 {
  theta: number;
  beta: number;
  mu: number;
  M: V2;
  P1: V2;
  P2: V2;
  T: V2;
}

/** t 에서의 모든 자세 — 원판 각만 시간으로, 나머지는 닫힌 식 */
export function state348(t: number): State348 {
  const r = K348.D / 2;
  const theta = K348.THETA0 + (2 * Math.PI * t) / K348.PERIOD;
  const beta = Math.atan2(r * Math.sin(2 * theta), K348.LR + r * Math.cos(2 * theta));
  const mu = 2 * theta - Math.PI / 2 - beta;
  const M: V2 = [K348.O[0] + r * Math.cos(mu), K348.O[1] + r * Math.sin(mu)];
  const e: V2 = [-Math.sin(beta), Math.cos(beta)];
  return {
    theta,
    beta,
    mu,
    M,
    P1: [M[0] + r * e[0], M[1] + r * e[1]],
    P2: [M[0] - r * e[0], M[1] - r * e[1]],
    T: [M[0] + K348.LR * e[0], M[1] + K348.LR * e[1]]
  };
}

/** 십자 홈 구멍(원판 로컬: x = 홈 a₁, y = 홈 a₂) */
export function crossSlot348(): THREE.Path {
  const pts: V2[] = [
    [0.8, -0.08], [0.8, 0.08], [0.08, 0.08], [0.08, 0.8], [-0.08, 0.8], [-0.08, 0.08],
    [-0.8, 0.08], [-0.8, -0.08], [-0.08, -0.08], [-0.08, -0.8], [0.08, -0.8], [0.08, -0.08]
  ];
  return pathFrom(pts);
}

/** 연결봉 윤곽(원점 = 바늘대 핀, 아래로 1.86) + 구멍 셋 */
export function rodB348(): THREE.Shape {
  const s = stadiumShape(0, 0, 0, -1.86, 0.14);
  s.holes.push(circlePath(0, 0, 0.032), circlePath(0, -1.08, 0.032), circlePath(0, -1.72, 0.032));
  return s;
}

/** 안내 틀 윤곽: 바깥 직사각 + 세로 홈 */
export function guideFrame348(): THREE.Shape {
  const s = shapeFrom([[-0.22, 2.08], [0.22, 2.08], [0.22, 3.05], [-0.22, 3.05]]);
  s.holes.push(pathFrom([[-0.08, 2.13], [0.08, 2.13], [0.08, 3.0], [-0.08, 3.0]]));
  return s;
}
