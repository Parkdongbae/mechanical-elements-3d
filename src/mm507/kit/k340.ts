// 340 흔들 기둥 평행 운동 전용 키트 — 상수·닫힌 식 운동(state340)·테이퍼 윤곽·빔·링크
// 설계표 docs/mm507-sheets/340.md 의 치수·식 그대로(340.md 「키트 추가」 절).
import * as THREE from 'three';
import { circlePath, stadiumShape, type V2 } from '../../models/parts/geom';
import { doubleTaper, taperArm336 } from './k336';

export const K340 = {
  F: [-0.29, 0.46] as V2, // 기둥 아래 흔들 축
  LPIL: 1.9002, // 기둥 F–B
  CB: 1.3, // 빔 B–C, B–D
  AB: 0.71, // 빔 B–A
  E: [1.23, 2.36] as V2, // 벽 귀 고정 핀
  RE: 0.835, // 반지름 막대 E–A
  X0: 0.9852, // 피스톤 막대 세로선
  XG: -1.5762, // 플런저 세로선
  LR: 0.9, // 펌프 막대
  AMP: 0.244346,
  PERIOD: 6,
  ZC: 0.01,
  LP: 1.6
};

export interface State340 {
  phi: number;
  psi: number;
  B: V2;
  A: V2;
  C: V2;
  D: V2;
  G: V2;
}

/** t(초) → 자세. 빔 각만 시간표, 기둥 각 ψ 는 |A − E| = 0.835 에서 닫힌 식 */
export function state340(t: number): State340 {
  const phi = K340.AMP * Math.sin((2 * Math.PI * t) / K340.PERIOD);
  const ux = Math.cos(phi);
  const uy = Math.sin(phi);
  const wx = K340.F[0] + K340.AB * ux - K340.E[0];
  const wy = K340.F[1] + K340.AB * uy - K340.E[1];
  const w2 = wx * wx + wy * wy;
  const K = (K340.RE * K340.RE - w2 - K340.LPIL * K340.LPIL) / (2 * K340.LPIL);
  const delta = Math.atan2(wx, wy);
  let psi = delta + Math.acos(Math.max(-1, Math.min(1, K / Math.sqrt(w2))));
  while (psi > Math.PI) psi -= 2 * Math.PI;
  while (psi <= -Math.PI) psi += 2 * Math.PI;
  const B: V2 = [K340.F[0] + K340.LPIL * Math.sin(psi), K340.F[1] + K340.LPIL * Math.cos(psi)];
  const A: V2 = [B[0] + K340.AB * ux, B[1] + K340.AB * uy];
  const C: V2 = [B[0] + K340.CB * ux, B[1] + K340.CB * uy];
  const D: V2 = [B[0] - K340.CB * ux, B[1] - K340.CB * uy];
  const G: V2 = [K340.XG, D[1] - Math.sqrt(Math.max(0, 0.81 - (D[0] - K340.XG) * (D[0] - K340.XG)))];
  return { phi, psi, B, A, C, D, G };
}

export { taperArm336 as taperArm340 };

/** 이중 테이퍼 빔 윤곽 + 구멍 넷 */
export function beam340(): THREE.Shape {
  const pts = doubleTaper(1.3, 0.08, 1.3, 0.08, 0.2);
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.056), circlePath(1.3, 0, 0.027), circlePath(-1.3, 0, 0.027), circlePath(0.71, 0, 0.027));
  return s;
}

/** 링크: 양끝 둥근 막대(반폭 0.08) + 구멍 둘 0.027 */
export function link340(L: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}
