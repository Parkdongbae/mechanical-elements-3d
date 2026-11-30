// 327 롤러 안내 평행 운동 전용 키트 — 상수·닫힌 식 운동(state327)·롤러·윤곽·z 축 부품 도우미
// 설계표 docs/mm507-sheets/327.md 의 치수·식 그대로(326 키트를 기다리지 않고 독립으로 짬).
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { extrude, hexPrism, lathe, mesh, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';

export const K327 = {
  C: [0, 2.29] as V2,
  CRANK_R: 0.25,
  ROD_L: 0.95,
  ROLLER_R: 0.1,
  ROLLER_X: 0.26,
  SY0: 1.3735,
  PERIOD: 6
};

export interface State327 {
  theta: number;
  P: V2;
  Sy: number;
  beta: number;
  phiL: number;
  phiR: number;
  pistonTop: number;
}

/** t 에서의 모든 자세 — 닫힌 식 */
export function state327(t: number): State327 {
  const theta = (2 * Math.PI * t) / K327.PERIOD;
  const P: V2 = [K327.CRANK_R * Math.cos(theta), K327.C[1] + K327.CRANK_R * Math.sin(theta)];
  const Sy = P[1] - Math.sqrt(K327.ROD_L * K327.ROD_L - P[0] * P[0]);
  const beta = Math.atan2(P[0], P[1] - Sy);
  const phiL = (Sy - K327.SY0) / K327.ROLLER_R;
  return { theta, P, Sy, beta, phiL, phiR: -phiL, pistonTop: Sy - 0.77 };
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

/** 두 원(반지름 r1 @ (0,0), r2 @ (L,0))을 바깥 접선으로 이은 팔 윤곽 */
export function taperArm(L: number, r1: number, r2: number): THREE.Shape {
  const sp = (r1 - r2) / L;
  const cp = Math.sqrt(1 - sp * sp);
  const a = Math.PI / 2 - Math.asin(sp);
  const s = new THREE.Shape();
  s.moveTo(r1 * sp, r1 * cp);
  s.lineTo(L + r2 * sp, r2 * cp);
  s.absarc(L, 0, r2, a, -a, true);
  s.lineTo(r1 * sp, -r1 * cp);
  s.absarc(0, 0, r1, -a, -(3 * Math.PI) / 2 - Math.asin(sp), true);
  s.closePath();
  return s;
}

/**
 * 롤러(청동): 굴림 면 반지름 0.10·폭 0.064, 양쪽 테 반지름 0.125·두께 0.012, 굴대 구멍 0.022 — 축 = z(깊이 0.006~0.094).
 * 앞 테에 노란 줄(굴러가는 것이 보이게). 몸통 메시 하나를 돌려준다(이름표가 이 메시를 가리키게).
 */
export function roller327(material: THREE.Material): THREE.Mesh {
  const prof: V2[] = [
    [0.022, 0.006],
    [0.125, 0.006],
    [0.125, 0.018],
    [0.1, 0.018],
    [0.1, 0.082],
    [0.125, 0.082],
    [0.125, 0.094],
    [0.022, 0.094],
    [0.022, 0.006]
  ];
  const g = lathe(prof, 64);
  g.rotateX(Math.PI / 2);
  const body = mesh(g, material);
  const stripe = mesh(new THREE.BoxGeometry(0.08, 0.014, 0.0015), paint(0xf2b619));
  stripe.name = 'rollerStripe';
  stripe.position.set(0.07, 0, 0.0948);
  body.add(stripe);
  return body;
}
