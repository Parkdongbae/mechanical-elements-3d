// 466 수압 프레스 — 손잡이 지레로 작은 플런저를 열 번 눌러 물을 작은 관으로 밀어 넣으면, 굵은 램이 물에 밀려 조금씩 올라
// 자루를 위 누름판에 눌러 납작하게 한다. 그 뒤 되돌림 마개를 열면 물이 물통으로 돌아가고 램이 내려온다(주기 20 초).
// 지레 각만 시간표, 나머지는 kit/k466.ts 의 닫힌 식. 설계표 docs/mm507-sheets/466.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { K466, N_DELIVERY, N_FALL, N_RETURN, N_SUCTION, pipe466, state466, type State466 } from '../kit/k466';
import { zExt, zRod } from '../kit/k336';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, chrome, darkSteel, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const DEG = Math.PI / 180;
const { XP, XR, ZC } = K466;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** y 방향 원기둥(CylinderGeometry) — 축 (x, ·, z), y0 ~ y1 */
function cylY(r: number, y0: number, y1: number, x: number, z: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}

/** 아래가 0 이고 높이 1 인 단위 원기둥(scale.y 로 높이를 바꿈) */
function unitCylY(r: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, 1, segs);
  g.translate(0, 0.5, 0);
  return g;
}

/** 아래가 0 이고 높이 1 인 단위 상자(x0~x1, z0~z1) */
function unitBoxY(x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry {
  return boxGeo(x0, x1, 0, 1, z0, z1);
}

/** 두 점을 잇는 가는 막대 */
function rodGeo(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 12);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 축 y 둘레 관(안 rIn · 바깥 rOut, y0~y1)을 (x, ·, z) 에 */
function tubeY(rIn: number, rOut: number, y0: number, y1: number, x: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1), 48);
  g.translate(x, 0, z);
  return g;
}

/** x–z 직사각에 원 구멍을 뚫어 y0~y1 로 눕힌 판(z 0.04~0.28, 구멍 가운데 z 0.16) */
function seatPlate(x0: number, x1: number, y0: number, y1: number, hx: number, hr: number): THREE.BufferGeometry {
  // rotateX(−90°) 로 눕히면 모양 y 가 세계 z 의 부호 반대가 된다: z 0.04~0.28 → 모양 y −0.28~−0.04
  const s = shapeFrom([
    [x0, -0.28],
    [x1, -0.28],
    [x1, -0.04],
    [x0, -0.04]
  ]);
  s.holes.push(circlePath(hx, -ZC, hr));
  const g = extrude(s, y1 - y0, 0, 48);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 실린더 윤곽(반지름, y) — 닫힌 윤곽 */
const CYL_PROFILE: V2[] = [
  [0.31, 0.34],
  [0.4, 0.34],
  [0.4, 1.56],
  [0.282, 1.56],
  [0.282, 1.22],
  [0.31, 1.22],
  [0.31, 0.34]
];

export default function buildM466(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let s: State466 = state466(0);
  g.add(displayStand());
  // 물·물 점·덮개·관은 한 덩어리(물 속에 든 부품이 물과 겹치는 것은 정상)
  const fluid = new THREE.Group();
  fluid.name = 'fluid';
  g.add(fluid);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mesh(geo, mat);
    m.name = name;
    parent.add(m);
    return m;
  };

  // ───────────── 프레스(왼쪽) ─────────────
  // 실린더 반쪽 둘: 뒤(주철) · 앞(유리) + 단면 판(벽돌색)
  const cylBackGeo = lathe(CYL_PROFILE, 64, 90 * DEG, 180 * DEG);
  cylBackGeo.translate(XR, 0, ZC);
  const backMat = castIron();
  backMat.side = THREE.DoubleSide;
  add(cylBackGeo, backMat, 'cylinderBack');
  const cylFrontGeo = lathe(CYL_PROFILE, 64, 270 * DEG, 180 * DEG);
  cylFrontGeo.translate(XR, 0, ZC);
  add(cylFrontGeo, clearGlass(0xcfe8ff, 0.05), 'cylinderFront');

  const sec = (pts: V2[]): THREE.BufferGeometry => zExt(shapeFrom(pts.map(([x, y]) => [XR + x, y] as V2)), 0.16, 0.168);
  const sectionGeo = merge([
    sec([[-0.4, 0.34], [-0.31, 0.34], [-0.31, 1.22], [-0.282, 1.22], [-0.282, 1.56], [-0.4, 1.56]]),
    sec([[0.31, 0.34], [0.4, 0.34], [0.4, 0.85], [0.31, 0.85]]),
    sec([[0.31, 0.91], [0.4, 0.91], [0.4, 1.56], [0.282, 1.56], [0.282, 1.22], [0.31, 1.22]])
  ]);
  add(sectionGeo, paint(0xb5533c), 'cylinderSection');

  add(cylY(0.4, 0.177, 0.34, XR, ZC, 64), castIron(), 'cylinderBottom');

  // 귀 둘 · 기둥 넷 · 누르개 머리 · 지붕 · 위 누름판
  add(
    merge([boxGeo(-1.58, -1.22, 1.24, 1.44, -0.08, 0.4), boxGeo(-0.44, -0.08, 1.24, 1.44, -0.08, 0.4)]),
    castIron(),
    'lugs'
  );
  const colGeos: THREE.BufferGeometry[] = [];
  for (const cx of [-1.39, -0.27]) for (const cz of [-0.02, 0.34]) colGeos.push(cylY(0.05, 1.435, 2.575, cx, cz, 24));
  add(merge(colGeos), steel(), 'columns');
  add(boxGeo(-1.55, -0.11, 2.57, 2.84, -0.12, 0.44), paint(0x3f5a78), 'pressHead');
  const domeShape = new THREE.Shape();
  domeShape.absarc(XR, 2.245, 0.845, 45.2 * DEG, 134.8 * DEG, false);
  domeShape.lineTo(XR - 0.845 * Math.cos(45.2 * DEG), 2.835);
  domeShape.lineTo(XR + 0.845 * Math.cos(45.2 * DEG), 2.835);
  domeShape.closePath();
  add(zExt(domeShape, -0.08, 0.4, 0, 64), paint(0x3f5a78), 'dome');
  add(boxGeo(-1.31, -0.35, 2.47, 2.575, -0.06, 0.38), steel(), 'platen');

  // 램 묶음(위치 y = R)
  const ramGroup = new THREE.Group();
  ramGroup.name = 'ramGroup';
  g.add(ramGroup);
  add(cylY(0.28, 0.44, 1.58, XR, ZC, 64), chrome(), 'ram', ramGroup);
  const flareGeo = extrude(
    shapeFrom([
      [XR - 0.26, 1.575],
      [XR + 0.26, 1.575],
      [XR + 0.44, 1.795],
      [XR - 0.44, 1.795]
    ]),
    0.32
  );
  flareGeo.translate(0, 0, ZC);
  add(flareGeo, castIron(), 'flare', ramGroup);
  const ribGeos: THREE.BufferGeometry[] = [];
  for (const dx of [-0.2, -0.1, 0, 0.1, 0.2]) ribGeos.push(rodGeo(v(XR + dx, 1.585, 0.322), v(XR + dx * 1.7, 1.785, 0.322), 0.012));
  add(merge(ribGeos), steel(), 'ribs', ramGroup);
  add(boxGeo(-1.31, -0.35, 1.79, 1.85, -0.06, 0.38), paint(0xe0a32e), 'table', ramGroup);

  // 패킹 고리(고정)
  const packGeo = lathe(tubeProfile(0.2805, 0.296, 1.3, 1.35), 48);
  packGeo.translate(XR, 0, ZC);
  add(packGeo, rubber({ color: 0x3b2a1e }), 'ramPacking');

  // 자루 네 개(눌리면 납작해지고 옆으로 퍼짐)
  const balesGroup = new THREE.Group();
  balesGroup.name = 'balesGroup';
  balesGroup.position.set(XR, 1.85, ZC);
  g.add(balesGroup);
  const baleGeos: THREE.BufferGeometry[] = [];
  const strapGeos: THREE.BufferGeometry[] = [];
  const rows: [number, number, number][] = [
    [-0.002, 0.287, 0.1425],
    [0.283, 0.572, 0.4275]
  ];
  for (const [x0, x1] of [
    [-0.355, -0.005],
    [0.005, 0.355]
  ] as [number, number][]) {
    for (const [y0, y1, cy] of rows) {
      baleGeos.push(extrude(roundedRect(x0, y0, x1, y1, 0.09), 0.34, 0.01, 12));
      strapGeos.push(boxGeo((x0 + x1) / 2 - 0.01, (x0 + x1) / 2 + 0.01, cy - 0.125, cy + 0.125, 0.168, 0.174));
    }
  }
  add(merge(baleGeos), wood(0xd9b98a), 'bales', balesGroup);
  add(merge(strapGeos), paint(0x6b4a2a), 'baleStraps', balesGroup);

  // 램 물: 둘레 고리 + 램 밑 원기둥(높이를 scale 로) — 한 재질(진하기 = 압력)
  const ramWaterMat = clearGlass(0x1f7fe0, 0.5);
  const ramWater = new THREE.Group();
  ramWater.name = 'ramWater';
  fluid.add(ramWater);
  const ringGeo = lathe(tubeProfile(0.283, 0.308, 0.342, 1.218), 64);
  ringGeo.translate(XR, 0, ZC);
  add(ringGeo, ramWaterMat, 'ramWaterRing', ramWater);
  const ramCore = add(unitCylY(0.2825, 64), ramWaterMat, 'ramWaterCore', ramWater);
  ramCore.position.set(XR, 0.342, ZC);

  // 작은 관(유리) + 속 물 + 양 끝 고리 — 위 끝은 바닥판 밑면 1.50 에 0.003 묻음
  const smallPipe = pipe466([v(-0.45, 0.88, ZC), v(0.14, 0.88, ZC), v(0.14, 1.503, ZC)], 0.045, clearGlass(0xd8ecff, 0.07), 0.03);
  smallPipe.name = 'smallPipe';
  fluid.add(smallPipe);
  const pipeWater = pipe466([v(-0.525, 0.88, ZC), v(0.14, 0.88, ZC), v(0.14, 1.531, ZC)], 0.028, clearGlass(0x1f7fe0, 0.6));
  pipeWater.name = 'pipeWater';
  fluid.add(pipeWater);
  const unionX = lathe(tubeProfile(0.0455, 0.07, 0, 0.05), 32);
  unionX.rotateZ(-Math.PI / 2); // 축 y → +x
  unionX.translate(-0.44, 0.88, ZC);
  const unionY = tubeY(0.0455, 0.065, 1.46, 1.503, 0.14, ZC);
  add(merge([unionX, unionY]), brass(), 'pipeUnion');

  // ───────────── 펌프(오른쪽) ─────────────
  const pumpPoly: V2[] = [
    [0.55, 1.12],
    [0.79, 1.12],
    [0.79, 2.0],
    [0.55, 2.0],
    [0.55, 1.66],
    [0.35, 1.66],
    [0.35, 1.78],
    [0.07, 1.78],
    [0.07, 1.5],
    [0.31, 1.5],
    [0.31, 1.24],
    [0.55, 1.24]
  ];
  add(zExt(shapeFrom(pumpPoly), 0.01, 0.04), paint(0xc8ccd2), 'pumpBack');
  add(zExt(shapeFrom(pumpPoly), 0.282, 0.29), clearGlass(0xcfe8ff, 0.05), 'pumpGlass');

  const wallBoxes: [number, number, number, number][] = [
    [0.55, 0.59, 1.16, 1.28],
    [0.55, 0.59, 1.36, 1.96],
    [0.75, 0.79, 1.16, 1.96],
    [0.31, 0.55, 1.24, 1.28],
    [0.31, 0.35, 1.28, 1.36],
    [0.31, 0.35, 1.4, 1.53],
    [0.07, 0.11, 1.53, 1.59],
    [0.07, 0.11, 1.63, 1.74],
    [0.31, 0.35, 1.63, 1.74]
  ];
  add(merge(wallBoxes.map(([a, b, c, d]) => boxGeo(a, b, c, d, 0.04, 0.28))), castIron(), 'pumpWalls');
  add(seatPlate(0.55, 0.79, 1.12, 1.16, 0.67, 0.045), castIron(), 'suctionSeat');
  add(seatPlate(0.31, 0.55, 1.36, 1.4, 0.45, 0.03), castIron(), 'deliverySeat');
  add(seatPlate(0.07, 0.31, 1.5, 1.53, 0.14, 0.03), castIron(), 'elbowFloor');
  add(seatPlate(0.07, 0.35, 1.59, 1.63, 0.23, 0.03), castIron(), 'returnSeat');
  add(seatPlate(0.07, 0.35, 1.74, 1.78, 0.23, 0.013), castIron(), 'returnLid');
  add(seatPlate(0.55, 0.79, 1.96, 2.0, 0.67, 0.071), castIron(), 'barrelLid');
  add(boxGeo(0.35, 0.55, 1.62, 1.66, 0.04, 0.325), castIron(), 'valveLid');

  // 패킹 누르개 + 테
  const glandGeo = lathe(tubeProfile(0.071, 0.12, 2.0, 2.12), 48);
  glandGeo.translate(XP, 0, ZC);
  add(glandGeo, brass(), 'gland');
  const rimGeo = lathe(tubeProfile(0.071, 0.145, 2.12, 2.15), 48);
  rimGeo.translate(XP, 0, ZC);
  add(rimGeo, brass(), 'glandRim');

  // 뒤 기둥 · 안내 팔 · 안내관
  add(boxGeo(0.6, 0.74, 0.177, 3.06, -0.25, 0.01), wood(0x7a5a3a), 'post');
  add(boxGeo(0.63, 0.71, 2.92, 3.04, 0.0, 0.11), castIron(), 'guideArm');
  const guideGeo = lathe(tubeProfile(0.031, 0.06, 2.88, 3.12), 48);
  guideGeo.translate(XP, 0, ZC);
  add(guideGeo, castIron(), 'guideTube');

  // 덮개 밸브 둘(핀 = 고정)
  const valve = (name: string, flapName: string, x: number, y: number, len: number, color: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(x, y, 0);
    add(boxGeo(0, len, -0.009, 0.006, 0.052, 0.268), paint(color), flapName, grp);
    add(zRod(0.008, 0.038, 0.282, 0, 0, 16), steel(), name + 'Pin', grp);
    fluid.add(grp);
    return grp;
  };
  const suctionValve = valve('suctionValve', 'suctionFlap', 0.605, 1.169, 0.14, 0xd8432f);
  const deliveryValve = valve('deliveryValve', 'deliveryFlap', 0.365, 1.409, 0.15, 0xe07b1f);

  // 되돌림 마개
  const returnPlug = new THREE.Group();
  returnPlug.name = 'returnPlug';
  returnPlug.position.set(0.23, 1.592, ZC);
  add(cylY(0.029, 0, 0.045, 0, 0, 32), brass(), 'returnPlugBody', returnPlug);
  add(cylY(0.012, 0.045, 0.235, 0, 0, 16), steel(), 'returnScrew', returnPlug);
  const knobGeo = new THREE.SphereGeometry(0.05, 32, 20);
  knobGeo.translate(0, 0.275, 0);
  add(knobGeo, paint(0x7a2fb0), 'returnKnob', returnPlug);
  const knobDotGeo = new THREE.SphereGeometry(0.012, 12, 8);
  knobDotGeo.translate(0.05, 0.275, 0);
  add(knobDotGeo, paint(0xf2d21c), 'returnKnobDot', returnPlug);
  g.add(returnPlug);

  // 되돌림 관(유리, 속이 빈 관 + 꺾임 구) — 앞 유리(0.28~0.29)에 0.004 묻고 시작
  const returnPipe = pipe466([v(0.23, 1.69, 0.284), v(0.23, 1.69, 0.44), v(0.23, 1.2, 0.44), v(0.42, 1.14, 0.44)], 0.026, clearGlass(0xd8ecff, 0.07), 0.018);
  returnPipe.name = 'returnPipe';
  fluid.add(returnPipe);

  // 흡입관(유리) · 거르개 · 속 물
  const sucGeo = lathe(tubeProfile(0.045, 0.06, 0.42, 1.123), 48);
  sucGeo.translate(XP, 0, ZC);
  add(sucGeo, clearGlass(0xd8ecff, 0.07), 'suctionPipe', fluid);
  const strGeo = lathe(
    [
      [0, 0.28],
      [0.085, 0.36],
      [0, 0.45]
    ],
    32
  );
  strGeo.translate(XP, 0, ZC);
  add(strGeo, brass(), 'strainer', fluid);
  add(cylY(0.043, 0.4, 1.16, XP, ZC, 32), clearGlass(0x2f8fe0, 0.45), 'suctionWater', fluid);

  // 플런저 묶음(로컬 y = 머리 핀 기준)
  const plungerGroup = new THREE.Group();
  plungerGroup.name = 'plungerGroup';
  plungerGroup.position.set(XP, s.Y, 0);
  g.add(plungerGroup);
  add(cylY(0.07, -0.9009, -0.095, 0, ZC, 48), chrome(), 'plunger', plungerGroup);
  add(boxGeo(-0.09, 0.09, -0.1, 0.1, 0.1, 0.22), castIron(), 'plungerHead', plungerGroup);
  add(cylY(0.03, 0.095, 0.62, 0, ZC, 24), steel(), 'guideRod', plungerGroup);
  add(zRod(0.02, 0.2, 0.4, 0, 0, 20), steel(), 'headPin', plungerGroup);

  // 지레(원점 = 머리 핀)
  const lever = new THREE.Group();
  lever.name = 'lever';
  lever.position.set(XP, s.Y, 0);
  g.add(lever);
  const barShape = stadiumShape(-0.34, 0, 0.7, 0, 0.03);
  barShape.holes.push(circlePath(0, 0, 0.021), circlePath(-0.34, 0, 0.021));
  add(zExt(barShape, 0.36, 0.39, 0, 32), paint(0x2f9e6b), 'leverBar', lever);
  const handleGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.28, 24);
  handleGeo.rotateZ(Math.PI / 2);
  handleGeo.translate(0.8, 0, 0.375);
  add(handleGeo, wood(0x7a4a2a), 'handle', lever);
  const endPin = add(zRod(0.02, 0.32, 0.4, 0, 0, 20), steel(), 'leverEndPin', lever);
  endPin.position.set(-0.34, 0, 0);

  // 흔들 받침(원점 = Q) · Q 핀 · 받침 다리
  const swingLink = new THREE.Group();
  swingLink.name = 'swingLink';
  swingLink.position.set(K466.Q[0], K466.Q[1], 0);
  g.add(swingLink);
  const linkShape = stadiumShape(0, 0, 0, 0.75, 0.025);
  linkShape.holes.push(circlePath(0, 0, 0.021), circlePath(0, 0.75, 0.021));
  add(zExt(linkShape, 0.325, 0.355, 0, 32), steel(), 'linkBar', swingLink);
  add(zRod(0.02, 0.295, 0.36, 0, 0, 20), darkSteel(), 'qPin').position.set(K466.Q[0], K466.Q[1], 0);
  const footShape = shapeFrom([
    [0.39, 1.66],
    [0.54, 1.66],
    [0.42, 1.76],
    [0.32, 1.76],
    [0.32, 1.69]
  ]);
  footShape.holes.push(circlePath(0.36, 1.72, 0.021));
  add(zExt(footShape, 0.295, 0.323, 0, 24), castIron(), 'linkFoot');

  // 물통(열린 상자) + 앞 유리 + 물
  add(
    merge([
      boxGeo(0.325, 1.34, 0.177, 0.21, 0.015, 0.5),
      boxGeo(0.355, 1.31, 0.21, 1.1, 0.015, 0.045),
      boxGeo(0.325, 0.355, 0.21, 1.1, 0.015, 0.5),
      boxGeo(1.31, 1.34, 0.21, 1.1, 0.015, 0.5)
    ]),
    wood(0x8a6a48),
    'cistern'
  );
  add(boxGeo(0.355, 1.31, 0.21, 1.1, 0.47, 0.5), clearGlass(0xcfe8ff, 0.05), 'cisternFront');
  const cisternWater = add(unitBoxY(0.357, 1.308, 0.047, 0.468), clearGlass(0x2f8fe0, 0.45), 'cisternWater', fluid);
  cisternWater.position.y = 0.212;

  // 통 속 물(플런저 밑까지 + 양옆 틈) · 길 속 물
  const barrelWater = new THREE.Group();
  barrelWater.name = 'barrelWater';
  fluid.add(barrelWater);
  const bwMat = clearGlass(0x2f8fe0, 0.45);
  const bwMain = add(unitBoxY(0.592, 0.748, 0.042, 0.278), bwMat, 'barrelWaterMain', barrelWater);
  bwMain.position.y = 1.162;
  const bwL = add(unitBoxY(0.592, 0.598, 0.042, 0.278), bwMat, 'barrelWaterGapL', barrelWater);
  const bwR = add(unitBoxY(0.742, 0.748, 0.042, 0.278), bwMat, 'barrelWaterGapR', barrelWater);
  const pm = clearGlass(0x1f7fe0, 0.5);
  add(boxGeo(0.352, 0.588, 1.282, 1.358, 0.042, 0.278), pm, 'passageWater', fluid);
  add(boxGeo(0.352, 0.548, 1.402, 1.618, 0.042, 0.278), pm, 'valveWater', fluid);
  add(boxGeo(0.112, 0.348, 1.532, 1.588, 0.042, 0.278), pm, 'elbowWater', fluid);

  // 물 입자(표시용)
  const dotGeo = new THREE.SphereGeometry(0.016, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.7);
  const mkDots = (name: string, n: number): THREE.Mesh[] => {
    const grp = new THREE.Group();
    grp.name = name;
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.name = name;
      m.castShadow = false;
      m.visible = false;
      grp.add(m);
      out.push(m);
    }
    fluid.add(grp);
    return out;
  };
  const dotsSuction = mkDots('dotsSuction', N_SUCTION);
  const dotsDelivery = mkDots('dotsDelivery', N_DELIVERY);
  const dotsReturn = mkDots('dotsReturn', N_RETURN);
  const dotsFall = mkDots('dotsFall', N_FALL);

  // 힘 화살표(layer 1) — 그룹 로컬 +y 가 화살표 방향
  const mkArrow = (name: string, len: number, rodR: number, coneR: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = name;
    const mat = glow(0xd8362f, 0.8);
    const cl = coneR * 1.6;
    const rod = new THREE.CylinderGeometry(rodR, rodR, len - cl, 20);
    rod.translate(0, (len - cl) / 2, 0);
    const cone = new THREE.ConeGeometry(coneR, cl, 24);
    cone.translate(0, len - cl / 2, 0);
    grp.add(mesh(rod, mat), mesh(cone, mat));
    grp.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    return grp;
  };
  const arrowSmall = mkArrow('arrowSmall', 0.14, 0.012, 0.03);
  arrowSmall.rotation.z = Math.PI;
  const arrowBig = mkArrow('arrowBig', 0.48, 0.045, 0.12);
  arrowBig.position.set(XR, 0.6, 0.6);

  // 이름표 13(이름표 표 그대로)
  g.add(
    leaderTo(tag('누르개 머리', v(-1.95, 3.0, 0.5)), 'pressHead'),
    leaderTo(tag('눌리는 자루', v(-1.98, 2.25, 0.5)), 'balesGroup'),
    leaderTo(tag('받침판', v(-1.95, 1.78, 0.5)), 'table'),
    leaderTo(tag('램', v(-1.95, 1.12, 0.5)), 'ram'),
    leaderTo(tag('큰 실린더', v(-1.95, 0.55, 0.5)), 'cylinderSection'),
    leaderTo(tag('작은 관', v(-0.16, 0.48, 0.6)), 'pipeUnion'),
    leaderTo(tag('되돌림 밸브', v(-0.18, 2.1, 0.5)), 'returnKnob'),
    leaderTo(tag('흔들 받침', v(-0.1, 2.68, 0.5)), 'linkBar'),
    leaderTo(tag('플런저', v(1.42, 1.74, 0.5)), 'plunger'),
    leaderTo(tag('손잡이 지레', v(2.02, 2.75, 0.5)), 'handle'),
    leaderTo(tag('압출 밸브', v(1.55, 1.38, 0.5)), 'deliveryFlap'),
    leaderTo(tag('흡입 밸브', v(1.75, 1.02, 0.5)), 'suctionFlap'),
    leaderTo(tag('물통', v(1.85, 0.42, 0.5)), 'cistern')
  );

  fluid.traverse((o) => {
    if (/^(ramWater|pipeWater|suctionWater|cisternWater|barrelWater|passageWater|valveWater|elbowWater|dots)/.test(o.name)) setMM(o, { kind: 'flow' });
  });
  crispInWater(g, ['suctionValve', 'deliveryValve', 'strainer', 'plunger', 'ram', 'returnPlug', 'dotsSuction', 'dotsDelivery', 'dotsReturn', 'dotsFall']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const place = (dots: THREE.Mesh[], pts: ([number, number, number] | null)[]): void => {
    for (let i = 0; i < dots.length; i++) {
      const p = pts[i];
      const d = dots[i]!;
      if (p === null || p === undefined) d.visible = false;
      else {
        d.visible = true;
        d.position.set(p[0], p[1], p[2]);
      }
    }
  };
  const apply = (): void => {
    s = state466(t);
    const [ex, ey] = s.E;
    lever.position.y = s.Y;
    lever.rotation.z = -s.lam;
    plungerGroup.position.y = s.Y;
    swingLink.rotation.z = Math.atan2(ey - K466.Q[1], ex - K466.Q[0]) - Math.PI / 2;
    suctionValve.rotation.z = s.phiS;
    deliveryValve.rotation.z = s.phiD;
    returnPlug.position.y = 1.592 + s.m;
    returnPlug.rotation.y = (4 * Math.PI * s.m) / 0.07;

    ramGroup.position.y = s.R;
    balesGroup.position.y = 1.85 + s.R;
    balesGroup.scale.set(s.b, s.h / 0.57, 1);
    ramWaterMat.opacity = 0.5 + 0.35 * s.Pq;
    ramCore.scale.y = 0.1 + s.R; // 0.342 → 0.442 + R (램 밑면 안으로 0.002)

    const pb = s.Y - 0.9009;
    bwMain.scale.y = pb + 0.002 - 1.162;
    bwL.position.y = pb;
    bwR.position.y = pb;
    bwL.scale.y = 1.94 - pb;
    bwR.scale.y = 1.94 - pb;
    cisternWater.scale.y = s.Lw - 0.212;

    place(dotsSuction, s.suction);
    place(dotsDelivery, s.delivery);
    place(dotsReturn, s.ret);
    place(dotsFall, s.falls);

    const pressing = s.tc < K466.TP * K466.N && s.v < -0.02;
    arrowSmall.visible = pressing;
    arrowBig.visible = pressing;
    arrowSmall.position.set(0.86, s.Y + 0.3, 0.42);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.02, 1.85, 6.2], target: [0.02, 1.7, 0.16] },
    notes: () => [
      {
        label: '지금',
        value:
          s.tc >= 16
            ? '되돌림 밸브를 열어 램을 내림'
            : s.v < -0.02
              ? '누름 — 물이 램 밑으로'
              : s.v > 0.02
                ? '들어 올림 — 물을 빨아들임'
                : '방향을 바꿈'
      },
      { label: '지름과 힘', value: '지름 1 : 4, 힘 1 : 16' },
      { label: '램이 오른 높이', value: s.R.toFixed(3) },
      { label: '누른 횟수', value: s.tc < 16 ? String(Math.floor(s.tc / 1.6 + 0.5)) : '10' },
      {
        label: '메모',
        value:
          '물의 압력은 어디나 같다. 램은 단면적이 플런저의 열여섯 곱이라 힘도 그만큼 커지지만, 움직이는 거리는 16 : 1 로 줄어든다(플런저 0.298, 램 0.0186)'
      },
      {
        label: '메모',
        value: '원문의 보기처럼 지름이 1 인치와 30 인치라면 힘은 1 : 900 이 된다(모형은 움직임이 보이게 지름을 1 : 4 로 했다)'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
