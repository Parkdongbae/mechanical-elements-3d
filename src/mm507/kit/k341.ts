// 341 메뚜기 빔 기관 전용 키트 — 상수·닫힌 식 운동(state341)·빔 윤곽(beam341)·링크 윤곽(link341)·받침(stand341)·핀(pin341)
// 설계표 docs/mm507-sheets/341.md 의 치수·식 그대로. 크랭크 각만 시간표, 나머지는 원–원 교점.
import * as THREE from 'three';
import { steel } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { postShape, zExt, zHex, zRod, zTube } from './k336';

export const K341 = {
  O: [-1.45, 2.95] as V2, // 반지름 막대 B 의 벽 핀
  A0: [1.014, 0.545] as V2, // 기둥 아래 핀
  C: [-0.16, 0.56] as V2, // 크랭크 축
  CRANK_R: 0.22,
  ROD_L: 2.05,
  B_L: 1.35,
  QE: 1.35,
  QR: 1.4,
  PILLAR_L: 2.4255,
  ZC: 0.1,
  PERIOD: 6
};

export interface State341 {
  theta: number;
  P: V2;
  Q: V2;
  E: V2;
  R: V2;
  phi: number; // 빔 각
  alpha: number; // 반지름 막대 B 각
  beta: number; // 연결 막대 각
  psi: number; // 기둥 A 각
}

/** t(초) → 자세. 크랭크 각만 시간표 */
export function state341(t: number): State341 {
  const K = K341;
  const theta = (2 * Math.PI * t) / K.PERIOD;
  const P: V2 = [K.C[0] + K.CRANK_R * Math.cos(theta), K.C[1] + K.CRANK_R * Math.sin(theta)];
  // Q = 원 (O, B_L) 과 원 (P, ROD_L) 의 교점 중 오른쪽 위 해
  const wx = P[0] - K.O[0];
  const wy = P[1] - K.O[1];
  const d = Math.hypot(wx, wy);
  const a = (K.B_L * K.B_L - K.ROD_L * K.ROD_L + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K.B_L * K.B_L - a * a));
  const mx = K.O[0] + (a * wx) / d;
  const my = K.O[1] + (a * wy) / d;
  const Q: V2 = [mx + (h * -wy) / d, my + (h * wx) / d];
  // E: 세로선 x = O.x 위에서 Q 로부터 B_L(=QE) 인 아래쪽 점 → 피스톤 막대가 정확히 곧음
  const dx = Q[0] - K.O[0];
  const E: V2 = [K.O[0], Q[1] - Math.sqrt(Math.max(0, K.QE * K.QE - dx * dx))];
  const k = K.QR / K.QE;
  const R: V2 = [Q[0] + k * (Q[0] - E[0]), Q[1] + k * (Q[1] - E[1])];
  return {
    theta,
    P,
    Q,
    E,
    R,
    phi: Math.atan2(R[1] - E[1], R[0] - K.O[0]),
    alpha: Math.atan2(Q[1] - K.O[1], Q[0] - K.O[0]),
    beta: Math.atan2(Q[1] - P[1], Q[0] - P[0]),
    psi: Math.atan2(R[1] - K.A0[1], R[0] - K.A0[0])
  };
}

/** 빔(로컬 +x 가 R 쪽, 원점 = E): 윗변 곧게·아랫변 사인 불룩 + 눈 둘 + 가운데 통, 구멍 셋, z 0.18~0.26.
 *  몸통은 눈 구멍과 겹치지 않게 양 끝을 눈 원 속(x 0.04 / 2.71)에서 끝낸다. 눈·통은 0.002 얇게 해 같은 면 겹침이 없다 */
export function beam341(): THREE.BufferGeometry {
  const LEN = 2.75;
  const low = (x: number): number => -0.07 - 0.15 * Math.sin((Math.PI * x) / LEN);
  const x0 = 0.04;
  const x1 = LEN - 0.04;
  const pts: V2[] = [[x0, 0.07], [x1, 0.07]];
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const x = x1 - ((x1 - x0) * i) / N;
    pts.push([x, low(x)]);
  }
  const body = shapeFrom(pts);
  body.holes.push(circlePath(1.35, 0, 0.032));
  const eye = (cx: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(cx, 0, 0.09, 0, Math.PI * 2, false);
    s.holes.push(circlePath(cx, 0, 0.032));
    return s;
  };
  return merge([zExt(body, 0.18, 0.26, 0, 32), zExt(eye(0), 0.182, 0.258, 0, 40), zExt(eye(LEN), 0.182, 0.258, 0, 40), zExt(eye(1.35), 0.182, 0.258, 0, 40)]);
}

/** 링크 윤곽: 양끝 둥근 막대(반폭 w) + 구멍 0.032 둘. eye 는 끝 눈 반지름(막대 반폭 이하면 막대 안에 들어가 윤곽은 같다) */
export function link341(L: number, w: number, eye: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, Math.max(w, eye));
  s.holes.push(circlePath(0, 0, 0.032), circlePath(L, 0, 0.032));
  return s;
}

/** 바닥에서 올라와 반원 머리로 끝나는 받침(크랭크 받침·기둥 받침). 반원 오른쪽 아래 점 = cx + r */
export function stand341(cx: number, cy: number, x0: number, x1: number, r: number, hole: number): THREE.Shape {
  const s = postShape(x0, x1, 0.18, cx, cy, r, cx + r);
  s.holes.push(circlePath(cx, cy, hole));
  return s;
}

/** 핀(원점에서 z 축): 막대 0.03 z0~z1, 받침 고리들(z 구간 [a, b]), 끝 너트 z1−0.025~z1. 고리·너트 안쪽은 막대 속(0.028)이라 닿는 면이 겹치지 않는다 */
export function pin341(z0: number, z1: number, spacers: [number, number][], nut = true): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.Mesh[] = [mesh(zRod(0.03, z0, nut ? z1 - 0.002 : z1, 0, 0, 24), steel())];
  for (const [a, b] of spacers) parts.push(mesh(zTube(0.028, 0.05, a, b, 0, 32), steel()));
  if (nut) parts.push(mesh(zHex(0.06, z1 - 0.025, z1, 0.028), steel()));
  g.add(...parts);
  return g;
}
