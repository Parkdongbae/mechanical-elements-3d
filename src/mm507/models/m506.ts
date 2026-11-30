// 506 두 끝이 모두 도는 기어열 — 구동축 A 하나로 b·c 와 g·f 를 반대로 돌리고, 팔 k·l 은 두 빠르기의 평균으로 돈다.
// 설계표 docs/mm507-sheets/506.md · 키트 kit/k506.ts. 모든 자세는 시간 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { bevel506, state506 } from '../kit/k506';
import { brass, castIron, chrome, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const O = v(0, 0.8, 0.275);
const SEG = 48;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}
/** 축들이 놓인 깊이(z 0.275)로 옮긴다 */
function atZ<T extends THREE.Object3D>(o: T): T {
  o.position.z = O.z;
  return o;
}
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** x 축 원기둥 */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, SEG);
  g.rotateZ(PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** y 축 원기둥 */
function cylY(r: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, SEG);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** y 축 관 */
function tubeY(rIn: number, rOut: number, y0: number, y1: number): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, y0, y1), SEG);
}
/** x 축 관(로컬 y → x) */
function tubeX(rIn: number, rOut: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = tubeY(rIn, rOut, x0, x1);
  g.rotateZ(-PI / 2);
  return g;
}

interface GearDef {
  teeth: number;
  mate: number;
  module: number;
  face: number;
  blank: number;
  bore: number;
  phase: number;
  color: number;
}
const GEARS: Record<string, GearDef> = {
  h: { teeth: 36, mate: 40, module: 0.024, face: 0.07, blank: 0.025, bore: 0.027, phase: 0, color: 0x2f6fb0 },
  g: { teeth: 40, mate: 36, module: 0.024, face: 0.07, blank: 0.025, bore: 0.038, phase: 4.5, color: 0xe8632c },
  a: { teeth: 26, mate: 40, module: 0.018, face: 0.06, blank: 0.03, bore: 0.027, phase: 90 / 13, color: 0x6aaee6 },
  b: { teeth: 40, mate: 26, module: 0.018, face: 0.06, blank: 0.025, bore: 0.043, phase: 4.5, color: 0x2fa36b },
  c: { teeth: 25, mate: 20, module: 0.0156, face: 0.045, blank: 0.015, bore: 0.043, phase: 0, color: 0x8fd19e },
  d: { teeth: 20, mate: 25, module: 0.0156, face: 0.045, blank: 0.018, bore: 0.028, phase: 9, color: 0x6a3fa8 },
  e: { teeth: 16, mate: 20, module: 0.011, face: 0.035, blank: 0.012, bore: 0.028, phase: 0, color: 0xc08fe8 },
  f: { teeth: 20, mate: 16, module: 0.011, face: 0.035, blank: 0.012, bore: 0.038, phase: 9, color: 0xf5c451 }
};

/** 기어 하나를 틀(방향) 안에 넣어 돌려준다. 틀 위치 = ±A(그 기어의 꼭짓점 거리), 축 이름이 위치 방향 */
function gearIn(key: string, orient: [number, number, number], sign: 1 | -1, axisName: 'x' | 'y'): THREE.Group {
  const d = GEARS[key]!;
  const delta = Math.atan(d.teeth / d.mate);
  const R = (d.teeth * d.module) / 2;
  const A = R / Math.tan(delta);
  const gear = bevel506({
    teeth: d.teeth,
    module: d.module,
    delta,
    face: d.face,
    blank: d.blank,
    bore: d.bore,
    color: d.color,
    bodyName: `gear${key.toUpperCase()}Body`,
    markName: `mark${key.toUpperCase()}`
  });
  gear.rotation.z = d.phase * DEG;
  const frame = new THREE.Group();
  frame.name = `frame${key.toUpperCase()}`;
  frame.rotation.set(orient[0], orient[1], orient[2]);
  frame.add(gear);
  if (axisName === 'x') frame.position.set(sign * A, 0, 0);
  else frame.position.set(0, sign * A, 0);
  return frame;
}

export default function buildM506(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정: 바닥판 · ㄷ 자 틀 · 받침 ──
  g.add(named(mesh(boxGeo(-1.2, 0.8, 0.178, 0.28, 0.02, 0.53), castIron()), 'basePlate'));
  // 틀은 A 축 높이에서 위아래 두 조각으로 나뉘고, 그 사이를 구멍 뚫린 축받이 블록이 잇는다(축이 지나갈 진짜 구멍)
  const frameLow: V2[] = [
    [-1.02, 0.278], [-0.62, 0.278], [-0.62, 0.702], [-0.76, 0.702], [-0.76, 0.62], [-0.84, 0.4], [-0.95, 0.31]
  ];
  const frameUp: V2[] = [
    [-0.62, 0.898], [-0.62, 1.22], [-0.6, 1.27], [-0.55, 1.29], [-0.078, 1.29], [-0.078, 1.42],
    [-0.64, 1.42], [-0.7, 1.405], [-0.745, 1.36], [-0.76, 1.3], [-0.76, 0.898]
  ];
  const frameGeo = merge([extrude(shapeFrom(frameLow), 0.12), extrude(shapeFrom(frameUp), 0.12)]);
  g.add(atZ(named(mesh(frameGeo, paint(0x46525e)), 'frame')));
  // A 축받이: 네모 블록(x −0.764 ~ −0.616)과 양쪽 둥근 보스, 모두 구멍 r 0.0295(축 0.028)
  const blockShape = shapeFrom([[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]]);
  blockShape.holes.push(circlePath(0, 0, 0.0295));
  const blockGeo = extrude(blockShape, 0.148);
  blockGeo.rotateY(PI / 2);
  blockGeo.translate(-0.69, 0, 0);
  const bossGeo = merge([blockGeo, tubeX(0.0295, 0.075, -0.79, -0.762), tubeX(0.0295, 0.075, -0.618, -0.587)]);
  bossGeo.translate(0, O.y, 0);
  g.add(atZ(named(mesh(bossGeo, darkSteel()), 'bossA')));
  const sq = shapeFrom([[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]]);
  sq.holes.push(circlePath(0, 0, 0.0235));
  const topGeo = extrude(sq, 1.422 - 1.288);
  topGeo.rotateX(PI / 2);
  topGeo.translate(0, (1.288 + 1.422) / 2, 0);
  g.add(atZ(named(mesh(topGeo, darkSteel()), 'topBearing')));
  const stepGeo = merge([cylY(0.11, 0.279, 0.32), tubeY(0.0235, 0.055, 0.318, 0.46)]);
  g.add(atZ(named(mesh(stepGeo, darkSteel()), 'stepBearing')));

  // ── 구동 묶음 driveA ──
  const driveA = named(new THREE.Group(), 'driveA');
  driveA.position.copy(O);
  setMM(driveA, { axis: 'x' });
  driveA.add(gearIn('h', [0, PI / 2, 0], -1, 'x'));
  driveA.add(gearIn('a', [0, PI / 2, 0], -1, 'x'));
  driveA.add(named(mesh(cylX(0.028, -0.885, -0.3), paint(0xd5dae0)), 'shaftBar'));
  driveA.add(mesh(tubeX(0.027, 0.055, -0.585, -0.503), darkSteel()));
  driveA.add(mesh(cylX(0.045, -0.312, -0.297), darkSteel()));
  driveA.add(mesh(tubeX(0.027, 0.055, -0.872, -0.792), darkSteel()));
  const crankGeo = extrude(stadiumShape(0, 0, 0, -0.3, 0.035), 0.035);
  crankGeo.rotateY(PI / 2);
  crankGeo.translate(-0.8475, 0, 0);
  driveA.add(named(mesh(crankGeo, steel()), 'crankArm'));
  const pin = cylX(0.014, -0.91, -0.835);
  pin.translate(0, -0.3, 0);
  driveA.add(mesh(pin, steel()));
  const handleGeo = lathe(rodProfile(0.032, 0, 0.13, 0.015, 0.008), 32);
  handleGeo.rotateZ(-PI / 2);
  handleGeo.translate(-1.03, -0.3, 0);
  driveA.add(named(mesh(handleGeo, brass()), 'handle'));
  g.add(driveA);

  // ── 아래 묶음 lowerBC ──
  const lowerBC = named(new THREE.Group(), 'lowerBC');
  lowerBC.position.copy(O);
  setMM(lowerBC, { axis: 'y' });
  lowerBC.add(gearIn('b', [-PI / 2, 0, 0], -1, 'y'));
  lowerBC.add(gearIn('c', [-PI / 2, 0, 0], -1, 'y'));
  lowerBC.add(mesh(tubeY(0.043, 0.16, -0.204, -0.168), paint(0x2fa36b))); // 안은 대롱(0.045)이 채우고, 대롱 구멍 0.0235 로 축이 지난다
  lowerBC.add(mesh(tubeY(0.0235, 0.045, -0.264, -0.1265), darkSteel()));
  g.add(lowerBC);

  // ── 위 묶음 upperFG ──
  const upperFG = named(new THREE.Group(), 'upperFG');
  upperFG.position.copy(O);
  setMM(upperFG, { axis: 'y' });
  upperFG.add(gearIn('g', [PI / 2, 0, 0], 1, 'y'));
  upperFG.add(gearIn('f', [PI / 2, 0, 0], 1, 'y'));
  upperFG.add(named(mesh(tubeY(0.0235, 0.04, 0.062, 0.47), paint(0xe8632c)), 'sleeveFG'));
  upperFG.add(mesh(boxGeo(0.034, 0.0425, 0.12, 0.36, -0.009, 0.009), paint(0xffffff))); // 대롱의 하얀 줄(f·g 의 바퀴 수를 셈)
  g.add(upperFG);

  // ── 팔 묶음 shaftMN ──
  const shaftMN = named(new THREE.Group(), 'shaftMN');
  shaftMN.position.copy(O);
  setMM(shaftMN, { axis: 'y' });
  shaftMN.add(named(mesh(cylY(0.022, -0.478, 0.7), paint(0xd5dae0)), 'mainShaft'));
  shaftMN.add(named(mesh(tubeY(0.021, 0.045, -0.055, 0.06), paint(0x30343a)), 'armHub'));
  shaftMN.add(named(mesh(cylX(0.018, 0.03, 0.258), chrome()), 'armRod'));
  shaftMN.add(named(mesh(cylX(0.034, 0.237, 0.262), paint(0xf2b619)), 'armTip'));
  shaftMN.add(mesh(tubeY(0.021, 0.04, -0.1245, -0.107), darkSteel()));
  shaftMN.add(mesh(tubeY(0.021, 0.065, -0.29, -0.266), darkSteel()));
  shaftMN.add(named(mesh(boxGeo(0.012, 0.17, 0.652, 0.676, -0.012, 0.012), paint(0xf2b619)), 'flagN'));

  const planetDE = named(new THREE.Group(), 'planetDE');
  setMM(planetDE, { axis: 'x' });
  planetDE.add(gearIn('d', [0, -PI / 2, 0], 1, 'x'));
  planetDE.add(gearIn('e', [0, -PI / 2, 0], 1, 'x'));
  planetDE.add(named(mesh(tubeX(0.019, 0.03, 0.047, 0.235), paint(0x6a3fa8)), 'sleeveDE'));
  shaftMN.add(planetDE);
  g.add(shaftMN);

  // ── 회전 화살표 ──
  const arrA = rotArrow(0.17, true);
  arrA.rotation.y = PI / 2;
  arrA.position.set(-1.12, 0.8, 0.275);
  const arrArm = rotArrow(0.16, true);
  arrArm.rotation.x = -PI / 2;
  arrArm.position.set(0, 1.56, 0.275);
  g.add(arrA, arrArm);

  // ── 이름표 13 ──
  g.add(
    leaderTo(tag('A 구동축', v(-1.22, 1.24, 0.3)), 'shaftBar'),
    leaderTo(tag('h', v(-0.98, 1.45, 0.3)), 'gearHBody'),
    leaderTo(tag('a', v(-0.5, 0.06, 0.3)), 'gearABody'),
    leaderTo(tag('k', v(-0.4, 1.6, 0.3)), 'armHub'),
    leaderTo(tag('n', v(0.36, 1.62, 0.3)), 'mainShaft'),
    leaderTo(tag('g', v(0.78, 1.42, 0.3)), 'gearGBody'),
    leaderTo(tag('f', v(0.82, 1.18, 0.3)), 'gearFBody'),
    leaderTo(tag('d', v(0.8, 0.99, 0.3)), 'gearDBody'),
    leaderTo(tag('e', v(0.8, 0.81, 0.3)), 'gearEBody'),
    leaderTo(tag('l', v(0.8, 0.63, 0.3)), 'armTip'),
    leaderTo(tag('c', v(0.82, 0.46, 0.3)), 'gearCBody'),
    leaderTo(tag('b', v(0.82, 0.3, 0.3)), 'gearBBody'),
    leaderTo(tag('m', v(0.3, 0.06, 0.3)), 'stepBearing')
  );

  let theta = 0;
  const apply = (): void => {
    const s = state506(tm);
    theta = s.theta;
    driveA.rotation.x = s.theta;
    lowerBC.rotation.y = s.bc;
    upperFG.rotation.y = s.fg;
    shaftMN.rotation.y = s.arm;
    planetDE.rotation.x = s.de;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '구동축 A 가 돈 바퀴', value: (theta / (2 * PI)).toFixed(2) },
      { label: '아래 b, c 가 돈 바퀴', value: ((-0.65 * theta) / (2 * PI)).toFixed(2) },
      { label: '위 f, g 가 돈 바퀴', value: ((0.9 * theta) / (2 * PI)).toFixed(2) },
      { label: '팔 k, l 이 돈 바퀴', value: ((0.125 * theta) / (2 * PI)).toFixed(3) + ' (위아래의 평균)' },
      { label: '원리', value: 'b 와 g 가 서로 반대로 돌고 팔은 (−0.65 + 0.90) ÷ 2 = 0.125. A 여덟 바퀴에 팔 한 바퀴' },
      { label: '바꾼 꼴', value: 'g 를 축에 박고 f 를 헐겁게 하면 A : 팔 : f = 1 : 0.90 : 2.45' },
      { label: '메모', value: '원문에 잇수가 없어 판화의 비에 가깝게 정했고, 팔이 a 에 부딪히지 않게 안쪽 기어를 조금 줄임. 노란 깃은 보충' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.0, 1.2, 2.95], target: [-0.2, 0.83, 0.27] }
  };
}
