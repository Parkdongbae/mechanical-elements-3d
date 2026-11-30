// 328 카트라이트의 평행 운동 전용 키트 — 상수·닫힌 식 운동(state328)·크랭크·연결 막대 윤곽·십자머리 윤곽
// 설계표 docs/mm507-sheets/328.md 의 치수·식 그대로.
import * as THREE from 'three';
import { steel, darkSteel } from '../../models/materials';
import { circlePath, mesh, stadiumShape, type V2 } from '../../models/parts/geom';
import { meshAngle } from './gear';
import { markPin } from './mm';
import { taperArm, zExt, zHex, zRod, zTube } from './k327';

export const K328 = {
  YG: 2.53,
  GEAR_X: 0.39,
  TEETH: 30,
  MODULE: 0.026,
  CRANK_R: 0.33,
  ROD_L: 1.0,
  HALF_W: 0.37,
  PINION_TEETH: 12,
  PINION_C: [0.39, 1.984] as V2,
  ALPHA0: -0.69813,
  PERIOD: 6,
  CRANK_R_OFFSET: 0.31416
};

export interface State328 {
  alpha: number;
  thetaR: number;
  thetaP: number;
  PL: V2;
  PR: V2;
  Y: number;
  gamma: number;
  pistonTop: number;
}

export function state328(t: number): State328 {
  const K = K328;
  const alpha = K.ALPHA0 + (2 * Math.PI * t) / K.PERIOD;
  const cL: V2 = [-K.GEAR_X, K.YG];
  const cR: V2 = [K.GEAR_X, K.YG];
  const thetaR = meshAngle(cL, K.TEETH, alpha, cR, K.TEETH);
  const thetaP = meshAngle(cR, K.TEETH, thetaR, K.PINION_C, K.PINION_TEETH);
  const PL: V2 = [-K.GEAR_X + K.CRANK_R * Math.cos(alpha), K.YG + K.CRANK_R * Math.sin(alpha)];
  const dx = PL[0] + K.HALF_W;
  const Y = PL[1] - Math.sqrt(K.ROD_L * K.ROD_L - dx * dx);
  const gamma = Math.atan2(dx, PL[1] - Y);
  return { alpha, thetaR, thetaP, PL, PR: [-PL[0], PL[1]], Y, gamma, pistonTop: Y - 0.88 };
}

/** 크랭크 팔 + 핀. 이름: crank<sfx>, crankPin<sfx>(원점 = 로컬 (0.33,0,0.14)) */
export function crank328(sfx: string): THREE.Group {
  const g = new THREE.Group();
  const arm = mesh(zExt(taperArm(K328.CRANK_R, 0.07, 0.045), 0.074, 0.11, 0.002), steel());
  arm.name = `crank${sfx}`;
  const pin = new THREE.Group();
  pin.name = `crankPin${sfx}`;
  pin.position.set(K328.CRANK_R, 0, 0.14);
  pin.add(
    mesh(zRod(0.025, -0.04, 0.04, 0, 0.003, 24), steel()),
    mesh(zTube(0.025, 0.04, -0.03, -0.02, 0, 32), steel()),
    mesh(zHex(0.05, 0.02, 0.045, 0.024), darkSteel())
  );
  markPin(pin, [0, 0, 0]);
  g.add(arm, pin);
  return g;
}

/** 연결 막대 윤곽: 아래 눈 (0,0)·위 눈 (0,1.0), 구멍 0.027 */
export function rod328(): THREE.Shape {
  const s = stadiumShape(0, 0, 0, K328.ROD_L, 0.05);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(0, K328.ROD_L, 0.027));
  return s;
}

/** 십자머리 윤곽(수평 막대 + 끝 원 + 가운데 아래로 내민 상자), 깊이 0.074~0.11 */
export function crossHead328(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = K328.HALF_W;
  const a = Math.atan2(0.04, 0.03);
  s.moveTo(-0.06, -0.06);
  s.lineTo(0.06, -0.06);
  s.lineTo(0.06, -0.04);
  s.lineTo(hw - 0.03, -0.04);
  s.absarc(hw, 0, 0.05, -(Math.PI - a), Math.PI - a, false);
  s.lineTo(0.06, 0.04);
  s.lineTo(-0.06, 0.04);
  s.lineTo(-hw + 0.03, 0.04);
  s.absarc(-hw, 0, 0.05, a, 2 * Math.PI - a, false);
  s.lineTo(-0.06, -0.04);
  s.closePath();
  return zExt(s, 0.074, 0.11, 0.002, 24);
}
