// 469 온도 차 회전 장치 — 찬물 속 나선 나사가 공기를 아래로 모아 관으로 보내고,
// 따뜻한 물 바닥에서 부푼 공기가 바퀴의 왼쪽 주머니를 밀어 올려 바퀴를 돌린다. 기어 둘 쌍이 바퀴와 나사를 잇는다.
// 설계표 docs/mm507-sheets/469.md · 키트 kit/k469.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { coneBevelGear } from '../kit/gear5';
import { setMM } from '../kit/mm';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, annularSector, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, steel, wood } from '../../models/materials';
import { K469, frame469, helicoid469, state469 } from '../kit/k469';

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
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y_AXIS = v(0, 1, 0);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** XY 다각형을 z0~z1 로 압출 */
function prismGeo(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), z1 - z0, 0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축 dir 방향 고리 지오메트리(세계 좌표) */
function ringGeo(c: THREE.Vector3, dir: THREE.Vector3, rIn: number, rOut: number, len: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, -len / 2, len / 2, 0.003), 40);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.clone().normalize()));
  g.translate(c.x, c.y, c.z);
  return g;
}

/** 물 표시: 앞 유리 바로 뒤의 얇은 색 판(두께 없는 판 — 안에 든 기구와 겹침 검사 대상이 아님) */
function waterPane(x0: number, x1: number, color: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(x1 - x0, 1.58 - 0.222);
  g.translate((x0 + x1) / 2, (0.222 + 1.58) / 2, 0.688);
  return mesh(g, clearGlass(color, 0.16));
}

/** 물 면: y 1.58 수평 판 */
function waterTop(x0: number, x1: number, color: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(x1 - x0, 0.688 + 0.178);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 1.58, (0.688 - 0.178) / 2);
  return mesh(g, clearGlass(color, 0.4));
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function translucent(m: THREE.Material, opacity: number): THREE.Material {
  m.transparent = true;
  (m as THREE.MeshStandardMaterial).opacity = opacity;
  (m as THREE.MeshStandardMaterial).depthWrite = false;
  return m;
}

/** 두 점 사이 화살표(원기둥 r 0.014 + 원뿔 r 0.04), 레이어 1 */
function flowArrow(a: THREE.Vector3, b: THREE.Vector3, name: string, color = 0x2f7fd8): THREE.Group {
  const g = new THREE.Group();
  const d = b.clone().sub(a);
  const L = d.length();
  const dir = d.clone().multiplyScalar(1 / L);
  const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
  const headL = 0.12;
  const mat = glow(color, 0.9);
  const shaft = mesh(new THREE.CylinderGeometry(0.014, 0.014, L - headL, 12), mat);
  shaft.position.copy(a).addScaledVector(dir, (L - headL) / 2);
  shaft.quaternion.copy(q);
  const head = mesh(new THREE.ConeGeometry(0.04, headL, 16), mat);
  head.position.copy(b).addScaledVector(dir, -headL / 2);
  head.quaternion.copy(q);
  g.add(shaft, head);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    o.castShadow = false;
  });
  setMM(g, { kind: 'arrow' });
  g.name = name;
  return g;
}

export default function buildM469(): MovementModel {
  const { W, J, EA, EB, NA } = K469;
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ───────── 물통 ─────────
  const cisternMat = (): THREE.Material => wood(0x8a6a48);
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.92, 0.02, 0.18, 0.22, -0.22, 0.72),
          boxGeo(-1.92, 0.02, 0.22, 1.62, -0.22, -0.18),
          boxGeo(-1.92, -1.88, 0.22, 1.62, -0.18, 0.69),
          boxGeo(-0.02, 0.02, 0.22, 1.62, -0.18, 0.69),
        ]),
        cisternMat()
      ),
      'cisternL'
    ),
    named(mesh(boxGeo(-1.92, 0.02, 0.22, 1.62, 0.69, 0.72), clearGlass(0xcfe8ff, 0.05)), 'cisternGlassL'),
    named(
      mesh(
        merge([
          boxGeo(0.235, 1.85, 0.18, 0.22, -0.22, 0.72),
          boxGeo(0.235, 1.85, 0.22, 1.62, -0.22, -0.18),
          boxGeo(0.235, 0.275, 0.22, 1.62, -0.18, 0.69),
          boxGeo(1.81, 1.85, 0.22, 1.62, -0.18, 0.69),
        ]),
        cisternMat()
      ),
      'cisternR'
    ),
    named(mesh(boxGeo(0.235, 1.85, 0.22, 1.62, 0.69, 0.72), clearGlass(0xffe6d0, 0.05)), 'cisternGlassR'),
    named(waterPane(-1.878, -0.022, 0x3a8fd8), 'coldWater'),
    named(waterPane(0.277, 1.808, 0xf08a4a), 'warmWater'),
    named(waterTop(-1.878, -0.022, 0x3a8fd8), 'coldWaterTop'),
    named(waterTop(0.277, 1.808, 0xf08a4a), 'warmWaterTop')
  );

  // 물 뒤를 막는 불투명 물빛 판(찬물 파랑 · 따뜻한 물 주황) — 나무 벽이 비쳐 탁해지지 않게
  for (const [x0, x1, c, n] of [
    [-1.879, -0.021, 0x7cc0f2, 'coldBack'],
    [0.276, 1.809, 0xf5a878, 'warmBack']
  ] as [number, number, number, string][]) {
    const m = named(mesh(boxGeo(x0, x1, 0.221, 1.579, -0.1795, -0.1765), paint(c)), n);
    m.castShadow = false;
    g.add(m);
  }

  // ───────── 나사(왼쪽) ─────────
  const casing = named(mesh(lathe(tubeProfile(0.15, 0.165, -1.66, -0.46), 56), clearGlass(0xd8ecff, 0.05)), 'screwCasing');
  casing.position.copy(J);
  casing.quaternion.setFromUnitVectors(Y_AXIS, EA);
  g.add(casing);
  const rimTop = named(mesh(lathe(tubeProfile(0.157, 0.185, -0.5, -0.455), 56), brass()), 'casingRimTop');
  rimTop.position.copy(J);
  rimTop.quaternion.copy(casing.quaternion);
  const rimBot = named(mesh(lathe(tubeProfile(0.157, 0.172, -1.665, -1.63), 56), brass()), 'casingRimBottom');
  rimBot.position.copy(J);
  rimBot.quaternion.copy(casing.quaternion);
  g.add(rimTop, rimBot);
  g.add(
    named(
      mesh(
        prismGeo(
          [
            [-0.66, 0.22],
            [-0.58, 0.22],
            [-0.58, 1.125],
            [-0.66, 1.015],
          ],
          0.38,
          0.52
        ),
        castIron()
      ),
      'casingLeg'
    )
  );

  // 나사 묶음: 고정 틀(J, 로컬 Z → e_A, 로컬 X → n_A) 안에서 screwGroup 이 자기 Z 둘레로 돈다
  const screwFrame = new THREE.Group();
  screwFrame.position.copy(J);
  screwFrame.quaternion.copy(frame469(EA, NA));
  const screwGroup = named(new THREE.Group(), 'screwGroup');
  screwFrame.add(screwGroup);
  g.add(screwFrame);
  {
    const sg = new THREE.CylinderGeometry(0.03, 0.03, 1.8, 24);
    sg.rotateX(Math.PI / 2);
    sg.translate(0, 0, -1.0);
    screwGroup.add(named(mesh(sg, steel()), 'screwShaft'));
    const fm = brass();
    fm.side = THREE.DoubleSide;
    screwGroup.add(named(mesh(helicoid469(0.028, 0.147, 0.22, -1.64, -0.5, 0.012), fm), 'screwFlight'));
    const gA = coneBevelGear(20, 0.02, Math.PI / 4, { face: 0.07, bore: 0.03 });
    gA.name = 'gearA';
    gA.position.set(0, 0, -0.2);
    gA.rotation.z = Math.PI;
    screwGroup.add(gA);
  }

  // 위 베어링·팔·기둥
  g.add(
    named(mesh(ringGeo(J.clone().addScaledVector(EA, -0.34), EA, 0.031, 0.065, 0.05), castIron()), 'screwBearingTop'),
    named(mesh(boxGeo(-0.345, -0.265, 1.75, 1.815, -0.17, 0.395), castIron()), 'screwArm'),
    named(mesh(boxGeo(-0.345, -0.265, 1.58, 1.815, -0.215, -0.16), castIron()), 'screwPost')
  );
  // 아래 받침대
  g.add(
    named(
      mesh(merge([boxGeo(-1.22, -1.14, 0.22, 0.535, 0.4, 0.5), ringGeo(J.clone().addScaledVector(EA, -1.83), EA, 0.031, 0.065, 0.06)]), castIron()),
      'footPedestal'
    )
  );

  // 나사 속 공기 주머니 여섯
  const pocketMat = translucent(glow(0xe8f6ff, 0.55), 0.75);
  const pocketQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(NA, v(0, 0, 1), EA));
  const pocketGroup = named(new THREE.Group(), 'airPockets');
  const pocketMeshes: THREE.Mesh[] = [];
  for (let j = 0; j < 6; j++) {
    const m = mesh(new THREE.SphereGeometry(1, 16, 12), pocketMat);
    m.castShadow = false;
    m.scale.set(0.045, 0.09, 0.065);
    m.quaternion.copy(pocketQ);
    m.name = `airPocket${j}`;
    pocketGroup.add(m);
    pocketMeshes.push(m);
  }
  g.add(pocketGroup);

  // ───────── 병 모양 통 ─────────
  const bellMat = (): THREE.Material => paint(0x4f7f5f);
  const bellPoly: V2[] = [
    [-1.8, 0.22],
    [-1.7, 0.22],
    [-1.7, 0.78],
    [-1.14, 0.78],
    [-1.14, 1.14],
    [-1.8, 1.14],
  ];
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.8, -1.77, 0.22, 1.1, 0.22, 0.66),
          prismGeo(
            [
              [-1.17, 0.875],
              [-1.14, 0.916],
              [-1.14, 1.1],
              [-1.17, 1.1],
            ],
            0.28,
            0.62
          ),
          boxGeo(-1.17, -1.14, 0.78, 1.1, 0.22, 0.28),
          boxGeo(-1.17, -1.14, 0.78, 1.1, 0.62, 0.66),
        ]),
        bellMat()
      ),
      'bellWalls'
    ),
    named(mesh(prismGeo(bellPoly, 0.2, 0.22), bellMat()), 'bellBack'),
    named(mesh(prismGeo(bellPoly, 0.66, 0.67), clearGlass(0xcfe8ff, 0.05)), 'bellGlass')
  );
  {
    // 지붕: (x, −z) 평면 사각 + 구멍, 두께 y 1.10 ~ 1.14
    const rs = shapeFrom([
      [-1.8, -0.66],
      [-1.14, -0.66],
      [-1.14, -0.22],
      [-1.8, -0.22],
    ]);
    rs.holes.push(circlePath(-1.465, -0.45, 0.075));
    const rg = extrude(rs, 0.04, 0);
    rg.rotateX(-Math.PI / 2);
    rg.translate(0, 1.12, 0);
    g.add(named(mesh(rg, bellMat()), 'bellRoof'));
    const ng = lathe(
      [
        [0.15, 1.14],
        [0.17, 1.14],
        [0.105, 1.26],
        [0.0855, 1.26],
        [0.15, 1.14],
      ],
      48
    );
    ng.translate(-1.465, 0, 0.45);
    g.add(named(mesh(ng, bellMat()), 'bellNeck'));
  }
  g.add(named(mesh(boxGeo(-1.768, -1.172, 0.84, 1.098, 0.222, 0.658), clearGlass(0xf4fbff, 0.5)), 'bellAir'));

  // ───────── 공기 관 ─────────
  {
    const pts = K469.TUBE;
    const cum: number[] = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
    const total = cum[cum.length - 1]!;
    class Poly extends THREE.Curve<THREE.Vector3> {
      constructor() {
        super();
      }
      override getPoint(u: number, target = new THREE.Vector3()): THREE.Vector3 {
        const s = u * total;
        let lo = 0;
        let hi = cum.length - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (cum[mid]! <= s) lo = mid;
          else hi = mid;
        }
        const seg = cum[hi]! - cum[lo]!;
        const k = seg > 1e-9 ? (s - cum[lo]!) / seg : 0;
        return target.copy(pts[lo]!).lerp(pts[hi]!, k);
      }
    }
    const curve = new Poly();
    const outer = new THREE.TubeGeometry(curve, 360, 0.085, 24, false);
    const inner = new THREE.TubeGeometry(curve, 360, 0.07, 24, false);
    g.add(named(mesh(merge([outer, inner]), clearGlass(0xd8ecff, 0.08)), 'airTube'));
  }
  {
    // 고리 다섯 — 한 메시로 합치면 상자가 관 전체를 덮어 이름표 검사가 헷갈리므로 낱개로(가운데 것이 먼저)
    const ringList: [THREE.Vector3, THREE.Vector3][] = [
      [v(0, 2.62, 0.45), v(1, 0, 0)],
      [v(-0.8, 2.62, 0.45), v(1, 0, 0)],
      [v(0.8, 2.62, 0.45), v(1, 0, 0)],
      [v(-1.465, 1.75, 0.45), v(0, 1, 0)],
      [v(1.48, 1.75, 0.45), v(0, 1, 0)],
    ];
    for (const [c, d] of ringList) g.add(named(mesh(ringGeo(c, d, 0.083, 0.108, 0.05), brass()), 'tubeRings'));
    g.add(named(mesh(boxGeo(-0.022, 0.022, 2.59, 2.65, -0.305, 0.35), castIron()), 'tubeHanger'));
  }

  // ───────── 방울 상자 ─────────
  g.add(
    named(
      mesh(
        merge([
          boxGeo(0.59, 1.05, 0.4, 0.43, -0.16, 0.6),
          boxGeo(0.59, 1.05, 0.43, 0.91, -0.16, -0.13),
          boxGeo(0.59, 0.62, 0.43, 0.91, -0.13, 0.57),
          boxGeo(1.02, 1.05, 0.43, 0.71, -0.13, 0.57),
          boxGeo(1.02, 1.05, 0.885, 0.91, -0.13, 0.57),
          boxGeo(1.02, 1.05, 0.71, 0.885, -0.13, 0.365),
          boxGeo(1.02, 1.05, 0.71, 0.885, 0.535, 0.57),
        ]),
        paint(0x4f7f5f)
      ),
      'bubbleBox'
    ),
    named(mesh(boxGeo(0.59, 1.05, 0.43, 0.91, 0.57, 0.6), clearGlass(0xcfe8ff, 0.05)), 'boxGlass'),
    named(mesh(merge([boxGeo(0.64, 0.7, 0.22, 0.4, 0.1, 0.3), boxGeo(0.94, 1.0, 0.22, 0.4, 0.1, 0.3)]), castIron()), 'boxLegs')
  );

  // ───────── 물레바퀴 ─────────
  const wheelGroup = named(new THREE.Group(), 'wheelGroup');
  wheelGroup.position.set(W.x, W.y, 0);
  g.add(wheelGroup);
  {
    const dg = new THREE.CylinderGeometry(0.47, 0.47, 0.02, 64);
    dg.rotateX(Math.PI / 2);
    dg.translate(0, 0, -0.115);
    wheelGroup.add(named(mesh(dg, paint(0x2f6db5)), 'wheelDisc'));
    const mg = new THREE.CylinderGeometry(0.3, 0.3, 0.271, 48);
    mg.rotateX(Math.PI / 2);
    mg.translate(0, 0, (-0.107 + 0.164) / 2);
    wheelGroup.add(named(mesh(mg, wood(0xb98a54)), 'wheelDrum'));

    const bg: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 12; k++) {
      const plate = boxGeo(0.298, 0.462, -0.007, 0.007, -0.107, 0.15);
      const rim = extrude(annularSector(0.448, 0.462, 0, 18 * DEG), 0.254, 0, 8);
      rim.translate(0, 0, (-0.106 + 0.148) / 2);
      const pair = merge([plate, rim]);
      pair.rotateZ(30 * DEG * k);
      bg.push(pair);
    }
    wheelGroup.add(named(mesh(merge(bg), paint(0xf2b619)), 'buckets'));
    wheelGroup.add(named(mesh(boxGeo(0.33, 0.43, -0.005, 0.005, 0.149, 0.154), paint(0xd8432f)), 'bucketMark'));

    const ax = new THREE.CylinderGeometry(0.035, 0.035, 0.64, 24);
    ax.rotateX(Math.PI / 2);
    ax.translate(0, 0, 0.08);
    wheelGroup.add(named(mesh(ax, steel()), 'wheelAxle'));

    const gW = coneBevelGear(24, 0.024, Math.atan2(0.288, 0.192), { face: 0.08, bore: 0.035 });
    gW.name = 'gearW';
    gW.position.set(0, 0, 0.258);
    gW.rotation.z = 1.5 * DEG;
    wheelGroup.add(gW);
  }
  // 주머니 공기 열둘(바퀴 로컬)
  const bAirMat = translucent(glow(0xffe9d8, 0.6), 0.8);
  const bAir: THREE.Mesh[] = [];
  const bAirGroup = named(new THREE.Group(), 'bucketAir');
  for (let k = 0; k < 12; k++) {
    const m = mesh(new THREE.SphereGeometry(1, 16, 12), bAirMat);
    m.castShadow = false;
    const a = (30 * k + 9) * DEG;
    m.position.set(0.372 * Math.cos(a), 0.372 * Math.sin(a), 0.02);
    m.rotation.z = a;
    m.name = `bucketAir${k}`;
    bAirGroup.add(m);
    bAir.push(m);
  }
  wheelGroup.add(bAirGroup);
  // 바퀴 축 베어링(고정)
  {
    const bgeo = lathe(tubeProfile(0.036, 0.09, -0.0235, 0.0235, 0.003), 40);
    bgeo.rotateX(Math.PI / 2);
    bgeo.translate(W.x, W.y, (-0.182 - 0.135) / 2);
    g.add(named(mesh(bgeo, castIron()), 'wheelBearing'));
  }

  // ───────── 이음 축 ─────────
  const crossFrame = new THREE.Group();
  crossFrame.position.copy(J);
  crossFrame.quaternion.copy(frame469(EB, EA));
  const crossGroup = named(new THREE.Group(), 'crossGroup');
  crossFrame.add(crossGroup);
  g.add(crossFrame);
  {
    const cg = new THREE.CylinderGeometry(0.03, 0.03, 0.86, 24);
    cg.rotateX(Math.PI / 2);
    cg.translate(0, 0, 0.53);
    crossGroup.add(named(mesh(cg, steel()), 'crossShaft'));
    const gB = coneBevelGear(20, 0.02, Math.PI / 4, { face: 0.07, bore: 0.03, driver: true });
    gB.name = 'gearB';
    gB.position.set(0, 0, 0.2);
    gB.rotation.set(Math.PI, 0, 9 * DEG);
    crossGroup.add(gB);
    const gP = coneBevelGear(16, 0.024, Math.atan2(0.192, 0.288), { face: 0.08, bore: 0.03, driver: true });
    gP.name = 'gearP';
    gP.position.set(0, 0, 0.832);
    crossGroup.add(gP);
  }
  g.add(
    named(
      mesh(
        merge([
          ringGeo(J.clone().addScaledVector(EB, 0.34), EB, 0.031, 0.065, 0.05),
          prismGeo(
            [
              [0.13, 0.18],
              [0.21, 0.18],
              [0.21, 1.767],
              [0.13, 1.825],
            ],
            0.4,
            0.5
          ),
        ]),
        castIron()
      ),
      'crossBearing1'
    ),
    named(
      mesh(
        merge([
          ringGeo(J.clone().addScaledVector(EB, 0.64), EB, 0.031, 0.065, 0.05),
          prismGeo(
            [
              [0.235, 1.62],
              [0.275, 1.62],
              [0.3, 1.6],
              [0.4, 1.585],
              [0.425, 1.611],
              [0.355, 1.661],
              [0.235, 1.661],
            ],
            0.4,
            0.5
          ),
        ]),
        castIron()
      ),
      'crossBearing2'
    )
  );

  // ───────── 공기 입자·나간 공기 ─────────
  const dotGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const coldMat = translucent(glow(0xe8f6ff, 0.7), 1);
  const warmMat = translucent(glow(0xffd0a0, 0.8), 1);
  coldMat.transparent = false;
  warmMat.transparent = true; // 찬 공기 점처럼 물보다 나중에
  const dotGroup = named(new THREE.Group(), 'airDots');
  const dotMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 48; i++) {
    const d = mesh(dotGeo, coldMat);
    d.castShadow = false;
    d.name = `airDot${i}`;
    dotGroup.add(d);
    dotMeshes.push(d);
  }
  setMM(dotGroup, { kind: 'flow' });
  g.add(dotGroup);
  const outGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const outMat = translucent(glow(0xb8b8b8, 0.5), 1);
  outMat.transparent = false;
  const outGroup = named(new THREE.Group(), 'outDots');
  const outMeshes: THREE.Mesh[] = [];
  for (let j = 0; j < 4; j++) {
    const d = mesh(outGeo, outMat);
    d.castShadow = false;
    d.name = `outDot${j}`;
    outGroup.add(d);
    outMeshes.push(d);
  }
  setMM(outGroup, { kind: 'flow' });
  g.add(outGroup);

  // 회전 화살표(바퀴, 시계) · 흐름 화살표
  const arrow = rotArrow(0.54, false);
  arrow.name = 'rotArrow';
  arrow.position.set(W.x, W.y, 0.665);
  g.add(arrow);
  g.add(
    flowArrow(J.clone().addScaledVector(EA, -0.75).addScaledVector(NA, 0.25).setZ(0.74), J.clone().addScaledVector(EA, -1.15).addScaledVector(NA, 0.25).setZ(0.74), 'flowScrew', 0xffffff),
    flowArrow(v(-0.45, 2.82, 0.45), v(-0.1, 2.82, 0.45), 'flowTube')
  );

  // ───────── 이름표 열 ─────────
  g.add(
    leaderTo(tag('공기 관', v(0.0, 3.0, 0.6)), 'tubeRings'),
    leaderTo(tag('찬물 수조', v(-2.0, 1.98, 0.7)), 'cisternL'),
    leaderTo(tag('나선 나사', v(-0.84, 2.36, 0.6)), 'screwFlight'),
    leaderTo(tag('맞물린 기어', v(0.38, 2.42, 0.6)), 'gearB'),
    leaderTo(tag('이음 축', v(0.86, 2.06, 0.6)), 'crossShaft'),
    leaderTo(tag('물레바퀴', v(2.1, 2.34, 0.6)), 'wheelAxle'),
    leaderTo(tag('따뜻한 물 수조', v(2.12, 1.95, 0.6)), 'cisternR'),
    leaderTo(tag('방울 상자', v(1.5, 0.25, 0.85)), 'bubbleBox'),
    leaderTo(tag('공기 모으는 통', v(-1.5, 0.28, 0.9)), 'bellWalls'),
    leaderTo(tag('나사 받침', v(-0.2, 0.36, 0.8)), 'footPedestal')
  );

  g.traverse((o) => {
    if (/^(cold|warm)(Water|Back)|^(bellAir|airPockets|bucketAir)$/.test(o.name)) setMM(o, { kind: 'flow' });
  });
  crispInWater(g, ['wheelGroup', 'screwGroup', 'crossGroup', 'bellWalls', 'bellRoof', 'bellNeck', 'bubbleBox', 'casingLeg', 'footPedestal', 'airPockets', 'airDots', 'outDots']);

  // ───────── 자세: t 하나에서 매번 다시 계산 ─────────
  const apply = (): void => {
    const s = state469(t);
    wheelGroup.rotation.z = s.wheel;
    screwGroup.rotation.z = s.shaft;
    crossGroup.rotation.z = s.shaft;
    for (let j = 0; j < 6; j++) {
      const p = s.pockets[j]!;
      const m = pocketMeshes[j]!;
      m.visible = p.visible;
      m.position.copy(J).addScaledVector(EA, -p.s).addScaledVector(NA, 0.088);
    }
    for (let i = 0; i < 48; i++) {
      const d = s.dots[i]!;
      const m = dotMeshes[i]!;
      m.position.set(d.x, d.y, d.z);
      m.material = d.warm ? warmMat : coldMat;
      m.scale.setScalar(d.size);
    }
    for (let k = 0; k < 12; k++) {
      const b = s.bucket[k]!;
      const m = bAir[k]!;
      if (b.e < 0.02) {
        m.visible = false;
      } else {
        m.visible = true;
        m.scale.set(0.052 * b.c * b.e, 0.048 * b.c * b.e, 0.105 * b.c * b.e);
      }
    }
    for (let j = 0; j < 4; j++) {
      const o = s.out[j]!;
      const m = outMeshes[j]!;
      m.position.set(o.x, o.y, o.z);
      m.scale.setScalar(Math.max(0.01, o.size));
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.0, 6.6], target: [0, 1.55, 0.3] },
    notes: () => [
      { label: '바퀴', value: ((0.8 * t) / (2 * Math.PI)).toFixed(2) + ' 바퀴(시계 방향)' },
      { label: '나사', value: ((1.2 * t) / (2 * Math.PI)).toFixed(2) + ' 바퀴(공기를 아래로)' },
      { label: '바퀴와 나사의 회전 비', value: '1 : 1.5(이 24 : 16, 20 : 20)' },
      { label: '공기', value: '찬물에서 모아 따뜻한 물에서 부풂' },
      {
        label: '메모',
        value: '나사를 물 올릴 때와 반대로 돌리면 날 사이의 공기가 아래로 끌려간다. 공기는 통에 모여 관을 지나 바퀴 밑으로 가고, 데워져 부푼 공기가 왼쪽 주머니를 밀어 올려 바퀴를 돌린다',
      },
      {
        label: '메모',
        value: '이 기계는 저절로 영원히 돌지 않는다. 두 물의 온도 차를 계속 만들어 주어야 하는데, 원문도 그 방법은 알 수 없다고 적었다. 모형은 생각한 대로 움직인다고 가정한 모습이다',
      },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
