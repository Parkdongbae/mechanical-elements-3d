// 327 롤러 안내 평행 운동 — 326(크랭크·연결 막대·실린더) 과 같되 십자머리의 미끄럼쇠 대신 롤러 둘이
// 틀에 붙은 곧은 안내 막대 A, A 안쪽 면을 미끄러지지 않고 굴러 십자머리를 곧게 안내한다.
// 크랭크 각만 일정 회전, 십자머리 높이·롤러 구름각·막대 기울기는 닫힌 식. 설계표 docs/mm507-sheets/327.md · 키트 kit/k327.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, stadiumShape, tubeProfile, hexPrism } from '../../models/parts/geom';
import { K327, roller327, state327, taperArm, zExt, zHex, zRod, zTube } from '../kit/k327';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 축 받침: 들보 위 사각 + 위가 반원(반지름 0.13), 축 구멍 0.052 */
function pedestalGeometry(): THREE.BufferGeometry {
  const cy = K327.C[1];
  const s = new THREE.Shape();
  s.moveTo(-0.15, 2.06);
  s.lineTo(0.15, 2.06);
  s.lineTo(0.15, cy);
  s.lineTo(0.13, cy);
  s.absarc(0, cy, 0.13, 0, Math.PI, false);
  s.lineTo(-0.13, cy);
  s.lineTo(-0.15, cy);
  s.closePath();
  s.holes.push(circlePath(0, cy, 0.052));
  return zExt(s, -0.05, 0.15, 0.003, 32);
}

/** 연결 막대 윤곽 — 아래 눈(0,0)·위 눈(0,0.95), 구멍 0.037 */
function conRodShape(): THREE.Shape {
  const s = stadiumShape(0, 0, 0, K327.ROD_L, 0.065);
  s.holes.push(circlePath(0, 0, 0.037), circlePath(0, K327.ROD_L, 0.037));
  return s;
}

export default function buildM327(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 고정: 기둥 둘·들보·축 받침 ──
  g.add(box(-0.54, -0.4, 0.18, 1.98, -0.05, 0.15, frameMat, 'colL'));
  g.add(box(0.4, 0.54, 0.18, 1.98, -0.05, 0.15, frameMat, 'colR'));
  g.add(box(-1.05, 1.05, 1.98, 2.06, -0.05, 0.15, frameMat, 'beam'));
  const pedestal = mesh(pedestalGeometry(), frameMat);
  pedestal.name = 'pedestal';
  g.add(pedestal);

  // ── 고정: 안내 막대 A 둘(밝은 쇠) + 볼트 머리 ──
  g.add(box(-0.4, -0.362, 0.95, 1.75, 0.02, 0.08, steel(), 'guideL'));
  g.add(box(0.362, 0.4, 0.95, 1.75, 0.02, 0.08, steel(), 'guideR'));
  const bolts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const y of [0.98, 1.72]) {
      const b = zHex(0.034, 0.08, 0.095);
      b.translate(sx * 0.381, y, 0);
      bolts.push(b);
    }
  }
  const guideBolts = mesh(merge(bolts), darkSteel());
  guideBolts.name = 'guideBolts';
  g.add(guideBolts);

  // ── 크랭크 축 묶음(축 받침에 꿴 축 + 크랭크 팔 + 핀 + 뒤의 플라이휠) ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K327.C[0], K327.C[1], 0);
  const axle = mesh(zRod(0.05, -0.22, 0.19, 0.01, 0.01, 40), steel());
  axle.name = 'crankAxle';
  const arm = mesh(zExt(taperArm(K327.CRANK_R, 0.075, 0.06), 0.154, 0.194, 0.003), steel());
  arm.name = 'crankArm';
  const cPin = new THREE.Group();
  cPin.name = 'crankPin';
  cPin.position.set(K327.CRANK_R, 0, 0.225);
  cPin.add(mesh(zRod(0.035, -0.055, 0.043, 0, 0.004, 24), steel()), mesh(zHex(0.07, 0.025, 0.05, 0.034), darkSteel()));
  markPin(cPin, [0, 0, 0]);
  const fly = mesh(zTube(0.9, 0.98, -0.18, -0.1, 0.01, 96), castIron());
  fly.name = 'flywheel';
  const flyMark = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.006), paint(0xf2b619));
  flyMark.name = 'flywheelMark';
  flyMark.position.set(0.94, 0, -0.097);
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (const deg of [45, 135, 225, 315]) {
    const b = new THREE.BoxGeometry(0.8, 0.07, 0.06);
    b.translate(0.51, 0, -0.14);
    b.rotateZ((deg * Math.PI) / 180);
    spokeGeos.push(b);
  }
  const spokes = mesh(merge(spokeGeos), castIron());
  spokes.name = 'flywheelSpokes';
  const hubG = lathe(tubeProfile(0.05, 0.12, -0.2, -0.08, 0.004), 48);
  hubG.rotateX(Math.PI / 2);
  const hub = mesh(hubG, castIron());
  hub.name = 'flywheelHub';
  crank.add(axle, arm, cPin, fly, flyMark, spokes, hub);
  g.add(crank);

  // ── 십자머리 묶음: 가운데 덩어리·가로 막대·굴대·와셔·핀 ──
  const head = new THREE.Group();
  head.name = 'crosshead';
  const crossHub = box(-0.06, 0.06, -0.09, 0.066, 0.0, 0.124, steel(), 'crossHub');
  const crossBar = mesh(zExt(stadiumShape(-K327.ROLLER_X, 0, K327.ROLLER_X, 0, 0.07), 0.096, 0.126, 0.002), steel());
  crossBar.name = 'crossBar';
  head.add(crossHub, crossBar);
  for (const sd of [-1, 1]) {
    const nm = sd < 0 ? 'L' : 'R';
    const ax = mesh(zRod(0.02, -0.004, 0.12, 0, 0, 24), darkSteel());
    ax.name = `axle${nm}`;
    ax.position.set(sd * K327.ROLLER_X, 0, 0);
    const wa = mesh(zTube(0.02, 0.035, -0.004, 0.004, 0, 32), steel());
    wa.name = `washer${nm}`;
    wa.position.set(sd * K327.ROLLER_X, 0, 0);
    head.add(ax, wa);
  }
  const xPin = new THREE.Group();
  xPin.name = 'crossPin';
  xPin.position.set(0, 0, 0.225);
  xPin.add(
    mesh(zRod(0.035, -0.105, 0.043, 0, 0.004, 24), steel()),
    mesh(zTube(0.035, 0.06, -0.101, -0.025, 0, 40), steel()),
    mesh(zHex(0.07, 0.025, 0.05, 0.034), darkSteel())
  );
  markPin(xPin, [0, 0, 0]);
  head.add(xPin);
  g.add(head);

  // ── 롤러 둘(청동, 밝게) ──
  const rollerMat = bronze();
  const rollerL = roller327(rollerMat);
  rollerL.name = 'rollerL';
  const rollerR = roller327(rollerMat);
  rollerR.name = 'rollerR';
  g.add(rollerL, rollerR);

  // ── 연결 막대·피스톤 막대·피스톤 ──
  const conRod = mesh(zExt(conRodShape(), -0.025, 0.025, 0.002, 32), steel());
  conRod.name = 'conRod';
  g.add(conRod);
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 0.71, 0.004, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(piston);

  // ── 실린더(고정) ──
  const ZC = 0.05;
  const cylMat = ghost(0x9fb4c8, 0.35);
  const cyl = mesh(lathe(tubeProfile(0.2, 0.24, 0.22, 0.84), 64), cylMat);
  cyl.castShadow = false;
  cyl.name = 'cylinder';
  const cylBottom = mesh(lathe(rodProfile(0.27, 0.18, 0.22, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylTop = mesh(lathe(tubeProfile(0.037, 0.27, 0.84, 0.88, 0.008), 64), castIron());
  cylTop.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.037, 0.07, 0.88, 0.98, 0.006), 40), bronze());
  gland.name = 'gland';
  const cylBoltGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const b = hexPrism(0.04, 0.02, true, true, 0);
    const a = (k * Math.PI) / 3;
    b.translate(0.235 * Math.cos(a), 0.89, 0.235 * Math.sin(a));
    cylBoltGeos.push(b);
  }
  const cylBolts = mesh(merge(cylBoltGeos), steel());
  cylBolts.name = 'cylBolts';
  for (const m of [cyl, cylBottom, cylTop, gland, cylBolts]) {
    m.position.set(0, 0, ZC);
    g.add(m);
  }

  // ── 회전 화살표 ──
  const arr = rotArrow(0.18, true);
  arr.position.set(-0.45, 2.62, 0.28);
  g.add(arr);

  // ── 이름표 8(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('플라이휠', v(-1.5, 3.05, 0.35)), 'flywheel'),
    leaderTo(tag('십자머리', v(-1.4, 1.75, 0.35)), 'crossBar'),
    leaderTo(tag('안내 막대 A', v(-1.4, 1.25, 0.35)), 'guideL'),
    leaderTo(tag('실린더', v(-1.15, 0.55, 0.35)), 'cylinder'),
    leaderTo(tag('크랭크', v(1.4, 2.85, 0.35)), 'crankArm'),
    leaderTo(tag('연결 막대', v(1.45, 2.25, 0.35)), 'conRod'),
    leaderTo(tag('롤러', v(1.2, 1.4, 0.35)), 'rollerR'),
    leaderTo(tag('피스톤 막대', v(1.35, 0.85, 0.35)), 'pistonRod')
  );

  let st = state327(0);
  const apply = (): void => {
    st = state327(t);
    const { theta, Sy, beta, phiL, phiR } = st;
    crank.rotation.z = theta;
    head.position.y = Sy;
    rollerL.position.set(-K327.ROLLER_X, Sy, 0);
    rollerR.position.set(K327.ROLLER_X, Sy, 0);
    rollerL.rotation.z = phiL;
    rollerR.rotation.z = phiR;
    conRod.position.set(0, Sy, 0.225);
    conRod.rotation.z = -beta;
    pistonRod.position.set(0, Sy - 0.8, ZC);
    piston.position.set(0, Sy - 0.83, ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.72, 5.4], target: [0, 1.72, 0] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.Sy.toFixed(3) },
        { label: '롤러 구름각', value: ((st.phiL * 180) / Math.PI).toFixed(0) + '°' },
        { label: '연결 막대 기울기', value: ((st.beta * 180) / Math.PI).toFixed(1) + '°' },
        { label: '원리', value: '롤러가 곧은 안내 막대 A 위를 미끄러지지 않고 굴러(구름각 = 이동 거리 ÷ 롤러 반지름) 마찰이 적다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
