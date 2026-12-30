// 156 채소 물기 털이(샐러드 스피너) — 손이 크랭크를 돌리면 큰 기어가 작은 기어를 물려 바구니를 3배 빨리 돌리고,
// 채소의 물방울이 바구니 홈에서 곧게 날아가 외통 벽을 타고 바닥에 모인다.
// 설계표 docs/modern100-sheets/156.md · 식은 kit/k156.ts. 자동 T = 9초, 조작 돌리기는 모든 단계에서 빠르기만 정한다.
// 1·2단계는 외통·뚜껑 앞쪽 한 조각을 잘라 낸다(잘린 면 살구색). 2단계는 기어 덮개, 3단계는 덮개와 뚜껑 앞쪽 반을 벗긴다. 소리 없음.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, meshAngle, rotArrow, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k156';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = K.DEG;
const CUT_FACE = 0xf2c79b;
const PURPLE = 0x7a4fd0;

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

/** 날아가는 방향 화살표(+x 를 향해 길이 len) */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const head = 0.065;
  const a = new THREE.CylinderGeometry(0.012, 0.012, len - head, 10).rotateZ(-Math.PI / 2).translate((len - head) / 2, 0, 0);
  const b = new THREE.ConeGeometry(0.032, head, 16).rotateZ(-Math.PI / 2).translate(len - head / 2, 0, 0);
  for (const geo of [a, b]) {
    const me = mesh(geo, m, grp);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** (r, y) 닫힌 단면(반시계)을 세계 각 [from, to](도)를 뺀 만큼 돌린 막힌 몸통. 재질 묶음 0 = 겉, 1 = 잘린 면 */
function cutRevolve(profile: V2[], from: number, to: number): THREE.BufferGeometry {
  const closed: V2[] = [...profile, profile[0]!];
  const len = 360 - (to - from);
  const body = lathe(closed, 96, (90 - from - 360) * DEG, len * DEG);
  const caps = [from, to].map((psi) => {
    const s = new THREE.ShapeGeometry(shapeFrom(profile));
    s.rotateY(-psi * DEG);
    return s;
  });
  const out = mergeGeometries([body.index ? body.toNonIndexed() : body, merge(caps)], true);
  if (!out) throw new Error('cutRevolve 병합 실패');
  return out;
}

/** 눕힌 판: 윤곽의 (x, y) → 세계 (x, −z), 두께는 y0~y1 */
function flatPlate(shape: THREE.Shape, y0: number, y1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 24);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

function arcPts(cr: number, cy: number, r: number, a0: number, a1: number, n: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([cr + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

// 바구니 치수
const BY0 = 0.36; // 바구니 아랫면
const BY1 = 1.0; // 바구니 윗면
const RO = K.BASKET_R;
const RI = RO - 0.024;

/** 바구니 벽: 말린 위 테·가운데 띠·둥근 아랫모서리(온 고리) + 세로 살 36. 살 사이가 물이 나가는 홈 */
function basketShell(): THREE.BufferGeometry {
  const ring = (profile: V2[]): THREE.BufferGeometry => lathe([...profile, profile[0]!], 96);
  const all: THREE.BufferGeometry[] = [
    ring([[RI, 0.955], [RO, 0.955], [RO + 0.016, 0.968], [RO + 0.018, 0.985], [RO + 0.006, BY1], [RI + 0.006, BY1], [RI, 0.99]]),
    ring([[RI + 0.002, 0.745], [RO + 0.003, 0.745], [RO + 0.003, 0.775], [RI + 0.002, 0.775]]),
    ring([...arcPts(RO - 0.11, BY0 + 0.11, 0.11, -90, 0, 10), [RO, 0.53], [RI, 0.53], ...arcPts(RO - 0.11, BY0 + 0.11, 0.086, 0, -90, 10)])
  ];
  const rib = flatPlate(shapeFrom([...arcPts(0, 0, RO, -1.6, 1.6, 3), ...arcPts(0, 0, RI, 1.6, -1.6, 3)]), 0.52, 0.96, 0.002);
  for (let k = 0; k < 36; k++) all.push(rib.clone().rotateY(-k * 10 * DEG));
  rib.dispose();
  return merge(all);
}

/** 바구니 바닥: 가운데 원판(아랫면에 받침 핀 자리) + 고리 둘 + 살 12(사이가 바닥 구멍) */
function basketFloor(): THREE.BufferGeometry {
  const y1 = BY0 + 0.024;
  const parts: THREE.BufferGeometry[] = [
    lathe([[0, y1 - 0.006], [0.034, y1 - 0.006], [0.034, BY0], [0.17, BY0], [0.18, BY0 + 0.008], [0.18, y1 - 0.006], [0.17, y1], [0, y1]], 48),
    lathe(tubeProfile(0.36, 0.41, BY0, y1, 0.005), 96),
    lathe(tubeProfile(RO - 0.13, RO - 0.095, BY0, y1, 0.005), 96)
  ];
  for (let k = 0; k < 12; k++) {
    const g = flatPlate(stadiumShape(0.17, 0, RO - 0.11, 0, 0.022), BY0 + 0.002, y1 - 0.002, 0.003);
    g.rotateY((k * 30 + 15) * DEG);
    parts.push(g);
  }
  return merge(parts);
}

/** 상추 잎: 길쭉하고 오목하며 가장자리가 꼬불꼬불. 가운데 잎맥이 살짝 솟는다. 로컬 x = 잎 길이, y = 위 */
function leafGeo(r: number, seed: number): THREE.BufferGeometry {
  const NR = 10;
  const NA = 64;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NR; i++) {
    const f = i / NR;
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * Math.PI * 2;
      const rr = r * f * (1 + 0.04 * f * f * Math.sin(11 * a + seed) + 0.09 * f * Math.sin(3 * a + 2 * seed));
      const x = rr * Math.cos(a);
      const z = 0.7 * rr * Math.sin(a);
      const rib = 0.11 * r * Math.max(0, 1 - Math.abs(z) / (0.13 * r)) * (1 - f);
      const y = 0.55 * r * (z / (0.7 * r)) ** 2 + 0.2 * r * f * f + 0.14 * r * f * f * f * Math.cos(9 * a + seed) + rib;
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j;
      const b = a + NA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** 잎 점이 바구니 안(벽·바닥·축대 밖)에 들도록 눌러 넣는다 */
function fitInBasket(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    let y = p.getY(i);
    const z = p.getZ(i);
    y = Math.max(BY0 + 0.028, y);
    const rmax = RI - 0.01 - Math.max(0, 0.5 - y) * 0.75;
    const rmin = 0.15;
    const r = Math.hypot(x, z);
    const f = r > rmax ? rmax / r : r < rmin && r > 1e-6 ? rmin / r : 1;
    p.setXYZ(i, x * f, y, z * f);
  }
  g.computeVertexNormals();
}

/** 마디를 잇는 둥근 막대(손가락·팔): 점마다 반지름이 달라진다 */
function limb(pts: Array<[number, number, number]>, radii: number[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const up = v3(0, 1, 0);
  for (let i = 0; i < pts.length; i++) {
    geos.push(new THREE.SphereGeometry(radii[i]!, 20, 14).translate(...pts[i]!));
    if (i === 0) continue;
    const a = v3(...pts[i - 1]!);
    const b = v3(...pts[i]!);
    const d = b.clone().sub(a);
    const cyl = new THREE.CylinderGeometry(radii[i]!, radii[i - 1]!, d.length(), 20, 1, true);
    cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    cyl.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    geos.push(cyl);
  }
  return merge(geos);
}

/** 손잡이 꼭지를 감아 쥔 오른손. 원점 = 꼭지 축의 아랫면. 팔은 뒤 오른쪽 위로 나간다 */
function makeHand(matSkin: THREE.Material, matSleeve: THREE.Material): THREE.Group {
  const h = named(new THREE.Group(), 'hand');
  const geos: THREE.BufferGeometry[] = [];
  // 각 ψ(도): 꼭지 축 둘레, x = cos, z = sin. 손바닥은 뒤 오른쪽(ψ −40°), 손가락은 오른쪽 앞을 지나 왼쪽까지 감는다
  const at = (psi: number, r: number, y: number): [number, number, number] => [r * Math.cos(psi * DEG), y, r * Math.sin(psi * DEG)];
  const rows = [0.162, 0.116, 0.07];
  rows.forEach((y, i) => {
    const end = i === 2 ? 150 : 175;
    geos.push(limb([at(-45, 0.122, y + 0.006), at(10, 0.11, y), at(65, 0.098, y - 0.004), at(120, 0.092, y - 0.008), at(end, 0.09, y - 0.01)], [0.031, 0.029, 0.027, 0.024, 0.021]));
  });
  // 집게손가락은 꼭지 머리 위를 덮는다
  geos.push(limb([at(-55, 0.125, 0.224), at(-5, 0.098, 0.252), at(70, 0.055, 0.262)], [0.033, 0.028, 0.022]));
  // 엄지: 뒤를 돌아 왼쪽으로
  geos.push(limb([at(-65, 0.135, 0.11), at(-120, 0.1, 0.12), at(-170, 0.092, 0.13)], [0.042, 0.032, 0.024]));
  // 손바닥 → 손목 → 팔뚝
  geos.push(limb([at(-40, 0.13, 0.17), [0.17, 0.17, -0.17], [0.27, 0.25, -0.27]], [0.05, 0.085, 0.072]));
  geos.push(limb([at(-55, 0.13, 0.09), [0.16, 0.14, -0.18], [0.27, 0.25, -0.27]], [0.045, 0.07, 0.072]));
  geos.push(limb([[0.27, 0.25, -0.27], [0.42, 0.37, -0.45]], [0.072, 0.085]));
  h.add(named(mesh(merge(geos), matSkin), 'handSkin'));
  h.add(named(mesh(limb([[0.4, 0.355, -0.43], [0.53, 0.46, -0.6]], [0.1, 0.11]), matSleeve), 'sleeve'));
  return h;
}

export default function buildD156(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.5, 2.3));

  // ───────────── 재질 ─────────────
  const matBowl = paint(0x4f93a6, { roughness: 0.22, metalness: 0 });
  const matLid = paint(0xeeebe3, { roughness: 0.35, metalness: 0 });
  const matCover = paint(0x3c6f80, { roughness: 0.3, metalness: 0 });
  const matCut = paint(CUT_FACE, { roughness: 0.7, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const matBasket = paint(0xf6f1de, { roughness: 0.4, metalness: 0 });
  matBasket.side = THREE.DoubleSide;
  const matDark = plastic(0x2a2f36, { roughness: 0.5 });
  const matGrip = rubber({ color: 0xd9662f, roughness: 0.7 });
  const matAxle = steel();
  const matFoot = rubber();
  const matWater = paint(0x2f7cc8, { roughness: 0.1, metalness: 0 });
  const matDrop = paint(0x6cc4ff, { roughness: 0.1, metalness: 0 });
  matDrop.emissive = new THREE.Color(0x1d6fb8);
  matDrop.emissiveIntensity = 0.55;
  const matVegA = paint(0x4f9e2f, { roughness: 0.6, metalness: 0 });
  const matVegB = paint(0x8cc63f, { roughness: 0.6, metalness: 0 });
  const matVegC = paint(0x35802a, { roughness: 0.6, metalness: 0 });
  // 뚜껑 그늘 속에서도 채소가 보이게 살짝 스스로 밝힌다
  for (const m of [matVegA, matVegB, matVegC]) {
    m.side = THREE.DoubleSide;
    m.emissive = m.color.clone();
    m.emissiveIntensity = 0.16;
  }
  const matSkin = rubber({ color: 0xd99c78, roughness: 0.8 });
  const matSleeve = paint(0x596274, { roughness: 0.85, metalness: 0 });

  const withCut = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(geo, [mat, matCut]), name);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // ───────────── 외통(고정): 고무 굽 + 바닥 접시 + 가운데 받침 핀 + 벽(앞 조각을 잘라 낸 두 벌) ─────────────
  g.add(named(mesh(lathe(tubeProfile(0.56, 0.7, 0.18, 0.212, 0.008), 72), matFoot), 'bowlFoot'));
  const baseProfile: V2[] = [[0, 0.21], ...arcPts(0.745, 0.31, 0.1, -90, 0, 12), [0.845, K.WALL_Y0], [0.815, K.WALL_Y0], ...arcPts(0.755, 0.315, 0.06, 0, -90, 8), [0, 0.255]];
  g.add(named(mesh(lathe(baseProfile, 96), matBowl), 'bowlBottom'));
  g.add(named(mesh(lathe([[0, 0.255], [0.06, 0.255], [0.06, 0.29], [0.031, 0.3], [0.031, 0.37], [0.024, 0.377], [0, 0.377]], 32), matAxle), 'bowlPin'));
  const wallProfile: V2[] = [
    [0.815, K.WALL_Y0],
    [0.845, K.WALL_Y0],
    [0.875, 1.05],
    [0.888, 1.062],
    [0.888, 1.09],
    [0.876, K.WALL_Y1],
    [0.855, K.WALL_Y1],
    [0.845, 1.088]
  ];
  const bowlWall = withCut(cutRevolve(wallProfile, 48, 132), matBowl, 'bowlWall');
  const bowlWallWater = withCut(cutRevolve(wallProfile, 55, 125), matBowl, 'bowlWallCut');
  g.add(bowlWall, bowlWallWater);
  const pool = named(mesh(lathe([[0, 0], [0.754, 0], [0.8, 0.016], [0.81, 1], [0, 1]], 72), matWater), 'pool');
  pool.position.y = 0.255;
  g.add(pool);

  // ───────────── 뚜껑(고정): 바깥 고리(외통 테에 얹힘) + 기어 다리 + 기어 덮개 ─────────────
  const lidG = named(new THREE.Group(), 'lidG');
  g.add(lidG);
  const lidProfile: V2[] = [
    [0.892, 1.055],
    [0.912, 1.055],
    [0.915, 1.11],
    [0.885, 1.136],
    [0.78, 1.162],
    [0.66, 1.175],
    [0.545, 1.175],
    [0.545, 1.104],
    [0.58, 1.104],
    [0.58, 1.14],
    [0.72, 1.135],
    [0.8, 1.122],
    [0.84, K.WALL_Y1],
    [0.892, K.WALL_Y1]
  ];
  const lidRing = withCut(cutRevolve(lidProfile, 48, 132), matLid, 'lidRing');
  const lidRingWater = withCut(cutRevolve(lidProfile, 12, 168), matLid, 'lidRingCut');
  // 겉모습 단계의 뚜껑은 자르지 않은 온 고리(기어 덮개가 둘레 모두 얹혀 있다). 속은 외통의 잘린 앞쪽으로 본다
  const lidRingFull = named(mesh(lathe([...lidProfile, lidProfile[0]!], 96), matLid), 'lidRingFull');
  lidG.add(lidRing, lidRingWater, lidRingFull);
  {
    // 다리: 뚜껑 고리 안쪽에 걸친 판. 두 축 구멍(베어링)이 있다
    const s = roundedRect(-0.565, -0.07, 0.565, 0.07, 0.02);
    s.holes.push(circlePath(K.C[0], 0, 0.031), circlePath(0, 0, 0.025));
    const bridge = named(mesh(flatPlate(s, 1.104, 1.13, 0.005), matLid), 'lidBridge');
    const boss = named(
      mesh(merge([lathe(tubeProfile(0.025, 0.048, 1.085, 1.105, 0.003), 32), lathe(tubeProfile(0.031, 0.058, 1.085, 1.105, 0.003), 32).translate(K.C[0], 0, 0)]), matDark),
      'lidCollar'
    );
    // 기어 밑 와셔: 다리 윗면(1.13)에서 큰 기어 허브(1.137)·작은 기어(1.155) 아랫면까지
    const washers = named(
      mesh(merge([lathe(tubeProfile(0.023, 0.044, 1.13, 1.155, 0.003), 32), lathe(tubeProfile(0.03, 0.07, 1.13, 1.137, 0.001), 32).translate(K.C[0], 0, 0)]), matAxle),
      'washers'
    );
    lidG.add(bridge, boss, washers);
  }
  // 기어 덮개(속이 빈 둥근 뚜껑, 가운데에 크랭크 축 구멍). 1단계에만 덮여 있다
  // 크랭크 축(C)은 덮개 가운데가 아니므로 윗판에 따로 구멍을 낸다
  const coverGeo = ((): THREE.BufferGeometry => {
    const side = lathe([[0.545, 1.174], [0.585, 1.174], [0.578, 1.222], [0.55, 1.246], [0.545, 1.232], [0.545, 1.174]], 96);
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.55, 0, Math.PI * 2, false);
    s.holes.push(circlePath(K.C[0], 0, 0.036));
    return merge([side, flatPlate(s, 1.232, 1.262, 0.008)]);
  })();
  const cover = named(mesh(coverGeo, matCover), 'gearCover');
  lidG.add(cover);

  // ───────────── 손잡이 묶음(crankG — rotation.y 로 돈다, 중심 C) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(K.C[0], 0, K.C[1]);
  const gearBig = spurGear(30, K.MODULE, { width: 0.04, driver: true });
  gearBig.rotation.x = -Math.PI / 2;
  gearBig.position.y = 1.175;
  const axle = named(mesh(lathe([[0, 1.078], [0.028, 1.078], [0.028, 1.29], [0, 1.29]], 32), matAxle), 'axle');
  const armShape = shapeFrom([...arcPts(0, 0, 0.09, 90, 270, 20), ...arcPts(K.HANDLE_R, 0, 0.07, -90, 90, 20)]);
  const crankArm = named(mesh(flatPlate(armShape, 1.272, 1.318, 0.014), matDark), 'crankArm');
  const hubCap = named(mesh(lathe([[0, 1.318], [0.055, 1.318], [0.055, 1.33], [0.04, 1.344], [0, 1.348]], 32), matAxle), 'crankCap');
  const knob = named(
    mesh(lathe([[0, 1.318], [0.075, 1.318], [0.078, 1.335], [0.062, 1.36], [0.058, 1.43], [0.07, 1.48], [0.068, 1.51], [0.048, 1.528], [0, 1.532]], 48), matGrip),
    'knob'
  );
  knob.position.x = K.HANDLE_R;
  crankG.add(gearBig, axle, crankArm, hubCap, knob);
  g.add(crankG);
  const hand = makeHand(matSkin, matSleeve);
  g.add(hand);

  // ───────────── 바구니 묶음(basketG — rotation.y 로 큰 기어와 반대로 돈다, 중심 O) ─────────────
  const basketG = named(new THREE.Group(), 'basketG');
  const pinion = spurGear(10, K.MODULE, { width: 0.04, spokes: 0 });
  // 맞물림 위상: 눕힌 기어의 제자리 회전은 z 축(Euler XYZ). 부모 basketG 가 회전을 얹는다.
  pinion.rotation.set(-Math.PI / 2, 0, meshAngle([K.C[0], K.C[1]], 30, 0, [0, 0], 10));
  pinion.position.y = 1.175;
  // 축대: 바닥에서 솟아 위 끝의 육각 구멍에 뚜껑의 작은 기어 축이 끼워진다(뚜껑을 덮으면 물린다)
  const hubTube = named(
    mesh(lathe([[0, 0.384], [0.14, 0.384], [0.128, 0.42], [0.07, 0.55], [0.05, 0.98], [0.06, 1.035], [0.06, 1.07], [0.033, 1.07], [0.033, 1.032], [0, 1.032]], 48), matBasket),
    'hubTube'
  );
  const pinionShaft = named(mesh(lathe([[0, 1.068], [0.022, 1.068], [0.022, 1.2], [0.012, 1.21], [0, 1.21]], 24), matAxle), 'pinionShaft');
  const drive = named(mesh(hexPrism(0.052, 0.036, false, false), matAxle), 'drive');
  drive.position.y = 1.051;
  const basketWall = named(mesh(basketShell(), matBasket), 'basketWall');
  const basketBottom = named(mesh(basketFloor(), matBasket), 'basketBottom');
  basketG.add(pinion, hubTube, pinionShaft, drive, basketWall, basketBottom);

  // 상추: [자리 각(도), 반지름 자리, 높이, 잎 길이 반, 눕힘(바깥 들림), 비틀기]
  const vegSpec: Array<[number, number, number, number, number, number]> = [
    [5, 0.4, 0.39, 0.27, 0.05, 80], [75, 0.42, 0.39, 0.28, 0.05, 100], [145, 0.4, 0.39, 0.27, 0.08, 85], [215, 0.42, 0.39, 0.28, 0.05, 95], [290, 0.41, 0.39, 0.27, 0.1, 90],
    [40, 0.45, 0.47, 0.26, 0.55, 70], [112, 0.44, 0.46, 0.27, 0.6, 110], [180, 0.46, 0.48, 0.26, 0.5, 90], [252, 0.45, 0.47, 0.27, 0.65, 75], [325, 0.44, 0.46, 0.26, 0.55, 105],
    [15, 0.36, 0.55, 0.25, 0.25, 20], [95, 0.34, 0.57, 0.26, 0.3, -30], [165, 0.37, 0.56, 0.24, 0.2, 40], [235, 0.34, 0.58, 0.25, 0.35, -10], [305, 0.36, 0.56, 0.25, 0.25, 55],
    [58, 0.47, 0.6, 0.23, 0.85, 90], [200, 0.47, 0.61, 0.23, 0.8, 90], [345, 0.46, 0.6, 0.22, 0.8, 95]
  ];
  const beadGeo = new THREE.SphereGeometry(0.023, 12, 9);
  const beads: Array<{ m: THREE.Mesh; order: number }> = [];
  vegSpec.forEach(([psi, rr, y, r, tilt, twist], i) => {
    const geo = leafGeo(r, i * 1.7);
    const e = new THREE.Object3D();
    e.position.set(rr * Math.cos(psi * DEG), y, rr * Math.sin(psi * DEG));
    // 로컬 x = 잎 길이(twist 90° 면 둘레 방향), 바깥 가장자리를 들어 올린다
    e.rotation.set(0, -(psi + twist) * DEG, 0);
    e.rotateX(-tilt * (twist < 0 ? -1 : 1));
    e.updateMatrix();
    geo.applyMatrix4(e.matrix);
    fitInBasket(geo);
    const leaf = named(mesh(geo, [matVegA, matVegB, matVegC][i % 3]!), `veggie${i}`);
    leaf.receiveShadow = false;
    basketG.add(leaf);
    // 젖은 잎의 물방울(돌리면 차례로 털려 나간다)
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    const n = geo.getAttribute('normal') as THREE.BufferAttribute;
    for (let b = 0; b < 3; b++) {
      const vi = 65 * (5 + b * 2) + ((i * 13 + b * 23) % 64);
      const s = n.getY(vi) >= 0 ? 0.012 : -0.012;
      const bead = named(mesh(beadGeo, matDrop), `bead${i}_${b}`);
      bead.castShadow = false;
      bead.position.set(p.getX(vi) + s * n.getX(vi), p.getY(vi) + s * n.getY(vi), p.getZ(vi) + s * n.getZ(vi));
      basketG.add(bead);
      beads.push({ m: bead, order: ((i * 3 + b) * 23) % 54 / 54 });
    }
  });
  g.add(basketG);

  // ───────────── 날아가는 물방울(세계 좌표) ─────────────
  const dropGeo = new THREE.SphereGeometry(K.DROP_R, 16, 12);
  const drops: THREE.Mesh[] = [];
  // 날아온 곧은 길(홈 → 방울): +x 로 길이 1 인 가는 막대를 늘여 쓴다
  const trailGeo = new THREE.CylinderGeometry(0.015, 0.003, 1, 8);
  trailGeo.rotateZ(-Math.PI / 2);
  trailGeo.translate(0.5, 0, 0);
  const trails: THREE.Mesh[] = [];
  for (let k = 0; k < K.DROPS; k++) {
    const d = named(mesh(dropGeo, matDrop), `drop${k}`);
    d.castShadow = false;
    g.add(d);
    drops.push(d);
    const t = named(new THREE.Mesh(trailGeo, matDrop), `trail${k}`);
    t.userData.noAO = true;
    setMM(t, { kind: 'flow' });
    g.add(t);
    trails.push(t);
  }

  // ───────────── 화살표 ─────────────
  const rotA = rotArrow(0.17, false); // 손이 크랭크를 돌리는 방향(위에서 보아 시계 방향)
  rotA.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m !== undefined) {
      m.color.set(PURPLE);
      m.emissive.set(PURPLE);
    }
  });
  rotA.position.set(K.C[0], 1.362, K.C[1]);
  rotA.rotation.x = -Math.PI / 2;
  g.add(rotA);
  const flyWrap = named(new THREE.Group(), 'flyWrap'); // 날아가는 방울 앞에서 곧은 방향
  const flyA = makeArrow('flyArrow', 0x12348c, 0.13);
  flyA.position.x = K.DROP_R + 0.008;
  flyWrap.add(flyA);
  g.add(flyWrap);

  // ───────────── 지시선 끝 표식 ─────────────
  const onO = (r: number, psi: number, y: number): [number, number, number] => [r * Math.cos(psi * DEG), y, r * Math.sin(psi * DEG)];
  const tKnob = addTip('t_knob', crankG, K.HANDLE_R * 0.45, 1.32, 0.06);
  const tGearBig = addTip('t_gearBig', g, K.C[0] - 0.12, 1.197, 0.15);
  const tBridge = addTip('t_bridge', g, 0.36, 1.132, 0);
  const tPinion = addTip('t_pinion', g, 0.015, 1.197, 0.055);
  const tBasket = addTip('t_basket', g, ...onO(RO + 0.01, 105, 0.76));
  const tDrop = addTip('t_drop0', g, ...onO(0.8, 20, 0.6));
  const tHole = addTip('t_hole', g, ...onO(RO, 112, 0.66));
  const tBowl = addTip('t_bowl', g, ...onO(0.866, 35, 0.72));
  const tPool = addTip('t_pool', g, ...onO(0.78, 85, 0.3));

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '손잡이', target: tKnob, k: 0.55, x: -0.92, y: 1.62, z: 0.2 },
    { st: 0, text: '바구니', target: tBasket, k: 0.55, x: -1.02, y: 0.98, z: 0.55 },
    { st: 0, text: '외통', target: tBowl, k: 0.55, x: 1.06, y: 0.6, z: 0.5 },
    { st: 1, text: '손잡이', target: tKnob, k: 0.46, x: -0.82, y: 1.6, z: 0.1 },
    { st: 1, text: '큰 기어', target: tGearBig, k: 0.46, x: -0.86, y: 1.22, z: 0.6 },
    { st: 1, text: '작은 기어', target: tPinion, k: 0.46, x: 0.14, y: 1.12, z: 0.75 },
    { st: 1, text: '뚜껑 팔', target: tBridge, k: 0.46, x: 0.78, y: 1.42, z: 0.2 },
    { st: 2, text: '물방울', target: tDrop, k: 0.48, x: 1.02, y: 1.1, z: 0.45 },
    { st: 2, text: '바구니 구멍', target: tHole, k: 0.48, x: -0.98, y: 0.82, z: 0.8 },
    { st: 2, text: '모인 물', target: tPool, k: 0.48, x: 1.04, y: 0.36, z: 0.62 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let turn = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { u: number; dry: number; t0: number } | null = null;
  let curU = 0;
  let curDry = 0;
  let curThetaH = 0;
  let thetaBAcc = 0;
  let thetaHAcc = 0;
  let dryAcc = 0;
  let offB = 0;
  let offH = 0;

  const setCutStage = (): void => {
    const water = stage === 2;
    bowlWall.visible = !water;
    bowlWallWater.visible = water;
    lidRing.visible = stage === 1;
    lidRingFull.visible = stage === 0;
    lidRingWater.visible = water;
    cover.visible = stage === 0;
    hand.visible = stage !== 1; // 기어 단계: 손이 기어를 가리지 않게 뺀다
  };

  const blendU = (): number => {
    if (manual) return turn / 100;
    if (blend === null) return K.uAt(tm);
    const k = K.smooth((tm - blend.t0) / 0.6);
    return K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
  };

  const apply = (): void => {
    if (!manual && blend !== null && K.smooth((tm - blend.t0) / 0.6) >= 1) {
      offB = thetaBAcc - K.thetaB(tm);
      offH = thetaHAcc - K.thetaH(tm);
      blend = null;
    }
    const u = blendU();
    curU = u;
    const auto = !manual && blend === null;
    const thetaBShow = auto ? K.thetaB(tm) + offB : thetaBAcc;
    const thetaHShow = auto ? K.thetaH(tm) + offH : thetaHAcc;
    curThetaH = thetaHShow;
    let dry = manual ? dryAcc : K.dryAt(tm);
    if (!manual && blend !== null) dry += (blend.dry - dry) * (1 - K.smooth((tm - blend.t0) / 0.6));
    curDry = dry;

    crankG.rotation.y = -thetaHShow * DEG;
    basketG.rotation.y = thetaBShow * DEG;
    const psiH = thetaHShow * DEG; // 크랭크 팔의 세계 각(평면 x = cos, z = sin)
    hand.position.set(K.C[0] + K.HANDLE_R * Math.cos(psiH), 1.318, K.C[1] + K.HANDLE_R * Math.sin(psiH));

    pool.visible = dry > 0.02; // 털기 전에는 바닥이 비어 있다
    pool.scale.y = K.POOL_Y0 + (K.POOL_Y1 - K.POOL_Y0) * dry - 0.255;
    for (const b of beads) b.m.visible = b.order >= dry - 1e-6;

    // 날아가는 물방울: 자동은 빠를 때 나온 방울만(끝까지 날아가 벽을 타고 내려온다), 조작은 지금 빠르기로
    const dropTheta = auto ? K.thetaB(tm) : thetaBAcc;
    const cutFrom = stage === 2 ? 55 : 48;
    const cutTo = 180 - cutFrom;
    let best = -1;
    let bestScore = -9;
    let bestP: K.DropPose | null = null;
    let arrowScore = -9;
    let arrowP: K.DropPose | null = null;
    for (let k = 0; k < K.DROPS; k++) {
      const p = K.dropPose(k, dropTheta);
      const wet = auto ? K.wetAuto(p.thetaEmit) : u > K.WET_U && dry < 1;
      // 잘라 낸 쪽에는 벽이 없으므로, 벽을 타고 내려오는 방울은 그리지 않는다
      const noWall = !p.flying && K.mod(p.psi, 360) > cutFrom && K.mod(p.psi, 360) < cutTo;
      const d = drops[k]!;
      d.visible = wet && !noWall;
      d.position.set(p.x, p.y, p.z);
      d.rotation.y = -Math.atan2(p.dz, p.dx);
      d.scale.set(p.flying ? 1.4 : 1, p.flying ? 0.9 : 1.15, p.flying ? 0.9 : 0.8);
      if (!p.flying) d.rotation.y = -p.psi * DEG + Math.PI / 2;
      const tr = trails[k]!;
      const lam = Math.hypot(p.x - p.x0, p.z - p.z0);
      tr.visible = d.visible && p.flying && lam > 0.03;
      tr.position.set(p.x0, p.y, p.z0);
      tr.rotation.y = -Math.atan2(p.dz, p.dx);
      tr.scale.x = Math.max(0.001, lam);
      if (d.visible) {
        // 지시선을 달 방울: 오른쪽(벽이 남은 쪽)의 것
        const score = Math.cos(p.psi * DEG) + Math.sin(p.psi * DEG) * 0.3;
        if (score > bestScore) {
          bestScore = score;
          best = k;
          bestP = p;
        }
        // 방향 화살표: 잘라 낸 앞쪽에서 날고 있는 방울에만(벽 너머로 비쳐 보이지 않게)
        const front = Math.sin(p.psi * DEG) + Math.abs(p.dx);
        if (p.flying && Math.sin(p.psi * DEG) > 0.75 && front > arrowScore) {
          arrowScore = front;
          arrowP = p;
        }
      }
    }
    if (best >= 0 && bestP !== null) tDrop.position.set(bestP.x, bestP.y + K.DROP_R, bestP.z);
    flyWrap.visible = arrowP !== null;
    if (arrowP !== null) {
      flyWrap.position.set(arrowP.x, arrowP.y, arrowP.z);
      flyWrap.rotation.y = -Math.atan2(arrowP.dz, arrowP.dx);
    }

    rotA.visible = u > 0.02;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      wraps[i]!.visible = d.st === stage && !(d.target === tDrop && best < 0) && !(d.target === tPool && !pool.visible);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setCutStage();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 각', value: `${K.mod(curThetaH, 360).toFixed(0)}°` });
    out.push({ label: '바구니 빠르기', value: `${((K.WMAX * u) / 360).toFixed(2)} 회전/초` });
    out.push({ label: '잇수비', value: '1:3' });
    out.push({ label: '물방울', value: `${Math.round(K.dropG(u) * (curDry < 1 || !manual ? 100 : 0))}%` });
    const phase = manual ? (u > 0.02 ? '돌리는 중' : '멈춤') : u <= 0.02 ? '멈춤' : c < K.T_TOP ? '돌리는 중' : c < K.T_SLOW ? '최고 속도' : '감속';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이의 큰 기어가 작은 기어를 물려 바구니를 손보다 3배 빨리 돌려요.',
      '물방울은 곧게 가려고 해요. 그래서 바구니가 빨리 돌면 벽 구멍으로 빠져나가 곧게 날아가요.',
      '나간 물은 외통 벽을 타고 내려와 바닥에 모여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '속이 보이게 외통의 앞쪽을 잘라 냈어요. 기어 단계에서는 뚜껑 앞쪽과 기어 덮개와 손을, 물 단계에서는 기어 덮개와 뚜껑 앞쪽 반을 뺐어요.' });
    out.push({ label: '메모', value: '바구니 구멍은 세로 홈으로, 바닥 구멍은 큰 틈으로 간단히 그렸어요.' });
    out.push({ label: '메모', value: '물방울은 크고 느리게 그렸어요. 물방울은 구멍에서 나온 뒤 곧게 날아가요. 파란색은 물이에요.' });
    out.push({ label: '메모', value: '자동 화면이 처음으로 돌아갈 때는 모인 물을 버리고 새로 씻은 채소를 담은 거예요. 직접 오래 돌려 채소가 다 마르면 물방울이 더 나오지 않아요.' });
    out.push({ label: '메모', value: '돌리는 법은 손잡이·줄·펌프가 있는데 손잡이를 골랐어요. 모형은 기어가 늘 맞물려 있어 손이 늦추면 바구니도 같이 느려져요. 빠르기는 모형 값이에요.' });
    return out;
  };

  const VIEW0 = { pos: [0.5, 2.0, 2.85] as [number, number, number], target: [0, 0.8, 0.05] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 돌리면 바구니가 3배 빨리 돌아요. 물방울이 옆으로 곧게 날아가요.', view: VIEW0 },
      { id: 'gear', label: '기어', hint: '큰 기어 30니가 작은 기어 10니를 물면 바구니 축이 손보다 3배 빨라져요.', view: { pos: [0.1, 2.9, 1.7], target: [-0.1, 1.12, 0.05] } },
      { id: 'water', label: '물', hint: '바구니가 빨리 돌면 물방울은 곧게 가려다 구멍으로 빠져나가요. 외통 벽에 닿아 아래로 모여요.', view: { pos: [0.3, 3.1, 2.3], target: [0.02, 0.72, 0.08] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '돌리기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '멈춤', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '최고', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      if (!manual) {
        thetaBAcc = K.thetaB(tm) + offB;
        thetaHAcc = K.thetaH(tm) + offH;
        dryAcc = curDry;
        blend = null;
      }
      manual = true;
      turn = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        offB = thetaBAcc - K.thetaB(tm);
        offH = thetaHAcc - K.thetaH(tm);
        blend = null;
      } else {
        blend = { u: turn / 100, dry: dryAcc, t0: tm };
      }
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const dts = dt * speed;
      tm += dts;
      const u = blendU();
      thetaBAcc += K.WMAX * u * dts;
      thetaHAcc += (K.WMAX * u * dts) / K.RATIO;
      if (manual && u > K.WET_U) dryAcc = Math.min(1, dryAcc + (K.WMAX * u * dts) / (3 * (K.WET_TO - K.WET_FROM))); // 직접 돌릴 때는 3배 천천히 마른다(지켜볼 시간)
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
