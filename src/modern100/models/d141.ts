// 141 주차장 차단기 — 상자 속 모터가 크랭크를 반 바퀴 돌리면 연결 막대가 주축 레버를 밀어 주축이 90° 돌고 장대가 올라간다.
// 주축의 용수철 팔에 건 균형 용수철이 장대 무게와 맞서고, 끝 자세에서는 크랭크와 막대가 일직선이 되어 장대를 눌러도 크랭크가 돌지 않는다.
// 설계표 docs/modern100-sheets/141.md · 식은 kit/k141.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 조작(용수철 세기)은 화살표·수치에만 쓰이는 시각만의 값이라 정지 중에도 바로 바뀐다. 장대 움직임은 바꾸지 않는다.
// 좌표는 세계 좌표(길은 z 방향, 장대는 +x). 크랭크·막대·레버는 앞에서 보아 xy 평면 안에서 움직인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k141';

const DEG = K.DEG;
const [QX, QY] = K.Q;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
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

/** 모양(x, y = 세계 x, y)을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 40);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 고리(안 반지름 rIn · 바깥 rOut), z0 ~ z1 */
function ringZ(rIn: number, rOut: number, z0: number, z1: number, segs = 40): THREE.BufferGeometry {
  const g = lathe(
    [
      [rIn, z0],
      [rOut, z0],
      [rOut, z1],
      [rIn, z1],
      [rIn, z0]
    ],
    segs
  );
  g.rotateX(Math.PI / 2); // 단면의 y → 세계 z
  return g;
}

/** 평면 (x, y) 의 막대: 원점에서 +x 로 len, 반폭 hw, z0 ~ z1 */
const barZ = (len: number, hw: number, z0: number, z1: number): THREE.BufferGeometry => boxGeo(0, len, -hw, hw, z0, z1);

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function arrowParts(grp: THREE.Group, color: number): { bar: THREE.Mesh; head: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  m.side = THREE.DoubleSide;
  const barG = new THREE.CylinderGeometry(0.016, 0.016, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.08, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.04, 0, 0);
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
  return { bar, head, mat: m };
}

function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const { bar, head } = arrowParts(grp, color);
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.3);
  return a;
}

function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.08);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** (x, y, z) 에서 각 ang(+x 에서 +y 쪽) 방향으로 길이 len */
function placeArrow(a: Arrow, x: number, y: number, z: number, ang: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = ang;
  setArrowLen(a, len);
}

const BOOM_FRONT_Z = 0.4;

export default function buildD141(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matRoad = paint(0x4a4f55, { roughness: 0.8 });
  const matLine = paint(0xf4f4f0, { roughness: 0.6 });
  const matBase = paint(0x56606a);
  const matYellow = paint(0xe8b52a);
  const matInner = paint(0x9aa6b0);
  const matBearing = paint(0x7d8a96);
  const matMotor = paint(0x4d5a64);
  const matRim = paint(0x9aa6b0);
  const matSteel = steel();
  const matCrank = paint(0xf08c1e);
  const matRod = paint(0x2f7fd8);
  const matLever = paint(0x5f7d95);
  const matWhite = paint(0xf4f4f0);
  const matRed = paint(0xd8503f);
  const matRubber = paint(0x27313a, { roughness: 0.8 });
  const matRest = paint(0x9aa6b0);
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mk(geo, mat, name);
    parent.add(m);
    return m;
  };

  // ───────────── 길 · 기계 상자(고정) ─────────────
  add(boxGeo(-0.95, 0.65, 0.18, 0.183, -1.55, 1.55), matRoad, 'road');
  add(merge([boxGeo(-0.95, -0.91, 0.183, 0.185, -1.55, 1.55), boxGeo(0.61, 0.65, 0.183, 0.185, -1.55, 1.55)]), matLine, 'laneLines');
  add(boxGeo(-1.75, -0.95, 0.18, 0.24, -0.3, 0.3), matBase, 'cabinetBase');
  add(merge([boxGeo(-1.75, -1.73, 0.24, 1.34, -0.3, 0.3), boxGeo(-0.97, -0.95, 0.24, 1.34, -0.3, 0.3), boxGeo(-1.77, -0.93, 1.34, 1.38, -0.32, 0.32)]), matYellow, 'cabinet');
  {
    const outline = [
      [-1.73, 0.24],
      [-0.97, 0.24],
      [-0.97, 1.34],
      [-1.73, 1.34]
    ] as [number, number][];
    const front = shapeFrom(outline);
    front.holes.push(circlePath(QX, QY, 0.05));
    add(plateZ(front, 0.28, 0.3), matYellow, 'frontPanel');
    add(plateZ(shapeFrom(outline), -0.3, -0.28), matYellow, 'backPanel');
    const inner = shapeFrom(outline);
    inner.holes.push(circlePath(QX, QY, 0.05));
    add(plateZ(inner, 0.1, 0.14), matInner, 'innerPlate');
  }
  const backPanel = g.getObjectByName('backPanel')!;
  add(merge([ringZ(0.035, 0.07, 0.14, 0.2).translate(QX, QY, 0), ringZ(0.035, 0.07, 0.24, 0.28).translate(QX, QY, 0)]), matBearing, 'bearings');
  add(boxGeo(-1.28, -0.99, 0.42, 0.68, -0.11, 0.1), matBase, 'gearbox');
  add(merge([cylGeo('y', 0.09, 0.24, 0.42, K.O[0], -0.005, 48)]), matMotor, 'motor');
  add(cylGeo('y', 0.096, 0.395, 0.415, K.O[0], -0.005, 48), matRim, 'motorRim');
  // 용수철 기둥: 안쪽 판에 박힌 못 + 받침 판
  add(cylGeo('z', 0.02, -0.075, 0.1, K.SG[0], K.SG[1], 20), matBearing, 'springPost');
  add(boxGeo(-1.4, -1.3, 0.24, 0.35, 0.06, 0.1), matBearing, 'springPostBase');
  // 장대 받침
  add(
    merge([boxGeo(0.66, 0.74, 0.18, 0.93, 0.34, 0.46), boxGeo(0.64, 0.76, 0.93, 0.99, 0.3, 0.5), boxGeo(0.66, 0.74, 0.99, 1.09, 0.3, 0.35), boxGeo(0.66, 0.74, 0.99, 1.09, 0.45, 0.5)]),
    matRest,
    'boomRest'
  );

  // ───────────── 크랭크(감속기 출력축 둘레) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(K.O[0], K.O[1], 0);
  g.add(crankG);
  crankG.add(mk(merge([cylGeo('z', 0.045, -0.16, -0.13, 0, 0, 32), barZ(K.R, 0.025, -0.16, -0.13), cylGeo('z', 0.025, -0.16, -0.13, K.R, 0, 24)]), matCrank, 'crank'));
  crankG.add(mk(cylGeo('z', 0.025, -0.165, -0.1, 0, 0, 24), matSteel, 'crankShaft'));
  crankG.add(mk(cylGeo('z', 0.018, -0.21, -0.125, K.R, 0, 20), matSteel, 'pinA'));

  // ───────────── 연결 막대(A → B) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  g.add(rodG);
  rodG.add(mk(merge([barZ(K.CL, 0.02, -0.2, -0.17), cylGeo('z', 0.03, -0.2, -0.17, 0, 0, 24), cylGeo('z', 0.03, -0.2, -0.17, K.CL, 0, 24)]), matRod, 'rod'));

  // ───────────── 주축 묶음(주축 · 레버 · 용수철 팔 · 장대, θ 만큼 돈다) ─────────────
  const mainG = named(new THREE.Group(), 'mainG');
  mainG.position.set(QX, QY, 0);
  g.add(mainG);
  mainG.add(mk(cylGeo('z', 0.035, -0.255, 0.465, 0, 0, 24), matSteel, 'mainShaft'));
  // 레버: 로컬 −45° 방향
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.rotation.z = -Math.PI / 4;
  mainG.add(leverG);
  leverG.add(mk(merge([cylGeo('z', 0.05, -0.24, -0.21, 0, 0, 32), barZ(K.L, 0.025, -0.24, -0.21), cylGeo('z', 0.025, -0.24, -0.21, K.L, 0, 24)]), matLever, 'lever'));
  leverG.add(mk(cylGeo('z', 0.018, -0.25, -0.165, K.L, 0, 20), matSteel, 'pinB'));
  // 용수철 팔: 로컬 180° 방향(장대 반대쪽)
  const armG = named(new THREE.Group(), 'springArmG');
  armG.rotation.z = Math.PI;
  mainG.add(armG);
  armG.add(mk(merge([cylGeo('z', 0.05, -0.09, -0.06, 0, 0, 32), barZ(K.ARM, 0.025, -0.09, -0.06)]), matLever, 'springArm'));
  armG.add(mk(cylGeo('z', 0.02, -0.095, -0.055, K.ARM, 0, 24), matSteel, 'springArmHook'));
  // 장대 뭉치와 흰 토막(한 메시), 빨간 토막, 끝 고무
  {
    const whites: THREE.BufferGeometry[] = [boxGeo(-0.11, 0.11, -0.11, 0.11, 0.32, 0.46), boxGeo(-0.15, 0.2, -0.06, 0.06, 0.37, 0.43)];
    const reds: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= 6; k++) {
      reds.push(boxGeo(0.2 + 0.3 * k, 0.35 + 0.3 * k, -0.06, 0.06, 0.37, 0.43));
      if (k < 6) whites.push(boxGeo(0.35 + 0.3 * k, 0.5 + 0.3 * k, -0.06, 0.06, 0.37, 0.43));
    }
    mainG.add(mk(merge(whites), matWhite, 'boom'));
    mainG.add(mk(merge(reds), matRed, 'boomStripes'));
    mainG.add(mk(boxGeo(2.15, 2.18, -0.06, 0.06, 0.37, 0.43), matRubber, 'boomTip'));
  }

  // ───────────── 균형 용수철 ─────────────
  const spring = coilSpring('balanceSpring', 14, 0.035, 0.008, 0x2fae5a);
  const springG = spring.group;
  springG.name = 'balanceSpringG';
  springG.position.set(K.SG[0], K.SG[1], -0.075);
  g.add(springG);

  // ───────────── 화살표(2단계) ─────────────
  const weightA = makeArrow('weightArrow', 0xe03a2e);
  const pullA = makeArrow('springPullArrow', 0x2fae5a);
  g.add(weightA.grp, pullA.grp);
  // 모터가 돌리는 쪽: O 둘레 굽은 화살(미리 만든 버퍼를 고쳐 쓴다)
  const ARC_R = 0.27;
  const ARC_N = 24;
  const arcPos = new Float32Array((ARC_N + 1) * 2 * 3);
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
  {
    const idx: number[] = [];
    for (let k = 0; k < ARC_N; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 3, 2 * k, 2 * k + 3, 2 * k + 2);
    arcGeo.setIndex(idx);
    const nrm = new Float32Array((ARC_N + 1) * 2 * 3);
    for (let i = 0; i < (ARC_N + 1) * 2; i++) nrm[i * 3 + 2] = 1;
    arcGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  }
  const motorArrow = named(new THREE.Group(), 'motorArrow');
  motorArrow.position.set(K.O[0], K.O[1], -0.17);
  const arcParts = arrowParts(motorArrow, 0xf08c1e);
  motorArrow.remove(arcParts.bar);
  const arcMesh = named(mesh(arcGeo, arcParts.mat), 'arc');
  arcMesh.castShadow = false;
  arcMesh.receiveShadow = false;
  arcMesh.renderOrder = 8;
  arcMesh.frustumCulled = false;
  arcMesh.layers.set(1);
  arcMesh.userData.noAO = true;
  motorArrow.add(arcMesh);
  setMM(motorArrow, { kind: 'arrow' });
  g.add(motorArrow);
  const arcHead = arcParts.head;
  // 「모터가 돌리는 쪽」 이름표의 지시선 끝(화살촉을 따라간다). 지시선은 화살표 묶음 속 메시를 대상으로 삼지 않으므로 세계 묶음에 둔다
  const arcTip = tipMesh('tipMotorArrow', g, K.O[0], K.O[1], -0.17);
  // 굽은 길이(설계표) = 띠의 길이. 화살촉은 그 끝에 더 붙는다
  const setArc = (a0: number, dir: number, lenRad: number): void => {
    const band = lenRad;
    for (let k = 0; k <= ARC_N; k++) {
      const a = a0 + (dir * band * k) / ARC_N;
      const c = Math.cos(a);
      const s = Math.sin(a);
      arcPos[k * 6] = (ARC_R - 0.014) * c;
      arcPos[k * 6 + 1] = (ARC_R - 0.014) * s;
      arcPos[k * 6 + 3] = (ARC_R + 0.014) * c;
      arcPos[k * 6 + 4] = (ARC_R + 0.014) * s;
    }
    (arcGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    const e = a0 + dir * band;
    arcHead.position.set(ARC_R * Math.cos(e), ARC_R * Math.sin(e), 0);
    arcHead.rotation.z = e + (dir * Math.PI) / 2;
    arcTip.position.set(K.O[0] + arcHead.position.x, K.O[1] + arcHead.position.y, -0.17);
  };

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  tipMesh('tipBoom', mainG, 1.4, 0.06, 0.43);
  tipMesh('tipCabinet', g, -1.6, 1.0, 0.3);
  tipMesh('tipRest', g, 0.7, 0.6, 0.46);
  tipMesh('tipShaft', mainG, 0, 0, 0.465);
  tipMesh('tipMotor', g, K.O[0], 0.33, -0.095);
  tipMesh('tipGearbox', g, -1.05, 0.62, -0.11);
  // 크랭크 점은 축통 옆(로컬 y .037): 다 내린 자세에서 크랭크 팔이 연결 막대 뒤에 가려져도 축통 테는 보인다
  tipMesh('tipCrank', crankG, 0, 0.037, -0.16);
  tipMesh('tipRod', rodG, K.CL / 2, 0, -0.2);
  tipMesh('tipLever', leverG, K.L / 2, 0, -0.24);
  tipMesh('tipArmHook', armG, K.ARM, 0, -0.095);
  tipMesh('tipPinA', crankG, K.R, 0, -0.21);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 용수철 세기: target 은 조작 값, shown 은 화면에 쓰는 값(재생 중에는 부드럽게 따라가고, 정지 중에는 바로 목표로 간다)
  let sTarget = 100;
  let sShown = 100;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let pose = K.poseAt(0);
  let move = 0;

  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: () => [number, number, number];
    target: string | null;
    show?: () => boolean;
    still?: boolean;
  }
  const wp = (x: number, y: number, z: number): (() => [number, number, number]) => () => [x, y, z];
  const ct = Math.cos;
  const sn = Math.sin;
  const TAGS: TagDef[] = [
    // 0 단계
    { stage: 0, text: '차단 장대', k: 0.8, pos: () => [QX + 1.4 * ct(pose.theta) - 0.35 * sn(pose.theta), QY + 1.4 * sn(pose.theta) + 0.35 * ct(pose.theta), 0.4], target: 'tipBoom' },
    { stage: 0, text: '기계 상자', k: 0.74, pos: wp(-2.05, 0.75, 0.45), target: 'tipCabinet' },
    { stage: 0, text: '장대 받침', k: 0.7, pos: wp(1.15, 0.85, 0.8), target: 'tipRest' },
    { stage: 0, text: '주축', k: 0.7, pos: wp(-2.0, 1.55, 0.6), target: 'tipShaft', still: true },
    // 1 단계(뒤에서 본다): 왼쪽 줄은 위에서 아래로 레버·막대·감속기·크랭크·모터, 오른쪽 줄은 용수철 이름표
    { stage: 1, text: '주축 레버', k: 0.5, pos: wp(-0.7, 1.28, -0.55), target: 'tipLever' },
    { stage: 1, text: '연결 막대', k: 0.5, pos: wp(-0.7, 1.0, -0.55), target: 'tipRod' },
    { stage: 1, text: '감속기(속에 웜 기어)', k: 0.5, pos: wp(-0.7, 0.74, -0.55), target: 'tipGearbox' },
    { stage: 1, text: '크랭크', k: 0.5, pos: wp(-0.7, 0.5, -0.55), target: 'tipCrank' },
    { stage: 1, text: '모터', k: 0.5, pos: wp(-0.7, 0.3, -0.55), target: 'tipMotor' },
    { stage: 1, text: '균형 용수철', k: 0.5, pos: wp(-1.95, 0.6, -0.55), target: 'balanceSpringEnd', show: () => sShown > 0.05 },
    { stage: 1, text: '용수철 팔', k: 0.48, pos: wp(-1.95, 1.15, -0.55), target: 'tipArmHook' },
    // 2 단계
    { stage: 2, text: '장대 무게', k: 0.46, pos: () => [QX + K.COG * ct(pose.theta) - 0.3, QY + K.COG * sn(pose.theta) - 0.22, BOOM_FRONT_Z], target: null },
    { stage: 2, text: '용수철이 당기는 힘', k: 0.46, pos: () => [pose.As[0] - 0.28, pose.As[1] + 0.14, -0.25], target: null, show: () => sShown > 0.05 },
    // 화살촉 옆에 두면 다 내릴 무렵 바닥 아래로 내려가므로, 상자 옆 빈자리에 두고 화살촉까지 지시선을 긋는다(「일직선」 이름표와 같은 때 보이지 않는다)
    { stage: 2, text: '모터가 돌리는 쪽', k: 0.46, pos: wp(-0.62, 0.7, -0.6), target: 'tipMotorArrow', show: () => move !== 0 },
    { stage: 2, text: '균형 용수철', k: 0.46, pos: wp(-1.95, 0.55, -0.55), target: 'balanceSpringEnd', show: () => sShown > 0.05 },
    { stage: 2, text: '크랭크와 막대가 일직선', k: 0.44, pos: wp(-0.62, 0.62, -0.6), target: 'tipPinA', show: () => pose.p === 0 || pose.p === 1 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  const apply = (): void => {
    if (stopped()) sShown = sTarget;
    pose = K.poseAt(tm);
    move = K.moveAt(tm);
    const { A, B, theta } = pose;

    crankG.rotation.z = pose.alpha;
    rodG.position.set(A[0], A[1], 0);
    rodG.rotation.z = Math.atan2(B[1] - A[1], B[0] - A[0]);
    mainG.rotation.z = theta;

    // 균형 용수철(세기 0 이면 떼어 낸 것으로 보고 숨긴다)
    const hasSpring = sShown > 0.05;
    springG.visible = hasSpring;
    springG.rotation.z = pose.springAng;
    spring.set(pose.springLen);

    backPanel.visible = stage === 0;

    // 화살표(2단계)
    const sFrac = sShown / 100;
    weightA.grp.visible = stage === 2;
    placeArrow(weightA, QX + K.COG * Math.cos(theta), QY + K.COG * Math.sin(theta), BOOM_FRONT_Z, -Math.PI / 2, 0.35);
    pullA.grp.visible = stage === 2 && hasSpring;
    if (hasSpring) {
      const ang = Math.atan2(K.SG[1] - pose.As[1], K.SG[0] - pose.As[0]);
      placeArrow(pullA, pose.As[0], pose.As[1], -0.075, ang, Math.max(0.12, 0.3 * sFrac * (pose.springLen / K.SPRING_MAX)));
    }
    motorArrow.visible = stage === 2 && move !== 0;
    if (move !== 0) {
      const lenRad = (20 + 70 * Math.cos(theta) * (1 - sFrac)) * DEG;
      setArc(pose.alpha, -move, lenRad);
    }

    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.show !== undefined) vis = vis && def.show();
      const p = def.pos();
      w.position.set(p[0], p[1], p[2]);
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
    if (id !== 'spring') return;
    sTarget = K.clamp(v, 0, 100);
    if (stopped()) sShown = sTarget;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    // 정지 직후 0.25초 안에 조작했으면 그때는 update 가 없어 화면이 옛 값에 머문다 → 정지로 보이는 지금 화면까지 바로 맞춘다
    if (stopped() && sShown !== sTarget) {
      sShown = sTarget;
      apply();
    }
    const th = pose.theta / DEG;
    const c = Math.cos(pose.theta);
    const s = sShown;
    out.push({ label: '장대 각도', value: `${th.toFixed(0)}°` });
    out.push({ label: '장대 무게가 돌리려는 힘', value: `${(100 * c).toFixed(0)}%` });
    out.push({ label: '용수철이 돕는 힘', value: `${(s * c).toFixed(0)}%` });
    out.push({ label: '모터가 더 내야 하는 힘', value: `${(100 * c * (1 - s / 100)).toFixed(0)}%` });
    out.push({ label: '크랭크가 돈 각', value: `${(180 * pose.p).toFixed(0)}°` });
    const principle = [
      '모터가 주축을 90° 돌려 장대를 올려요. 다 올리거나 내리면 크랭크와 막대가 일직선이 되어 장대를 눌러도 움직이지 않아요.',
      '크랭크가 반 바퀴 돌면 연결 막대가 주축 레버를 밀어 주축이 90° 돌아요. 모터는 내릴 때 거꾸로 돌아요.',
      '장대가 수평일수록 무게가 주축을 세게 돌리려 해요. 그때 용수철도 가장 길게 늘어나 반대로 당겨요. 그래서 모터는 작은 힘만 내면 돼요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '앞판이 상자 속을 가려요. 「상자 속」과 「무게와 용수철」에서는 뒷판을 떼고 뒤에서 봐요.' });
    } else {
      out.push({ label: '메모', value: '기계 상자 뒷판을 떼고 뒤에서 보아서, 장대는 화면 왼쪽으로 뻗어요.' });
    }
    if (stage === 2) {
      out.push({ label: '색', value: '빨강 화살표는 장대 무게, 초록은 용수철이 당기는 힘, 주황은 모터가 크랭크를 돌리는 쪽이에요. 주황 화살표는 장대가 움직이는 동안만 보이고, 용수철이 약할수록 길어져요.' });
    }
    if (s <= 0.05) {
      out.push({ label: '용수철', value: '떼어 냈어요. 모터가 장대 무게를 모두 감당해요.' });
    }
    out.push({ label: '메모', value: '장대를 상자에 견주어 아주 짧게, 크랭크와 막대를 크게 그렸어요. 감속기 속 웜 기어, 회로, 센서, 손으로 푸는 장치는 뺐어요.' });
    out.push({ label: '메모', value: '용수철은 세기 100%에서 모든 각도에서 장대 무게와 똑같이 맞선다고 보았어요. 실제로는 조금 어긋나서 장대 길이에 맞춰 조절해요.' });
    out.push({ label: '메모', value: '기어로 주축을 바로 돌리거나 모터가 한 방향으로 계속 도는 것도 있어요. 장대의 빨강·흰 줄은 잘 보이게 칠한 것이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '장대 올리기', hint: '장대는 상자 속 주축에 붙어 90° 돌아요. 다 올리거나 내리면 그 자리에 멈춰요.', view: { pos: [1.1, 2.95, 4.3], target: [-0.35, 1.72, 0] } },
      { id: 'inside', label: '상자 속', hint: '뒤에서 보아 장대가 왼쪽에 있어요. 모터가 크랭크를 반 바퀴 돌리면 막대가 주축 레버를 밀어요.', view: { pos: [-0.65, 1.1, -2.3], target: [-1.3, 0.8, 0] } },
      { id: 'balance', label: '무게와 용수철', hint: '장대가 내려올수록 용수철이 늘어나 장대 무게에 맞서요. 용수철 세기를 줄여 모터의 짐을 보세요.', view: { pos: [-0.9, 1.55, -2.75], target: [-1.15, 1.05, 0] } }
    ],
    setStage,
    controls: [{ id: 'spring', label: '용수철 세기(0 없음 · 100 맞춤)', min: 0, max: 100, step: 10, value: 100, unit: '%' }],
    presets: [
      { label: '없음', values: { spring: 0 } },
      { label: '반', values: { spring: 50 } },
      { label: '맞춤', values: { spring: 100 } }
    ],
    setControl,
    resetControls(): void {
      sTarget = 100;
      if (stopped()) sShown = 100;
      apply();
    },
    isManual: () => sTarget !== 100,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      // 재생 중에는 용수철 세기가 부드럽게 목표로 간다(조작을 바꾸거나 자동으로 돌아갈 때 튀지 않게)
      // 시간을 되돌리는 호출(dt 나 speed 가 음수)에도 늘 목표 쪽으로만 가고 0~100 을 넘지 않는다
      const d = sTarget - sShown;
      if (Math.abs(d) < 0.3) sShown = sTarget;
      else sShown = K.clamp(sShown + d * (1 - Math.exp(-8 * Math.abs(dt * speed))), 0, 100);
      apply();
    },
    view: { pos: [1.1, 2.95, 4.3], target: [-0.35, 1.72, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
