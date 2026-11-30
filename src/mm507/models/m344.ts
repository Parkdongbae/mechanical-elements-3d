// 344 요동 기관 — 실린더가 길이 가운데 트러니언으로 고정 베어링에 걸려 흔들리고, 피스톤 막대가 크랭크 핀에 바로 걸린다(안내 없음).
// 크랭크 각만 일정 회전, 실린더 각·피스톤 위치는 닫힌 식. 설계표 docs/mm507-sheets/344.md · 키트 kit/k344.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { paint, steel } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { zExt, zHex, zRod, zTube } from '../kit/k326';
import { K344, crankBeam344, cylinder344, piston344, state344, type State344 } from '../kit/k344';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM344(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 고정: 기둥 둘 + 베어링 막대 + 크랭크 축 받침 막대 ──
  g.add(box(-1.07, -0.95, 0.18, 2.635, -0.29, -0.24, frameMat, 'postL'), box(0.95, 1.07, 0.18, 2.635, -0.29, -0.24, frameMat, 'postR'));
  const bs = shapeFrom([[-1.07, 1.03], [1.07, 1.03], [1.07, 1.21], [-1.07, 1.21]]);
  bs.holes.push(circlePath(0, K344.O[1], 0.052));
  const bearingBeam = mesh(zExt(bs, -0.24, -0.1, 0.006), frameMat);
  bearingBeam.name = 'bearingBeam';
  const crankBeam = mesh(zExt(crankBeam344(), -0.24, -0.1, 0.006), frameMat);
  crankBeam.name = 'crankBeam';
  g.add(bearingBeam, crankBeam);

  // ── 크랭크 묶음 ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K344.C[0], K344.C[1], 0);
  const axle = mesh(merge([zRod(0.05, -0.26, 0.15, 0, 0, 40), zTube(0.05, 0.08, -0.26, -0.24, 0, 40), zTube(0.05, 0.08, -0.1, -0.08, 0, 40)]), steel());
  axle.name = 'crankAxle';
  const arm = mesh(zExt(stadiumShape(0, 0, K344.CRANK_R, 0, 0.075), 0.15, 0.205, 0.003), steel());
  arm.name = 'crankArm';
  const cPin = new THREE.Group();
  cPin.name = 'crankPin';
  cPin.position.set(K344.CRANK_R, 0, 0);
  cPin.add(mesh(merge([zRod(0.035, 0.205, 0.305, 0, 0.003, 28), zTube(0.035, 0.05, 0.205, 0.22, 0, 32), zHex(0.07, 0.28, 0.305, 0.035)]), steel()));
  markPin(cPin, [0, 0, 0]);
  crank.add(axle, arm, cPin);
  g.add(crank);

  // ── 실린더 묶음·피스톤 묶음 ──
  const cylGroup = cylinder344();
  cylGroup.name = 'cylGroup';
  cylGroup.position.set(K344.O[0], K344.O[1], 0);
  const pistonGroup = piston344();
  pistonGroup.name = 'pistonGroup';
  markPin(pistonGroup, [0, 0, 0]);
  g.add(cylGroup, pistonGroup);

  const arr = rotArrow(0.18, true);
  arr.position.set(-0.6, 2.95, 0.3);
  g.add(arr);

  g.add(
    leaderTo(tag('실린더', v(1.25, 0.55, 0.7)), 'cylinder'),
    leaderTo(tag('피스톤', v(1.3, 1.2, 0.7)), 'piston'),
    leaderTo(tag('피스톤 막대', v(1.35, 2.05, 0.7)), 'pistonRod'),
    leaderTo(tag('크랭크', v(1.2, 2.9, 0.7)), 'crankArm'),
    leaderTo(tag('트러니언', v(-1.3, 1.55, 0.7)), 'trunnionBoss'),
    leaderTo(tag('고정 베어링', v(-1.35, 0.85, 0.7)), 'bearingBeam')
  );

  let st: State344 = state344(0);
  const apply = (): void => {
    st = state344(t);
    crank.rotation.z = st.theta;
    cylGroup.rotation.z = st.gamma;
    pistonGroup.position.set(st.P[0], st.P[1], 0);
    pistonGroup.rotation.z = st.gamma;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.5, 1.85, 5.0], target: [0, 1.75, 0.2] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '실린더 기울기', value: ((st.gamma * 180) / Math.PI).toFixed(1) + '°' },
        { label: '트러니언 ↔ 크랭크 핀', value: st.s.toFixed(3) },
        { label: '피스톤 위치(실린더 가운데 기준)', value: st.pistonLocal.toFixed(3) },
        { label: '원리', value: '피스톤 막대가 크랭크 핀에 바로 걸려 있어, 크랭크가 돌면 실린더 전체가 트러니언을 중심으로 막대 쪽으로 기울며 따라간다 — 십자머리·안내가 필요 없다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
