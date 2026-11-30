// 436 죵발 터빈 — 위 관의 물이 통 안으로 들어와 고정된 노란 안내 날개 사이를 지나며 오른쪽으로 꺾이고,
// 아래 빨간 버킷 바퀴를 밀어 돌린 뒤 통 아래 못으로 떨어진다. 통 앞 절반은 속이 보이게 유리.
// 설계표 docs/mm507-sheets/436.md · 키트 kit/k436.ts. 바퀴 각 θ = (π/2)·t 하나만 시간표, 물 입자는 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K436, GUIDE, RUNNER, N_CASING, N_PIPE, curvedBlade436, flowArrow436, state436 } from '../kit/k436';
import { brass, bronze, castIron, glass, glow, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const { AX, ZC } = K436;

/** 상자: 각 축의 최소·최대 */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 세로 원기둥(축선 기준 로컬 좌표) */
function cylGeo(r: number, y0: number, y1: number, segs = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 다각형(x, y)을 z0 ~ z1 로 압출 */
function polyGeo(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function onAxis<T extends THREE.Object3D>(o: T): T {
  o.position.set(AX, 0, ZC);
  return o;
}

export default function buildM436(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  const iron = castIron();
  const water = (op: number): THREE.Material => glass(0x3a8fd8, op);

  // ── 다리·통·뚜껑·베어링·들보·축 끝 받침 ──
  const legs = [
    [-0.1964, 0.6286],
    [-0.1964, -0.0786],
    [-0.9036, -0.0786],
    [-0.9036, 0.6286]
  ].map(([x, z]) => boxGeo(x! - 0.03, x! + 0.03, 0.18, 0.4, z! - 0.03, z! + 0.03));
  g.add(named(mesh(merge(legs), iron), 'legs'));

  const tubeP = (y0: number, y1: number): V2[] => tubeProfile(0.49, 0.51, y0, y1);
  g.add(onAxis(named(mesh(lathe(tubeP(0.4, 2.5), 64, 110 * DEG, 160 * DEG), iron), 'casingBack')));
  g.add(onAxis(named(mesh(lathe(tubeP(0.4, 2.5), 64, 270 * DEG, 160 * DEG), glass(0xcfe8ff, 0.18)), 'casingFront')));
  const sideGeo = merge([lathe(tubeP(0.4, 1.76), 16, 70 * DEG, 40 * DEG), lathe(tubeP(2.31, 2.5), 16, 70 * DEG, 40 * DEG)]);
  g.add(onAxis(named(mesh(sideGeo, iron), 'casingSide')));

  g.add(onAxis(named(mesh(cylGeo(0.525, 2.5, 2.54), iron), 'cover')));
  g.add(onAxis(named(mesh(cylGeo(0.09, 2.54, 2.64), iron), 'topBearing')));
  g.add(named(mesh(boxGeo(-1.05, -0.05, 0.4, 0.48, 0.225, 0.325), iron), 'bridge'));
  g.add(onAxis(named(mesh(cylGeo(0.07, 0.48, 0.58), iron), 'footstep')));

  // ── 안내 고리 a(고정) ──
  g.add(onAxis(named(mesh(cylGeo(0.27, 0.93, 1.23), steel()), 'guideDrum')));
  g.add(onAxis(named(mesh(cylGeo(0.08, 1.23, 1.28), steel()), 'guideBoss')));
  const vaneGeo = curvedBlade436(GUIDE, 0.265, 0.492, 0.014);
  const vaneMat = paint(0xf2c230);
  const vaneFront = onAxis(named(mesh(vaneGeo, vaneMat), 'guideVaneFront'));
  g.add(vaneFront);
  const vanes = onAxis(named(new THREE.Group(), 'guideVanes'));
  for (let i = 1; i < 16; i++) {
    const m = mesh(vaneGeo, vaneMat);
    m.rotation.y = i * 22.5 * DEG;
    vanes.add(m);
  }
  g.add(vanes);

  // ── 돌개 바퀴 c ──
  const runner = onAxis(named(new THREE.Group(), 'runner'));
  runner.add(named(mesh(cylGeo(0.27, 0.62, 0.92), bronze()), 'runnerDrum'));
  const bladeGeo = curvedBlade436(RUNNER, 0.265, 0.48, 0.014);
  const bladeMat = paint(0xd8432f);
  const blades = named(new THREE.Group(), 'runnerBlades');
  for (let j = 0; j < 22; j++) {
    const m = mesh(bladeGeo, bladeMat);
    m.rotation.y = j * (360 / 22) * DEG;
    blades.add(m);
  }
  runner.add(blades);
  g.add(runner);

  // ── 축·덧테·동력 풀리(함께 돎) ──
  const spin = onAxis(named(new THREE.Group(), 'shaftSpin'));
  spin.add(named(mesh(cylGeo(0.04, 0.58, 3.0, 32), steel()), 'shaft'));
  spin.add(named(mesh(cylGeo(0.065, 2.64, 2.68), steel()), 'collar'));
  spin.add(named(mesh(cylGeo(0.18, 2.8, 2.88), brass()), 'topPulley'));
  const markGeo = boxGeo(0.12 - 0.04, 0.12 + 0.04, 2.88, 2.886, -0.015, 0.015);
  spin.add(named(mesh(markGeo, paint(0xd8432f)), 'pulleyMark'));
  g.add(spin);

  // ── 물 관(25° 비탈) ──
  const woodMat = wood(0x8a6a48);
  g.add(
    named(mesh(polyGeo([[-0.1, 1.7669], [1.7, 2.6063], [1.7, 2.6394], [-0.1, 1.8]], 0.125, 0.425), woodMat), 'penstockFloor'),
    named(mesh(polyGeo([[-0.1, 2.2414], [1.7, 3.0807], [1.7, 3.1138], [-0.1, 2.2745]], 0.125, 0.425), woodMat), 'penstockTop')
  );
  const sidePoly: V2[] = [[-0.1, 1.7669], [1.7, 2.6063], [1.7, 3.1138], [-0.1, 2.2745]];
  g.add(named(mesh(polyGeo(sidePoly, 0.105, 0.125), woodMat), 'penstockBack'));
  g.add(named(mesh(polyGeo(sidePoly, 0.425, 0.445), glass(0xcfe8ff, 0.2)), 'penstockFront'));
  // 입구 테: 통 벽 창(1.76 ~ 2.31)을 덮는 틀. 가운데는 물이 드나드는 구멍
  // (설계표는 상자 하나지만 그대로면 입구가 막히므로 틀로 만들고, 관 끝면(x −0.10)과 겹치지 않게 0.005 더 안쪽으로 뺌)
  const fl = [
    boxGeo(-0.105, -0.04, 1.7, 1.8, 0.08, 0.47),
    boxGeo(-0.105, -0.04, 2.24, 2.36, 0.08, 0.47),
    boxGeo(-0.105, -0.04, 1.8, 2.24, 0.08, 0.12),
    boxGeo(-0.105, -0.04, 1.8, 2.24, 0.43, 0.47)
  ];
  g.add(named(mesh(merge(fl), iron), 'penstockFlange'));
  g.add(named(mesh(polyGeo([[1.5, 0.18], [1.6, 0.18], [1.6, 2.5596], [1.5, 2.513]], 0.175, 0.375), wood(0x7a5a3a)), 'penstockPost'));

  // ── 물(투명 파랑, 고정) ──
  g.add(named(mesh(polyGeo([[-0.09, 1.8077], [1.69, 2.6324], [1.69, 3.0711], [-0.09, 2.2462]], 0.128, 0.422), water(0.25)), 'penstockWater'));
  g.add(named(mesh(boxGeo(1.69, 1.696, 2.6394, 3.0807, 0.128, 0.422), water(0.5)), 'headWater'));
  g.add(onAxis(named(mesh(lathe(tubeProfile(0.045, 0.485, 1.235, 2.45), 64), water(0.18)), 'casingWater')));
  g.add(onAxis(named(mesh(cylGeo(0.44, 0.183, 0.195), water(0.6)), 'tailPool')));

  // ── 물 입자 ──
  const nDots = N_CASING + N_PIPE;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0xcfefff, 0.6), nDots);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  g.add(dots);
  const mtx = new THREE.Matrix4();

  // ── 화살표 ──
  const arrowPipe = flowArrow436([v(1.4, 2.85, 0.47), v(0.95, 2.64, 0.47), v(0.5, 2.43, 0.47)], 0x2f7fd8);
  arrowPipe.name = 'flowArrowPipe';
  const arrowCasing = flowArrow436([v(-0.15, 2.05, 0.475), v(-0.3, 1.75, 0.475), v(-0.43, 1.42, 0.475)], 0x2f7fd8);
  arrowCasing.name = 'flowArrowCasing';
  const rot = rotArrow(0.24, true);
  rot.rotation.x = -Math.PI / 2;
  rot.position.set(AX, 2.93, ZC);
  g.add(arrowPipe, arrowCasing, rot);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('a 안내 날개', v(0.82, 1.12, 0.6)), 'guideVaneFront'),
    leaderTo(tag('b 통', v(-1.45, 1.85, 0.5)), 'casingBack'),
    leaderTo(tag('c 바퀴', v(0.58, 0.72, 0.6)), 'runnerDrum'),
    leaderTo(tag('물 관', v(1.0, 1.85, 0.6)), 'penstockBack'),
    leaderTo(tag('축', v(0.1, 2.62, 0.6)), 'shaft'),
    leaderTo(tag('축 끝 받침', v(0.8, 0.35, 0.6)), 'footstep'),
    leaderTo(tag('동력 풀리', v(-1.35, 2.9, 0.5)), 'topPulley'),
    leaderTo(tag('아랫물', v(-1.45, 0.32, 0.6)), 'tailPool')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let theta = 0;
  const apply = (): void => {
    const st = state436(tm);
    theta = st.theta;
    runner.rotation.y = theta;
    spin.rotation.y = theta;
    for (let i = 0; i < nDots; i++) {
      const p = st.dots[i]!;
      mtx.makeTranslation(p.x, p.y, p.z);
      dots.setMatrixAt(i, mtx);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: ((((theta / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '날개 수', value: '안내 16 · 바퀴 22' },
      { label: '메모', value: '물은 위 관으로 통에 들어와 고정된 안내 날개 a 를 지나며 오른쪽으로 비스듬히 꺾인다' },
      { label: '메모', value: '그 물이 바퀴 c 의 굽은 버킷을 밀고 왼쪽으로 꺾여 나가며, 그 힘으로 바퀴가 돈다' },
      { label: '메모', value: '빠져나간 물은 통 아래로 떨어져 아랫물 못으로 간다. 통 앞 절반은 속을 보이려고 투명하게 했다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.25, 2.7, 5.4], target: [0.25, 1.62, 0.25] }
  };
}
