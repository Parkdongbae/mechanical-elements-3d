// 435 워런 중앙 배출 터빈 — 바깥 고정 안내 날개 a 사이로 물이 들어와 시계 쪽으로 휘어 안쪽 바퀴 b 의 날개를 밀고 가운데로 빠진다.
// 설계표 docs/mm507-sheets/435.md · 키트 kit/k435.ts. 바퀴 각 θ 하나만 입력, 물 입자는 시간 t 만의 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { brass, darkSteel, ghost, glow, paint } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { zExt } from '../kit/k336';
import { K435, arcArrow435, dropPos435, flowArrow435, state435, vaneOutline435, vane435 } from '../kit/k435';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const OY = K435.O[1];

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function disc(r: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 64);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function ring(rIn: number, rOut: number, z0: number, z1: number, segs = 120): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

export default function buildM435(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 받침 기둥 · 안내 판 · 다리 · 안내 날개 · 물 고리 ──
  const pedShape = shapeFrom([[-0.15, 0.175], [0.15, 0.175], [0.15, 1.86], [-0.15, 1.86]]);
  pedShape.holes.push(circlePath(0, OY, 0.082));
  const pedestal = mesh(zExt(pedShape, -0.28, -0.16), paint(0x5b6e7a));
  pedestal.name = 'pedestal';
  const guidePlate = mesh(ring(0.99, 1.34, -0.1, -0.06), paint(0x9aa4ad));
  guidePlate.name = 'guidePlate';
  guidePlate.position.y = OY;
  const legL = mesh(boxGeo(-0.55, -0.35, 0.175, 0.47, -0.105, -0.065), paint(0x5b6e7a));
  legL.name = 'legL';
  const legR = mesh(boxGeo(0.35, 0.55, 0.175, 0.47, -0.105, -0.065), paint(0x5b6e7a));
  legR.name = 'legR';
  g.add(pedestal, guidePlate, legL, legR);

  const guideMat = paint(0x4fb86a);
  for (let k = 0; k < 16; k++) {
    const m = mesh(zExt(vane435('guide', k), -0.065, 0.1), guideMat);
    m.name = `guide_${k}`;
    m.position.y = OY;
    m.userData.outline = vaneOutline435('guide', k);
    g.add(m);
  }

  const waterRing = mesh(ring(1.3, 1.48, -0.055, 0.1), ghost(0x3a8fd8, 0.25));
  waterRing.name = 'waterRing';
  waterRing.castShadow = false;
  waterRing.position.y = OY;
  g.add(waterRing);

  // ── 바퀴 묶음 ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(0, OY, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.43, 40);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, -0.075);
  const shaft = mesh(shaftGeo, darkSteel());
  shaft.name = 'shaft';
  const hub = mesh(disc(0.18, -0.155, -0.04), brass());
  hub.name = 'hub';
  const crown = mesh(ring(0.67, 0.95, -0.1, -0.06), paint(0x6f7b86));
  crown.name = 'wheelCrown';
  const armGeos: THREE.BufferGeometry[] = [];
  for (const a of [45, 135, 225, 315]) {
    const ag = boxGeo(0.16, 0.69, -0.05, 0.05, -0.098, -0.062);
    ag.rotateZ(a * DEG);
    armGeos.push(ag);
  }
  const arms = mesh(merge(armGeos), paint(0x8a96a2));
  arms.name = 'arms';
  wheel.add(shaft, hub, crown, arms);
  const bucketMat = paint(0xe8a33a);
  for (let j = 0; j < 20; j++) {
    const m = mesh(zExt(vane435('bucket', j), -0.065, 0.1), bucketMat);
    m.name = `bucket_${j}`;
    m.userData.outline = vaneOutline435('bucket', j);
    wheel.add(m);
  }
  g.add(wheel);

  // ── 물 입자 192 ──
  const NP = 16 * 6 * 2;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), glow(0x8fdcff, 0.6), NP);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  g.add(dots);

  // ── 화살표 ──
  const turnArrow = arcArrow435(1.55, 75, 30);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(0, OY, 0.12);
  const arrowIn1 = flowArrow435(0.3);
  arrowIn1.name = 'arrowIn1';
  arrowIn1.position.set(1.6803, 2.3055, 0.05);
  arrowIn1.rotation.z = 225 * DEG;
  const arrowIn2 = flowArrow435(0.3);
  arrowIn2.name = 'arrowIn2';
  arrowIn2.position.set(1.7788, 1.5387, 0.05);
  arrowIn2.rotation.z = 200 * DEG;
  const arrowOut = flowArrow435(0.25);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(0.62, OY, 0.13);
  arrowOut.rotation.z = Math.PI;
  g.add(turnArrow, arrowIn1, arrowIn2, arrowOut);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('안내 날개 a', v(-1.85, 3.02, 0.7)), 'guide_5'),
    leaderTo(tag('바퀴 b', v(-2.1, 1.7, 0.7)), 'wheelCrown'),
    leaderTo(tag('바퀴 날개', v(-1.85, 0.4, 0.7)), 'bucket_12'),
    leaderTo(tag('물 들어옴', v(2.0, 3.02, 0.7)), 'arrowIn1'),
    leaderTo(tag('물 나감(가운데)', v(1.95, 0.38, 0.7)), 'arrowOut')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  const tmp = new THREE.Object3D();
  let theta = 0;
  const apply = (): void => {
    theta = state435(t).theta;
    wheel.rotation.z = theta;
    for (let k = 0; k < 16; k++) {
      for (let j = 0; j < 6; j++) {
        const age = ((((t + 0.5 * j + K435.C_K[k % 4]!) % K435.AGE) + K435.AGE) % K435.AGE);
        const p = dropPos435(k, age);
        for (let l = 0; l < 2; l++) {
          const idx = (k * 6 + j) * 2 + l;
          if (p.visible) {
            const a = p.phi * DEG;
            tmp.position.set(p.r * Math.cos(a), OY + p.r * Math.sin(a), K435.LANES_Z[l]!);
            tmp.scale.setScalar(1);
          } else {
            tmp.position.set(0, OY, 0);
            tmp.scale.setScalar(0);
          }
          tmp.updateMatrix();
          dots.setMatrixAt(idx, tmp.matrix);
        }
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.15, 7.0], target: [0, 1.7, 0] },
    notes: () => [
      { label: '바퀴 각', value: ((((-theta / DEG) % 360) + 360) % 360).toFixed(0) + '° (시계)' },
      { label: '보는 법', value: '위에서 내려다본 평면도를 세워 놓았다. 초록은 바깥의 고정 안내 날개 a, 주황은 안쪽에서 도는 바퀴 b 의 날개' },
      { label: '원리', value: '바깥에서 들어온 물을 안내 날개가 비스듬히 안쪽으로 돌려 보내고, 그 물이 바퀴 날개를 밀어 바퀴를 돌린 뒤 가운데로 빠져나간다' },
      { label: '푸르네이롱과 비교', value: '푸르네이롱은 안 → 밖, 워런은 밖 → 안으로 물이 흐른다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
