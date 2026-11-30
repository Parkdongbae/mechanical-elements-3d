// 329번 유성 기어 피스톤 안내(카르다노 원) 전용 키트 — 상수, 닫힌 식 상태, 손목 팔 윤곽. 설계표 docs/mm507-sheets/329.md
import * as THREE from 'three';
import { stadiumShape } from '../../models/parts/geom';
import type { V2 } from './belt';

export const K329 = {
  O: [0, 2.1] as V2, // 축(= 고정 안쪽 톱니 D 중심)
  E: 0.25, // 판 C 크랭크 핀 반지름(B 피치 반지름과 같다)
  B_TEETH: 20,
  D_TEETH: 40,
  MODULE: 0.025,
  PSI0: -0.15708, // 맞물림 위상 −π/20
  WRIST_ANG: 3.29867, // 손목 팔 B 로컬 각 π + π/20
  PHI0: 2.35619, // t 0 의 판 C 각 3π/4
  PERIOD: 6,
  ROD_DROP: 1.29
} as const;

export interface State329 {
  phi: number;
  Q: V2;
  psi: number;
  W: V2;
  pistonTop: number;
}

/** 판 C 각 φ 만 일정 회전. B 중심 Q, B 절대 회전 ψ = −φ − π/20, 손목 핀 W = (0, 2.10 + 0.50 sin φ) */
export function state329(t: number): State329 {
  const K = K329;
  const phi = K.PHI0 + (2 * Math.PI * t) / K.PERIOD;
  const Q: V2 = [K.O[0] + K.E * Math.cos(phi), K.O[1] + K.E * Math.sin(phi)];
  const psi = -phi + K.PSI0;
  const wa = psi + K.WRIST_ANG;
  const W: V2 = [Q[0] + K.E * Math.cos(wa), Q[1] + K.E * Math.sin(wa)];
  return { phi, Q, psi, W, pistonTop: W[1] - K.ROD_DROP + 0.06 };
}

/** B 로컬에서 손목 핀 중심 */
export function wristLocal329(): V2 {
  return [K329.E * Math.cos(K329.WRIST_ANG), K329.E * Math.sin(K329.WRIST_ANG)];
}

/** 손목 팔 윤곽(B 로컬): 중심 (0,0) 에서 손목 핀 자리까지의 스타디움 */
export function wristArm329(): THREE.Shape {
  const [x, y] = wristLocal329();
  return stadiumShape(0, 0, x, y, 0.07);
}
