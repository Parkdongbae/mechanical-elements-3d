// 432 가슴식 물레방아 — 물이 바퀴 굴대 높이 바로 아래 턱에서 칸으로 들어가, 가슴 수로에 막힌 채 칸과 함께 내려가며 바퀴를 시계로 돌리고
// 바퀴 아래에서 칸 밖으로 빠져 왼쪽 아래 물로 흘러간다. 바퀴 각만 시간표, 물 입자는 시간 t 만의 닫힌 식.
// 설계표 docs/mm507-sheets/432.md · 키트 kit/k432.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K432, arcArrow432, dropPos432, flowArrow432, state432 } from '../kit/k432';
import { castIron, ghost, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const [CX, CY] = K432.C;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 모양을 z0~z1 로 압출 */
function zx(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  return extrude(shape, z1 - z0).translate(0, 0, (z0 + z1) / 2);
}
/** z 축 통(속이 찬 원기둥, 끝면은 CylinderGeometry) */
function zCyl(r: number, z0: number, z1: number, seg = 48): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
}
/** z 축 관(속 빈 통) — 로컬 y 가 z 로 */
function zTube(rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, z0, z1), 96).rotateX(Math.PI / 2);
}
function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}
const polar = (a: number, r: number): V2 => [CX + r * Math.cos(a * DEG), CY + r * Math.sin(a * DEG)];

export default function buildM432(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 가슴 수로 돌(고정): 바퀴와 같은 중심 호(반지름 1.30) ──
  const arcPts: V2[] = [];
  for (let a = -8; a >= -88; a -= 4) arcPts.push(polar(a, 1.3));
  arcPts.push(polar(-90, 1.3));
  const breast = named(
    mesh(zx(shapeFrom([[-1.95, 0.17], [1.95, 0.17], [1.95, 1.4991], [0.8373, 1.4991], ...arcPts, [-1.95, 0.38]]), -0.18, 0.62), paint(0x8c8a84)),
    'breast'
  );
  const backWall = named(
    mesh(zx(shapeFrom([[-1.94, 0.3], [1.94, 0.3], [1.94, 1.95], [0.84, 1.95], [0.84, 0.85], [-1.94, 0.85]]), -0.18, -0.1), paint(0x6f7b86)),
    'backWall'
  );
  g.add(breast, backWall);

  // ── 수문 ──
  const gatePostBack = named(mesh(boxGeo(1.3, 1.62, 1.48, 2.76, -0.22, -0.08), wood(0x6b4a2a)), 'gatePostBack');
  const gatePostFront = named(mesh(boxGeo(1.3, 1.62, 1.48, 2.76, 0.48, 0.62), ghost(0x9fb4c8, 0.3)), 'gatePostFront');
  gatePostFront.castShadow = false;
  const gateHead = named(mesh(boxGeo(1.26, 1.66, 2.75, 2.88, -0.22, 0.62), wood(0x6b4a2a)), 'gateHead');
  const gate = named(mesh(boxGeo(1.4, 1.52, 1.62, 2.2, -0.15, 0.55), wood(0x8a5a30)), 'gate');
  const gateRod = named(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 24), steel()), 'gateRod');
  gateRod.position.set(1.46, 2.65, 0.2);
  g.add(gatePostBack, gatePostFront, gateHead, gate, gateRod);

  // ── 굴대 받침 둘 ──
  const bearingShape = (y0: number): THREE.Shape => {
    const s = shapeFrom([[-0.55, y0], [-0.35, y0], [-0.35, 1.83], [-0.55, 1.83]]);
    s.holes.push(circlePath(CX, CY, 0.062));
    return s;
  };
  const bearingBack = named(mesh(zx(bearingShape(0.83), -0.19, -0.11), paint(0x5b6e7a)), 'bearingBack');
  const bearingFront = named(mesh(zx(bearingShape(0.37), 0.53, 0.63), ghost(0x9fb4c8, 0.35)), 'bearingFront');
  bearingFront.castShadow = false;
  g.add(bearingBack, bearingFront);

  // ── 바퀴 묶음(원점 C, rotation.z = θ) ──
  const wheel = named(new THREE.Group(), 'wheel');
  wheel.position.set(CX, CY, 0);
  const axle = named(mesh(zCyl(0.06, -0.21, 0.68, 32), steel()), 'axle');
  const hub = named(mesh(zCyl(0.2, -0.1, 0.5, 48), castIron()), 'hub');
  const drum = named(mesh(zTube(0.78, 0.9, -0.06, 0.46), wood(0xb07a40)), 'drum');
  const spokeGeos = (z0: number, z1: number): THREE.BufferGeometry[] =>
    Array.from({ length: 8 }, (_, k) => boxGeo(0.19, 0.79, -0.025, 0.025, z0, z1).rotateZ(k * 45 * DEG));
  const spokesBack = named(mesh(merge(spokeGeos(-0.05, 0.01)), wood(0x8a5a30)), 'spokesBack');
  const spokesFront = named(mesh(merge(spokeGeos(0.39, 0.45)), wood(0x8a5a30)), 'spokesFront');
  const shroudBack = named(mesh(zTube(0.88, 1.24, -0.08, -0.04), wood(0x9a6a3a)), 'shroudBack');
  const shroudFront = named(mesh(zTube(0.88, 1.24, 0.44, 0.48), ghost(0x9fb4c8, 0.25)), 'shroudFront');
  shroudFront.castShadow = false;
  wheel.add(axle, hub, drum, spokesBack, spokesFront, shroudBack, shroudFront);
  const boardMat = paint(0xe8a33a);
  for (let k = 0; k < 16; k++) {
    const b = named(mesh(boxGeo(0.88, 1.24, -0.025, 0.025, -0.05, 0.45), boardMat), `board_${k}`);
    b.rotation.z = k * 22.5 * DEG;
    wheel.add(b);
  }
  g.add(wheel);

  // ── 물 몸체(반투명, 고정) ──
  const waterMat = ghost(0x3a8fd8, 0.3);
  const water = named(
    mesh(
      zx(shapeFrom([[0.84, 1.489], [1.94, 1.489], [1.94, 1.85], [1.53, 1.85], [1.53, 1.61], [1.39, 1.61], [1.39, 1.66], [0.84, 1.66]]), -0.09, 0.47),
      waterMat
    ),
    'water'
  );
  const tailPts: V2[] = [[-1.94, 0.37], [-0.45, 0.37]];
  for (let a = -86; a <= -50; a += 4) tailPts.push(polar(a, 1.31));
  tailPts.push(polar(-46.5, 1.31), [0.452, 0.73]);
  // 바퀴가 물에 잠기는 자리(반지름 1.25 원)는 파낸다 — 널판 끝(1.24)과 0.01 뗌, 물 몸체와 도는 바퀴가 겹치지 않게
  const dx = Math.sqrt(1.25 * 1.25 - (CY - 0.73) ** 2);
  const aCut = Math.atan2(0.73 - CY, dx) / DEG;
  tailPts.push([CX + dx, 0.73]);
  for (let a = aCut; a >= -180 - aCut; a -= 5) tailPts.push(polar(a, 1.25));
  tailPts.push(polar(-180 - aCut, 1.25), [-1.94, 0.73]);
  const waterTail = named(mesh(zx(shapeFrom(tailPts), -0.09, 0.47), waterMat), 'waterTail');
  water.castShadow = false;
  waterTail.castShadow = false;
  g.add(water, waterTail);

  // ── 물 입자 72 = 갈래 4 × 자리 9 × 앞뒤 2 ──
  const NJ = 9;
  const NL = K432.LANES.length;
  const N = NL * NJ * 2;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), glow(0x8fdcff, 0.6), N);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  g.add(dots);

  // ── 화살표 ──
  const arrowIn = named(flowArrow432(0.3), 'arrowIn');
  arrowIn.position.set(1.94, 1.72, 0.55);
  arrowIn.rotation.z = Math.PI;
  const arrowOut = named(flowArrow432(0.4), 'arrowOut');
  arrowOut.position.set(-1.45, 0.53, 0.55);
  arrowOut.rotation.z = Math.PI;
  const turnArrow = named(arcArrow432(1.34, 115, 55), 'turnArrow');
  turnArrow.position.set(CX, CY, 0.66);
  g.add(arrowIn, arrowOut, turnArrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('물레바퀴', v(-2.1, 2.95, 0.7)), 'shroudBack'),
    leaderTo(tag('널판', v(-2.1, 2.2, 0.7)), 'board_7'),
    leaderTo(tag('물 나감', v(-2.05, 0.95, 0.7)), 'arrowOut'),
    leaderTo(tag('가슴 수로', v(1.2, 0.8, 0.7)), 'breast'),
    leaderTo(tag('물 들어옴', v(2.05, 1.15, 0.7)), 'arrowIn'),
    leaderTo(tag('수문', v(2.2, 2.55, 0.7)), 'gate')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  const mat4 = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let theta = 0;
  const apply = (): void => {
    theta = state432(t).theta;
    wheel.rotation.z = theta;
    let idx = 0;
    for (const zL of K432.LANES) {
      for (let j = 0; j < NJ; j++) {
        for (const m of [-1, 1]) {
          const a = (((t + K432.TP * j + K432.E * m + K432.C0) % K432.AGE) + K432.AGE) % K432.AGE;
          const p = dropPos432(a);
          if (p.visible) dots.setMatrixAt(idx, mat4.makeTranslation(p.x, p.y, zL));
          else dots.setMatrixAt(idx, hidden);
          idx++;
        }
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.75, 7.0], target: [0, 1.65, 0.2] },
    notes: () => [
      { label: '바퀴 각', value: ((((-theta / DEG) % 360) + 360) % 360).toFixed(0) + '° (시계)' },
      { label: '물 들어가는 높이', value: '굴대 높이 바로 아래(바퀴 가슴)' },
      { label: '원리', value: '칸에 들어간 물이 가슴 수로에 막혀 빠지지 못하고, 그 무게와 흐름이 널판을 밀어 내려 바퀴를 돌린다' },
      { label: '위타식·아래타식과 비교', value: '위타식은 꼭대기, 아래타식은 맨 아래, 가슴식은 그 사이(축 높이)로 물이 들어간다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
