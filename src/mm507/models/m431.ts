// 431 아래타식 물레방아 — 수문 아래로 빠르게 흘러온 물이 바퀴 아래쪽 널판 사이 칸에 들어가 널판을 밀며 함께 돌다가 나간다.
// 바퀴 각 θ 하나만 시간표, 물 알갱이 64 개는 시간 t 만의 닫힌 식. 설계표 docs/mm507-sheets/431.md · 키트 kit/k431.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { castIron, ghost, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { setMM } from '../kit/mm';
import { K431, arcArrow431, dropPos431, flowArrow431, state431 } from '../kit/k431';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
const DEG = 180 / Math.PI;

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

const arcPts = (cx: number, cy: number, r: number, angs: number[]): V2[] => angs.map((a) => [cx + r * Math.cos(a * D2R), cy + r * Math.sin(a * D2R)] as V2);

export default function buildM431(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  const [CX, CY] = K431.C;
  g.add(displayStand());

  // ── 수로 바닥 돌 ──
  const bedAngs = [266, 262, 258, 254, 250, 246, 242, 238, 234, 230, 226, 222.45];
  const bedPts: V2[] = [[-1.95, 0.17], [1.95, 0.17], [1.95, 0.32], [0.2, 0.32], ...arcPts(CX, CY, 1.4, bedAngs), [-1.95, 0.775]];
  const channelBed = mesh(zExt(shapeFrom(bedPts), -0.18, 0.62), paint(0x8c8a84));
  channelBed.name = 'channelBed';
  // ── 뒤 수로 벽 ──
  const backWall = mesh(zExt(shapeFrom([[-1.94, 0.3], [1.94, 0.3], [1.94, 1.2], [-1.08, 1.2], [-1.08, 1.85], [-1.94, 1.85]]), -0.18, -0.1), paint(0x6f7b86));
  backWall.name = 'backWall';
  g.add(channelBed, backWall);

  // ── 수문 틀 ──
  const gatePostBack = mesh(boxGeo(-1.58, -1.07, 0.76, 2.81, -0.22, -0.08), wood(0x6b4a2a));
  gatePostBack.name = 'gatePostBack';
  const gatePostFront = mesh(boxGeo(-1.58, -1.07, 0.76, 2.81, 0.48, 0.62), ghost(0x9fb4c8, 0.3));
  gatePostFront.name = 'gatePostFront';
  gatePostFront.castShadow = false;
  const gateHead = mesh(boxGeo(-1.62, -1.03, 2.8, 2.95, -0.22, 0.62), wood(0x6b4a2a));
  gateHead.name = 'gateHead';
  const gate = mesh(boxGeo(-1.45, -1.21, 0.905, 1.95, -0.15, 0.55), wood(0x8a5a30));
  gate.name = 'gate';
  const screwGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.28, 24);
  screwGeo.translate(-1.33, 2.54, 0.2);
  const screw = mesh(screwGeo, steel());
  screw.name = 'screw';
  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.125, 32);
  hubGeo.translate(-1.33, 3.0075, 0.2);
  const armR = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-1.27, 3.03, 0.2), v(-1.17, 3.0, 0.2), v(-1.05, 3.05, 0.2), v(-0.95, 3.09, 0.2)]), 24, 0.022, 10, false);
  const armL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-1.39, 3.03, 0.2), v(-1.49, 3.0, 0.2), v(-1.61, 3.05, 0.2), v(-1.71, 3.09, 0.2)]), 24, 0.022, 10, false);
  const handle = mesh(merge([hubGeo, armR, armL]), steel());
  handle.name = 'handle';
  g.add(gatePostBack, gatePostFront, gateHead, gate, screw, handle);

  // ── 굴대 받침 둘 ──
  const bearShape = (y0: number): THREE.Shape => {
    const s = shapeFrom([[0.1, y0], [0.3, y0], [0.3, 1.85], [0.1, 1.85]]);
    s.holes.push(circlePath(CX, CY, 0.062));
    return s;
  };
  const bearingBack = mesh(zExt(bearShape(1.18), -0.19, -0.09), paint(0x5b6e7a));
  bearingBack.name = 'bearingBack';
  const bearingFront = mesh(zExt(bearShape(0.31), 0.51, 0.61), ghost(0x9fb4c8, 0.35));
  bearingFront.name = 'bearingFront';
  bearingFront.castShadow = false;
  g.add(bearingBack, bearingFront);

  // ── 바퀴 묶음 ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(CX, CY, 0);
  const axleGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.89, 32);
  axleGeo.rotateX(Math.PI / 2);
  axleGeo.translate(0, 0, 0.235);
  const axle = mesh(axleGeo, steel());
  axle.name = 'axle';
  const hGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.56, 48);
  hGeo.rotateX(Math.PI / 2);
  hGeo.translate(0, 0, 0.2);
  const hub = mesh(hGeo, castIron());
  hub.name = 'hub';
  const rimGeo = (z0: number, z1: number): THREE.BufferGeometry => {
    const rg = lathe(tubeProfile(0.76, 0.86, z0, z1), 96);
    rg.rotateX(Math.PI / 2);
    return rg;
  };
  const rimBack = mesh(rimGeo(-0.06, 0), wood(0xb07a40));
  rimBack.name = 'rimBack';
  const rimFront = mesh(rimGeo(0.4, 0.46), wood(0xb07a40));
  rimFront.name = 'rimFront';
  const spokes = (z0: number, z1: number): THREE.BufferGeometry => {
    const gs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const b = boxGeo(0.2, 0.77, -0.025, 0.025, z0, z1);
      b.rotateZ(k * 45 * D2R);
      gs.push(b);
    }
    return merge(gs);
  };
  const spokesBack = mesh(spokes(-0.055, -0.005), wood(0x8a5a30));
  spokesBack.name = 'spokesBack';
  const spokesFront = mesh(spokes(0.405, 0.455), wood(0x8a5a30));
  spokesFront.name = 'spokesFront';
  wheel.add(axle, hub, rimBack, rimFront, spokesBack, spokesFront);
  const paddleMat = paint(0xe8a33a);
  const paddleGeo = boxGeo(0.8, 1.23, -0.025, 0.025, -0.06, 0.46);
  for (let k = 0; k < 16; k++) {
    const p = mesh(paddleGeo, paddleMat);
    p.name = `paddle_${k}`;
    p.rotation.z = 22.5 * k * D2R;
    wheel.add(p);
  }
  g.add(wheel);

  // ── 물 몸체 ──
  const waterAngs = [223, 227, 231, 235, 239, 243, 247, 251, 255, 259, 263, 267, 270];
  const waterPts: V2[] = [[-1.94, 0.765], [-0.84, 0.765], ...arcPts(CX, CY, 1.41, waterAngs), [1.94, 0.31], [1.94, 1.06], [-1.2, 1.06], [-1.2, 0.895], [-1.46, 0.895], [-1.46, 1.706], [-1.94, 1.706]];
  const water = mesh(zExt(shapeFrom(waterPts), -0.09, 0.47), ghost(0x3a8fd8, 0.3));
  water.name = 'water';
  water.castShadow = false;
  setMM(water, { kind: 'arrow' }); // 표시용 물 몸체(바퀴와 겹쳐 보이는 것이 정상)
  g.add(water);

  // ── 물 알갱이 64 ──
  const N = 64;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), glow(0x8fdcff, 0.6), N);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  setMM(dots, { kind: 'arrow' }); // 흐름 표시용 점
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const mod = (a: number, m: number): number => ((a % m) + m) % m;

  // ── 화살표 ──
  const arrowIn = flowArrow431(0.3);
  arrowIn.name = 'arrowIn';
  arrowIn.position.set(-1.92, 1.3, 0.55);
  const arrowOut = flowArrow431(0.4);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(1.42, 0.62, 0.55);
  const turnArrow = arcArrow431(1.34, 55, 115);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(CX, CY, 0.66);
  g.add(arrowIn, arrowOut, turnArrow);

  // ── 이름표 6 ──
  g.add(
    leaderTo(tag('물레바퀴', v(1.95, 2.95, 0.7)), 'rimFront'),
    leaderTo(tag('널판', v(1.95, 2.2, 0.7)), 'paddle_0'),
    leaderTo(tag('수문', v(-2.25, 2.3, 0.7)), 'gate'),
    leaderTo(tag('핸들', v(-2.25, 3.05, 0.7)), 'handle'),
    leaderTo(tag('물 들어옴', v(-2.1, 0.45, 0.7)), 'arrowIn'),
    leaderTo(tag('물 나감', v(2.2, 0.62, 0.7)), 'arrowOut')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let theta = 0;
  const apply = (): void => {
    theta = state431(tm).theta;
    wheel.rotation.z = theta;
    let n = 0;
    for (const zL of K431.LANES) {
      for (let j = 0; j < 8; j++) {
        for (const m of [-1, 1]) {
          const age = mod(tm + K431.TP * j + K431.E * m + K431.C0, K431.AGE);
          const d = dropPos431(age);
          pos.set(d.x, d.y, zL);
          const s = d.visible ? 1 : 0;
          sc.set(s, s, s);
          mtx.compose(pos, quat, sc);
          dots.setMatrixAt(n++, mtx);
        }
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: mod(theta * DEG, 360).toFixed(0) + '°' },
      { label: '물 빠르기', value: '들어올 때 1.6 → 널판과 함께 0.8 → 나갈 때 1.3' },
      { label: '원리', value: '수문 아래로 빠르게 흘러온 물이 바퀴 아래쪽 널판을 밀어 바퀴를 돌리고, 힘을 넘겨준 물은 느려져서 흘러간다' },
      { label: '보는 법', value: '하늘빛 점은 물 알갱이. 널판 사이 칸에 실려 함께 돈다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.75, 7.0], target: [0, 1.65, 0.2] }
  };
}
