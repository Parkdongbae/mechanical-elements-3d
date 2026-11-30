// 339 직동 기관 평행 운동(스콧 러셀) — 크랭크가 연결 막대로 십자머리 C 를 오르내리고, 막대 B·C 의 한 끝 B 는 고정 홈 D 속을 미끄러지며
// 가운데 A 를 짧은 반지름 막대(F·A)가 잡아(FA = AB = AC), C 는 F 를 지나는 세로선을 정확히 곧게 움직인다.
// 크랭크 각만 일정 회전, 나머지는 닫힌 식. 설계표 docs/mm507-sheets/339.md · 키트 kit/k339.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { K339, frame339, link339, slotBracket339, state339, taperArm339, type State339 } from '../kit/k339';
import { zExt, zHex, zRod, zTube } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const F = K339.F;
const XC = 0.35;
const ZP = K339.ZP;

export default function buildM339(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const stMat = paint(0x5b6e7a);

  // ── 고정: 틀, 홈 받침 D, 크랭크 축 받침 ──
  const frame = mesh(zExt(frame339(), -0.24, -0.14, 0.004), stMat);
  frame.name = 'frame';
  const slotD = mesh(zExt(slotBracket339(), -0.14, -0.06, 0.004), paint(0x7d8f9b));
  slotD.name = 'slotD';
  const bearing = mesh(zTube(0.046, 0.11, -0.14, 0.09, 0, 48), stMat);
  bearing.name = 'bearing';
  bearing.position.set(XC, K339.K[1], 0);
  g.add(frame, slotD, bearing);

  // ── 미끄럼쇠 B(brass, 한 메시): 몸 + 앞·뒤 날개 ──
  const slideB = mesh(
    merge([
      new THREE.BoxGeometry(0.12, 0.08, 0.08).translate(0, 0, -0.1),
      new THREE.BoxGeometry(0.16, 0.13, 0.02).translate(0, 0, -0.05),
      new THREE.BoxGeometry(0.16, 0.13, 0.02).translate(0, 0, -0.15)
    ]),
    brass()
  );
  slideB.name = 'slideB';
  g.add(slideB);

  const pin = (name: string, parts: THREE.BufferGeometry[]): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    for (const geo of parts) p.add(mesh(geo, steel()));
    markPin(p, [0, 0, 0]);
    return p;
  };
  const pinB = pin('pinB', [zRod(0.025, -0.14, 0.09, 0.003, 0.003, 32), zTube(0.025, 0.04, -0.04, 0.05, 0, 32), zHex(0.05, 0.09, 0.115)]);
  const pinF = pin('pinF', [zRod(0.025, -0.24, 0.02, 0.003, 0.003, 32), zTube(0.025, 0.05, -0.14, -0.02, 0, 32), zHex(0.05, 0.02, 0.04)]);
  pinF.position.set(F[0], F[1], 0);
  const pinA = pin('pinA', [zRod(0.025, -0.045, 0.09, 0.003, 0.003, 32), zHex(0.05, -0.045, -0.02), zTube(0.025, 0.04, 0.02, 0.05, 0, 32), zHex(0.05, 0.09, 0.115)]);
  g.add(pinB, pinF, pinA);

  // ── 반지름 막대 F·A(brass), 막대 B·C(steel) ──
  const radiusBar = mesh(zExt(link339(K339.AA), -0.02, 0.02, 0.003, 24), brass());
  radiusBar.name = 'radiusBar';
  radiusBar.position.set(F[0], F[1], 0);
  const barShape = stadiumShape(0, 0, 2 * K339.AA, 0, 0.09);
  barShape.holes.push(circlePath(0, 0, 0.027), circlePath(K339.AA, 0, 0.027), circlePath(2 * K339.AA, 0, 0.027));
  const barBC = mesh(zExt(barShape, 0.05, 0.09, 0.003, 24), steel());
  barBC.name = 'barBC';
  g.add(radiusBar, barBC);

  // ── 십자머리 C·핀 ──
  const crossHead = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06).translate(0, 0, 0.14), steel());
  crossHead.name = 'crossHead';
  const crossPin = pin('crossPin', [
    zRod(0.025, 0.05, 0.23, 0.003, 0.003, 32),
    zTube(0.025, 0.04, 0.09, 0.11, 0, 32),
    zTube(0.025, 0.04, 0.17, 0.19, 0, 32),
    zHex(0.05, 0.23, 0.255)
  ]);
  g.add(crossHead, crossPin);

  // ── 크랭크 묶음(축·팔·핀) ──
  const crankGroup = new THREE.Group();
  crankGroup.name = 'crankGroup';
  crankGroup.position.set(XC, K339.K[1], 0);
  const crankShaft = new THREE.Group();
  crankShaft.name = 'crankShaft';
  crankShaft.add(
    mesh(zRod(0.044, -0.26, 0.17, 0.003, 0, 40), steel()),
    mesh(zTube(0.044, 0.07, -0.26, -0.24, 0, 40), steel()),
    mesh(zTube(0.044, 0.07, 0.09, 0.13, 0, 40), steel())
  );
  const armShape = shapeFrom(taperArm339(K339.CRANK_R, 0.08, 0.05));
  armShape.holes.push(circlePath(0, 0, 0.044), circlePath(K339.CRANK_R, 0, 0.025));
  const crankArm = mesh(zExt(armShape, 0.13, 0.17, 0.003, 24), steel());
  crankArm.name = 'crankArm';
  const crankPin = new THREE.Group();
  crankPin.name = 'crankPin';
  crankPin.position.set(K339.CRANK_R, 0, 0);
  crankPin.add(mesh(zRod(0.025, 0.13, 0.23, 0.003, 0.003, 32), steel()), mesh(zTube(0.025, 0.04, 0.17, 0.19, 0, 32), steel()), mesh(zHex(0.05, 0.23, 0.255), steel()));
  markPin(crankPin, [0, 0, 0]);
  markPin(crankGroup, [0, 0, 0]);
  crankGroup.add(crankShaft, crankArm, crankPin);
  g.add(crankGroup);

  // ── 연결 막대 ──
  const conRod = mesh(zExt(link339(K339.ROD_L), 0.19, 0.23, 0.003, 24), steel());
  conRod.name = 'conRod';
  g.add(conRod);

  // ── 피스톤 막대·피스톤 ──
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, K339.LP - 0.06, 0, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.set(XC, 0, ZP);
  const piston = mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  piston.position.set(XC, 0, ZP);
  g.add(pistonRod, piston);

  // ── 실린더(고정) ──
  const cyl = new THREE.Group();
  cyl.position.set(XC, 0, ZP);
  const wall = mesh(lathe(tubeProfile(0.2, 0.22, 0.22, 1.08), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.25, 0.18, 0.22, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.032, 0.25, 1.08, 1.12, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.032, 0.07, 1.12, 1.2, 0.006), 40), bronze());
  gland.name = 'gland';
  cyl.add(wall, bottom, top, gland);
  g.add(cyl);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('홈 D', v(-1.75, 1.7, 0.45)), 'slotD'),
    leaderTo(tag('막대 B·C', v(-1.1, 2.35, 0.45)), 'barBC'),
    leaderTo(tag('반지름 막대 F·A', v(-1.05, 1.2, 0.45)), 'radiusBar'),
    leaderTo(tag('고정 핀 F', v(1.45, 1.95, 0.45)), 'pinF'),
    leaderTo(tag('피스톤 막대', v(1.4, 1.4, 0.45)), 'pistonRod'),
    leaderTo(tag('연결 막대', v(1.4, 2.45, 0.45)), 'conRod'),
    leaderTo(tag('크랭크', v(-0.55, 3.25, 0.45)), 'crankArm'),
    leaderTo(tag('실린더', v(1.3, 0.6, 0.45)), 'cylinder'),
    leaderTo(tag('틀', v(1.3, 3.05, 0.45)), 'frame')
  );

  let st: State339 = state339(0);
  const apply = (): void => {
    st = state339(t);
    crankGroup.rotation.z = st.psi;
    conRod.position.set(XC, st.Cy, 0);
    conRod.rotation.z = Math.atan2(st.Kp[1] - st.Cy, st.Kp[0] - XC);
    crossHead.position.set(XC, st.Cy, 0);
    crossPin.position.set(XC, st.Cy, 0);
    slideB.position.set(st.B[0], F[1], 0);
    pinB.position.set(st.B[0], F[1], 0);
    barBC.position.set(st.B[0], F[1], 0);
    barBC.rotation.z = -st.theta;
    pinA.position.set(st.A[0], st.A[1], 0);
    radiusBar.rotation.z = Math.PI + st.theta;
    pistonRod.position.y = st.Cy - K339.LP;
    piston.position.y = st.Cy - K339.LP - 0.06;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.72, 5.4], target: [-0.05, 1.72, 0.05] },
    notes: () => {
      const deg = (((st.psi * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.Cy.toFixed(3) },
        { label: '막대 B·C 기울기', value: ((st.theta * 180) / Math.PI).toFixed(1) + '°' },
        { label: '곧은 선 편차', value: '0 (FA = AB = AC)' },
        { label: '원리', value: 'A 가 F 를 중심으로 도는 원 위에 있고 FA = AB = AC 라서, B 가 F 높이의 홈을 따라 가면 C 는 F 를 지나는 세로선 위만 움직인다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
