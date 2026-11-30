// 433 수평 위타식 수차 — 수직 축에 단 날개바퀴를 홈통에서 비스듬히 뿜은 물줄기가 돌린다(위에서 보아 시계).
// 설계표 docs/mm507-sheets/433.md · 키트 kit/k433.ts. 바퀴 각 θ(t) 하나, 물 입자는 시간 t 만의 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K433, basis433, chute433, dropPos433, flowArrow433, state433 } from '../kit/k433';
import { brass, castIron, ghost, glow, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}
function box(name: string, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Mesh {
  const m = mesh(boxGeo(x0, x1, y0, y1, z0, z1), mat);
  m.name = name;
  return m;
}

export default function buildM433(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  const ZC = K433.ZC;
  g.add(displayStand());

  // ── 고정: 기둥·들보·받침 ──
  g.add(
    box('postL', wood(0x6b4a2a), -1.44, -1.3, 0.175, 2.96, 0.18, 0.36),
    box('postR', wood(0x6b4a2a), 1.3, 1.44, 0.175, 2.96, 0.18, 0.36),
    box('beam', wood(0x7a5532), -1.44, 1.44, 2.95, 3.1, 0.17, 0.37),
    box('topStep', castIron(), -0.12, 0.12, 2.76, 2.96, 0.15, 0.39),
    box('footPost', castIron(), -0.07, 0.07, 0.2, 0.46, 0.2, 0.34)
  );
  const footStep = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 32), brass());
  footStep.name = 'footStep';
  footStep.position.set(0, 0.51, ZC);
  g.add(footStep);

  // ── 바퀴 묶음 ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(0, 0, ZC);
  const shaft = mesh(
    lathe(
      [
        [0, 0.5],
        [0.06, 0.62],
        [0.06, 2.66],
        [0, 2.8]
      ],
      32
    ),
    steel()
  );
  shaft.name = 'shaft';
  const hub = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 32), brass());
  hub.name = 'hub';
  hub.position.y = 1.06;
  wheel.add(shaft, hub);
  const bladeMat = paint(0xe8a33a);
  for (let k = 0; k < 16; k++) {
    const rg = new THREE.Group();
    rg.rotation.y = (22.5 * k * Math.PI) / 180;
    const b = mesh(new THREE.BoxGeometry(0.41, 0.12, 0.025), bladeMat);
    b.name = `blade_${k}`;
    b.position.set(0.295, 1.06, 0);
    rg.add(b);
    wheel.add(rg);
  }
  g.add(wheel);

  // ── 물통·홈통·물줄기 ──
  const tankGeo = merge([
    boxGeo(0.85, 1.31, 2.15, 2.18, -0.22, 0.37),
    boxGeo(0.85, 0.88, 2.18, 2.65, -0.22, 0.37),
    boxGeo(1.28, 1.31, 2.18, 2.65, -0.22, 0.37),
    boxGeo(0.88, 1.28, 2.18, 2.65, -0.22, -0.19),
    boxGeo(0.88, 1.28, 2.18, 2.65, 0.34, 0.37)
  ]);
  const tank = mesh(tankGeo, wood(0x8a5a30));
  tank.name = 'tank';
  const tankWater = mesh(boxGeo(0.885, 1.275, 2.18, 2.58, -0.185, 0.335), ghost(0x3a8fd8, 0.35));
  tankWater.name = 'tankWater';
  tankWater.castShadow = false;
  const chute = mesh(chute433(), wood(0x8a5a30));
  chute.name = 'chute';
  const jetGeo = new THREE.BoxGeometry(0.26, 0.05, 0.25);
  jetGeo.translate(0, 0, 0);
  jetGeo.applyMatrix4(basis433([K433.E_LOW[0] + 0.125 * K433.U[0], K433.E_LOW[1] + 0.125 * K433.U[1], K433.E_LOW[2] + 0.125 * K433.U[2]]));
  const jet = mesh(jetGeo, ghost(0x4aa3ff, 0.35));
  jet.name = 'jet';
  jet.castShadow = false;
  g.add(tank, tankWater, chute, jet);

  // ── 물받이 통 ──
  const basinGeo = merge([
    boxGeo(-0.75, 0.75, 0.175, 0.21, -0.22, 0.8),
    boxGeo(-0.75, -0.73, 0.21, 0.36, -0.22, 0.8),
    boxGeo(0.73, 0.75, 0.21, 0.36, -0.22, 0.8),
    boxGeo(-0.73, 0.73, 0.21, 0.36, -0.22, -0.2),
    boxGeo(-0.73, 0.73, 0.21, 0.36, 0.78, 0.8)
  ]);
  const basin = mesh(basinGeo, paint(0x8c8a84));
  basin.name = 'basin';
  const basinWater = mesh(boxGeo(-0.725, 0.725, 0.205, 0.3, -0.195, 0.775), ghost(0x3a8fd8, 0.3));
  basinWater.name = 'basinWater';
  basinWater.castShadow = false;
  g.add(basin, basinWater);

  // ── 물 입자 ──
  const N_LANE = K433.LANES.length;
  const N_SLOT = 9;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), glow(0x8fdcff, 0.6), N_LANE * N_SLOT);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  dots.receiveShadow = false;
  g.add(dots);

  // ── 화살표 ──
  const arrowIn = flowArrow433(0.4);
  arrowIn.name = 'arrowIn';
  arrowIn.position.set(0.6725, 2.1673, 0.2156);
  arrowIn.quaternion.setFromUnitVectors(v(1, 0, 0), v(...K433.U).normalize());
  const arrowOut = flowArrow433(0.3);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(0.2, 0.85, 0.7);
  arrowOut.rotation.z = -Math.PI / 2;
  const turnArrow = rotArrow(0.52, false);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(0, 0.9, ZC);
  turnArrow.rotation.x = -Math.PI / 2;
  g.add(arrowIn, arrowOut, turnArrow);

  // ── 이름표 7 ──
  g.add(
    leaderTo(tag('수직 축', v(-0.62, 1.9, 0.7)), 'shaft'),
    leaderTo(tag('수차 날개', v(-0.95, 1.3, 0.7)), 'blade_8'),
    leaderTo(tag('물 홈통', v(1.1, 1.3, 0.7)), 'chute'),
    leaderTo(tag('물통', v(1.5, 2.05, 0.7)), 'tank'),
    leaderTo(tag('위 받침', v(-0.8, 2.62, 0.7)), 'topStep'),
    leaderTo(tag('물받이 통', v(-1.05, 0.42, 0.7)), 'basin'),
    leaderTo(tag('떨어지는 물', v(1.0, 0.7, 0.7)), 'arrowOut')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  const m4 = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let theta = 0;
  const apply = (): void => {
    theta = state433(tm).theta;
    wheel.rotation.y = theta;
    for (let i = 0; i < N_LANE; i++) {
      for (let j = 0; j < N_SLOT; j++) {
        const age = (((tm + K433.TP * j + K433.C0) % K433.AGE) + K433.AGE) % K433.AGE;
        const p = dropPos433(age, K433.LANES[i] ?? 0.36);
        if (p.visible) m4.makeTranslation(p.x, p.y, p.z);
        else m4.copy(hidden);
        dots.setMatrixAt(i * N_SLOT + j, m4);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: ((((-theta * DEG) % 360) + 360) % 360).toFixed(0) + '° (위에서 보아 시계)' },
      { label: '원리', value: '홈통에서 비스듬히 뿜은 물줄기가 날개의 옆면을 때려 바퀴를 수평으로 돌리고, 물은 날개 사이로 빠져 아래로 떨어진다' },
      { label: '축', value: '세운 축이라 위 맷돌을 바로 돌릴 수 있다(톱니바퀴가 필요 없음)' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.25, 2.7, 5.0], target: [0.05, 1.68, 0.27] }
  };
}
