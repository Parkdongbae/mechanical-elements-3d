// 197 줄 당기는 팽이 발사기 — 앞 3/4(x = 줄을 당기는 쪽, y 높이, z 카메라 쪽). 설계표 197.md · 식 k197.ts. 소리 없음.
// 톱니 줄이 발사기 속 작은 기어(세로 축)를 돌리고, 기어 아래 갈고리가 팽이 턱을 밀어 돌린다.
// 줄이 빠지면 팽이가 갈고리를 앞질러 벗어나 팽이판에 떨어져 돌다가 쓰러진다. 줄을 다시 끼우고 발사기를 내려 걸어 올린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { paint, plastic, rubber, steel, brass, chrome } from '../../models/materials';
import { type V2, annularSector, circlePts, extrude, lathe, loft, merge, mesh, pathFrom, shapeFrom } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import type { ModernModel } from '../types';
import * as K from '../kit/k197';

const DEG = Math.PI / 180;
const CX = -0.68; // 팽이판·발사기 가운데 x(오른쪽으로 당긴 손까지 전시 영역 x 2.2 안에 들게 왼쪽으로)
const YF = 0.2; // 팽이판 바닥 윗면
type V3 = [number, number, number];

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** 위에서 본 평면 모양(x, -z)을 y0~y1 로 세운 판 */
function slab(shape: THREE.Shape, y0: number, y1: number, c = 0.006): THREE.BufferGeometry {
  const geo = extrude(shape, y1 - y0, c, 20);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}
/** 둥근 모서리 사각형(겹친 점이 없는 윤곽 — 모따기 면이 터지지 않게) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const pts: V2[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = (a0 + (90 * i) / 8) * DEG;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return shapeFrom(pts);
}
/** x0..x1 · z0..z1 · y0..y1 모서리 둥근 벽 토막 */
const block = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, r = 0.008): THREE.BufferGeometry =>
  slab(rrect(x0, -z1, x1, -z0, r), y0, y1);
/** 부채꼴 고리 토막(각은 위에서 본 반시계, 0 = +x, -90° = 앞) */
const arc = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry =>
  slab(annularSector(r0, r1, a0 * DEG, a1 * DEG), y0, y1, 0.003);

/** 마디를 잇는 둥근 막대(손가락·손바닥·팔): 점마다 반지름이 달라진다 */
function limb(pts: V3[], radii: number[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length; i++) {
    geos.push(new THREE.SphereGeometry(radii[i]!, 20, 14).translate(...pts[i]!));
    if (i === 0) continue;
    const a = new THREE.Vector3(...pts[i - 1]!);
    const b = new THREE.Vector3(...pts[i]!);
    const d = b.clone().sub(a);
    const cyl = new THREE.CylinderGeometry(radii[i]!, radii[i - 1]!, d.length(), 20, 1, true);
    cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    cyl.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    geos.push(cyl);
  }
  return merge(geos);
}

/** 뒤 손잡이를 쥔 손(발사기 기준). 손잡이 축 y 0.49, 사람은 뒤(-z)에 서 있다. 손바닥은 왼쪽, 손가락은 아래로 돌아 오른쪽까지 */
function gripHand(matSkin: THREE.Material, matSleeve: THREE.Material): THREE.Group {
  const h = named(new THREE.Group(), 'gripHand');
  const at = (psi: number, r: number, z: number): V3 => [r * Math.cos(psi * DEG), 0.49 + r * Math.sin(psi * DEG), z];
  const wrist: V3 = [-0.27, 0.38, -0.92];
  const geos: THREE.BufferGeometry[] = [];
  [-0.375, -0.485, -0.595, -0.7].forEach((z, i) => {
    const r = i === 3 ? 0.049 : 0.055;
    const c = 0.066 + r;
    geos.push(limb([at(185, c + 0.025, z - 0.02), at(232, c + 0.012, z), at(278, c, z), at(325, c, z), at(370, c, z), at(405, c, z)], [r + 0.012, r + 0.004, r, r, r * 0.95, r * 0.86]));
    geos.push(limb([at(185, c + 0.025, z - 0.02), wrist], [r + 0.014, 0.115]));
  });
  geos.push(limb([[-0.22, 0.47, -0.78], at(125, 0.15, -0.62), at(85, 0.124, -0.5), at(45, 0.116, -0.42)], [0.085, 0.066, 0.055, 0.047]));
  geos.push(limb([wrist, [-0.36, 0.3, -1.12]], [0.115, 0.125]));
  h.add(named(mesh(merge(geos), matSkin), 'gripSkin'));
  h.add(named(mesh(limb([[-0.345, 0.313, -1.09], [-0.45, 0.22, -1.32]], [0.15, 0.165]), matSleeve), 'gripSleeve'));
  return h;
}

/** 줄 손잡이 고리에 집게손가락을 걸어 당기는 손(줄 기준). 고리 오른쪽 살(x 0.67~0.72)을 감는다 */
function pullHand(matSkin: THREE.Material, matSleeve: THREE.Material): THREE.Group {
  const h = named(new THREE.Group(), 'pullHand');
  const wrist: V3 = [1.14, 0.41, -0.16];
  const geos: THREE.BufferGeometry[] = [];
  const hook: V3[] = [[0.9, 0.5, -0.03], [0.74, 0.5, 0.022], [0.622, 0.5, 0.066], [0.612, 0.5, 0.18], [0.68, 0.5, 0.232], [0.78, 0.5, 0.205]];
  geos.push(limb(hook, [0.062, 0.05, 0.047, 0.047, 0.046, 0.043]));
  geos.push(limb([hook[0]!, wrist], [0.064, 0.105]));
  for (let j = 1; j <= 3; j++) {
    const y = 0.5 - 0.09 * j;
    const x = 0.8 + 0.045 * j;
    const r = j === 3 ? 0.044 : 0.048;
    const knuckle: V3 = [x + 0.12, y, -0.04];
    geos.push(limb([knuckle, [x + 0.02, y, 0.01], [x, y, 0.1], [x + 0.055, y, 0.17], [x + 0.13, y, 0.14]], [r + 0.012, r + 0.003, r, r, r * 0.92]));
    geos.push(limb([knuckle, wrist], [r + 0.014, 0.105]));
  }
  geos.push(limb([[1.04, 0.5, -0.02], [0.96, 0.6, 0.1], [0.85, 0.6, 0.2], [0.77, 0.565, 0.255]], [0.08, 0.06, 0.05, 0.043]));
  geos.push(limb([wrist, [1.2, 0.35, -0.38]], [0.105, 0.115]));
  h.add(named(mesh(merge(geos), matSkin), 'pullSkin'));
  h.add(named(mesh(limb([[1.192, 0.357, -0.35], [1.27, 0.28, -0.6]], [0.138, 0.152]), matSleeve), 'pullSleeve'));
  return h;
}

export default function buildD197(): ModernModel {
  const g = new THREE.Group();

  const matDish = plastic(0x9db2c6, { roughness: 0.45 });
  const matDishRim = plastic(0x3d5a78, { roughness: 0.4 });
  const matBody = paint(0x2467b8, { roughness: 0.38 });
  const matLid = paint(0x3a86d8, { roughness: 0.32 });
  const matGrip = rubber({ color: 0x2a2e35 });
  const matGear = brass();
  const matShaft = steel();
  const matHook = plastic(0xf2b619, { roughness: 0.38 });
  const matCord = plastic(0xf08c1e, { roughness: 0.45 });
  const matHandle = paint(0xd8362f, { roughness: 0.35 });
  const matMetal = chrome({ color: 0xd5dce4, roughness: 0.24 });
  const matTip = steel({ color: 0x6b747e });
  const matRed = plastic(0xd8362f, { roughness: 0.35 });
  const matWhite = plastic(0xf4f6f8, { roughness: 0.4 });
  const matFace = plastic(0xc9d2dc, { roughness: 0.42 });
  const matTab = plastic(0x2b3038, { roughness: 0.45 });

  // ───────────── 팽이판(팽이가 놓이는 곳) ─────────────
  const dishG = named(new THREE.Group(), 'dish');
  dishG.position.x = CX;
  mesh(
    lathe([[0, 0.02], [0.7, 0.02], [0.77, 0.05], [0.81, 0.3], [0.77, 0.315], [0.72, 0.29], [0.63, 0.225], [0.53, YF], [0, YF]], 72),
    matDish,
    dishG
  );
  mesh(lathe([[0.778, 0.28], [0.822, 0.28], [0.838, 0.31], [0.822, 0.345], [0.778, 0.345], [0.76, 0.315], [0.778, 0.28]], 72), matDishRim, dishG);
  dishG.traverse((o) => (o.userData.mmStandPart = true));
  setMM(dishG, { kind: 'stand' });
  g.add(dishG);

  // ───────────── 팽이 ─────────────
  const topG = named(new THREE.Group(), 'top');
  mesh(lathe([[0, 0], [0.013, 0.004], [0.022, 0.014], [0.042, 0.06], [0.06, 0.072], [0.06, 0.082], [0, 0.082]], 40), matTip, topG);
  mesh(lathe([[0, 0.08], [0.085, 0.08], [0.105, 0.116], [0, 0.116]], 48), matTab, topG);
  // 무게 테(금속): 앞(-90°)·30°·150° 에 볼록한 날 셋
  const rim: V2[] = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = 0.248 + 0.032 * Math.pow(Math.max(0, Math.cos(3 * (a + Math.PI / 2))), 2);
    rim.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const rimGeo = slab(shapeFrom(rim), 0.114, 0.174, 0.012);
  const rimPos = rimGeo.getAttribute('position');
  let tiltRest = 1;
  for (let i = 0; i < rimPos.count; i++) {
    const z = rimPos.getZ(i);
    if (z > 0.1) tiltRest = Math.min(tiltRest, Math.atan2(rimPos.getY(i), z));
  }
  mesh(rimGeo, matMetal, topG);
  mesh(lathe([[0, 0.172], [0.218, 0.172], [0.222, 0.19], [0.2, 0.212], [0, 0.212]], 56), matRed, topG);
  for (let i = 0; i < 3; i++) {
    const a = -90 + i * 120;
    mesh(arc(0.19, 0.246, a - 30, a + 22, 0.172, 0.206), i === 0 ? matWhite : matRed, topG);
  }
  mesh(lathe([[0, 0.21], [0.178, 0.21], [0.178, 0.24], [0.168, 0.25], [0, 0.25]], 56), matFace, topG);
  mesh(lathe([[0, 0.248], [0.05, 0.248], [0.05, 0.264], [0.04, 0.272], [0, 0.272]], 32), matRed, topG);
  // 걸이 턱 둘: 기둥 + 뒤로 뻗은 턱(갈고리 발이 그 밑으로 들어간다)
  const HOOK_A = [-70, 110];
  for (const a of HOOK_A) {
    mesh(arc(0.102, 0.15, a, a + 11, 0.248, 0.332), matTab, topG);
    mesh(arc(0.102, 0.15, a - 24, a + 1, 0.305, 0.332), matTab, topG);
  }
  g.add(topG);

  // ───────────── 발사기(기준점 = 걸렸을 때 팽이 끝) ─────────────
  const launcher = named(new THREE.Group(), 'launcher');
  g.add(launcher);

  const shell = named(new THREE.Group(), 'shell');
  const plate = rrect(-0.31, -0.22, 0.31, 0.27, 0.11);
  plate.holes.push(pathFrom(circlePts(0.033, 32).reverse()));
  mesh(slab(plate, 0.4, 0.432), matBody, shell);
  mesh(
    merge([
      block(-0.27, 0.27, -0.27, -0.232, 0.43, 0.562),
      block(-0.27, 0.27, 0.182, 0.22, 0.43, 0.562),
      block(-0.31, -0.262, -0.25, 0.066, 0.43, 0.562),
      block(0.262, 0.31, -0.25, 0.066, 0.43, 0.562),
      block(-0.31, -0.262, 0.16, 0.2, 0.43, 0.562),
      block(0.262, 0.31, 0.16, 0.2, 0.43, 0.562),
      block(-0.31, -0.262, 0.06, 0.166, 0.54, 0.562, 0.004),
      block(0.262, 0.31, 0.06, 0.166, 0.54, 0.562, 0.004)
    ]),
    matBody,
    shell
  );
  // 뒤로 뻗은 손잡이
  const gripGeo = lathe([[0, 0], [0.07, 0], [0.074, 0.02], [0.06, 0.05], [0.066, 0.52], [0.086, 0.56], [0.074, 0.6], [0, 0.61]], 36);
  gripGeo.rotateX(-Math.PI / 2);
  gripGeo.translate(0, 0.49, -0.262);
  mesh(gripGeo, matGrip, shell);
  // 미끄럼 막이 홈 테(손가락 사이마다)
  for (const z of [-0.318, -0.43, -0.54, -0.648, -0.758]) {
    const ring = lathe([[0.058, -0.008], [0.072, -0.006], [0.072, 0.006], [0.058, 0.008]], 36);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, 0.49, z);
    mesh(ring, matTab, shell);
  }
  launcher.add(shell);
  // 발사기를 든 손(뒤 손잡이)과 줄을 당기는 손(고리)
  const matSkin = rubber({ color: 0xd99c78, roughness: 0.8 });
  const matSleeve = paint(0x596274, { roughness: 0.85, metalness: 0 });
  launcher.add(gripHand(matSkin, matSleeve));

  const lid = named(new THREE.Group(), 'lid');
  const lidShape = rrect(-0.31, -0.22, 0.31, 0.27, 0.11);
  lidShape.holes.push(pathFrom(circlePts(0.033, 32).reverse()));
  mesh(slab(lidShape, 0.56, 0.598, 0.014), matLid, lid);
  mesh(lathe([[0.031, 0.596], [0.085, 0.596], [0.085, 0.612], [0.07, 0.624], [0.031, 0.624], [0.031, 0.596]], 40), matBody, lid);
  for (const sx of [-0.23, 0.23]) {
    for (const sz of [-0.19, 0.14]) {
      const screw = lathe([[0, 0.596], [0.022, 0.596], [0.022, 0.604], [0.014, 0.61], [0, 0.61]], 24);
      screw.translate(sx, 0, sz);
      mesh(screw, matShaft, lid);
    }
  }
  launcher.add(lid);

  // 작은 기어 + 축 + 갈고리(함께 돈다)
  const gearG = named(new THREE.Group(), 'gear');
  const rOut = K.RP + K.MOD;
  const outline = involuteOutline(K.TEETH, rOut, K.RP - 1.25 * K.MOD);
  const bore = 0.027;
  const gearGeo = loft(outline, [circlePts(bore, 32).reverse()], [
    { z: -0.036, s: 0.96, hs: 1 },
    { z: -0.03, s: 1, hs: 1 },
    { z: 0.03, s: 1, hs: 1 },
    { z: 0.036, s: 0.96, hs: 1 }
  ]);
  gearGeo.rotateX(-Math.PI / 2);
  gearGeo.translate(0, 0.5, 0);
  mesh(gearGeo, matGear, gearG);
  setMM(gearG, { kind: 'wheel', axis: 'y' });
  const dot = lathe([[0, 0.534], [0.013, 0.534], [0.013, 0.541], [0, 0.543]], 20);
  dot.translate(0.052, 0, 0);
  mesh(dot, matHandle, gearG);
  mesh(lathe([[0, 0.384], [0.028, 0.384], [0.028, 0.61], [0.022, 0.617], [0, 0.617]], 32), matShaft, gearG);
  mesh(lathe([[0, 0.344], [0.152, 0.344], [0.166, 0.354], [0.166, 0.376], [0.154, 0.386], [0, 0.386]], 56), matHook, gearG);
  for (const a of HOOK_A) {
    mesh(arc(0.104, 0.148, a - 35, a - 25, 0.257, 0.347), matHook, gearG);
    mesh(arc(0.104, 0.148, a - 35, a - 0.4, 0.257, 0.291), matHook, gearG);
  }
  launcher.add(gearG);

  // 톱니 줄(래크): 이는 -z(기어 쪽), 당기면 +x
  const cordG = named(new THREE.Group(), 'cord');
  const tail = -(K.RACK_N - 1) * K.PITCH - 0.045;
  mesh(block(tail, 0.43, 0.1165, 0.148, 0.468, 0.532, 0.006), matCord, cordG);
  const teeth: THREE.BufferGeometry[] = [];
  const half = K.PITCH / 4 - 0.0012;
  const tan = Math.tan(20 * DEG);
  const zTip = K.RP - K.MOD;
  const zRoot = K.RP + 1.25 * K.MOD;
  for (let i = 0; i < K.RACK_N; i++) {
    const x = -i * K.PITCH;
    const hTip = half - K.MOD * tan;
    const hRoot = half + 1.25 * K.MOD * tan;
    const tooth = shapeFrom([
      [x - hRoot, -(zRoot + 0.002)],
      [x + hRoot, -(zRoot + 0.002)],
      [x + hTip, -zTip],
      [x - hTip, -zTip]
    ]);
    teeth.push(slab(tooth, 0.47, 0.53, 0.0015));
  }
  mesh(merge(teeth), matCord, cordG);
  // 손가락이 들어가는 손잡이 고리
  const ringShape = rrect(0.41, 0.36, 0.72, 0.64, 0.08);
  ringShape.holes.push(pathFrom(rrect(0.462, 0.412, 0.668, 0.588, 0.045).getPoints().reverse().map((q) => [q.x, q.y] as V2)));
  const ringGeo = extrude(ringShape, 0.056, 0.012);
  ringGeo.translate(0, 0, 0.132);
  mesh(ringGeo, matHandle, cordG);
  cordG.add(pullHand(matSkin, matSleeve));
  launcher.add(cordG);

  // ───────────── 힘·회전 화살표 ─────────────
  const matPull = paint(0x7a4fd0, { roughness: 0.4 });
  const pullArrow = named(new THREE.Group(), 'pullArrow');
  const paGeo = lathe([[0, 0], [0.018, 0], [0.018, 0.17], [0.048, 0.17], [0, 0.27]], 24);
  paGeo.rotateZ(-Math.PI / 2);
  mesh(paGeo, matPull, pullArrow);
  setMM(pullArrow, { kind: 'arrow' });
  launcher.add(pullArrow);

  const matTurn = paint(0x2f9e6b, { roughness: 0.4 });
  const turnArrow = named(new THREE.Group(), 'turnArrow');
  for (const a0 of [200, 20]) {
    const tg = new THREE.TorusGeometry(0.355, 0.011, 10, 40, 100 * DEG);
    tg.rotateZ(a0 * DEG);
    tg.rotateX(-Math.PI / 2);
    mesh(tg, matTurn, turnArrow);
    const a1 = (a0 + 100) * DEG;
    const head = new THREE.ConeGeometry(0.036, 0.09, 18);
    const m = mesh(head, matTurn, turnArrow);
    m.position.set(0.355 * Math.cos(a1), 0, -0.355 * Math.sin(a1));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a1), 0, -Math.cos(a1)));
  }
  setMM(turnArrow, { kind: 'arrow' });
  g.add(turnArrow);

  // ───────────── 지시선 끝(부품 겉면의 보이지 않는 작은 표식) ─────────────
  const point = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
    const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const tTop = point(g, 0, 0, 0); // 매 프레임: 팽이 앞 테두리(돌지 않는 점)
  // 줄 표는 발사기 바로 오른쪽(당기는 동안에도 늘 줄이 지나는 자리)
  const tCord = point(launcher, 0.36, 0.532, 0.14);
  const tCordNear = point(launcher, 0.37, 0.533, 0.14);
  const tHandle = point(cordG, 0.5, 0.385, 0.162);
  const tBody = point(shell, -0.2, 0.52, 0.222);
  const tGear = point(launcher, -0.02, 0.538, -0.088);
  const tHook = point(launcher, -0.1, 0.362, 0.133);
  const tDish = point(g, CX + 0.45, 0.31, 0.68);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    off: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '발사기', target: tBody, k: 0.56, off: [0.02, 0.52, 0] },
    { st: 0, text: '줄', target: tCord, k: 0.56, off: [0.06, 0.4, 0] },
    { st: 0, text: '손잡이', target: tHandle, k: 0.56, off: [0.02, -0.3, 0.1] },
    { st: 0, text: '팽이', target: tTop, k: 0.56, off: [-0.74, -0.16, 0.2] },
    { st: 0, text: '팽이판', target: tDish, k: 0.56, off: [0.45, -0.02, 0.2] },
    { st: 1, text: '줄', target: tCordNear, k: 0.36, off: [0.14, 0.1, -0.24] },
    { st: 1, text: '작은 기어', target: tGear, k: 0.36, off: [0.34, 0.2, -0.12] },
    { st: 2, text: '갈고리', target: tHook, k: 0.34, off: [-0.34, 0.03, 0.2] },
    { st: 2, text: '팽이', target: tTop, k: 0.34, off: [0.34, -0.02, 0.2] }
  ];
  const wraps = TAGS.map((td) => {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    w.add(leaderTo(tag(td.text, new THREE.Vector3()), td.target));
    w.scale.set(td.k, td.k, 1);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  const pose = K.poseInit();
  let tm = 0;
  let stage = 0;
  let manual = false;
  let pullV = 0;
  let clk = 0; // 조작 중 시계
  let relAt: number | null = null; // 줄이 빠진 때(clk)
  let dockAt: number | null = null; // 다시 걸기 시작한 때(clk)
  const follow: [number, number, number] = [0, 0, 0];
  const TAU_LAND = K.T_LAND - K.T_REL;
  const DOCK_LEN = K.T_UP - K.T_LOAD1;

  const manualPose = (): void => {
    const x = (pullV / 100) * K.X_END;
    if (relAt === null && x > K.X_REL) relAt = clk;
    if (relAt === null) {
      K.pose197(pose, 0, tiltRest);
      pose.x = x;
      pose.pinion = x / K.RP;
      pose.spin = pose.pinion;
      pose.phase = x > 0 ? '당기는 중' : '기다림';
      return;
    }
    const tau = clk - relAt;
    if (dockAt === null && pullV === 0 && tau >= TAU_LAND + K.D_SPIN) dockAt = clk;
    if (dockAt !== null) {
      const s = clk - dockAt;
      if (s >= DOCK_LEN) {
        relAt = null;
        dockAt = null;
        manualPose();
        return;
      }
      K.dockPose(pose, s, tiltRest);
      if (s < 0.3) {
        pose.x *= s / 0.3;
        pose.pinion = pose.x / K.RP + K.COAST;
      }
      return;
    }
    // 줄이 빠진 뒤: 자동 시연과 같은 식을 조작 시계로
    K.pose197(pose, K.T_REL + Math.min(tau, K.T_LOAD0 - K.T_REL - 0.001), tiltRest);
    if (x < K.X_REL) pose.pinion = x / K.RP + K.COAST;
    pose.x = x;
    if (tau >= TAU_LAND + K.D_SPIN) pose.phase = '기다림';
  };

  const qx = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0);
  const AY = new THREE.Vector3(0, 1, 0);
  const vt = new THREE.Vector3();

  const apply = (): void => {
    if (manual) manualPose();
    else K.pose197(pose, tm, tiltRest);
    launcher.position.set(CX + pose.lx, YF + pose.ly, pose.lz);
    launcher.quaternion.setFromAxisAngle(AX, pose.lTilt);
    gearG.rotation.y = pose.pinion;
    cordG.position.x = pose.x;
    topG.position.set(CX + pose.tx, YF + pose.ty, pose.tz);
    qa.setFromAxisAngle(AY, pose.azim);
    qx.setFromAxisAngle(AX, pose.tilt);
    qb.setFromAxisAngle(AY, pose.spin - pose.azim);
    topG.quaternion.copy(qa).multiply(qx).multiply(qb);

    const auto = ((tm % K.T) + K.T) % K.T;
    const pulling = pose.hooked && pose.x < K.X_REL && (manual ? pose.x > 0 : auto > K.T_PULL - 0.55 && auto < K.T_REL);
    pullArrow.visible = pulling;
    pullArrow.position.set(pose.x + 0.78, 0.76, 0.132); // 당기는 손 바로 위
    turnArrow.visible = pose.w > 3;
    turnArrow.position.set(CX + pose.tx, YF + pose.ty + 0.14, pose.tz);
    lid.visible = stage !== 1;

    // 팽이 지시선 끝: 앞쪽 테두리(돌아도 제자리)
    tTop.position.set(CX + pose.tx + 0.14, YF + pose.ty + 0.175, pose.tz + 0.2);
    g.updateMatrixWorld(true);
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      // 줄이 빠져나간 뒤에는 '줄'·'손잡이' 표가 화면 밖으로 따라가지 않게 붙잡는다
      td.target.getWorldPosition(vt);
      w.position.set(Math.min(vt.x + td.off[0], 1.35), vt.y + td.off[1], vt.z + td.off[2]);
      // 발사기를 기울여 내려 걸 때는 갈고리가 몸통 뒤에 가려 보이지 않는다
      w.visible = td.st === stage && !(td.target === tHook && pose.lTilt > 0.12);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const PRINCIPLE = [
    '줄을 휙 당기면 팽이가 빨리 돌다가 떨어져 혼자 돌아요.',
    '줄 이빨이 작은 기어를 돌려요. 기어 아래 갈고리가 팽이를 함께 돌려요.',
    '줄이 빠지면 팽이가 갈고리를 벗어나 떨어지고, 관성으로 한참 돌아요.'
  ];
  const notes = (): MovementNote[] => [
    { label: '줄 나온 길이', value: `${Math.max(0, pose.x).toFixed(2)}칸` },
    { label: '팽이 각', value: `${Math.round(pose.spin / DEG)}°` },
    { label: '빠르기', value: `${Math.round(pose.w / DEG)}°/초` },
    { label: '단계', value: pose.phase },
    { label: '원리', value: PRINCIPLE[stage]! },
    { label: '메모', value: '보기 좋게 실제보다 훨씬 느리게 돌리고, 줄과 팽이판은 작게 그렸어요.' },
    { label: '메모', value: '발사기 속의 작은 용수철 장치는 그리지 않았어요.' },
    { label: '메모', value: '초록 화살표는 팽이가 도는 쪽, 보라 화살표는 손이 당기는 힘이에요.' }
  ];

  const VIEW0 = { pos: [CX - 1.5, 2.18, 2.92] as V3, target: [CX + 0.52, 0.62, -0.12] as V3 };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '줄을 휙 당기면 팽이가 빨리 돌다가 떨어져 혼자 돌아요.', view: VIEW0 },
      { id: 'gear', label: '줄과 기어', hint: '줄 이빨이 작은 기어를 돌려요. 기어 아래 갈고리가 팽이를 함께 돌려요.', view: { pos: [CX + 0.12, 2.44, 0.68], target: [CX + 0.02, 1.14, 0.02] } },
      { id: 'spin', label: '팽이', hint: '줄이 빠지면 팽이가 갈고리를 벗어나 떨어지고, 관성으로 한참 돌아요.', view: { pos: [CX + 0.76, 1.5, 2.8], target: [CX + 0.18, 0.7, 0] } }
    ],
    setStage,
    controls: [{ id: 'pull', label: '당김', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '놓음', values: { pull: 0 } },
      { label: '완전히', values: { pull: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull') return;
      if (!manual) {
        manual = true;
        const p = ((tm % K.T) + K.T) % K.T;
        relAt = null;
        dockAt = null;
        if (p >= K.T_REL && p < K.T_LOAD1) relAt = clk - (p - K.T_REL);
        else if (p >= K.T_LOAD1 && p < K.T_UP) {
          relAt = clk - (K.T_LOAD1 - K.T_REL);
          dockAt = clk - (p - K.T_LOAD1);
        }
      }
      pullV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      if (manual) {
        // 지금 자세에서 이어지는 시각으로
        if (dockAt !== null) tm = K.T_LOAD1 + (clk - dockAt);
        else if (relAt !== null) tm = K.T_REL + Math.min(clk - relAt, K.T_LOAD0 - K.T_REL);
        else tm = K.T_PULL + K.pullTime((pullV / 100) * K.X_END);
      }
      manual = false;
      pullV = 0;
      relAt = null;
      dockAt = null;
      apply();
    },
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 1) return null;
      follow[0] = pose.lx;
      follow[1] = pose.ly - K.DROP;
      follow[2] = pose.lz;
      return follow;
    },
    notes,
    update(dt: number, speed: number): void {
      if (manual) clk += dt * speed;
      else tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
