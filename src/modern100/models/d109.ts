// 109 실리콘 총 — 방아쇠가 밀기 판의 아래를 밀면 판이 기울어 막대를 물고 앞으로 밀고, 뒤쪽 멈춤 판이 막대가 뒤로 가는 것을 막는다.
// 설계표 docs/modern100-sheets/109.md · 식은 kit/k109.ts. 자동 움직임은 시각 c 만의 닫힌 식(T = 12 초).
// 조작(방아쇠·풀림 판)은 모든 단계에서 된다. 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 뒤 250ms 가 지나면 정지로 보고 바로 목표 자세로 놓는다(d113 방식).
// 좌표: 막대 축 y 1.18·z 0, 앞(노즐 쪽)이 −x, 카메라는 +z. 1단계는 카메라 쪽 옆판과 통의 앞쪽 반을, 2단계는 두 판의 앞쪽 반까지 감춘다(잘린 면 살구색).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k109';

const TAU = Math.PI * 2;
const YC = 1.18; // 막대 축 높이
/** 전시 영역(x ±2.2)에 들도록 총 전체를 +x 로 옮긴 양(설계표 좌표 + XS = 세계 좌표). 고정 부품은 만든 뒤 한꺼번에, 움직이는 묶음은 apply 에서 더한다 */
const XS = 0.5;
const HR = 0.0415; // 판 구멍 반지름
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 앞뒤(x) 방향으로 얇은 판: x0~x1, z ±hz, y0~y1, 막대 구멍(선택) */
function plateX(x0: number, x1: number, hz: number, y0: number, y1: number, hole?: { r: number; y: number }): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-hz, y0);
  sh.lineTo(hz, y0);
  sh.lineTo(hz, y1);
  sh.lineTo(-hz, y1);
  sh.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.absarc(0, hole.y, hole.r, 0, TAU, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 32 });
  g.rotateY(Math.PI / 2); // 윤곽 X → 세계 −z, 밀어낸 쪽 → 세계 +x
  g.translate(x0, 0, 0);
  return g;
}

/** 위아래(y) 방향으로 얇은 판: x0~x1, z ±hz, y0~y1, 직사각 구멍(선택) */
function plateY(x0: number, x1: number, hz: number, y0: number, y1: number, hole?: { x0: number; x1: number; hz: number }): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(x0, -hz);
  sh.lineTo(x1, -hz);
  sh.lineTo(x1, hz);
  sh.lineTo(x0, hz);
  sh.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.moveTo(hole.x0, -hole.hz);
    h.lineTo(hole.x0, hole.hz);
    h.lineTo(hole.x1, hole.hz);
    h.lineTo(hole.x1, -hole.hz);
    h.closePath();
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); // 밀어낸 쪽 → 세계 +y
  g.translate(0, y0, 0);
  return g;
}

/**
 * 막대 구멍이 뚫린 판의 반쪽(두께 0.03, 윤곽 Y 는 구멍 중심 기준 yBot~yTop). back = 세계 z ≤ 0 쪽.
 * 구멍의 반원이 두 반쪽에 따로 있으므로 이어 놓으면 구멍이 정말 뚫린 판이다. yShift 는 구멍 중심의 묶음 안 높이.
 */
function halfPlate(back: boolean, yBot: number, yTop: number, yShift: number): THREE.BufferGeometry {
  const s = back ? 1 : -1;
  const sh = new THREE.Shape();
  sh.moveTo(0, yBot);
  sh.lineTo(0.08 * s, yBot);
  sh.lineTo(0.08 * s, yTop);
  sh.lineTo(0, yTop);
  sh.lineTo(0, HR);
  sh.absarc(0, 0, HR, Math.PI / 2, back ? -Math.PI / 2 : (3 * Math.PI) / 2, back);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 24 });
  g.rotateY(Math.PI / 2);
  g.translate(-0.03, yShift, 0);
  return g;
}

/** 관(축 x) 윤곽: 앞 끝 원판 x −1.40~−1.39, 벽 r 0.188~0.20, x 0.20 에서 뒤는 열림 */
const TUBE_PROFILE: [number, number][] = [
  [0, -1.4],
  [0.2, -1.4],
  [0.2, 0.2],
  [0.188, 0.2],
  [0.188, -1.39],
  [0, -1.39]
];

/** lathe(축 y) → 축 x, 중심 높이 YC. phi 가 π/2~3π/2 이면 z ≤ 0 반쪽 */
function alongX(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.rotateZ(-Math.PI / 2);
  geo.translate(0, YC, 0);
  return geo;
}

/** 실리콘 줄이 지나는 길(l → 점) */
class BeadCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, target: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    const p = K.beadPoint(t * K.BEAD_MAX);
    return target.set(p[0], p[1], 0);
  }
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** +x 방향 화살표(길이·방향을 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, kind: 'arrow' | 'flow'): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 1, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.5, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind });
  return { grp, bar, head };
}

/** (x0, y0) → (x1, y1) 를 z 높이에 그린다 */
function placeArrow(a: Arrow, x0: number, y0: number, x1: number, y1: number, z: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(0.02, Math.hypot(dx, dy));
  const hl = Math.min(0.08, 0.5 * len);
  a.grp.position.set(x0, y0, z);
  a.grp.rotation.z = Math.atan2(dy, dx);
  a.bar.scale.x = len - hl;
  a.head.position.x = len - hl;
  a.head.scale.x = hl;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식) */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 묶음 하나가 쉴 때 놓인 세계 자리(이름표를 묶음 안 좌표로 옮기는 데 쓴다) */
const PV = {
  root: [0, 0, 0],
  bead: [0, 0, 0],
  rod: [0, 0, 0],
  plate: [0.72, 1.38, 0],
  lock: [0.955, 1.02, 0],
  trig: [0.745, 0.85, 0],
  piston: [0, 0, 0]
} as const;
type GroupKey = keyof typeof PV;

interface Pose {
  g: number;
  a: number;
  d: number;
  s: number;
  sp: number;
  aL: number;
  alpha: number;
  pullTrig: boolean;
  pressTab: boolean;
  pullRing: boolean;
  rodGo: boolean;
}

export default function buildD109(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(5.8, 1.4));

  // ───────────── 재질 ─────────────
  const matRed = paint(0xb8423a, { roughness: 0.5, metalness: 0.1 });
  const matMetal = paint(0x5a6470, { roughness: 0.45, metalness: 0.2 });
  const matPin = paint(0x8e979f, { roughness: 0.4, metalness: 0.2 });
  const matGrip = paint(0x2a3138, { roughness: 0.6 });
  const matWood = paint(0xc89b63, { roughness: 0.7, metalness: 0 });
  const matTube = paint(0xe9dfb8, { roughness: 0.5, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matWhite = paint(0xffffff, { roughness: 0.45, metalness: 0 });
  const matPiston = paint(0x9aa3ab, { roughness: 0.45, metalness: 0.2 });
  const matRod = paint(0xdfe5ea, { roughness: 0.3, metalness: 0.3 });
  const matPlunger = paint(0x6f7a84, { roughness: 0.45, metalness: 0.2 });
  const matYellow = paint(0xd8b04a, { roughness: 0.45 });
  const matGreen = paint(0x5fae5a, { roughness: 0.45 });
  const matTrig = paint(0x3c4650, { roughness: 0.5 });
  const matBead = paint(0xffffff, { roughness: 0.35, metalness: 0 });
  matBead.transparent = true;
  // 잘린 반쪽 관·살구색 판은 안쪽에서도 보이므로 양면으로 그린다
  for (const m of [matTube, matCut, matWhite, matPiston, matBead]) m.side = THREE.DoubleSide;

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 고정 부품 ─────────────
  // 받침 막대 · 앞판 · 받침 기둥(쇠색, 서로 붙어 있다)
  add(boxGeo(-1.4, 0.4, 0.93, 0.98, -0.05, 0.05), matMetal, 'frameBar');
  add(
    merge([
      boxGeo(-1.44, -1.4, 0.93, 1.1, -0.22, 0.22), // 아래 상자
      boxGeo(-1.44, -1.4, 1.1, 1.32, 0.085, 0.22), // U 홈의 옆 상자
      boxGeo(-1.44, -1.4, 1.1, 1.32, -0.22, -0.085)
    ]),
    matMetal,
    'frontPlate'
  );
  add(boxGeo(-1.3, -1.1, 0.18, 0.93, -0.12, 0.12), matMetal, 'stand1');
  // 몸통: 앞벽·뒷벽(막대 구멍), 윗판(멈춤 판 홈), 밑판(방아쇠 홈). 옆판 둘은 따로(앞쪽 것은 1단계부터 감춘다)
  add(
    merge([
      plateX(0.4, 0.44, 0.12, 0.93, 1.43, { r: 0.05, y: YC }), // 앞벽
      plateX(1.04, 1.07, 0.12, 0.93, 1.43, { r: 0.05, y: YC }), // 뒷벽
      plateY(0.4, 1.07, 0.12, 1.4, 1.43, { x0: 0.9, x1: 1.03, hz: 0.09 }), // 윗판
      plateY(0.4, 1.07, 0.12, 0.93, 0.95, { x0: 0.66, x1: 0.8, hz: 0.06 }) // 밑판
    ]),
    matRed,
    'housing'
  );
  // 옆판: 앞벽·뒷벽·윗판·밑판과 겹치지 않게 그 사이(x 0.44~1.04, y 0.95~1.40)만. 겉모습은 설계표(x 0.40~1.07, y 0.93~1.43)와 같다
  const sideNear = add(boxGeo(0.44, 1.04, 0.95, 1.4, 0.1, 0.12), matRed, 'sideNear');
  add(boxGeo(0.44, 1.04, 0.95, 1.4, -0.12, -0.1), matRed, 'sideFar');
  add(
    merge([
      boxGeo(0.72, 0.78, 1.3, 1.4, -0.08, 0.08), // stopBlock
      boxGeo(0.82, 0.86, 1.33, 1.4, -0.04, 0.04), // lockPost
      boxGeo(0.955, 1.04, 0.95, 1.02, -0.08, 0.08) // lockLip
    ]),
    matMetal,
    'housingMetal'
  );
  // 방아쇠 귀 둘: 축이 지나는 구멍이 뚫려 있다(구멍 r 0.016, 축 r 0.015)
  {
    const lug = (z0: number, z1: number): THREE.BufferGeometry => {
      const sh = new THREE.Shape();
      sh.moveTo(0.7, 0.8);
      sh.lineTo(0.79, 0.8);
      sh.lineTo(0.79, 0.93);
      sh.lineTo(0.7, 0.93);
      sh.closePath();
      const h = new THREE.Path();
      h.absarc(K.PIV[0], K.PIV[1], 0.016, 0, TAU, true);
      sh.holes.push(h);
      const gg = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false, curveSegments: 24 });
      gg.translate(0, 0, z0);
      return gg;
    };
    add(merge([lug(0.06, 0.09), lug(-0.09, -0.06)]), matRed, 'lugs');
  }
  add(cylGeo('z', 0.015, -0.1, 0.1, K.PIV[0], K.PIV[1], 16), matPin, 'trigPin');
  {
    const grip = extrude(
      shapeFrom([
        [0.92, 0.93],
        [1.1, 0.93],
        [1.04, 0.18],
        [0.86, 0.18]
      ]),
      0.2,
      0,
      4
    );
    add(grip, matGrip, 'grip');
  }
  add(boxGeo(-2.7, -1.95, 0.18, 0.74, -0.25, 0.25), matWood, 'workBlock');

  // 실리콘 통(고정): 목·노즐은 늘 온전하고, 통은 0단계에 온전한 것·1~2단계에 반쪽
  add(
    merge([
      cylGeo('x', 0.08, -1.5, -1.4, YC, 0, 32), // neck
      cylGeo('x', 0.06, -1.92, -1.5, YC, 0, 32, 0.08) // nozzle
    ]),
    matTube,
    'nozzle'
  );
  const tubeFull = add(alongX(lathe(TUBE_PROFILE, 64)), matTube, 'cartTube');
  const tubeCut = add(alongX(lathe(TUBE_PROFILE, 64, Math.PI / 2, Math.PI)), matTube, 'cartTubeCut');
  const tubeCap = add(
    merge([
      boxGeo(-1.4, -1.39, YC - 0.2, YC + 0.2, 0, 0.001), // 앞 끝 원판
      boxGeo(-1.39, 0.2, YC + 0.188, YC + 0.2, 0, 0.001), // 벽(위)
      boxGeo(-1.39, 0.2, YC - 0.2, YC - 0.188, 0, 0.001) // 벽(아래)
    ]),
    matCut,
    'cartTubeCap'
  );
  tubeCap.castShadow = false;

  // 통 속 실리콘(앞은 고정, 뒤는 마개를 따라간다 — 길이 1 짜리를 x 로 늘린다)·마개(마개를 따라 옮긴다). 1~2단계만
  const fillG = named(new THREE.Group(), 'fillG');
  fillG.position.set(-1.39, 0, 0);
  g.add(fillG);
  add(
    merge([alongX(lathe(rodProfile(0.187, 0, 1), 48, Math.PI / 2, Math.PI)), boxGeo(0, 1, YC - 0.187, YC + 0.187, 0, 0.001)]),
    matWhite,
    'fill',
    fillG
  );
  const pistonG = named(new THREE.Group(), 'pistonG');
  g.add(pistonG);
  add(alongX(lathe(rodProfile(0.186, 0.16, 0.19), 48, Math.PI / 2, Math.PI)), matPiston, 'piston', pistonG);
  {
    const pc = add(boxGeo(0.16, 0.19, YC - 0.186, YC + 0.186, 0, 0.001), matCut, 'pistonCap', pistonG);
    pc.castShadow = false;
  }

  // ───────────── 막대 묶음(앞뒤로만) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  g.add(rodG);
  // 막대는 밀판 속으로 0.01 들어가게(뒷면을 같은 자리에 두지 않는다). 설계표보다 0.35 짧게(끝 1.45, 고리 중심 1.53) — 전시 영역 x ±2.2 에 들도록
  add(cylGeo('x', 0.04, 0.21, 1.45, YC, 0, 32), matRod, 'rod', rodG);
  {
    const torus = new THREE.TorusGeometry(0.08, 0.015, 12, 40);
    torus.translate(1.53, YC, 0);
    add(torus, matRod, 'ring', rodG);
  }
  add(cylGeo('x', 0.17, 0.19, 0.22, YC, 0, 48), matPlunger, 'plunger', rodG);

  // ───────────── 밀기 판(기울고 앞뒤로) ─────────────
  const plateG = named(new THREE.Group(), 'plateG');
  plateG.position.set(0.72, 1.38, 0);
  g.add(plateG);
  const plateBack = add(halfPlate(true, -0.22, 0.2, -0.2), matYellow, 'drivePlateBack', plateG);
  const plateFront = add(halfPlate(false, -0.22, 0.2, -0.2), matYellow, 'drivePlateFront', plateG);
  const plateCap = add(merge([boxGeo(-0.03, 0, -0.42, -0.2415, 0, 0.001), boxGeo(-0.03, 0, -0.1585, 0, 0, 0.001)]), matCut, 'drivePlateCap', plateG);
  plateCap.castShadow = false;

  // ───────────── 멈춤 판(아래 뒤 모서리로 기운다) ─────────────
  const lockG = named(new THREE.Group(), 'lockG');
  lockG.position.set(0.955, 1.02, 0);
  g.add(lockG);
  const lockBack = add(halfPlate(true, -0.1593, 0.4007, 0.1593), matGreen, 'lockPlateBack', lockG);
  const lockFront = add(halfPlate(false, -0.1593, 0.4007, 0.1593), matGreen, 'lockPlateFront', lockG);
  const lockCap = add(merge([boxGeo(-0.03, 0, 0, 0.1178, 0, 0.001), boxGeo(-0.03, 0, 0.2008, 0.56, 0, 0.001)]), matCut, 'lockPlateCap', lockG);
  lockCap.castShadow = false;

  // ───────────── 용수철 ─────────────
  const driveSp = coilSpring('driveSpring', 5, 0.065, 0.012, 0x8e979f);
  driveSp.group.name = 'driveSpringG';
  driveSp.group.position.set(0.44, YC, 0);
  g.add(driveSp.group);
  const lockSp = coilSpring('lockSpring', 4, 0.025, 0.006, 0x8e979f);
  lockSp.group.name = 'lockSpringG';
  lockSp.group.position.set(0.86, 1.37, 0);
  g.add(lockSp.group);

  // ───────────── 방아쇠(축 둘레로 돈다) ─────────────
  const trigG = named(new THREE.Group(), 'trigG');
  trigG.position.set(K.PIV[0], K.PIV[1], 0);
  g.add(trigG);
  {
    // 손가락 팔: 길이 0.604·폭 0.08·두께 0.10. 축 쪽 끝은 허브 고리에서 시작한다(축 구멍을 막지 않게 0.025 줄임)
    const arm = boxGeo(-0.302, 0.277, -0.04, 0.04, -0.05, 0.05);
    arm.rotateZ(70.67 * K.DEG);
    arm.translate(-0.1, -0.285, 0);
    // 허브: 축이 지나는 구멍이 뚫린 고리(r 0.016~0.035, z ±0.05)
    const hubShape = new THREE.Shape();
    hubShape.absarc(0, 0, 0.035, 0, TAU, false);
    const hubHole = new THREE.Path();
    hubHole.absarc(0, 0, 0.016, 0, TAU, true);
    hubShape.holes.push(hubHole);
    const hub = new THREE.ExtrudeGeometry(hubShape, { depth: 0.1, bevelEnabled: false, curveSegments: 32 });
    hub.translate(0, 0, -0.05);
    add(
      merge([
        hub,
        boxGeo(-0.015, 0.015, 0.025, 0.15, -0.05, 0.05), // 코 팔(허브 고리에서 시작)
        cylGeo('z', 0.025, -0.05, 0.05, 0, 0.15, 24), // 코
        arm,
        cylGeo('z', 0.04, -0.05, 0.05, -0.2, -0.57, 32) // 손가락 끝
      ]),
      matTrig,
      'trigger',
      trigG
    );
  }
  // 팔 길이 막대(1단계만): 손가락 쪽(주황)과 코 쪽(파랑). 몸통 옆판의 가장자리·귀에 가려지지 않게 앞(z 0.13)에 둔다
  const armBar = (name: string, color: number, x0: number, y0: number, x1: number, y1: number): THREE.Mesh => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const geo = new THREE.CylinderGeometry(0.008, 0.008, len, 8);
    const m = named(new THREE.Mesh(geo, glow(color, 0.6)), name);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.13);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
    m.castShadow = false;
    m.receiveShadow = false;
    trigG.add(m);
    return m;
  };
  const armF = armBar('armF', 0xf08c1e, 0, 0, -0.2, -0.57);
  const armN = armBar('armN', 0x2f7fd8, 0, 0, 0, 0.15);

  // ───────────── 물린 곳 표시(2단계, 판이 기울어 막대를 물 때만) ─────────────
  const matDot = glow(0xe03030, 0.7);
  const dotMesh = (name: string, parent: THREE.Object3D, x: number, y: number): THREE.Mesh => {
    const m = named(new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), matDot), name);
    m.position.set(x, y, 0.012);
    m.castShadow = false;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  };
  const biteD = [dotMesh('biteD1', plateG, 0, -0.16), dotMesh('biteD2', plateG, -0.03, -0.24)];
  const biteL = [dotMesh('biteL1', lockG, 0, 0.1993), dotMesh('biteL2', lockG, -0.03, 0.1193)];

  // ───────────── 실리콘 줄(길이를 drawRange 로) ─────────────
  const BEAD_SEG = 120;
  const BEAD_RAD = 12;
  const beadGeo = new THREE.TubeGeometry(new BeadCurve(), BEAD_SEG, 0.06, BEAD_RAD, false);
  // 줄은 늘 보이는 묶음 안에 둔다(줄이 생기고 사라져도 최상위 부품 목록이 바뀌지 않게)
  const beadG = named(new THREE.Group(), 'beadG');
  g.add(beadG);
  const bead = named(new THREE.Mesh(beadGeo, matBead), 'bead');
  bead.frustumCulled = false;
  bead.castShadow = true;
  beadG.add(bead);
  const beadTip = named(new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), matBead), 'beadTip');
  beadTip.frustumCulled = false;
  beadTip.castShadow = true;
  beadG.add(beadTip);

  // ───────────── 화살표 ─────────────
  const pullTrigA = makeArrow('pullTrig', PURPLE, 'arrow');
  const pressTabA = makeArrow('pressTab', PURPLE, 'arrow');
  const pullRingA = makeArrow('pullRing', PURPLE, 'arrow');
  const rodGoA = makeArrow('rodGo', 0x3aa55a, 'flow');
  g.add(pullTrigA.grp, pressTabA.grp, pullRingA.grp, rodGoA.grp);
  placeArrow(pressTabA, 1.25 + XS, 1.56, 1.02 + XS, 1.56, 0);

  // ───────────── 지시선 자리(보이지 않는 작은 삼각형) ─────────────
  const groups: Record<GroupKey, THREE.Object3D> = { root: g, bead: beadG, rod: rodG, plate: plateG, lock: lockG, trig: trigG, piston: pistonG };
  const tip = (name: string, key: GroupKey, x: number, y: number, z: number): void => {
    const p = PV[key];
    tipMesh(name, groups[key], x - p[0], y - p[1], z - p[2]);
  };
  // 0단계
  tip('tipTube', 'root', -0.6, 1.375, 0.05);
  tip('tipNozzle', 'root', -1.7, 1.251, 0);
  tip('tipBead', 'root', -2.07, 1.03, 0.06);
  tip('tipTrigArm', 'trig', 0.645, 0.565, 0.05);
  tip('tipGrip', 'root', 1.0, 0.55, 0.1);
  tip('tipRod0', 'rod', 1.3, 1.22, 0);
  tip('tipThumb', 'lock', 0.94, 1.52, 0.08);
  // 1단계
  tip('tipDrive1', 'plate', 0.705, 1.33, 0.08);
  tipMesh('tipDSpring', driveSp.group, 0.012, 0.077, 0); // 용수철 끝 고리의 위
  tip('tipNose', 'trig', 0.745, 1.0, 0.05);
  tip('tipLock1', 'lock', 0.94, 1.45, 0.08);
  tipMesh('tipLSpring', lockSp.group, 0.006, 0, 0.031); // 용수철 끝 고리의 앞
  tip('tipRod1', 'rod', 1.2, YC, 0.04);
  tip('tipPlunger', 'rod', 0.21, YC, 0.17);
  tip('tipPiston', 'piston', 0.175, 1.05, 0.001);
  tip('tipFill', 'root', -0.7, 1.1, 0.001);
  // 2단계
  tip('tipDrive2', 'plate', 0.705, 1.33, 0.001);
  tip('tipBiteD', 'plate', 0.69, 1.14, 0.012);
  tip('tipRod2', 'rod', 1.25, 1.2195, 0.005);
  tip('tipLock2', 'lock', 0.94, 1.4, 0.001);
  tip('tipBiteL', 'lock', 0.925, 1.1393, 0.012);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    parent: GroupKey;
    pos: [number, number, number];
    target: string;
    cond?: 'bead' | 'biteD' | 'biteL';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '실리콘 통', k: 0.64, parent: 'root', pos: [-0.7, 1.9, 0.3], target: 'tipTube' },
    { stage: 0, text: '노즐', k: 0.64, parent: 'root', pos: [-1.75, 1.75, 0.3], target: 'tipNozzle' },
    { stage: 0, text: '실리콘 줄', k: 0.64, parent: 'bead', pos: [-2.65, 1.3, 0.3], target: 'tipBead', cond: 'bead' },
    { stage: 0, text: '방아쇠', k: 0.64, parent: 'trig', pos: [0.05, 0.64, 0.5], target: 'tipTrigArm' },
    { stage: 0, text: '손잡이', k: 0.64, parent: 'root', pos: [1.55, 0.55, 0.4], target: 'tipGrip' },
    { stage: 0, text: '밀대 막대', k: 0.64, parent: 'rod', pos: [1.3, 1.75, 0.4], target: 'tipRod0' },
    { stage: 0, text: '풀림 판', k: 0.64, parent: 'lock', pos: [0.95, 1.95, 0.4], target: 'tipThumb' },
    { stage: 1, text: '밀기 판(노랑)', k: 0.55, parent: 'plate', pos: [0.55, 1.65, 0.2], target: 'tipDrive1' },
    { stage: 1, text: '밀기 용수철', k: 0.55, parent: 'root', pos: [-0.05, 1.6, 0.2], target: 'tipDSpring' },
    { stage: 1, text: '방아쇠 코', k: 0.55, parent: 'trig', pos: [0.45, 0.78, 0.2], target: 'tipNose' },
    { stage: 1, text: '멈춤 판(초록)', k: 0.55, parent: 'lock', pos: [1.05, 1.82, 0.2], target: 'tipLock1' },
    { stage: 1, text: '멈춤 용수철', k: 0.55, parent: 'root', pos: [1.4, 1.58, 0.2], target: 'tipLSpring' },
    { stage: 1, text: '밀대 막대', k: 0.55, parent: 'rod', pos: [1.3, 0.95, 0.2], target: 'tipRod1' },
    { stage: 1, text: '밀판', k: 0.55, parent: 'rod', pos: [0.08, 0.75, 0.2], target: 'tipPlunger' },
    { stage: 1, text: '통 속 마개', k: 0.55, parent: 'piston', pos: [-0.3, 0.75, 0.2], target: 'tipPiston' },
    { stage: 1, text: '실리콘', k: 0.55, parent: 'root', pos: [-0.85, 0.75, 0.2], target: 'tipFill' },
    { stage: 2, text: '밀기 판', k: 0.5, parent: 'plate', pos: [0.45, 1.5, 0.25], target: 'tipDrive2' },
    { stage: 2, text: '물린 곳', k: 0.5, parent: 'plate', pos: [0.55, 1.05, 0.25], target: 'tipBiteD', cond: 'biteD' },
    { stage: 2, text: '밀대 막대', k: 0.5, parent: 'rod', pos: [1.25, 1.4, 0.25], target: 'tipRod2' },
    { stage: 2, text: '방아쇠 코', k: 0.5, parent: 'trig', pos: [0.62, 0.92, 0.25], target: 'tipNose' },
    { stage: 2, text: '멈춤 판', k: 0.5, parent: 'lock', pos: [0.8, 1.52, 0.25], target: 'tipLock2' },
    { stage: 2, text: '멈춤 판도 물림', k: 0.5, parent: 'lock', pos: [1.08, 1.02, 0.25], target: 'tipBiteL', cond: 'biteL' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    w.add(leaderTo(tag(def.text, v3(0, 0, 0)), def.target));
    w.scale.set(def.k, def.k, 1);
    const p = PV[def.parent];
    w.position.set(def.pos[0] - p[0], def.pos[1] - p[1], def.pos[2] - p[2]);
    groups[def.parent].add(w);
    wraps.push({ w, def });
  }

  // 전시 영역에 들도록 +x 로 옮긴다: 위치를 apply 가 정하는 묶음(막대·밀기 판·마개·줄 끝·화살표)은 빼고 나머지 최상위 부품을 한꺼번에
  {
    const managed = new Set<THREE.Object3D>([rodG, plateG, pistonG, pullTrigA.grp, pressTabA.grp, pullRingA.grp, rodGoA.grp]);
    for (const c of g.children) {
      if (c.userData.mm?.kind === 'stand' || managed.has(c)) continue;
      c.position.x += XS;
    }
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  // 조작 값과 조작 상태
  let manual = false;
  let returning = false;
  let blendT0 = 0;
  let snap: Pose | null = null;
  const BLEND_T = 0.6;
  const ctl = { trig: 0, release: 0 };
  const man = {
    u: 0, // 방아쇠 위치 0~1(눈에 보이는 값, 목표를 따라간다)
    mode: 'pull' as 'pull' | 'rel',
    capPull: false, // 이번 당김을 시작할 때 막대가 이미 끝까지 나가 있었다
    u0: 0, // 놓기 시작한 자리와 그때의 자세
    a0: 0,
    d0: 0,
    g0: 0,
    oa: 0, // 놓음 → 당김으로 바뀔 때 튀지 않게 이어 붙이는 차이(빨리 줄어든다)
    od: 0,
    og: 0,
    a: 0,
    d: 0,
    g: 0,
    s: 0,
    spBase: 0, // 통 속 마개(막대가 밀면 s 까지 따라간다)
    aLp: 1, // 멈춤 판이 막대를 문 정도 0~1
    retQ: -1, // 손이 고리를 당기는 진행(−1 은 안 하는 중)
    retS0: 0,
    swapQ: -1, // 새 통으로 바꾸는 진행
    swapS0: 0,
    relPrev: false,
    pullT: 0,
    goT: 0
  };

  const mix = (a: number, b: number, w: number): number => a + (b - a) * w;

  const autoPose = (): Pose => {
    const c = K.cycle(tm);
    const t = K.autoTrig(c);
    return {
      g: t.g,
      a: t.a,
      d: t.d,
      s: K.sAt(c),
      sp: K.spAt(c),
      aL: K.aLAt(c),
      alpha: K.alphaAt(c),
      pullTrig: t.pulling,
      pressTab: c >= 6.2 && c < 7.6,
      pullRing: c >= 6.6 && c < 7.6,
      rodGo: K.rodGoing(c)
    };
  };

  const manualPose = (): Pose => ({
    g: man.g,
    a: man.a,
    d: man.d,
    s: man.s,
    sp: Math.max(man.spBase, man.s),
    aL: K.AB * K.S(man.aLp),
    alpha: man.swapQ >= 0 ? 1 - K.S(man.swapQ) : 1,
    pullTrig: man.pullT > 0,
    pressTab: man.relPrev,
    pullRing: man.retQ >= 0,
    rodGo: man.goT > 0
  });

  const pose = (): Pose => {
    if (!manual) return autoPose();
    if (returning) {
      const w = K.S((tm - blendT0) / BLEND_T);
      if (w >= 1 || snap === null) {
        manual = false;
        returning = false;
        return autoPose();
      }
      const a = autoPose();
      return {
        g: mix(snap.g, a.g, w),
        a: mix(snap.a, a.a, w),
        d: mix(snap.d, a.d, w),
        s: mix(snap.s, a.s, w),
        sp: mix(snap.sp, a.sp, w),
        aL: mix(snap.aL, a.aL, w),
        alpha: mix(snap.alpha, a.alpha, w),
        pullTrig: false,
        pressTab: false,
        pullRing: false,
        rodGo: false
      };
    }
    return manualPose();
  };

  /** 지금 보이는 자세에서 조작 상태를 시작한다(튀지 않게) */
  const initMan = (p: Pose): void => {
    man.u = K.clamp01(p.g / K.GB);
    man.mode = 'pull';
    man.capPull = false;
    const pt = K.pullAt(man.u);
    man.a = p.a;
    man.d = p.d;
    man.g = p.g;
    man.oa = p.a - pt.a;
    man.od = p.d - pt.d;
    man.og = p.g - pt.g;
    man.s = p.s;
    man.spBase = Math.max(p.sp, p.s);
    man.aLp = K.clamp01(p.aL / K.AB);
    man.retQ = -1;
    man.swapQ = -1;
    man.relPrev = ctl.release >= 0.5;
    man.pullT = 0;
    man.goT = 0;
  };

  /** 조작 상태를 dt 만큼 진행한다. instant 면 목표 자세로 바로 간다(정지 중) */
  const stepManual = (dt: number, instant: boolean): void => {
    const relOn = ctl.release >= 0.5;
    const uT = K.clamp01(ctl.trig / 100);
    const uPrev = man.u;
    if (instant) man.u = uT;
    else man.u += K.clamp(uT - man.u, -dt / 0.6, dt / 0.8);
    const dU = man.u - uPrev;
    let startedPull = false;
    if (dU > 1e-9) {
      if (man.mode === 'rel') {
        man.mode = 'pull';
        man.capPull = man.s >= K.SMAX - 1e-6;
        startedPull = true;
      }
      man.pullT = 0.6;
    } else if (dU < -1e-9 && man.mode === 'pull') {
      man.mode = 'rel';
      man.u0 = uPrev;
      man.a0 = man.a;
      man.d0 = man.d;
      man.g0 = man.g;
    } else if (!instant) man.pullT = Math.max(0, man.pullT - dt);
    if (dU < -1e-9) man.pullT = 0; // 방아쇠를 놓는 동안은 당기는 손 힘 화살표를 끈다(정지 중에도)

    // 방아쇠·밀기 판 자세
    let na: number;
    let nd: number;
    let ng: number;
    if (man.mode === 'pull') {
      const pt = K.pullAt(man.u);
      if (man.capPull) {
        // 모형 한계: 막대가 끝까지 나가 있으면 판이 더 나가지 못하고 방아쇠는 판이 다 기운 자리에서 멈춘다
        pt.g = Math.min(pt.g, K.GA);
        pt.a = K.AB * Math.min(1, pt.g / K.GA);
        pt.d = 0;
      }
      if (startedPull) {
        man.oa = man.a - pt.a;
        man.od = man.d - pt.d;
        man.og = man.g - pt.g;
      }
      const k = instant ? 0 : Math.exp(-10 * dt); // 초당 10배 빠르기로 목표 자세에 다가간다
      man.oa *= k;
      man.od *= k;
      man.og *= k;
      na = pt.a + man.oa;
      nd = pt.d + man.od;
      ng = pt.g + man.og;
    } else {
      const r = man.u0 > 1e-6 ? K.clamp01(1 - man.u / man.u0) : 1;
      const q = K.releaseFrom(r, { g: man.g0, a: man.a0, d: man.d0 });
      na = q.a;
      nd = q.d;
      ng = q.g;
    }

    // 막대는 판이 막대를 문 채(기운 채) 앞으로 나갈 때만 나아간다. 풀림 판을 누르는 동안은 손이 막대를 당기는 중이라 밀지 않는다
    let advanced = false;
    if (man.mode === 'pull' && !relOn) {
      const ds = nd - man.d;
      if (ds > 1e-9 && na >= 0.9 * K.AB) {
        const add2 = Math.min(ds, K.SMAX - man.s);
        if (add2 > 0) {
          man.s += add2;
          man.goT = 0.4;
          advanced = true;
        }
      }
    }
    if (instant) {
      if (!advanced) man.goT = 0; // 정지 중에는 이번 조작으로 막대가 나아갔을 때만 화살표를 보인다
    } else if (man.goT > 0) man.goT = Math.max(0, man.goT - dt);
    man.a = na;
    man.d = nd;
    man.g = ng;

    // 멈춤 판: 풀림 판을 누르면 0.4초에 곧게 서고, 놓으면 0.4초에 다시 문다
    const aT = relOn ? 0 : 1;
    if (instant) man.aLp = aT;
    else man.aLp += K.clamp(aT - man.aLp, -dt / 0.4, dt / 0.4);

    // 멈춤 판이 풀린 뒤 손이 고리를 당기면 막대가 1초에 처음 자리로
    if (relOn && man.aLp <= 1e-6 && man.s > 1e-6) {
      if (instant) {
        man.s = 0;
        man.retQ = -1;
      } else {
        if (man.retQ < 0) {
          man.retQ = 0;
          man.retS0 = man.s;
        }
        man.retQ = Math.min(1, man.retQ + dt / 1.0);
        man.s = man.retS0 * (1 - K.S(man.retQ));
      }
    } else man.retQ = -1;

    // 막대가 끝까지 나갔다 돌아온 뒤 풀림 판을 놓으면 새 통으로 바뀐다(마개와 줄이 0.5초에 처음으로)
    if (man.relPrev && !relOn && man.spBase >= K.SMAX - 1e-6 && man.s <= 1e-6) {
      man.swapQ = 0;
      man.swapS0 = man.spBase;
    }
    man.relPrev = relOn;
    if (man.swapQ >= 0) {
      man.swapQ = instant ? 1 : Math.min(1, man.swapQ + dt / 0.5);
      man.spBase = man.swapS0 * (1 - K.S(man.swapQ));
      if (man.swapQ >= 1) {
        man.swapQ = -1;
        man.spBase = 0;
      }
    } else man.spBase = Math.max(man.spBase, man.s);
  };

  // ───────────── 그리기 ─────────────
  let cur: Pose = autoPose();
  let lastLb = -1;

  const apply = (): void => {
    const P = pose();
    cur = P;
    rodG.position.x = XS - P.s;
    plateG.position.x = XS + 0.72 - P.d;
    plateG.position.y = 1.38 - K.plateDrop(P.a); // 기울어도 구멍 중심을 막대 축에(위 모서리는 멈춤 블록 앞면을 따라 조금 내려온다)
    plateG.rotation.z = -P.a;
    lockG.rotation.z = -P.aL;
    trigG.rotation.z = P.g;
    driveSp.set(K.xDrive(P.d, P.a) - 0.44);
    lockSp.set(K.xLock(P.aL) - 0.86);
    pistonG.position.x = XS - P.sp;
    fillG.scale.x = 1.55 - P.sp;

    // 실리콘 줄
    const Lb = K.lineLen(P.sp);
    const showBead = Lb >= 0.005;
    bead.visible = showBead;
    beadTip.visible = showBead;
    if (showBead) {
      if (Math.abs(Lb - lastLb) > 1e-6) {
        beadGeo.setDrawRange(0, Math.floor((BEAD_SEG * Lb) / K.BEAD_MAX) * BEAD_RAD * 6);
        const p = K.beadPoint(Math.min(Lb, K.BEAD_MAX));
        beadTip.position.set(p[0], p[1], 0);
        lastLb = Lb;
      }
      matBead.opacity = P.alpha;
    }

    // 단계별 보이기
    const st = stage;
    sideNear.visible = st === 0;
    tubeFull.visible = st === 0;
    tubeCut.visible = st >= 1;
    tubeCap.visible = st >= 1;
    fillG.visible = st >= 1;
    pistonG.visible = st >= 1;
    plateFront.visible = st < 2;
    lockFront.visible = st < 2;
    plateCap.visible = st === 2;
    lockCap.visible = st === 2;
    plateBack.visible = true;
    lockBack.visible = true;
    armF.visible = st === 1;
    armN.visible = st === 1;
    const dOn = st === 2 && P.a > 0.9 * K.AB;
    const lOn = st === 2 && P.aL > 0.9 * K.AB;
    for (const m of biteD) m.visible = dOn;
    for (const m of biteL) m.visible = lOn;

    // 화살표
    pullTrigA.grp.visible = P.pullTrig;
    if (P.pullTrig) {
      const bt = K.trigPoint(P.g, -0.2, -0.57);
      placeArrow(pullTrigA, bt[0] - 0.32 + XS, bt[1], bt[0] - 0.045 + XS, bt[1], 0.06);
    }
    pressTabA.grp.visible = P.pressTab;
    if (P.pressTab) {
      // 엄지가 누르는 쪽: 풀림 판 엄지 부분의 뒷면(기울기에 따라 x 가 달라진다)에서 0.01 떨어져 끝난다
      const xe = 0.955 + 0.54 * Math.sin(P.aL) + 0.01;
      placeArrow(pressTabA, xe + 0.23 + XS, 1.56, xe + XS, 1.56, 0);
    }
    pullRingA.grp.visible = P.pullRing;
    if (P.pullRing) placeArrow(pullRingA, 1.63 - P.s + XS, YC, 1.87 - P.s + XS, YC, 0);
    rodGoA.grp.visible = P.rodGo;
    if (P.rodGo) placeArrow(rodGoA, 0.1 - P.s + XS, 1.3, -0.15 - P.s + XS, 1.3, 0.13);

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === st;
      if (vis && def.cond === 'bead') vis = Lb > 0.25;
      if (vis && def.cond === 'biteD') vis = P.a > 0.9 * K.AB;
      if (vis && def.cond === 'biteL') vis = P.aL > 0.9 * K.AB;
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id === 'trig') ctl.trig = K.clamp(v, 0, 100);
    else if (id === 'release') ctl.release = v >= 0.5 ? 1 : 0;
    else return;
    if (!manual || returning) {
      initMan(pose());
      manual = true;
      returning = false;
      snap = null;
    }
    if (stopped()) stepManual(0, true);
    apply();
  };

  const resetControls = (): void => {
    ctl.trig = 0;
    ctl.release = 0;
    if (!manual || returning) return;
    if (stopped()) {
      manual = false;
    } else {
      snap = manualPose();
      returning = true;
      blendT0 = tm;
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const uShow = K.clamp01(cur.g / K.GB);
    out.push({ label: '방아쇠', value: `${Math.round(100 * uShow)}%` });
    out.push({ label: '밀기 판', value: cur.a >= 0.99 * K.AB ? '기울어 막대를 묾' : cur.a > 1e-4 ? '기우는 중' : '곧게 섬(막대를 놓음)' });
    out.push({ label: '막대가 간 길이', value: cur.s.toFixed(2) });
    out.push({ label: '실리콘 줄', value: K.lineLen(cur.sp).toFixed(2) });
    out.push({ label: '멈춤 판', value: cur.aL > 0.9 * K.AB ? '막대를 묾' : '풀림' });
    let now: string;
    if (!manual || returning) now = K.autoPhase(K.cycle(tm));
    else if (man.swapQ >= 0) now = '새 통으로 바꾸는 중(실리콘 줄과 마개가 처음으로 돌아가요)';
    else if (man.retQ >= 0) now = '고리를 당겨 막대를 뒤로 빼요';
    else if (ctl.release >= 0.5) now = man.s > 1e-6 ? '엄지로 풀림 판을 눌러 멈춤 판을 풀어요' : '풀림 판을 누른 채(막대가 처음 자리)';
    else if (man.mode === 'pull' && man.capPull && man.u > 1e-6) now = '막대가 끝까지 나가 더 짤 수 없어요(풀림 판을 눌러 되돌려요)';
    else if (man.mode === 'pull' && man.u > 1e-6) now = cur.a < 0.99 * K.AB ? '방아쇠를 당기는 중(판이 기울어요)' : '방아쇠를 당겨 판이 막대를 물고 밀어요';
    else if (man.mode === 'rel' && man.u > 1e-6) now = '방아쇠를 놓는 중(판만 돌아가요)';
    else now = '쉼';
    out.push({ label: '지금', value: now });
    const principle = [
      '방아쇠를 당기면 판이 막대를 물고 앞으로 밀어요. 놓으면 판만 돌아가고 막대는 그 자리에 남아요. 그래서 당길 때마다 막대가 조금씩 앞으로 가요.',
      '방아쇠는 지렛대예요. 손가락 쪽 팔(주황)이 코 쪽 팔(파랑)보다 약 4배 길어 손 힘이 약 4배로 커져 판을 밀어요. 초록 멈춤 판은 용수철에 밀려 늘 비스듬히 막대를 물고 있어요.',
      '판이 비스듬하면 구멍의 한쪽 면 위와 다른 쪽 면 아래가 막대에 걸려 꽉 물어요. 판이 곧게 서면 구멍이 막대보다 조금 커서 미끄러져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 1) {
      out.push({ label: '숨긴 것', value: '몸통 앞쪽(카메라 쪽) 옆판을 숨기고, 실리콘 통을 앞쪽 반만 잘라 냈어요. 안의 마개와 실리콘이 보이고, 잘린 면은 살구색이에요. 주황·파랑 선은 방아쇠의 두 팔 길이를 비교하려고 덧그린 것이에요.' });
    } else if (stage === 2) {
      out.push({ label: '숨긴 것', value: '옆판과 두 판의 앞쪽 반을 숨겨서, 판의 구멍 안에서 막대에 걸린 곳이 보여요. 잘린 면은 살구색이고, 막대는 자르지 않았어요.' });
    }
    out.push({ label: '메모', value: '색: 노랑 = 막대를 미는 밀기 판, 초록 = 막대가 뒤로 가지 못하게 하는 멈춤 판(위로 나온 부분을 엄지로 누르면 풀려서 풀림 판이라고도 해요), 빨간 점 = 판이 막대에 걸린 곳, 흰색 = 실리콘, 옅은 노랑 = 실리콘 통, 살구색 = 자른 면, 보라 화살표 = 손 힘, 초록 화살표 = 막대가 마개를 밀어 나아가는 쪽.' });
    out.push({ label: '메모', value: '통 속 마개가 조금만 가도 넓은 통의 실리콘이 좁은 노즐로 나와 줄은 약 10배 길게 나와요. 판·방아쇠·노즐 끝은 크게 그렸고, 통은 세 번만 짜게 했어요(다 짜면 풀림 판으로 막대를 되돌려요). 되풀이를 위해 막대를 뺀 뒤 실리콘 줄과 통 속 마개를 처음으로 되돌려요(새 통으로 바꾼 셈). 막대는 화면에 들도록 짧게 그렸어요(실물은 통 끝까지 밀 수 있게 통 길이보다 길어요). 방아쇠를 되돌리는 용수철은 따로 그리지 않았어요(밀기 용수철이 판을 뒤로 밀고, 판이 방아쇠 코를 밀어요). 실물은 노즐을 틈에 대고 움직이며 짜지만, 여기서는 노즐을 띄워 줄이 나와 처지는 것을 보였어요.' });
    out.push({ label: '메모', value: '다 쓴 뒤에는 풀림 판을 누르고 고리를 당겨야 실리콘이 계속 흘러나오지 않아요. 실리콘을 쓸 때는 창문을 열고, 눈이나 입에 들어가지 않게 하세요. 노즐을 칼로 자르는 일은 어른이 해요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '방아쇠를 당길 때마다 막대가 조금씩 앞으로 가서 통 속 실리콘을 밀어내요.', view: { pos: [0.0 + XS, 1.9, 5.6], target: [-0.45 + XS, 0.95, 0] } },
      { id: 'inside', label: '몸통 속', hint: '방아쇠 코가 노란 판의 아래를 밀어요. 뒤의 초록 판은 막대가 뒤로 가지 못하게 막아요.', view: { pos: [0.6 + XS, 1.35, 3.3], target: [0.35 + XS, 1.05, 0] } },
      { id: 'bite', label: '판이 막대를 문다', hint: '비스듬히 기운 판은 구멍의 위·아래 두 곳이 막대에 걸려 막대를 꽉 물어요.', view: { pos: [0.85 + XS, 1.22, 1.15], target: [0.82 + XS, 1.17, 0] } }
    ],
    setStage,
    controls: [
      { id: 'trig', label: '방아쇠', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'release', label: '풀림 판', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '쉼', values: { trig: 0, release: 0 } },
      { label: '꽉 당기기', values: { trig: 100, release: 0 } },
      { label: '풀기', values: { trig: 0, release: 1 } }
    ],
    setControl,
    resetControls,
    isManual: () => manual && !returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const dtm = dt * speed;
      tm += dtm;
      if (manual && !returning && dtm > 0) {
        // 큰 시간 건너뜀은 잘게 나눠 진행하고(긴 건너뜀은 목표 자세로 바로), 거꾸로 감기는 진행하지 않는다
        if (dtm > 3) stepManual(0, true);
        else for (let left = dtm; left > 1e-9; left -= 0.1) stepManual(Math.min(0.1, left), false);
      }
      apply();
    },
    view: { pos: [0.0 + XS, 1.9, 5.6], target: [-0.45 + XS, 0.95, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
