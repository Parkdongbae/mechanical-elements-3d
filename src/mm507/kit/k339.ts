// 339 직동 기관 평행 운동(스콧 러셀) 전용 키트 — 상수·닫힌 식 운동(state339)·테이퍼 팔·납작 링크·틀·홈 받침 윤곽.
// 설계표 docs/mm507-sheets/339.md 의 치수 그대로.
import * as THREE from 'three';
import { circlePath, pathFrom, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

export const K339 = {
  /** 고정 핀 F */
  F: [0.35, 1.785] as V2,
  AA: 0.64,
  /** 크랭크 축 */
  K: [0.35, 2.9] as V2,
  CRANK_R: 0.28,
  ROD_L: 1.3,
  PSI0: -1.570796,
  PERIOD: 6,
  ZP: 0.14,
  LP: 0.82
} as const;

export interface State339 {
  psi: number;
  Kp: V2;
  Cy: number;
  theta: number;
  B: V2;
  A: V2;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state339(t: number): State339 {
  const psi = K339.PSI0 + (2 * Math.PI * t) / K339.PERIOD;
  const Kp: V2 = [K339.K[0] + K339.CRANK_R * Math.cos(psi), K339.K[1] + K339.CRANK_R * Math.sin(psi)];
  const dx = Kp[0] - K339.F[0];
  const Cy = Kp[1] - Math.sqrt(K339.ROD_L * K339.ROD_L - dx * dx);
  const theta = Math.asin((K339.F[1] - Cy) / (2 * K339.AA));
  const B: V2 = [K339.F[0] - 2 * K339.AA * Math.cos(theta), K339.F[1]];
  const A: V2 = [K339.F[0] - K339.AA * Math.cos(theta), K339.F[1] - K339.AA * Math.sin(theta)];
  return { psi, Kp, Cy, theta, B, A };
}

/** 두 원(원점 r0, (L, 0) r1)을 바깥 접선으로 이은 테이퍼 팔 윤곽 점 */
export function taperArm339(L: number, r0: number, r1: number, n = 16): V2[] {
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

/** 납작 링크: 스타디움(폭 0.08) + 구멍 둘 0.027 */
export function link339(L: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}

/** 틀 윤곽(세계 xy): 아치꼴 + 아래 아치(실린더 자리) + 구멍 셋(타원·크랭크 축·F 핀) */
export function frame339(): THREE.Shape {
  const pts: V2[] = [
    [-0.2, 0.18], [-0.14, 1.2], [-0.1, 1.9], [-0.04, 2.4], [0.06, 2.75], [0.2, 2.98], [0.35, 3.06], [0.5, 2.98],
    [0.64, 2.75], [0.74, 2.4], [0.8, 1.9], [0.84, 1.2], [0.9, 0.18], [0.65, 0.18], [0.65, 1.3]
  ];
  for (let k = 1; k < 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([0.3 + 0.35 * Math.cos(a), 1.3 + 0.35 * Math.sin(a)]);
  }
  pts.push([-0.05, 1.3], [-0.05, 0.18]);
  const s = shapeFrom(pts);
  const ell: V2[] = [];
  for (let k = 0; k < 24; k++) {
    const a = (k * 15 * Math.PI) / 180;
    ell.push([0.35 + 0.28 * Math.cos(a), 2.16 + 0.29 * Math.sin(a)]);
  }
  s.holes.push(pathFrom(ell), circlePath(0.35, 2.9, 0.046), circlePath(0.35, 1.785, 0.027));
  return s;
}

/** 홈 받침 D 윤곽(세계 xy) + 가로 홈(x −1.01~−0.76, y 1.743~1.827) */
export function slotBracket339(): THREE.Shape {
  const pts: V2[] = [[-1.11, 1.9], [-0.6, 1.9], [-0.6, 1.7], [-0.08, 1.7], [-0.08, 0.18], [-0.29, 0.18]];
  for (let k = 1; k <= 9; k++) {
    const a = ((90 - k * 10) * Math.PI) / 180;
    pts.push([-1.11 + 0.82 * Math.sin(a), 0.18 + 1.377 * Math.cos(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(pathFrom([[-1.01, 1.743], [-0.76, 1.743], [-0.76, 1.827], [-1.01, 1.827]]));
  return s;
}
