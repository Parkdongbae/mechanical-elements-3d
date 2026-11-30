// 347 원판 기관(단면) 전용 키트 — 상수, 닫힌 상태식, 통 반쪽(+주홍 단면판), 원판 묶음, 크랭크 묶음, 받침 기둥·안장.
// 설계표 docs/mm507-sheets/347.md. 축 = 세계 x(높이 1.25, 깊이 0.275). 단면 평면 = 깊이 0.275(그 앞 반쪽 통은 잘라 냄).
import * as THREE from 'three';
import { brass, castIron, chrome, darkSteel, paint, steel } from '../../models/materials';
import {
  circlePath,
  extrude,
  lathe,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  tubeProfile,
  type V2
} from '../../models/parts/geom';

export const K347 = {
  C: [0.35, 1.25, 0.275] as [number, number, number],
  GAMMA: 0.4712389,
  HALF_T: 0.02,
  DISK_R: 0.4,
  BALL_R: 0.1,
  ROD_LP: 0.62,
  BOW_R: 0.53,
  PERIOD: 8
};

/** 통 단면 19점 (x − 0.35, 축에서 거리 r) — 위쪽 반 */
export const CASE347: [number, number][] = [
  [0.0741, 0.0715],
  [0.0702, 0.0754],
  [0.0661, 0.079],
  [0.2041, 0.3498],
  [0.1562, 0.3737],
  [0.1057, 0.391],
  [0.0533, 0.4015],
  [0, 0.405],
  [-0.0533, 0.4015],
  [-0.1057, 0.391],
  [-0.1562, 0.3737],
  [-0.2041, 0.3498],
  [-0.0661, 0.079],
  [-0.0702, 0.0754],
  [-0.0741, 0.0715],
  [-0.24, 0.2318],
  [-0.24, 0.45],
  [0.24, 0.45],
  [0.24, 0.2318]
];

const PI = Math.PI;
const [CX, CY, CZ] = K347.C;
const SECTION_RED = 0xd2552e;

export interface State347 {
  phi: number;
  u: THREE.Vector3;
  n: THREE.Vector3;
  crankBallPos: THREE.Vector3;
}

/** 닫힌 상태식 — φ = 2π·t/8, 축 u = (0, sin φ, −cos φ), 원판 법선 n */
export function state347(t: number): State347 {
  const tc = ((t % K347.PERIOD) + K347.PERIOD) % K347.PERIOD;
  const phi = (2 * PI * tc) / K347.PERIOD;
  const sg = Math.sin(K347.GAMMA);
  const u = new THREE.Vector3(0, Math.sin(phi), -Math.cos(phi));
  const n = new THREE.Vector3(Math.cos(K347.GAMMA), -sg * Math.cos(phi), -sg * Math.sin(phi));
  const crankBallPos = new THREE.Vector3(CX, CY, CZ).addScaledVector(n, -K347.ROD_LP);
  return { phi, u, n, crankBallPos };
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** 세계 x 축 원기둥(로컬 y → +x) */
const rodX = (r: number, x0: number, x1: number, c = 0, segs = 40): THREE.BufferGeometry => lathe(rodProfile(r, x0, x1, c, c), segs).rotateZ(-PI / 2);

function sectionMat(): THREE.MeshPhysicalMaterial {
  const m = paint(SECTION_RED, { roughness: 0.6 });
  m.side = THREE.DoubleSide;
  return m;
}

/** 통 반쪽(뒤쪽, z<0.275) + 주홍 단면판 둘. 그룹 원점 = 세계 원점 */
export function casing347(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'casingGroup';
  const mat = castIron();
  mat.side = THREE.DoubleSide;
  // 통 반쪽 + 잘린 자리 뚜껑(위·아래 단면 모양)을 한 메시로 닫는다 — 열린 껍데기면 겹침 검사의 안팎 판정이 틀린다
  const shell = lathe(CASE347.map(([dx, r]): V2 => [r, dx]), 72, PI / 2, PI).rotateZ(-PI / 2).translate(CX, CY, CZ);
  const cap = (sign: number): THREE.BufferGeometry => polygonFace(CASE347.map(([dx, r]): V2 => [dx + CX, CY + sign * r])).translate(0, 0, CZ);
  const half = mesh(merge([shell, cap(1), cap(-1)]), mat);
  half.name = 'casing';
  g.add(half);
  // 주홍 단면판은 뚜껑보다 0.002 앞(겹침 면 떼기)
  const face = (sign: number, name: string): THREE.Mesh => {
    const m = mesh(polygonFace(CASE347.map(([dx, r]): V2 => [dx + CX, CY + sign * r])), sectionMat());
    m.name = name;
    m.position.z = CZ + 0.002;
    return m;
  };
  g.add(face(1, 'caseCutTop'), face(-1, 'caseCutBottom'));
  return g;
}

/** 통 안장 — 받침에 서고 통 아래쪽을 받친다 */
export function saddle347(): THREE.Mesh {
  const pts: V2[] = [
    [0.1, 0.18], // (a = −z, y)
    [-0.273, 0.18],
    [-0.273, 0.8],
    [-0.2, 0.8063],
    [-0.1, 0.8354],
    [0, 0.8938],
    [0.1, 1.0013]
  ];
  const geo = extrude(shapeFrom(pts), 0.3).rotateY(PI / 2).translate(0.35, 0, 0);
  const m = mesh(geo, castIron());
  m.name = 'casingSaddle';
  return m;
}

/** 축 받침 기둥(발·기둥·머리, 머리에 축 구멍) */
export function bearing347(): THREE.Mesh {
  const head = shapeFrom([
    [-0.395, 1.13],
    [-0.155, 1.13],
    [-0.155, 1.37],
    [-0.395, 1.37]
  ]);
  head.holes.push(circlePath(-CZ, CY, 0.052));
  const headGeo = extrude(head, 0.14).rotateY(PI / 2).translate(-0.58, 0, 0);
  const m = mesh(merge([box(-0.7, -0.46, 0.18, 0.24, 0.1, 0.45), box(-0.63, -0.53, 0.235, 1.14, 0.215, 0.335), headGeo]), castIron());
  m.name = 'bearing';
  return m;
}

/** 크랭크 묶음 — 원점 (0, 1.25, 0.275), rotation.x = φ. 로컬 x = 세계 x */
export function crankGroup347(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crankGroup';
  g.position.set(0, CY, CZ);
  const shaft = mesh(rodX(0.05, -0.72, -0.3, 0, 32), steel());
  shaft.name = 'mainShaft';
  const collar = mesh(rodX(0.08, -0.72, -0.67, 0.002, 32), darkSteel());
  collar.name = 'shaftCollar';
  const hub = mesh(lathe(tubeProfile(0.048, 0.09, -0.49, -0.37), 36).rotateZ(-PI / 2), castIron());
  hub.name = 'flywheelHub';
  const fly = mesh(rodX(0.45, -0.065, 0.065, 0.01, 72), castIron());
  fly.name = 'flywheel';
  fly.position.x = -0.315; // x −0.38~−0.25
  fly.userData.mm = { kind: 'wheel', fn: 'flywheel347', axis: 'x', r: 0.45, width: 0.13, rim: 'flat', bottom: 0.45, outer: 0.45, span: [-0.065, 0.065] };
  const mark = mesh(new THREE.BoxGeometry(0.004, 0.1, 0.03), paint(0xf2b619));
  mark.name = 'flyMark';
  mark.position.set(-0.2485, -0.38, 0);
  const socket = mesh(rodX(0.06, -0.252, -0.17, 0.002, 36), steel());
  socket.name = 'crankSocket';
  socket.position.y = K347.ROD_LP * Math.sin(K347.GAMMA);
  g.add(shaft, collar, hub, fly, mark, socket);
  return g;
}

/** 원판 묶음 — 원점 C, 몸 +x = 원판 법선 n. 자세는 모델이 정한다 */
export function rodGroup347(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rodGroup';
  g.position.set(CX, CY, CZ);
  const ball = mesh(new THREE.SphereGeometry(K347.BALL_R, 40, 24), chrome());
  ball.name = 'ball';
  const disk = mesh(lathe(tubeProfile(0.09, K347.DISK_R, -K347.HALF_T, K347.HALF_T, 0.003), 72).rotateZ(-PI / 2), brass());
  disk.name = 'diskPiston';
  const dmark = mesh(new THREE.BoxGeometry(0.004, 0.06, 0.03), paint(0xf2b619));
  dmark.name = 'diskMark';
  dmark.position.set(0.0215, 0.33, 0);
  const rod = mesh(lathe(rodProfile(0.025, -0.585, 0.5), 24).rotateZ(-PI / 2), steel());
  rod.name = 'pistonRod';
  const crankBall = mesh(new THREE.SphereGeometry(0.04, 24, 16), steel());
  crankBall.name = 'crankBall';
  crankBall.position.x = -K347.ROD_LP;
  const sleeveL = mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), darkSteel());
  sleeveL.name = 'sleeveL';
  sleeveL.position.x = -0.5;
  const tail = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), darkSteel());
  tail.name = 'tailBlock';
  tail.position.x = 0.53;
  const bow = mesh(new THREE.TorusGeometry(K347.BOW_R, 0.015, 10, 72, PI), steel());
  bow.name = 'bow';
  g.add(ball, disk, dmark, rod, crankBall, sleeveL, tail, bow);
  return g;
}
