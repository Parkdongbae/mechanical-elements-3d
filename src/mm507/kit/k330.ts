// 330 연장 피스톤 막대 안내 전용 키트 — 상수·닫힌 식 운동(state330)·갈래 연결 막대·z 축 부품 도우미
// 설계표 docs/mm507-sheets/330.md 의 치수·식 그대로(330.md 「키트 추가」 절).
import * as THREE from 'three';
import { circlePath, extrude, hexPrism, lathe, mesh, rodProfile, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { steel } from '../../models/materials';

export const K330 = {
  C: [0, 2.24] as V2, // 크랭크 축 중심 (x, y) — 실린더 축·막대·안내 A·크랭크 축이 한 세로선 x 0
  CRANK_R: 0.22, // 크랭크 반지름
  ROD_L: 1.05, // 크랭크 핀 ↔ 십자머리 핀(연결 막대 거리)
  FORK_IN: 0.74, // 갈래 안쪽 길이(십자머리 핀 → 크라운 밑)
  ROD_EXT: 0.67, // 십자머리 → 늘인 막대 위 끝
  PRONG_Z: 0.12, // 갈래 가닥 중심 z(±, 두께 0.05 → 바깥면 ±0.145)
  PERIOD: 6, // 한 주기(초)
  THETA0: -1.570796 // t 0 크랭크 각 — 크랭크가 아래(아래 사점, 판화 자세)
};

/** 한 시각의 자세 */
export interface State330 {
  theta: number; // 크랭크 각(rad, 반시계 +)
  P: V2; // 크랭크 핀 (x, y)
  X: number; // 십자머리 핀 높이 — 막대가 안내 A·누르개에 묶여 x 0 세로선만 오르내린다
  beta: number; // 연결 막대 기울기(rad, 위 끝이 +x 면 +)
  crownGap: number; // 늘인 막대 끝 ↔ 크라운 틈(0.74·cosβ − 0.67)
  pistonTop: number; // 피스톤 위 면 높이
}

/** t(초) → 자세. 닫힌 식: θ = THETA0 + 2π·t/PERIOD */
export function state330(t: number): State330 {
  const theta = K330.THETA0 + (2 * Math.PI * t) / K330.PERIOD;
  const P: V2 = [K330.CRANK_R * Math.cos(theta), K330.C[1] + K330.CRANK_R * Math.sin(theta)];
  const X = P[1] - Math.sqrt(K330.ROD_L * K330.ROD_L - P[0] * P[0]);
  const beta = Math.asin(P[0] / K330.ROD_L);
  return {
    theta,
    P,
    X,
    beta,
    crownGap: K330.FORK_IN * Math.cos(beta) - K330.ROD_EXT,
    pistonTop: X - K330.ROD_EXT
  };
}

/** 모양을 z0~z1 깊이로 압출 */
export function zExt(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number, c = 0, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 둘레 원통(깊이 z0~z1) */
export function zRod(r: number, z0: number, z1: number, c0 = 0, c1 = 0, segs = 40): THREE.BufferGeometry {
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

/** 육각 너트·머리 — 축 = z, 깊이 z0~z1 */
export function zHex(af: number, z0: number, z1: number, bore = 0): THREE.BufferGeometry {
  const g = hexPrism(af, z1 - z0, true, true, bore);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 갈래 연결 막대 한 몸 — 앞·뒤 갈래 + 크라운 + 외가닥(이름 그대로).
 *  로컬 원점 = 십자머리 핀 축, +y 가 크랭크 핀 쪽. 눈 구멍 0.032 ↔ 핀 0.03.
 *  설계표의 stadiumShape 수치(0.12·0.13)는 전체 폭이므로 반폭 0.06·0.065 로 넣는다
 *  (검산 절 "갈래 x 범위 ±(0.06 + …)", "위 끝 반원 반지름 0.065" 와 맞춤). */
export function forkRod330(): THREE.Group {
  const g = new THREE.Group();
  const Y_TOP = K330.FORK_IN + 0.04; // 갈래 끝 중심 = 크라운 중심 y 0.78
  // 갈래 윤곽: 폭 0.12(끝 반지름 0.06), 핀 눈 구멍 0.032
  const prongShape = (): THREE.Shape => {
    const s = stadiumShape(0, 0, 0, Y_TOP, 0.06);
    s.holes.push(circlePath(0, 0, 0.032));
    return s;
  };
  const prongF = mesh(zExt(prongShape(), K330.PRONG_Z - 0.025, K330.PRONG_Z + 0.025), steel());
  prongF.name = 'prongF'; // z 0.095~0.145
  const prongB = mesh(zExt(prongShape(), -K330.PRONG_Z - 0.025, -K330.PRONG_Z + 0.025), steel());
  prongB.name = 'prongB'; // z -0.145~-0.095
  // 크라운: 두 갈래 위 끝을 잇는 상자 (x ±0.06, y 0.74~0.82, z ±0.145)
  const crown = mesh(new THREE.BoxGeometry(0.12, 0.08, 0.29), steel());
  crown.name = 'crown';
  crown.position.y = Y_TOP;
  // 외가닥: 크라운 위(0.80)에서 위 눈(1.05)까지, 위 끝 반원 반지름 0.065 = 위 눈, 구멍 0.032
  const shankShape = stadiumShape(0, Y_TOP + 0.02, 0, K330.ROD_L, 0.065);
  shankShape.holes.push(circlePath(0, K330.ROD_L, 0.032));
  const shank = mesh(zExt(shankShape, -0.03, 0.03), steel());
  shank.name = 'shank';
  g.add(prongF, prongB, crown, shank);
  return g;
}
