// 053 카메라 수평 유지 장치 — 손잡이와 카메라 사이에 좌우 돌림(y) → 옆 기울임(r) → 위아래(p) 세 모터가 차례로 있고,
// 카메라 쪽 센서가 방향의 변화를 알아채면 세 모터가 함께 고쳐 카메라의 세계 방향을 처음 그대로 유지한다. 설계표 docs/modern100-sheets/053.md · 식은 kit/k053.ts.
// 좌표: 앞(카메라가 보는 쪽) +x, 위 +y, 오른쪽 +z. 손잡이 그룹의 회전은 Euler(b, c, −a, 'XZY') = Rx(b)·Rz(−a)·Ry(c),
// 그 자식으로 yawGroup(Ry) → rollGroup(Rx) → cameraGroup(Rz). 모터의 각은 닫힌 식으로 구해 H·Ry(y)·Rx(r)·Rz(p) = I 가 되게 한다.
// 크기: 손에 드는 장치를 크게 키운 설명 모형(1단위 ≈ 21cm). 모터와 팔은 잘 보이게 바꿨고 무게는 균형의 원리를 보이려고 정한 값이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, tint } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k053';

const DEG = K.DEG;
const PI = Math.PI;
const XT = K.XT;
const ZC = K.ZC;
const SKY = 0x1ba6d8;
const RED = 0xe03a2e;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

// ───────────── 화살표(깊이 검사를 끄고 나중에 그린다) ─────────────
const HEAD = 0.09;
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function finishArrow(grp: THREE.Group, meshes: THREE.Mesh[]): void {
  for (const m of meshes) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
/** 로컬 +x 로 뻗는 둥근 화살표 */
function makeArrow(color: number, name: string): Arrow {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  finishArrow(grp, [shaft, head]);
  return { grp, shaft, head };
}
function setArrow(a: Arrow, len: number): void {
  a.shaft.scale.x = Math.max(1e-4, len - HEAD);
  a.head.position.x = len - HEAD;
}

// 손의 힘(보라): 카메라 쪽을 향해도 촉이 동그랗게 보이지 않도록 촉을 카메라를 마주 보는 납작한 세모로 만든다
const FH_L = 0.12;
const FH_W = 0.075;
function flatHead(mat: THREE.Material, name: string): THREE.Mesh {
  const m = named(mesh(extrude(shapeFrom([[0, -FH_W], [FH_L, 0], [0, FH_W]]), 0.012, 0, 1), mat), name);
  return m;
}

// ───────────── 둥근 손잡이 둘레의 호(손의 좌우 돌림) ─────────────
const ARC_R = 0.2;
const ARC_Y = 0.6;
const ARC_FROM = -155 * DEG; // 위치각 φ: (r cos φ, y, −r sin φ), φ 가 커지면 위에서 보아 반시계
const ARC_TO = -25 * DEG;
const ARC_DEG = FH_L / ARC_R; // 촉의 길이만큼의 각(라디안)
function arcTube(phiA: number, phiB: number, mat: THREE.Material, name: string): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const p = phiA + ((phiB - phiA) * i) / 24;
    pts.push(v3(ARC_R * Math.cos(p), ARC_Y, -ARC_R * Math.sin(p)));
  }
  return named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 10, false), mat), name);
}

export default function buildD053(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.2));

  // ───────────── 재질 ─────────────
  const matStand = paint(0x8b9aa5);
  const matVC = paint(0xffffff); // 정점색으로 색을 나눈 부품
  matVC.vertexColors = true;
  const matBody = paint(0xe1e7eb);
  const matLens = paint(0x263947);
  const matGlass = paint(0x65b7df, { roughness: 0.2 });
  const matImu = paint(RED);
  const WHITE = 0xffffff;
  const YELLOW = 0xf2d348;

  // 0°줄: 고정부는 흰색, 회전부는 노란색. 모터의 면 밖으로 0.004 만 나온다(위치는 원기둥 겉면에 맞춘 상자)
  const MARK = 0.004;
  const MW = 0.015;

  // ═════════════ 장치 하나(손잡이~카메라). 같은 함수를 크기와 모터 각만 다르게 세 번 쓴다 ═════════════
  interface Device {
    root: THREE.Group;
    handleG: THREE.Group;
    yawG: THREE.Group;
    rollG: THREE.Group;
    camG: THREE.Group;
    look: Arrow;
    axes: THREE.Object3D[];
    handle: THREE.Mesh;
    yawStator: THREE.Mesh;
    rollStator: THREE.Mesh;
    tiltStator: THREE.Mesh;
    imu: THREE.Mesh;
  }
  const makeDevice = (sfx: string, lookColor: number): Device => {
    const nm = (s: string): string => s + sfx;
    const root = named(new THREE.Group(), nm('gimbal'));

    // 받침: 바닥 원판 → 기둥 → 컵(공의 둘레는 r 0.105, 공은 r 0.10 이라 틈 0.005)
    {
      const BY = K.B_Y;
      const pts: [number, number][] = [
        [0, 0.18],
        [0.45, 0.18],
        [0.45, 0.24],
        [0.12, 0.24],
        [0.12, 0.33],
        [0.14, 0.33],
        [0.14, BY + 0.0324],
        [0.105 * Math.sin(72 * DEG), BY + 0.105 * Math.cos(72 * DEG)]
      ];
      const N = 24;
      for (let i = 1; i <= N; i++) {
        const th = (72 + (108 * i) / N) * DEG;
        pts.push([0.105 * Math.sin(th), BY + 0.105 * Math.cos(th)]);
      }
      pts.push([0, 0.18]);
      root.add(named(mesh(lathe(pts, 64), matStand), nm('ballStand')));
    }

    // 손잡이 그룹: 회전 H = Rx(b)·Rz(−a)·Ry(c) → Euler(b, c, −a, 'XZY')
    const handleG = named(new THREE.Group(), nm('handleGroup'));
    handleG.position.set(0, K.B_Y, 0);
    handleG.rotation.order = 'XZY';
    root.add(handleG);

    // 공 + 목 + 손잡이 + 무늬 줄(한 메시, 색만 나눔)
    const handle = (() => {
      const parts: THREE.BufferGeometry[] = [];
      parts.push(tint(new THREE.SphereGeometry(0.1, 48, 32), 0xb8c5ce));
      parts.push(tint(cylGeo('y', 0.05, 0.08, 0.2, 0, 0, 32), 0xb8c5ce));
      parts.push(tint(cylGeo('y', 0.11, 0.2, 0.76, 0, 0, 48), 0x334d60));
      const half = Math.asin(0.05 / 0.11);
      for (const y of [0.3, 0.45, 0.6]) {
        const s = annularSector(0.109, 0.116, 1.5 * PI - half, 1.5 * PI + half);
        const sg = extrude(s, 0.03, 0, 10);
        sg.rotateX(-PI / 2); // 모양의 y → −z(앞 +z 면), 압출 → y
        sg.translate(0, y, 0);
        parts.push(tint(sg, 0x14222d));
      }
      return named(mesh(merge(parts), matVC), nm('handle'));
    })();
    handleG.add(handle);

    // 좌우 돌림 모터의 고정부: 손잡이의 윗면(손잡이 로컬 y 0.76~0.86)
    const yawStator = (() => {
      const y0 = K.O_Y - 0.84;
      const y1 = K.O_Y - 0.74;
      return named(mesh(merge([tint(cylGeo('y', 0.17, y0, y1, 0, 0, 48), 0x2f7fd8), tint(boxGeo(0.17, 0.17 + MARK, y0, y1, -MW, MW), WHITE)]), matVC), nm('yawStator'));
    })();
    handleG.add(yawStator);

    // yawGroup: O 에서 y 축 둘레로 돎
    const yawG = named(new THREE.Group(), nm('yawGroup'));
    yawG.position.set(0, K.O_Y, 0);
    handleG.add(yawG);
    yawG.add(
      named(mesh(merge([tint(cylGeo('y', 0.17, -0.74, -0.66, 0, 0, 48), 0x78b5e8), tint(boxGeo(0.17, 0.17 + MARK, -0.74, -0.66, -MW, MW), YELLOW)]), matVC), nm('yawRotor'))
    );
    yawG.add(
      named(mesh(merge([tint(boxGeo(XT - 0.9, 0.17, -0.66, -0.6, -0.1, 0.1), 0x78b5e8), tint(boxGeo(XT - 0.9, XT - 0.8, -0.6, 0.15, -0.07, 0.07), 0x78b5e8)]), matVC), nm('yawArm'))
    );
    const rollStator = named(
      mesh(merge([tint(cylGeo('x', 0.15, XT - 0.8, XT - 0.71, 0, 0, 40), 0x2fae5a), tint(boxGeo(XT - 0.8, XT - 0.71, 0.15, 0.15 + MARK, -MW, MW), WHITE)]), matVC),
      nm('rollStator')
    );
    yawG.add(rollStator);

    // rollGroup: yawGroup 의 자식, 원점 O, x 축 둘레로 돎
    const rollG = named(new THREE.Group(), nm('rollGroup'));
    yawG.add(rollG);
    rollG.add(
      named(mesh(merge([tint(cylGeo('x', 0.15, XT - 0.71, XT - 0.62, 0, 0, 40), 0x83cfa1), tint(boxGeo(XT - 0.71, XT - 0.62, 0.15, 0.15 + MARK, -MW, MW), YELLOW)]), matVC), nm('rollRotor'))
    );
    rollG.add(
      named(mesh(merge([tint(boxGeo(XT - 0.62, XT - 0.54, -0.07, 0.07, -0.14, 0.24), 0x83cfa1), tint(boxGeo(XT - 0.62, XT + 0.07, -0.07, 0.07, 0.24, 0.32), 0x83cfa1)]), matVC), nm('rollArm'))
    );
    const tiltStator = named(
      mesh(merge([tint(cylGeo('z', 0.13, 0.17, 0.24, XT, 0, 40), 0xf08c1e), tint(boxGeo(XT - MW, XT + MW, 0.13, 0.13 + MARK, 0.17, 0.24), WHITE)]), matVC),
      nm('tiltStator')
    );
    rollG.add(tiltStator);

    // cameraGroup: rollGroup 의 자식, 위치 (XT, 0, ZC), z 축 둘레로 돎
    const camG = named(new THREE.Group(), nm('cameraGroup'));
    camG.position.set(XT, 0, ZC);
    rollG.add(camG);
    camG.add(named(mesh(rboxGeo(-0.24, 0.24, -0.2, 0.2, -0.2, 0.2, 0.04, 0.008), matBody), nm('cameraBody')));
    camG.add(named(mesh(cylGeo('x', 0.14, 0.24, 0.42, 0, 0, 48), matLens), nm('cameraLens')));
    camG.add(named(mesh(cylGeo('x', 0.115, 0.42, 0.425, 0, 0, 48), matGlass), nm('cameraGlass')));
    camG.add(
      named(mesh(merge([tint(cylGeo('z', 0.13, 0.2, 0.27, 0, 0, 40), 0xffc27b), tint(boxGeo(-MW, MW, 0.13, 0.13 + MARK, 0.2, 0.27), YELLOW)]), matVC), nm('tiltRotor'))
    );
    const imu = named(mesh(boxGeo(-0.1, 0.1, 0.2, 0.25, -0.08, 0.08), matImu), nm('imuSensor'));
    camG.add(imu);

    // 카메라가 보는 방향(힘이 아니다): 렌즈 앞 (0.46, 0, 0)에서 +x 로 길이 0.50
    const look = makeArrow(lookColor, nm('lookArrow'));
    look.grp.position.set(0.46, 0, 0);
    setArrow(look, 0.5);
    camG.add(look.grp);

    // 세 축(1단계): 서로 다른 그룹에 붙고 깊이 검사를 한다
    const axes: THREE.Object3D[] = [];
    if (sfx === '') {
      const axis = (color: number, geo: THREE.BufferGeometry, nme: string, parent: THREE.Object3D): void => {
        const m = named(mesh(geo, glow(color, 0.8)), nme);
        m.castShadow = false;
        m.receiveShadow = false;
        m.userData.noAO = true;
        setMM(m, { kind: 'flow' });
        parent.add(m);
        axes.push(m);
      };
      axis(0x2f7fd8, cylGeo('y', 0.008, -0.94, 0.43, 0, 0, 12), 'yawAxis', yawG);
      axis(0x2fae5a, cylGeo('x', 0.008, -0.86, 0.82, 0, 0, 12), 'rollAxis', rollG);
      axis(0xf08c1e, cylGeo('z', 0.008, -0.46, 0.56, XT, 0, 12), 'tiltAxis', rollG);
    }
    return { root, handleG, yawG, rollG, camG, look, axes, handle, yawStator, rollStator, tiltStator, imu };
  };

  const main = makeDevice('', SKY);
  g.add(main.root);
  const devA = makeDevice('A', SKY);
  devA.root.position.set(-1.1, 0.045, 0);
  devA.root.scale.setScalar(0.75);
  const devL = makeDevice('L', RED);
  devL.root.position.set(0.85, 0.045, 0);
  devL.root.scale.setScalar(0.75);
  g.add(devA.root, devL.root);

  // ───────────── 손의 힘(보라): 직선 화살표와 손잡이 둘레의 호 ─────────────
  const matPurple = arrowMat(PURPLE);
  const handArrow = named(new THREE.Group(), 'handMove');
  const handShaft = (() => {
    const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
    sg.rotateZ(-PI / 2);
    sg.translate(0.5, 0, 0);
    return mesh(sg, matPurple);
  })();
  const handHead = flatHead(matPurple, 'handMoveHead');
  handArrow.add(handShaft, handHead);
  finishArrow(handArrow, [handShaft, handHead]);
  g.add(handArrow);
  // 호는 손잡이의 앞뒤·옆 기울임만 따라간다(좌우 돌림은 따라가지 않음)
  const arcG = named(new THREE.Group(), 'handTurn');
  arcG.position.set(0, K.B_Y, 0);
  arcG.rotation.order = 'XZY';
  const arcPos = {
    tube: arcTube(ARC_FROM, ARC_TO - ARC_DEG, matPurple, 'handTurnTubePlus'),
    head: flatHead(matPurple, 'handTurnHeadPlus'),
    phi: ARC_TO - ARC_DEG
  };
  const arcNeg = {
    tube: arcTube(ARC_FROM + ARC_DEG, ARC_TO, matPurple, 'handTurnTubeMinus'),
    head: flatHead(matPurple, 'handTurnHeadMinus'),
    phi: ARC_FROM + ARC_DEG
  };
  const arcPlusG = named(new THREE.Group(), 'handTurnPlus');
  const arcMinusG = named(new THREE.Group(), 'handTurnMinus');
  arcPlusG.add(arcPos.tube, arcPos.head);
  arcMinusG.add(arcNeg.tube, arcNeg.head);
  arcPos.head.position.set(ARC_R * Math.cos(arcPos.phi), ARC_Y, -ARC_R * Math.sin(arcPos.phi));
  arcNeg.head.position.set(ARC_R * Math.cos(arcNeg.phi), ARC_Y, -ARC_R * Math.sin(arcNeg.phi));
  arcG.add(arcPlusG, arcMinusG);
  finishArrow(arcPlusG, [arcPos.tube, arcPos.head]);
  finishArrow(arcMinusG, [arcNeg.tube, arcNeg.head]);
  g.add(arcG);

  // ═════════════ 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ═════════════
  tip(main.camG, 'tipCam', 0.12, 0.201, 0.15);
  tip(main.handle, 'tipHandle', 0.06, 0.45, 0.093);
  tip(main.imu, 'tipImu', 0, 0.251, 0);
  tip(main.yawStator, 'tipYaw', 0, K.O_Y - 0.79, 0.171);
  tip(main.rollStator, 'tipRoll', XT - 0.79, 0.134, 0.0705);
  tip(main.rollG, 'tipTilt', XT + 0.092, 0.093, 0.17);

  // ═════════════ 상태 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { front: 20, side: 20 };
  const ctl = { front: CTL0.front, side: CTL0.side };
  const hand = K.newHand();
  const mot = K.newMotors();
  const zero = K.newMotors();
  const hA = K.newHand();
  const hB = K.newHand();
  /** 카메라(장치의 cameraGroup)가 따라가는 O 의 처음 높이 */
  const O_REST = K.B_Y + K.O_Y;
  const fp: [number, number, number] = [0, 0, 0];
  let lockAngle = 0;

  const eul = new THREE.Euler(0, 0, 0, 'XZY');
  const qH = new THREE.Quaternion();
  const mc = new THREE.Matrix4();
  const vO = new THREE.Vector3();
  const vP = new THREE.Vector3();
  const vQ = new THREE.Vector3();
  const vT = new THREE.Vector3();
  const vD = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const bX = new THREE.Vector3();
  const bY = new THREE.Vector3();
  const bZ = new THREE.Vector3();
  const mB = new THREE.Matrix4();
  const qW = new THREE.Quaternion();
  const qInv = new THREE.Quaternion();
  const QH = (a: number, b: number, c: number, out: THREE.Quaternion): THREE.Quaternion => out.setFromEuler(eul.set(b, c, -a, 'XZY'));

  /** 장치의 손잡이·세 모터의 자세 */
  const setDevice = (d: Device, a: number, b: number, c: number, m: K.Motors): void => {
    d.handleG.rotation.set(b, c, -a);
    d.yawG.rotation.y = m.y;
    d.rollG.rotation.x = m.r;
    d.camG.rotation.z = m.p;
  };
  /** 장치의 cameraGroup 로컬 → g 안의 좌표 */
  const camPoint = (d: Device, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 => {
    d.root.updateMatrix();
    d.handleG.updateMatrix();
    d.yawG.updateMatrix();
    d.rollG.updateMatrix();
    d.camG.updateMatrix();
    mc.copy(d.root.matrix).multiply(d.handleG.matrix).multiply(d.yawG.matrix).multiply(d.rollG.matrix).multiply(d.camG.matrix);
    return out.set(x, y, z).applyMatrix4(mc);
  };
  /** 손잡이 로컬 점 → g 안의 좌표(주 장치) */
  const handlePoint = (a: number, b: number, c: number, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 => {
    QH(a, b, c, qH);
    return out.set(x, y, z).applyQuaternion(qH).add(vC.set(0, K.B_Y, 0));
  };

  const views = [
    { pos: [2.25, 2.45, 4.3] as [number, number, number], target: [0.24, 1.38, 0] as [number, number, number] },
    { pos: [1.25, 2.62, 2.2] as [number, number, number], target: [0, 1.79, 0.02] as [number, number, number] },
    // 설계표는 [0.9, 2.4, 5.2] → [0.1, 1.12, 0]. 두 장치가 화면 폭의 65% 라 조금 다가갔다(제목 이름표가 아래로 잘리지 않는 만큼)
    { pos: [0.85, 2.3, 4.8] as [number, number, number], target: [0.1, 1.06, 0] as [number, number, number] }
  ];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, show });
  };
  /** O(세 모터의 중심, 세계 좌표) 에서 세계 방향으로 떨어진 자리 */
  const nearO = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(vO.x + x, vO.y + y, vO.z + z);
  };
  const at = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };

  // 손의 힘의 끝(이름표 자리)
  let handOn = false;
  const handEnd = new THREE.Vector3();
  const handDir = new THREE.Vector3();

  // 0단계
  addLab(0, '카메라', 0.85, 'tipCam', nearO(0.1, 0.5, -0.1));
  addLab(0, '카메라가 보는 방향', 0.75, null, (w) => {
    camPoint(main, 0.9, 0, 0, vT);
    w.position.set(vT.x, vT.y + 0.2, vT.z);
  });
  addLab(0, '손잡이', 0.85, 'tipHandle', at(0.85, 0.55, 0.4));
  /** 화살표 끝 바로 옆: 오른쪽으로 가는 화살표는 오른쪽, 그 밖에는 왼쪽(반폭 hw 와 틈) */
  const handLabel = (hw: number) => (w: THREE.Group): void => {
    const right = handDir.x > 0.35;
    w.position.set(handEnd.x + (right ? hw : -hw), handEnd.y + (right ? 0.1 : 0.02), handEnd.z + handDir.z * 0.1);
  };
  addLab(0, '손의 힘', 0.85, null, handLabel(0.28), () => handOn);
  // 1단계
  addLab(1, '카메라', 0.55, 'tipCam', nearO(0.75, 0.32, -0.2));
  addLab(1, '관성 센서', 0.55, 'tipImu', nearO(0.2, 0.5, -0.1));
  addLab(1, '좌우 돌림 축 모터', 0.55, 'tipYaw', nearO(0.5, -0.72, 0.2));
  addLab(1, '옆 기울임 축 모터', 0.55, 'tipRoll', nearO(-1.0, 0.44, 0));
  addLab(1, '위아래 축 모터', 0.55, 'tipTilt', nearO(0.6, -0.32, 0.4));
  addLab(1, '손잡이', 0.55, 'tipHandle', nearO(-0.5, -0.92, 0.2));
  // 2단계
  addLab(2, '세 모터가 움직임', 0.9, null, at(-1.1, 0.12, 0.6));
  addLab(2, '세 축을 잠금', 0.9, null, at(0.85, 0.12, 0.6));
  addLab(2, '그대로인 방향', 0.75, null, (w) => {
    camPoint(devA, 0.75, 0, 0, vT);
    w.position.set(vT.x, vT.y + 0.34, vT.z);
  });
  addLab(2, '함께 바뀌는 방향', 0.75, null, (w) => {
    camPoint(devL, 0.75, 0, 0, vT);
    // 설계표는 세계 (−0.10, 0.30, 0). 잠근 카메라가 기울어 앞끝이 내려가면 카메라 윗면을 가려 위로 올렸다(오른쪽으로는 화면 밖으로 잘림)
    w.position.set(vT.x - 0.06, vT.y + 0.44, vT.z);
  });

  // ───────────── 그리기 ─────────────
  /** 촉을 카메라를 마주 보게: 로컬 x = 방향, z = 카메라 쪽 */
  const faceCam = (out: THREE.Quaternion, dir: THREE.Vector3, at0: THREE.Vector3, cam: [number, number, number]): void => {
    bX.copy(dir).normalize();
    bZ.set(cam[0] - at0.x, cam[1] - at0.y, cam[2] - at0.z);
    bZ.addScaledVector(bX, -bZ.dot(bX));
    if (bZ.lengthSq() < 1e-8) bZ.set(0, 1, 0).addScaledVector(bX, -bX.y);
    bZ.normalize();
    bY.crossVectors(bZ, bX);
    mB.makeBasis(bX, bY, bZ);
    out.setFromRotationMatrix(mB);
  };
  const camNow = (): [number, number, number] => {
    const p = views[stage]!.pos;
    return stage === 1 ? [p[0] + fp[0], p[1] + fp[1], p[2] + fp[2]] : p;
  };

  const apply = (): void => {
    // 손잡이의 자세
    if (manual) {
      hand.a = ctl.front * DEG;
      hand.b = ctl.side * DEG;
      hand.c = 0;
    } else K.handAt(tm, hand);
    K.motorsFor(hand.a, hand.b, hand.c, mot);

    main.root.visible = stage < 2;
    devA.root.visible = stage === 2;
    devL.root.visible = stage === 2;
    main.look.grp.visible = stage === 0;
    for (const o of main.axes) o.visible = stage === 1;

    if (stage < 2) setDevice(main, hand.a, hand.b, hand.c, mot);
    else {
      setDevice(devA, hand.a, hand.b, hand.c, mot);
      setDevice(devL, hand.a, hand.b, hand.c, zero);
      QH(hand.a, hand.b, hand.c, qW);
      lockAngle = 2 * Math.acos(Math.min(1, Math.abs(qW.w)));
    }

    // O 의 세계 자리(주 장치)
    handlePoint(hand.a, hand.b, hand.c, 0, K.O_Y, 0, vO);
    fp[0] = vO.x;
    fp[1] = vO.y - O_REST;
    fp[2] = vO.z;

    // 손의 힘: 자동일 때 손잡이 점의 속도와 같은 방향, 좌우 돌림은 둥근 화살표
    handOn = false;
    arcG.visible = false;
    handArrow.visible = false;
    // 1단계의 화면은 손잡이의 아랫부분이 가장자리에 걸려 이름표를 둘 수 없어, 손의 힘은 0단계에서만 보인다
    if (stage === 0 && !manual) {
      const h = 0.01;
      K.handAt(tm - h, hA);
      K.handAt(tm + h, hB);
      const rateAB = Math.max(Math.abs(hB.a - hA.a), Math.abs(hB.b - hA.b)) / (2 * h);
      const rateC = (hB.c - hA.c) / (2 * h);
      const cam = camNow();
      if (rateAB > 2 * DEG) {
        handlePoint(hA.a, hA.b, hA.c, 0, ARC_Y, 0, vP);
        handlePoint(hB.a, hB.b, hB.c, 0, ARC_Y, 0, vQ);
        handDir.subVectors(vQ, vP).normalize();
        handlePoint(hand.a, hand.b, hand.c, 0, ARC_Y, 0.13, handEnd);
        handArrow.position.copy(handEnd);
        handArrow.visible = true;
        const len = 0.4;
        handShaft.scale.x = len - FH_L;
        faceCam(handArrow.quaternion, handDir, handEnd, cam);
        handHead.position.set(len - FH_L, 0, 0);
        handEnd.addScaledVector(handDir, len);
        handOn = true;
      }
      if (Math.abs(rateC) > 5 * DEG) {
        arcG.visible = true;
        arcG.quaternion.copy(QH(hand.a, hand.b, 0, qW));
        arcG.updateMatrix();
        const plus = rateC > 0;
        arcPlusG.visible = plus;
        arcMinusG.visible = !plus;
        const A = plus ? arcPos : arcNeg;
        const sgn = plus ? 1 : -1;
        // 촉의 방향: φ 가 커지는 쪽의 접선 (−sin φ, 0, −cos φ)
        vD.set(-Math.sin(A.phi) * sgn, 0, -Math.cos(A.phi) * sgn).applyQuaternion(arcG.quaternion);
        vT.copy(A.head.position).applyQuaternion(arcG.quaternion).add(arcG.position);
        faceCam(qW, vD, vT, cam);
        qInv.copy(arcG.quaternion).invert();
        A.head.quaternion.copy(qInv.multiply(qW));
        if (!handOn) {
          handDir.copy(vD);
          handEnd.copy(vT).addScaledVector(vD, FH_L);
          handOn = true;
        }
      }
    }

    for (const l of labs) {
      const on = l.stage === stage && l.show();
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const deg = (x: number): string => `${Math.round(x / DEG) + 0}°`;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '손잡이의 좌우 돌림', value: deg(hand.c) });
    out.push({ label: '손잡이의 옆 기울임', value: deg(hand.b) });
    out.push({ label: '손잡이의 앞뒤 기울임', value: deg(hand.a) });
    if (stage === 1) {
      out.push({ label: '좌우 돌림 모터', value: deg(mot.y) });
      out.push({ label: '옆 기울임 모터', value: deg(mot.r) });
      out.push({ label: '위아래 모터', value: deg(mot.p) });
    } else if (stage === 2) {
      out.push({ label: '왼쪽 장치의 카메라 방향의 변화', value: '0°' });
      out.push({ label: '오른쪽 장치의 카메라 방향의 변화', value: deg(lockAngle) });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '센서는 카메라와 함께 움직이며 방향의 작은 변화를 알아내요. 조종 컴퓨터가 세 모터를 계속 고쳐 카메라가 같은 방향을 보게 해요.'
          : stage === 1
            ? '손잡이와 카메라 사이에 세 모터가 차례로 있어요. 손잡이가 한 방향으로만 기울면 그 축의 모터만 반대로 돌아요. 여러 방향으로 함께 기울면 앞에 있는 축도 다음 축을 돌리므로, 세 각을 함께 구해야 해요.'
            : '두 손잡이는 같은 모양으로 움직여요. 세 모터가 움직이는 왼쪽 카메라만 처음 방향을 유지해요. 오른쪽은 세 축을 잠갔어요.'
    });
    out.push({ label: '메모', value: '카메라의 방향은 유지되지만 자리는 손잡이를 따라 움직여요. 걸을 때의 위아래 흔들림은 방향을 맞추는 세 모터만으로 다 없앨 수 없어요.' });
    out.push({
      label: '메모',
      value:
        '세 축 모두에서 카메라와 움직이는 부품의 무게 균형을 맞춰 두었어요. 균형이 맞지 않으면 모터가 계속 무게를 버티고 뜨거워질 수 있어요.' +
        (stage === 1 ? ' 각 축의 순서와 팔의 모양은 제품마다 달라요.' : '')
    });
    out.push({
      label: '메모',
      value:
        stage < 2
          ? '손목의 중심을 아래 공 받침으로 바꿨어요. 손잡이 속의 전지, 조종 컴퓨터와 전선은 생략했어요. 실제로는 센서가 알아챈 작은 변화를 계속 고쳐요.'
          : '잠근 장치는 모터의 전기를 끈 것과 달라요. 많은 제품은 좌우로 크게 돌면 카메라도 천천히 따라 돌게 할 수 있어요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '전체 모습', hint: '손잡이를 움직여도 하늘색 화살표는 같은 쪽을 향해요. 카메라의 자리가 움직이는 것도 보세요.', view: views[0]! },
      { id: 'axes', label: '세 축', hint: '한 방향으로 기울면 모터 하나가 움직여요. 두 방향으로 함께 기울면 세 모터가 움직일 수 있어요.', view: views[1]! },
      { id: 'compare', label: '비교하기', hint: '왼쪽은 세 모터가 카메라의 방향을 지켜요. 오른쪽은 세 축을 잠가 카메라도 손잡이와 함께 기울어요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'front', label: '앞뒤로 기울인 손잡이(앞쪽 +)', min: -K.TILT_MAX, max: K.TILT_MAX, step: 5, value: CTL0.front, unit: '°' },
      { id: 'side', label: '옆으로 기울인 손잡이(오른쪽 +)', min: -K.TILT_MAX, max: K.TILT_MAX, step: 5, value: CTL0.side, unit: '°' }
    ],
    presets: [
      { label: '똑바로', values: { front: 0, side: 0 } },
      { label: '앞으로', values: { front: 25, side: 0 } },
      { label: '옆으로', values: { front: 0, side: 25 } },
      { label: '둘 다', values: { front: 25, side: 25 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'front' && id !== 'side') return;
      if (!Number.isFinite(v)) return;
      manual = true;
      ctl[id] = Math.min(K.TILT_MAX, Math.max(-K.TILT_MAX, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.front = CTL0.front;
      ctl.side = CTL0.side;
      apply();
    },
    isManual: () => manual,
    followPoint: () => (stage === 1 ? fp : null),
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
