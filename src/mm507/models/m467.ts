// 467 로버트슨의 수압 잭 — 램은 속 빈 받침 위에 서 있고 갈고리 달린 실린더가 그 위를 미끄러진다.
// 손잡이를 누르면 펌프가 받침의 물을 빨아 램 속 관을 지나 실린더 꼭대기로 밀어 넣어 실린더가 오르고,
// 엄지나사를 풀면 물이 받침으로 되돌아와 천천히 내려온다. 한 주기 24 초, 모든 값은 시간 t 만의 함수.
// 설계표 docs/mm507-sheets/467.md · 키트 kit/k467.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { K467, N_PRESS, N_RETURN, N_SUCTION, state467 } from '../kit/k467';
import { zExt, zRod } from '../kit/k336';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, threadedRod, type V2 } from '../../models/parts/geom';
import { brass, castIron, chrome, copper, darkSteel, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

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

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상자: 각 축의 최소·최대 */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

type Box = [number, number, number, number, number, number];
const boxes = (list: Box[]): THREE.BufferGeometry => merge(list.map((b) => boxGeo(...b)));

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 유리·물: 그림자를 던지지 않는다 */
function glassMesh(geo: THREE.BufferGeometry, color: number, opacity: number, name: string): THREE.Mesh {
  const m = mesh(geo, clearGlass(color, opacity));
  m.castShadow = false;
  m.name = name;
  return m;
}

/** 방향 화살표: 원점 = 가운데, +Y 방향. 아래는 그룹을 π 돌려서 */
function arrow467(len: number, rodR: number, coneR: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(0xd8362f, 0.85);
  const coneLen = Math.min(coneR * 2.2, len * 0.45);
  const rodLen = len - coneLen;
  const rod = mesh(new THREE.CylinderGeometry(rodR, rodR, rodLen, 16), mat);
  rod.position.y = -len / 2 + rodLen / 2;
  const cone = mesh(new THREE.ConeGeometry(coneR, coneLen, 24), mat);
  cone.position.y = len / 2 - coneLen / 2;
  rod.castShadow = false;
  cone.castShadow = false;
  grp.add(rod, cone);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildM467(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let cur = state467(0);
  g.add(displayStand());

  // ── 받침 뒤판·앞 유리·벽 ──
  const basePoly: V2[] = [
    [-0.95, 0.18],
    [0.36, 0.18],
    [0.36, 0.86],
    [-0.45, 0.86],
    [-0.45, 1.0],
    [-0.67, 1.0],
    [-0.67, 0.86],
    [-0.95, 0.86]
  ];
  g.add(named(mesh(zExt(shapeFrom(basePoly), -0.03, 0), paint(0xb9bfc7)), 'baseBack'));
  // 앞 유리는 벽 앞면(0.36)에 0.002 묻어 지글거림을 막는다
  g.add(glassMesh(zExt(shapeFrom(basePoly), 0.358, 0.37), 0xcfe8ff, 0.05, 'baseGlass'));

  g.add(
    named(
      mesh(
        boxes([
          [-0.95, 0.36, 0.18, 0.23, 0, 0.36],
          [-0.95, -0.9, 0.23, 0.81, 0, 0.36],
          [0.31, 0.36, 0.23, 0.81, 0, 0.36],
          [-0.95, -0.65, 0.81, 0.86, 0, 0.36],
          [-0.47, 0.0, 0.81, 0.86, 0, 0.36],
          [0.1, 0.36, 0.81, 0.86, 0, 0.36]
        ]),
        castIron()
      ),
      'baseWalls'
    )
  );

  // ── 펌프 ──
  g.add(
    named(
      mesh(
        boxes([
          [-0.73, -0.7, 0.5, 0.67, 0, 0.36],
          [-0.7, -0.65, 0.64, 0.67, 0, 0.36],
          [-0.65, -0.62, 0.64, 0.95, 0, 0.36],
          [-0.5, -0.47, 0.64, 0.95, 0, 0.36],
          [-0.47, -0.17, 0.64, 0.67, 0, 0.36],
          [-0.42, -0.39, 0.5, 0.52, 0, 0.36],
          [-0.42, -0.39, 0.6, 0.64, 0, 0.36],
          [-0.2, -0.17, 0.56, 0.64, 0, 0.36],
          [-0.17, 0.0, 0.56, 0.59, 0, 0.36]
        ]),
        castIron()
      ),
      'pumpWalls'
    )
  );
  g.add(
    named(
      mesh(
        boxes([
          [-0.73, -0.66, 0.47, 0.5, 0, 0.36],
          [-0.58, 0.0, 0.47, 0.5, 0, 0.36]
        ]),
        castIron()
      ),
      'pumpFloor'
    )
  );
  // 통 덮개: 직사각에 플런저 구멍, 두께 0.05 를 눕혀 y 0.95 ~ 1.00
  const glandShape = shapeFrom([
    [-0.65, 0],
    [-0.47, 0],
    [-0.47, 0.36],
    [-0.65, 0.36]
  ]);
  glandShape.holes.push(circlePath(-0.56, 0.18, 0.059));
  const glandGeo = extrude(glandShape, 0.05, 0);
  glandGeo.rotateX(Math.PI / 2);
  glandGeo.translate(0, 0.975, 0);
  g.add(named(mesh(glandGeo, brass()), 'pumpGland'));

  // ── 관 벽(구리) ──
  g.add(
    named(
      mesh(
        boxes([
          [0.0, 0.03, 0.23, 0.31, 0, 0.36],
          [0.0, 0.03, 0.35, 0.5, 0, 0.36],
          [0.0, 0.03, 0.56, 0.86, 0, 0.36],
          [0.07, 0.1, 0.23, 0.86, 0, 0.36],
          [0.03, 0.07, 0.23, 0.27, 0, 0.36]
        ]),
        copper()
      ),
      'pipeWalls'
    )
  );

  // ── 램(고정) ──
  g.add(
    named(
      mesh(
        boxes([
          [-0.1, 0.2, 0.86, 1.85, 0.02, 0.1],
          [-0.1, 0.03, 0.86, 1.85, 0.1, 0.34],
          [0.07, 0.2, 0.86, 1.85, 0.1, 0.34]
        ]),
        chrome()
      ),
      'ram'
    )
  );
  // 램 앞 유리: 램 앞면(0.340)에 0.002 묻음
  g.add(glassMesh(boxGeo(-0.1, 0.2, 0.86, 1.85, 0.338, 0.344), 0xcfe8ff, 0.05, 'ramGlass'));
  g.add(
    named(
      mesh(
        boxes([
          [-0.1015, -0.095, 1.74, 1.8, 0.03, 0.335],
          [0.195, 0.2015, 1.74, 1.8, 0.03, 0.335]
        ]),
        rubber({ color: 0x3b2a1e })
      ),
      'ramPacking'
    )
  );
  g.add(
    named(
      mesh(
        merge([
          zExt(
            shapeFrom([
              [-0.1, 0.86],
              [-0.16, 0.86],
              [-0.1, 0.9]
            ]),
            0.02,
            0.34
          ),
          zExt(
            shapeFrom([
              [0.2, 0.86],
              [0.26, 0.86],
              [0.2, 0.9]
            ]),
            0.02,
            0.34
          )
        ]),
        brass()
      ),
      'ramFoot'
    )
  );

  // ── 흡입 밸브(빨강, 자리판에 얹힘) · 압출 밸브(주황, 위 핀에 매달림) ──
  const suctionValve = new THREE.Group();
  suctionValve.name = 'suctionValve';
  suctionValve.position.set(-0.685, 0.509, 0);
  suctionValve.add(named(mesh(boxGeo(0, 0.13, -0.009, 0.006, 0.012, 0.348), paint(0xd8432f)), 'suctionFlap'));
  g.add(suctionValve);
  const suctionPin = mesh(zRod(0.008, -0.002, 0.362), steel());
  suctionPin.name = 'suctionPin';
  suctionPin.position.set(-0.685, 0.509, 0);
  g.add(suctionPin);

  const deliveryValve = new THREE.Group();
  deliveryValve.name = 'deliveryValve';
  deliveryValve.position.set(-0.382, 0.62, 0);
  deliveryValve.add(named(mesh(boxGeo(-0.008, 0.007, -0.112, 0, 0.012, 0.348), paint(0xe07b1f)), 'deliveryFlap'));
  g.add(deliveryValve);
  const deliveryPin = mesh(zRod(0.008, -0.002, 0.362), steel());
  deliveryPin.name = 'deliveryPin';
  deliveryPin.position.set(-0.382, 0.62, 0);
  g.add(deliveryPin);

  // ── 지레 받침 팔과 받침 핀 ──
  const armShape = shapeFrom([
    [-0.93, 0.6],
    [-0.78, 0.6],
    [-0.78, 0.86],
    [-0.895, 1.19],
    [-1.005, 1.19],
    [-0.97, 0.86]
  ]);
  armShape.holes.push(circlePath(K467.F[0], K467.F[1], 0.021));
  g.add(named(mesh(zExt(armShape, -0.055, -0.028), castIron()), 'fulcrumArm'));
  const fulcrumPin = mesh(zRod(0.02, -0.12, -0.025), steel());
  fulcrumPin.name = 'fulcrumPin';
  fulcrumPin.position.set(K467.F[0], K467.F[1], 0);
  g.add(fulcrumPin);

  // ── 지레(원점 = 받침점 F) ──
  const lever = new THREE.Group();
  lever.name = 'lever';
  lever.position.set(K467.F[0], K467.F[1], 0);
  const barShape = stadiumShape(0, 0, 1.8, 0, 0.032);
  barShape.holes.push(circlePath(0, 0, 0.021), circlePath(0.5, 0, 0.019));
  lever.add(named(mesh(zExt(barShape, -0.11, -0.065), paint(0x2f9e6b)), 'leverBar'));
  const handleGeo = lathe(rodProfile(0.04, 1.76, 2.25, 0, 0.02), 40);
  handleGeo.rotateZ(-Math.PI / 2);
  handleGeo.translate(0, 0, -0.0875);
  lever.add(named(mesh(handleGeo, wood(0xb07a3a)), 'handle'));
  const collarGeo = lathe(rodProfile(0.052, 1.74, 1.78), 40);
  collarGeo.rotateZ(-Math.PI / 2);
  collarGeo.translate(0, 0, -0.0875);
  lever.add(named(mesh(collarGeo, brass()), 'handleCollar'));
  const pinK = mesh(zRod(0.018, -0.12, -0.02), steel());
  pinK.name = 'pinK';
  pinK.position.set(K467.A, 0, 0);
  lever.add(pinK);
  g.add(lever);

  // ── 이음 고리(원점 = K) ──
  const pumpLink = new THREE.Group();
  pumpLink.name = 'pumpLink';
  const linkShape = stadiumShape(0, 0, 0, -K467.LK, 0.025);
  linkShape.holes.push(circlePath(0, 0, 0.019), circlePath(0, -K467.LK, 0.019));
  pumpLink.add(named(mesh(zExt(linkShape, -0.055, -0.025), steel()), 'linkBar'));
  g.add(pumpLink);

  // ── 플런저 묶음(원점 = 플런저 핀) ──
  const plungerGroup = new THREE.Group();
  plungerGroup.name = 'plungerGroup';
  const plungerGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.38, 48);
  plungerGeo.translate(0, -0.22, 0.18);
  plungerGroup.add(named(mesh(plungerGeo, chrome()), 'plunger'));
  plungerGroup.add(named(mesh(boxGeo(-0.04, 0.04, -0.035, 0.05, 0.12, 0.24), brass()), 'plungerHead'));
  plungerGroup.add(named(mesh(zRod(0.018, -0.058, 0.22), steel()), 'pinP'));
  g.add(plungerGroup);

  // ── 실린더 묶음(position.y = R) ──
  const cylinderGroup = new THREE.Group();
  cylinderGroup.name = 'cylinderGroup';
  cylinderGroup.add(
    named(
      mesh(
        boxes([
          [-0.21, -0.102, 0.92, 1.9, 0.018, 0.347],
          [0.202, 0.31, 0.92, 1.9, 0.018, 0.347]
        ]),
        paint(0x3b6ea5)
      ),
      'cylinderWalls'
    )
  );
  cylinderGroup.add(named(mesh(boxGeo(-0.21, 0.31, 0.92, 1.9, -0.02, 0.018), paint(0x9db4cc)), 'cylinderBack'));
  // 앞 유리는 벽 앞면(0.347)에 0.002 묻음
  cylinderGroup.add(glassMesh(boxGeo(-0.21, 0.31, 0.92, 1.9, 0.345, 0.36), 0xcfe8ff, 0.05, 'cylinderGlass'));
  const headPoly: V2[] = [
    [-0.21, 1.9],
    [0.31, 1.9],
    [0.31, 2.04],
    [0.42, 2.22],
    [0.43, 2.32],
    [0.24, 2.32],
    [0.17, 2.24],
    [0.05, 2.2],
    [-0.07, 2.24],
    [-0.14, 2.32],
    [-0.33, 2.32],
    [-0.32, 2.22],
    [-0.21, 2.04]
  ];
  cylinderGroup.add(named(mesh(zExt(shapeFrom(headPoly), -0.02, 0.36), paint(0x3b6ea5)), 'cylinderHead'));
  // 뒤 이: 뒷면을 머리 뒷면(−0.02)과 어긋나게 0.002 앞으로
  cylinderGroup.add(
    named(
      mesh(
        zExt(
          shapeFrom([
            [-0.04, 2.19],
            [0.14, 2.19],
            [0.1, 2.31],
            [0.0, 2.31]
          ]),
          -0.018,
          0.06
        ),
        paint(0x3b6ea5)
      ),
      'crownTooth'
    )
  );
  // 갈고리: 왼쪽 면을 실린더 오른벽(0.31)에 0.002 묻음
  const clawPts: V2[] = [
    [0.308, 0.92],
    [0.46, 0.92],
    [0.58, 0.95],
    [0.68, 1.02],
    [0.75, 1.11],
    [0.79, 1.21],
    [0.8, 1.36],
    [0.5, 1.36],
    [0.48, 1.34],
    [0.48, 1.28]
  ];
  for (let k = 1; k <= 6; k++) {
    const a = (-30 * k * Math.PI) / 180;
    clawPts.push([0.42 + 0.06 * Math.cos(a), 1.28 + 0.06 * Math.sin(a)]);
  }
  clawPts.push([0.36, 1.42], [0.308, 1.5]);
  cylinderGroup.add(named(mesh(zExt(shapeFrom(clawPts), 0.1, 0.26), paint(0xe0a32e)), 'claw'));
  g.add(cylinderGroup);

  // ── 엄지나사 묶음(position.x = −m) ──
  const screwGroup = new THREE.Group();
  screwGroup.name = 'screwGroup';
  screwGroup.add(named(mesh(boxGeo(-0.032, 0.028, 0.311, 0.349, 0.004, 0.356), brass()), 'needleTip'));
  const thumbScrew = new THREE.Group();
  thumbScrew.name = 'thumbScrew';
  thumbScrew.position.set(0, 0.33, 0.18);
  const rodGeo = lathe(rodProfile(0.014, -1.12, -0.03), 32);
  rodGeo.rotateZ(-Math.PI / 2);
  thumbScrew.add(mesh(rodGeo, steel()));
  const threadGeo = threadedRod({ rMajor: 0.022, depth: 0.006, pitch: 0.02, y0: -1.06, y1: -0.7, segs: 32, capTop: true });
  threadGeo.rotateZ(-Math.PI / 2);
  thumbScrew.add(named(mesh(threadGeo, steel()), 'screwThread'));
  thumbScrew.add(named(mesh(boxGeo(-1.16, -1.11, -0.09, 0.09, -0.015, 0.015), paint(0x7a2fb0)), 'thumbWing'));
  screwGroup.add(thumbScrew);
  g.add(screwGroup);
  g.add(named(mesh(boxGeo(-1.0, -0.89, 0.28, 0.38, 0.13, 0.23), brass()), 'screwNut'));

  // ── 경첩 기둥 · 경첩 핀 · 짐 들보 ──
  const hingeShape = (): THREE.Shape => {
    const s = shapeFrom([
      [1.75, 0.218],
      [1.91, 0.218],
      [1.91, 1.34],
      [1.87, 1.38],
      [1.79, 1.38],
      [1.75, 1.34]
    ]);
    s.holes.push(circlePath(K467.H[0], K467.H[1], 0.026));
    return s;
  };
  g.add(
    named(
      mesh(merge([zExt(hingeShape(), 0.06, 0.1), zExt(hingeShape(), 0.26, 0.3), boxGeo(1.7, 1.96, 0.18, 0.22, 0.02, 0.34)]), castIron()),
      'hingePost'
    )
  );
  const hingePin = mesh(zRod(0.025, 0.05, 0.31), steel());
  hingePin.name = 'hingePin';
  hingePin.position.set(K467.H[0], K467.H[1], 0);
  g.add(hingePin);

  const loadBeam = new THREE.Group();
  loadBeam.name = 'loadBeam';
  loadBeam.position.set(K467.H[0], K467.H[1], 0);
  const beamShape = shapeFrom([
    [-1.3, -0.04],
    [0.05, -0.04],
    [0.05, 0.06],
    [-1.3, 0.06]
  ]);
  beamShape.holes.push(circlePath(0, 0, 0.026));
  loadBeam.add(named(mesh(zExt(beamShape, 0.11, 0.25), wood(0x8a5a30)), 'beamBar'));
  // 짐은 들보 윗면(0.06)에 0.001 묻음
  loadBeam.add(named(mesh(boxGeo(-0.85, -0.35, 0.059, 0.46, 0.06, 0.3), darkSteel()), 'loadBlock'));
  loadBeam.add(named(mesh(boxGeo(-0.8, -0.4, 0.24, 0.28, 0.298, 0.304), paint(0xf2b619)), 'loadStripe'));
  g.add(loadBeam);

  // ── 물 + 입자: 한 묶음(kind fluid)으로 두어 입자가 물 안에 있어도 박힘으로 세지 않는다 ──
  const water = new THREE.Group();
  water.name = 'water';
  setMM(water, { kind: 'fluid' });
  g.add(water);
  // 받침 물: 펌프·관 벽을 파고들지 않게 왼쪽·오른쪽·펌프 위(수위 따라 높이가 변함)와 펌프 밑(고정)으로 나눔. 벽에서 0.002 뗌
  const baseWaterL = glassMesh(boxGeo(-0.898, -0.732, 0, 1, 0.003, 0.357), 0x2f8fe0, 0.5, 'baseWater');
  baseWaterL.position.y = 0.232;
  const baseWaterR = glassMesh(boxGeo(0.102, 0.308, 0, 1, 0.003, 0.357), 0x2f8fe0, 0.5, 'baseWater');
  baseWaterR.position.y = 0.232;
  const baseWaterU = glassMesh(boxGeo(-0.732, -0.034, 0.232, 0.468, 0.003, 0.357), 0x2f8fe0, 0.5, 'baseWater');
  const baseWaterS = glassMesh(boxGeo(-0.034, -0.002, 0.232, 0.468, 0.003, 0.357), 0x2f8fe0, 0.5, 'baseWater');
  // 펌프 위쪽 빈 곳 셋도 같은 수위로(아래 끝 높이가 저마다 다름)
  const overs: { m: THREE.Mesh; y0: number }[] = (
    [
      [-0.732, -0.652, 0.672],
      [-0.468, -0.168, 0.672],
      [-0.168, -0.002, 0.592]
    ] as [number, number, number][]
  ).map(([x0, x1, y0]) => {
    const m = glassMesh(boxGeo(x0, x1, 0, 1, 0.003, 0.357), 0x2f8fe0, 0.5, 'baseWater');
    m.position.y = y0;
    water.add(m);
    return { m, y0 };
  });
  water.add(baseWaterL, baseWaterR, baseWaterU, baseWaterS);
  // 덮개 밸브는 물과 한 묶음(물 속에서 여닫는 부품)
  water.add(suctionValve, deliveryValve);
  water.add(
    glassMesh(
      boxes([
        [-0.698, -0.422, 0.502, 0.638, 0.006, 0.354],
        [-0.388, -0.202, 0.502, 0.638, 0.006, 0.354],
        [-0.202, 0.03, 0.502, 0.558, 0.006, 0.354],
        [0.031, 0.069, 0.272, 0.86, 0.006, 0.354],
        [0.031, 0.069, 0.86, 1.85, 0.102, 0.338]
      ]),
      0x1272e8,
      0.6,
      'pressureWater'
    )
  );
  const barrelWater = glassMesh(boxGeo(-0.618, -0.502, 0, 1, 0.006, 0.354), 0x1272e8, 0.6, 'barrelWater');
  barrelWater.position.y = 0.638;
  water.add(barrelWater);
  const cylinderWater = glassMesh(boxGeo(-0.1, 0.2, 0, 1, 0.022, 0.345), 0x1272e8, 0.7, 'cylinderWater');
  cylinderWater.position.y = 1.852;
  water.add(cylinderWater);

  // ── 물 입자(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.016, 12, 10);
  const dotMat = glow(0xd8f2ff, 0.7);
  const makeDots = (n: number, name: string): THREE.Mesh[] => {
    const arr: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.name = name;
      m.castShadow = false;
      arr.push(m);
      water.add(m);
    }
    return arr;
  };
  const dotsSuction = makeDots(N_SUCTION, 'dotsSuction');
  const dotsPress = makeDots(N_PRESS, 'dotsPress');
  const dotsReturn = makeDots(N_RETURN, 'dotsReturn');

  // ── 화살표 ──
  const arrowHand = arrow467(0.24, 0.018, 0.05, 'arrowHand');
  const arrowLift = arrow467(0.3, 0.03, 0.08, 'arrowLift');
  g.add(arrowHand, arrowLift);

  // ── 이름표 열둘(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('머리 받침', v(-0.95, 2.55, 0.5)), 'cylinderHead'),
    leaderTo(tag('실린더', v(-1.05, 2.1, 0.5)), 'cylinderWalls'),
    leaderTo(tag('램', v(-1.62, 1.62, 0.5)), 'ram'),
    leaderTo(tag('지레 받침점', v(-1.75, 1.24, 0.5)), 'fulcrumPin'),
    leaderTo(tag('손잡이', v(1.55, 2.65, 0.5)), 'handle'),
    leaderTo(tag('짐', v(1.95, 2.1, 0.5)), 'loadBlock'),
    leaderTo(tag('갈고리', v(1.22, 1.06, 0.5)), 'claw'),
    leaderTo(tag('경첩', v(1.88, 0.55, 0.5)), 'hingePost'),
    leaderTo(tag('플런저', v(-1.75, 0.87, 0.5)), 'plunger'),
    leaderTo(tag('나사 밸브', v(-1.85, 0.52, 0.5)), 'thumbWing'),
    leaderTo(tag('램 속 관', v(0.92, 0.68, 0.5)), 'pipeWalls'),
    leaderTo(tag('속 빈 받침', v(0.86, 0.28, 0.5)), 'baseWalls')
  );

  water.traverse((o) => {
    if (/Water$|^dots/.test(o.name)) setMM(o, { kind: 'flow' });
  });
  crispInWater(g, ['suctionValve', 'deliveryValve', 'suctionPin', 'deliveryPin', 'screwGroup', 'plunger', 'dotsSuction', 'dotsPress', 'dotsReturn']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const setDots = (list: THREE.Mesh[], pts: { x: number; y: number; visible: boolean }[]): void => {
    list.forEach((m, i) => {
      const p = pts[i]!;
      m.visible = p.visible;
      m.position.set(p.x, p.y, 0.3);
    });
  };

  const apply = (): void => {
    const s = state467(t);
    cur = s;
    lever.rotation.z = s.theta;
    pumpLink.position.set(s.K[0], s.K[1], 0);
    pumpLink.rotation.z = Math.atan2(s.Yp - s.K[1], K467.XP - s.K[0]) + Math.PI / 2;
    plungerGroup.position.set(K467.XP, s.Yp, 0);
    cylinderGroup.position.y = s.R;
    screwGroup.position.x = -s.m;
    thumbScrew.rotation.x = (2 * Math.PI * s.m) / 0.02;
    suctionValve.rotation.z = s.phiS;
    deliveryValve.rotation.z = s.phiD;
    loadBeam.rotation.z = -s.alpha;

    baseWaterL.scale.y = Math.max(1e-4, s.Lw - 0.232);
    baseWaterR.scale.y = baseWaterL.scale.y;
    for (const o of overs) {
      o.m.visible = s.Lw > o.y0 + 0.002;
      o.m.scale.y = Math.max(1e-4, s.Lw - o.y0);
    }
    barrelWater.scale.y = Math.max(1e-4, s.pb + 0.001 - 0.638);
    // 윗면을 머리 밑면(1.90 + R)에 0.001 묻는다
    cylinderWater.scale.y = Math.max(1e-4, 1.901 + s.R - 1.852);

    setDots(dotsSuction, s.suction);
    setDots(dotsPress, s.press);
    setDots(dotsReturn, s.ret);

    arrowHand.position.set(s.tip[0] + 0.1, s.tip[1] + 0.02, 0.1);
    arrowHand.visible = Math.abs(s.dtheta) >= 0.05;
    arrowHand.rotation.z = s.dtheta < 0 ? Math.PI : 0;
    arrowLift.position.set(-0.45, 1.75 + s.R, 0.3);
    arrowLift.visible = Math.abs(s.dR) >= 0.003;
    arrowLift.rotation.z = s.dR < 0 ? Math.PI : 0;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.15, 1.85, 6.2], target: [0.15, 1.58, 0.15] },
    notes: () => [
      {
        label: '지금',
        value:
          cur.tc >= 18
            ? cur.m > 0.02
              ? '나사를 풀어 천천히 내림'
              : '나사를 돌리는 중'
            : cur.v < -0.02
              ? '누름 — 물을 실린더로'
              : cur.v > 0.02
                ? '들어 올림 — 물을 빨아들임'
                : '방향을 바꿈'
      },
      { label: '실린더가 오른 높이', value: cur.R.toFixed(3) },
      { label: '물의 힘 비', value: '6.25 : 1 (실린더와 플런저 지름 비의 제곱)' },
      { label: '지레의 힘 비', value: '4.5 : 1 (손잡이 2.25, 펌프 0.50)' },
      {
        label: '메모',
        value: '램은 받침에 붙어 있고 실린더가 움직인다. 손잡이를 누르면 주황 덮개가 열려 물이 램 속 관을 지나 실린더 꼭대기로 들어가고, 들어 올리면 빨간 덮개로 받침의 물을 빨아들인다'
      },
      {
        label: '메모',
        value: '관 맨 아래의 나사 밸브를 풀면 짐의 무게가 물을 받침으로 되밀어 내려온다. 적게 풀수록 천천히 내려온다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
