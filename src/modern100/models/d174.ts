// 174 연료량 뜨개 — 탱크 앞쪽 반을 잘라 낸 단면. 뜨개가 연료 표면을 따라 오르내리고, 같은 축의 문지르개가
// 둥근 저항 판 위를 지나며 계기판 연료계로 가는 전류를 바꾼다. 연료는 빨아내는 관으로 나가고 주유총으로 들어온다.
// 설계표 174.md · 식 k174.ts. 1칸 = 실물 약 20cm. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, chrome, copper, darkSteel, glow, paint, plastic, steel } from '../../models/materials';
import { annularSector, extrude, lathe, mesh, rodProfile, roundedRect, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k174';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const NX = -1.05; // 주유구 x
const NZ = -0.09;
const MOUTH = 1.8; // 주유구 입구 높이
const GX = 1.49; // 연료계 바늘 축
const GY = 1.38;

/** 지시선 끝의 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  t.castShadow = false;
  parent.add(t);
  return t;
}

/** 모양을 z0~z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 회전체: 단면 (r, z) */
function latheZ(profile: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

function wireGeo(pts: THREE.Vector3[], r: number, seg = 48): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, 10, false);
}

/** 탱크 벽 단면(가운데 띠): 주유구 구멍 오른쪽 가장자리와 센더 구멍 왼쪽 가장자리 사이를 뺀 큰 조각과, 그 사이 조각 */
function wallShapes(): THREE.Shape[] {
  const x0 = K.XL - K.WALL;
  const x1 = K.XR + K.WALL;
  const y0 = K.YB - K.WALL;
  const y1 = K.YT + K.WALL;
  const R = 0.16;
  const r = 0.05;
  const nL = NX - 0.079;
  const nR = NX + 0.079;
  const sL = K.PX - 0.13;
  const sR = K.PX + 0.15;
  const a = new THREE.Shape();
  a.moveTo(nL, y1);
  a.absarc(x0 + R, y1 - R, R, Math.PI / 2, Math.PI, false);
  a.absarc(x0 + R, y0 + R, R, Math.PI, 1.5 * Math.PI, false);
  a.absarc(x1 - R, y0 + R, R, 1.5 * Math.PI, 2 * Math.PI, false);
  a.absarc(x1 - R, y1 - R, R, 0, Math.PI / 2, false);
  a.lineTo(sR, y1);
  a.lineTo(sR, K.YT);
  a.absarc(K.XR - r, K.YT - r, r, Math.PI / 2, 0, true);
  a.absarc(K.XR - r, K.YB + r, r, 0, -Math.PI / 2, true);
  a.absarc(K.XL + r, K.YB + r, r, 1.5 * Math.PI, Math.PI, true);
  a.absarc(K.XL + r, K.YT - r, r, Math.PI, Math.PI / 2, true);
  a.lineTo(nL, K.YT);
  a.lineTo(nL, y1);
  const b = new THREE.Shape();
  b.moveTo(nR, K.YT);
  b.lineTo(sL, K.YT);
  b.lineTo(sL, y1);
  b.lineTo(nR, y1);
  b.lineTo(nR, K.YT);
  return [a, b];
}

export default function buildD174(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.6, 1.1);
  stand.position.set(0.28, 0, -0.2);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matTank = paint(0x44525f, { roughness: 0.4, metalness: 0.45 });
  const matTankIn = paint(0x8b98a4, { roughness: 0.55, metalness: 0.35 });
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const matFuel = paint(0xd99218, { roughness: 0.3, metalness: 0 });
  const matSurf = glow(0xffd766, 0.7);
  const matSteel = steel();
  const matDark = darkSteel();
  const matChrome = chrome();
  const matBrass = brass();
  const matCopper = copper();
  const matCard = plastic(0x2e2622);
  const matFloat = paint(0xf4f1e6, { roughness: 0.35, metalness: 0 });
  const matBand = paint(0x8d8a7e, { roughness: 0.5, metalness: 0 });
  const matWiper = paint(0x2f7fd8, { roughness: 0.3, metalness: 0.3 });
  const matBlack = plastic(0x1d2125);
  const matDash = plastic(0x5d6975);
  const matFace = plastic(0x171b20);
  const matWhite = glow(0xf4f6f8, 0.35);
  const matRed = glow(0xe0442c, 0.55);
  const matWire = plastic(0xc8342b);
  const matGreen = plastic(0x1f7a4a);
  const matNozzle = paint(0x2e8b57, { roughness: 0.35, metalness: 0.2 });

  const add = (parent: THREE.Object3D, name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 연료 탱크(앞쪽 반을 잘라 냄) ─────────────
  const tank = named(new THREE.Group(), 'tank');
  g.add(tank);
  setMM(tank, { kind: 'block' });
  const walls = wallShapes();
  walls.forEach((s, i) => {
    add(tank, `tankWall${i}`, plateZ(s, -0.5, 0, 0, 16), matTank);
    add(tank, `tankCut${i}`, plateZ(s, 0, 0.004, 0, 16), matCut);
  });
  // 구멍 뒤쪽의 윗벽(구멍은 관이 지나는 앞쪽에만 있다)
  add(tank, 'tankRoofNeck', boxGeo(NX - 0.0795, NX + 0.0795, K.YT, K.YT + K.WALL, -0.5, NZ - 0.079), matTank);
  add(tank, 'tankRoofSender', boxGeo(K.PX - 0.1305, K.PX + 0.1505, K.YT, K.YT + K.WALL, -0.5, -0.3), matTank);
  add(tank, 'tankBack', plateZ(roundedRect(K.XL - K.WALL, K.YB - K.WALL, K.XR + K.WALL, K.YT + K.WALL, 0.16), -0.57, -0.5, 0.012), matTankIn);
  // 눌러 만든 보강 주름(뒷판 안쪽)
  for (let i = 0; i < 3; i++) {
    const x = -0.98 + i * 0.55;
    add(tank, `tankRib${i}`, plateZ(roundedRect(x, K.YB + 0.12, x + 0.16, K.YT - 0.14, 0.078), -0.505, -0.488, 0.006), matTankIn);
  }
  // 옆구리 이음 테(눌러 붙인 두 판의 가장자리)
  add(tank, 'seamL', rboxGeo(K.XL - K.WALL - 0.045, K.XL - K.WALL + 0.005, 0.83, 0.87, -0.52, -0.01, 0.012), matDark);
  add(tank, 'seamR', rboxGeo(K.XR + K.WALL - 0.005, K.XR + K.WALL + 0.045, 0.83, 0.87, -0.52, -0.01, 0.012), matDark);

  // 주유구 관
  const neck = named(new THREE.Group(), 'neck');
  g.add(neck);
  setMM(neck, { kind: 'block' });
  const neckTube = add(neck, 'neckTube', lathe(tubeProfile(0.055, 0.077, K.YT, MOUTH - 0.03, 0.004), 40), matSteel);
  neckTube.position.set(NX, 0, NZ);
  const collar = add(neck, 'neckCollar', lathe(tubeProfile(0.076, 0.12, K.YT + K.WALL, K.YT + K.WALL + 0.028, 0.006), 40), matDark);
  collar.position.set(NX, 0, NZ);
  const lip = add(neck, 'neckLip', lathe(tubeProfile(0.055, 0.095, MOUTH - 0.035, MOUTH, 0.008), 40), matChrome);
  lip.position.set(NX, 0, NZ);
  add(neck, 'lidPin', cylGeo('z', 0.017, NZ - 0.05, NZ + 0.05, NX - 0.108, MOUTH), matDark);
  add(neck, 'lidEar', boxGeo(NX - 0.115, NX - 0.08, MOUTH - 0.03, MOUTH - 0.004, NZ - 0.02, NZ + 0.02), matDark);

  const lid = named(new THREE.Group(), 'lid');
  lid.position.set(NX - 0.108, MOUTH, NZ);
  g.add(lid);
  setMM(lid, { kind: 'lever' });
  const lidDisc = add(lid, 'lidDisc', lathe(rodProfile(0.095, 0, 0.035, 0.004, 0.012), 40), matBlack);
  lidDisc.position.set(0.108, 0, 0);
  add(lid, 'lidGrip', rboxGeo(0.055, 0.165, 0.03, 0.058, -0.018, 0.018, 0.012), matBlack);

  // 주유총
  const nozzle = named(new THREE.Group(), 'nozzle');
  g.add(nozzle);
  setMM(nozzle, { kind: 'lever' });
  add(nozzle, 'spout', wireGeo([v3(0, -0.2, 0), v3(0, 0.06, 0), v3(0.012, 0.16, 0), v3(0.09, 0.25, 0), v3(0.22, 0.3, 0)], 0.034, 40), matChrome);
  add(nozzle, 'spoutCollar', lathe(tubeProfile(0.03, 0.072, 0, 0.028, 0.006), 36), matDark);
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.18, 0.255);
  bodyShape.lineTo(0.42, 0.27);
  bodyShape.quadraticCurveTo(0.54, 0.28, 0.56, 0.36);
  bodyShape.lineTo(0.5, 0.41);
  bodyShape.quadraticCurveTo(0.36, 0.37, 0.2, 0.355);
  bodyShape.quadraticCurveTo(0.15, 0.3, 0.18, 0.255);
  add(nozzle, 'nozzleBody', plateZ(bodyShape, -0.055, 0.055, 0.016), matNozzle);
  add(nozzle, 'guard', wireGeo([v3(0.23, 0.27, 0), v3(0.25, 0.16, 0), v3(0.36, 0.14, 0), v3(0.44, 0.19, 0), v3(0.45, 0.28, 0)], 0.012, 30), matNozzle);
  add(nozzle, 'trigger', wireGeo([v3(0.3, 0.27, 0), v3(0.31, 0.22, 0), v3(0.36, 0.185, 0)], 0.013, 14), matDark);
  add(nozzle, 'hose', wireGeo([v3(0.52, 0.36, 0), v3(0.64, 0.4, 0), v3(0.7, 0.5, 0), v3(0.7, 0.7, 0), v3(0.72, 1.12, 0)], 0.042, 32), matBlack);

  // ───────────── 연료(잘린 면) ─────────────
  const fuelShape = roundedRect(K.XL, K.YB, K.XR, K.YT, 0.05);
  const fuelGeo = plateZ(fuelShape, -0.5, -0.19, 0, 8);
  const fuelBase = (fuelGeo.getAttribute('position') as THREE.BufferAttribute).array.slice() as Float32Array;
  const fuel = named(mesh(fuelGeo, matFuel), 'fuelBody');
  fuel.frustumCulled = false;
  g.add(fuel);
  setMM(fuel, { kind: 'flow' });
  const surfLine = named(mesh(boxGeo(K.XL, K.XR, -0.012, 0, -0.192, -0.183), matSurf), 'fuelSurf');
  g.add(surfLine);
  setMM(surfLine, { kind: 'flow' });

  // ───────────── 센더: 뚜껑판 · 빨아내는 관 · 저항 판 ─────────────
  const sender = named(new THREE.Group(), 'sender');
  g.add(sender);
  setMM(sender, { kind: 'block' });
  const top = K.YT + K.WALL;
  const flange = add(sender, 'flange', lathe(rodProfile(0.2, top, top + 0.045, 0.006, 0.014), 48), matSteel);
  flange.position.set(K.PX, 0, -0.17);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const bolt = add(sender, `flangeBolt${i}`, lathe(rodProfile(0.018, top + 0.043, top + 0.063, 0, 0.005), 6), matDark);
    bolt.position.set(K.PX + 0.165 * Math.cos(a), 0, -0.17 + 0.165 * Math.sin(a));
  }
  add(sender, 'plug', rboxGeo(0.52, 0.62, top + 0.042, top + 0.13, -0.165, -0.075, 0.015), matBlack);
  // 연료 나가는 관(기관 쪽)
  add(sender, 'fuelLine', wireGeo([v3(0.33, top + 0.03, -0.17), v3(0.33, top + 0.15, -0.17), v3(0.34, top + 0.21, -0.23), v3(0.4, top + 0.22, -0.36), v3(0.52, top + 0.22, -0.46)], 0.033, 40), matDark);
  const nut = add(sender, 'lineNut', lathe(rodProfile(0.052, top + 0.04, top + 0.09, 0.006, 0.006), 6), matBrass);
  nut.position.set(0.33, 0, -0.17);
  add(sender, 'pickTube', cylGeo('y', 0.03, 0.34, top + 0.02, K.PX, -0.125), matSteel);
  const strainer = add(sender, 'strainer', lathe([[0, 0.262], [0.07, 0.262], [0.095, 0.285], [0.095, 0.325], [0.07, 0.35], [0.038, 0.358], [0, 0.358]], 36), matBand);
  strainer.scale.set(1, 1, 0.55);
  strainer.position.set(K.PX, 0, -0.125);
  // 접지선
  const bolt = add(sender, 'earthBolt', lathe(rodProfile(0.028, top, top + 0.04, 0, 0.006), 6), matBrass);
  bolt.position.set(0.68, 0, -0.3);
  add(sender, 'earthWire', wireGeo([v3(0.53, top + 0.035, -0.27), v3(0.58, top + 0.11, -0.29), v3(0.67, top + 0.09, -0.3), v3(0.68, top + 0.035, -0.3)], 0.012, 30), matGreen);

  add(sender, 'clamp', rboxGeo(K.PX - 0.055, K.PX + 0.055, K.PY - 0.045, K.PY + 0.045, -0.15, -0.087, 0.012), matDark);
  const cardA0 = 180 * DEG - K.CARD_E1;
  const cardA1 = 180 * DEG - K.CARD_E0;
  const atPiv = (s: THREE.Shape, z0: number, z1: number, name: string, mat: THREE.Material, c = 0): THREE.Mesh => {
    const m = add(sender, name, plateZ(s, z0, z1, c, 48), mat);
    m.position.set(K.PX, K.PY, 0);
    return m;
  };
  const card = atPiv(annularSector(0.175, 0.268, cardA0, cardA1), -0.087, -0.066, 'board', matCard);
  [cardA0 + 14 * DEG, cardA1 - 14 * DEG].forEach((a, i) => {
    const sp = add(sender, `spoke${i}`, boxGeo(0, 0.19, -0.022, 0.022, -0.095, -0.086), matDark);
    sp.rotation.z = a;
    sp.position.set(K.PX, K.PY, 0);
  });
  // 감긴 저항선
  const TURNS = 30;
  const wind = named(new THREE.InstancedMesh(boxGeo(-0.037, 0.037, -0.0042, 0.0042, -0.008, 0.008), matCopper, TURNS), 'winding');
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < TURNS; i++) {
    const a = cardA0 + 3 * DEG + ((cardA1 - cardA0 - 6 * DEG) * i) / (TURNS - 1);
    mtx.makeRotationZ(a);
    mtx.setPosition(K.PX + K.WIPE_R * Math.cos(a), K.PY + K.WIPE_R * Math.sin(a), -0.058);
    wind.setMatrixAt(i, mtx);
  }
  sender.add(wind);
  const tx = K.PX + 0.25 * Math.cos(cardA0);
  const ty = K.PY + 0.25 * Math.sin(cardA0);
  add(sender, 'terminal', rboxGeo(tx - 0.028, tx + 0.028, ty - 0.012, ty + 0.03, -0.068, -0.042, 0.008), matBrass);
  add(sender, 'pivotPin', cylGeo('z', 0.022, -0.096, 0.03, K.PX, K.PY), matChrome);

  // 저항 가운데 전류가 지나는 부분
  const RSEG = 90;
  const usedGeo = new THREE.RingGeometry(0.272, 0.296, RSEG, 1, cardA0, cardA1 - cardA0);
  const used = named(mesh(usedGeo, glow(0xffe04a, 0.9)), 'usedPart');
  used.position.set(K.PX, K.PY, -0.064);
  g.add(used);
  setMM(used, { kind: 'flow' });

  // 전선: 계기판 → 꽂개 → 저항 판 단자
  const inPts = [v3(0.56, top + 0.05, -0.11), v3(0.555, K.YT, -0.085), v3(0.4, 1.3, -0.07), v3(0.25, 1.07, -0.066), v3(tx, ty + 0.025, -0.055)];
  add(sender, 'wireIn', wireGeo(inPts, 0.011, 60), matWire);
  const outPts = [v3(0.58, top + 0.12, -0.12), v3(0.65, 1.79, -0.13), v3(0.83, 1.79, -0.16), v3(0.95, 1.6, -0.18), v3(0.97, 1.43, -0.18), v3(1.045, 1.38, -0.18)];
  const gwire = named(mesh(wireGeo(outPts, 0.017, 60), matWire), 'gaugeWire');
  g.add(gwire);
  setMM(gwire, { kind: 'block' });

  // ───────────── 뜨개 · 팔 · 문지르개(한 축에서 함께 돈다) ─────────────
  const floatG = named(new THREE.Group(), 'floatG');
  floatG.position.set(K.PX, K.PY, 0);
  g.add(floatG);
  setMM(floatG, { kind: 'lever' });
  add(floatG, 'arm', cylGeo('x', 0.017, -K.LEN, 0, 0, 0), matChrome);
  const drum = add(floatG, 'float', latheZ([[0, -0.11], [0.058, -0.11], [0.076, -0.098], [K.FLOAT_R, -0.075], [K.FLOAT_R, 0.075], [0.076, 0.098], [0.058, 0.11], [0, 0.11]]), matFloat);
  drum.position.set(-K.LEN, 0, 0);
  const seam = add(floatG, 'floatSeam', new THREE.TorusGeometry(K.FLOAT_R - 0.001, 0.005, 8, 40), matBand);
  seam.position.set(-K.LEN, 0, 0);
  add(floatG, 'floatClip', cylGeo('z', 0.022, 0.106, 0.128, -K.LEN, 0), matChrome);
  add(floatG, 'hub', latheZ([[0, -0.042], [0.04, -0.042], [0.052, -0.03], [0.052, 0.018], [0.04, 0.028], [0.022, 0.028], [0.02, 0.04], [0, 0.04]]), matSteel);
  const wiper = named(new THREE.Group(), 'wiper');
  wiper.rotation.z = K.WIPE_OFF;
  floatG.add(wiper);
  add(wiper, 'finger', boxGeo(-K.WIPE_R - 0.012, -0.02, -0.019, 0.019, -0.038, -0.026), matWiper);
  add(wiper, 'contact', cylGeo('z', 0.02, -0.052, -0.034, -K.WIPE_R, 0), matWiper);
  add(wiper, 'rivet', cylGeo('z', 0.012, -0.03, -0.02, -K.WIPE_R, 0), matChrome);

  // ───────────── 계기판 토막 · 연료계 ─────────────
  const dash = named(new THREE.Group(), 'dash');
  g.add(dash);
  setMM(dash, { kind: 'block' });
  const ds = new THREE.Shape();
  ds.moveTo(1.06, 0.18);
  ds.lineTo(1.92, 0.18);
  ds.lineTo(1.92, 0.82);
  ds.quadraticCurveTo(1.92, 0.94, 1.98, 1.02);
  ds.lineTo(1.98, 1.36);
  ds.bezierCurveTo(1.98, 1.93, 1.0, 1.93, 1.0, 1.36);
  ds.lineTo(1.0, 1.02);
  ds.quadraticCurveTo(1.06, 0.94, 1.06, 0.82);
  ds.lineTo(1.06, 0.18);
  add(dash, 'dashBody', plateZ(ds, -0.3, -0.08, 0.025, 32), matDash);
  const hood = add(dash, 'hood', plateZ(annularSector(0.375, 0.45, 8 * DEG, 172 * DEG), -0.1, 0.07, 0.01, 40), matBlack);
  hood.position.set(GX, GY, 0);
  for (let i = 0; i < 4; i++) add(dash, `vent${i}`, rboxGeo(1.24, 1.74, 0.48 + i * 0.085, 0.515 + i * 0.085, -0.09, -0.045, 0.01), matBlack);
  const face = add(dash, 'gaugeFace', latheZ([[0, -0.08], [0.33, -0.08], [0.33, -0.04], [0, -0.04]], 56), matFace);
  face.position.set(GX, GY, 0);
  const bezel = add(dash, 'bezel', new THREE.TorusGeometry(0.34, 0.024, 12, 56), matChrome);
  bezel.position.set(GX, GY, -0.045);
  const mark = (name: string, ang: number, r0: number, r1: number, w: number, mat: THREE.Material): void => {
    const m = add(dash, name, boxGeo(-w / 2, w / 2, r0, r1, -0.041, -0.036), mat);
    m.position.set(GX, GY, 0);
    m.rotation.z = ang;
  };
  for (let i = 0; i <= 4; i++) mark(`tick${i}`, (55 - 27.5 * i) * DEG, 0.235, 0.29, i % 2 === 0 ? 0.022 : 0.012, i === 0 ? matRed : matWhite);
  const bar = (name: string, x0: number, x1: number, y0: number, y1: number, mat: THREE.Material): void => {
    add(dash, name, boxGeo(GX + x0, GX + x1, GY + y0, GY + y1, -0.041, -0.035), mat);
  };
  // 글자 E(왼쪽) · F(오른쪽)
  bar('eStem', -0.205, -0.187, -0.06, 0.04, matRed);
  bar('eTop', -0.187, -0.14, 0.022, 0.04, matRed);
  bar('eMid', -0.187, -0.15, -0.019, -0.001, matRed);
  bar('eBot', -0.187, -0.14, -0.06, -0.042, matRed);
  bar('fStem', 0.14, 0.158, -0.06, 0.04, matWhite);
  bar('fTop', 0.158, 0.207, 0.022, 0.04, matWhite);
  bar('fMid', 0.158, 0.196, -0.019, -0.001, matWhite);
  const needle = named(new THREE.Group(), 'needle');
  needle.position.set(GX, GY, 0);
  g.add(needle);
  setMM(needle, { kind: 'lever' });
  const ns = new THREE.Shape();
  ns.moveTo(-0.018, -0.05);
  ns.lineTo(0.018, -0.05);
  ns.lineTo(0.006, 0.255);
  ns.lineTo(-0.006, 0.255);
  add(needle, 'needleBar', plateZ(ns, -0.03, -0.02), matRed);
  add(needle, 'needleHub', latheZ(rodProfile(0.035, -0.042, -0.005, 0, 0.01), 32), matChrome);
  add(dash, 'dashPlug', rboxGeo(0.985, 1.05, 1.34, 1.42, -0.22, -0.14, 0.012), matBlack);

  // ───────────── 흐름 ─────────────
  const flowDots = (name: string, n: number, r: number, color: number): THREE.InstancedMesh => {
    const im = named(new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), glow(color, 0.9), n), name);
    im.userData.noAO = true;
    im.frustumCulled = false;
    g.add(im);
    setMM(im, { kind: 'flow' });
    return im;
  };
  const curDots = flowDots('currentFlow', 26, 0.022, 0x35d6ff);
  const pickDots = flowDots('suckFlow', 12, 0.022, 0xffb321);
  const fillDots = flowDots('fillFlow', 14, 0.027, 0xffb321);
  const fixedCur = [...outPts].reverse().map((p) => p.clone().setZ(p.z + 0.02));
  const inCurve = new THREE.CatmullRomCurve3(inPts, false, 'centripetal').getPoints(30).map((p) => p.clone().setZ(p.z + 0.014));
  const pickPath = new THREE.CurvePath<THREE.Vector3>();
  const pp = [v3(K.PX, 0.37, -0.09), v3(K.PX, top + 0.02, -0.09), v3(0.33, top + 0.07, -0.11), v3(0.33, top + 0.17, -0.14), v3(0.35, top + 0.25, -0.23), v3(0.52, top + 0.25, -0.46)];
  for (let i = 0; i + 1 < pp.length; i++) pickPath.add(new THREE.LineCurve3(pp[i]!, pp[i + 1]!));

  // ───────────── 지시선 끝 · 이름표 ─────────────
  const tFuel = addTip('t_fuel', g, -0.95, 0.5, -0.18);
  const tFloat = addTip('t_float', floatG, -K.LEN, 0.05, 0.112);
  const tTank = addTip('t_tank', tank, K.XL - 0.04, 1.2, 0.01);
  const tNeck = addTip('t_neck', neck, NX - 0.075, 1.66, NZ);
  const tArm = addTip('t_arm', floatG, -0.55, 0, 0.018);
  const tBoard = addTip('t_board', card, 0.245 * Math.cos(cardA1 - 4 * DEG), 0.245 * Math.sin(cardA1 - 4 * DEG), -0.064);
  const tWiper = addTip('t_wiper', wiper, -0.13, 0, -0.024);
  const tGauge = addTip('t_gauge', dash, GX + 0.2, GY - 0.2, -0.035);
  const tLine = addTip('t_line', sender, 0.33, top + 0.15, -0.14);

  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    p: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '연료', target: tFuel, k: 0.8, p: [-1.5, 0.68, 0.35] },
    { st: 0, text: '뜨개', target: tFloat, k: 0.8, p: [-0.45, 0.02, 0.45] },
    { st: 0, text: '탱크', target: tTank, k: 0.8, p: [-1.56, 1.5, 0.2] },
    { st: 0, text: '주유구', target: tNeck, k: 0.8, p: [-1.5, 1.82, 0] },
    { st: 0, text: '연료계', target: tGauge, k: 0.8, p: [1.6, 0.85, 0.3] },
    { st: 1, text: '뜨개', target: tFloat, k: 0.6, p: [-0.9, 1.33, 0.2] },
    { st: 1, text: '팔', target: tArm, k: 0.6, p: [-0.5, 0.42, 0.3] },
    { st: 1, text: '저항 판', target: tBoard, k: 0.6, p: [0.3, 0.4, 0.3] },
    { st: 1, text: '연료 나가는 관', target: tLine, k: 0.6, p: [-0.38, 1.8, 0] },
    { st: 2, text: '문지르개', target: tWiper, k: 0.55, p: [-0.02, 0.5, 0.2] },
    { st: 2, text: '저항 판', target: tBoard, k: 0.55, p: [0.62, 0.42, 0.2] },
    { st: 2, text: '연료계', target: tGauge, k: 0.55, p: [1.45, 0.8, 0.25] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.p);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let target = 1;
  let cur = 1;
  let nozP = 0; // 조작 중 주유 채비 0~1
  let flowT = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const draining = (): boolean => {
    if (manual) return target < cur - 0.004;
    const c = K.mod(tm, K.T);
    return c > 1 && c < 6;
  };
  const filling = (): boolean => {
    if (manual) return target > cur + 0.004 && nozP > 0.98;
    const c = K.mod(tm, K.T);
    return c > 7.8 && c < 10.8;
  };

  const dot = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  const put = (im: THREE.InstancedMesh, i: number, p: THREE.Vector3, s: number): void => {
    dot.makeScale(s, s, s);
    dot.setPosition(p);
    im.setMatrixAt(i, dot);
  };

  const apply = (): void => {
    if (!manual) cur = K.fuel(tm);
    const f = cur;
    const h = K.surf(f);
    const pos = fuelGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 1; i < arr.length; i += 3) arr[i] = Math.min(fuelBase[i]!, h);
    pos.needsUpdate = true;
    surfLine.position.y = h;
    tFuel.position.y = h - 0.035; // 「연료」 지시선은 늘 연료 안을 가리킨다
    const th = K.armA(f);
    floatG.rotation.z = -th;
    needle.rotation.z = (0.5 - f) * 110 * DEG;

    const lidP = manual ? K.smooth(nozP * 2) : K.lidOpen(tm);
    const inP = manual ? K.smooth(nozP * 2 - 1) : K.nozzleIn(tm);
    lid.rotation.z = lidP * 150 * DEG;
    nozzle.visible = inP > 0.001;
    nozzle.position.set(NX, MOUTH + (1 - inP) * 0.34, NZ);

    // 전류: 계기판 → 꽂개 → 단자 → 감긴 저항선(단자에서 문지르개까지) → 문지르개 → 축
    const aw = 180 * DEG - K.wiperE(f);
    used.geometry.setDrawRange(0, 6 * Math.max(1, Math.round(((aw - cardA0) / (cardA1 - cardA0)) * RSEG)));
    const path: THREE.Vector3[] = [...fixedCur, ...inCurve];
    for (let i = 0; i <= 12; i++) {
      const a = cardA0 + ((aw - cardA0) * i) / 12;
      path.push(v3(K.PX + 0.25 * Math.cos(a), K.PY + 0.25 * Math.sin(a), -0.04));
    }
    path.push(v3(K.PX + K.WIPE_R * Math.cos(aw), K.PY + K.WIPE_R * Math.sin(aw), -0.018));
    path.push(v3(K.PX + 0.05 * Math.cos(aw), K.PY + 0.05 * Math.sin(aw), -0.018));
    const lens: number[] = [0];
    for (let i = 1; i < path.length; i++) lens.push(lens[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
    const total = lens[lens.length - 1]!;
    const size = 0.55 + 0.6 * f; // 연료가 많을수록 저항이 작아 전류가 크다
    for (let i = 0; i < curDots.count; i++) {
      const s = K.mod(i / curDots.count + flowT * 0.09, 1) * total;
      let j = 1;
      while (j < path.length - 1 && lens[j]! < s) j++;
      const u = (s - lens[j - 1]!) / Math.max(1e-6, lens[j]! - lens[j - 1]!);
      tmp.lerpVectors(path[j - 1]!, path[j]!, K.clamp(u, 0, 1));
      put(curDots, i, tmp, size);
    }
    curDots.instanceMatrix.needsUpdate = true;

    pickDots.visible = draining();
    for (let i = 0; i < pickDots.count; i++) {
      pickPath.getPointAt(K.mod(i / pickDots.count + flowT * 0.3, 1), tmp);
      put(pickDots, i, tmp, 1);
    }
    pickDots.instanceMatrix.needsUpdate = true;

    fillDots.visible = filling();
    const y0 = MOUTH - 0.21;
    for (let i = 0; i < fillDots.count; i++) {
      const u = K.mod(i / fillDots.count + flowT * 0.8, 1);
      tmp.set(NX + 0.008 * Math.sin(i * 2.4), y0 + (h - 0.01 - y0) * u, NZ);
      put(fillDots, i, tmp, 1);
    }
    fillDots.instanceMatrix.needsUpdate = true;

    // 움직이는 부품(연료 표면·뜨개·팔·문지르개)의 이름표는 그 부품을 따라간다
    const fx = K.PX - K.LEN * Math.cos(th);
    const fy = K.PY + K.LEN * Math.sin(th);
    const we = K.wiperE(f);
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = wraps[i]!;
      w.visible = d.st === stage;
      if (d.text === '연료') w.position.y = h - 0.27;
      else if (d.text === '뜨개') w.position.set(fx + (d.st === 0 ? -0.42 : -0.36), fy + (d.st === 0 ? 0.33 - 0.65 * K.smooth((fy - 0.5) / 0.6) : 0.2), d.p[2]);
      else if (d.text === '팔') w.position.set(K.PX - 0.55 * Math.cos(th) - 0.05, K.PY + 0.55 * Math.sin(th) - 0.27, d.p[2]);
      else if (d.text === '문지르개') w.position.set(K.PX - 0.13 * Math.cos(we) - 0.45, K.PY + 0.13 * Math.sin(we) - 0.24, d.p[2]);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '연료', value: `${(cur * 100).toFixed(0)}%` });
    out.push({ label: '표면', value: `${K.surf(cur).toFixed(2)}칸` });
    out.push({ label: '팔 각', value: `${(K.armA(cur) / DEG).toFixed(1)}°` });
    const c = K.mod(tm, K.T);
    const phase = manual ? '연료 조절 중' : c > 1 && c < 6 ? '빠지는 중' : c >= 6 && c <= 7.8 ? '빈 채' : c > 7.8 && c < 10.8 ? '채우는 중' : '가득';
    out.push({ label: '단계', value: phase });
    const principle = [
      '연료가 빠지면 뜨개가 가라앉아요.',
      '뜨개 팔이 기울면서 문지르개가 저항 판 위를 내려가요.',
      '문지르개 자리가 곧 남은 연료의 신호예요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '속이 보이게 탱크 앞쪽 반을 잘라 내고, 연료는 안쪽 면까지만 그렸어요.' });
    out.push({ label: '메모', value: '이 모형은 연료가 많을수록 저항이 작아 전류가 많이 흘러요. 반대로 만든 차도 있어요.' });
    out.push({ label: '메모', value: '연료계는 잘 보이게 실제보다 훨씬 크게 그려 탱크 옆에 세웠고, 팔과 전선, 전류 점은 굵게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '연료가 빠지면 뜨개가 가라앉아요.', view: { pos: [0.9, 1.92, 4.15], target: [0.25, 1.07, 0] } },
      { id: 'float', label: '뜨개', hint: '뜨개 팔이 기울면서 문지르개가 저항 판 위를 내려가요.', view: { pos: [0.1, 1.23, 2.6], target: [-0.1, 0.98, 0] } },
      { id: 'signal', label: '신호', hint: '문지르개 자리가 곧 남은 연료의 신호예요.', view: { pos: [0.95, 1.32, 2.35], target: [0.82, 1.1, 0] } }
    ],
    setStage,
    controls: [{ id: 'fuel', label: '연료', min: 0, max: 100, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '빈 채', values: { fuel: 0 } },
      { label: '반', values: { fuel: 50 } },
      { label: '가득', values: { fuel: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'fuel') return;
      if (!manual) nozP = K.nozzleIn(tm) > 0 ? 1 : 0;
      manual = true;
      target = Math.max(0, Math.min(100, v)) / 100;
      if (stopped()) {
        cur = target;
        nozP = 0;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 지금 연료 높이와 같은 때로 옮겨 잇는다(주유 중이었으면 채우는 때, 아니면 줄어드는 때)
      const fillingNow = nozP > 0.98;
      let lo = fillingNow ? 7.8 : 1;
      let hi = fillingNow ? 10.8 : 6;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (K.fuel(mid) > cur === fillingNow) hi = mid;
        else lo = mid;
      }
      tm = lo;
      manual = false;
      nozP = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      flowT += d;
      if (manual) {
        const up = target > cur + 0.004;
        nozP = K.clamp(nozP + (up ? d : -d) * 2.2, 0, 1);
        if (!up) cur = Math.max(target, cur - d * 0.5);
        else if (nozP > 0.98) cur = Math.min(target, cur + d * 0.5);
      }
      apply();
    },
    view: { pos: [0.9, 1.92, 4.15], target: [0.25, 1.07, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
