// 333 특수한 평행 운동(스콧 러셀 직선 기구) 전용 키트 — 상수·닫힌 식 운동(state333)·납작 막대·빔 윤곽
// 설계표 docs/mm507-sheets/333.md 의 치수·식 그대로(「키트 추가」 절).
import * as THREE from 'three';
import { circlePath, extrude, lathe, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';
import { circleIntersect } from './misc';

export const K333 = {
  G1: [-1.05, 1.2] as V2, // 고정 축 G1
  G2: [0.8139, 0.318] as V2, // 고정 축 G2
  L: 1.1, // G1B = BL = BR = M2G2
  R2: 0.85, // RG2 = BM2 (흔들 막대·세로 링크)
  BETA0: 0.436332, // 빔 각 평균 25°
  BETA_A: 0.150098, // 빔 각 진폭 8.6°
  X_LINE: -1.0303, // 곧은 막대의 세로선 x
  ROD_LEN: 1.0, // 곧은 막대 길이
  PERIOD: 6 // 한 주기(초)
};

export interface State333 {
  beta: number; // 빔이 오른쪽 아래로 기운 각(rad)
  e: V2; // L → R 단위 방향
  B: V2; // 빔 가운데
  R: V2; // 빔 오른쪽 끝
  L: V2; // 빔 왼쪽 끝
  M2: V2; // 아래 평행 링크 꼭짓점
  delta: number; // 링크 점 L 의 곧은 선 편차(L.x − X_LINE)
}

const B_MID: V2 = [-0.0531, 1.6649]; // 가운데 자세의 B (두 해 가운데 가까운 쪽 고르기)

/** t(초) → 자세. 닫힌 식: β = BETA0 − BETA_A·cos(2πt/PERIOD) */
export function state333(t: number): State333 {
  const beta = K333.BETA0 - K333.BETA_A * Math.cos((2 * Math.PI * t) / K333.PERIOD);
  const e: V2 = [Math.cos(beta), -Math.sin(beta)];
  const { G1, G2, L: LL, R2 } = K333;
  const M2: V2 = [G2[0] - LL * e[0], G2[1] - LL * e[1]];
  const s1 = circleIntersect(G1, LL, M2, R2, true);
  const s2 = circleIntersect(G1, LL, M2, R2, false);
  const d = (p: V2 | null): number => (p ? Math.hypot(p[0] - B_MID[0], p[1] - B_MID[1]) : 1e9);
  const B = (d(s1) <= d(s2) ? s1 : s2) ?? B_MID;
  const R: V2 = [B[0] + LL * e[0], B[1] + LL * e[1]];
  const L: V2 = [B[0] - LL * e[0], B[1] - LL * e[1]];
  return { beta, e, B, R, L, M2, delta: L[0] - K333.X_LINE };
}

/** 납작 막대 윤곽: 로컬 원점 = 첫 핀, +x 가 둘째 핀. 눈(반지름 eyeR)이 막대 반폭 halfW 보다 커서 한 윤곽으로 합침.
 *  구멍은 첫 눈 holeR0, 둘째 눈 holeR1(고정 축에 끼는 눈은 0.032, 핀은 0.027) */
export function flatLink333(len: number, halfW: number, eyeR: number, holeR0 = 0.027, holeR1 = holeR0): THREE.Shape {
  const a = Math.asin(halfW / eyeR);
  const x0 = eyeR * Math.cos(a);
  const s = new THREE.Shape();
  s.moveTo(x0, halfW);
  s.lineTo(len - x0, halfW);
  s.absarc(len, 0, eyeR, Math.PI - a, -(Math.PI - a), true);
  s.lineTo(x0, -halfW);
  s.absarc(0, 0, eyeR, -a, a - 2 * Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, holeR0), circlePath(len, 0, holeR1));
  return s;
}

/** 선분 (p→q) 과 원 (c, r) 의 교점 가운데 원 중심에서 가까운 쪽이 아닌, p 쪽 첫 교점(이분법) */
function segCircle(p: V2, q: V2, c: V2, r: number): V2 {
  const f = (u: number): number => Math.hypot(p[0] + (q[0] - p[0]) * u - c[0], p[1] + (q[1] - p[1]) * u - c[1]) - r;
  let lo = 0;
  let hi = 1;
  // p 는 한쪽(안/밖), q 는 반대쪽에 있어야 한다
  const sLo = Math.sign(f(lo));
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(f(mid)) === sLo) lo = mid;
    else hi = mid;
  }
  const u = (lo + hi) / 2;
  return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
}

/** 빔 윤곽: 로컬 원점 = 가운데 B, +x 가 R 쪽. 가운데 두툼한 육각 + 끝 원(0.065) + 가운데 통(0.13), 구멍 셋 */
export function beam333(): THREE.Shape {
  const HL = 1.1;
  const rEnd = 0.065;
  const rMid = 0.13;
  const top0: V2 = [0, 0.11]; // 가운데 윗점
  const top1: V2 = [HL, 0.05]; // 끝 윗점
  // 윗변이 가운데 통·끝 원과 만나는 점 (오른쪽 반; 왼쪽은 좌우 대칭)
  const pMid = segCircle([0.2, 0.11 + (0.05 - 0.11) * (0.2 / HL)], top0, [0, 0], rMid); // 통 밖 → 통 안 방향
  const pEnd = segCircle(top0, top1, [HL, 0], rEnd);
  const [x1, y1] = pMid;
  const [xe, ye] = pEnd;
  const th1 = Math.atan2(y1, x1);
  const phi = Math.atan2(ye, xe - HL); // 오른쪽 끝 원 위 점의 각(90°~180°)
  const psi = Math.PI - phi; // 왼쪽 끝 원 쪽 같은 점의 각
  const s = new THREE.Shape();
  s.moveTo(x1, y1);
  s.lineTo(xe, ye);
  s.absarc(HL, 0, rEnd, phi, -phi, true); // 오른쪽 끝을 돌아 아래로
  s.lineTo(x1, -y1);
  s.absarc(0, 0, rMid, -th1, -(Math.PI - th1), true); // 가운데 통 아래쪽
  s.lineTo(-xe, -ye);
  s.absarc(-HL, 0, rEnd, -psi, psi - 2 * Math.PI, true); // 왼쪽 끝을 돌아 위로
  s.lineTo(-x1, y1);
  s.absarc(0, 0, rMid, Math.PI - th1, th1, true); // 가운데 통 위쪽
  s.closePath();
  s.holes.push(circlePath(-HL, 0, 0.027), circlePath(0, 0, 0.027), circlePath(HL, 0, 0.027));
  return s;
}

/** 모양을 z0~z1 깊이로 압출 */
export function zExt(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number, c = 0, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 둘레 원통(깊이 z0~z1) */
export function zRod(r: number, z0: number, z1: number, c0 = 0, c1 = 0, segs = 32): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, c0, c1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** z 축 둘레 관 */
export function zTube(rIn: number, rOut: number, z0: number, z1: number, c = 0, segs = 48): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, c), segs);
  g.rotateX(Math.PI / 2);
  return g;
}
