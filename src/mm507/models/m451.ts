// 451 공기실이 있는 압상 펌프 — 450번 압상 펌프의 출구에 호리병 공기실을 달아 물이 끊기지 않고 일정하게 나가게 한 것.
// 손잡이 각 α(t) 하나만 시간표, 피스톤·덮개·수위·공기·물 점은 모두 t 만의 식(키트 k451).
// 설계표 docs/mm507-sheets/451.md · 정면 단면을 앞뒤로 민 상자꼴(뒤판 + 단면 벽 + 앞 유리)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { K451, state451, h451, type Dot451 } from '../kit/k451';
import { merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { brass, castIron, copper, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

// ── 설계표 다각형(반올림 좌표 그대로) ──
const OUTLINE: V2[][] = [[[0.06,0.865], [-0.3688,0.865], [-0.4496,0.8756], [-0.5331,0.9102], [-0.6048,0.9652], [-0.6598,1.0369], [-0.6944,1.1204], [-0.705,1.2012], [-0.705,1.425], [-1.205,1.425], [-1.205,2.085], [-1.36,2.085], [-1.36,2.295], [-0.995,2.295], [-0.995,1.645], [-0.785,1.645], [-0.785,1.7697], [-0.915,2.0397], [-0.915,2.405], [-0.9213,2.405], [-0.9029,2.5446], [-0.8664,2.6327], [-0.8084,2.7084], [-0.7327,2.7664], [-0.6446,2.8029], [-0.615,2.8068], [-0.615,2.84], [-0.615,2.85], [-1.42,2.85], [-1.42,2.88], [-1.42,2.98], [-1.42,3.01], [-0.485,3.01], [-0.485,2.84], [-0.485,2.8068], [-0.4554,2.8029], [-0.3673,2.7664], [-0.2916,2.7084], [-0.2336,2.6327], [-0.1971,2.5446], [-0.1905,2.495], [-0.185,2.495], [-0.185,2.0397], [-0.315,1.7697], [-0.315,1.425], [-0.435,1.425], [-0.435,1.2188], [-0.4313,1.1909], [-0.4239,1.1731], [-0.4122,1.1578], [-0.3969,1.1461], [-0.3791,1.1387], [-0.3512,1.135], [0.06,1.135], [0.06,1.75], [0.48,1.75], [0.48,0.67], [0.54,0.67], [0.54,0.62], [0.385,0.62], [0.385,0.3], [0.155,0.3], [0.155,0.62], [0,0.62], [0,0.67], [0.06,0.67]]];
const WALLS: V2[][] = [[[-0.3688,0.865], [-0.4496,0.8756], [-0.5331,0.9102], [-0.6048,0.9652], [-0.6598,1.0369], [-0.6944,1.1204], [-0.705,1.2012], [-0.705,1.425], [-1.205,1.425], [-1.205,2.085], [-1.36,2.085], [-1.36,2.13], [-1.16,2.13], [-1.16,1.6], [-1.16,1.47], [-1.04,1.47], [-0.74,1.47], [-0.66,1.47], [-0.66,1.2041], [-0.6505,1.1322], [-0.6205,1.0596], [-0.5727,0.9973], [-0.5104,0.9495], [-0.4378,0.9195], [-0.3659,0.91], [0.105,0.91], [0.105,0.67], [0.2,0.67], [0.2,0.3], [0.155,0.3], [0.155,0.62], [0,0.62], [0,0.67], [0.06,0.67], [0.06,0.865]], [[-0.995,1.645], [-0.785,1.645], [-0.785,1.7697], [-0.915,2.0397], [-0.915,2.405], [-0.9213,2.405], [-0.9029,2.5446], [-0.8664,2.6327], [-0.8084,2.7084], [-0.7327,2.7664], [-0.6446,2.8029], [-0.615,2.8068], [-0.615,2.7614], [-0.6328,2.7591], [-0.71,2.7271], [-0.7763,2.6763], [-0.8271,2.61], [-0.8591,2.5328], [-0.87,2.45], [-0.87,2.05], [-0.74,1.78], [-0.74,1.6], [-1.04,1.6], [-1.04,2.13], [-1.04,2.25], [-1.16,2.25], [-1.36,2.25], [-1.36,2.295], [-0.995,2.295]], [[-0.3673,2.7664], [-0.2916,2.7084], [-0.2336,2.6327], [-0.1971,2.5446], [-0.1905,2.495], [-0.185,2.495], [-0.185,2.0397], [-0.315,1.7697], [-0.315,1.425], [-0.435,1.425], [-0.435,1.2188], [-0.4313,1.1909], [-0.4239,1.1731], [-0.4122,1.1578], [-0.3969,1.1461], [-0.3791,1.1387], [-0.3512,1.135], [0.06,1.135], [0.06,1.75], [0.105,1.75], [0.105,1.09], [-0.3541,1.09], [-0.3909,1.0948], [-0.4196,1.1067], [-0.4443,1.1257], [-0.4633,1.1504], [-0.4752,1.1791], [-0.48,1.2159], [-0.48,1.47], [-0.36,1.47], [-0.36,1.6], [-0.36,1.78], [-0.23,2.05], [-0.23,2.45], [-0.2409,2.5328], [-0.2729,2.61], [-0.3237,2.6763], [-0.39,2.7271], [-0.4672,2.7591], [-0.485,2.7614], [-0.485,2.8068], [-0.4554,2.8029]], [[0.54,0.67], [0.54,0.62], [0.385,0.62], [0.385,0.3], [0.34,0.3], [0.34,0.67], [0.435,0.67], [0.435,1.75], [0.48,1.75], [0.48,0.67]]];
const TUBE: V2[][] = [[[-0.515,1.93], [-0.515,2.88], [-0.515,2.98], [-0.585,2.98], [-1.42,2.98], [-1.42,3.01], [-0.485,3.01], [-0.485,2.84], [-0.485,2.6], [-0.485,1.93]], [[-0.615,1.93], [-0.615,2.6], [-0.615,2.84], [-0.615,2.85], [-1.42,2.85], [-1.42,2.88], [-0.585,2.88], [-0.585,1.93]]];
const POST: V2[][] = [[[-0.035,2.46], [-0.02,2.1], [0.06,1.75], [0.06,1.4], [-0.02,1.7], [-0.115,2.08], [-0.1243,2.435], [-0.125,2.44], [-0.1246,2.4433], [-0.125,2.46], [-0.12,2.46], [-0.119,2.4625], [-0.1118,2.4718], [-0.1025,2.479], [-0.0916,2.4835], [-0.08,2.485], [-0.0684,2.4835], [-0.0575,2.479], [-0.0482,2.4718], [-0.041,2.4625], [-0.04,2.46]]];
const LEVER: V2[][] = [[[0.4197,0.0209], [0.6507,-0.1311], [0.657,-0.137], [0.855,-0.401], [0.8565,-0.4033], [1.0504,-0.7314], [1.2158,-0.9264], [1.3105,-1.0086], [1.426,-1.0591], [1.4361,-1.0672], [1.4408,-1.0792], [1.4389,-1.092], [1.4308,-1.1021], [1.4188,-1.1068], [1.406,-1.1049], [1.287,-1.0529], [1.2806,-1.0489], [1.1816,-0.9629], [1.1789,-0.9602], [1.0109,-0.7622], [1.0085,-0.7587], [0.8142,-0.4299], [0.6196,-0.1705], [0.3985,-0.025], [0.3971,-0.025], [0.3918,-0.0318], [0.3825,-0.039], [0.3716,-0.0435], [0.36,-0.045], [0.3484,-0.0435], [0.3375,-0.039], [0.3282,-0.0318], [0.3229,-0.025], [0.0371,-0.025], [0.0318,-0.0318], [0.0225,-0.039], [0.0116,-0.0435], [0,-0.045], [-0.0116,-0.0435], [-0.0225,-0.039], [-0.0318,-0.0318], [-0.039,-0.0225], [-0.0435,-0.0116], [-0.045,0], [-0.0435,0.0116], [-0.039,0.0225], [-0.0318,0.0318], [-0.0225,0.039], [-0.0116,0.0435], [0,0.045], [0.0116,0.0435], [0.0225,0.039], [0.0318,0.0318], [0.0371,0.025], [0.3229,0.025], [0.3282,0.0318], [0.3375,0.039], [0.3484,0.0435], [0.36,0.045], [0.3716,0.0435], [0.3825,0.039], [0.3918,0.0318], [0.3971,0.025], [0.406,0.025]]];
const WSTATIC: V2[][] = [[[0.202,0.302], [0.202,0.668], [0.338,0.668], [0.338,0.302]], [[-0.6486,1.1327], [-0.658,1.2042], [-0.658,1.472], [-1.158,1.472], [-1.158,1.6], [-1.042,1.6], [-1.042,1.598], [-0.738,1.598], [-0.738,1.7805], [-0.8668,2.048], [-0.617,2.048], [-0.617,1.898], [-0.483,1.898], [-0.483,2.048], [-0.2332,2.048], [-0.362,1.7805], [-0.362,1.472], [-0.482,1.472], [-0.482,1.2158], [-0.4771,1.1786], [-0.465,1.1494], [-0.4457,1.1243], [-0.4206,1.105], [-0.3914,1.0929], [-0.3542,1.088], [0.103,1.088], [0.103,0.912], [-0.3658,0.912], [-0.4373,0.9214], [-0.5094,0.9513], [-0.5713,0.9987], [-0.6187,1.0606]]];
const WJ: V2[][] = [[[-1.042,1.602], [-1.158,1.602], [-1.158,2.132], [-1.36,2.132], [-1.36,2.248], [-1.158,2.248], [-1.042,2.248], [-1.042,2.132]]];
const WTUBE: V2[][] = [[[-0.517,1.932], [-0.583,1.932], [-0.583,2.882], [-1.418,2.882], [-1.418,2.978], [-0.517,2.978]]];
const DOME: V2[][] = [[[-0.483,2.7592], [-0.4677,2.7571], [-0.391,2.7254], [-0.3252,2.6748], [-0.2746,2.609], [-0.2429,2.5323], [-0.2323,2.452], [-0.483,2.452]], [[-0.8677,2.452], [-0.8571,2.5323], [-0.8254,2.609], [-0.7748,2.6748], [-0.709,2.7254], [-0.6323,2.7571], [-0.617,2.7592], [-0.617,2.452]]];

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

/** 밑면 y 0 · x 가운데 · z 0~1 인 단위 상자(scale 로 크기, position 으로 자리) */
function unitBox(): THREE.BufferGeometry {
  return boxGeo(-0.5, 0.5, 0, 1, 0, 1);
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 물 점(구) 한 묶음 */
function dotSet(n: number, name: string): { group: THREE.Group; place: (d: Dot451[]) => void } {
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
    place: (d: Dot451[]): void => {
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

/** 흐름 화살표: 꼬리에서 +y 쪽으로 길이 len — 원기둥 r 0.012 + 원뿔 r 0.035 × 0.08 */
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

export default function buildM451(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const iron = castIron();
  const waterMat = (op: number): THREE.Material => clearMat(0x0878e8, op * 0.8);
  /** 물·점·화살표는 흐름 표시(겹침 검사·지시선 대상에서 빠짐) */
  const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });
  const Z0 = 0.003;
  const Z1 = 0.277;
  const [FX, FY] = K451.F;

  // ── 뒤 기둥 · 뒤판 · 앞 유리 ──
  g.add(named(mesh(boxGeo(0.22, 0.32, 0.18, 1.7, -0.25, -0.03), wood(0x7a5a3a)), 'backPost'));
  g.add(named(mesh(zExt(shapeFrom(OUTLINE[0]!), -0.03, 0), paint(0xd8ecfa)), 'backPlate'));
  g.add(named(mesh(zExt(shapeFrom(OUTLINE[0]!), 0.28, 0.29), clearMat(0xcfe8ff, 0.06)), 'frontGlass'));

  // ── 단면 벽(무쇠) · 출구관 1(구리) · 손잡이 기둥 ──
  g.add(named(mesh(merge(WALLS.map((p) => zExt(shapeFrom(p), 0, 0.28))), iron), 'bodyWalls'));
  g.add(named(mesh(merge(TUBE.map((p) => zExt(shapeFrom(p), 0, 0.28))), copper()), 'outletTube'));
  g.add(markPin(named(mesh(zExt(shapeFrom(POST[0]!), 0.08, 0.15), iron), 'leverPost'), [FX, FY, 0]));

  // ── 손잡이(원점 F, rotation.z = α) ──
  const lever = new THREE.Group();
  lever.name = 'lever';
  lever.position.set(FX, FY, 0);
  g.add(lever);
  lever.add(named(mesh(zExt(shapeFrom(LEVER[0]!), 0.153, 0.193), paint(0x3d5a80)), 'leverBody'));
  const leverKnob = named(mesh(new THREE.SphereGeometry(0.05, 28, 20), paint(0x3d5a80)), 'leverKnob');
  leverKnob.position.set(1.416, -1.082, 0.173);
  lever.add(leverKnob);

  // ── 피스톤 묶음(원점 = 피스톤 밑면 높이 pb) ──
  const pistonGroup = new THREE.Group();
  pistonGroup.name = 'pistonGroup';
  g.add(pistonGroup);
  pistonGroup.add(named(mesh(boxGeo(0.11, 0.43, 0, 0.18, 0.004, 0.276), paint(0xc88a10)), 'piston'));
  pistonGroup.add(
    named(
      mesh(merge([boxGeo(0.1055, 0.11, 0.05, 0.13, 0.004, 0.276), boxGeo(0.43, 0.4345, 0.05, 0.13, 0.004, 0.276)]), rubber({ color: 0x3b2a1e })),
      'packing'
    )
  );
  pistonGroup.add(named(mesh(boxGeo(0.245, 0.295, 0.18, 0.265, 0.153, 0.193), steel()), 'pistonLug'));

  // ── 막대(원점 P, 로컬 −x 쪽으로 ROD 만큼 뻗어 W 에 닿음) ──
  const pumpRod = named(mesh(zExt(stadiumShape(0, 0, -K451.ROD, 0, 0.018), 0.196, 0.226), steel()), 'pumpRod');
  g.add(markPin(pumpRod, [0, 0, 0]));

  // ── 핀 셋(메시 자리 = 핀 중심, z 범위는 지오메트리에서) ──
  const pinF = named(mesh(zRod(0.012, 0.078, 0.2), steel()), 'pinF');
  pinF.position.set(FX, FY, 0);
  const pinP = named(mesh(zRod(0.012, 0.15, 0.23), steel()), 'pinP');
  const pinW = named(mesh(zRod(0.01, 0.15, 0.23), steel()), 'pinW');
  pinP.position.set(K451.ARM, 0, 0); // 손잡이에 박힌 핀 — 손잡이와 함께 돈다
  lever.add(pinP);
  g.add(pinF, pinW);

  // ── 밸브 둘(경첩 왼쪽, 닫히면 자리판에 얹힘) ──
  const makeValve = (px: number, py: number, len: number, flapColor: number, prefix: string): THREE.Group => {
    const vg = new THREE.Group();
    vg.name = `${prefix}Valve`;
    vg.position.set(px, py, 0);
    vg.add(named(mesh(boxGeo(0, len, -0.009, 0.006, 0.012, 0.268), paint(flapColor)), `${prefix}Flap`));
    vg.add(named(mesh(boxGeo(0.075, 0.125, 0.006, 0.036, 0.06, 0.22), brass()), `${prefix}Knob`));
    g.add(vg);
    const pin = named(mesh(zRod(0.008, -0.002, 0.282), steel()), `${prefix}Pin`);
    pin.position.set(px, py, 0);
    g.add(pin);
    return vg;
  };
  const suctionValve = makeValve(0.175, 0.679, 0.19, 0xd8281c, 'suction');
  const outletValve = makeValve(-0.685, 1.479, 0.225, 0xf08020, 'outlet');

  // ── 늘 찬 물 ──
  g.add(flow(named(mesh(merge(WSTATIC.map((p) => zExt(shapeFrom(p), Z0, Z1))), waterMat(0.45)), 'waterStatic')));
  g.add(flow(named(mesh(merge(WJ.map((p) => zExt(shapeFrom(p), Z0, Z1))), waterMat(0.45)), 'waterJ')));
  g.add(flow(named(mesh(merge(WTUBE.map((p) => zExt(shapeFrom(p), Z0, Z1))), waterMat(0.45)), 'tubeWater')));

  // ── 움직이는 물 ──
  const waterCyl = flow(named(mesh(unitBox(), waterMat(0.45)), 'waterCyl'));
  waterCyl.position.set(0.27, 0.672, Z0);
  g.add(waterCyl);
  const waterLevelL = flow(named(mesh(unitBox(), waterMat(0.45)), 'waterLevelL'));
  waterLevelL.position.set(-0.7425, 2.05, Z0);
  const waterLevelR = flow(named(mesh(unitBox(), waterMat(0.45)), 'waterLevelR'));
  waterLevelR.position.set(-0.3575, 2.05, Z0);
  g.add(waterLevelL, waterLevelR);

  // ── 공기(연노랑): 둥근 지붕 둘 + 수위 위 상자 둘 ──
  const airBody = new THREE.Group();
  airBody.name = 'airBody';
  g.add(airBody);
  const airMat = (): THREE.Material => glass(0xfff1b0, 0.65);
  airBody.add(named(mesh(merge(DOME.map((p) => zExt(shapeFrom(p), Z0, Z1))), airMat()), 'airDome'));
  const airL = named(mesh(unitBox(), airMat()), 'airBoxL');
  airL.position.set(-0.7425, 2.45, Z0);
  const airR = named(mesh(unitBox(), airMat()), 'airBoxR');
  airR.position.set(-0.3575, 2.45, Z0);
  airBody.add(airL, airR);
  const airDotGeo = new THREE.SphereGeometry(0.018, 12, 10);
  const airDotMat = glow(0xffb52e, 0.6);
  const airDots = new THREE.Group();
  airDots.name = 'airDots';
  flow(airDots);
  const airDotMs: { m: THREE.Mesh; x: number; k: number }[] = [];
  for (const x of [-0.8, -0.7, -0.4, -0.3]) {
    for (const k of [0.15, 0.45, 0.75]) {
      const m = mesh(airDotGeo, airDotMat);
      m.name = `airDots_${airDotMs.length}`;
      m.castShadow = false;
      airDots.add(m);
      airDotMs.push({ m, x, k });
    }
  }
  g.add(airDots);

  // ── 통 둘: 우물과 받는 통 ──
  const wellBody = merge([
    boxGeo(-0.05, 0.59, 0.18, 0.21, -0.02, 0.48),
    boxGeo(-0.05, -0.02, 0.21, 0.56, -0.02, 0.48),
    boxGeo(0.56, 0.59, 0.21, 0.56, -0.02, 0.48),
    // 뒤벽: 흡입관 벽·뒤판이 지나는 자리(x 0.155~0.385, y 0.3 위)는 비운다
    boxGeo(-0.02, 0.56, 0.21, 0.298, -0.02, 0.01),
    boxGeo(-0.02, 0.153, 0.298, 0.56, -0.02, 0.01),
    boxGeo(0.387, 0.56, 0.298, 0.56, -0.02, 0.01)
  ]);
  g.add(named(mesh(wellBody, wood(0x8a6a48)), 'well'));
  g.add(named(mesh(boxGeo(-0.02, 0.56, 0.21, 0.56, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'wellFront'));
  g.add(flow(named(mesh(boxGeo(-0.018, 0.558, 0.212, 0.48, 0.012, 0.448), waterMat(0.45)), 'wellWater')));
  const tankBody = merge([
    boxGeo(-2, -1.38, 0.18, 0.21, -0.02, 0.48),
    boxGeo(-2, -1.97, 0.21, 0.75, -0.02, 0.48),
    boxGeo(-1.41, -1.38, 0.21, 0.75, -0.02, 0.48),
    boxGeo(-1.97, -1.41, 0.21, 0.75, -0.02, 0.01)
  ]);
  g.add(named(mesh(tankBody, wood(0x9a7448)), 'tank'));
  g.add(named(mesh(boxGeo(-1.97, -1.41, 0.21, 0.75, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'tankFront'));
  g.add(flow(named(mesh(boxGeo(-1.968, -1.412, 0.212, 0.6, 0.012, 0.448), waterMat(0.45)), 'tankWater')));

  // ── 물 점 ──
  const pipeDots = dotSet(5, 'pipeDots');
  const passageDots = dotSet(9, 'passageDots');
  const tubeDots = dotSet(14, 'tubeDots');
  const jDots = dotSet(9, 'jDots');
  const cylDots = dotSet(10, 'cylDots');
  const fallDots1 = dotSet(8, 'fallDots1');
  const fallDots2 = dotSet(8, 'fallDots2');
  g.add(pipeDots.group, passageDots.group, tubeDots.group, jDots.group, cylDots.group, fallDots1.group, fallDots2.group);

  // ── 흐름 화살표(z 0.32 — 앞 유리 앞) ──
  const arrowSuction = flowArrow('arrowSuction', 0.15);
  arrowSuction.position.set(0.4, 0.45, 0.32);
  const arrowPassage = flowArrow('arrowPassage', 0.2);
  arrowPassage.position.set(-0.1, 1.0, 0.32);
  arrowPassage.rotation.z = Math.PI / 2; // +y → −x(왼쪽)
  const arrowOut1 = flowArrow('arrowOut1', 0.2);
  arrowOut1.position.set(-0.9, 2.93, 0.32);
  arrowOut1.rotation.z = Math.PI / 2;
  const arrowOut2 = flowArrow('arrowOut2', 0.2);
  arrowOut2.position.set(-1.1, 1.75, 0.32);
  g.add(arrowSuction, arrowPassage, arrowOut1, arrowOut2);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('피스톤', v3(1.3, 0.98, 0.5)), 'piston'),
    leaderTo(tag('흡입 밸브', v3(1.25, 0.55, 0.5)), 'suctionFlap'),
    leaderTo(tag('송출 밸브', v3(-1.05, 1.08, 0.5)), 'outletFlap'),
    leaderTo(tag('공기실 속 공기', v3(0.6, 2.83, 0.5)), 'airBody'),
    leaderTo(tag('출구 1', v3(-1.4, 3.18, 0.5)), 'outletTube'),
    leaderTo(tag('출구 2', v3(-2.1, 2.43, 0.5)), 'bodyWalls'),
    leaderTo(tag('손잡이', v3(1.7, 1.75, 0.5)), 'lever'),
    leaderTo(tag('우물', v3(-0.55, 0.28, 0.5)), 'well')
  );

  for (const o of [suctionValve, outletValve, pistonGroup]) overWaterPart(o);
  for (const o of [airDots,pipeDots.group, passageDots.group, tubeDots.group, jDots.group, cylDots.group]) overWater(o);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state451(0);
  const apply = (): void => {
    const s = state451(t);
    cur = s;
    lever.rotation.z = s.alpha;
    pistonGroup.position.set(0, s.pb, 0);
    pumpRod.position.set(s.P[0], s.P[1], 0);
    const th = Math.atan2(s.P[1] - s.W[1], s.P[0] - s.W[0]);
    pumpRod.rotation.z = th;
    pinW.position.set(s.W[0], s.W[1], 0);
    suctionValve.rotation.z = s.phiS * DEG;
    outletValve.rotation.z = s.phiO * DEG;

    waterCyl.scale.set(0.326, Math.max(0.001, s.pb - 0.001 - 0.672), Z1 - Z0);
    waterLevelL.scale.set(0.251, s.h - 2.05, Z1 - Z0);
    waterLevelR.scale.set(0.251, s.h - 2.05, Z1 - Z0);
    airL.position.y = s.h + 0.002;
    airR.position.y = s.h + 0.002;
    airL.scale.set(0.251, 2.45 - s.h - 0.002, Z1 - Z0);
    airR.scale.set(0.251, 2.45 - s.h - 0.002, Z1 - Z0);
    airDotMs.forEach(({ m, x, k }) => m.position.set(x, s.h + k * (2.7 - s.h), 0.07));

    pipeDots.place(s.pipeDots);
    passageDots.place(s.passageDots);
    tubeDots.place(s.tubeDots);
    jDots.place(s.jDots);
    cylDots.place(s.cylDots);
    fallDots1.place(s.fallDots1);
    fallDots2.place(s.fallDots2);

    arrowSuction.visible = s.phiS > 5;
    arrowPassage.visible = s.phiO > 5;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.2, 1.8, 5.9], target: [-0.2, 1.62, 0.14] },
    notes: () => [
      { label: '피스톤', value: cur.v > 0.02 ? '올라감(빨아들임)' : cur.v < -0.02 ? '내려감(밀어냄)' : '멈춤' },
      { label: '공기', value: h451(t + 0.01) > h451(t) ? '눌리는 중' : '펴지는 중' },
      { label: '공기 압력비(평균 1.00)', value: cur.ratio.toFixed(2) },
      { label: '나가는 물', value: '끊기지 않음' },
      {
        label: '메모',
        value:
          '피스톤이 내려가며 물을 밀어 넣으면 공기실 물이 높아지고 공기가 눌린다. 물이 들어오지 않는 동안에는 눌린 공기가 펴지며 물을 밀어낸다. 그래서 두 출구의 물이 끊기지 않는다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
