// 151 발판 쓰레기통 — 발판 지레의 긴 꼬리가 연결대·밀대를 밀어 올려 뚜껑을 연다.
// 설계표 docs/modern100-sheets/151.md · 식은 kit/k151.ts. 자동 T = 6초, 조작 밟기는 모든 단계에서 위치만으로 그린다.
// 0단계는 온 모습, 1·2단계는 z > 0 반을 뗀 절단(잘린 면 살구색). 뚜껑은 경첩 H 둘레 rotation.z = φ.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, plastic } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, merge, mesh, roundedRect, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, splitZ } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k151';

const CUT = 0xf2c79b; // 잘린 면 살구색
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const halfOf = (src: THREE.BufferGeometry): THREE.BufferGeometry => {
  const { far } = splitZ(src);
  if (!far) throw new Error('d151: far half missing');
  return far;
};

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** z = 0 에서 +z 를 향하는 잘린 면 판 */
function capMesh(shape: THREE.Shape, mat: THREE.Material, name: string): THREE.Mesh {
  const m = named(mesh(new THREE.ShapeGeometry(shape, 24), mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
const capRect = (x0: number, x1: number, y0: number, y1: number): THREE.Shape =>
  shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** 힘 화살표(d107 과 같은 모양) */
function makeArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  if (dir < 0) head.geometry.rotateX(Math.PI);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  const up = grp.name.endsWith('Up');
  shaft.scale.set(1, s, 1);
  shaft.position.y = (up ? 1 : -1) * (s / 2);
  head.scale.set(1, h, 1);
  head.position.y = (up ? 1 : -1) * (s + h / 2);
}

/** 거리 막대(길이 1 상자를 scale.x 로 늘린다) */
function makeBar(mat: THREE.Material, y: number, z: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `bar${y}_${z}`;
  const bar = named(mesh(boxGeo(0, 1, -0.0125, 0.0125, -0.0125, 0.0125), mat), `${grp.name}Line`);
  bar.userData.noAO = true;
  const t0 = named(mesh(boxGeo(-0.008, 0.008, -0.06, 0, -0.008, 0.008), mat), `${grp.name}Tick0`);
  const t1 = named(mesh(boxGeo(-0.008, 0.008, -0.06, 0, -0.008, 0.008), mat), `${grp.name}Tick1`);
  t1.userData.noAO = true;
  t0.userData.noAO = true;
  grp.add(bar, t0, t1);
  grp.position.set(0, y, z);
  setMM(grp, { kind: 'flow' });
  return grp;
}
function setBar(grp: THREE.Group, x0: number, x1: number): void {
  const bar = grp.children[0] as THREE.Mesh;
  bar.scale.x = Math.max(0.001, x1 - x0);
  bar.position.x = x0;
  (grp.children[1] as THREE.Mesh).position.x = x0;
  (grp.children[2] as THREE.Mesh).position.x = x1;
}

export default function buildD151(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.6, 2.6));

  // ───────────── 재질 ─────────────
  const matBin = paint(0x7f9cae);
  const matFix = paint(0x9aa6b0);
  const matDark = darkSteel({ color: 0x6f7a84 });
  const matPedal = paint(0xf08c1e);
  const matLink = paint(0x6fa3d8);
  const matRod = paint(0x2f7fd8);
  const matLid = plastic(0xc9d1d7, { roughness: 0.45 });
  const matCut = paint(CUT, { roughness: 0.6 });
  // 잘린 면 판은 절단 입체의 z = 0 면과 같은 자리라 앞으로 당겨 그린다
  matCut.polygonOffset = true;
  matCut.polygonOffsetFactor = -1;
  matCut.polygonOffsetUnits = -4;

  const fullG = new THREE.Group();
  fullG.name = 'full';
  const cutG = new THREE.Group();
  cutG.name = 'cut';
  g.add(fullG, cutG);

  // ───────────── 발판 지레(온 모습 · 반쪽 둘, 받침점 P 둘레로 돈다) ─────────────
  const pedalShape = roundedRect(-1.15, -0.016, 0.32, 0.016, 0.016);
  pedalShape.holes.push(circlePath(0, 0, 0.018));
  const mkPedal = (full: boolean): THREE.Group => {
    const geo = extrude(pedalShape, full ? 0.17 : 0.085, 0, 8);
    geo.translate(0, 0, full ? -0.085 : -0.085);
    const grp = named(new THREE.Group(), full ? 'pedalG' : 'pedalGC');
    grp.position.set(K.P[0], K.P[1], 0);
    grp.add(named(mesh(geo, matPedal), full ? 'pedal' : 'pedalCut'));
    if (!full) grp.add(capMesh(pedalShape, matCut, 'pedalCap'));
    (full ? fullG : cutG).add(grp);
    return grp;
  };
  const pedalG = mkPedal(true);
  const pedalGC = mkPedal(false);

  // ───────────── 고정 물건 ─────────────
  const mkHousing = (full: boolean): void => {
    if (full) {
      for (const s of [1, -1] as const) {
        const side = s > 0;
        const m = named(mesh(boxGeo(0.9, 1.7, 0.18, 0.3, side ? 0.15 : -0.17, side ? 0.17 : -0.15), matFix), `${side ? '' : '-'}housing${side ? 'L' : 'R'}`);
        fullG.add(m);
      }
    } else {
      // 절단: z > 0 날개는 잘리고 z < 0 날개가 온전히 남는다(발판 통로 z ±0.085 와 겹치지 않게)
      const m = named(mesh(boxGeo(0.9, 1.7, 0.18, 0.3, -0.17, -0.15), matFix), 'housingC');
      cutG.add(m);
    }
  };
  mkHousing(true);
  mkHousing(false);
  const pedalPin = named(mesh(cylGeo('z', 0.015, -0.17, 0.17, K.P[0], K.P[1]), matDark), 'pedalPin');
  const pedalPinC = named(mesh(cylGeo('z', 0.015, -0.17, 0, K.P[0], K.P[1]), matDark), 'pedalPinC');
  const railL = named(mesh(boxGeo(-0.7, 0.1, 0.18, 0.42, 0.05, 0.08), matFix), 'railL');
  const railR = named(mesh(boxGeo(-0.7, 0.1, 0.18, 0.42, -0.08, -0.05), matFix), 'railR');
  const railC = named(mesh(boxGeo(-0.7, 0.1, 0.18, 0.42, -0.08, -0.05), matFix), 'railC');
  // 통 몸통: 옆벽 둘 + 뒷벽 + 앞벽(아래 가운데는 연결대 통로) + 바닥 두 판(밀대 구멍)
  // 통 옆벽 둘
  const binSideL = named(mesh(boxGeo(-1.05, 0.15, 0.18, 1.75, 0.48, 0.52), matBin), 'binSideL');
  const binSideR = named(mesh(boxGeo(-1.05, 0.15, 0.18, 1.75, -0.52, -0.48), matBin), 'binSideR');
  const binSideRC = named(mesh(boxGeo(-1.05, 0.15, 0.18, 1.75, -0.52, -0.48), matBin), 'binSideRC');
  // 경첩 귀(뒷벽과 한 몸, 뒷면에서 뒤로 돌출, 핀 구멍)
  const earShape = shapeFrom([[-1.16, 1.7], [-1.05, 1.7], [-1.05, 1.86], [-1.16, 1.86]]);
  earShape.holes.push(circlePath(K.HINGE[0], K.HINGE[1], 0.022));
  const earGeo = (s: 1 | -1): THREE.BufferGeometry => {
    const ge = extrude(earShape, 0.05, 0, 8);
    ge.translate(0, 0, s > 0 ? 0.14 : -0.19);
    return ge;
  };
  const binBack = named(mesh(merge([boxGeo(-1.05, -1.01, 0.18, 1.75, -0.48, 0.48), earGeo(1), earGeo(-1)]), matBin), 'binBack');
  const binBackC = named(mesh(merge([boxGeo(-1.05, -1.01, 0.18, 1.75, -0.48, 0), earGeo(-1)]), matBin), 'binBackC');
  const binFrontLowL = named(mesh(boxGeo(0.11, 0.15, 0.18, 0.62, 0.1, 0.48), matBin), 'binFrontLowL');
  const binFrontLowR = named(mesh(boxGeo(0.11, 0.15, 0.18, 0.62, -0.48, -0.1), matBin), 'binFrontLowR');
  const binFrontLowC = named(mesh(boxGeo(0.11, 0.15, 0.18, 0.62, -0.48, -0.1), matBin), 'binFrontLowC');
  const binFrontUp = named(mesh(boxGeo(0.11, 0.15, 0.62, 1.75, -0.48, 0.48), matBin), 'binFrontUp');
  const binFrontUpC = named(mesh(boxGeo(0.11, 0.15, 0.62, 1.75, -0.48, 0), matBin), 'binFrontUpC');
  const binFloorL = named(mesh(boxGeo(-1.05, -0.83, 0.62, 0.66, -0.48, 0.48), matBin), 'binFloorL');
  const binFloorR = named(mesh(boxGeo(-0.71, 0.15, 0.62, 0.66, -0.48, 0.48), matBin), 'binFloorR');
  const binFloorC = named(mesh(merge([boxGeo(-1.05, -0.83, 0.62, 0.66, -0.48, 0), boxGeo(-0.71, 0.15, 0.62, 0.66, -0.48, 0)]), matBin), 'binFloorC');
  const hingePin = named(mesh(merge([cylGeo('z', 0.02, -0.21, 0.21, K.HINGE[0], K.HINGE[1]), cylGeo('z', 0.03, 0.21, 0.24, K.HINGE[0], K.HINGE[1]), cylGeo('z', 0.03, -0.24, -0.21, K.HINGE[0], K.HINGE[1])]), matDark), 'hingePin');
  const hingePinC = named(mesh(cylGeo('z', 0.02, -0.21, 0, K.HINGE[0], K.HINGE[1]), matDark), 'hingePinC');
  fullG.add(pedalPin, railL, railR, binSideL, binSideR, binBack, binFrontLowL, binFrontLowR, binFrontUp, binFloorL, binFloorR, hingePin);
  cutG.add(pedalPinC, railC, binBackC, binFrontLowC, binFrontUpC, binFloorC, hingePinC, binSideRC);

  // ───────────── 연결대·밀대(위아래로 오르내린다) ─────────────
  const mkLink = (full: boolean): THREE.Mesh => {
    const m = named(mesh(boxGeo(-0.92, 0, -0.015, 0.015, full ? -0.03 : -0.03, full ? 0.03 : 0), matLink), full ? 'link' : 'linkCut');
    (full ? fullG : cutG).add(m);
    return m;
  };
  const linkM = mkLink(true);
  const linkMC = mkLink(false);
  linkMC.add(capMesh(capRect(-0.92, 0, -0.015, 0.015), matCut, 'linkCap'));

  const mkRod = (full: boolean): THREE.Mesh => {
    const m = named(mesh(full ? cylGeo('y', K.ROD_R, 0, 1.374, 0, 0) : halfOf(cylGeo('y', K.ROD_R, 0, 1.374, 0, 0)), matRod), full ? 'rod' : 'rodCut');
    (full ? fullG : cutG).add(m);
    return m;
  };
  const rodM = mkRod(true);
  const rodMC = mkRod(false);
  rodMC.add(capMesh(capRect(-0.02, 0.02, 0, 1.374), matCut, 'rodCap'));

  // 가로 롤러(바깥 r 0.03 · 구멍 r 0.021 — 밀대 꼭대기가 구멍으로 들어간다). 밀대 자식.
  const rollerShape = annularSector(0.021, 0.03, 0, Math.PI * 2);
  const rollerGeo = extrude(rollerShape, 0.04, 0, 24);
  rollerGeo.translate(0, 0, -0.02);
  const roller = named(mesh(rollerGeo, matDark), 'rodRoller');
  roller.position.y = 1.374;
  rodM.add(roller);
  const rollerC = named(mesh(halfOf(rollerGeo.clone()), matDark), 'rodRollerC');
  rollerC.position.y = 1.374;
  rodMC.add(rollerC);
  rollerC.add(capMesh(annularSector(0.021, 0.03, 0, Math.PI * 2), matCut, 'rollerCap'));

  // ───────────── 뚜껑 묶음(경첩 H 둘레 rotation.z = φ) ─────────────
  // 뚜껑 몸통 = 뒷판(경첩 밴드, 핀 구멍) + 넓은 판 한 몸. 괄지는 옆벽 위 두 판(고정).
  const lidBandShape = shapeFrom([[-0.09, -0.025], [0.05, -0.025], [0.05, 0.025], [-0.09, 0.025]]);
  lidBandShape.holes.push(circlePath(0, 0, 0.022));
  const mkLid = (full: boolean): THREE.Group => {
    const grp = named(new THREE.Group(), full ? 'lidG' : 'lidGC');
    grp.position.set(K.HINGE[0], K.HINGE[1], 0);
    const band = extrude(lidBandShape, full ? 0.11 : 0.055, 0, 12);
    band.translate(0, 0, full ? -0.055 : -0.055);
    const plate = full ? boxGeo(0.03, 1.42, -0.025, 0.025, -0.55, 0.55) : boxGeo(0.03, 1.42, -0.025, 0.025, -0.55, 0);
    const body = named(mesh(merge([band, plate]), matLid), full ? 'lid' : 'lidCut');
    grp.add(body);
    if (full) {
      grp.add(named(mesh(boxGeo(1.23, 1.37, 0.025, 0.075, -0.07, 0.07), matDark), 'lidHandle'));
      grp.add(named(mesh(merge([boxGeo(0.24, 0.44, -0.095, -0.025, 0.025, 0.055), boxGeo(0.24, 0.44, -0.095, -0.025, -0.055, -0.025)]), matLid), 'socket'));
    } else {
      grp.add(named(mesh(boxGeo(1.23, 1.37, 0.025, 0.075, -0.07, 0), matDark), 'lidHandleC'));
      grp.add(named(mesh(boxGeo(0.24, 0.44, -0.095, -0.025, -0.055, -0.025), matLid), 'socketC'));
      grp.add(capMesh(lidBandShape, matCut, 'lidBandCap'));
      grp.add(capMesh(capRect(0.03, 1.42, -0.025, 0.025), matCut, 'lidCap'));
      grp.add(capMesh(capRect(1.23, 1.37, 0.025, 0.075), matCut, 'lidHandleCap'));
    }
    (full ? fullG : cutG).add(grp);
    return grp;
  };
  const lidG = mkLid(true);
  const lidGC = mkLid(false);

  // 잘린 면 판(z = 0, 고정 물건 몫)
  cutG.add(
    capMesh(capRect(-0.7, 0.1, 0.18, 0.42), matCut, 'railCap'),
    capMesh(capRect(-1.05, -1.01, 0.18, 1.75), matCut, 'binBackCap'),
    capMesh(capRect(0.11, 0.15, 0.18, 0.62), matCut, 'binFrontLowCap'),
    capMesh(capRect(0.11, 0.15, 0.62, 1.75), matCut, 'binFrontUpCap'),
    capMesh(capRect(-1.05, -0.83, 0.62, 0.66), matCut, 'binFloorCapL'),
    capMesh(capRect(-0.71, 0.15, 0.62, 0.66), matCut, 'binFloorCapR'),
    capMesh(shapeFrom(circlePts(0.015, 32, K.P[0], K.P[1])), matCut, 'pedalPinCap'),
    capMesh(shapeFrom(circlePts(0.02, 32, K.HINGE[0], K.HINGE[1])), matCut, 'hingePinCap')
  );

  // ───────────── 거리 막대(2 단계) ─────────────
  const barO = makeBar(paint(0xf08c1e), 0.62, 0.3);
  const barB = makeBar(paint(0x2f7fd8), 0.72, 0.3); // 꼬리 끝 윗면 최고 0.575 위 — 판과 교차하지 않게
  const barsG = new THREE.Group();
  barsG.name = 'bars';
  barsG.add(barO, barB);
  g.add(barsG);

  // ───────────── 힘 화살표 ─────────────
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0, -1); // 발이 밟는 힘
  const liftArrow = makeArrow('liftArrowUp', 0x2fae5a, 1); // 밀대가 올리는 힘
  const weightArrow = makeArrow('weightArrow', 0xe03a2e, -1); // 뚜껑 무게
  g.add(pushArrow, liftArrow, weightArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tLid0 = addTip('t_lid0', lidG, 1.17, 0.025, 0.4);
  const tLid1 = addTip('t_lid1', lidGC, 0.5, 0.025, 0.3);
  const tBody0 = addTip('t_body0', g, 0.13, 1.05, 0.48);
  const tToe0 = addTip('t_toe0', pedalG, 0.32, 0.016, 0.4);
  const tToe2 = addTip('t_toe2', pedalGC, 0.32, 0.016, 0.3);
  addTip('t_pin0', g, K.HINGE[0], K.HINGE[1], 0.19);
  const tRod1 = addTip('t_rod1', rodMC, 0, 0.95, 0.02);
  const tLink1 = addTip('t_link1', linkMC, -0.46, 0, 0.03);
  const tTail1 = addTip('t_tail1', pedalGC, -1.15, 0.016, 0.3);
  const tSocket1 = addTip('t_socket1', lidGC, 0.34, -0.095, 0);
  addTip('t_pivot1', g, K.P[0], K.P[1], 0.17);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '뚜껑', target: tLid0, k: 0.64, x: 0.6, y: 2.15, z: 0.55 },
    { st: 0, text: '통 몸통', target: tBody0, k: 0.64, x: 0.75, y: 1.05, z: 0.7 },
    { st: 0, text: '발판', target: tToe0, k: 0.64, x: 1.75, y: 0.62, z: 0.45 },
    { st: 0, text: '경첩 핀', target: null, k: 0.64, x: -1.45, y: 2.1, z: 0.5 },
    { st: 1, text: '밀대', target: tRod1, k: 0.54, x: -0.45, y: 1.45, z: 0.45 },
    { st: 1, text: '연결대', target: tLink1, k: 0.54, x: 0.45, y: 0.7, z: 0.4 },
    { st: 1, text: '지레 꼬리', target: tTail1, k: 0.54, x: 0.6, y: 0.3, z: 0.4 },
    { st: 1, text: '받이 통', target: tSocket1, k: 0.54, x: -1.0, y: 2.3, z: 0.4 },
    { st: 1, text: '뚜껑', target: tLid1, k: 0.54, x: 0.35, y: 2.45, z: 0.4 },
    { st: 1, text: '발판 받침점', target: null, k: 0.54, x: 1.55, y: 0.75, z: 0.4 },
    { st: 2, text: '발끝(디딘 곳)', target: tToe2, k: 0.48, x: 1.68, y: 0.62, z: 0.4 },
    { st: 2, text: '발판 받침점', target: null, k: 0.48, x: 1.55, y: 0.75, z: 0.4 },
    { st: 2, text: '지레 꼬리 끝', target: tTail1, k: 0.48, x: 0.55, y: 0.75, z: 0.4 },
    { st: 2, text: '연결대', target: tLink1, k: 0.48, x: 0.45, y: 0.85, z: 0.4 },
    { st: 2, text: '밀대', target: tRod1, k: 0.48, x: -0.45, y: 1.0, z: 0.45 },
    { st: 2, text: '주황: 받침점→발끝', target: null, k: 0.46, x: 1.35, y: 0.95, z: 0.3 },
    { st: 2, text: '파랑: 받침점→꼬리 끝', target: null, k: 0.46, x: 0.55, y: 0.95, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader151');
  g.add(noLeader);
  // 경첩 핀·발판 받침점 이름표의 점(이름표 표의 「leaderStill」 자리)
  const tPinStill = addTip('t_pinStill', g, K.HINGE[0], K.HINGE[1], 0.19);
  addTip('t_pivotStill', g, K.P[0], K.P[1], 0.17);
  tPinStill.userData.leaderStill = true;
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    let target: THREE.Object3D = noLeader;
    if (d.target !== null) target = d.target;
    else if (d.text === '경첩 핀') target = tPinStill;
    else if (d.text === '발판 받침점') target = g.getObjectByName('t_pivotStill')!;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let press = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = press / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curU = u;
    const pose = K.poseOf(u);

    pedalG.rotation.z = pose.alpha;
    pedalGC.rotation.z = pose.alpha;
    // linkY 는 연결대 아랫면(설계표 동작 절) — 상자 중심은 두께 절반을 더한 자리
    linkM.position.set(0.15, pose.linkY + 0.015, 0);
    linkMC.position.set(0.15, pose.linkY + 0.015, 0);
    rodM.position.set(K.ROD_X, pose.rodBottom, 0);
    rodMC.position.set(K.ROD_X, pose.rodBottom, 0);
    lidG.rotation.z = pose.phi;
    lidGC.rotation.z = pose.phi;

    // 힘 화살표
    pushArrow.visible = u > 0.02;
    if (pushArrow.visible) {
      const len = 0.1 + 0.25 * u;
      setArrow(pushArrow, len);
      pushArrow.position.set(pose.toe[0], pose.toe[1] + K.PLATE_HALF + len, 0.3);
    }
    liftArrow.visible = stage >= 1 && pose.rise > 0.002;
    if (liftArrow.visible) {
      const len = 0.14 + (0.4 * pose.rise) / K.RISE_MAX;
      setArrow(liftArrow, len);
      liftArrow.position.set(-0.7, pose.rodTop - 0.02, 0.3);
    }
    const phiDeg = pose.phi / K.DEG;
    weightArrow.visible = phiDeg > 1;
    if (weightArrow.visible) {
      const len = 0.18 + (0.1 * phiDeg) / 55.7;
      setArrow(weightArrow, len);
      const c = Math.cos(pose.phi);
      const s = Math.sin(pose.phi);
      weightArrow.position.set(K.HINGE[0] + 0.7 * c - 0.005 * s, K.HINGE[1] + 0.7 * s + 0.005 * c - len, 0.3);
    }

    // 거리 막대(2 단계): 받침점 → 발끝 / 받침점 → 꼬리 끝
    barsG.visible = stage === 2;
    if (stage === 2) {
      setBar(barO, K.P[0], pose.toe[0]);
      setBar(barB, pose.tail[0], K.P[0]);
    }

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    fullG.visible = stage === 0;
    cutG.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const pose = K.poseOf(curU);
    const out: MovementNote[] = [];
    out.push({ label: '밟기', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '발판 각', value: `${((-pose.alpha / K.DEG)).toFixed(1)}°` });
    out.push({ label: '뚜껑 열림', value: `${(pose.phi / K.DEG).toFixed(1)}°` });
    out.push({ label: '밀대 오름(모형)', value: pose.rise.toFixed(2) });
    out.push({ label: '지레 비(꼬리:발끝)', value: '3.6:1' });
    const principle = [
      '발판 지레의 꼬리가 발끝보다 3.6배 멀어서, 조금 밟아도 꼬리 끝이 크게 올라가요.',
      '꼬리 끝이 연결대를 밀면 밀대가 올라가 뚜껑 받이 통을 떠받쳐요. 뚜껑은 뒤 경첩을 축으로 열려요.',
      '받침점에서 먼 쪽이 더 많이 움직이는 지레라서, 발끝 1 내려가면 꼬리 끝은 3.6 올라가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '통 아래 연결 부품을 받침 상자에 숨기지 않고 보이게 배치했어요. 실제는 통 아래 상자 속에 들어 있는 제품이 많아요.' });
    out.push({ label: '메모', value: '밀대 끝의 가로 롤러가 받이 통 홈을 미끄러지며 민다. 실제 제품도 밀대 끝이 홈에서 미끄러져요.' });
    out.push({ label: '메모', value: '발판 각·뚜껑 각·빠르기는 보기 좋게 크게 그렸어요. 뚜껑이 최대 55.7° 까지 열리는 것도 이 모형의 값이에요.' });
    out.push({ label: '메모', value: '연한 살구색 면은 1·2단계에서 통을 앞쪽 반을 잘라 본 잘린 면이에요. 실제 물건에는 없어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '발판을 밟으면 통 속 밀대가 뚜껑을 밀어 올려요. 발판을 떼면 뚜껑이 저절로 내려와요.', view: { pos: [2.5, 2.2, 3.5], target: [0.25, 1.35, 0] } },
      { id: 'inside', label: '속 보기', hint: '반으로 잘라 본 통: 꼬리 끝이 연결대를 밀면 밀대가 올라가 뚜껑 받이 통을 떠받쳐요.', view: { pos: [2.45, 2.05, 3.15], target: [-0.3, 1.15, 0] } },
      { id: 'lever', label: '지레 비', hint: '파랑 막대(꼬리)가 주황(발끝)의 약 3.6배예요. 같이 기울어도 꼬리 끝이 3.6배 크게 움직여요.', view: { pos: [2.4, 1.05, 2.35], target: [0.5, 0.45, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '밟기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '살짝', values: { press: 35 } },
      { label: '끝까지', values: { press: 100 } },
      { label: '놓기', values: { press: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      manual = true;
      blend = null;
      press = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: press / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.5, 2.2, 3.5], target: [0.25, 1.35, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
