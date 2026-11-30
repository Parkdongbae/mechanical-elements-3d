// 328 카트라이트의 평행 운동 — 같은 두 톱니바퀴가 반대로 돌고 크랭크가 거울처럼 달려
// 두 연결 막대가 늘 같은 기울기 — 십자머리는 수평인 채 곧게 오르내린다. 오른쪽 바퀴 밑 피니언·플라이휠.
// 설계표 docs/mm507-sheets/328.md · 키트 kit/k328.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, spurGear, tag } from '../kit';
import { markPin } from '../kit/mm';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { K328, crank328, crossHead328, rod328, state328 } from '../kit/k328';
import { zExt, zHex, zRod, zTube } from '../kit/k327';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 들보 한 몸: 가로 상자 + 귀 둘(위 끝 반원이 반지름 0.09 축 받침), 귀 구멍 0.056 */
function beamGeometry(): THREE.BufferGeometry {
  const gx = K328.GEAR_X;
  const gy = K328.YG;
  const s = new THREE.Shape();
  s.moveTo(-1.1, 2.13);
  s.lineTo(1.1, 2.13);
  s.lineTo(1.1, 2.34);
  s.lineTo(gx + 0.09, 2.34);
  s.lineTo(gx + 0.09, gy);
  s.absarc(gx, gy, 0.09, 0, Math.PI, false);
  s.lineTo(gx - 0.09, 2.34);
  s.lineTo(-gx + 0.09, 2.34);
  s.lineTo(-gx + 0.09, gy);
  s.absarc(-gx, gy, 0.09, 0, Math.PI, false);
  s.lineTo(-gx - 0.09, 2.34);
  s.lineTo(-1.1, 2.34);
  s.closePath();
  s.holes.push(circlePath(-gx, gy, 0.056), circlePath(gx, gy, 0.056));
  return zExt(s, -0.03, 0.07, 0.003, 32);
}

/** 짧은 축 — 바퀴 구멍 0.0546 · 귀 구멍 0.056 에 0.054 로 꿰임 */
function stub(name: string): THREE.Mesh {
  const m = mesh(zRod(0.054, -0.168, 0.108, 0.008, 0.008, 32), steel());
  m.name = name;
  return m;
}

export default function buildM328(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  g.add(box(-1.1, -1.0, 0.18, 2.13, -0.03, 0.07, frameMat, 'colL'));
  g.add(box(1.0, 1.1, 0.18, 2.13, -0.03, 0.07, frameMat, 'colR'));
  const beam = mesh(beamGeometry(), frameMat);
  beam.name = 'beam';
  g.add(beam);

  // ── 왼쪽 바퀴 묶음(구동, bronze) ──
  const gearL = new THREE.Group();
  gearL.name = 'gearL';
  gearL.position.set(-K328.GEAR_X, K328.YG, 0);
  const gL = spurGear(K328.TEETH, K328.MODULE, { width: 0.1, spokes: 4, driver: true });
  gL.position.z = -0.1;
  (gL.children[0] as THREE.Object3D).name = 'gearLBody';
  gearL.add(gL, stub('stubL'), crank328('L'));
  g.add(gearL);

  // ── 오른쪽 바퀴 묶음(크랭크는 18° 돌려 박아 거울) ──
  const gearR = new THREE.Group();
  gearR.name = 'gearR';
  gearR.position.set(K328.GEAR_X, K328.YG, 0);
  const gR = spurGear(K328.TEETH, K328.MODULE, { width: 0.1, spokes: 4 });
  gR.position.z = -0.1;
  (gR.children[0] as THREE.Object3D).name = 'gearRBody';
  const crankRG = crank328('R');
  crankRG.name = 'crankRGroup';
  crankRG.rotation.z = K328.CRANK_R_OFFSET;
  gearR.add(gR, stub('stubR'), crankRG);
  g.add(gearR);

  // ── 피니언·플라이휠 묶음 ──
  const fly = new THREE.Group();
  fly.name = 'flyGroup';
  fly.position.set(K328.PINION_C[0], K328.PINION_C[1], 0);
  const shaft = shaftZ(0, 0, -0.035, 0.024);
  shaft.name = 'flyShaft';
  const pinion = spurGear(K328.PINION_TEETH, K328.MODULE, { width: 0.1, spokes: 0 });
  pinion.name = 'pinion';
  pinion.position.z = -0.1;
  (pinion.children[0] as THREE.Object3D).name = 'pinionBody';
  const rim = mesh(zTube(1.02, 1.1, -0.21, -0.174, 0.01, 96), castIron());
  rim.name = 'flywheel';
  const spk: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.BoxGeometry(0.95, 0.08, 0.025);
    b.translate(0.555, 0, -0.1925);
    b.rotateZ((i * Math.PI) / 2);
    spk.push(b);
  }
  const spokes = mesh(merge(spk), castIron());
  spokes.name = 'flywheelSpokes';
  const hub = mesh(zTube(0.024, 0.09, -0.198, -0.152, 0.004, 48), castIron());
  hub.name = 'flywheelHub';
  const mark = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.006), paint(0xf2b619));
  mark.name = 'flywheelMark';
  mark.position.set(1.06, 0, -0.171);
  fly.add(shaft, pinion, rim, spokes, hub, mark);
  g.add(fly);

  // ── 십자머리·핀·연결 막대 ──
  const head = mesh(crossHead328(), steel());
  head.name = 'crossHead';
  g.add(head);
  const pins: THREE.Group[] = [];
  const rods: THREE.Mesh[] = [];
  for (const sd of [-1, 1]) {
    const nm = sd < 0 ? 'L' : 'R';
    const p = new THREE.Group();
    p.name = `pinX${nm}`;
    p.add(
      mesh(zRod(0.025, -0.06, 0.04, 0, 0.003, 24), steel()),
      mesh(zTube(0.025, 0.04, -0.03, -0.02, 0, 32), steel()),
      mesh(zHex(0.05, 0.02, 0.045, 0.024), darkSteel())
    );
    markPin(p, [0, 0, 0]);
    g.add(p);
    pins.push(p);
    const r = mesh(zExt(rod328(), -0.02, 0.02, 0.002, 32), steel());
    r.name = `rod${nm}`;
    g.add(r);
    rods.push(r);
  }

  // ── 피스톤 막대·피스톤·실린더 ──
  const ZC = 0.092;
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, 0.82, 0.004, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  const piston = mesh(lathe(rodProfile(0.168, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(pistonRod, piston);
  const cyl = mesh(lathe(tubeProfile(0.17, 0.2, 0.22, 1.0), 64), ghost(0x9fb4c8, 0.35));
  cyl.castShadow = false;
  cyl.name = 'cylinder';
  const cylBottom = mesh(lathe(rodProfile(0.22, 0.18, 0.22, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylTop = mesh(lathe(tubeProfile(0.032, 0.22, 1.0, 1.04, 0.008), 64), castIron());
  cylTop.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.032, 0.06, 1.04, 1.12, 0.006), 40), bronze());
  gland.name = 'gland';
  for (const m of [cyl, cylBottom, cylTop, gland]) {
    m.position.set(0, 0, ZC);
    g.add(m);
  }

  const arr = rotArrow(0.2, true);
  arr.position.set(-0.95, 2.95, 0.2);
  g.add(arr);

  g.add(
    leaderTo(tag('톱니바퀴 C', v(-1.4, 3.05, 0.35)), 'gearLBody'),
    leaderTo(tag('크랭크 A', v(-1.45, 2.2, 0.35)), 'crankL'),
    leaderTo(tag('연결 막대', v(-1.4, 1.55, 0.35)), 'rodL'),
    leaderTo(tag('실린더', v(-1.1, 0.6, 0.35)), 'cylinder'),
    leaderTo(tag('플라이휠', v(2.0, 3.15, 0.35)), 'flywheel'),
    leaderTo(tag('피니언', v(2.0, 2.55, 0.35)), 'pinionBody'),
    leaderTo(tag('십자머리', v(1.2, 1.45, 0.35)), 'crossHead'),
    leaderTo(tag('피스톤 막대 B', v(1.4, 0.8, 0.35)), 'pistonRod')
  );

  let st = state328(0);
  const apply = (): void => {
    st = state328(t);
    const { alpha, thetaR, thetaP, Y, gamma } = st;
    gearL.rotation.z = alpha;
    gearR.rotation.z = thetaR;
    fly.rotation.z = thetaP;
    head.position.y = Y;
    for (let i = 0; i < 2; i++) {
      const sd = i === 0 ? -1 : 1;
      pins[i]!.position.set(sd * K328.HALF_W, Y, 0.14);
      rods[i]!.position.set(sd * K328.HALF_W, Y, 0.14);
      rods[i]!.rotation.z = sd * gamma;
    }
    pistonRod.position.set(0, Y - 0.88, ZC);
    piston.position.set(0, Y - 0.94, ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.35, 1.8, 5.8], target: [0.35, 1.8, 0] },
    notes: () => {
      const a = (((st.alpha * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '왼쪽 크랭크 각', value: a.toFixed(0) + '°' },
        { label: '오른쪽 크랭크 각', value: ((((180 - a) % 360) + 360) % 360).toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.Y.toFixed(3) },
        { label: '연결 막대 기울기', value: '±' + Math.abs((st.gamma * 180) / Math.PI).toFixed(1) + '° (좌우 같음)' },
        { label: '원리', value: '같은 두 바퀴가 반대로 돌고 크랭크가 거울처럼 달려 두 막대가 늘 같은 기울기 — 옆으로 미는 힘이 상쇄되어 십자머리가 곧게 오르내린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
