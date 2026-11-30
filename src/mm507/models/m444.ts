// 444 몽골피에의 수격 펌프 — 관 속에서 빨라진 물이 오른쪽 버림 밸브를 닫아 갑자기 막히면, 그 힘이 왼쪽 보냄 밸브를 열어
// 둥근 공기실로 물을 밀어 넣고, 눌린 공기가 물줄기를 고르게 밀어낸다. 열고 닫힘은 시간표가 아니라 관 속 물 빠르기 v(t)에서 정한다.
// 설계표 docs/mm507-sheets/444.md · 키트 kit/k444.ts. 모든 부품·물·공기·입자는 시간 t 만의 닫힌 식(주기 2 초).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import {
  DELIVER_PATH444,
  K444,
  PIPE_LEN444,
  WASTE_PATH444,
  boxGeo,
  cylX,
  cylY,
  D444,
  fillGeo444,
  frac444,
  jetH444,
  kd444,
  kw444,
  level444,
  pipePos444,
  plateXZ,
  poly444,
  polyZ,
  press444,
  tcOf444,
  v444,
  wallYZ
} from '../kit/k444';
import { brass, castIron, copper, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const { ZC } = K444;
const GLASS_BODY = 0xd9ecf5;
const WATER = 0x3a8fd8;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 세로 회전체(축 = (x, ·, ZC)) */
function latheAt(profile: V2[], x: number, material: THREE.Material, name: string, segs = 48): THREE.Mesh {
  const m = mesh(lathe(profile, segs), material);
  m.position.set(x, 0, ZC);
  m.name = name;
  return m;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 그려(불투명 그대로) 밸브·피스톤 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true || m.name.endsWith('Over') || m.children.some((k) => k.name === `${m.name}Over`)) return;
      const mat = m.material as THREE.Material;
      if (/dots|arrow/i.test(o.name)) {
        mat.transparent = true;
        m.renderOrder = 3;
        return;
      }
      // 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 나중에 겹쳐 그린다
      const over = mat.clone();
      over.transparent = true;
      const twin = new THREE.Mesh(m.geometry, over);
      twin.name = `${m.name}Over`;
      twin.receiveShadow = true;
      twin.renderOrder = 3;
      setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
      m.add(twin);
    });
  });
}

export default function buildM444(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const ram = named(new THREE.Group(), 'ramGroup');
  ram.position.set(0, 0, 0.06);
  g.add(ram);

  // ── 바깥 물통: 유리 벽 + 나무 바닥판 + 나무 테 ──
  const basin = named(new THREE.Group(), 'basin');
  const basinGlass = merge([
    boxGeo(-1.6, 1.3, 0.21, 1.2, -0.2, -0.17),
    boxGeo(-1.6, 1.3, 0.21, 1.2, 0.57, 0.6),
    boxGeo(-1.6, -1.57, 0.21, 1.2, -0.17, 0.57),
    boxGeo(1.27, 1.3, 0.5, 1.2, -0.17, 0.57),
    boxGeo(1.27, 1.3, 0.21, 0.5, -0.17, 0.08),
    boxGeo(1.27, 1.3, 0.21, 0.5, 0.32, 0.57)
  ]);
  basin.add(named(mesh(basinGlass, clearGlass(GLASS_BODY, 0.05)), 'basinGlass'));
  basin.add(named(mesh(boxGeo(-1.6, 1.3, 0.18, 0.21, -0.2, 0.6), wood(0xb08a5c)), 'basinBase'));
  const rimGeo = merge([
    boxGeo(-1.602, 1.302, 1.195, 1.23, -0.202, -0.152),
    boxGeo(-1.602, 1.302, 1.195, 1.23, 0.552, 0.602),
    boxGeo(-1.602, -1.552, 1.195, 1.23, -0.152, 0.552),
    boxGeo(1.252, 1.302, 1.195, 1.23, -0.152, 0.552)
  ]);
  basin.add(named(mesh(rimGeo, wood(0x7a5230)), 'basinRim'));
  // 물통 뒤 안쪽의 물빛 판(수위 0.95까지, 불투명)과 앞쪽 수면 선 — 앞을 흐리지 않고 물 높이를 보인다
  const basinBack = mesh(new THREE.PlaneGeometry(2.836, 0.738), paint(0x7dbbe6));
  basinBack.position.set(-0.15, 0.581, -0.166);
  basin.add(named(basinBack, 'basinBack'));
  basin.add(named(mesh(boxGeo(-1.569, 1.269, 0.943, 0.953, 0.56, 0.571), paint(0x1f7fd0)), 'basinWaterLine'));
  ram.add(basin);

  // ── 나가는 물길 ──
  const tailGeo = merge([
    boxGeo(1.298, 1.98, 0.18, 0.21, 0.05, 0.35),
    boxGeo(1.298, 1.98, 0.5, 0.53, 0.05, 0.35),
    boxGeo(1.298, 1.98, 0.21, 0.5, 0.05, 0.08),
    boxGeo(1.298, 1.98, 0.21, 0.5, 0.32, 0.35)
  ]);
  ram.add(named(mesh(tailGeo, clearGlass(GLASS_BODY, 0.08)), 'tailDuct'));
  ram.add(named(mesh(boxGeo(1.27, 1.98, 0.212, 0.498, 0.082, 0.318), glass(WATER, 0.55)), 'tailWater'));

  // ── 물 공급 통 · 통 기둥 · 물 붓는 물길 ──
  const headTank = named(new THREE.Group(), 'headTank');
  const tankGeo = merge([
    plateXZ(-1.8, -1.05, -0.1, 0.5, 2.0, 2.03, [[-1.35, ZC, 0.08]]),
    boxGeo(-1.8, -1.05, 2.03, 2.65, -0.1, -0.07),
    boxGeo(-1.8, -1.05, 2.03, 2.65, 0.47, 0.5),
    boxGeo(-1.8, -1.77, 2.03, 2.65, -0.07, 0.47),
    boxGeo(-1.08, -1.05, 2.03, 2.65, -0.07, 0.47)
  ]);
  headTank.add(named(mesh(tankGeo, clearGlass(GLASS_BODY, 0.07)), 'tankGlass'));
  const tankRim = merge([
    boxGeo(-1.802, -1.048, 2.645, 2.675, -0.102, -0.05),
    boxGeo(-1.802, -1.048, 2.645, 2.675, 0.45, 0.502),
    boxGeo(-1.098, -1.048, 2.645, 2.675, -0.05, 0.45)
  ]);
  headTank.add(named(mesh(tankRim, castIron()), 'tankRim'));
  ram.add(headTank);
  ram.add(named(mesh(boxGeo(-1.768, -1.082, 2.032, 2.52, -0.068, 0.468), glass(WATER, 0.65)), 'tankWater'));
  ram.add(named(mesh(boxGeo(-1.8, -1.62, 0.18, 2.002, 0.0, 0.4), wood(0x6e4d30)), 'tankPost'));

  const chuteFloor: V2[] = [
    [-1.98, 2.7007],
    [-1.6, 2.6019],
    [-1.6, 2.6419],
    [-1.98, 2.7407]
  ];
  const chuteSide: V2[] = [
    [-1.98, 2.7407],
    [-1.6, 2.6419],
    [-1.6, 2.7419],
    [-1.98, 2.8407]
  ];
  const chuteGeo = merge([polyZ(chuteFloor, 0.1, 0.3), polyZ(chuteSide, 0.1, 0.12), polyZ(chuteSide, 0.28, 0.3)]);
  ram.add(named(mesh(chuteGeo, wood(0x8a6238)), 'feedChute'));

  // ── 흐름 관(유리) + 놋쇠 이음 고리 + 관 속 물 ──
  const pipe = named(new THREE.Group(), 'drivePipe');
  const pipeGlass = clearGlass(0xc4d3dc, 0.12);
  pipe.add(named(latheAt(tubeProfile(0.06, 0.08, 0.62, 2.03), -1.35, pipeGlass, 'pipeVertical'), 'pipeVertical'));
  const outerBend = mesh(new THREE.TorusGeometry(0.2, 0.08, 16, 24, Math.PI / 2), pipeGlass);
  outerBend.rotation.z = Math.PI;
  outerBend.position.set(-1.15, 0.62, ZC);
  outerBend.name = 'pipeBend';
  pipe.add(outerBend);
  const hGeo = lathe(tubeProfile(0.06, 0.08, -1.15, 0.08), 48);
  hGeo.rotateZ(-Math.PI / 2);
  hGeo.translate(0, 0.42, ZC);
  pipe.add(named(mesh(hGeo, pipeGlass), 'pipeHorizontal'));
  const pipeCollar = brass();
  for (const [y0, y1] of [
    [1.28, 1.32],
    [1.86, 1.9]
  ] as const) {
    pipe.add(named(latheAt(tubeProfile(0.079, 0.105, y0, y1), -1.35, pipeCollar, 'pipeCollar'), 'pipeCollar'));
  }
  const fitGeo = lathe(tubeProfile(0.079, 0.11, 0.01, 0.05), 48);
  fitGeo.rotateZ(-Math.PI / 2);
  fitGeo.translate(0, 0.42, ZC);
  pipe.add(named(mesh(fitGeo, brass()), 'pipeFitting'));
  ram.add(pipe);
  const pipeWaterMat = glass(WATER, 0.7);
  const innerBend = mesh(new THREE.TorusGeometry(0.2, 0.058, 16, 24, Math.PI / 2), pipeWaterMat);
  innerBend.rotation.z = Math.PI;
  innerBend.position.set(-1.15, 0.62, ZC);
  innerBend.name = 'pipeWaterBend';
  ram.add(innerBend);
  ram.add(named(mesh(cylY(0.058, 0.62, 2.03, -1.35, ZC), pipeWaterMat), 'pipeWaterV'));
  ram.add(named(mesh(cylX(0.058, -1.15, 0.08, 0.42, ZC), pipeWaterMat), 'pipeWaterH'));

  // ── 밸브 상자: 앞벽 유리, 나머지 주철 ──
  const valveBox = named(new THREE.Group(), 'valveBox');
  const boxIron = castIron();
  const boxIronGeo = merge([
    boxGeo(0.05, 1.05, 0.21, 0.27, 0.05, 0.35), // 바닥(0.06)
    boxGeo(0.05, 1.05, 0.27, 0.59, 0.05, 0.08), // 뒷벽
    wallYZ(0.05, 0.08, 0.08, 0.32, 0.27, 0.59, [[ZC, 0.42, 0.08]]), // 왼벽(관 구멍)
    boxGeo(1.02, 1.05, 0.27, 0.59, 0.08, 0.32), // 오른벽
    plateXZ(0.05, 1.05, 0.05, 0.35, 0.59, 0.62, [
      [0.3, ZC, 0.06],
      [0.78, ZC, 0.06]
    ])
  ]);
  valveBox.add(named(mesh(boxIronGeo, boxIron), 'boxIron'));
  valveBox.add(named(mesh(boxGeo(0.05, 1.05, 0.27, 0.59, 0.32, 0.35), clearGlass(0xc4d3dc, 0.05)), 'boxFront'));
  ram.add(valveBox);
  ram.add(named(mesh(boxGeo(0.082, 1.018, 0.272, 0.588, 0.082, 0.318), clearGlass(0x2f9fe8, 0.35)), 'boxWater'));

  // ── 목 · 밑 테 · 목 물 ──
  ram.add(latheAt(tubeProfile(0.13, 0.15, 0.62, 1.08), 0.3, clearGlass(0xc4d3dc, 0.1), 'neck'));
  ram.add(latheAt(tubeProfile(0.149, 0.19, 0.618, 0.65), 0.3, castIron(), 'neckRing'));
  ram.add(named(mesh(cylY(0.128, 0.642, 1.078, 0.3, ZC), glass(WATER, 0.5)), 'neckWater'));

  // ── 공기실: 유리 껍데기 + 가운데 주철 테 + 위 놋쇠 테 ──
  const airShell = named(new THREE.Group(), 'airShell');
  const outer: V2[] = [];
  const inner: V2[] = [];
  const NA = 26;
  for (let i = 0; i <= NA; i++) {
    const a = (-73.7 + ((81.4 + 73.7) * i) / NA) * DEG;
    outer.push([0.5 * Math.cos(a), 1.55 + 0.5 * Math.sin(a)]);
    inner.push([0.48 * Math.cos(a), 1.55 + 0.48 * Math.sin(a)]);
  }
  airShell.add(latheAt([...outer, ...inner.reverse(), outer[0]!], 0.3, clearGlass(0xcfe3ee, 0.1), 'shellGlass', 64));
  airShell.add(latheAt(tubeProfile(0.485, 0.512, 1.62, 1.644), 0.3, castIron(), 'airFlange', 64));
  airShell.add(latheAt(tubeProfile(0.06, 0.12, 2.02, 2.07), 0.3, brass(), 'airTopRing', 48));
  ram.add(airShell);

  // ── 노즐(구리, 비침) + 노즐 속 물 ──
  const nozzleMat = copper();
  nozzleMat.transparent = true;
  nozzleMat.opacity = 0.3; // 속의 파란 물이 비치게
  nozzleMat.depthWrite = false;
  nozzleMat.side = THREE.DoubleSide;
  const nozzleProfile: V2[] = [
    [0.07, 1.18],
    [0.09, 1.18],
    [0.09, 1.9],
    [0.045, 2.48],
    [0.028, 2.48],
    [0.07, 1.9],
    [0.07, 1.18]
  ];
  const nozzle = named(new THREE.Group(), 'nozzle');
  nozzle.add(latheAt(nozzleProfile, 0.3, nozzleMat, 'nozzleTube', 48));
  // 노즐 끝·아래 끝의 불투명 구리 테(윤곽이 또렷하고 지시선이 닿는 몸)
  nozzle.add(latheAt(tubeProfile(0.032, 0.058, 2.43, 2.484), 0.3, copper(), 'nozzleTip', 40));
  nozzle.add(latheAt(tubeProfile(0.071, 0.1, 1.176, 1.21), 0.3, copper(), 'nozzleFoot', 40));
  ram.add(nozzle);
  const nozzleWaterProfile: V2[] = [
    [0, 1.19],
    [0.068, 1.19],
    [0.068, 1.9],
    [0.026, 2.478],
    [0, 2.478]
  ];
  ram.add(latheAt(nozzleWaterProfile, 0.3, glass(0x2f8fe0, 0.85), 'nozzleWater', 32));

  // ── 보냄 밸브(왼쪽): 원판·대·너트가 위로 0.05 ──
  const deliveryValve = named(new THREE.Group(), 'deliveryValve');
  deliveryValve.position.set(0.3, 0, ZC);
  deliveryValve.add(named(mesh(cylY(0.085, 0.64, 0.66), brass()), 'deliveryDisc'));
  deliveryValve.add(named(mesh(cylY(0.012, 0.47, 0.645, 0, 0, 16), steel()), 'deliveryStem'));
  deliveryValve.add(named(mesh(cylY(0.025, 0.47, 0.5, 0, 0, 24), steel()), 'deliveryNut'));
  ram.add(deliveryValve);
  ram.add(latheAt(tubeProfile(0.06, 0.131, 0.62, 0.64), 0.3, darkSteel(), 'deliverySeat'));
  const guideGeo = merge([
    plateXZ(0.2, 0.4, 0.182, 0.218, 0.55, 0.57, [[0.3, ZC, 0.014]]),
    boxGeo(0.2, 0.225, 0.57, 0.592, 0.182, 0.218),
    boxGeo(0.375, 0.4, 0.57, 0.592, 0.182, 0.218)
  ]);
  ram.add(named(mesh(guideGeo, darkSteel()), 'guideBar'));

  // ── 버림 밸브(오른쪽): 원판·대·멈춤 고리·공 추가 위로 0.06 ──
  const wasteValve = named(new THREE.Group(), 'wasteValve');
  wasteValve.position.set(0.78, 0, ZC);
  wasteValve.add(named(mesh(cylY(0.085, 0.49, 0.51), brass()), 'wasteDisc'));
  wasteValve.add(named(mesh(merge([cylY(0.012, 0.505, 1.02, 0, 0, 16), cylY(0.03, 0.88, 0.91, 0, 0, 24)]), steel()), 'wasteStem'));
  const ball = new THREE.SphereGeometry(0.07, 32, 24);
  ball.translate(0, 1.07, 0);
  wasteValve.add(named(mesh(ball, paint(0xd62f2f)), 'ballWeight'));
  ram.add(wasteValve);
  ram.add(latheAt(tubeProfile(0.06, 0.09, 0.57, 0.592), 0.78, darkSteel(), 'wasteSeat'));
  const bridgeGeo = merge([
    polyZ(
      [
        [0.64, 0.618],
        [0.68, 0.618],
        [0.74, 0.84],
        [0.72, 0.86]
      ],
      0.185,
      0.215
    ),
    polyZ(
      [
        [0.92, 0.618],
        [0.88, 0.618],
        [0.82, 0.84],
        [0.84, 0.86]
      ],
      0.185,
      0.215
    ),
    plateXZ(0.72, 0.84, 0.17, 0.23, 0.84, 0.88, [[0.78, ZC, 0.014]])
  ]);
  ram.add(named(mesh(bridgeGeo, castIron()), 'wasteBridge'));

  // ── 물과 공기 ──
  ram.add(named(mesh(boxGeo(-1.568, 1.268, 0.212, 0.95, -0.168, 0.568), clearGlass(0x2f9fe8, 0.05)), 'basinWater'));
  const chamberWater = named(mesh(fillGeo444(1.08, 1.58), glass(0x2f8fe0, 0.66)), 'chamberWater');
  chamberWater.position.set(0.3, 0, ZC);
  ram.add(chamberWater);
  const airBody = named(new THREE.Group(), 'airBody');
  const airVolume = named(mesh(fillGeo444(1.584, 2.015), clearGlass(0xfff3c4, 0.14)), 'airVolume');
  airVolume.position.set(0.3, 0, ZC);
  airBody.add(airVolume);
  const airDotsGroup = named(new THREE.Group(), 'airDots');
  const airDotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const airDotMat = glow(0xffc83d, 0.9);
  const airDots: THREE.Mesh[] = [];
  for (let k = 0; k < 18; k++) {
    const m = mesh(airDotGeo, airDotMat);
    m.castShadow = false;
    airDots.push(m);
    airDotsGroup.add(m);
  }
  airBody.add(airDotsGroup);
  ram.add(airBody);

  // ── 흐름 화살표(v ≥ 0 일 때만) ──
  const arrow = named(new THREE.Group(), 'flowArrow');
  const arrowMat = paint(0xd8362f);
  arrow.add(mesh(cylX(0.012, -0.75, -0.49, 0.42, 0.3, 16), arrowMat));
  const coneGeo = new THREE.ConeGeometry(0.035, 0.08, 24);
  coneGeo.rotateZ(-Math.PI / 2);
  coneGeo.translate(-0.46, 0.42, 0.3);
  arrow.add(mesh(coneGeo, arrowMat));
  const legGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.017, 10);
  legGeo.rotateX(Math.PI / 2);
  legGeo.translate(-0.62, 0.42, 0.2835);
  arrow.add(mesh(legGeo, arrowMat));
  ram.add(arrow);

  // ── 물 입자 ──
  const dotGeo = new THREE.SphereGeometry(0.014, 8, 6);
  const dotMat = glow(0xd8f2ff, 0.8);
  const waterDots = named(new THREE.Group(), 'waterDots');
  const jetDots = named(new THREE.Group(), 'jetDots');
  const mkDots = (n: number, parent: THREE.Group): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.castShadow = false;
      parent.add(m);
      out.push(m);
    }
    return out;
  };
  const pipeDots = mkDots(24, waterDots);
  const wasteDots = mkDots(24, waterDots);
  const deliverDots = mkDots(16, waterDots);
  const nozzleDots = mkDots(10, waterDots);
  const pourDots = mkDots(10, waterDots);
  const tailDots = mkDots(8, waterDots);
  const jets = mkDots(56, jetDots);
  // 노즐 끝에서 솟는 물줄기 밑동 — 늘 보이는 몸('물줄기' 지시선이 깜박이지 않게 여기를 가리킴)
  const jetCore = mesh(cylY(0.024, 2.474, 2.6, 0.3, ZC, 20), glass(0x7cc4f5, 0.85));
  jetCore.name = 'jetCore';
  jetCore.castShadow = false;
  jetDots.add(jetCore);
  ram.add(waterDots, jetDots);
  const wastePath = poly444(WASTE_PATH444);
  const deliverPath = poly444(DELIVER_PATH444);
  const tmp = new THREE.Vector3();

  crispInWater(g, ['deliveryValve', 'wasteValve', 'deliverySeat', 'wasteSeat', 'waterDots', 'flowArrow']);

  // ── 이름표 10(이름표 표 그대로, 세계 좌표) ──
  g.add(
    leaderTo(tag('보냄 밸브', v3(-0.5, 0.95, 0.85)), 'deliveryValve'),
    leaderTo(tag('버림 밸브', v3(1.55, 0.95, 0.85)), 'wasteValve'),
    leaderTo(tag('눌린 공기', v3(1.5, 2.15, 0.85)), 'airBody'),
    leaderTo(tag('노즐', v3(1.2, 2.6, 0.85)), 'nozzle'),
    leaderTo(tag('공기실', v3(1.45, 1.6, 0.85)), 'airShell'),
    leaderTo(tag('밸브 상자', v3(1.65, 0.35, 0.85)), 'valveBox'),
    leaderTo(tag('물줄기', v3(1.15, 3.0, 0.85)), 'jetCore'),
    leaderTo(tag('흐름 관', v3(-1.9, 1.3, 0.85)), 'drivePipe'),
    leaderTo(tag('물 공급 통', v3(-0.9, 2.85, 0.85)), 'headTank'),
    leaderTo(tag('바깥 물통', v3(-0.65, 0.25, 0.85)), 'basin')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let t = 0;
  let lastLevel = -1;
  let cur = { v: 0, kw: 0, kd: 0, h: 1.58, p: 1, tc: 0 };

  const apply = (): void => {
    const vv = v444(t);
    const kw = kw444(t);
    const kd = kd444(t);
    const h = level444(t);
    cur = { v: vv, kw, kd, h, p: press444(t), tc: tcOf444(t) };
    wasteValve.position.y = 0.06 * kw;
    deliveryValve.position.y = 0.05 * kd;
    arrow.visible = vv >= 0;

    // 공기실 물·공기: 수위가 바뀔 때만 다시 만든다
    if (Math.abs(h - lastLevel) > 1e-7) {
      lastLevel = h;
      chamberWater.geometry.dispose();
      chamberWater.geometry = fillGeo444(1.08, h);
      airVolume.geometry.dispose();
      airVolume.geometry = fillGeo444(h + 0.004, 2.015);
    }

    // 공기 알갱이 18: 세 층 × 6
    airDots.forEach((m, k) => {
      const layer = Math.floor(k / 6);
      const i = k % 6;
      const f = [0.2, 0.45, 0.7][layer]!;
      const y = h + (2.03 - h) * f;
      const dy = y - K444.CY;
      const r = 0.6 * Math.sqrt(Math.max(0, 0.48 * 0.48 - dy * dy));
      const ang = (60 * i + 30 * layer) * DEG;
      m.position.set(0.3 + r * Math.cos(ang), y, ZC + r * Math.sin(ang));
    });

    // 흐름 관 속 24
    const D = D444(t);
    pipeDots.forEach((m, j) => {
      const d = PIPE_LEN444 * frac444((j * 0.12309 + D) / PIPE_LEN444);
      const [x, y] = pipePos444(d);
      m.position.set(x, y, ZC);
    });

    // 버리는 물 2줄 × 12 — 원판이 움직이는 동안과 닫힌 동안에는 숨김
    const wasteOn = kw < 0.5;
    wasteDots.forEach((m, idx) => {
      const sg = idx < 12 ? 1 : -1;
      const j = idx % 12;
      const s = frac444(j / 12 + t / 0.9);
      const te = t - 0.9 * s;
      if (!wasteOn || kw444(te) >= 0.5) {
        m.visible = false;
        return;
      }
      wastePath.at(s, tmp);
      m.position.set(tmp.x, tmp.y, ZC + sg * tmp.z);
      m.visible = true;
    });

    // 보내는 물 2줄 × 8 — 보냄 밸브가 열렸고 감속하며 나온 물만
    const delivOn = kd > 0.95;
    deliverDots.forEach((m, idx) => {
      const sg = idx < 8 ? 1 : -1;
      const j = idx % 8;
      const s = frac444(j / 8 + t / 0.3);
      const te = t - 0.3 * s;
      const tce = tcOf444(te);
      if (!delivOn || tce < 1.4 || tce >= 1.8) {
        m.visible = false;
        return;
      }
      deliverPath.at(s, tmp);
      m.position.set(tmp.x, tmp.y, ZC + sg * tmp.z);
      m.visible = true;
    });

    // 노즐 속 10
    nozzleDots.forEach((m, j) => {
      m.position.set(0.3, 1.22 + 1.22 * frac444(j / 10 + t / 0.9), ZC);
    });

    // 물줄기 4줄 × 14 — 우산처럼 퍼져 바깥 물통 수면(0.95)에서 사라짐
    const U = [-0.8, -0.72, 0.72, 0.8];
    jets.forEach((m, idx) => {
      const line = Math.floor(idx / 14);
      const j = idx % 14;
      const tau = 1.05 * frac444(j / 14 + line / 56 + t / 1.05);
      const w = Math.sqrt(19.6 * jetH444(t - tau));
      const y = 2.48 + w * tau - 4.9 * tau * tau;
      m.position.set(0.3 + U[line]! * tau, y, ZC);
      m.visible = y > 0.95;
    });

    // 붓는 물 10
    pourDots.forEach((m, j) => {
      const s = frac444(j / 10 + t / 0.8);
      if (s < 0.6) {
        const x = -1.98 + (0.38 * s) / 0.6;
        m.position.set(x, 2.658 - 0.26 * (x + 1.6), ZC);
        m.visible = true;
      } else {
        const tau = (0.17 * (s - 0.6)) / 0.4;
        const y = 2.66 - 4.9 * tau * tau;
        m.position.set(-1.6 + 0.5 * tau, y, ZC);
        m.visible = y > 2.52;
      }
    });

    // 나가는 물길 8
    tailDots.forEach((m, j) => {
      m.position.set(1.28 + 0.68 * frac444(j / 8 + t / 1.6), 0.3 + 0.1 * (j % 2), ZC);
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.8, 6.1], target: [0.02, 1.66, 0.2] },
    notes: () => [
      { label: '단계', value: cur.tc < 1.4 ? '물이 빨라지며 버림 밸브로 나감' : cur.tc < 1.8 ? '막힌 물이 공기실로 밀려듦' : '힘이 풀려 밸브가 바뀜' },
      { label: '버림 밸브', value: cur.kw > 0.5 ? '닫힘' : '열림' },
      { label: '보냄 밸브', value: cur.kd > 0.5 ? '열림' : '닫힘' },
      { label: '공기 압력(평균 100%)', value: (cur.p * 100).toFixed(0) + '%' },
      {
        label: '메모',
        value: '버림 밸브가 닫히면 달리던 물이 갑자기 막혀 세게 민다. 그 힘이 보냄 밸브를 열어 물을 공기실에 넣고, 눌린 공기가 물줄기를 고르게 밀어낸다. 공기실의 수위 변화는 잘 보이도록 실제보다 크게 그렸다.'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
