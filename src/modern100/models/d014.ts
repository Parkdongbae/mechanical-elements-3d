// 014 수정 테이프 — 흰 막은 종이에 남고 투명한 띠만 감긴다. 감는 바퀴가 띠보다 많이 감으려 해서 새 테이프 바퀴와 큰 기어 사이의 마찰 고리가 미끄러진다.
// 설계표 docs/modern100-sheets/014.md · 식과 접선 계산은 kit/k014.ts. 모든 움직임은 시각 t 만의 닫힌 식(속 모형 T = 15 초, 0단계 7.5 초).
// 좌표: 공구 그룹 로컬 = 속 모형 좌표(+x 오른쪽, +y 위, +z 앞). 시계 방향이 음수 각. 새 테이프 바퀴·큰 기어·감는 바퀴는 서로 다른 회전 그룹이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, meshAngle, rotArrow, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, pathFrom, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k014';
import { boxGeo, boxMesh, cylMesh, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const GREEN = 0x2fae5a;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;
const SKY = 0x73bfe5;
const PURPLE = 0x7a4fd0;
/** 흰 막이 잘 보이게 설계표(0xc9dbe6)보다 조금 짙은 하늘빛 회색 */
const PAPER_COLOR = 0xb4c8d6;
/** 0단계의 고정 글자는 흰 테이프(폭 0.15)가 완전히 덮도록 획의 z 길이를 0.8배로 줄인다 */
const LOOK_STROKE_K = 0.8;
const wrap2pi = (a: number): number => a - Math.round(a / K.TAU) * K.TAU;

/** z축 관(구멍 있는 원통): 반지름 rIn ~ rOut, z0 ~ z1 */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs = 64): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 롤의 겉(흰색)과 양옆 면(옅은 하늘빛)을 정점색으로 칠한 관 */
function rollGeo(r0: number, r1: number, z0: number, z1: number, wall: number, side: number): THREE.BufferGeometry {
  const g = zTube(r0, r1, z0, z1, 72);
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const cw = new THREE.Color(wall);
  const cs = new THREE.Color(side);
  const arr = new Float32Array(nor.count * 3);
  for (let i = 0; i < nor.count; i++) {
    const c = Math.abs(nor.getZ(i)) > 0.5 ? cs : cw;
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return g;
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - 0.1);
  const sg = new THREE.CylinderGeometry(0.02, 0.02, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - 0.05, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 기어 하나: 내장된 노란 표시를 떼고 몸 색을 바꾼다. 중심 z −0.34(z −0.40 ~ −0.28) */
function makeGear(teeth: number, color: number, name: string): THREE.Group {
  const grp = spurGear(teeth, K.MODULE, { width: 0.12, spokes: 0 });
  const mark = grp.children[1] as THREE.Mesh | undefined;
  if (mark) {
    grp.remove(mark);
    mark.geometry.dispose();
    (mark.material as THREE.Material).dispose();
  }
  const body = grp.children[0] as THREE.Mesh;
  (body.material as THREE.Material).dispose();
  body.material = paint(color, { roughness: 0.45 });
  body.name = name;
  grp.position.z = -0.34;
  return grp;
}

interface Reels {
  coreG: THREE.Group;
  gearG: THREE.Group;
  takeG: THREE.Group;
  core: THREE.Mesh;
  bobbin: THREE.Mesh;
  big: THREE.Mesh;
  small: THREE.Mesh;
  ring: THREE.Mesh;
}

/** 두 축의 부품(테이프는 따로). st 가 있으면 두 롤을 함께 만든다. 새 롤의 선은 새것(newLine)에만 */
function buildReels(parent: THREE.Group, st: K.Reel | null, newLine: boolean): Reels {
  const R = new THREE.Group();
  R.name = 'reels';
  parent.add(R);
  const [sx, sy] = K.S0;
  const [kx, ky] = K.K0;
  const white = paint(0xffffff, { roughness: 0.4, metalness: 0 });
  const thin = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // 고정된 것: 두 축, 누름 뚜껑, 감는 쪽 뚜껑
  R.add(cylMesh('z', 0.09, -0.445, 0.22, sx, sy, steel(), 'supplyAxle', 36));
  R.add(cylMesh('z', 0.036, -0.445, 0.22, kx, ky, steel(), 'takeupAxle', 24));
  const capG = zTube(0.09, 0.15, 0.18, 0.22, 48);
  capG.translate(sx, sy, 0);
  R.add(named(mesh(capG, steel()), 'pressCap'));
  const tcapG = zTube(0.036, 0.065, 0.18, 0.22, 32);
  tcapG.translate(kx, ky, 0);
  R.add(named(mesh(tcapG, steel()), 'takeupCap'));

  // 새 테이프 바퀴(주황) + 앞면 흰 선 (+ 새 롤)
  const coreG = new THREE.Group();
  coreG.name = 'coreGroup';
  coreG.position.set(sx, sy, 0);
  R.add(coreG);
  const core = named(mesh(zTube(0.095, 0.28, -0.22, 0.18, 64), paint(ORANGE)), 'supplyCore');
  coreG.add(core);
  coreG.add(thin(boxMesh(0.17, 0.27, -0.012, 0.012, 0.18, 0.188, white, 'coreLine')));
  if (st) {
    const roll = named(mesh(rollGeo(0.28, st.rs - 0.006, -0.15, 0.15, 0xffffff, 0xd9eaf1), paint(0xffffff, { roughness: 0.5 })), 'supplyRoll');
    (roll.material as THREE.MeshPhysicalMaterial).vertexColors = true;
    coreG.add(roll);
    if (newLine) {
      coreG.add(thin(boxMesh(0.31, st.rs - 0.015, -0.01, 0.01, 0.15, 0.159, paint(0xb73538, { roughness: 0.4 }), 'rollLine')));
    }
  }

  // 큰 기어(파랑) + 마찰 고리(큰 기어에 고정) + 기어의 흰 선
  const gearG = new THREE.Group();
  gearG.name = 'gearGroup';
  gearG.position.set(sx, sy, 0);
  R.add(gearG);
  const gBig = makeGear(K.Z_BIG, BLUE, 'supplyGear');
  gearG.add(gBig);
  const ring = named(mesh(zTube(0.18, 0.275, -0.28, -0.22, 64), paint(0x30363d, { roughness: 0.6 })), 'clutchRing');
  gearG.add(ring);
  gearG.add(thin(boxMesh(0.4, 0.63, -0.012, 0.012, -0.28, -0.271, white, 'gearLine')));

  // 작은 기어와 감는 바퀴(초록)는 한 그룹
  const takeG = new THREE.Group();
  takeG.name = 'takeupGroup';
  takeG.position.set(kx, ky, 0);
  R.add(takeG);
  const gSmall = makeGear(K.Z_SMALL, GREEN, 'takeupGear');
  takeG.add(gSmall);
  const bobbin = named(mesh(zTube(0.04, 0.2, -0.28, 0.18, 48), paint(GREEN)), 'takeupBobbin');
  takeG.add(bobbin);
  takeG.add(thin(boxMesh(0.08, 0.19, -0.01, 0.01, 0.18, 0.188, white, 'takeupLineA')));
  takeG.add(thin(boxMesh(-0.19, -0.08, -0.01, 0.01, 0.18, 0.188, white, 'takeupLineB')));
  if (st) {
    takeG.add(named(mesh(zTube(0.2, st.rt - 0.006, -0.15, 0.15, 64), paint(SKY, { roughness: 0.5 })), 'takeupRoll'));
  }
  return { coreG, gearG, takeG, core, bobbin, big: gBig.children[0] as THREE.Mesh, small: gSmall.children[0] as THREE.Mesh, ring };
}

interface TapeState {
  grp: THREE.Group;
  reels: Reels;
  P: K.TapePath;
  dots: THREE.InstancedMesh;
  feedWhite: THREE.Mesh;
  returnCarrier: THREE.Mesh;
  pull: THREE.Group;
}

/** 왼쪽 법선 쪽으로 off 만큼 옮긴 길이 × 0.012 × 0.30 상자 */
function lineBox(L: K.Line, off: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = named(mesh(new THREE.BoxGeometry(L.len, K.TAPE_T, K.TAPE_W), mat), name);
  const nx = -Math.sin(L.th);
  const ny = Math.cos(L.th);
  m.position.set((L.a[0] + L.b[0]) / 2 + off * nx, (L.a[1] + L.b[1]) / 2 + off * ny, 0);
  m.rotation.z = L.th;
  m.castShadow = false;
  return m;
}

function buildState(st: K.Reel, isNew: boolean): TapeState {
  const grp = new THREE.Group();
  grp.name = isNew ? 'stateNew' : 'stateUsed';
  const reels = buildReels(grp, st, isNew);
  const P = K.tapePath(st);
  const carMat = paint(SKY, { roughness: 0.5 });
  const whiteMat = paint(0xfffdf6, { roughness: 0.5 });
  const sfx = isNew ? 'N' : 'U';
  grp.add(lineBox(P.feed, 0, carMat, 'feedCarrier' + sfx));
  const feedWhite = lineBox(P.feed, K.TAPE_T, whiteMat, 'feedWhite' + sfx);
  grp.add(feedWhite);
  const returnCarrier = lineBox(P.ret, 0, carMat, 'returnCarrier' + sfx);
  grp.add(returnCarrier);
  // 누름 끝의 코: 나감 각에서 들어옴 각 + 360°까지 반시계로 그린 부채꼴(띠는 시계 방향으로 지난다)
  const noseC = named(mesh(extrude(annularSector(0.055, 0.067, P.outA, P.inA + K.TAU), K.TAPE_W, 0, 48), carMat), 'noseCarrier' + sfx);
  noseC.position.set(K.N0[0], K.N0[1], 0);
  noseC.castShadow = false;
  grp.add(noseC);
  const noseW = named(mesh(extrude(annularSector(0.067, 0.079, -Math.PI / 2, P.inA), K.TAPE_W, 0, 12), whiteMat), 'noseWhite' + sfx);
  noseW.position.set(K.N0[0], K.N0[1], 0);
  noseW.castShadow = false;
  grp.add(noseW);

  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 12, 8), paint(0x12618f, { roughness: 0.4 }), K.DOT_N);
  dots.name = 'carrierMarks' + sfx;
  dots.castShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  grp.add(dots);

  const pull = makeArrow(0.25, SKY, 'tapePull' + sfx);
  pull.position.set(P.feed.a[0], P.feed.a[1], 0.2);
  pull.rotation.z = P.feed.th;
  grp.add(pull);
  return { grp, reels, P, dots, feedWhite, returnCarrier, pull };
}

export default function buildD014(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.2));

  const lookG = new THREE.Group();
  lookG.name = 'look';
  const innerG = new THREE.Group();
  innerG.name = 'inner';
  const clutchG = new THREE.Group();
  clutchG.name = 'clutch';
  const labelRoot = new THREE.Group();
  labelRoot.name = 'labels';
  g.add(lookG, innerG, clutchG, labelRoot);

  const caseMat = paint(0x497f99);
  const darkGray = paint(0x4a4f55, { roughness: 0.5 });

  // ═════════════ 0단계: 겉모습 ═════════════
  // 종이·글자·흰 테이프는 같은 불투명도를 함께 쓴다(만들 때부터 transparent)
  const fadeMat = (m: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial => {
    m.transparent = true;
    return m;
  };
  const matPaperL = fadeMat(paint(PAPER_COLOR));
  const matInkL = fadeMat(paint(0x263238, { roughness: 0.6 }));
  const matWhiteL = fadeMat(paint(0xfffdf6, { roughness: 0.5 }));
  const fadeMats = [matPaperL, matInkL, matWhiteL];
  const paperLook = new THREE.Group();
  paperLook.name = 'paperLookG';
  lookG.add(paperLook);
  const paperMesh = boxMesh(-2.1, 2.1, 0.18, K.PAPER_Y, -0.8, 0.8, matPaperL, 'paperLook');
  paperMesh.renderOrder = 1;
  paperLook.add(paperMesh);
  // 고정 글자 줄 셋(x −1.7 ~ 1.95, 간격 0.1825). 맨 오른쪽 글자 하나는 이름표 대상이라 따로 만든다
  {
    const parts: THREE.BufferGeometry[] = [];
    const endParts: THREE.BufferGeometry[] = [];
    for (const row of K.LETTER_ROWS) {
      for (let k = 0; k <= 20; k++) {
        const x = -1.7 + k * 0.1825;
        const into = row.z === 0.5 && k === 20 ? endParts : parts;
        for (const [a, b, len] of K.STROKES) into.push(boxGeo(x + a, x + b, K.PAPER_Y, K.PAPER_Y + K.INK_H, row.z - (len * LOOK_STROKE_K) / 2, row.z + (len * LOOK_STROKE_K) / 2));
      }
    }
    const ink = named(mesh(merge(parts), matInkL), 'inkLook');
    ink.renderOrder = 2;
    ink.castShadow = false;
    const end = named(mesh(merge(endParts), matInkL), 'letterEnd');
    end.renderOrder = 2;
    end.castShadow = false;
    paperLook.add(ink, end);
  }
  // 흰 테이프: x −1.85 에서 시작하는 길이 1 상자를 scale.x 로 늘린다
  const whiteLook = named(mesh(boxGeo(0, 1, K.PAPER_Y, 0.222, -0.075, 0.075), matWhiteL), 'whiteLook');
  whiteLook.position.x = -1.85;
  whiteLook.renderOrder = 3;
  whiteLook.castShadow = false;
  paperLook.add(whiteLook);

  const toolLook = new THREE.Group();
  toolLook.name = 'toolLook';
  toolLook.scale.setScalar(0.5);
  lookG.add(toolLook);
  const caseLook = named(mesh(extrude(shapeFrom(K.CASE_OUTLINE), 1.0, 0, 2), paint(BLUE)), 'caseLook');
  toolLook.add(caseLook);
  const bandG = zTube(0.4, 0.46, 0.5, 0.506, 64);
  bandG.translate(0.6, 1.3, 0);
  toolLook.add(named(mesh(bandG, paint(0x1d3f6a, { roughness: 0.6 })), 'gripBand'));
  const P_NEW = K.tapePath(K.NEW);
  const tipLook = named(
    mesh(
      extrude(stadiumShape(K.N0[0], K.N0[1], K.N0[0] + 0.22 * Math.cos(K.TIP_ANG), K.N0[1] + 0.22 * Math.sin(K.TIP_ANG), K.TIP_HW), 0.3, 0, 24),
      darkGray
    ),
    'tipLook'
  );
  toolLook.add(tipLook);
  const tipCarrierLook = named(mesh(extrude(annularSector(0.055, 0.067, P_NEW.outA, P_NEW.inA + K.TAU), K.TAPE_W, 0, 48), paint(SKY, { roughness: 0.5 })), 'tipCarrierLook');
  tipCarrierLook.position.set(K.N0[0], K.N0[1], 0);
  const tipWhiteLook = named(mesh(extrude(annularSector(0.067, 0.079, -Math.PI / 2, P_NEW.inA), K.TAPE_W, 0, 12), paint(0xfffdf6, { roughness: 0.5 })), 'tipWhiteLook');
  tipWhiteLook.position.set(K.N0[0], K.N0[1], 0);
  tipCarrierLook.castShadow = tipWhiteLook.castShadow = false;
  toolLook.add(tipCarrierLook, tipWhiteLook);

  const dragForce0 = makeArrow(0.42, PURPLE, 'dragForce0');
  const pressForce0 = makeArrow(0.3, PURPLE, 'pressForce0');
  pressForce0.rotation.z = -Math.PI / 2;
  const liftForce0 = makeArrow(0.3, PURPLE, 'liftForce0');
  liftForce0.rotation.z = Math.PI / 2;
  lookG.add(dragForce0, pressForce0, liftForce0);

  // ═════════════ 1·3단계: 속(종이 + 공구) ═════════════
  const matPaper = paint(PAPER_COLOR);
  const paper = boxMesh(-2.12, 2.12, 0.18, K.PAPER_Y, -0.8, 0.8, matPaper, 'paper');
  innerG.add(paper);
  innerG.add(boxMesh(-2.1, -1.25, K.PAPER_Y, 0.228, -0.15, 0.15, paint(0xfffdf6, { roughness: 0.5 }), 'placedTape'));
  // 종이의 글자: 줄 셋 × 12자 × 획 셋(획마다 InstancedMesh 하나). 세계 x 는 시각만의 식
  const matInk = paint(0x263238, { roughness: 0.6 });
  const inkInst: THREE.InstancedMesh[] = K.STROKES.map((_, i) => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matInk, K.LETTER_ROWS.length * K.LETTER_N);
    im.name = 'inkStroke' + i;
    im.castShadow = false;
    im.frustumCulled = false;
    innerG.add(im);
    return im;
  });

  const tool = new THREE.Group();
  tool.name = 'tool';
  tool.position.x = 0.25;
  innerG.add(tool);
  tool.add(named(mesh(extrude(shapeFrom(K.CASE_OUTLINE), 0.06, 0, 2), caseMat), 'caseBack'));
  (tool.children[0] as THREE.Mesh).position.z = -0.47;
  {
    const cutShape = shapeFrom(K.CASE_OUTLINE);
    cutShape.holes.push(pathFrom(K.insetPolygon(K.CASE_OUTLINE, 0.025)));
    const cut = named(mesh(extrude(cutShape, 0.004, 0, 2), paint(CUT, { roughness: 0.6 })), 'caseCut');
    cut.position.z = -0.438;
    cut.castShadow = false;
    tool.add(cut);
  }
  const tipBlock = named(mesh(extrude(stadiumShape(K.N0[0], K.N0[1], K.TIP_END[0], K.TIP_END[1], K.TIP_HW), 0.3, 0, 24), darkGray), 'tipBlock');
  tool.add(tipBlock);
  tool.add(cylMesh('z', 0.045, -0.44, -0.15, K.TIP_END[0], K.TIP_END[1], darkGray, 'tipSupport', 24));

  const stN = buildState(K.NEW, true);
  const stU = buildState(K.USED, false);
  tool.add(stN.grp, stU.grp);

  const dragForce1 = makeArrow(0.42, PURPLE, 'dragForce1');
  dragForce1.position.set(1.2, 1.95, 0.3);
  const pressForce1 = makeArrow(0.3, PURPLE, 'pressForce1');
  pressForce1.rotation.z = -Math.PI / 2;
  pressForce1.position.set(0.1, 2.1, 0.3);
  innerG.add(dragForce1, pressForce1);

  // ═════════════ 2단계: 클러치 확대 ═════════════
  const clutchClose = new THREE.Group();
  clutchClose.name = 'clutchClose';
  clutchClose.scale.setScalar(1.6);
  clutchClose.position.set(-0.83, -0.58, 0);
  clutchG.add(clutchClose);
  const rc = buildReels(clutchClose, null, false);
  clutchG.add(boxMesh(-1.28, 0.68, 0.18, 1.72, -0.8, -0.71, paint(0x637d8e), 'clutchBack'));
  clutchG.add(boxMesh(-1.28, 0.68, 0.18, 0.26, -1.05, -0.8, paint(0x637d8e), 'clutchFoot'));
  const pull2 = rotArrow(0.54, false);
  pull2.name = 'tapePull2';
  pull2.position.set(0.45, 1.5, 0.4);
  pull2.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      const mt = m.material as THREE.MeshStandardMaterial;
      mt.color.set(SKY);
      mt.emissive.set(SKY);
      m.castShadow = false;
    }
  });
  clutchG.add(pull2);

  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });

  // ═════════════ 이름표 ═════════════
  interface LabelDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: THREE.Object3D;
    scale: number;
    still?: boolean;
  }
  const defs: LabelDef[] = [
    { stage: 0, text: '수정 테이프', pos: [-1.1, 1.5, 0.2], target: caseLook, scale: 0.65 },
    { stage: 0, text: '누름 끝', pos: [-1.75, 0.95, 0.3], target: tipLook, scale: 0.65 },
    { stage: 0, text: '글자', pos: [1.3, 0.3, 0.8], target: paperLook.getObjectByName('letterEnd')!, scale: 0.65 },
    { stage: 0, text: '흰 테이프', pos: [-1.0, 0.3, 0.8], target: whiteLook, scale: 0.65 }
  ];
  for (const [stg, so] of [[1, stN], [3, stU]] as [number, TapeState][]) {
    defs.push(
      { stage: stg, text: '새 테이프 바퀴', pos: [1.15, 2.42, 0.2], target: so.reels.core, scale: 0.6, still: true },
      { stage: stg, text: '감는 바퀴', pos: [-0.15, 2.42, 0.2], target: so.reels.bobbin, scale: 0.6, still: true },
      { stage: stg, text: '큰 기어', pos: [1.75, 0.42, 0.2], target: so.reels.big, scale: 0.6, still: true },
      { stage: stg, text: '작은 기어', pos: [-0.85, 2.12, 0.2], target: so.reels.small, scale: 0.6, still: true },
      { stage: stg, text: '누름 끝', pos: [-1.55, 0.72, 0.2], target: tipBlock, scale: 0.6 },
      { stage: stg, text: '쓰고 난 투명 띠', pos: [-1.2, 1.35, 0.2], target: so.returnCarrier, scale: 0.6 },
      { stage: stg, text: '흰 막이 붙은 띠', pos: [0.35, 0.55, 0.3], target: so.feedWhite, scale: 0.6 }
    );
  }
  defs.push(
    { stage: 2, text: '큰 기어', pos: [1.2, 2.85, -0.4], target: rc.big, scale: 0.6, still: true },
    { stage: 2, text: '작은 기어', pos: [-1.3, 2.35, -0.4], target: rc.small, scale: 0.6, still: true },
    { stage: 2, text: '마찰 고리', pos: [1.4, 0.6, -0.1], target: rc.ring, scale: 0.6, still: true },
    { stage: 2, text: '새 테이프 바퀴', pos: [0.55, 0.5, 0.6], target: rc.core, scale: 0.6, still: true },
    { stage: 2, text: '감는 바퀴', pos: [-1.0, 0.75, 0.5], target: rc.bobbin, scale: 0.6, still: true }
  );
  const labels: { lg: THREE.Group; def: LabelDef }[] = [];
  for (const def of defs) {
    const lg = new THREE.Group();
    lg.name = `label_${def.stage}_${def.text}`;
    const sp = tag(def.text, v3(0, 0, 0));
    if (def.still === true) sp.userData.leaderStill = true;
    lg.add(leaderTo(sp, def.target));
    lg.position.set(...def.pos);
    lg.scale.setScalar(def.scale);
    labelRoot.add(lg);
    labels.push({ lg, def });
  }
  const labelOf = (stg: number, text: string): THREE.Group => labels.find((l) => l.def.stage === stg && l.def.text === text)!.lg;
  const lbCase = labelOf(0, '수정 테이프');
  const lbTip = labelOf(0, '누름 끝');
  const lbLetter = labelOf(0, '글자');
  const lbWhite = labelOf(0, '흰 테이프');

  // ═════════════ 상태와 그리기 ═════════════
  let tm = 0;
  let stage = 0;
  const L = K.newLook();
  const DR = K.newDrive();
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const pt: K.V2 = [0, 0];

  const setFade = (op: number): void => {
    for (const m of fadeMats) {
      m.opacity = op;
      m.depthWrite = op >= 0.999;
    }
    paperLook.visible = op > 0.002;
  };

  const placeReels = (R: Reels, drv: K.Drive): void => {
    R.coreG.rotation.z = wrap2pi(drv.qS);
    R.gearG.rotation.z = wrap2pi(drv.qG);
    // 작은 기어는 큰 기어에 물리는 각(처음 맞물림 각 포함). 큰 기어의 각은 감는 바퀴에서 거꾸로 정한 것을 그대로 쓴다
    R.takeG.rotation.z = wrap2pi(meshAngle(K.S0, K.Z_BIG, drv.qG, K.K0, K.Z_SMALL));
  };

  const placeDots = (so: TapeState, p: number): void => {
    for (let i = 0; i < K.DOT_N; i++) {
      const u = K.dotU(i, p);
      if (K.pathAt(so.P, u, pt)) {
        const k = K.clamp01(Math.min(u, so.P.total - u) / 0.05);
        tmpP.set(pt[0], pt[1], 0.162);
        tmpS.set(k, k, k);
      } else {
        tmpP.set(0, 0, 0);
        tmpS.set(0, 0, 0);
      }
      tmpQ.identity();
      tmpM.compose(tmpP, tmpQ, tmpS);
      so.dots.setMatrixAt(i, tmpM);
    }
    so.dots.instanceMatrix.needsUpdate = true;
  };

  const placeInk = (p: number): void => {
    K.LETTER_ROWS.forEach((row, ri) => {
      for (let n = 0; n < K.LETTER_N; n++) {
        const j = K.LETTER_J0 + n;
        const x = K.letterX(ri, j, p);
        const k = K.letterScale(x);
        K.STROKES.forEach(([a, b, len], si) => {
          const idx = ri * K.LETTER_N + n;
          if (k <= 0) tmpS.set(0, 0, 0);
          else tmpS.set(k * (b - a), k * K.INK_H, k * len);
          tmpP.set(x + k * ((a + b) / 2), K.PAPER_Y + k * (K.INK_H / 2), row.z);
          tmpQ.identity();
          tmpM.compose(tmpP, tmpQ, tmpS);
          inkInst[si]!.setMatrixAt(idx, tmpM);
        });
      }
    });
    for (const im of inkInst) im.instanceMatrix.needsUpdate = true;
  };

  // 조작: 끈 거리(%). 0단계는 공구가 끈 거리 = 2.1 × 비율, 1~3단계는 띠가 지나간 길이 = 한 주기 길이 × 비율(p = 15 × 비율)
  // 이력: cum = 앞으로 끈 거리의 누적(한 주기 길이 단위, 절대 줄지 않음), last = 지금 값, start = 마지막으로 줄인 뒤의 시작 값.
  // 값이 줄면 공구를 들어 뒤로 옮긴 것으로 보고 종이를 새것으로 바꾼다(릴·글자는 그대로, 흰 막 0). 릴은 앞으로만 돈다.
  let manual = false;
  let lifted = false;
  const CTL0 = { pull: 0 };
  const ctl = { pull: CTL0.pull };
  const hist = { cum: 0, last: 0, start: 0 };
  const invS = (q: number): number => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (K.S(mid) < q) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };

  const apply = (): void => {
    const tDrive = manual ? (hist.cum > 0 ? hist.cum * K.T - 1e-6 : 0) : tm;
    if (stage === 0) {
      if (manual) {
        // 종이에 대고 끄는 동안(c 0.7~4.2 구간과 같은 보임): 새 종이에서 아직 안 끌었으면 누름만 보인다
        const film = hist.last - hist.start;
        L.c = film > 1e-6 ? 2 : 0.5;
        L.d = K.LOOK_LEN * hist.last;
        L.lift = 0;
        L.op = 1;
        L.tape = K.LOOK_LEN * film;
      } else {
        K.look(tm, L);
      }
      whiteLook.position.x = -1.85 + (manual ? K.LOOK_LEN * hist.start : 0);
      toolLook.position.set(-1.1 + L.d, 0.108 + L.lift, 0);
      setFade(L.op);
      whiteLook.scale.x = Math.max(0.001, L.tape);
      const c = L.c;
      dragForce0.visible = c >= 0.7 && c < 4.2;
      dragForce0.position.set(-0.65 + L.d, 1.15 + L.lift, 0.32);
      pressForce0.visible = c >= 0.3 && c < 4.2;
      pressForce0.position.set(-1.15 + L.d, 0.98 + L.lift, 0.32);
      liftForce0.visible = c >= 4.2 && c < 4.8;
      liftForce0.position.set(-0.75 + L.d, 0.95 + L.lift, 0.32);
      lbCase.position.set(-1.1 + L.d, 1.5 + L.lift, 0.2);
      lbTip.position.set(-1.75 + L.d, 0.95 + L.lift, 0.3);
      lbLetter.visible = stage === 0 && L.d < 0.1;
      lbWhite.visible = stage === 0 && L.tape > 0.1 && c < 5.3;
    } else if (stage === 2) {
      K.drive(tDrive, K.NEW, DR);
      placeReels(rc, DR);
    } else {
      const so = stage === 3 ? stU : stN;
      K.drive(tDrive, stage === 3 ? K.USED : K.NEW, DR);
      placeReels(so.reels, DR);
      placeDots(so, DR.p);
      placeInk(DR.p);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    lookG.visible = stage === 0;
    innerG.visible = stage === 1 || stage === 3;
    clutchG.visible = stage === 2;
    stN.grp.visible = stage === 1;
    stU.grp.visible = stage === 3;
    for (const l of labels) l.lg.visible = l.def.stage === stage;
    apply();
  };
  setStage(0);

  // ═════════════ 화면 문구 ═════════════
  const f1 = (v: number): string => v.toFixed(1);
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (manual) out.push({ label: '끈 정도', value: `${Math.round(ctl.pull)}%${ctl.pull <= 0 ? ' (새 종이)' : ''}` });
    if (manual && lifted) out.push({ label: '수정 테이프', value: '들어서 옮겼어요(테이프는 되감기지 않아요)' });
    if (stage === 0) {
      const c = L.c;
      out.push({ label: '지금', value: c < 0.7 ? '종이에 대는 중' : c < 4.2 ? '흰 막을 붙이는 중' : c < 4.8 ? '떼어 내는 중' : c < 6.4 ? '새 종이로 바꾸는 중' : '다시 대고 기다림' });
      out.push({ label: '종이에 남는 것', value: '흰 막' });
      out.push({ label: '몸통으로 돌아가는 것', value: '투명한 띠' });
      out.push({ label: '원리', value: '흰 막은 종이에 붙고 투명한 띠는 누름 끝을 돌아 다시 몸통으로 들어가요.' });
      out.push({ label: '메모', value: '겉모습은 속 모형의 절반 크기로 그렸고, 종이에 붙은 막의 두께는 과장했어요.' });
      out.push({ label: '메모', value: '종이에 붙은 테이프는 남아요. 되풀이를 위해 새 종이로 바꾸며, 떼어 낼 때 흰 막이 끊어져요.' });
      return out;
    }
    const used = stage === 3;
    const st = used ? K.USED : K.NEW;
    const vp = K.V * DR.p;
    const supplyTurns = vp / st.rs / K.TAU;
    const gearTurns = ((vp / st.rt) / K.TAU) * (K.Z_SMALL / K.Z_BIG);
    out.push({ label: '이번 주기에 돈 바퀴', value: `새 테이프 ${f1(supplyTurns)}바퀴 / 큰 기어 ${f1(gearTurns)}바퀴` });
    out.push({ label: '클러치에서 미끄러진 만큼', value: `${(supplyTurns - gearTurns).toFixed(2)}바퀴` });
    if (used) out.push({ label: '감는 바퀴는', value: '띠가 온 만큼만 돌아요' });
    out.push({ label: '감으려는 길이', value: used ? '1.00cm가 올 때 2.67cm를 감으려 해요.' : '1.00cm의 띠가 올 때 기어대로라면 1.25cm를 감으려 해요.' });
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '당겨진 새 테이프 바퀴가 검은 고리와 닿아 파란 기어를 돌려요. 기어 쪽은 감는 바퀴 때문에 더 느리게 돌아, 닿은 면에서 미끄러져요.'
          : '기어대로라면 감는 바퀴가 온 띠보다 많이 감으려 해요. 실제로는 띠가 더 빨리 갈 수 없으므로, 새 테이프 바퀴와 큰 기어가 미끄러져요. 그래서 감는 쪽으로 가는 띠가 팽팽해요.'
    });
    out.push({ label: '메모', value: '속은 1 단위를 약 2cm로 키우고 띠의 두께와 종이에 붙은 막을 과장했어요. 투명한 띠는 하늘색으로 칠했어요.' });
    out.push({ label: '메모', value: '한 주기에는 롤의 굵기가 거의 변하지 않는 것으로 보고, 새것과 거의 다 쓴 모습을 따로 비교했어요. 큰 기어와 클러치의 자리는 제품마다 달라요.' });
    out.push({ label: '메모', value: '수정 테이프를 따라가며 보는 속 모형에서는 종이가 뒤로 가요. 「미끄럼 클러치」 단계에서는 띠와 몸통을 뺐어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '누르며 끌면 흰 테이프가 글자를 덮어요. 들어 올린 뒤에는 새 종이로 바꿔요.', view: { pos: [0.1, 2.75, 5.75], target: [0, 0.72, 0] } },
      { id: 'newroll', label: '새것의 속', hint: '파란 띠의 점과 글자가 같은 빠르기로 움직여요. 흰 막은 종이에 남고 파란 띠만 감겨요.', view: { pos: [0.15, 1.75, 4.75], target: [0.05, 1.12, 0] } },
      { id: 'clutch', label: '미끄럼 클러치', hint: '주황 바퀴의 흰 선이 파란 기어의 흰 선을 앞질러요. 사이의 검은 고리에서 미끄러져요.', view: { pos: [3.3, 2.4, 3.3], target: [0.05, 1.45, -0.15] } },
      { id: 'used', label: '거의 다 썼을 때', hint: '새 테이프가 줄고 감은 띠가 굵어졌어요. 주황 바퀴와 파란 기어의 차이가 더 커요.', view: { pos: [0.15, 1.75, 4.75], target: [0.05, 1.12, 0] } }
    ],
    setStage,
    controls: [{ id: 'pull', label: '끌기 거리', min: 0, max: 100, step: 5, value: CTL0.pull, unit: '%' }],
    presets: [
      { label: '처음으로', values: { pull: 0 } },
      { label: '조금', values: { pull: 20 } },
      { label: '반쯤', values: { pull: 50 } },
      { label: '끝까지', values: { pull: 100 } }
    ],
    // 테이프는 거꾸로 밀어 넣을 수 없다: 값을 줄이면 「새 종이에 처음부터 다시 그만큼 끈 것」으로 본다(흰 막이 빨려 들어가는 동작은 없다)
    setControl(id: string, value: number): void {
      if (id !== 'pull') return;
      if (!manual) {
        manual = true;
        ctl.pull = CTL0.pull;
        // 릴·글자는 자동 움직임의 지금 자리에서 이어 간다(1~3단계). 0단계의 종이는 새것에서 시작한다
        hist.cum = K.mod(tm, K.T) / K.T;
        hist.last = 0;
        hist.start = 0;
        lifted = false;
      }
      ctl.pull = value;
      const v = K.clamp01(value / 100);
      if (v > hist.last + 1e-9) {
        hist.cum += v - hist.last;
        lifted = false;
      } else if (v < hist.last - 1e-9) {
        hist.start = v;
        lifted = true;
      }
      hist.last = v;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      // 자동 시각을 지금 자리에 맞춰 이어 붙인다(튀지 않게)
      if (stage === 0) tm = hist.last <= 1e-9 ? 0.3 : 0.7 + 3.5 * invS(hist.last);
      else tm = hist.cum * K.T;
      ctl.pull = CTL0.pull;
      lifted = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.1, 2.75, 5.75], target: [0, 0.72, 0] },
    dispose(): void {
      labelRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
