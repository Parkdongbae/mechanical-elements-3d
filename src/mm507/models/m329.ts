// 329 유성 기어 피스톤 안내 — 지름이 반인 톱니바퀴 B 가 고정 안쪽 톱니 D 안을 구르면 B 테두리의 손목 핀이
// D 의 세로 지름 위만 오르내리고 피스톤 막대가 곧게 선다(카르다노 원). 설계표 docs/mm507-sheets/329.md · 키트 kit/k329
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, internalGear, leaderTo, rotArrow, spurGear, tag } from '../kit';
import { K329, state329, wristArm329, wristLocal329 } from '../kit/k329';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, circlePts, extrude, hexPrism, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

const K = K329;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 축이 Y 인 회전체를 Z 축으로 눕힌다(+Y → +Z) */
function zLathe(profile: V2[], segs = 64): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rz = 0): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(w, h, d);
  b.rotateZ(rz);
  b.translate(x, y, z);
  return b;
}

export default function buildM329(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [ox, oy] = K.O;

  // ── 축 보스(고정) ──
  const boss = mesh(zLathe(tubeProfile(0.047, 0.1, -0.3, -0.2)), darkSteel());
  boss.name = 'shaftBoss';
  boss.position.set(ox, oy, 0);
  g.add(boss);

  // ── 축 묶음(판 C 각 φ 만 일정 회전) ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(ox, oy, 0);
  const shaft = mesh(zLathe(rodProfile(0.045, -0.3, -0.08, 0, 0.006), 40), steel());
  shaft.name = 'mainShaft';
  const fly = mesh(zLathe(tubeProfile(1.02, 1.1, -0.198, -0.152, 0.01), 128), castIron());
  fly.name = 'flywheel';
  const flyMark = mesh(box(0.12, 0.03, 0.006, 1.06, 0, -0.149), paint(0xf2b619));
  flyMark.name = 'flywheelMark';
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    spokeGeos.push(box(0.94, 0.08, 0.03, 0, 0, -0.175).translate(0.56, 0, 0).rotateZ(a));
  }
  const spokes = mesh(merge(spokeGeos), castIron());
  spokes.name = 'flywheelSpokes';
  const hub = mesh(zLathe(tubeProfile(0.045, 0.1, -0.198, -0.105, 0.004), 48), castIron());
  hub.name = 'flywheelHub';
  const plateShape = new THREE.Shape();
  plateShape.absarc(0, 0, 0.33, 0, Math.PI * 2, false);
  const plate = mesh(extrude(plateShape, 0.038, 0.003, 64), steel());
  plate.name = 'plateC';
  plate.position.z = -0.091;
  const plateMark = mesh(box(0.1, 0.025, 0.006, -0.2, 0, -0.069), paint(0xf2b619));
  plateMark.name = 'plateMark';
  const crankPin = mesh(zLathe(rodProfile(0.033, -0.09, 0.05, 0, 0.003), 32), steel());
  crankPin.name = 'crankPin';
  crankPin.position.set(K.E, 0, 0);
  crank.add(shaft, fly, flyMark, spokes, hub, plate, plateMark, crankPin);
  g.add(crank);

  // ── 안쪽 톱니 D(고정) ──
  const ringD = internalGear(K.D_TEETH, K.MODULE, { width: 0.09, wall: 0.08 });
  ringD.name = 'ringD';
  ringD.position.set(ox, oy, -0.005);
  ringD.children[0]!.name = 'ringDBody';
  g.add(ringD);

  // ── 톱니바퀴 B + 손목 팔 + 손목 핀 ──
  const gearB = spurGear(K.B_TEETH, K.MODULE, { width: 0.1, spokes: 4, driver: true });
  gearB.name = 'gearB';
  gearB.children[0]!.name = 'gearBBody';
  const arm = mesh(extrude(wristArm329(), 0.025, 0, 48), steel());
  arm.name = 'wristArm';
  arm.position.z = 0.0805;
  const [wx, wy] = wristLocal329();
  const nutGeo = hexPrism(0.05, 0.025, true, true, 0);
  nutGeo.rotateX(Math.PI / 2);
  nutGeo.translate(0, 0, 0.1575 - 0.12);
  const wristPin = mesh(merge([zLathe(rodProfile(0.025, 0.09 - 0.12, 0.148 - 0.12, 0, 0), 32), nutGeo]), steel());
  wristPin.name = 'wristPin';
  wristPin.position.set(wx, wy, 0.12);
  gearB.add(arm, wristPin);
  g.add(gearB);

  // ── 피스톤 막대 A(손목 핀에 매달려 평행 이동) ──
  const pg = new THREE.Group();
  pg.name = 'pistonGroup';
  const eyeShape = new THREE.Shape();
  eyeShape.absarc(0, 0, 0.05, 0, Math.PI * 2, false);
  eyeShape.holes.push(circlePath(0, 0, 0.027));
  const eye = mesh(extrude(eyeShape, 0.05, 0.003, 48), steel());
  eye.name = 'rodEye';
  const rod = mesh(lathe(rodProfile(0.025, -K.ROD_DROP - 0.01, -0.04, 0, 0), 32), steel());
  rod.name = 'pistonRod';
  const piston = mesh(lathe(rodProfile(0.128, 0, 0.06, 0.005, 0.005), 64), brass());
  piston.name = 'piston';
  piston.position.y = -1.35;
  pg.add(eye, rod, piston);
  pg.position.z = 0.12;
  g.add(pg);

  // ── 실린더(고정, 반투명 벽) ──
  const cyl = new THREE.Group();
  cyl.position.set(0, 0, 0.12);
  const wall = mesh(lathe(tubeProfile(0.13, 0.16, 0.23, 1.33), 64), ghost(0x9fb4c8, 0.35));
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.19, 0.18, 0.23, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.027, 0.19, 1.33, 1.37, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.027, 0.06, 1.37, 1.45, 0.006), 48), bronze());
  gland.name = 'gland';
  cyl.add(wall, bottom, top, gland);
  g.add(cyl);

  // ── 다리와 발 ──
  for (const s of [-1, 1]) {
    const legShape = stadiumShape(s * 0.7, oy, s * 1.12, 0.305, 0.05);
    const legGeo = extrude([legShape, shapeFrom(circlePts(0.08, 40, s * 0.7, oy))], 0.09, 0, 48);
    const leg = mesh(legGeo, castIron());
    leg.name = s < 0 ? 'legL' : 'legR';
    leg.position.z = -0.005;
    const foot = mesh(new THREE.BoxGeometry(0.16, 0.08, 0.11), castIron());
    foot.name = s < 0 ? 'footL' : 'footR';
    foot.position.set(s * 1.12, 0.22, -0.005);
    g.add(leg, foot);
  }

  const arrow = rotArrow(0.2, true);
  arrow.position.set(-0.85, 2.85, 0.2);
  g.add(arrow);

  g.add(
    leaderTo(tag('플라이휠', v(-1.5, 3.1, 0.35)), 'flywheel'),
    leaderTo(tag('톱니바퀴 B', v(-1.55, 2.45, 0.35)), 'gearBBody'),
    leaderTo(tag('실린더', v(-1.1, 0.7, 0.35)), 'cylinder'),
    leaderTo(tag('손목 핀', v(1.35, 3.1, 0.35)), 'wristPin'),
    leaderTo(tag('안쪽 톱니 D', v(1.55, 2.55, 0.35)), 'ringDBody'),
    leaderTo(tag('판 C', v(1.4, 1.95, 0.35)), 'plateC'),
    leaderTo(tag('피스톤 막대 A', v(1.4, 1.3, 0.35)), 'pistonRod')
  );

  let cur = state329(0);
  const pose = (): void => {
    cur = state329(t);
    crank.rotation.z = cur.phi;
    gearB.position.set(cur.Q[0], cur.Q[1], 0);
    gearB.rotation.z = cur.psi;
    pg.position.y = cur.W[1];
  };
  pose();

  return {
    group: g,
    view: { pos: [0, 1.72, 5.4], target: [0, 1.72, 0] },
    notes: () => {
      const deg = ((((cur.phi * 180) / Math.PI) % 360) + 360) % 360;
      return [
        { label: '판 C 각', value: deg.toFixed(0) + '°' },
        { label: '손목 핀 높이', value: cur.W[1].toFixed(3) },
        { label: '손목 핀 가로 위치', value: '0.000 (언제나)' },
        { label: '이 수', value: 'B 20 · D 40 (지름 1 : 2)' },
        { label: '원리(카르다노 원)', value: '지름이 반인 바퀴가 안쪽 톱니를 따라 구르면 그 테두리의 한 점은 큰 바퀴의 지름 위를 곧게 왕복한다 — 그래서 막대가 똑바로 선다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
