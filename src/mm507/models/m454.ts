// 454 막(다이어프램) 펌프 — 손잡이를 누르면 막이 올라가 통 속이 넓어지며 빨간 흡입 덮개로 물이 들어오고,
// 손잡이를 당기면 막이 종 모양으로 처져 흡입 덮개가 닫히고 노란 송출 덮개로 물이 굽은 길을 따라 송출관으로 올라간다.
// 손잡이 각 α(t) 하나만 시간표, 막 처짐·덮개·물 점은 모두 t 만의 식(키트 k454). 설계표 docs/mm507-sheets/454.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { K454, chamberWaterGeo454, membraneGeo454, setChamberWater454, setMembrane454, state454, type Dot454 } from '../kit/k454';
import { merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 물속 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 물보다 나중에 겹쳐 그린다 */
function overWaterPart(root: THREE.Object3D): void {
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o);
  });
  for (const m of parts) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.frustumCulled = m.frustumCulled;
    twin.renderOrder = 6;
    setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 물 점: 물·유리보다 나중에 그려 제 색 그대로 보이게 한다(깊이 검사는 그대로라 벽 뒤에서는 가려진다) */
function overWater(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.renderOrder = 6;
    const m = o.material as THREE.Material;
    m.transparent = true; // 투명 순서로 보내되 불투명도는 1
  });
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 이어진 같은 점을 지운 다각형 */
function poly(pts: V2[]): THREE.Shape {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-6) out.push(p);
  }
  return shapeFrom(out);
}

function dotSet(n: number, name: string): { group: THREE.Group; place: (d: Dot454[]) => void } {
  const geo = new THREE.SphereGeometry(0.018, 12, 10);
  const mat = glow(0xf4fbff, 0.8);
  const group = new THREE.Group();
  group.name = name;
  setMM(group, { kind: 'flow' });
  const ms: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const m = mesh(geo, mat);
    m.name = `${name}_${i}`;
    m.castShadow = false;
    group.add(m);
    ms.push(m);
  }
  return {
    group,
    place: (d: Dot454[]): void => {
      ms.forEach((m, i) => {
        const p = d[i];
        if (!p || !p.vis) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(p.x, p.y, p.z);
      });
    }
  };
}

/** 흐름 화살표: 시작점에서 +y 방향 길이 len — 원기둥 r 0.012 + 원뿔 r 0.035 × 0.08 */
function flowArrow(name: string, len: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  setMM(g, { kind: 'arrow' });
  const shaftLen = len - 0.08;
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 16);
  shaft.translate(0, shaftLen / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 20);
  head.translate(0, shaftLen + 0.04, 0);
  const m = mesh(merge([shaft, head]), glow(0x2f7fd8, 0.9));
  m.name = `${name}Body`;
  m.castShadow = false;
  g.add(m);
  return g;
}

const OUTLINE: V2[] = [
  [-0.41, 0.82], [-0.41, 1.49], [-0.65, 1.49], [-0.65, 1.692], [0.58, 1.692], [0.58, 1.49], [0.41, 1.49], [0.41, 1.11],
  [0.6743, 1.11], [0.7355, 1.1148], [0.7896, 1.1278], [0.841, 1.1491], [0.8884, 1.1782], [0.9307, 1.2143], [0.9668, 1.2566],
  [0.9959, 1.304], [1.0172, 1.3554], [1.0302, 1.4095], [1.035, 1.4707], [1.035, 1.61], [0.97, 1.61], [0.97, 1.8988],
  [1.04, 1.9788], [1.04, 2.67], [1.5, 2.67], [1.5, 2.45], [1.32, 2.45], [1.32, 1.9925], [1.3967, 1.9584], [1.49, 1.7718],
  [1.49, 1.61], [1.325, 1.61], [1.325, 1.4593], [1.3175, 1.364], [1.2939, 1.2655], [1.2551, 1.172], [1.2022, 1.0856],
  [1.1364, 1.0086], [1.0594, 0.9428], [0.973, 0.8899], [0.8795, 0.8511], [0.781, 0.8275], [0.6857, 0.82], [0.13, 0.82],
  [0.13, 0.3], [-0.13, 0.3], [-0.13, 0.82]
];

const WALL_A: V2[] = [
  [-0.65, 1.49], [-0.65, 1.58], [-0.41, 1.58], [-0.36, 1.58], [-0.36, 0.87], [-0.08, 0.87], [-0.08, 0.3], [-0.13, 0.3],
  [-0.13, 0.82], [-0.41, 0.82], [-0.41, 1.49]
];
const WALL_B: V2[] = [
  [1.49, 1.7718], [1.49, 1.66], [1.49, 1.61], [1.325, 1.61], [1.325, 1.4593], [1.3175, 1.364], [1.2939, 1.2655],
  [1.2551, 1.172], [1.2022, 1.0856], [1.1364, 1.0086], [1.0594, 0.9428], [0.973, 0.8899], [0.8795, 0.8511], [0.781, 0.8275],
  [0.6857, 0.82], [0.13, 0.82], [0.13, 0.3], [0.08, 0.3], [0.08, 0.87], [0.3, 0.87], [0.36, 0.87], [0.6837, 0.87],
  [0.7731, 0.877], [0.864, 0.8988], [0.9503, 0.9346], [1.0299, 0.9834], [1.1009, 1.0441], [1.1616, 1.1151], [1.2104, 1.1947],
  [1.2462, 1.281], [1.268, 1.3719], [1.275, 1.4613], [1.275, 1.61], [1.275, 1.66], [1.44, 1.66], [1.44, 1.76], [1.36, 1.92],
  [1.27, 1.96], [1.27, 2.5], [1.5, 2.5], [1.5, 2.45], [1.32, 2.45], [1.32, 1.9925], [1.3967, 1.9584]
];
const WALL_C: V2[] = [
  [0.58, 1.49], [0.41, 1.49], [0.41, 1.11], [0.6743, 1.11], [0.7355, 1.1148], [0.7896, 1.1278], [0.841, 1.1491], [0.8884, 1.1782],
  [0.9307, 1.2143], [0.9668, 1.2566], [0.9959, 1.304], [1.0172, 1.3554], [1.0302, 1.4095], [1.035, 1.4707], [1.035, 1.61],
  [0.97, 1.61], [0.97, 1.66], [0.97, 1.8988], [1.04, 1.9788], [1.04, 2.67], [1.5, 2.67], [1.5, 2.62], [1.27, 2.62], [1.09, 2.62],
  [1.09, 2.5], [1.09, 1.96], [1.02, 1.88], [1.02, 1.66], [1.085, 1.66], [1.085, 1.4687], [1.0797, 1.4017], [1.0649, 1.3399],
  [1.0406, 1.2813], [1.0074, 1.2271], [0.9662, 1.1788], [0.9179, 1.1376], [0.8637, 1.1044], [0.8051, 1.0801], [0.7433, 1.0653],
  [0.6763, 1.06], [0.36, 1.06], [0.36, 1.58], [0.41, 1.58], [0.58, 1.58]
];

const BRACKET: V2[] = [
  [-0.7, 2.36], [-0.6, 2.18], [-0.5, 1.9], [-0.36, 1.692], [-0.65, 1.692], [-0.7, 2.1], [-0.7975, 2.3536], [-0.805, 2.3567],
  [-0.8154, 2.3646], [-0.8233, 2.375], [-0.8283, 2.3871], [-0.83, 2.4], [-0.8283, 2.4129], [-0.8233, 2.425], [-0.8154, 2.4354],
  [-0.805, 2.4433], [-0.7929, 2.4483], [-0.78, 2.45], [-0.7671, 2.4483], [-0.755, 2.4433], [-0.7446, 2.4354], [-0.7367, 2.425],
  [-0.7317, 2.4129], [-0.73, 2.4], [-0.7317, 2.3871], [-0.7367, 2.375], [-0.7446, 2.3646], [-0.7507, 2.36]
];

const LEVER: V2[] = [
  [-0.4332, -0.3551], [-0.278, -0.2484], [-0.1402, -0.1106], [-0.0485, -0.0113], [-0.05, 0], [-0.0483, 0.0129], [-0.0433, 0.025],
  [-0.0354, 0.0354], [-0.025, 0.0433], [-0.0129, 0.0483], [0, 0.05], [0.0129, 0.0483], [0.0175, 0.0464], [0.0839, 0.0929],
  [0.0883, 0.0955], [0.2083, 0.1505], [0.2157, 0.1527], [0.3757, 0.1777], [0.3808, 0.178], [0.5608, 0.173], [0.5659, 0.1724],
  [0.7059, 0.1424], [0.7098, 0.1412], [0.7515, 0.1256], [0.755, 0.1283], [0.7671, 0.1333], [0.78, 0.135], [0.7929, 0.1333],
  [0.805, 0.1283], [0.8154, 0.1204], [0.8233, 0.11], [0.8283, 0.0979], [0.83, 0.085], [0.8283, 0.0721], [0.8233, 0.06],
  [0.8154, 0.0496], [0.805, 0.0417], [0.7929, 0.0367], [0.78, 0.035], [0.7671, 0.0367], [0.755, 0.0417], [0.7446, 0.0496],
  [0.7367, 0.06], [0.7317, 0.0721], [0.7315, 0.0733], [0.6921, 0.0881], [0.5566, 0.1171], [0.3818, 0.1219], [0.2281, 0.0979],
  [0.114, 0.0456], [0.0499, 0.0008], [0.05, 0], [0.0483, -0.0129], [0.0433, -0.025], [0.0354, -0.0354], [0.025, -0.0433],
  [0.0129, -0.0483], [0, -0.05], [-0.0072, -0.0491], [-0.0994, -0.149], [-0.1002, -0.1498], [-0.2402, -0.2898], [-0.2441, -0.2931],
  [-0.4041, -0.4031], [-0.4099, -0.4061], [-0.5899, -0.4761], [-0.5954, -0.4776], [-0.7754, -0.5076], [-0.7898, -0.5062],
  [-0.8016, -0.4978], [-0.8076, -0.4846], [-0.8062, -0.4702], [-0.7978, -0.4584], [-0.7846, -0.4524], [-0.6075, -0.4229]
];

const WATER_SUCTION: V2[] = [[-0.078, 0.302], [-0.078, 0.868], [0.078, 0.868], [0.078, 0.302]];
const WATER_PASSAGE: V2[] = [
  [1.009, 1.2259], [1.0424, 1.2804], [1.0668, 1.3393], [1.0817, 1.4014], [1.087, 1.4687], [1.087, 1.662], [1.022, 1.662],
  [1.022, 1.8792], [1.092, 1.9592], [1.092, 1.96], [1.268, 1.96], [1.268, 1.9587], [1.3585, 1.9185], [1.438, 1.7595],
  [1.438, 1.662], [1.273, 1.662], [1.273, 1.61], [1.273, 1.4613], [1.266, 1.3722], [1.2443, 1.2817], [1.2086, 1.1957],
  [1.16, 1.1163], [1.0995, 1.0455], [1.0287, 0.985], [0.9493, 0.9364], [0.8633, 0.9007], [0.7728, 0.879], [0.6837, 0.872],
  [0.362, 0.872], [0.362, 1.058], [0.6763, 1.058], [0.7436, 1.0633], [0.8057, 1.0782], [0.8646, 1.1026], [0.9191, 1.136],
  [0.9676, 1.1774]
];
const WATER_OUT: V2[] = [[1.092, 2.618], [1.498, 2.618], [1.498, 2.502], [1.268, 2.502], [1.268, 1.96], [1.092, 1.96]];

export default function buildM454(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const iron = castIron();
  const waterMat = (op: number): THREE.Material => clearMat(0x0878e8, op * 0.8);
  const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

  // ── 뒤 기둥 · 뒤판 · 앞 유리 ──
  g.add(named(mesh(boxGeo(-0.05, 0.05, 0.18, 1.5, -0.25, -0.03), wood(0x7a5a3a)), 'backPost'));
  g.add(named(mesh(zExt(poly(OUTLINE), -0.03, 0), paint(0xd8ecfa)), 'backPlate'));
  g.add(named(mesh(zExt(poly(OUTLINE), 0.28, 0.29), clearMat(0xcfe8ff, 0.06)), 'frontGlass'));

  // ── 단면 벽(무쇠, z 0 ~ 0.28) · 위 테(강철) · 손잡이 받침 ──
  g.add(named(mesh(merge([WALL_A, WALL_B, WALL_C].map((p) => zExt(poly(p), 0, 0.28))), iron), 'bodyWalls'));
  const ringL: V2[] = [[-0.65, 1.592], [-0.65, 1.692], [-0.36, 1.692], [-0.36, 1.592]];
  const ringR: V2[] = [[0.36, 1.592], [0.36, 1.692], [0.58, 1.692], [0.58, 1.592]];
  g.add(named(mesh(merge([zExt(shapeFrom(ringL), 0, 0.28), zExt(shapeFrom(ringR), 0, 0.28)]), steel()), 'clampRing'));
  const bracket = markPin(named(mesh(zExt(poly(BRACKET), 0.08, 0.15), iron), 'bracket'), [K454.F[0], K454.F[1], 0]);
  g.add(bracket);

  // ── 손잡이(원점 F, rotation.z = α) ──
  const lever = markPin(named(mesh(zExt(poly(LEVER), 0.153, 0.193), paint(0x3d5a80)), 'lever'), [0, 0, 0]);
  lever.position.set(K454.F[0], K454.F[1], 0);
  g.add(lever);

  // ── 막대(W → P) ──
  const rodGroup = new THREE.Group();
  rodGroup.name = 'rodGroup';
  rodGroup.add(markPin(named(mesh(zExt(stadiumShape(0, 0, K454.ROD, 0, 0.018), 0.196, 0.226), steel()), 'rod'), [K454.ROD, 0, 0]));
  g.add(rodGroup);

  // ── 핀 셋 ──
  const pinF = named(mesh(zRod(0.014, 0.078, 0.2), steel()), 'pinF');
  pinF.position.set(K454.F[0], K454.F[1], 0);
  const pinP = named(mesh(zRod(0.012, 0.15, 0.23), steel()), 'pinP');
  const pinW = named(mesh(zRod(0.01, 0.15, 0.23), steel()), 'pinW');
  pinP.position.set(K454.PL[0], K454.PL[1], 0); // 손잡이에 박힌 핀 — 손잡이와 함께 돈다
  lever.add(pinP);
  g.add(pinF, pinW);

  // ── 막 · 막 밑 물 ──
  const memGeo = membraneGeo454();
  const membrane = named(mesh(memGeo, paint(0xd84a18)), 'membrane');
  g.add(membrane);
  const cwGeo = chamberWaterGeo454();
  g.add(flow(named(mesh(cwGeo, waterMat(0.45)), 'chamberWater')));

  // ── 죔쇠 묶음(원점 = 막 가운데 밑면) ──
  const boss = new THREE.Group();
  boss.name = 'boss';
  boss.add(named(mesh(boxGeo(-0.05, 0.05, 0.012, 0.042, 0.03, 0.25), steel()), 'bossTop'));
  boss.add(named(mesh(boxGeo(-0.05, 0.05, -0.03, 0, 0.03, 0.25), steel()), 'bossBottom'));
  const cone = new THREE.ConeGeometry(0.03, 0.04, 24);
  cone.rotateX(Math.PI);
  cone.translate(0, -0.05, 0.14);
  boss.add(named(mesh(cone, brass()), 'bossNut'));
  boss.add(named(mesh(boxGeo(-0.025, 0.025, 0.042, 0.09, 0.153, 0.193), steel()), 'bossLug'));
  g.add(boss);

  // ── 밸브 둘 ──
  const makeValve = (px: number, py: number, len: number, kx0: number, kx1: number, flapColor: number, prefix: string): THREE.Group => {
    const vg = new THREE.Group();
    vg.name = `${prefix}Valve`;
    vg.position.set(px, py, 0);
    vg.add(named(mesh(boxGeo(0, len, -0.009, 0.006, 0.012, 0.268), paint(flapColor)), `${prefix}Flap`));
    vg.add(named(mesh(boxGeo(kx0, kx1, 0.006, 0.036, 0.06, 0.22), brass()), `${prefix}Knob`));
    g.add(vg);
    const pin = named(mesh(zRod(0.008, -0.002, 0.282), steel()), `${prefix}Pin`);
    pin.position.set(px, py, 0);
    g.add(pin);
    return vg;
  };
  const suctionValve = makeValve(-0.125, 0.879, 0.23, 0.09, 0.14, 0xd8281c, 'suction');
  const outletValve = makeValve(1.055, 1.669, 0.25, 0.1, 0.15, 0xf0a020, 'outlet');

  // ── 늘 찬 물 셋 (이름표 대상 둘은 지시선 대상이 되도록 0.62) ──
  g.add(named(mesh(zExt(poly(WATER_SUCTION), 0.003, 0.277), clearMat(0x4aa4f0, 0.6)), 'waterSuction'));
  g.add(flow(named(mesh(zExt(poly(WATER_PASSAGE), 0.003, 0.277), waterMat(0.45)), 'waterPassage')));
  g.add(named(mesh(zExt(poly(WATER_OUT), 0.003, 0.277), clearMat(0x4aa4f0, 0.6)), 'waterOut'));

  // ── 우물 · 받는 통 ──
  // 우물 뒤벽은 흡입관 자리(x ±0.13, y 0.3 이상)의 뒤판·벽과 겹치지 않게 그 구간을 비운다(pipe=true)
  const tankParts = (x0: number, x1: number, wallTop: number, pipe = false): THREE.BufferGeometry => {
    const back = pipe
      ? [
          boxGeo(x0 + 0.03, x1 - 0.03, 0.21, 0.3, -0.02, 0.01),
          boxGeo(x0 + 0.03, -0.13, 0.3, wallTop, -0.02, 0.01),
          boxGeo(0.13, x1 - 0.03, 0.3, wallTop, -0.02, 0.01)
        ]
      : [boxGeo(x0 + 0.03, x1 - 0.03, 0.21, wallTop, -0.02, 0.01)];
    return merge([
      boxGeo(x0, x1, 0.18, 0.21, -0.02, 0.48),
      boxGeo(x0, x0 + 0.03, 0.21, wallTop, -0.02, 0.48),
      boxGeo(x1 - 0.03, x1, 0.21, wallTop, -0.02, 0.48),
      ...back
    ]);
  };
  g.add(named(mesh(tankParts(-0.5, 0.5, 0.6, true), wood(0x8a6a48)), 'well'));
  g.add(named(mesh(boxGeo(-0.47, 0.47, 0.21, 0.6, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'wellFront'));
  g.add(flow(named(mesh(boxGeo(-0.468, 0.468, 0.212, 0.5, 0.012, 0.448), waterMat(0.45)), 'wellWater')));
  g.add(named(mesh(tankParts(1.47, 1.98, 0.7), wood(0x9a7448)), 'tank'));
  g.add(named(mesh(boxGeo(1.5, 1.95, 0.21, 0.7, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'tankFront'));
  g.add(flow(named(mesh(boxGeo(1.502, 1.948, 0.212, 0.5, 0.012, 0.448), waterMat(0.45)), 'tankWater')));

  // ── 물 점 · 화살표 ──
  const pipeDots = dotSet(7, 'pipeDots');
  const passageDots = dotSet(14, 'passageDots');
  const outDots = dotSet(10, 'outDots');
  const fallDots = dotSet(10, 'fallDots');
  g.add(pipeDots.group, passageDots.group, outDots.group, fallDots.group);

  const arrowSuction = flowArrow('arrowSuction', 0.18);
  arrowSuction.position.set(0, 0.62, 0.32);
  const arrowPassage = flowArrow('arrowPassage', 0.2);
  arrowPassage.position.set(0.4, 0.965, 0.32);
  arrowPassage.rotation.z = -Math.PI / 2;
  const arrowOut = flowArrow('arrowOut', 0.2);
  arrowOut.position.set(1.18, 2.1, 0.32);
  g.add(arrowSuction, arrowPassage, arrowOut);

  // ── 이름표 여덟 ──
  g.add(
    leaderTo(tag('막', v3(0.5, 1.93, 0.5)), 'membrane'),
    leaderTo(tag('지렛대', v3(-1.3, 2.53, 0.5)), 'lever'),
    leaderTo(tag('흡입 밸브', v3(-1.05, 1.23, 0.5)), 'suctionFlap'),
    leaderTo(tag('송출 밸브', v3(2.05, 1.72, 0.5)), 'outletFlap'),
    leaderTo(tag('송출관', v3(2.05, 2.28, 0.5)), 'waterOut'),
    leaderTo(tag('흡입관', v3(-0.95, 0.83, 0.5)), 'waterSuction'),
    leaderTo(tag('막대', v3(0.55, 2.78, 0.5)), 'rod'),
    leaderTo(tag('우물', v3(-0.95, 0.28, 0.5)), 'well')
  );

  for (const o of [suctionValve, outletValve, membrane, boss]) overWaterPart(o);
  for (const o of [pipeDots.group,passageDots.group, outDots.group]) overWater(o);

  // ── 자세 ──
  let cur = state454(0);
  const apply = (): void => {
    const s = state454(t);
    cur = s;
    lever.rotation.z = s.alpha;
    pinW.position.set(s.W[0], s.W[1], 0);
    rodGroup.position.set(s.W[0], s.W[1], 0);
    rodGroup.rotation.z = Math.atan2(s.P[1] - s.W[1], s.P[0] - s.W[0]);
    boss.position.set(0, K454.YM - s.d, 0);
    setMembrane454(memGeo, s.d);
    setChamberWater454(cwGeo, s.d);
    suctionValve.rotation.z = s.phiS * DEG;
    outletValve.rotation.z = s.phiO * DEG;
    pipeDots.place(s.pipeDots);
    passageDots.place(s.passageDots);
    outDots.place(s.outDots);
    fallDots.place(s.fallDots);
    arrowSuction.visible = s.phiS > 5;
    arrowPassage.visible = s.phiO > 5;
    arrowOut.visible = s.phiO > 5;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.25, 1.75, 5.8], target: [0.25, 1.5, 0.14] },
    notes: () => [
      { label: '막', value: cur.v > 0.02 ? '올라감(빨아들임)' : cur.v < -0.02 ? '내려감(밀어냄)' : '방향 바꿈' },
      { label: '흡입 밸브', value: cur.phiS > 1 ? '열림' : '닫힘' },
      { label: '송출 밸브', value: cur.phiO > 1 ? '열림' : '닫힘' },
      {
        label: '메모',
        value:
          '막이 올라가면 통 속이 넓어져 물이 흡입 밸브로 들어온다. 막이 내려가면 흡입 밸브가 닫히고, 물은 오른쪽 아래 송출로와 송출 밸브를 지나 위로 올라간다. 피스톤처럼 벽을 따라 미끄러지는 면이 없다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
