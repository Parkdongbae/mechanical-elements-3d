// 417 굽은 축으로 왕복 운동 전용 키트 — 상수·닫힌 식 운동(state417)·굽은 축 그룹·미끄럼쇠 그룹
// 설계표 docs/mm507-sheets/417.md 의 치수·식 그대로(417.md 「키트 추가」 절).
import * as THREE from 'three';
import { paint, steel, wood, bronze } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const ALPHA = (20 * Math.PI) / 180;

export const K417 = {
  YS: 1.66, // 축 높이
  ZS: 0.3, // 축 깊이
  YC: 0.62, // 공 높이
  ALPHA,
  L_P: 0.42, // 굽은 끝을 따라 소켓 중심까지
  L_ROD: 1.29, // 막대 길이(소켓 중심에서)
  XC0: -0.446955,
  AMP: 0.378529,
  OMEGA: 1.570796
};

export interface State417 {
  theta: number;
  d: THREE.Vector3;
  P: THREE.Vector3;
  xC: number;
  u: THREE.Vector3;
  len: number;
  e: number;
  quat: THREE.Quaternion;
}

/** 시각 t(초)의 모든 자세 — 결정적, 닫힌 식 */
export function state417(t: number): State417 {
  const theta = K417.OMEGA * t;
  const c = Math.cos(ALPHA);
  const s = Math.sin(ALPHA);
  const d = new THREE.Vector3(-c, -s * Math.cos(theta), s * Math.sin(theta));
  const P = new THREE.Vector3(0, K417.YS, K417.ZS).addScaledVector(d, K417.L_P);
  const xC = K417.XC0 + K417.AMP * Math.cos(theta);
  const C = new THREE.Vector3(xC, K417.YC, K417.ZS);
  const cp = C.clone().sub(P);
  const len = cp.length();
  const u = cp.clone().divideScalar(len);
  const e1 = d.clone();
  const e2 = u.clone().negate();
  const e3 = new THREE.Vector3().crossVectors(e1, e2);
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3));
  return { theta, d, P, xC, u, len, e: K417.L_ROD - len, quat };
}

/** x 축 둘레 원기둥(x0~x1, 중심 y=0 z=0) */
function xCyl(r: number, x0: number, x1: number, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 곧은 축(x 방향) 둘레 관 */
function xTube(rIn: number, rOut: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, 0.004), 48);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 굽은 축 A 그룹(θ 0 자세, 원점 = 굽는 점 K). 위치·rotation.x 는 모델이 정한다 */
export function shaft417(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'shaftGroup';
  const mSteel = steel();
  const shaft = mesh(xCyl(0.05, 0.01, 1.095), mSteel);
  shaft.name = 'shaft';
  const elbow = mesh(new THREE.SphereGeometry(0.05, 32, 20), steel());
  elbow.name = 'elbow';
  g.add(shaft, elbow);

  // 굽은 끝: 로컬 y 방향으로 만들고 방향 (−cos α, −sin α, 0) 으로 돌려 놓는다
  const dirB = new THREE.Vector3(-Math.cos(ALPHA), -Math.sin(ALPHA), 0);
  const bent = new THREE.Group();
  bent.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirB);
  const rodGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.64, 40);
  rodGeo.translate(0, 0.32, 0);
  const bentEnd = mesh(rodGeo, steel());
  bentEnd.name = 'bentEnd';
  const ringGeo = lathe(tubeProfile(0.05, 0.08, 0.198, 0.238, 0.004), 48);
  const ring = mesh(ringGeo, steel());
  ring.name = 'shoulderRing';
  const washGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.03, 40);
  washGeo.translate(0, 0.617, 0);
  const nutGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.028, 6);
  nutGeo.translate(0, 0.646, 0);
  const washer = mesh(merge([washGeo, nutGeo]), steel());
  washer.name = 'washerNut';
  bent.add(bentEnd, ring, washer);
  g.add(bent);

  // 칼라 둘(베어링 통 양 끝에서 0.02 띄움)
  const cL = mesh(xTube(0.05, 0.08, 0.12, 0.18), steel());
  cL.name = 'collarL';
  const cR = mesh(xTube(0.05, 0.08, 0.97, 1.03), steel());
  cR.name = 'collarR';
  g.add(cL, cR);

  // 손잡이 크랭크: 팔 상자(파랑) + 손잡이 축, 끝에 나무 손잡이
  const arm = new THREE.BoxGeometry(0.05, 0.5, 0.06);
  arm.translate(1.085, 0.21, 0); // x 1.06~1.11, y −0.04~0.46
  const pin = xCyl(0.03, 1.1, 1.28, 24);
  pin.translate(0, 0.42, 0);
  const crank = mesh(merge([arm, pin]), paint(0x2f6db5));
  crank.name = 'crankHandle';
  const grip = xCyl(0.045, 1.14, 1.29, 28);
  grip.translate(0, 0.42, 0);
  const gripMesh = mesh(grip, wood(0xc8a060));
  gripMesh.name = 'crankGrip';
  g.add(crank, gripMesh);
  return g;
}

/** 미끄럼쇠 C 그룹(홈 받침 위, 원점 x = 0 → 모델이 position.x = xC). 미끄럼쇠·받이 고리·공 */
export function slide417(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'slideGroup';
  const x0 = 0.24;
  const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(xb - xa, yb - ya, zb - za);
    b.translate((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2);
    return b;
  };
  // 윗판: 구멍 반지름 0.06 — 모양 (x, z−0.30), 아래(−y)로 0.03 눌러 y 0.59~0.62
  const sh = new THREE.Shape();
  sh.moveTo(-x0, -0.11);
  sh.lineTo(x0, -0.11);
  sh.lineTo(x0, 0.11);
  sh.lineTo(-x0, 0.11);
  sh.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.06, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const top = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 32 });
  top.rotateX(Math.PI / 2);
  top.translate(0, 0.62, K417.ZS);
  const body = merge([
    box(-x0, x0, 0.26, 0.28, 0.19, 0.41), // 바닥
    box(-x0, -0.21, 0.28, 0.59, 0.19, 0.41), // 왼 끝벽
    box(0.21, x0, 0.28, 0.59, 0.19, 0.41), // 오른 끝벽
    box(-0.21, 0.21, 0.28, 0.59, 0.19, 0.22), // 뒤벽
    box(-0.21, 0.21, 0.28, 0.59, 0.38, 0.41), // 앞벽
    top
  ]);
  const mat = paint(0xd8342c);
  mat.transparent = true;
  mat.opacity = 0.62;
  mat.depthWrite = false;
  const slide = mesh(body, mat);
  slide.name = 'slide';
  slide.renderOrder = 2;
  g.add(slide);

  const ringGeo = lathe(tubeProfile(0.0605, 0.09, 0.6, 0.66, 0.004), 48);
  ringGeo.translate(0, 0, K417.ZS);
  const collar = mesh(ringGeo, steel());
  collar.name = 'ballCollar';
  g.add(collar);

  const ball = mesh(new THREE.SphereGeometry(0.06, 32, 20), bronze());
  ball.name = 'socketBall';
  ball.position.set(0, K417.YC, K417.ZS);
  g.add(ball);
  return g;
}
