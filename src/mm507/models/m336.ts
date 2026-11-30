// 336 선박 측면 레버 평행 운동 배열 — 아래 측면 레버가 흔들리면 세로 막대·평행 막대·측면 막대·레버가 평행사변형을 이루고,
// 위 흔들 축의 짧은 팔이 P 를 거의 곧게 이끌어 십자머리 C 가 곧은 세로선을 따라 오르내린다.
// 레버 각만 시간표, 나머지는 원–원 교점 닫힌 식. 설계표 docs/mm507-sheets/336.md · 키트 kit/k336.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, paint, steel } from '../../models/materials';
import { circlePath, lathe, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';
import { K336, doubleTaper, link336, pin336, postShape, state336, taperArm336, zExt, zHex, zRod, zTube, cylinder336, type State336 } from '../kit/k336';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM336(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);
  const [OX, OY] = K336.O;
  const [FX, FY] = K336.F;

  // ── 레버 받침(고정) + 레버 축 핀 ──
  const standShape = postShape(-1.32, -0.86, 0.18, OX, OY, 0.09, -1.0);
  standShape.holes.push(circlePath(OX, OY, 0.056));
  const leverStand = mesh(zExt(standShape, 0.3, 0.4), frameMat);
  leverStand.name = 'leverStand';
  g.add(leverStand);

  const leverPin = new THREE.Group();
  leverPin.name = 'leverPin';
  leverPin.position.set(OX, OY, 0);
  leverPin.add(
    mesh(zRod(0.054, 0.3, 0.522, 0, 0, 40), steel()),
    mesh(zTube(0.054, 0.08, 0.4, 0.42, 0, 40), steel()),
    mesh(zHex(0.12, 0.5, 0.525, 0.054), steel())
  );
  g.add(leverPin);

  // ── 측면 레버(bronze, 이중 테이퍼, 원점 O) ──
  const leverShape = shapeFrom(doubleTaper(2.0, 0.08, 0.75, 0.08, 0.16));
  leverShape.holes.push(circlePath(0, 0, 0.056), circlePath(0.8, 0, 0.027), circlePath(2.0, 0, 0.027));
  const leverGroup = new THREE.Group();
  leverGroup.name = 'leverGroup';
  leverGroup.position.set(OX, OY, 0);
  const sideLever = mesh(zExt(leverShape, 0.42, 0.48), bronze());
  sideLever.name = 'sideLever';
  leverGroup.add(sideLever);
  markPin(leverGroup, [0, 0, 0]);
  g.add(leverGroup);

  // ── 흔들 축 기둥(고정) ──
  const colShape = postShape(0.12, 0.42, 0.18, FX, FY, 0.09, 0.36);
  colShape.holes.push(circlePath(FX, FY, 0.046));
  const column = mesh(zExt(colShape, -0.05, 0.15), frameMat);
  column.name = 'column';
  g.add(column);

  // ── 흔들 축 묶음: 축 + 칼라 둘 + 너트 + 반지름 팔 ──
  const rockGroup = new THREE.Group();
  rockGroup.name = 'rockGroup';
  rockGroup.position.set(FX, FY, 0);
  const rockShaft = mesh(zRod(0.044, -0.07, 0.505, 0, 0, 40), steel());
  rockShaft.name = 'rockShaft';
  rockGroup.add(rockShaft);
  const collarB = mesh(zTube(0.044, 0.07, -0.07, -0.05, 0, 40), steel());
  const collarF = mesh(zTube(0.044, 0.07, 0.15, 0.17, 0, 40), steel());
  collarB.name = 'rockCollarB';
  collarF.name = 'rockCollarF';
  rockGroup.add(collarB, collarF, mesh(zHex(0.1, 0.48, 0.505, 0.044), steel()));
  const armShape = shapeFrom(taperArm336(K336.RF, 0.07, 0.045));
  armShape.holes.push(circlePath(0, 0, 0.044), circlePath(K336.RF, 0, 0.027));
  const radiusArm = mesh(zExt(armShape, 0.42, 0.48), brass());
  radiusArm.name = 'radiusArm';
  rockGroup.add(radiusArm);
  markPin(rockGroup, [0, 0, 0]);
  g.add(rockGroup);

  // ── 핀 Q·E·P, 십자머리 핀 ──
  const pinQ = pin336(0.42, 0.54);
  pinQ.name = 'pinQ';
  const pinE = pin336(0.42, 0.54);
  pinE.name = 'pinE';
  const pinP = new THREE.Group();
  pinP.name = 'pinP';
  pinP.add(
    mesh(zRod(0.025, 0.42, 0.622, 0, 0, 24), steel()),
    mesh(zTube(0.025, 0.04, 0.48, 0.5, 0, 24), steel()),
    mesh(zTube(0.025, 0.04, 0.54, 0.56, 0, 24), steel()),
    mesh(zHex(0.05, 0.6, 0.625, 0.025), steel())
  );
  const crossPin = new THREE.Group();
  crossPin.name = 'crossPin';
  crossPin.add(
    mesh(zRod(0.025, 0.15, 0.622, 0, 0, 24), steel()),
    mesh(zTube(0.025, 0.045, 0.15, 0.5, 0, 32), steel()),
    mesh(zTube(0.025, 0.04, 0.54, 0.56, 0, 24), steel()),
    mesh(zHex(0.05, 0.6, 0.625, 0.025), steel())
  );
  for (const p of [pinQ, pinE, pinP, crossPin]) {
    markPin(p, [0, 0, 0]);
    g.add(p);
  }

  // ── 막대 넷: 세로 막대·측면 막대(steel), 평행 막대(brass) ──
  const rodQP = mesh(zExt(link336(K336.H), 0.5, 0.54), steel());
  rodQP.name = 'rodQP';
  const sideRod = mesh(zExt(link336(K336.H), 0.5, 0.54), steel());
  sideRod.name = 'sideRod';
  const parRod = mesh(zExt(link336(K336.PC), 0.56, 0.6), brass());
  parRod.name = 'parRod';
  g.add(rodQP, sideRod, parRod);

  // ── 십자머리·피스톤 막대·피스톤 ──
  const crossHead = mesh(new THREE.BoxGeometry(0.2, 0.12, 0.14).translate(0, 0, 0.08), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, 0.744), 32), steel());
  pistonRod.name = 'pistonRod';
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.268, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(piston);

  // ── 실린더(고정) ──
  g.add(cylinder336(K336.X0, K336.ZC, 2.2));

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('측면 레버', v(-1.95, 0.8, 0.7)), 'sideLever'),
    leaderTo(tag('흔들 축', v(-1.05, 3.35, 0.7)), 'rockShaft'),
    leaderTo(tag('반지름 팔', v(0.45, 3.36, 0.7)), 'radiusArm'),
    leaderTo(tag('평행 막대', v(1.55, 2.95, 0.7)), 'parRod'),
    leaderTo(tag('측면 막대', v(1.6, 1.5, 0.7)), 'sideRod'),
    leaderTo(tag('세로 막대', v(-1.65, 1.95, 0.7)), 'rodQP'),
    leaderTo(tag('실린더', v(1.65, 0.7, 0.7)), 'cylinder'),
    leaderTo(tag('피스톤 막대', v(1.62, 2.28, 0.7)), 'pistonRod'),
    leaderTo(tag('십자머리', v(0.05, 2.35, 0.7)), 'crossHead')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State336 = state336(0);
  const apply = (): void => {
    st = state336(t);
    const { phi, Q, E, P, C, psi, beta } = st;
    leverGroup.rotation.z = phi;
    rockGroup.rotation.z = psi;
    pinQ.position.set(Q[0], Q[1], 0);
    pinE.position.set(E[0], E[1], 0);
    pinP.position.set(P[0], P[1], 0);
    rodQP.position.set(Q[0], Q[1], 0);
    rodQP.rotation.z = beta;
    sideRod.position.set(E[0], E[1], 0);
    sideRod.rotation.z = beta;
    parRod.position.set(P[0], P[1], 0);
    parRod.rotation.z = phi;
    crossHead.position.set(K336.X0, C[1], 0);
    crossPin.position.set(K336.X0, C[1], 0);
    pistonRod.position.set(K336.X0, C[1] - 0.802, K336.ZC);
    piston.position.set(K336.X0, C[1] - 0.86, K336.ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [1.2, 1.8, 6.0], target: [-0.15, 1.72, 0.25] },
    notes: () => [
      { label: '레버 각', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '십자머리 높이', value: st.C[1].toFixed(3) },
      { label: '곧은 선 편차', value: (st.C[0] - K336.X0).toFixed(4) + ' (최대 0.0002)' },
      { label: '흔들 축 각', value: ((st.psi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '원리', value: '세로 막대·평행 막대·측면 막대·레버가 평행사변형 — 흔들 축 팔이 P 를 거의 곧게 이끌고 평행사변형이 그 길을 두 배 반으로 키워 십자머리가 곧게 오르내린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
