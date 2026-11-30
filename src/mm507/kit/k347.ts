// 347 원판 기관(단면) 전용 키트 — 상수, 닫힌 상태식, 통 반쪽(+주홍 단면판), 원판 묶음, 크랭크 묶음, 받침 기둥·안장.
// 설계표 docs/mm507-sheets/347.md. 축 = 세계 x(높이 1.25, 깊이 0.275). 단면 평면 = 깊이 0.275(그 앞 반쪽 통은 잘라 냄).
import * as THREE from 'three';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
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
  mat.transparent = true; // 증기 방이 가려지지 않게 반투명(증기 추가)
  mat.opacity = 0.35;
  mat.depthWrite = false;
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

// ── 증기(이해를 돕는 단순화) ──
// 칸막이 판은 두지 않고(원판이 지나는 자리라 박힘), 칸막이 위치(각 PSI_P)만 정한다. 증기 들어가는 관은 칸막이 바로 앞쪽(ψ 큰 쪽), 나가는 관은 뒤쪽.
// 접촉선의 투영 각 = φ(앞면, 원판 법선쪽) / φ+π(뒷면). 증기 쐐기 = 칸막이 각에서 접촉선 각까지(들어온 증기, 흰색), 그 나머지(밀려 나가는 증기, 옅은 회색).
export const STEAM347 = { PSI_P: -0.5, PIPE_D: 0.2, R_IN: 0.11, R_OUT: 0.34, OFF: 0.0215, SEG: 40 };

/** 증기 관(들어가는 구리, 나가는 어두운 강철) — 통 위 원 둘레 칸막이 양옆, 반투명(안의 점이 보이게) */
export function steamPipe347(inlet: boolean): THREE.Mesh {
  const psi = STEAM347.PSI_P + (inlet ? STEAM347.PIPE_D : -STEAM347.PIPE_D);
  const mat = inlet ? copper() : darkSteel();
  mat.transparent = true;
  mat.opacity = 0.5;
  mat.depthWrite = false;
  const m = mesh(lathe(tubeProfile(0.034, 0.052, 0.446, 0.72), 28).rotateX(psi), mat);
  m.position.set(CX, CY, CZ);
  m.name = inlet ? 'steamIn' : 'steamOut';
  return m;
}

/** 관 속 점 — 구멍 자리(r 0.45)에서 끝(0.66)까지. inlet 이면 안쪽으로, 아니면 바깥으로 움직인다 */
export function steamDots347(inlet: boolean, n = 4): THREE.Mesh[] {
  const psi = STEAM347.PSI_P + (inlet ? STEAM347.PIPE_D : -STEAM347.PIPE_D);
  const out: THREE.Mesh[] = [];
  for (let k = 0; k < n; k++) {
    const d = mesh(new THREE.SphereGeometry(0.019, 14, 10), inlet ? glow(0xffffff, 0.9) : paint(0xb8bcc2, { roughness: 0.9 }));
    d.name = inlet ? 'steamDotIn' : 'steamDotOut';
    d.userData.dirYZ = [Math.cos(psi), Math.sin(psi)];
    out.push(d);
  }
  return out;
}

export function moveSteamDots347(dots: THREE.Mesh[], inlet: boolean, t: number): void {
  const n = dots.length;
  dots.forEach((d, k) => {
    const f = (((t * 0.5 + k / n) % 1) + 1) % 1;
    const r = inlet ? 0.72 - f * 0.26 : 0.47 + f * 0.25;
    const [dy, dz] = d.userData.dirYZ as [number, number];
    d.position.set(CX, CY + r * dy, CZ + r * dz);
    const e = inlet ? Math.min(1, (1 - f) * 5) : Math.min(1, f * 5);
    d.scale.setScalar(Math.max(0.05, e));
  });
}

/** 증기 방 쐐기 한 장(원판 면에 붙은 얇은 부채꼴) — 꼭짓점은 매 프레임 갱신 */
export function steamFan347(name: string, white: boolean): THREE.Mesh {
  const M = STEAM347.SEG;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((M + 1) * 2 * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < M; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((M + 1) * 2 * 3), 3));
  geo.setIndex(idx);
  const mat = ghost(white ? 0xffffff : 0x2f3e55, white ? 0.45 : 0.6);
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  mat.emissive.set(white ? 0xffffff : 0x1c2a40);
  mat.emissiveIntensity = white ? 0.6 : 0.5;
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.frustumCulled = false;
  return m;
}

/** 쐐기 꼭짓점 — 투영 각 ψ 가 [pa, pb](라디안)인 구간, side +1 = 원판 앞면(법선쪽), −1 = 뒷면 */
export function setFan347(fan: THREE.Mesh, pa: number, pb: number, side: number, phi: number): void {
  const M = STEAM347.SEG;
  const cg = Math.cos(K347.GAMMA);
  const sg = Math.sin(K347.GAMMA);
  const pos = (fan.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const nor = (fan.geometry as THREE.BufferGeometry).getAttribute('normal') as THREE.BufferAttribute;
  // e' = (sg, cg·cosφ, cg·sinφ), u = (0, sinφ, −cosφ), n = (cg, −sg·cosφ, −sg·sinφ)
  for (let i = 0; i <= M; i++) {
    const psi = pa + ((pb - pa) * i) / M;
    const th = Math.atan2(cg * Math.sin(phi - psi), Math.cos(phi - psi));
    const c = Math.cos(th);
    const s = Math.sin(th);
    for (let j = 0; j < 2; j++) {
      const r = j === 0 ? STEAM347.R_IN : STEAM347.R_OUT;
      const o = STEAM347.OFF * side;
      pos.setXYZ(
        i * 2 + j,
        CX + r * c * sg + o * cg,
        CY + r * c * cg * cp + r * s * sp - o * sg * cp,
        CZ + r * c * cg * sp - r * s * cp - o * sg * sp
      );
      nor.setXYZ(i * 2 + j, side * cg, -side * sg * cp, -side * sg * sp);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  fan.geometry.computeBoundingSphere();
  fan.geometry.computeBoundingBox();
}

/** 앞·뒤 면 증기 쐐기 넷을 φ 에 맞춰 갱신하고, 각 면에서 증기가 찬 비율(0~1)을 돌려준다 */
export function updateSteam347(fans: { sf: THREE.Mesh; ef: THREE.Mesh; sb: THREE.Mesh; eb: THREE.Mesh }, phi: number): { front: number; back: number } {
  const T = 2 * PI;
  const mod = (a: number): number => ((a % T) + T) % T;
  const pp = STEAM347.PSI_P;
  const spanF = mod(phi - pp);
  const spanB = mod(phi + PI - pp);
  setFan347(fans.sf, pp, pp + spanF, 1, phi);
  setFan347(fans.ef, pp + spanF, pp + T, 1, phi);
  setFan347(fans.sb, pp, pp + spanB, -1, phi);
  setFan347(fans.eb, pp + spanB, pp + T, -1, phi);
  return { front: spanF / T, back: spanB / T };
}
