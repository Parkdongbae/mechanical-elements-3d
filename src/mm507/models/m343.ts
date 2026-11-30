// 343 직립 기관 평행 운동 — 크랭크가 돌면 연결 막대가 흔들 조각 가운데 M(피스톤 막대 꼭대기)을 오르내리고,
// 위·아래 두 반지름 막대 A 가 조각 두 끝을 반대 방향으로 잡아 M 이 곧은 세로선을 따르게 한다.
// 크랭크 각만 일정 회전, 나머지는 닫힌 식. 설계표 docs/mm507-sheets/343.md · 키트 kit/k343.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { zExt, zRod, zTube } from '../kit/k326';
import { K343, bracket343, flywheel343, link343, pedestal343, pin343, state343, type State343 } from '../kit/k343';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM343(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);
  const [LX, LY] = K343.LP;
  const [RX, RY] = K343.RP;
  const ZC = K343.ZC;

  // ── 고정: 틀(기둥 둘 + 들보) + 축 받침 + 반지름 막대 받침 둘 ──
  g.add(
    box(-0.92, -0.78, 0.18, 2.35, -0.1, 0.1, frameMat, 'columnL'),
    box(0.78, 0.92, 0.18, 2.35, -0.1, 0.1, frameMat, 'columnR'),
    box(-1.15, 1.15, 2.35, 2.59, -0.11, 0.11, frameMat, 'topBeam')
  );
  const pedestal = mesh(zExt(pedestal343(), -0.1, 0.1, 0.004), frameMat);
  pedestal.name = 'pedestal';
  const bracketL = mesh(zExt(bracket343('L'), -0.1, 0.1, 0.004), frameMat);
  bracketL.name = 'bracketL';
  const bracketR = mesh(zExt(bracket343('R'), -0.1, 0.1, 0.004), frameMat);
  bracketR.name = 'bracketR';
  g.add(pedestal, bracketL, bracketR);

  // ── 고정 핀 둘 ──
  const placePin = (name: string, p: THREE.Group, x: number, y: number): THREE.Group => {
    p.name = name;
    p.position.set(x, y, 0);
    markPin(p, [0, 0, 0]);
    g.add(p);
    return p;
  };
  placePin('pinL', pin343(-0.1, 0.205, [0.1, 0.14]), LX, LY);
  placePin('pinR', pin343(-0.1, 0.305, [0.1, 0.24]), RX, RY);

  // ── 크랭크 묶음: 축 + 팔 + 핀 + 뒤 플라이휠 ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K343.C[0], K343.C[1], 0);
  const axle = mesh(merge([zRod(0.05, -0.26, 0.114, 0, 0, 40), zTube(0.05, 0.075, 0.1, 0.114, 0, 40)]), steel());
  axle.name = 'crankAxle';
  const arm = mesh(zExt(stadiumShape(0, 0, K343.CRANK_R, 0, 0.065), 0.114, 0.154, 0.003), steel());
  arm.name = 'crankArm';
  const cPin = pin343(0.154, 0.355, [0.154, 0.29]);
  cPin.name = 'crankPin';
  cPin.position.set(K343.CRANK_R, 0, 0);
  markPin(cPin, [0, 0, 0]);
  crank.add(axle, arm, cPin, flywheel343());
  g.add(crank);

  // ── 막대·조각·십자머리 ──
  const conShape = link343(K343.ROD_L, 0.07, 0.06);
  const conRod = mesh(zExt(conShape, 0.29, 0.33, 0.002), steel());
  conRod.name = 'conRod';
  g.add(conRod);

  const vibGeo = zExt(link343(K343.LINK, 0.08, 0.06, [0, K343.LINK / 2, K343.LINK]), 0.19, 0.23, 0.002);
  vibGeo.translate(-K343.LINK / 2, 0, 0);
  const vibLink = mesh(vibGeo, brass());
  vibLink.name = 'vibLink';
  g.add(vibLink);

  const radiusA1 = mesh(zExt(link343(K343.ARM, 0.07, 0.055), 0.14, 0.18, 0.002), bronze());
  radiusA1.name = 'radiusA1';
  const radiusA2 = mesh(zExt(link343(K343.ARM, 0.07, 0.055), 0.24, 0.28, 0.002), bronze());
  radiusA2.name = 'radiusA2';
  radiusA1.position.set(LX, LY, 0);
  radiusA2.position.set(RX, RY, 0);
  g.add(radiusA1, radiusA2);

  const chShape = shapeFrom([[-0.06, -0.05], [0.06, -0.05], [0.06, 0.05], [-0.06, 0.05]]);
  chShape.holes.push(circlePath(0, 0, 0.032));
  const crossHead = mesh(zExt(chShape, 0.11, 0.19, 0.002), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);

  const pinM = placePin('pinM', pin343(0.11, 0.355, [0.23, 0.29]), 0, 0);
  const pinE1 = placePin('pinE1', pin343(0.14, 0.255, [0.18, 0.19]), 0, 0);
  const pinE2 = placePin('pinE2', pin343(0.19, 0.305, [0.23, 0.24]), 0, 0);

  // ── 피스톤 막대·피스톤 ──
  const pistonRod = mesh(lathe(rodProfile(0.035, -0.92, 0, 0.004, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.z = ZC;
  const piston = mesh(lathe(rodProfile(0.318, -0.07, 0, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  piston.position.z = ZC;
  g.add(pistonRod, piston);

  // ── 실린더(고정, 축 (0,·,0.15)) ──
  const cyl = (profile: [number, number][], mat: THREE.Material, name: string, segs = 64): THREE.Mesh => {
    const m = mesh(lathe(profile, segs), mat);
    m.name = name;
    m.position.set(0, 0, ZC);
    return m;
  };
  const wall = cyl(tubeProfile(0.32, 0.35, 0.22, 0.8), ghost(0x9fb4c8, 0.35), 'cylinder');
  wall.castShadow = false;
  g.add(
    wall,
    cyl(rodProfile(0.37, 0.18, 0.22, 0, 0.008), castIron(), 'cylBottom'),
    cyl(tubeProfile(0.037, 0.37, 0.8, 0.84, 0.008), castIron(), 'cylTop'),
    cyl(tubeProfile(0.037, 0.08, 0.84, 0.9, 0.006), bronze(), 'gland', 40)
  );

  // ── 회전 화살표 ──
  const arr = rotArrow(0.16, true);
  arr.position.set(0.45, 3.05, 0.3);
  g.add(arr);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('막대 A(위)', v(-1.45, 2.15, 0.7)), 'radiusA1'),
    leaderTo(tag('막대 A(아래)', v(1.4, 0.95, 0.7)), 'radiusA2'),
    leaderTo(tag('흔들 조각', v(-1.2, 1.45, 0.7)), 'vibLink'),
    leaderTo(tag('연결 막대', v(1.3, 2.05, 0.7)), 'conRod'),
    leaderTo(tag('크랭크', v(1.15, 2.75, 0.7)), 'crankArm'),
    leaderTo(tag('플라이휠', v(-1.2, 3.1, 0.7)), 'flywheel'),
    leaderTo(tag('피스톤 막대', v(-1.25, 0.85, 0.7)), 'pistonRod'),
    leaderTo(tag('실린더', v(1.15, 0.4, 0.7)), 'cylinder')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State343 = state343(0);
  const apply = (): void => {
    st = state343(t);
    const [mx, my] = st.M;
    crank.rotation.z = st.theta;
    conRod.position.set(st.P[0], st.P[1], 0);
    conRod.rotation.z = st.beta;
    pinM.position.set(mx, my, 0);
    crossHead.position.set(mx, my, 0);
    vibLink.position.set(mx, my, 0);
    vibLink.rotation.z = st.g;
    radiusA1.rotation.z = st.aL;
    radiusA2.rotation.z = st.aR;
    pinE1.position.set(st.E1[0], st.E1[1], 0);
    pinE2.position.set(st.E2[0], st.E2[1], 0);
    pistonRod.position.set(0, my - 0.05, ZC);
    piston.position.set(0, my - 0.97, ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.5, 1.85, 5.4], target: [0, 1.72, 0.15] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '피스톤 막대 꼭대기 높이', value: st.M[1].toFixed(3) },
        { label: '아래 반지름 막대 길이 오차', value: st.err.toFixed(4) + ' (핀 구멍 틈 0.002 안)' },
        { label: '흔들 조각 기울기', value: ((st.g * 180) / Math.PI - 90).toFixed(1) + '°' },
        { label: '원리', value: '위 반지름 막대 A 는 오른쪽으로, 아래 A 는 왼쪽으로 뻗어 두 끝이 그리는 호가 반대로 휘므로, 흔들 조각 가운데(피스톤 막대 꼭대기)는 곧게 오르내린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
