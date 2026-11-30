// 434 푸르네이롱 터빈 — 고정된 초록 안내 날개 A 가 가운데에서 내려온 물을 비스듬히 바깥으로 돌려 보내고,
// 그 물이 도는 주황 바퀴 B 의 날개를 밀어 바퀴를 돌린 뒤 바깥 둘레로 빠진다. 바퀴 각 θ 하나만 시간표, 물 입자는 t 만의 닫힌 식.
// 설계표 docs/mm507-sheets/434.md · 키트 kit/k434.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { castIron, ghost, glow, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { zExt } from '../kit/k336';
import { K434, arcArrow434, dropPos434, flowArrow434, state434, supplyPos434, vane434, vaneOutline434 } from '../kit/k434';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const OY = K434.O[1];

function disc(r: number, z0: number, z1: number, seg = 96): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function ring(rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), 96);
  g.rotateX(Math.PI / 2);
  return g;
}

export default function buildM434(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 받침 기둥(고정, 축 구멍) ──
  const pedShape = shapeFrom([[-0.16, 0.175], [0.16, 0.175], [0.16, 1.92], [-0.16, 1.92]]);
  pedShape.holes.push(circlePath(0, OY, 0.072));
  const pedestal = mesh(zExt(pedShape, -0.28, -0.2), paint(0x5b6e7a));
  pedestal.name = 'pedestal';
  g.add(pedestal);

  // ── 바퀴 묶음 B(원점 O, 시계로 돎) ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(0, OY, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.39, 40);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, -0.095);
  const shaft = mesh(shaftGeo, steel());
  shaft.name = 'shaft';
  const hub = mesh(disc(0.18, -0.195, -0.13, 48), castIron());
  hub.name = 'hub';
  const wheelDisk = mesh(disc(1.4, -0.18, -0.14, 96), paint(0x6f7b86));
  wheelDisk.name = 'wheelDisk';
  wheel.add(shaft, hub, wheelDisk);
  const bucketMat = paint(0xe8a33a);
  for (let j = 0; j < 18; j++) {
    const b = mesh(zExt(vane434('bucket', j), -0.145, 0.06), bucketMat);
    b.name = `bucket_${j}`;
    b.userData.outline = vaneOutline434('bucket', j);
    wheel.add(b);
  }
  g.add(wheel);

  // ── 안내 판·날개·덮개(고정) ──
  const guidePlate = mesh(ring(0.1, 0.9, -0.12, -0.08), paint(0x9aa4ad));
  guidePlate.name = 'guidePlate';
  g.add(guidePlate);
  const guideMat = paint(0x4fb86a);
  for (let i = 0; i < 8; i++) {
    const m = mesh(zExt(vane434('guide', i), -0.085, 0.062), guideMat);
    m.name = `guide_${i}`;
    m.userData.outline = vaneOutline434('guide', i);
    m.position.set(0, OY, 0);
    g.add(m);
  }
  guidePlate.position.set(0, OY, 0);
  const guideCover = mesh(ring(0.44, 0.9, 0.06, 0.08), ghost(0x9fb4c8, 0.25));
  guideCover.name = 'guideCover';
  guideCover.position.set(0, OY, 0);
  guideCover.castShadow = false;

  // ── 내림관(반투명) ──
  const penGeo = merge([ring(0.42, 0.46, 0.075, 0.42), disc(0.46, 0.418, 0.45, 64)]);
  const penstock = mesh(penGeo, ghost(0x9fb4c8, 0.3));
  penstock.name = 'penstock';
  penstock.position.set(0, OY, 0);
  penstock.castShadow = false;

  // ── 들어오는 관(반투명) ──
  const hPipe = new THREE.CylinderGeometry(0.1, 0.1, 1.31, 32);
  hPipe.rotateZ(Math.PI / 2);
  hPipe.translate(1.095, OY, 0.3);
  const vPipe = new THREE.CylinderGeometry(0.1, 0.1, 1.565, 32);
  vPipe.translate(1.75, 0.9575, 0.3);
  const elbow = new THREE.SphereGeometry(0.1, 24, 16);
  elbow.translate(1.75, OY, 0.3);
  const foot = new THREE.BoxGeometry(0.3, 0.045, 0.3);
  foot.translate(1.75, 0.1975, 0.3);
  const supplyPipe = mesh(merge([hPipe, vPipe, elbow, foot]), ghost(0x9fb4c8, 0.35));
  supplyPipe.name = 'supplyPipe';
  supplyPipe.castShadow = false;
  g.add(guideCover, penstock, supplyPipe);

  // ── 물 입자 ──
  const dotsMat = glow(0x8fdcff, 0.6);
  const waterDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), dotsMat, 96);
  waterDots.name = 'waterDots';
  waterDots.frustumCulled = false;
  const supplyDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), glow(0x8fdcff, 0.6), 20);
  supplyDots.name = 'supplyDots';
  supplyDots.frustumCulled = false;
  g.add(waterDots, supplyDots);

  // ── 화살표 ──
  const turnArrow = arcArrow434(1.5, 75, 30);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(0, OY, 0.1);
  const arrowIn = flowArrow434(0.4);
  arrowIn.name = 'arrowIn';
  arrowIn.position.set(1.6, OY, 0.48);
  arrowIn.rotation.z = Math.PI;
  const arrowOut = flowArrow434(0.3);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(-1.3626, 2.2359, 0.1);
  arrowOut.rotation.z = 160 * DEG;
  g.add(turnArrow, arrowIn, arrowOut);

  // ── 이름표 5 ──
  g.add(
    leaderTo(tag('안내 날개 A', v(-1.85, 3.05, 0.7)), 'guide_2'),
    leaderTo(tag('바퀴 날개 B', v(-1.85, 0.4, 0.7)), 'bucket_11'),
    leaderTo(tag('바퀴 B', v(-2.15, OY, 0.7)), 'wheelDisk'),
    leaderTo(tag('물 들어옴', v(1.9, 3.05, 0.7)), 'arrowIn'),
    leaderTo(tag('물 나감', v(-2.2, 2.62, 0.7)), 'arrowOut')
  );

  // ── 자세 ──
  const dummy = new THREE.Object3D();
  let theta = 0;
  const apply = (): void => {
    theta = state434(tm).theta;
    wheel.rotation.z = theta;
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const ci = K434.C_I[i % 4]!;
      for (let j = 0; j < 6; j++) {
        const age = (((tm + K434.TB * j + ci) % K434.AGE) + K434.AGE) % K434.AGE;
        const d = dropPos434(i, age);
        for (let k = 0; k < 2; k++) {
          if (d.visible) {
            const a = d.phi * DEG;
            dummy.position.set(d.r * Math.cos(a), OY + d.r * Math.sin(a), K434.LANES_Z[k]!);
            dummy.scale.setScalar(1);
          } else {
            dummy.position.set(0, OY, K434.LANES_Z[k]!);
            dummy.scale.setScalar(0.0001);
          }
          dummy.updateMatrix();
          waterDots.setMatrixAt(n++, dummy.matrix);
        }
      }
    }
    waterDots.instanceMatrix.needsUpdate = true;
    for (let q = 0; q < 20; q++) {
      const s = (((0.8 * tm + 0.157 * q) % 3.14) + 3.14) % 3.14;
      const p = supplyPos434(s);
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      supplyDots.setMatrixAt(q, dummy.matrix);
    }
    supplyDots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: ((((-theta / DEG) % 360) + 360) % 360).toFixed(0) + '° (시계)' },
      { label: '보는 법', value: '위에서 내려다본 평면도를 세워 놓았다. 초록은 고정된 안내 날개 A, 주황은 도는 바퀴 B 의 날개' },
      { label: '원리', value: '가운데로 내려온 물을 안내 날개가 비스듬히 바깥으로 돌려 보내고, 그 물이 바퀴 날개를 밀어 바퀴를 돌린 뒤 바깥 둘레로 빠져나간다' },
      { label: '날개 휜 방향', value: '안내 날개는 바깥으로 갈수록 시계 쪽, 바퀴 날개는 반시계 쪽으로 휜다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 2.15, 7.0], target: [0, 1.72, 0] }
  };
}
