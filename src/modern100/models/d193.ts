// 193 땅 흔들림을 끊는 받침 — 적층 고무 받침 여섯 개 위의 3층 건물. 설계표 docs/modern100-sheets/193.md · 식 kit/k193.ts
// 땅(기초 + 옹벽)이 좌우로 흔들리면 받침의 고무 층이 비스듬히 밀려 늘어나고 건물은 1/4만 움직인다. 소리 없음.
// 좌표: x 좌우(흔들림), y 높이, z 보는 쪽. 겉모습·받침 확대는 가운데, 흔들림 비교는 받침 있는 건물을 오른쪽으로 옮기고
// 왼쪽에 받침 없는 건물을 세운다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k193';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const BX = [-0.4, 0, 0.4]; // 받침 x
const BZ = [-0.2, 0.2]; // 받침 z
const FL = 0.16; // 덮개판 반 너비
const HW = 0.58; // 건물 벽 반 너비
const HD = 0.32; // 건물 벽 반 깊이
const ISO_X = 0.7; // 흔들림 비교에서 받침 건물의 자리
const FIX_X = -0.96; // 받침 없는 건물의 자리

/** 모서리가 둥근 토막 */
function rbox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.008): THREE.BufferGeometry {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** (x, z) 윤곽을 y0~y1 로 밀어낸다. 윤곽의 둘째 값은 −z */
function prismY(shape: THREE.Shape, y0: number, y1: number, c = 0): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 36);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 원판(또는 뒤쪽 반원판). rIn > 0 이면 고리 */
function disc(r: number, y0: number, y1: number, half: boolean, rIn = 0): THREE.BufferGeometry {
  if (half) {
    const pts: V2[] = [];
    const n = 32;
    for (let i = 0; i <= n; i++) pts.push([r * Math.cos((Math.PI * i) / n), r * Math.sin((Math.PI * i) / n)]);
    if (rIn > 0) for (let i = n; i >= 0; i--) pts.push([rIn * Math.cos((Math.PI * i) / n), rIn * Math.sin((Math.PI * i) / n)]);
    return prismY(shapeFrom(pts), y0, y1);
  }
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  if (rIn > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, rIn, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return prismY(s, y0, y1);
}

/** 여러 자리에 같은 모양 */
function at(geo: THREE.BufferGeometry, places: [number, number][]): THREE.BufferGeometry {
  const list = places.map(([x, z]) => geo.clone().translate(x, 0, z));
  geo.dispose();
  return merge(list);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** 가운데에서 얼마나 밀려났는지 보이는 화살표(+x 로 만들고 반대쪽은 돌려 쓴다) */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.55);
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 16);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.036, 0.07, 20);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.035, 0, 0);
  const bar = mesh(barG, m);
  const head = mesh(headG, m);
  const dot = mesh(new THREE.SphereGeometry(0.022, 16, 10), m);
  grp.add(bar, head, dot);
  grp.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, bar, head };
}

function showArrow(a: Arrow, x0: number, offset: number, mag: number): void {
  const len = Math.abs(offset) * mag;
  a.head.visible = len > 0.04;
  a.bar.visible = len > 0.04;
  const l = Math.max(0.001, len - 0.07);
  a.bar.scale.x = l;
  a.head.position.x = Math.max(0, len - 0.07);
  a.grp.position.x = x0;
  a.grp.rotation.y = offset < 0 ? Math.PI : 0;
}

export default function buildD193(): ModernModel {
  const g = new THREE.Group();

  // ───────────── 재질 ─────────────
  const matConc = plastic(0xbfbdb6, { roughness: 0.85 });
  const matConcD = plastic(0x9d9b94, { roughness: 0.85 });
  const matSoil = plastic(0x8a6a4a, { roughness: 0.95 });
  const matGrass = plastic(0x6f9d4c, { roughness: 0.9 });
  const matRail = steel();
  const matRub = rubber({ color: 0x23262b, roughness: 0.7 });
  const matShim = plastic(0xe3e9f0, { roughness: 0.35, metalness: 0.3 });
  const matRubCut = rubber({ color: 0x59606b, roughness: 0.75 });
  const matFl = paint(0x2f6fb4, { roughness: 0.4, metalness: 0.35 });
  const matBolt = steel();
  const matWall = plastic(0xece4d2, { roughness: 0.75 });
  const matTrim = plastic(0xb4634a, { roughness: 0.7 });
  const matFrame = plastic(0xffffff, { roughness: 0.5 });
  const matGlass = paint(0x2d5f86, { roughness: 0.15, metalness: 0.4 });
  const matRoof = plastic(0x646c75, { roughness: 0.7 });
  const matDoor = plastic(0x6b4330, { roughness: 0.6 });

  // ───────────── 바닥판과 레일(고정) ─────────────
  // 흔들림 비교 단계에서는 건물이 둘이라 가로로 늘인다
  const stand = floorStand(2.44, 1.06);
  g.add(stand);
  const rails = named(mesh(at(rbox(-1.18, 1.18, 0.18, 0.21, -0.025, 0.025, 0.006), [[0, -0.26], [0, 0.26]]), matRail), 'rails');
  g.add(rails);

  // ───────────── 땅(기초 판 + 받침 기둥 + 옹벽 + 흙) — x 만 움직인다 ─────────────
  const groundG = named(new THREE.Group(), 'ground');
  g.add(groundG);
  groundG.add(named(mesh(rbox(-0.98, 0.98, 0.21, 0.29, -0.5, 0.42, 0.012), matConcD), 'groundMat'));
  const places: [number, number][] = [];
  for (const x of BX) for (const z of BZ) places.push([x, z]);
  groundG.add(named(mesh(at(rbox(-0.17, 0.17, 0.29, K.Y_PED, -0.17, 0.17, 0.01), places), matConc), 'pedestals'));
  groundG.add(
    named(
      mesh(
        merge([
          rbox(-0.87, -0.8, 0.29, K.Y_FLOOR, -0.43, 0.42),
          rbox(0.8, 0.87, 0.29, K.Y_FLOOR, -0.43, 0.42),
          rbox(-0.87, 0.87, 0.29, K.Y_FLOOR, -0.5, -0.43)
        ]),
        matConc
      ),
      'moatWall'
    )
  );
  groundG.add(named(mesh(merge([rbox(-0.98, -0.87, 0.29, K.Y_FLOOR - 0.025, -0.5, 0.42), rbox(0.87, 0.98, 0.29, K.Y_FLOOR - 0.025, -0.5, 0.42)]), matSoil), 'soil'));
  groundG.add(named(mesh(merge([rbox(-0.98, -0.87, K.Y_FLOOR - 0.025, K.Y_FLOOR, -0.5, 0.42), rbox(0.87, 0.98, K.Y_FLOOR - 0.025, K.Y_FLOOR, -0.5, 0.42)]), matGrass), 'grass'));

  // ───────────── 덮개판(아래 = 땅, 위 = 건물)과 볼트 ─────────────
  // 작은 볼트가 48개라 모따기 든 육각 기둥(면 수가 적은 것)으로 만든다
  const bolt = (): THREE.BufferGeometry =>
    prismY(shapeFrom([0, 1, 2, 3, 4, 5].map((i) => [0.0173 * Math.cos((i * Math.PI) / 3), 0.0173 * Math.sin((i * Math.PI) / 3)] as V2)), -0.007, 0.007, 0.002);
  const boltsAt = (list: [number, number][], y: number, down: boolean, halfOnly: boolean): THREE.BufferGeometry => {
    const b = bolt();
    if (down) b.rotateX(Math.PI);
    b.translate(0, y, 0);
    const pos: [number, number][] = [];
    for (const [x, z] of list) for (const dx of [-0.128, 0.128]) for (const dz of halfOnly ? [-0.128] : [-0.128, 0.128]) pos.push([x + dx, z + dz]);
    return at(b, pos);
  };
  const front: [number, number] = [0, BZ[1]!];
  const others = places.filter(([x, z]) => !(x === front[0] && z === front[1]));
  const plate = (y0: number, list: [number, number][]): THREE.BufferGeometry => at(rbox(-FL, FL, y0, y0 + K.H_FL, -FL, FL, 0.006), list);
  const halfPlate = (y0: number): THREE.BufferGeometry => rbox(front[0] - FL, front[0] + FL, y0, y0 + K.H_FL, front[1] - FL, front[1], 0.003);

  const lowFl = named(mesh(plate(K.Y_PED, others), matFl), 'flangeLow');
  const lowBolt = named(mesh(boltsAt(others, K.Y_RUB + 0.007, false, false), matBolt), 'boltLow');
  groundG.add(lowFl, lowBolt);
  const lowFull = named(new THREE.Group(), 'lowFull');
  lowFull.add(mesh(plate(K.Y_PED, [front]), matFl), mesh(boltsAt([front], K.Y_RUB + 0.007, false, false), matBolt));
  const lowHalf = named(new THREE.Group(), 'lowHalf');
  lowHalf.add(mesh(halfPlate(K.Y_PED), matFl), mesh(boltsAt([front], K.Y_RUB + 0.007, false, true), matBolt));
  groundG.add(lowFull, lowHalf);

  // ───────────── 고무 층과 속 철판(고무만 비스듬히 밀린다 — 행렬로) ─────────────
  const layerRoot = named(new THREE.Group(), 'iso');
  g.add(layerRoot);
  interface Layer {
    obj: THREE.Object3D;
    i: number;
    rub: boolean;
  }
  const layers: Layer[] = [];
  const cutFull: THREE.Object3D[] = [];
  const cutHalf: THREE.Object3D[] = [];
  const addLayer = (i: number, rub: boolean, name: string, parts: THREE.Mesh[], list: THREE.Object3D[] | null): void => {
    const grp = named(new THREE.Group(), name);
    grp.add(...parts);
    grp.matrixAutoUpdate = false;
    layerRoot.add(grp);
    layers.push({ obj: grp, i, rub });
    list?.push(grp);
  };
  // 고무 장은 바닥이 0 인 모양(행렬이 높이를 정한다), 철판은 제 높이에
  for (let i = 0; i < K.N_RUB; i++) {
    addLayer(i, true, `rubber${i}`, [mesh(at(disc(K.R_RUB, 0, K.H_RUB, false), others), matRub)], null);
    addLayer(i, true, `rubberF${i}`, [mesh(at(disc(K.R_RUB, 0, K.H_RUB, false), [front]), matRub)], cutFull);
    addLayer(i, true, `rubberH${i}`, [mesh(at(disc(K.R_RUB, 0, K.H_RUB, true), [front]), matRubCut)], cutHalf);
    if (i === K.N_RUB - 1) continue;
    const y0 = K.rubberY(i) + K.H_RUB;
    const y1 = y0 + K.H_SHIM;
    // 겉: 고무로 싼 옅은 골, 자른 것: 밝은 철판 + 바깥 고무 껍질
    addLayer(i, false, `shim${i}`, [mesh(at(disc(K.R_RUB - 0.003, y0, y1, false), others), matRub)], null);
    addLayer(i, false, `shimF${i}`, [mesh(at(disc(K.R_RUB - 0.003, y0, y1, false), [front]), matRub)], cutFull);
    addLayer(
      i,
      false,
      `shimH${i}`,
      [mesh(at(disc(K.R_SHIM, y0, y1, true), [front]), matShim), mesh(at(disc(K.R_RUB, y0, y1, true, K.R_SHIM), [front]), matRubCut)],
      cutHalf
    );
  }

  // ───────────── 건물 ─────────────
  const makeBuilding = (): THREE.Group => {
    const b = new THREE.Group();
    const Y0 = K.Y_FLOOR;
    const FH = 0.3;
    const walls: THREE.BufferGeometry[] = [rbox(-HW, HW, Y0, Y0 + 3 * FH, -HD, HD, 0.014)];
    const trims: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    const glass: THREE.BufferGeometry[] = [];
    for (let f = 1; f <= 2; f++) trims.push(rbox(-HW - 0.014, HW + 0.014, Y0 + f * FH - 0.016, Y0 + f * FH + 0.012, -HD - 0.014, HD + 0.014, 0.006));
    for (let f = 0; f < 3; f++) {
      const y0 = Y0 + f * FH + 0.075;
      const y1 = y0 + 0.155;
      for (const x of [-0.41, -0.14, 0.14, 0.41]) {
        if (f === 0 && Math.abs(x) < 0.2) continue;
        frames.push(rbox(x - 0.09, x + 0.09, y0 - 0.012, y1 + 0.012, HD - 0.01, HD + 0.012, 0.005));
        frames.push(rbox(x - 0.1, x + 0.1, y0 - 0.024, y0 - 0.006, HD - 0.01, HD + 0.028, 0.004));
        for (const sx of [-0.04, 0.04]) glass.push(rbox(x + sx - 0.034, x + sx + 0.034, y0, y1, HD, HD + 0.017, 0.003));
      }
      for (const s of [-1, 1]) {
        for (const z of [-0.14, 0.14]) {
          const sx = (a: number, c: number): [number, number] => (s > 0 ? [HW + a, HW + c] : [-HW - c, -HW - a]);
          frames.push(rbox(...sx(-0.01, 0.012), y0 - 0.012, y1 + 0.012, z - 0.078, z + 0.078, 0.005));
          glass.push(rbox(...sx(0, 0.017), y0, y1, z - 0.064, z + 0.064, 0.003));
        }
      }
    }
    // 현관(1층 가운데): 문 두 짝 + 차양
    const doors: THREE.BufferGeometry[] = [rbox(-0.12, -0.004, Y0, Y0 + 0.2, HD - 0.01, HD + 0.016), rbox(0.004, 0.12, Y0, Y0 + 0.2, HD - 0.01, HD + 0.016)];
    for (const x of [-0.05, 0.05]) glass.push(rbox(x - 0.032, x + 0.032, Y0 + 0.08, Y0 + 0.175, HD, HD + 0.021, 0.003));
    trims.push(rbox(-0.19, 0.19, Y0 + 0.215, Y0 + 0.24, HD - 0.01, HD + 0.075));
    const YT = Y0 + 3 * FH;
    trims.push(rbox(-HW - 0.022, HW + 0.022, YT - 0.01, YT + 0.04, -HD - 0.022, HD + 0.022, 0.008));
    const roof: THREE.BufferGeometry[] = [rbox(-0.3, 0.02, YT + 0.04, YT + 0.13, -0.2, 0.08, 0.01), rbox(-0.32, 0.04, YT + 0.12, YT + 0.145, -0.22, 0.1, 0.005)];
    for (const x of [0.22, 0.4]) roof.push(rbox(x - 0.06, x + 0.06, YT + 0.04, YT + 0.085, -0.12, 0.02, 0.01));
    // 옥상 난간
    const pw = shapeFrom([[-HW - 0.012, -HD - 0.012], [HW + 0.012, -HD - 0.012], [HW + 0.012, HD + 0.012], [-HW - 0.012, HD + 0.012]]);
    pw.holes.push(pathFrom([[-HW + 0.02, -HD + 0.02], [-HW + 0.02, HD - 0.02], [HW - 0.02, HD - 0.02], [HW - 0.02, -HD + 0.02]]));
    walls.push(prismY(pw, YT + 0.04, YT + 0.085, 0.004));
    b.add(
      mesh(merge(walls), matWall),
      mesh(merge(trims), matTrim),
      mesh(merge(frames), matFrame),
      mesh(merge(glass), matGlass),
      mesh(merge(doors), matDoor),
      mesh(merge(roof), matRoof)
    );
    return b;
  };

  // 받침 위 건물: 위 덮개판 + 밑판 + 건물
  const buildG = named(new THREE.Group(), 'building');
  g.add(buildG);
  buildG.add(named(mesh(rbox(-0.62, 0.62, K.Y_SLAB, K.Y_FLOOR, -0.37, 0.37, 0.01), matConc), 'baseSlab'));
  buildG.add(named(mesh(plate(K.Y_TOPFL, others), matFl), 'flangeTop'));
  buildG.add(named(mesh(boltsAt(others, K.Y_TOPFL - 0.007, true, false), matBolt), 'boltTop'));
  const topFull = named(new THREE.Group(), 'topFull');
  topFull.add(mesh(plate(K.Y_TOPFL, [front]), matFl), mesh(boltsAt([front], K.Y_TOPFL - 0.007, true, false), matBolt));
  const topHalf = named(new THREE.Group(), 'topHalf');
  topHalf.add(mesh(halfPlate(K.Y_TOPFL), matFl), mesh(boltsAt([front], K.Y_TOPFL - 0.007, true, true), matBolt));
  buildG.add(topFull, topHalf);
  const house = makeBuilding();
  house.name = 'house';
  buildG.add(house);

  // ───────────── 받침 없는 건물(흔들림 비교) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedSide');
  g.add(fixedG);
  const fixedBase = named(new THREE.Group(), 'fixedBase');
  fixedBase.add(mesh(rbox(-0.67, 0.67, 0.21, 0.29, -0.5, 0.42, 0.012), matConcD));
  // 보통 건물: 땅(흙 + 잔디)에 기초가 바로 묻혀 있다
  fixedBase.add(mesh(rbox(-0.66, 0.66, 0.29, K.Y_FLOOR - 0.025, -0.48, 0.4), matSoil));
  fixedBase.add(mesh(rbox(-0.66, 0.66, K.Y_FLOOR - 0.025, K.Y_FLOOR, -0.48, 0.4), matGrass));
  fixedBase.add(mesh(merge([-0.4, 0, 0.4].map((x) => rbox(x - 0.11, x + 0.11, 0.29, 0.39, 0.39, 0.41))), matConc));
  fixedBase.add(mesh(merge([-0.4, 0, 0.4].map((x) => rbox(x - 0.05, x + 0.05, 0.39, K.Y_FLOOR - 0.001, 0.39, 0.41))), matConc));
  const fixedHouse = makeBuilding();
  fixedHouse.name = 'fixedHouse';
  fixedHouse.matrixAutoUpdate = false;
  fixedG.add(fixedBase, fixedHouse);

  // ───────────── 화살표 ─────────────
  const aGround = makeArrow('quakeArrow', 0xf08c1e);
  aGround.grp.position.set(0, 0.25, 0.455);
  const aBuild = makeArrow('buildArrow', 0x2f7fd8);
  aBuild.grp.position.set(0, K.Y_ROOF + 0.16, 0);
  const aFixed = makeArrow('fixedArrow', 0xf08c1e);
  aFixed.grp.position.set(FIX_X, K.Y_ROOF + 0.16, 0);
  g.add(aGround.grp, aBuild.grp, aFixed.grp);

  // ───────────── 지시선 자리 ─────────────
  const tGround = tip('tipGround', groundG, -0.93, 0.47, 0.421);
  const tGround1 = tip('tipGround1', groundG, -0.56, 0.22, 0.421);
  const tGroundZ = tip('tipGroundZoom', groundG, -0.2, 0.25, 0.421);
  const tGap = tip('tipGap', groundG, 0.8, 0.6, 0.421);
  const tIso = tip('tipIso', layerRoot, -0.4, 0.47, BZ[1]! + K.R_RUB);
  const tRub = tip('tipRubber', layerRoot, 0, 0, BZ[1]!);
  const tShim = tip('tipShim', layerRoot, 0, 0, BZ[1]!);
  const tBuild = tip('tipBuild', buildG, -0.27, K.Y_FLOOR + 0.6, HD + 0.02);
  const tIsoB = tip('tipIsoBuild', buildG, 0.27, K.Y_ROOF - 0.12, HD + 0.03);
  const tFixB = tip('tipFixBuild', fixedG, -0.27, K.Y_ROOF - 0.12, HD + 0.03); // 자리 x 는 fixedG 안

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    k: number;
    pos: [number, number, number];
    tip: THREE.Object3D;
    /** 이름표가 따라 움직이는 것: 땅(g) · 받침 위 건물(b) */
    ride: 'g' | 'b';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '땅판', k: 0.6, pos: [-0.98, 0.98, 0.45], tip: tGround, ride: 'g' },
    { st: 0, text: '적층 받침', k: 0.6, pos: [-0.62, 0.12, 0.66], tip: tIso, ride: 'g' },
    { st: 0, text: '건물', k: 0.6, pos: [-0.86, 1.42, 0.35], tip: tBuild, ride: 'b' },
    { st: 0, text: '움직일 틈', k: 0.6, pos: [0.8, 1.0, 0.45], tip: tGap, ride: 'g' },
    { st: 1, text: '고무 층', k: 0.3, pos: [0.225, 0.495, 0.5], tip: tRub, ride: 'g' },
    { st: 1, text: '철판', k: 0.3, pos: [-0.2, 0.52, 0.5], tip: tShim, ride: 'g' },
    { st: 1, text: '땅판', k: 0.3, pos: [-0.2, 0.345, 0.5], tip: tGroundZ, ride: 'g' },
    { st: 2, text: '받침 없는 건물', k: 0.85, pos: [-1.2, 2.02, 0.4], tip: tFixB, ride: 'g' },
    { st: 2, text: '받침 있는 건물', k: 0.85, pos: [1.0, 2.02, 0.4], tip: tIsoB, ride: 'b' },
    { st: 2, text: '땅판', k: 0.8, pos: [0.0, 0.08, 0.75], tip: tGround1, ride: 'g' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((def) => {
    const w = new THREE.Group();
    w.name = `label_${def.st}_${def.text}`;
    w.add(leaderTo(tag(def.text, v3(0, 0, 0)), def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(...def.pos);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let quake = 50; // 진동 세기(0~100). 50 = 자동 시연(지진이 왔다가 잦아듦)
  let ampSm = K.A_STD;
  let manW = 0; // 0 = 자동, 1 = 고른 세기로 계속 흔듦
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const groundNow = (): number => {
    const env = K.envelope(tm) * (1 - manW) + manW;
    return ampSm * env * K.wave(tm);
  };

  const apply = (): void => {
    const gx = groundNow();
    const bx = K.buildOf(gx);
    const ox = stage === 2 ? ISO_X : 0;
    groundG.position.x = ox + gx;
    buildG.position.x = ox + bx;
    for (const l of layers) {
      if (l.rub) {
        const lo = K.shiftAt(l.i, gx, bx);
        const k = (K.shiftAt(l.i + 1, gx, bx) - lo) / K.H_RUB;
        l.obj.matrix.set(1, k, 0, ox + lo, 0, 1, 0, K.rubberY(l.i), 0, 0, 1, 0, 0, 0, 0, 1);
      } else {
        l.obj.matrix.makeTranslation(ox + K.shiftAt(l.i + 1, gx, bx), 0, 0);
      }
      l.obj.matrixWorldNeedsUpdate = true;
    }
    fixedG.position.x = FIX_X + gx;
    const lean = (K.LEAN * gx) / (K.Y_ROOF - K.Y_FLOOR);
    fixedHouse.matrix.set(1, lean, 0, -lean * K.Y_FLOOR, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    fixedHouse.matrixWorldNeedsUpdate = true;

    const two = stage === 2;
    const cut = stage === 1;
    fixedG.visible = two;
    aFixed.grp.visible = two;
    stand.scale.x = two ? 3.84 / 2.44 : 1;
    rails.scale.x = two ? 3.76 / 2.36 : 1;
    stand.position.x = rails.position.x = two ? -0.02 : 0;
    for (const o of cutFull) o.visible = !cut;
    for (const o of cutHalf) o.visible = cut;
    lowFull.visible = !cut;
    topFull.visible = !cut;
    lowHalf.visible = cut;
    topHalf.visible = cut;

    // 한 단계 안의 화살표는 모두 같은 배율(비교 단계는 화면 안에 들게 조금 짧게)
    const mag = two ? 2.6 : 3.5;
    showArrow(aGround, ox, gx, mag);
    showArrow(aBuild, ox, bx, mag);
    showArrow(aFixed, FIX_X, gx * (1 + K.LEAN), mag);

    // 받침 확대의 지시선: 자른 면의 고무 3번 장·철판 1번 장
    const s3 = (K.shiftAt(3, gx, bx) + K.shiftAt(4, gx, bx)) / 2;
    tRub.position.set(ox + s3 + 0.08, K.rubberY(3) + K.H_RUB / 2, BZ[1]! + 0.001);
    tShim.position.set(ox + K.shiftAt(2, gx, bx) - 0.08, K.rubberY(1) + K.H_RUB + K.H_SHIM / 2, BZ[1]! + 0.001);
    tIso.position.x = ox - 0.4 + K.shiftAt(3, gx, bx);
    tFixB.position.x = -0.27 + lean * (tFixB.position.y - K.Y_FLOOR);
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      wraps[i]!.visible = d.st === stage;
      wraps[i]!.position.x = d.pos[0] + (d.ride === 'g' ? gx : bx);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const PRINCIPLE = [
    '땅이 흔들려도 건물은 조금만 흔들려요.',
    '고무 층이 옆으로 휘어 땅의 움직임이 건물에 덜 전해져요.',
    '받침 없는 건물은 크게 휘청이고, 받침 위 건물은 조금만 움직여요.'
  ];

  const notes = (): MovementNote[] => {
    const gx = groundNow();
    const moving = ampSm * (K.envelope(tm) * (1 - manW) + manW) > 0.002;
    const out: MovementNote[] = [];
    out.push({ label: '땅 흔들림', value: `${gx.toFixed(2)}칸` });
    out.push({ label: '건물 흔들림', value: `${K.buildOf(gx).toFixed(3)}칸` });
    out.push({ label: '흔들림 감쇠', value: '75%' });
    out.push({ label: '단계', value: moving ? '진동 중' : '멈춤' });
    out.push({ label: '원리', value: PRINCIPLE[stage]! });
    out.push({ label: '메모', value: '흔들림이 1/4로 줄어드는 것은 모형에서 정한 값이에요. 실제는 지진과 건물에 따라 달라요.' });
    out.push({
      label: '메모',
      value:
        stage === 1
          ? '속을 보이려고 앞 가운데 받침을 반으로 잘랐어요. 밝은 줄이 철판, 짙은 부분이 고무예요.'
          : '받침은 크게, 고무와 철판은 적은 장수로 두껍게 그렸어요. 받침 없는 건물이 휘는 모습도 크게 그렸어요.'
    });
    out.push({ label: '메모', value: '화살표는 가운데에서 밀려난 거리예요. 모형의 땅은 레일 위에서 흔들려요.' });
    return out;
  };

  const VIEW0 = { pos: [0.85, 1.46, 2.84] as [number, number, number], target: [0, 0.86, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: PRINCIPLE[0]!, view: VIEW0 },
      { id: 'bearing', label: '받침 확대', hint: PRINCIPLE[1]!, view: { pos: [0.07, 0.57, 0.98], target: [0, 0.43, 0.2] } },
      { id: 'sway', label: '흔들림 비교', hint: PRINCIPLE[2]!, view: { pos: [0.16, 1.6, 4.85], target: [-0.04, 0.94, 0] } }
    ],
    setStage,
    controls: [{ id: 'quake', label: '진동', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '잔잔', values: { quake: 0 } },
      { label: '강진', values: { quake: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'quake') return;
      quake = K.clamp(v, 0, 100);
      if (stopped()) {
        ampSm = K.ampOf(quake);
        manW = quake === 50 ? 0 : 1;
      }
      apply();
    },
    resetControls(): void {
      quake = 50;
      if (stopped()) {
        ampSm = K.A_STD;
        manW = 0;
      }
      apply();
    },
    isManual: () => quake !== 50,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      const ks = 1 - Math.exp(-4 * Math.abs(dt));
      ampSm += (K.ampOf(quake) - ampSm) * ks;
      manW += ((quake === 50 ? 0 : 1) - manW) * ks;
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
