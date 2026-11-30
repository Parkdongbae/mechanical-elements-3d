// 342 옛 대기압 빔 양수 기관 전용 키트 — 상수·닫힌 식 운동(state342)·사슬 점(chainPoint342)·사슬 고리(chainLink342)·아치 머리(arch342)·베어링(bearing342)
// 설계표 docs/mm507-sheets/342.md 의 치수·식 그대로. 빔 각만 시간표, 사슬 감김·피스톤·펌프는 닫힌 식.
import * as THREE from 'three';
import { annularSector, circlePath, extrude, merge, pathFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { postShape, zExt } from './k336';

export const K342 = {
  F: [0, 2.25] as V2,
  RA: 1.5,
  A0L: 2.70526, // 왼쪽 고리 각(빔 로컬 155°)
  A0R: 0.43633, // 오른쪽 고리 각(25°)
  AMP: 0.191986,
  PERIOD: 6,
  ZB: 0.15,
  PITCH: 0.076,
  NL: 18,
  NR: 17,
  LL: 1.368,
  LR: 1.292
};

export interface State342 {
  psi: number;
  wL: number;
  wR: number;
  hL: number; // 피스톤 머리 윗면
  hR: number; // 추 윗면
  pistonTop: number;
  bucketTop: number;
  phase: 'steam' | 'condense';
}

export function state342(t: number): State342 {
  const K = K342;
  const w = (2 * Math.PI * t) / K.PERIOD;
  const psi = K.AMP * Math.cos(w);
  const dpsi = -K.AMP * Math.sin(w); // 부호만 단계 판정에 쓴다
  const wL = K.A0R - psi;
  const wR = K.A0R + psi;
  const hL = K.F[1] - K.LL + K.RA * wL;
  const hR = K.F[1] - K.LR + K.RA * wR;
  return { psi, wL, wR, hL, hR, pistonTop: hL - 0.85, bucketTop: hR - 0.91, phase: dpsi < 0 ? 'steam' : 'condense' };
}

/** 사슬 길이 s 의 점과 진행 방향 각(세계 좌표) */
export function chainPoint342(side: 'L' | 'R', s: number, psi: number): { x: number; y: number; ang: number } {
  const K = K342;
  if (side === 'L') {
    const wL = K.A0R - psi;
    if (s <= K.RA * wL) {
      const a = K.A0L + psi + s / K.RA;
      return { x: K.RA * Math.cos(a), y: K.F[1] + K.RA * Math.sin(a), ang: a + Math.PI / 2 };
    }
    return { x: -K.RA, y: K.F[1] - (s - K.RA * wL), ang: -Math.PI / 2 };
  }
  const wR = K.A0R + psi;
  if (s <= K.RA * wR) {
    const a = K.A0R + psi - s / K.RA;
    return { x: K.RA * Math.cos(a), y: K.F[1] + K.RA * Math.sin(a), ang: a - Math.PI / 2 };
  }
  return { x: K.RA, y: K.F[1] - (s - K.RA * wR), ang: -Math.PI / 2 };
}

/** 사슬 고리 하나: 길이 0.10·폭 0.06 둥근 막대 고리, 구멍 폭 0.03, 두께 0.014(로컬 z ±0.007). 로컬 x 가 사슬 진행 방향 */
export function chainLink342(): THREE.BufferGeometry {
  const s = stadiumShape(-0.02, 0, 0.02, 0, 0.03);
  const hole = stadiumShape(-0.02, 0, 0.02, 0, 0.015)
    .getPoints(8)
    .map((p): V2 => [p.x, p.y]);
  s.holes.push(pathFrom(hole));
  return extrude(s, 0.014, 0, 12);
}

/** 아치 머리: 몸 z 0.09~0.21 + 양쪽 테 z 0.09~0.11·0.19~0.21 (원점 = 빔 받침점, 각 a0~a1 rad) */
export function arch342(a0: number, a1: number): THREE.BufferGeometry {
  return merge([
    zExt(annularSector(1.36, 1.47, a0, a1), 0.09, 0.21, 0, 48),
    zExt(annularSector(1.47, 1.55, a0, a1), 0.09, 0.11, 0, 48),
    zExt(annularSector(1.47, 1.55, a0, a1), 0.19, 0.21, 0, 48)
  ]);
}

/** 베어링 윤곽 + 구멍 0.052 (원점 = 빔 받침점 F, 아래 2.03) */
export function bearing342(): THREE.Shape {
  const s = postShape(-0.18, 0.18, 2.03, 0, 2.25, 0.18, 0.18);
  s.holes.push(circlePath(0, 2.25, 0.052));
  return s;
}
