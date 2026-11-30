// 345 거꾸로 요동(진자) 기관 — 실린더가 위 끝 트러니언에 매달려 흔들리고, 아래로 나온 피스톤 막대가 바닥의 크랭크 핀에 바로 걸린다.
// 크랭크 각만 일정 회전, 실린더 각·피스톤 위치는 닫힌 식. 설계표 docs/mm507-sheets/345.md · 키트 kit/k345.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { paint, steel } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { zExt, zHex, zRod, zTube } from '../kit/k326';
import { K345, crankStand345, cylinder345, piston345, state345, type State345 } from '../kit/k345';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM345(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 고정: 기둥 둘 + 위 베어링 막대 + 크랭크 받침 ──
  g.add(box(-1.1, -0.98, 0.18, 3.09, -0.29, -0.25, frameMat, 'postL'), box(0.98, 1.1, 0.18, 3.09, -0.29, -0.25, frameMat, 'postR'));
  const bs = shapeFrom([[-1.1, 2.91], [1.1, 2.91], [1.1, 3.09], [-1.1, 3.09]]);
  bs.holes.push(circlePath(0, K345.O[1], 0.052));
  const bearingBeam = mesh(zExt(bs, -0.25, -0.13, 0.006), frameMat);
  bearingBeam.name = 'bearingBeam';
  const crankStand = mesh(zExt(crankStand345(), -0.1, 0.1, 0.004), frameMat);
  crankStand.name = 'crankStand';
  g.add(bearingBeam, crankStand);

  // ── 크랭크 묶음 ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K345.C[0], K345.C[1], 0);
  const axle = mesh(merge([zRod(0.05, -0.12, 0.16, 0, 0, 40), zTube(0.05, 0.08, -0.12, -0.1, 0, 40), zTube(0.05, 0.09, 0.1, 0.16, 0, 40)]), steel());
  axle.name = 'crankAxle';
  const arm = mesh(zExt(stadiumShape(0, 0, K345.CRANK_R, 0, 0.075), 0.16, 0.215, 0.003), steel());
  arm.name = 'crankArm';
  const cPin = new THREE.Group();
  cPin.name = 'crankPin';
  cPin.position.set(K345.CRANK_R, 0, 0);
  cPin.add(mesh(merge([zRod(0.035, 0.215, 0.315, 0, 0.003, 28), zTube(0.035, 0.05, 0.215, 0.23, 0, 32), zHex(0.07, 0.29, 0.315, 0.035)]), steel()));
  markPin(cPin, [0, 0, 0]);
  crank.add(axle, arm, cPin);
  g.add(crank);

  // ── 실린더 묶음·피스톤 묶음 ──
  const cylGroup = cylinder345();
  cylGroup.name = 'cylGroup';
  cylGroup.position.set(K345.O[0], K345.O[1], 0);
  const pistonGroup = piston345();
  pistonGroup.name = 'pistonGroup';
  markPin(pistonGroup, [0, 0, 0]);
  g.add(cylGroup, pistonGroup);

  const arr = rotArrow(0.18, true);
  arr.position.set(0.62, 0.8, 0.3);
  g.add(arr);

  g.add(
    leaderTo(tag('실린더', v(-1.35, 2.2, 0.7)), 'cylinder'),
    leaderTo(tag('피스톤', v(1.35, 2.3, 0.7)), 'piston'),
    leaderTo(tag('피스톤 막대', v(1.4, 1.35, 0.7)), 'pistonRod'),
    leaderTo(tag('크랭크', v(1.2, 0.55, 0.7)), 'crankArm'),
    leaderTo(tag('트러니언', v(-1.3, 3.0, 0.7)), 'trunnionBoss'),
    leaderTo(tag('고정 베어링', v(1.4, 3.0, 0.7)), 'bearingBeam')
  );

  let st: State345 = state345(0);
  const apply = (): void => {
    st = state345(t);
    crank.rotation.z = st.theta;
    cylGroup.rotation.z = st.gamma;
    pistonGroup.position.set(st.P[0], st.P[1], 0);
    pistonGroup.rotation.z = st.gamma;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.5, 1.85, 5.2], target: [0, 1.75, 0.2] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '실린더 기울기', value: ((st.gamma * 180) / Math.PI).toFixed(1) + '°' },
        { label: '트러니언 ↔ 크랭크 핀', value: st.s.toFixed(3) },
        { label: '피스톤 위치(트러니언 기준)', value: st.pistonLocal.toFixed(3) },
        { label: '원리', value: '실린더가 위 끝 트러니언에 매달려 진자처럼 흔들리고, 아래로 나온 피스톤 막대가 바닥의 크랭크를 직접 돌린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
