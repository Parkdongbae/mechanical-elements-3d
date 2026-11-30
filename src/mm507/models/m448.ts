// 448 보통 양수 펌프 — 손잡이를 누르면 피스톤이 올라가며 아래 밸브가 열려 우물 물을 빨아올리고,
// 피스톤 위 물은 들려 주둥이로 넘쳐 물통에 떨어진다. 올리면 아래 밸브는 닫히고 피스톤 밸브가 열려 물이 피스톤 위로 넘어간다.
// 손잡이 각 θ(t) 하나만 시간표, 나머지는 모두 t 의 닫힌 식(키트 k448 state448).
// 설계표 docs/mm507-sheets/448.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rod, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K448, NDOTS448, NFALL448, state448 } from '../kit/k448';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** xz 평면 모양(y 축 두께 y0~y1)으로 눕힘: 모양의 (x, y) = 세계 (x, z) */
function flatExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

function waterMat(): THREE.MeshPhysicalMaterial {
  return clearGlass(0x2f8fe0, 0.6);
}

/** 방향 화살표(앞 유리 밖). 원점 = 꼬리, +y 로 뻗음 */
function arrow(len: number, name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const mat = glow(0x2f7fd8, 0.9);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, len - 0.08, 12);
  shaft.translate(0, (len - 0.08) / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 16);
  head.translate(0, len - 0.04, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 구멍·모서리 그늘이 비쳐 보인다)
 * 같은 모양의 겹쳐 그리기만 더한다. 점·화살표는 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Map<THREE.Mesh, string>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh === true) found.set(m, o.name);
    });
  });
  for (const [m, name] of found) {
    const mat = m.material as THREE.Material;
    if (/dots|arrow/i.test(name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

export default function buildM448(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const iron = castIron();
  const ZC = 0.14;

  // ── 뒤 기둥 · 뒤판 · 앞 유리 ──
  const post = mesh(boxGeo(-0.5, -0.4, 0.18, 2.4, -0.25, -0.03), wood(0x7a5a3a));
  post.name = 'post';
  g.add(post);

  const outline: V2[] = [
    [-0.62, 0.95],
    [-0.28, 0.95],
    [-0.28, 1.88],
    [-0.15, 1.88],
    [-0.15, 2.42],
    [-0.75, 2.42],
    [-0.75, 2.155],
    [-1.0098, 2.005],
    [-1.0098, 1.835],
    [-0.75, 1.985],
    [-0.75, 1.88],
    [-0.62, 1.88]
  ];
  const backPlate = mesh(zExt(shapeFrom(outline), -0.03, 0), paint(0xc8ccd2));
  backPlate.name = 'backPlate';
  const frontGlass = mesh(zExt(shapeFrom(outline), 0.28, 0.29), clearGlass(0xcfe8ff, 0.03));
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;
  g.add(backPlate, frontGlass);

  // ── 단면 벽 ──
  const wall = (name: string, pts: V2[]): void => {
    const m = mesh(zExt(shapeFrom(pts), 0, 0.28), iron);
    m.name = name;
    g.add(m);
  };
  wall('bodyWallL', [
    [-0.62, 0.95],
    [-0.59, 0.95],
    [-0.59, 1.92],
    [-0.72, 1.92],
    [-0.72, 2.02],
    [-0.75, 2.02],
    [-0.75, 1.88],
    [-0.62, 1.88]
  ]);
  wall('bodyWallL2', [
    [-0.75, 2.12],
    [-0.72, 2.12],
    [-0.72, 2.42],
    [-0.75, 2.42]
  ]);
  wall('bodyWallR', [
    [-0.31, 0.95],
    [-0.28, 0.95],
    [-0.28, 1.88],
    [-0.15, 1.88],
    [-0.15, 2.42],
    [-0.18, 2.42],
    [-0.18, 1.92],
    [-0.31, 1.92]
  ]);
  wall('spoutLow', [
    [-0.75, 2.02],
    [-1.0098, 1.87],
    [-1.0098, 1.835],
    [-0.75, 1.985]
  ]);
  wall('spoutUp', [
    [-0.75, 2.155],
    [-1.0098, 2.005],
    [-1.0098, 1.97],
    [-0.75, 2.12]
  ]);

  // ── 밸브 자리판(구멍) · 흡입관 ──
  const seatShape = shapeFrom([
    [-0.59, 0],
    [-0.31, 0],
    [-0.31, 0.28],
    [-0.59, 0.28]
  ]);
  seatShape.holes.push(circlePath(-0.45, ZC, 0.07));
  const footSeat = mesh(flatExt(seatShape, 0.95, 1.0), iron);
  footSeat.name = 'footSeat';
  g.add(footSeat);

  // 반투명 0.3 은 이름표 지시선 대상에서 빠지므로 0.62 로(안이 비치는 정도는 충분)
  const suctionPipe = mesh(lathe(tubeProfile(0.07, 0.085, 0.3, 0.95), 48), glass(0xcfe8ff, 0.62));
  suctionPipe.name = 'suctionPipe';
  suctionPipe.position.set(K448.XA, 0, ZC);
  g.add(suctionPipe);

  // ── 아래 밸브(핀에 매달린 덮개) ──
  const footValve = new THREE.Group();
  footValve.name = 'footValve';
  footValve.position.set(-0.545, 1.009, 0);
  const footFlap = mesh(boxGeo(0, 0.18, -0.009, 0.006, 0.012, 0.268), paint(0xd8432f));
  footFlap.name = 'footFlap';
  const footKnob = mesh(boxGeo(0.065, 0.115, 0.006, 0.036, 0.06, 0.22), brass());
  footKnob.name = 'footKnob';
  footValve.add(footFlap, footKnob);
  g.add(footValve);
  const footPin = mesh(cylZ(0.008, -0.002, 0.282, -0.545, 1.009, 16), steel());
  footPin.name = 'footPin';
  g.add(footPin);

  // ── 피스톤 묶음(위치 (0, pb, 0)) ──
  const pistonGroup = new THREE.Group();
  pistonGroup.name = 'pistonGroup';
  g.add(pistonGroup);

  const pShape = shapeFrom([
    [-0.585, 0.004],
    [-0.315, 0.004],
    [-0.315, 0.276],
    [-0.585, 0.276]
  ]);
  pShape.holes.push(circlePath(-0.45, ZC, 0.07));
  const piston = mesh(flatExt(pShape, 0, 0.12), brass());
  piston.name = 'piston';
  const packing = mesh(
    merge([boxGeo(-0.5895, -0.585, 0.03, 0.09, 0.004, 0.276), boxGeo(-0.315, -0.3105, 0.03, 0.09, 0.004, 0.276)]),
    rubber({ color: 0x3b2a1e })
  );
  packing.name = 'packing';
  const bucketLugs = mesh(
    merge([boxGeo(-0.56, -0.53, 0.12, 0.142, 0.004, 0.011), boxGeo(-0.56, -0.53, 0.12, 0.142, 0.269, 0.276)]),
    brass()
  );
  bucketLugs.name = 'bucketLugs';
  // 핀 끝은 귀(z 0.004~0.011 / 0.269~0.276) 속에 묻어 끝면이 겹치지 않게
  const bucketPin = mesh(cylZ(0.008, 0.006, 0.274, -0.545, 0.129, 16), steel());
  bucketPin.name = 'bucketPin';

  const bucketValve = new THREE.Group();
  bucketValve.name = 'bucketValve';
  bucketValve.position.set(-0.545, 0.129, 0);
  const bucketFlap = mesh(boxGeo(0, 0.18, -0.009, 0.006, 0.012, 0.268), paint(0xd8432f));
  bucketFlap.name = 'bucketFlap';
  const bucketKnob = mesh(boxGeo(0.065, 0.115, 0.006, 0.036, 0.06, 0.22), brass());
  bucketKnob.name = 'bucketKnob';
  bucketValve.add(bucketFlap, bucketKnob);

  const arch = zExt(annularSector(0.11, 0.135, 0, Math.PI), 0.12, 0.16);
  arch.translate(K448.XA, 0.22, 0);
  const yoke = mesh(
    merge([
      boxGeo(-0.585, -0.56, 0.12, 0.22, 0.12, 0.16),
      boxGeo(-0.34, -0.315, 0.12, 0.22, 0.12, 0.16),
      arch,
      cylZ(0.022, 0.119, 0.161, K448.XA, K448.JOFF, 24)
    ]),
    steel()
  );
  yoke.name = 'yoke';
  // 막대와 이어지는 핀 자리(눈 중심, 앞 막대 z)
  setMM(yoke, { point: [K448.XA, K448.JOFF, 0.18] });
  pistonGroup.add(piston, packing, bucketLugs, bucketPin, bucketValve, yoke);

  // ── 피스톤 막대 · 핀 ──
  const pumpRod = rod(v3(0, 0, 0), v3(0, K448.ROD, 0), 0.015);
  pumpRod.name = 'pumpRod';
  (pumpRod.material as THREE.Material).dispose();
  pumpRod.material = steel();
  const eyeGeo = merge([cylZ(0.025, -0.015, 0.015, 0, 0, 32), cylZ(0.025, -0.015, 0.015, 0, K448.ROD, 32)]);
  const rodEyes = mesh(eyeGeo, steel());
  rodEyes.name = 'rodEyes';
  pumpRod.add(rodEyes);
  g.add(pumpRod);

  const rodPins = new THREE.Group();
  rodPins.name = 'rodPins';
  const pinJ = mesh(cylZ(0.008, 0.118, 0.202, 0, 0, 16), steel());
  pinJ.name = 'rodPinJ';
  const pinP = mesh(cylZ(0.008, 0.118, 0.202, 0, 0, 16), steel());
  pinP.name = 'rodPinP';
  rodPins.add(pinJ, pinP);
  g.add(rodPins);

  // ── 받침대 · 받침점 핀 ──
  const bracketShape = shapeFrom([
    [-0.18, 2.3],
    [-0.15, 2.3],
    [0.02, 2.63],
    [0.02, 2.69],
    [-0.055, 2.69],
    [-0.18, 2.45]
  ]);
  const [fx, fy] = K448.F;
  const fulcrumBracket = mesh(
    merge([zExt(bracketShape, 0.07, 0.115), cylZ(0.045, 0.071, 0.114, fx, fy, 40)]),
    iron
  );
  fulcrumBracket.name = 'fulcrumBracket';
  g.add(fulcrumBracket);
  const fulcrumPin = mesh(cylZ(0.012, 0.068, 0.167, fx, fy, 20), steel());
  fulcrumPin.name = 'fulcrumPin';
  g.add(fulcrumPin);

  // ── 손잡이(원점 = 받침점, 자세 = θ − 160.9°) ──
  const handle = new THREE.Group();
  handle.name = 'handle';
  handle.position.set(fx, fy, 0);
  const hp: [number, number][] = [
    [-0.4725, 0.1636],
    [0, 0],
    [0.218, -0.17],
    [0.461, -0.473],
    [0.643, -0.715],
    [0.746, -0.806]
  ];
  const hMat = paint(0x3d5a80);
  for (let i = 0; i < 5; i++) {
    const a = hp[i]!;
    const b = hp[i + 1]!;
    const r = rod(v3(a[0], a[1], ZC), v3(b[0], b[1], ZC), i >= 2 ? 0.032 : 0.022); // 손으로 쥐는 쪽은 판화처럼 굵게
    (r.material as THREE.Material).dispose();
    r.material = hMat;
    r.name = `handleArm${i}`;
    handle.add(r);
  }
  const jointGeo = new THREE.SphereGeometry(0.032, 20, 14);
  for (const i of [2, 3, 4]) {
    const m = mesh(jointGeo, hMat);
    m.position.set(hp[i]![0], hp[i]![1], ZC);
    m.name = `handleJoint${i}`;
    handle.add(m);
  }
  const eyes = mesh(merge([cylZ(0.04, 0.12, 0.16, 0, 0, 32), cylZ(0.035, 0.12, 0.16, hp[0]![0], hp[0]![1], 32)]), hMat);
  eyes.name = 'handleEyes';
  handle.add(eyes);
  const handleKnob = mesh(new THREE.SphereGeometry(0.065, 24, 16), hMat);
  handleKnob.name = 'handleKnob';
  handleKnob.position.set(hp[5]![0], hp[5]![1], ZC);
  handle.add(handleKnob);
  setMM(handle, { point: [hp[0]![0], hp[0]![1], 0.18] });
  g.add(handle);

  // ── 우물 통 · 물통 ──
  const wellMat = wood(0x8a6a48);
  const well = mesh(
    merge([
      boxGeo(-0.85, -0.05, 0.18, 0.21, -0.02, 0.48),
      boxGeo(-0.85, -0.05, 0.21, 0.7, -0.02, 0.01),
      boxGeo(-0.85, -0.82, 0.21, 0.7, 0.01, 0.45),
      boxGeo(-0.08, -0.05, 0.21, 0.7, 0.01, 0.45)
    ]),
    wellMat
  );
  well.name = 'well';
  const wellFront = mesh(boxGeo(-0.85, -0.05, 0.21, 0.7, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06));
  wellFront.name = 'wellFront';
  wellFront.castShadow = false;
  g.add(well, wellFront);

  const pailTube = lathe(tubeProfile(0.2, 0.22, 0.21, 0.62), 48);
  const pailBase = new THREE.CylinderGeometry(0.22, 0.22, 0.03, 48);
  pailBase.translate(0, 0.195, 0);
  const pail = mesh(merge([pailTube, pailBase]), wood(0x9a7448));
  pail.name = 'pail';
  pail.position.set(-1.27, 0, ZC);
  g.add(pail);

  // ── 물(고정) ──
  const wellWater = mesh(boxGeo(-0.818, -0.082, 0.212, 0.6, 0.012, 0.448), waterMat());
  wellWater.name = 'wellWater';
  const pipeWaterGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.7, 40);
  pipeWaterGeo.translate(K448.XA, 0.65, ZC);
  const pipeWater = mesh(pipeWaterGeo, waterMat());
  pipeWater.name = 'pipeWater';
  pipeWater.renderOrder = 2; // 흡입관 겉보다 나중에 그려 속의 물이 또렷하게
  const pailWaterGeo = new THREE.CylinderGeometry(0.198, 0.198, 0.288, 48);
  pailWaterGeo.translate(-1.27, 0.356, ZC);
  const pailWater = mesh(pailWaterGeo, waterMat());
  pailWater.name = 'pailWater';
  for (const m of [wellWater, pipeWater, pailWater]) {
    m.castShadow = false;
    setMM(m, { kind: 'flow' }); // 흐름 표시용 덧그림(430 과 같은 방식) — 물은 부품 검사에서 뺀다
  }
  g.add(wellWater, pipeWater, pailWater);

  // ── 물(t 의 식): 단위 상자(y 0~1) 를 늘려 쓴다 ──
  const unit = new THREE.BoxGeometry(1, 1, 1);
  unit.translate(0, 0.5, 0);
  const waterBelow = mesh(unit, waterMat());
  waterBelow.name = 'waterBelow';
  const waterAbove = mesh(unit, waterMat());
  waterAbove.name = 'waterAbove';
  const waterHead = mesh(unit, waterMat());
  waterHead.name = 'waterHead';
  for (const m of [waterBelow, waterAbove, waterHead]) {
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    g.add(m);
  }
  const spoutWater = mesh(new THREE.BufferGeometry(), waterMat());
  spoutWater.name = 'spoutWater';
  spoutWater.castShadow = false;
  setMM(spoutWater, { kind: 'flow' });
  spoutWater.visible = false;
  g.add(spoutWater);
  let lastH = -1;

  // ── 물 점 · 떨어지는 물(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const dotMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < NDOTS448; i++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    dotMeshes.push(m);
    g.add(m);
  }
  const fallMeshes: THREE.Mesh[] = [];
  for (let j = 0; j < NFALL448; j++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'fallDots';
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    fallMeshes.push(m);
    g.add(m);
  }

  // ── 흐름 화살표 셋(앞 유리 밖 z 0.32) ──
  const arrowSuction = arrow(0.25, 'arrowSuction');
  arrowSuction.position.set(-0.3, 0.55, 0.32);
  const arrowSpout = arrow(Math.hypot(0.17, 0.1), 'arrowSpout');
  arrowSpout.position.set(-0.95, 2.1, 0.32);
  arrowSpout.rotation.z = Math.atan2(-0.1, -0.17) - Math.PI / 2;
  const arrowPiston = arrow(0.16, 'arrowPiston');
  g.add(arrowSuction, arrowSpout, arrowPiston);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('손잡이', v3(1.35, 2.5, 0.5)), 'handleKnob'),
    leaderTo(tag('받침점', v3(0.6, 2.98, 0.5)), 'fulcrumBracket'),
    leaderTo(tag('피스톤 막대', v3(-1.12, 2.82, 0.5)), 'pumpRod'),
    leaderTo(tag('피스톤 밸브', v3(0.45, 1.38, 0.5)), 'bucketFlap'),
    leaderTo(tag('피스톤', v3(0.3, 1.03, 0.5)), 'piston'),
    leaderTo(tag('아래 밸브', v3(0.36, 0.68, 0.5)), 'footFlap'),
    leaderTo(tag('흡입관', v3(0.3, 0.33, 0.5)), 'suctionPipe'),
    leaderTo(tag('주둥이', v3(-1.45, 2.28, 0.5)), 'spoutUp'),
    leaderTo(tag('물통', v3(-1.72, 0.98, 0.5)), 'pail'),
    leaderTo(tag('우물', v3(-0.45, 0.08, 0.75)), 'well')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  const qv = new THREE.Vector3();
  crispInWater(g, ['footValve', 'footPin', 'pistonGroup', 'pumpRod', 'rodPins', 'waterDots', 'fallDots']);
  let s = state448(0);
  const apply = (): void => {
    s = state448(t);
    handle.rotation.z = s.theta - K448.TH0;

    // 막대: J → P (z 0.18)
    pumpRod.position.set(s.J[0], s.J[1], 0.18);
    qv.set(s.P[0] - s.J[0], s.P[1] - s.J[1], 0).normalize();
    pumpRod.quaternion.setFromUnitVectors(v3(0, 1, 0), qv);
    pinJ.position.set(s.J[0], s.J[1], 0);
    pinP.position.set(s.P[0], s.P[1], 0);

    pistonGroup.position.set(0, s.pb, 0);
    footValve.rotation.z = s.phiF;
    bucketValve.rotation.z = s.phiB;

    // 물: 피스톤 아래(자리판 윗면 + 0.002 ~ 피스톤 밑 − 0.002), 위(피스톤 윗 + 0.002 ~ 1.92), 머리통(1.922 ~ L)
    const setBox = (m: THREE.Mesh, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      m.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2);
      m.scale.set(x1 - x0, Math.max(1e-4, y1 - y0), z1 - z0);
    };
    setBox(waterBelow, -0.588, -0.312, 1.002, s.pb - 0.002, 0.003, 0.277);
    setBox(waterAbove, -0.588, -0.312, s.pb + 0.122, 1.92, 0.003, 0.277);
    setBox(waterHead, -0.718, -0.182, 1.922, s.L, 0.003, 0.277);

    // 주둥이 물줄기(두께 h = 0.05·q, 비탈 위 0.003)
    const h = 0.05 * s.q;
    if (s.q < 0.02) {
      spoutWater.visible = false;
    } else {
      spoutWater.visible = true;
      if (Math.abs(h - lastH) > 1e-4) {
        lastH = h;
        const old = spoutWater.geometry;
        spoutWater.geometry = zExt(
          shapeFrom([
            [-0.75, 2.023],
            [-1.0098, 1.873],
            [-1.0098, 1.873 + h],
            [-0.75, 2.023 + h]
          ]),
          0.003,
          0.277
        );
        old.dispose();
      }
    }

    // 점
    s.dots.forEach((d, i) => {
      const m = dotMeshes[i]!;
      m.position.set(d.pos[0], d.pos[1], d.pos[2]);
      m.visible = d.visible;
    });
    s.falls.forEach((d, j) => {
      const m = fallMeshes[j]!;
      m.position.set(d.pos[0], d.pos[1], d.pos[2]);
      m.visible = d.visible;
    });

    // 화살표
    arrowSuction.visible = s.v > 0.02;
    arrowSpout.visible = s.v > 0.02;
    const av = Math.abs(s.v);
    arrowPiston.visible = av >= 0.02;
    arrowPiston.position.set(-0.23, s.pb + 0.06, 0.32);
    arrowPiston.rotation.z = s.v < 0 ? Math.PI : 0;
    void av;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.22, 1.8, 5.3], target: [-0.22, 1.62, 0.14] },
    notes: () => [
      { label: '피스톤', value: s.v > 0.02 ? '올라감' : s.v < -0.02 ? '내려감' : '멈춤' },
      { label: '아래 밸브', value: s.phiF > DEG ? '열림' : '닫힘' },
      { label: '피스톤 밸브', value: s.phiB > DEG ? '열림' : '닫힘' },
      { label: '퍼 올린 횟수', value: String(Math.floor((t + 2) / 4)) },
      {
        label: '메모',
        value:
          '피스톤이 올라가면 그 밑의 압력이 낮아져 대기압이 우물 물을 밀어 올리고 아래 밸브가 열린다. 내려가면 아래 밸브는 닫히고 피스톤 밸브가 열려 물이 피스톤 위로 넘어간다. 대기압이 물을 밀어 올릴 수 있는 높이는 약 10 미터(30 피트)뿐이다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
