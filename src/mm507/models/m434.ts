// 434 푸르네이롱 터빈 — 축이 세로로 선 수평 터빈. 높은 물탱크의 물이 관을 타고 내려와 가운데로 들어가고,
// 고정된 초록 안내 날개 A 가 바깥으로 비스듬히 돌려 보내면 도는 주황 바퀴 B 의 날개를 밀어 바퀴를 돌린 뒤 둘레에서 아래로 떨어져
// 낮은 물받이에 고이고 한쪽 물길로 흘러 나간다. 바퀴 각 θ 하나만 시간표, 물 입자는 t 만의 닫힌 식.
// 판화의 평면도는 터빈 그룹을 x 축으로 −90° 눕혀 그대로 위에서 보이게 했다(정면 좌표 (x, y−OY, z) → 세계 (x, H+z, TZ−y)).
// 설계표 docs/mm507-sheets/434.md · 키트 kit/k434.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { floorStand, leaderTo, setMM, tag } from '../kit';
import { castIron, glass, glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { pipe466 } from '../kit/k466';
import { zExt } from '../kit/k336';
import { K434, arcArrow434, drop434, dotWorld434, flowArrow434, pipeLen434, state434, supplyPos434, vane434, vaneOutline434 } from '../kit/k434';

const DEG = Math.PI / 180;
const { H, TZ, TQ } = K434;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 터빈 평면(원판 끝면이 z 방향) 원판 */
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
/** 세계 상자 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 평면 모양(shape.y = −세계 z)을 높이 y0~y1 로 세운다. z 는 zc 만큼 옮김 */
function flat(shape: THREE.Shape, y0: number, y1: number, zc: number): THREE.BufferGeometry {
  const g = zExt(shape, y0, y1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, zc);
  return g;
}
function put(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, opts: { shadow?: boolean; flow?: boolean } = {}): THREE.Mesh {
  const m = mesh(geo, mat);
  m.name = name;
  if (opts.shadow === false) m.castShadow = false;
  if (opts.flow) setMM(m, { kind: 'flow' });
  parent.add(m);
  return m;
}
function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh === true) setMM(c, { kind: 'arrow' });
  });
  setMM(o, { kind: 'arrow' });
}

export default function buildM434(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(floorStand(4.6, 3.8));

  // ── 터빈 그룹: 판화 평면도를 눕힌다(축 = 세로) ──
  const turbine = new THREE.Group();
  turbine.name = 'turbine';
  turbine.position.set(0, H, TZ);
  turbine.rotation.x = -Math.PI / 2;
  g.add(turbine);

  // 바퀴 묶음 B(시계로 돎)
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  const shaftGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.47, 40);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, -0.215); // 로컬 z −0.45 ~ 0.02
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
  turbine.add(wheel);

  // 안내 판·날개·덮개·내림관(고정)
  const guidePlate = mesh(ring(0.1, 0.9, -0.12, -0.08), paint(0x9aa4ad));
  guidePlate.name = 'guidePlate';
  turbine.add(guidePlate);
  const guideMat = paint(0x4fb86a);
  for (let i = 0; i < 8; i++) {
    const m = mesh(zExt(vane434('guide', i), -0.085, 0.062), guideMat);
    m.name = `guide_${i}`;
    m.userData.outline = vaneOutline434('guide', i);
    turbine.add(m);
  }
  const guideCover = mesh(ring(0.44, 0.9, 0.06, 0.08), clearGlass(0xd8ecff, 0.07));
  guideCover.name = 'guideCover';
  guideCover.castShadow = false;
  // 내림관: 옆 벽 + 윗 뚜껑(관이 들어오는 구멍 0.12)
  const penstock = mesh(merge([ring(0.42, 0.46, 0.075, 0.42), ring(0.12, 0.46, 0.418, 0.45)]), clearGlass(0xd8ecff, 0.07));
  penstock.name = 'penstock';
  penstock.castShadow = false;
  turbine.add(guideCover, penstock);

  // 도는 방향 화살표(터빈 평면, 위에서 보아 시계)
  const turnArrow = arcArrow434(1.5, 75, 30);
  turnArrow.name = 'turnArrow';
  turnArrow.position.set(0, 0, 0.1);
  markArrow(turnArrow);
  turbine.add(turnArrow);

  // ── 아래 축받이(수조 가운데 받침 기둥, 축 구멍) ──
  const postTop = H - 0.2;
  const postShape = new THREE.Shape();
  postShape.absarc(0, 0, 0.16, 0, Math.PI * 2, false);
  postShape.holes.push(circlePath(0, 0, 0.072));
  const postGeo = zExt(postShape, K434.FLOOR, postTop, 0, 48);
  postGeo.rotateX(-Math.PI / 2);
  postGeo.translate(0, 0, TZ);
  const post = mesh(postGeo, paint(0x5b6e7a));
  post.name = 'basinPost';
  g.add(post);

  // ── 물받이(둥근 수조): 맑은 벽 + 불투명 테 + 파란 물, +x 쪽 터짐 → 낮은 물길 ──
  const notch = 6 * DEG;
  const wallShape = annularSector(K434.R_IN, K434.R_OUT, notch, Math.PI * 2 - notch);
  // 벽은 수면 조금 위(0.56)까지의 불투명 남색 벽 + 밝은 테(바퀴 아랫면 0.67 보다 낮아 바퀴 밑·떨어지는 물을 가리지 않음)
  const WALL_TOP = 0.56;
  put(g, flat(wallShape, K434.FLOOR, WALL_TOP, TZ), paint(0x3f5f86), 'basinWall');
  const rimShape = annularSector(K434.R_IN, K434.R_OUT, notch, Math.PI * 2 - notch);
  put(g, flat(rimShape, WALL_TOP, WALL_TOP + 0.02, TZ), paint(0xb9c6d3), 'basinRim');
  // 물 밑 불투명 물빛 바닥(보랏빛 방지) — 윗면 0.184, 물은 0.186 부터
  const bedGeo = new THREE.CylinderGeometry(K434.R_IN - 0.005, K434.R_IN - 0.005, 0.005, 96);
  bedGeo.translate(0, 0.1815, TZ);
  put(g, bedGeo, paint(0x4f9fd8), 'basinBed', { shadow: false, flow: true });
  const basinWaterGeo = new THREE.CylinderGeometry(K434.R_IN - 0.005, K434.R_IN - 0.005, K434.WATER_Y - 0.186, 96);
  basinWaterGeo.translate(0, (K434.WATER_Y + 0.186) / 2, TZ);
  put(g, basinWaterGeo, clearGlass(0x2a90ff, 0.36), 'basinWater', { shadow: false, flow: true });
  // 물길: 불투명 옆벽 두 장 + 물빛 바닥 + 낮아지는 물(비탈 윗면)
  const chW = 0.19;
  put(
    g,
    merge([box(1.705, K434.CH_END, K434.FLOOR, 0.47, TZ + chW - 0.01, TZ + chW + 0.01), box(1.705, K434.CH_END, K434.FLOOR, 0.47, TZ - chW - 0.01, TZ - chW + 0.01)]),
    paint(0x3f5f86),
    'channelWall'
  );
  put(g, box(1.645, K434.CH_END, 0.179, 0.184, TZ - K434.CH_HALF, TZ + K434.CH_HALF), paint(0x4f9fd8), 'channelBed', { shadow: false, flow: true });
  const chShape = shapeFrom([
    [1.645, 0.186],
    [K434.CH_END, 0.186],
    [K434.CH_END, K434.CH_WATER_END],
    [1.645, K434.WATER_Y]
  ]);
  const chWaterGeo = zExt(chShape, -K434.CH_HALF, K434.CH_HALF);
  chWaterGeo.translate(0, 0, TZ);
  put(g, chWaterGeo, clearGlass(0x2a90ff, 0.36), 'channelWater', { shadow: false, flow: true });

  // ── 안내 판을 붙잡는 다리(수조 테 위 기둥 3 + 가는 팔 3 → 내림관 벽) ──
  const bridgeParts: THREE.BufferGeometry[] = [];
  for (const phiDeg of [90, 200, 340]) {
    const a = phiDeg * DEG;
    const cx = 1.68 * Math.cos(a);
    const cz = TZ - 1.68 * Math.sin(a);
    bridgeParts.push(box(cx - 0.03, cx + 0.03, 0.575, 1.08, cz - 0.03, cz + 0.03));
    const arm = new THREE.BoxGeometry(1.68 - 0.455, 0.05, 0.06);
    arm.translate((1.68 + 0.455) / 2, 1.055, 0);
    arm.rotateY(a);
    arm.translate(0, 0, TZ);
    bridgeParts.push(arm);
  }
  put(g, merge(bridgeParts), paint(0x8a97a3), 'bridge');

  // ── 높은 물탱크(다리 위, 앞이 맑은 유리, 파란 물) ──
  const tx = 0.45;
  const tz = 0.115;
  const tankPlateShape = shapeFrom([
    [-tx, -tz],
    [tx, -tz],
    [tx, tz],
    [-tx, tz]
  ]);
  tankPlateShape.holes.push(circlePath(0, 0, 0.098));
  put(g, flat(tankPlateShape, 2.0, 2.05, TQ), paint(0x8a97a3), 'tankBase');
  put(
    g,
    merge([box(-0.4 - 0.04, -0.4 + 0.04, K434.FLOOR, 2.005, TQ - 0.1, TQ + 0.1), box(0.4 - 0.04, 0.4 + 0.04, K434.FLOOR, 2.005, TQ - 0.1, TQ + 0.1)]),
    paint(0x5b6e7a),
    'tankLegs'
  );
  // 모서리 기둥 4(바닥판 ~ 윗테) + 불투명 뒤벽
  const cp: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cp.push(box(sx < 0 ? -tx : tx - 0.03, sx < 0 ? -tx + 0.03 : tx, 2.048, 2.885, sz < 0 ? TQ - tz : TQ + tz - 0.03, sz < 0 ? TQ - tz + 0.03 : TQ + tz));
  put(g, merge(cp), paint(0x6b7f93), 'tankPosts');
  put(g, box(-tx + 0.035, tx - 0.035, 2.048, 2.885, TQ - tz, TQ - tz + 0.012), paint(0x9fb0c2), 'tankBack');
  put(
    g,
    merge([
      box(-tx, tx, 2.05, 2.9, TQ + tz - 0.01, TQ + tz),
      box(-tx, -tx + 0.01, 2.05, 2.9, TQ - tz, TQ + tz),
      box(tx - 0.01, tx, 2.05, 2.9, TQ - tz, TQ + tz)
    ]),
    clearGlass(0xcfe8ff, 0.07),
    'tankGlass',
    { shadow: false }
  );
  put(
    g,
    merge([
      box(-tx - 0.01, tx + 0.01, 2.88, 2.905, TQ + tz - 0.02, TQ + tz + 0.01),
      box(-tx - 0.01, tx + 0.01, 2.88, 2.905, TQ - tz - 0.01, TQ - tz + 0.02),
      box(-tx - 0.01, -tx + 0.02, 2.88, 2.905, TQ - tz, TQ + tz),
      box(tx - 0.02, tx + 0.01, 2.88, 2.905, TQ - tz, TQ + tz)
    ]),
    paint(0x6b7f93),
    'tankRim'
  );
  put(g, box(-tx + 0.032, tx - 0.032, 2.052, 2.7, TQ - tz + 0.032, TQ + tz - 0.032), clearGlass(0x0a5fd8, 0.65), 'tankWater', { shadow: false, flow: true });

  // ── 맑은 관(위로 오르는 곳 없음) + 속의 물 ──
  const pipeOuter = pipe466([v(0, 2.03, TQ), v(0, 1.9, TQ), v(0, 1.55, TZ), v(0, 1.15, TZ)], 0.1, clearGlass(0xd8ecff, 0.08), 0.085);
  pipeOuter.name = 'supplyPipe';
  pipeOuter.castShadow = false;
  g.add(pipeOuter);
  const pipeWater = pipe466([v(0, 2.06, TQ), v(0, 1.9, TQ), v(0, 1.55, TZ), v(0, 1.15, TZ)], 0.065, clearGlass(0x2f8fe0, 0.55));
  pipeWater.name = 'pipeWater';
  pipeWater.castShadow = false;
  setMM(pipeWater, { kind: 'flow' });
  g.add(pipeWater);

  // ── 물 입자 ──
  const entries: { i: number; k: number; j: number; ci: number; d: ReturnType<typeof drop434> }[] = [];
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 2; k++) {
      const d = drop434(i, k);
      for (let j = 0; j < d.slots; j++) entries.push({ i, k, j, ci: K434.C_I[i % 4]!, d });
    }
  }
  const dotsMat = glow(0x7fd0ff, 0.6);
  dotsMat.transparent = true;
  const waterDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), dotsMat, entries.length);
  waterDots.name = 'waterDots';
  waterDots.frustumCulled = false;
  waterDots.renderOrder = 3;
  setMM(waterDots, { kind: 'flow' });
  const NS = 20;
  const supMat = glow(0x7fd0ff, 0.6);
  supMat.transparent = true;
  const supplyDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), supMat, NS);
  supplyDots.name = 'supplyDots';
  supplyDots.frustumCulled = false;
  supplyDots.renderOrder = 3;
  setMM(supplyDots, { kind: 'flow' });
  g.add(waterDots, supplyDots);
  const PL = pipeLen434();

  // ── 화살표(진짜 방향만) ──
  const arrowIn = flowArrow434(0.4);
  arrowIn.name = 'arrowIn';
  arrowIn.position.set(0.3, 1.85, TZ);
  arrowIn.rotation.z = -Math.PI / 2; // 아래로
  markArrow(arrowIn);
  const arrowOut = flowArrow434(0.34);
  arrowOut.name = 'arrowOut';
  arrowOut.position.set(1.85, 0.62, TZ);
  markArrow(arrowOut);
  g.add(arrowIn, arrowOut);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('안내 날개 A', v(-1.8, 1.9, -0.1)), 'guide_2'),
    leaderTo(tag('바퀴 날개 B', v(-2.0, 0.55, 1.35)), 'bucket_11'),
    leaderTo(tag('바퀴 B', v(-2.1, 1.05, 0.35)), 'wheelDisk'),
    leaderTo(tag('물 들어옴', v(1.15, 1.85, TZ)), 'arrowIn'),
    leaderTo(tag('물 나감', v(1.85, 1.1, 0.85)), 'arrowOut'),
    leaderTo(tag('물탱크', v(1.25, 2.4, TQ)), 'tankBase'),
    leaderTo(tag('물받이 통', v(2.0, 0.8, -1.0)), 'basinRim'),
    leaderTo(tag('축', v(-0.95, 1.75, 1.1)), 'shaft')
  );

  // ── 자세 ──
  const dummy = new THREE.Object3D();
  let theta = 0;
  const apply = (): void => {
    theta = state434(tm).theta;
    wheel.rotation.z = theta;
    for (let n = 0; n < entries.length; n++) {
      const e = entries[n]!;
      const AGE = e.d.slots * K434.TB;
      const age = (((tm + K434.TB * e.j + e.ci) % AGE) + AGE) % AGE;
      const w = dotWorld434(e.i, e.k, age, e.d);
      if (w.visible) {
        dummy.position.set(w.p[0], w.p[1], w.p[2]);
        dummy.scale.setScalar(1);
      } else {
        dummy.position.set(0, H, TZ);
        dummy.scale.setScalar(0.0001);
      }
      dummy.updateMatrix();
      waterDots.setMatrixAt(n, dummy.matrix);
    }
    waterDots.instanceMatrix.needsUpdate = true;
    for (let q = 0; q < NS; q++) {
      const s = (((K434.PIPE_SPEED * tm + (PL / NS) * q) % PL) + PL) % PL;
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
      {
        label: '보는 법',
        value: '터빈의 축이 세로로 서고 바퀴가 수평으로 돈다. 위에서 내려다보면 판화와 같다. 초록은 고정된 안내 날개 A, 주황은 도는 바퀴 B 의 날개'
      },
      {
        label: '물의 길',
        value: '높은 물탱크의 물이 관을 타고 아래로 내려와 가운데로 들어간다. 안내 날개 사이로 안에서 바깥으로 흘러 바퀴 날개를 민 뒤, 둘레에서 아래로 떨어져 물받이에 고이고 한쪽 물길로 나간다. 물은 늘 높은 곳에서 낮은 곳으로만 흐른다'
      },
      { label: '원리', value: '가운데로 내려온 물을 안내 날개가 비스듬히 바깥으로 돌려 보내고, 그 물이 바퀴 날개를 밀어 바퀴를 돌린 뒤 바깥 둘레로 빠져나간다' },
      { label: '날개 휜 방향', value: '안내 날개는 바깥으로 갈수록 시계 쪽, 바퀴 날개는 반시계 쪽으로 휜다' },
      { label: '보충한 부분', value: '판화에 없는 물탱크·관·물받이·받침 기둥·받치는 팔은 이해를 돕기 위해 보충했다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 5.4, 6.0], target: [0, 1.35, -0.35] }
  };
}
