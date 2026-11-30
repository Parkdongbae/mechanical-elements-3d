// 435 워런 중앙 배출 터빈 — 축이 세로로 선 수평 터빈. 높은 물탱크의 물이 관으로 내려와 바깥 고정 안내 날개 a 를 둘러싼 고리 물길을 돌고,
// 안내 날개 사이로 비스듬히 안쪽으로 들어가 시계 쪽으로 돌며 안쪽 바퀴 b 의 날개를 민 뒤, 가운데 구멍으로 아래로 떨어져 물받이로 간다.
// 판화(평면도)의 xy 를 눕혔다: 기존 정면 좌표 (x, y−O_y, z) → 세계 (x, 높이 + z, −(y−O_y)), 즉 터빈 그룹을 x 축으로 −90° 돌림.
// 설계표 docs/mm507-sheets/435.md · 키트 kit/k435.ts. 바퀴 각 θ 하나만 입력, 물 점은 시간 t 만의 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { floorStand, leaderTo, setMM, tag } from '../kit';
import { brass, darkSteel, glass, glow, paint } from '../../models/materials';
import { extrude, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';
import { zExt } from '../kit/k336';
import { W435,arcArrow435, dotWorld435, flowArrow435, mouth435, state435, syncOffset435, vaneOutline435, vane435 } from '../kit/k435';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const H = W435.H;

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 터빈 로컬(축 z) 관 — 안 rIn · 바깥 rOut, z0~z1 */
function ring(rIn: number, rOut: number, z0: number, z1: number, segs = 120): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 두 점 사이의 원기둥(반지름 r) */
function rodGeo(a: THREE.Vector3, b: THREE.Vector3, r: number, open = false): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 24, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};
const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });
const noShadow = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = false;
  return m;
};

export default function buildM435(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(floorStand(4.6, 3.8));

  // ───────── 터빈 묶음: 판화 평면을 눕힘(x 축 −90°), 원점 (0, H, 0) ─────────
  const turbine = new THREE.Group();
  turbine.name = 'turbine';
  turbine.position.set(0, H, 0);
  turbine.rotation.x = -Math.PI / 2;
  g.add(turbine);

  // 고정: 안내 판(바깥 물길 바닥까지) · 바깥 맑은 벽 · 테
  const guidePlate = mesh(ring(0.99, 1.6, -0.1, -0.06), paint(0x9aa4ad));
  guidePlate.name = 'guidePlate';
  const outerWall = noShadow(mesh(ring(1.52, 1.56, -0.07, 0.17), clearGlass(0xdfeef5, 0.1)));
  outerWall.name = 'outerWall';
  // 윗테는 가는 세로 기둥 8 개로 바닥판에 이어짐(관이 들어오는 45° 자리는 피해 22.5° + 45°·m)
  const rimGeos: THREE.BufferGeometry[] = [ring(1.51, 1.595, 0.165, 0.185)];
  for (let m = 0; m < 8; m++) {
    const pg = boxGeo(1.559, 1.59, -0.015, 0.015, -0.065, 0.17);
    pg.rotateZ((22.5 + 45 * m) * DEG);
    rimGeos.push(pg);
  }
  const outerRim = mesh(merge(rimGeos), paint(0xb8c2cc));
  outerRim.name = 'outerRim';
  const waterRing = noShadow(mesh(ring(1.3, 1.515, -0.055, 0.1), clearGlass(0x2f8fe0, 0.4)));
  waterRing.name = 'waterRing';
  flow(waterRing);
  turbine.add(guidePlate, outerWall, outerRim, waterRing);

  // 고정: 다리 넷(안내 판 아래, 바닥까지) · 축받이 고리와 살 넷
  const legGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) legGeos.push(boxGeo(0.92 * sx - 0.04, 0.92 * sx + 0.04, 0.92 * sy - 0.04, 0.92 * sy + 0.04, -(H - 0.175), -0.09));
  const legs = mesh(merge(legGeos), paint(0x5b6e7a));
  legs.name = 'legs';
  const bearingGeos: THREE.BufferGeometry[] = [ring(0.235, 0.34, -0.36, -0.16, 64)];
  for (const a of [45, 135, 225, 315]) {
    const sg = boxGeo(0.3, 1.3, -0.035, 0.035, -0.36, -0.28);
    sg.rotateZ(a * DEG);
    bearingGeos.push(sg);
  }
  const bearing = mesh(merge(bearingGeos), paint(0x5b6e7a));
  bearing.name = 'bearing';
  turbine.add(legs, bearing);

  const guideMat = paint(0x4fb86a);
  for (let k = 0; k < 16; k++) {
    const m = mesh(zExt(vane435('guide', k), -0.065, 0.1), guideMat);
    m.name = `guide_${k}`;
    m.userData.outline = vaneOutline435('guide', k);
    turbine.add(m);
  }

  // 바퀴 묶음(세로축 둘레, rotation.z = θ): 속 빈 축 · 놋쇠 테 · 가운데가 뚫린 원판 · 살 넷 · 날개 20
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  const shaft = mesh(ring(0.17, 0.22, -0.42, -0.13, 64), darkSteel());
  shaft.name = 'shaft';
  const hub = mesh(ring(0.165, 0.26, -0.155, -0.04, 64), brass());
  hub.name = 'hub';
  const wheelDisk = mesh(ring(0.2, 0.95, -0.1, -0.06, 120), paint(0x6f7b86));
  wheelDisk.name = 'wheelDisk';
  const armGeos: THREE.BufferGeometry[] = [];
  for (const a of [45, 135, 225, 315]) {
    const ag = boxGeo(0.26, 0.69, -0.05, 0.05, -0.065, -0.04);
    ag.rotateZ(a * DEG);
    armGeos.push(ag);
  }
  const arms = mesh(merge(armGeos), paint(0x8a96a2));
  arms.name = 'arms';
  wheel.add(shaft, hub, wheelDisk, arms);
  const bucketMat = paint(0xe8a33a);
  for (let j = 0; j < 20; j++) {
    const m = mesh(zExt(vane435('bucket', j), -0.065, 0.1), bucketMat);
    m.name = `bucket_${j}`;
    m.userData.outline = vaneOutline435('bucket', j);
    wheel.add(m);
  }
  turbine.add(wheel);

  // ───────── 높은 물탱크(뒤 오른쪽, 다리 위) ─────────
  const T = W435.TANK;
  // 바닥판: 관이 지나가는 구멍(반지름 0.085)이 뚫림. 모양 y = −세계 z, rotateX(−90°) 로 눕힘
  const baseShape = new THREE.Shape();
  baseShape.moveTo(T.x0 - 0.03, -(T.z1 + 0.03));
  baseShape.lineTo(T.x1 + 0.03, -(T.z1 + 0.03));
  baseShape.lineTo(T.x1 + 0.03, -(T.z0 - 0.03));
  baseShape.lineTo(T.x0 - 0.03, -(T.z0 - 0.03));
  baseShape.closePath();
  const baseHole = new THREE.Path();
  baseHole.absarc(W435.P0[0], -W435.P0[2], 0.12, 0, Math.PI * 2, true);
  baseShape.holes.push(baseHole);
  const baseGeo = extrude(baseShape, 0.04, 0, 32);
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.translate(0, T.floorY - 0.02, 0);
  const frameGeos: THREE.BufferGeometry[] = [baseGeo];
  for (const x of [T.x0 + 0.03, T.x1 - 0.03]) for (const z of [T.z0 + 0.07, T.z1 - 0.12]) frameGeos.push(boxGeo(x - 0.025, x + 0.025, 0.175, T.floorY - 0.035, z - 0.025, z + 0.025));
  const rimY = T.topY;
  frameGeos.push(
    boxGeo(T.x0 - 0.01, T.x1 + 0.01, rimY - 0.02, rimY + 0.01, T.z0 - 0.01, T.z0 + 0.03),
    boxGeo(T.x0 - 0.01, T.x1 + 0.01, rimY - 0.02, rimY + 0.01, T.z1 - 0.03, T.z1 + 0.01),
    boxGeo(T.x0 - 0.01, T.x0 + 0.03, rimY - 0.02, rimY + 0.01, T.z0 - 0.01, T.z1 + 0.01),
    boxGeo(T.x1 - 0.03, T.x1 + 0.01, rimY - 0.02, rimY + 0.01, T.z0 - 0.01, T.z1 + 0.01)
  );
  // 모서리 기둥 넷(바닥판 ↔ 윗테) · 불투명한 뒤벽
  for (const x of [T.x0 - 0.01, T.x1 - 0.03]) for (const z of [T.z0 - 0.01, T.z1 - 0.03]) frameGeos.push(boxGeo(x, x + 0.04, T.floorY - 0.01, rimY - 0.01, z, z + 0.04));
  frameGeos.push(boxGeo(T.x0, T.x1, T.floorY - 0.01, rimY - 0.01, T.z0 + 0.0, T.z0 + 0.02));
  const tankFrame = mesh(merge(frameGeos), paint(0x6f8294));
  tankFrame.name = 'tankFrame';
  // 앞·옆은 맑은 유리(뒤벽 앞면 z0+0.02 에서 시작)
  const tankGlass = noShadow(mesh(boxGeo(T.x0 + 0.04, T.x1 - 0.04, T.floorY + 0.001, T.topY - 0.02, T.z0 + 0.02, T.z1 - 0.01), clearGlass(0xdfeef5, 0.07)));
  tankGlass.name = 'tankGlass';
  const tankWater = noShadow(mesh(boxGeo(T.x0 + 0.045, T.x1 - 0.045, T.floorY + 0.002, T.surfY - 0.004, T.z0 + 0.025, T.z1 - 0.015), clearGlass(0x1f6fd0, 0.62)));
  tankWater.name = 'tankWater';
  flow(tankWater);
  // 수면: 얇고 밝은 파랑 면(수면이 또렷이 보임)
  const tankSurface = noShadow(mesh(boxGeo(T.x0 + 0.045, T.x1 - 0.045, T.surfY - 0.004, T.surfY, T.z0 + 0.025, T.z1 - 0.015), paint(0x5fb4f5)));
  tankSurface.name = 'tankSurface';
  flow(tankSurface);
  g.add(tankFrame, tankGlass, tankWater, tankSurface);

  // 관: 탱크 아래 쪽에서 바깥 물길 위로, 어디서도 올라가지 않는 내리막
  const P0 = v(...W435.P0);
  const P1 = v(...mouth435());
  const pdir = P1.clone().sub(P0).normalize();
  const pipe = noShadow(mesh(rodGeo(P0.clone().addScaledVector(pdir, 0.04), P1, 0.06, true), clearGlass(0xdfeef5, 0.12)));
  pipe.name = 'pipe';
  const pipeWater = noShadow(mesh(rodGeo(P0.clone().addScaledVector(pdir, -0.03), P1, 0.045, true), clearGlass(0x2f8fe0, 0.5)));
  pipeWater.name = 'pipeWater';
  flow(pipeWater);
  // 관을 두른 띠(안 반지름 0.062 > 관 0.06 이라 겹치지 않음)
  const bandAt = (s: number, name: string): THREE.Mesh => {
    const c = P0.clone().lerp(P1, s);
    const bg = lathe(tubeProfile(0.062, 0.074, -0.025, 0.025), 32);
    bg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), pdir));
    bg.translate(c.x, c.y, c.z);
    return named(mesh(bg, paint(0xb8c2cc)), name);
  };
  g.add(pipe, pipeWater, bandAt(0.25, 'pipeBand1'), bandAt(0.8, 'pipeBand2'));

  // ───────── 터빈 밑 물받이(낮은 곳) · 앞쪽 낮은 물길 ─────────
  const wallT = 0.03;
  const bw = 0.81;
  const bTop = 0.35; // 낮은 불투명 벽(수면 0.30 보다 조금 위, 물기둥을 가리지 않음)
  const nW = 0.22; // 물길 입구 반폭
  const wallMat = paint(0x4fb86a);
  const basinWall = mesh(
    merge([
      boxGeo(-bw, bw, 0.178, bTop, -bw, -bw + wallT),
      boxGeo(-bw, -bw + wallT, 0.178, bTop, -bw, bw),
      boxGeo(bw - wallT, bw, 0.178, bTop, -bw, bw),
      boxGeo(-bw, -nW, 0.178, bTop, bw - wallT, bw),
      boxGeo(nW, bw, 0.178, bTop, bw - wallT, bw)
    ]),
    wallMat
  );
  basinWall.name = 'basinWall';
  // 물 밑의 불투명한 물빛 바닥(보랏빛이 되지 않게) — 점 높이 0.25~0.30 보다 아래
  const bedMat = paint(0x4f9fd8);
  const basinBed = noShadow(mesh(boxGeo(-bw + wallT + 0.005, bw - wallT - 0.005, 0.182, 0.235, -bw + wallT + 0.005, bw - wallT - 0.005), bedMat));
  basinBed.name = 'basinBed';
  flow(basinBed);
  const basinWater = noShadow(mesh(boxGeo(-bw + wallT + 0.005, bw - wallT - 0.005, 0.235, W435.BASIN_Y, -bw + wallT + 0.005, bw - wallT - 0.005), clearGlass(0x2f8fe0, 0.5)));
  basinWater.name = 'basinWater';
  flow(basinWater);
  const channelWall = mesh(
    merge([boxGeo(-nW - wallT, -nW, 0.178, 0.31, bw, W435.Z_END + 0.03), boxGeo(nW, nW + wallT, 0.178, 0.31, bw, W435.Z_END + 0.03)]),
    wallMat
  );
  channelWall.name = 'channelWall';
  const channelBed = noShadow(mesh(boxGeo(-nW + 0.005, nW - 0.005, 0.182, 0.2, bw - wallT - 0.01, W435.Z_END), bedMat));
  channelBed.name = 'channelBed';
  flow(channelBed);
  const channelWater = noShadow(mesh(boxGeo(-nW + 0.005, nW - 0.005, 0.2, W435.CH_Y, bw - wallT - 0.01, W435.Z_END), clearGlass(0x2f8fe0, 0.5)));
  channelWater.name = 'channelWater';
  flow(channelWater);
  // 가운데 구멍으로 떨어지는 물기둥
  const fall = noShadow(mesh(rodGeo(v(0, W435.BASIN_Y, 0), v(0, H - 0.07, 0), 0.13), clearGlass(0x2f8fe0, 0.4)));
  fall.name = 'fallColumn';
  flow(fall);
  g.add(basinWall, basinBed, basinWater, channelWall, channelBed, channelWater, fall);

  // ───────── 물 점: 통로 16 × 되풀이 16 × 갈래 2 = 512 ─────────
  const NS = W435.LIFE / W435.SLOT;
  const NP = 16 * NS * 2;
  const dotMat = glow(0x8fdcff, 0.6);
  dotMat.transparent = true;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), dotMat, NP);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 3;
  flow(dots);
  g.add(dots);

  // ───────── 화살표(진짜 방향만) ─────────
  const turnArrow = arcArrow435(0.55, 150, 105);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(0, 0, 0.14);
  setMM(turnArrow, { kind: 'arrow' });
  turbine.add(turnArrow);
  const arrowRing = flowArrow435(0.32);
  arrowRing.name = 'arrowRing';
  arrowRing.position.set(1.45, 0.16, 0.3);
  arrowRing.rotation.z = -90 * DEG;
  setMM(arrowRing, { kind: 'arrow' });
  turbine.add(arrowRing);
  const arrowIn = flowArrow435(0.34);
  arrowIn.name = 'arrowIn';
  const mid = P0.clone().lerp(P1, 0.5).add(v(0.2, 0.0, 0.2));
  arrowIn.position.copy(mid).addScaledVector(pdir, -0.17);
  arrowIn.quaternion.setFromUnitVectors(v(1, 0, 0), pdir);
  setMM(arrowIn, { kind: 'arrow' });
  g.add(arrowIn);
  const arrowOut = flowArrow435(0.28);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(0.52, 0.82, 0);
  arrowOut.rotation.z = -90 * DEG;
  setMM(arrowOut, { kind: 'arrow' });
  g.add(arrowOut);

  // ───────── 이름표 ─────────
  g.add(
    leaderTo(tag('안내 날개 a', v(-2.17, 2.39, -0.27)), 'guide_5'),
    leaderTo(tag('바퀴 b', v(-2.17, 1.9, 0.04)), 'wheelDisk'),
    leaderTo(tag('바퀴 날개', v(-2.17, 1.39, 0.35)), 'bucket_12'),
    leaderTo(tag('물 나감(가운데)', v(-2.17, 0.83, 0.7)), 'bearing'),
    leaderTo(tag('축', v(-2.17, 0.21, 1.09)), 'shaft'),
    leaderTo(tag('물탱크', v(2.2, 2.97, -0.63)), 'tankFrame'),
    leaderTo(tag('물 들어옴', v(2.2, 2.39, -0.27)), 'pipeBand2'),
    leaderTo(tag('바깥 물길', v(2.2, 1.5, 0.28)), 'outerRim'),
    leaderTo(tag('가운데 배출 구멍', v(2.2, 1.01, 0.59)), 'hub'),
    leaderTo(tag('물받이 통', v(2.2, 0.39, 0.98)), 'basinWall')
  );

  // ───────── 자세: 시간 t 만의 닫힌 식 ─────────
  const tmp = new THREE.Object3D();
  let theta = 0;
  const offs: number[] = [];
  for (let k = 0; k < 16; k++) offs.push(syncOffset435(k));
  const apply = (): void => {
    theta = state435(t).theta;
    wheel.rotation.z = theta;
    let idx = 0;
    for (let k = 0; k < 16; k++) {
      for (let j = 0; j < NS; j++) {
        const u = (((t + j * W435.SLOT + offs[k]!) % W435.LIFE) + W435.LIFE) % W435.LIFE;
        for (let l = 0; l < 2; l++) {
          const d = dotWorld435(k, l, u);
          tmp.position.set(d.p[0], d.p[1], d.p[2]);
          tmp.scale.setScalar(d.scale);
          tmp.updateMatrix();
          dots.setMatrixAt(idx++, tmp.matrix);
        }
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 5.3, 6.4], target: [0, 1.2, -0.2] },
    notes: () => [
      { label: '바퀴 각', value: ((((-theta / DEG) % 360) + 360) % 360).toFixed(0) + '° (시계)' },
      { label: '보는 법', value: '축이 세로로 서고 바퀴가 수평으로 돈다. 위에서 내려다보면 판화와 같다. 초록은 바깥의 고정 안내 날개 a, 주황은 안쪽에서 도는 바퀴 b 의 날개' },
      { label: '원리', value: '물은 높은 물탱크에서 관으로 내려와 바깥 물길을 돌고, 안내 날개 사이로 비스듬히 안쪽으로 들어가 바퀴 날개를 밀어 바퀴를 돌린다. 그 뒤 가운데 구멍으로 아래로 떨어져 물받이에 모이고 더 낮은 물길로 흘러나간다' },
      { label: '푸르네이롱과 비교', value: '푸르네이롱(434번)은 안 → 밖, 워런은 밖 → 안으로 물이 흐른다' },
      { label: '보충한 것', value: '물탱크, 관, 바깥 물길, 물받이, 다리는 판화에 없어서 보충했다. 물은 언제나 높은 곳에서 낮은 곳으로만 흐른다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
