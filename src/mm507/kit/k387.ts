// 387 조수에 맞는 부두 계단 전용 키트 — 상수 K387 · 물높이(water387) · 닫힌 식 자세(state387) · 사다리꼴 배(boat387) · 끝이 둥근 막대(bar387).
// 설계표 docs/mm507-sheets/387.md 의 치수·식 그대로. 물높이 w(t) 하나만 시간표다.
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { zExt } from './k336';

/** 설계표 상수 — 큰 평행사변형(부두 핀 A · 세로 간격 V · 막대 길이 LB) + 발판 배치 SK */
export const K387 = {
  /** 부두 기둥 핀 A(옆 널이 걸리는 점) */
  A: [1.20, 1.794] as V2,
  /** 옆 널 ↔ 난간 막대 세로 간격 V(난간 핀 = A + V, B + V) */
  V: [0, 0.55] as V2,
  /** 옆 널·난간 길이(두 기둥 핀 사이) — 늘 그대로 */
  LB: 2.6,
  /** 발판 핀 s_k(B 에서 옆 널 따라, k = 1…7) */
  SK: [0.36, 0.67, 0.98, 1.29, 1.60, 1.91, 2.22] as number[],
  /** 발판 깊이(핀 P_k 에서 왼쪽 가장자리 Q_k 까지) */
  STEP_D: 0.22,
  /** 매단 막대 각(rad, 68.199°) — 삼각형 모양이 고정이라 늘 같음 */
  ROD_ANG: 1.190290,
  /** 물높이 w(t) = W_MID + W_AMP·cos(2π·t/T) — 주기 10 초 */
  W_MID: 0.937,
  W_AMP: 0.487,
  T: 10
};

export interface State387 {
  /** 물높이 */
  w: number;
  /** 옆 널·난간 기울기(부두 핀 A 둘레) */
  beta: number;
  /** 바깥 기둥 핀 B(옆 널) */
  B: V2;
  /** 발판 핀 P_k 7개 */
  P: V2[];
  /** 발판 왼쪽 가장자리(매단 막대 아래 핀) Q_k 7개 */
  Q: V2[];
  /** 매단 막대 위 핀(난간 위) H_k 7개 */
  H: V2[];
}

/** 물높이 — t 0 밀물 1.424, t 5 썰물 0.450 */
export function water387(t: number): number {
  return K387.W_MID + K387.W_AMP * Math.cos((2 * Math.PI * t) / K387.T);
}

/** t(초) → 자세. 물높이 w 하나의 닫힌 식 */
export function state387(t: number): State387 {
  const w = water387(t);
  const By = w + 0.37; // 갑판 w + 0.12 + 핀 높이 0.25
  const beta = Math.asin((K387.A[1] - By) / K387.LB);
  const ux = Math.cos(beta);
  const uy = Math.sin(beta);
  const B: V2 = [K387.A[0] - K387.LB * ux, By];
  const P = K387.SK.map((s) => [B[0] + s * ux, B[1] + s * uy] as V2);
  const Q = P.map((p) => [p[0] - K387.STEP_D, p[1]] as V2);
  const H = P.map((p) => [p[0], p[1] + K387.V[1]] as V2);
  return { w, beta, B, P, Q, H };
}

/** 사다리꼴 배 — 모양 좌표는 (0, w) 기준 상대, 모델에서 그룹 위치 = (B.x, w) 로 움직인다 */
export function boat387(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'boat';
  const hull = mesh(
    zExt(shapeFrom([[-0.32, 0.12], [0.32, 0.12], [0.22, -0.10], [-0.22, -0.10]]), -0.24, 0.24),
    paint(0x8a5a3a)
  );
  hull.name = 'boatHull';
  g.add(hull);
  return g;
}

/** 끝이 둥근 막대(옆 널·난간) — 그룹 좌표 x 0~len, 폭 2·halfH, 깊이 [zFront − 0.06, zFront] */
export function bar387(len: number, halfH: number, zFront: number): THREE.BufferGeometry {
  return zExt(stadiumShape(0, 0, len, 0, halfH), zFront - 0.06, zFront);
}
