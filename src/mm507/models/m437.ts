// 437 소용돌이형 수차 — 소용돌이 덮개 b 의 물길을 따라 물이 시계 방향으로 돌며 반지름 날개 a 를 밀고,
// 날개 사이로 안쪽에 든 물은 바퀴 판 구멍의 기운 버킷 c 로 들어가 구멍 끝에서 반시계로 뿜어지며 바퀴를 더 민다.
// 설계표 docs/mm507-sheets/437.md · 키트 kit/k437.ts. 바퀴 각 θ = (π/2)·t 하나만 시간표, 물 입자는 모두 t 의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K437, arrow437, flowArrow437, louverBucket437, polar437, spiralIn437, spiralOut437, state437 } from '../kit/k437';
import { brass, castIron, copper, ghost, glass, glow, paint, steel, wood } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const [CX, CY] = K437.C;

/** 세계 (x, y) 윤곽을 z0 ~ z1 로 압출한 메시 */
function plate(shape: THREE.Shape, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(extrude(shape, z1 - z0, 0, 64), mat);
  m.position.z = (z0 + z1) / 2;
  m.name = name;
  return m;
}

/** x 0 ~ 1 상자 (x0~x1, y0~y1, z0~z1) */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 축 z 원기둥 (중심 x, y), z0 ~ z1 */
function cylZ(x: number, y: number, r: number, z0: number, z1: number, mat: THREE.Material, name: string, segs = 40): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.set(x, y, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 나선 점열: α 를 a0 → a1 (step 도) 로 가며 반지름 함수 rf 적용 */
function spiralPts(rf: (a: number) => number, a0: number, a1: number, step: number): V2[] {
  const out: V2[] = [];
  const n = Math.round(Math.abs(a1 - a0) / step);
  const sgn = a1 >= a0 ? 1 : -1;
  for (let i = 0; i <= n; i++) {
    const a = a0 + sgn * step * i;
    out.push(polar437(rf(a), a));
  }
  return out;
}

export default function buildM437(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  const iron = castIron();

  // ── 덮개 판(뒤판 덮개): 나선 바깥 · 구멍 r 0.82 ──
  {
    const pts: V2[] = [[-0.68, 3.25], [-0.68, 2.2711], ...spiralPts(spiralOut437, -220, 85, 5), [0.06, 3.1546], [0.06, 3.25]];
    const shape = shapeFrom(pts);
    shape.holes.push(circlePath(CX, CY, 0.82));
    g.add(plate(shape, -0.06, -0.02, iron, 'casingPlate'));
  }

  // ── 소용돌이 덮개 b: 나선 벽(위 토막 + 나머지) ──
  {
    const top: V2[] = [...spiralPts(spiralOut437, 90, 20, 5), ...spiralPts(spiralIn437, 20, 90, 5)];
    g.add(plate(shapeFrom(top), -0.02, 0.22, iron, 'spiralWallTop'));
    const rest: V2[] = [...spiralPts(spiralOut437, 20, -235, 5), ...spiralPts(spiralIn437, -235, 20, 5)];
    g.add(plate(shapeFrom(rest), -0.02, 0.22, iron, 'spiralWall'));
  }

  // ── 들어오는 관 벽 ──
  g.add(box(-0.68, -0.62, 2.25, 3.25, -0.02, 0.22, iron, 'ductWallL'));
  g.add(box(0.0, 0.06, 3.1, 3.25, -0.02, 0.22, iron, 'ductWallR'));

  // ── 받침 안장 ──
  {
    const pts: V2[] = [
      [-0.4, 0.18], [0.4, 0.18], [0.4, 0.4645], [0.3804, 0.4593], [0.2959, 0.443], [0.2111, 0.4328], [0.1263, 0.4286], [0.0419, 0.4303],
      [-0.0416, 0.4379], [-0.1239, 0.4513], [-0.2045, 0.4704], [-0.283, 0.4948], [-0.3592, 0.5246], [-0.4, 0.544]
    ];
    // 뒷면은 덮개 판 뒷면(−0.06)보다 0.005 뒤로, 앞면은 나선 벽 앞면(0.22)보다 0.002 앞으로(같은 자리 면 겹침 방지)
    g.add(plate(shapeFrom(pts), -0.065, 0.218, iron, 'saddle'));
  }

  // ── 바퀴 묶음 ──
  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'wheelGroup';
  wheelGroup.position.set(CX, CY, 0);
  g.add(wheelGroup);
  {
    // 바퀴 판: 반투명 밝은 놋쇠, 부채꼴 구멍 넷
    const wp = new THREE.Shape();
    wp.absarc(0, 0, K437.R_WHEEL, 0, Math.PI * 2, false);
    for (const a0 of [45, -45, 225, 135]) wp.holes.push(annularSector(0.13, 0.5, a0 * DEG, (a0 + 45) * DEG));
    const pm = mesh(extrude(wp, 0.04, 0, 64), ghost(0xd9c27a, 0.45));
    pm.position.z = -0.02;
    pm.name = 'wheelPlate';
    wheelGroup.add(pm);

    // 굴대
    wheelGroup.add(cylZ(0, 0, K437.R_HUB, -0.05, 0.24, brass(), 'hub', 48));

    // 날개 a 여덟(빨강) — 판 앞면에 0.002 묻어 섬
    const vaneMat = paint(0xd8432f, { roughness: 0.5 });
    for (let k = 0; k < 8; k++) {
      const m = box(0.52, 0.8, -0.0175, 0.0175, -0.002, 0.2, vaneMat, `vaneA${k}`);
      const holder = new THREE.Group();
      holder.rotation.z = k * 45 * DEG;
      holder.add(m);
      wheelGroup.add(holder);
    }

    // 갈비 여덟: 한 메시
    const ribGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const b = new THREE.BoxGeometry(0.405, 0.014, 0.052); // 반지름 0.12 ~ 0.525
      b.translate((0.12 + 0.525) / 2, 0, (-0.002 + 0.05) / 2);
      b.rotateZ(k * 45 * DEG);
      ribGeos.push(b);
    }
    const ribMerged = merge(ribGeos);
    const ribs = mesh(ribMerged, brass());
    ribs.name = 'ribs';
    wheelGroup.add(ribs);

    // 기운 버킷 c 넷
    const names = ['bucketC1', 'bucketC2', 'bucketC3', 'bucketC4'];
    [45, -45, 225, 135].forEach((a0, i) => {
      const b = louverBucket437(a0, 0.13, 0.5);
      b.name = names[i]!;
      wheelGroup.add(b);
    });

    // 분사 화살표 넷: 그룹 안 극좌표 (0.38, a1−30°) → (0.38, a1−2°), z 0.07
    const jets = new THREE.Group();
    jets.name = 'jetArrows';
    for (const a0 of [45, -45, 225, 135]) {
      const a1 = a0 + 45;
      const [sx, sy] = [0.38 * Math.cos((a1 - 30) * DEG), 0.38 * Math.sin((a1 - 30) * DEG)];
      const [ex, ey] = [0.38 * Math.cos((a1 - 2) * DEG), 0.38 * Math.sin((a1 - 2) * DEG)];
      const ar = arrow437(0.18, 0x2f7fd8);
      ar.position.set(sx, sy, 0.07);
      ar.rotation.z = Math.atan2(ey - sy, ex - sx);
      jets.add(ar);
    }
    wheelGroup.add(jets);
  }

  // ── 축(바퀴와 함께 돎) ──
  const shaft = cylZ(CX, CY, 0.05, -0.24, 0.27, steel(), 'shaft', 32);
  g.add(shaft);

  // ── 바퀴 뒤 방(고정, 뒤판에 붙음) ──
  {
    const tube = mesh(lathe(tubeProfile(0.82, 0.84, -0.29, -0.058), 72), iron);
    tube.geometry.rotateX(Math.PI / 2);
    tube.position.set(CX, CY, 0);
    tube.name = 'tailChamber';
    g.add(tube);
    g.add(cylZ(CX, CY, 0.84, -0.31, -0.28, iron, 'chamberBack', 72));
    g.add(cylZ(CX, CY, 0.09, -0.285, -0.12, iron, 'bearing', 32));
  }

  // ── 나가는 관 + 기둥 ──
  {
    const pipe = mesh(lathe(tubeProfile(0.065, 0.08, 0, 0.98), 32), copper());
    pipe.geometry.rotateZ(Math.PI / 2); // 길이(y) → −x
    pipe.position.set(-0.57, 1.03, -0.17);
    pipe.name = 'outletPipe';
    g.add(pipe);
    g.add(box(-1.23, -1.17, 0.18, 0.952, -0.2, -0.14, wood(0x7a5a3a), 'pipePost'));
  }

  // ── 아랫물 통(열린 상자) ──
  {
    const tm1 = wood(0x9a7448);
    const parts = [
      box(-1.95, -1.25, 0.18, 0.21, -0.28, 0.06, tm1, 'tailTroughFloor'),
      box(-1.95, -1.92, 0.205, 0.64, -0.28, 0.06, tm1, 'tailTroughL'),
      box(-1.28, -1.25, 0.205, 0.64, -0.28, 0.06, tm1, 'tailTroughR'),
      box(-1.92, -1.28, 0.205, 0.64, -0.28, -0.25, tm1, 'tailTroughBack'),
      box(-1.92, -1.28, 0.205, 0.64, 0.03, 0.06, tm1, 'tailTroughFront')
    ];
    const tg = new THREE.Group();
    tg.name = 'tailTrough';
    for (const p of parts) tg.add(p);
    g.add(tg);
  }

  // ── 물(투명 파랑, 고정) ──
  {
    const dw = box(-0.61, -0.01, 2.45, 3.24, 0, 0.2, glass(0x3a8fd8, 0.3), 'ductWater');
    dw.castShadow = false;
    g.add(dw);
    const inner = spiralPts((a) => spiralIn437(a) - 0.003, 90, -235, 5);
    const outer = spiralPts(() => 0.815, -235, 90, 5);
    const vw = plate(shapeFrom([...inner, ...outer]), 0, 0.2, glass(0x3a8fd8, 0.22), 'voluteWater');
    vw.castShadow = false;
    g.add(vw);
    const tw = box(-1.918, -1.282, 0.212, 0.4, -0.248, 0.028, glass(0x3a8fd8, 0.6), 'tailWater');
    tw.castShadow = false;
    g.add(tw);
  }

  // ── 물 입자 72 ──
  const NDOT = 72;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 12, 8), glow(0xd8f2ff, 0.6), NDOT);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  g.add(dots);
  const mat4 = new THREE.Matrix4();

  // ── 흐름 화살표 · 회전 화살표 ──
  const flow = flowArrow437([v(0.2, 2.85, 0.24), v(0.75, 2.62, 0.24), v(1.08, 2.15, 0.24)], 0x2f7fd8);
  flow.name = 'flowArrow';
  g.add(flow);
  const rot = rotArrow(0.36, false);
  rot.position.set(CX, CY, 0.26);
  g.add(rot);

  // ── 이름표 9 ──
  g.add(
    leaderTo(tag('a 날개(위)', v(-1.6, 2.7, 0.5)), 'vaneA3'),
    leaderTo(tag('a 날개(왼쪽)', v(-1.75, 0.7, 0.5)), 'vaneA5'),
    leaderTo(tag('a 날개(오른쪽)', v(1.5, 0.36, 0.5)), 'vaneA7'),
    leaderTo(tag('b 소용돌이 덮개', v(1.3, 3.24, 0.5)), 'spiralWallTop'),
    leaderTo(tag('c 버킷(위)', v(2.05, 2.45, 0.5)), 'bucketC1'),
    leaderTo(tag('c 버킷(아래)', v(2.25, 1.2, 0.5)), 'bucketC2'),
    leaderTo(tag('물 들어오는 관', v(-1.55, 3.2, 0.5)), 'ductWallL'),
    leaderTo(tag('물 나가는 관', v(-1.6, 1.9, 0.5)), 'outletPipe'),
    leaderTo(tag('아랫물 통', v(-0.7, 0.36, 0.6)), 'tailTrough')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let theta = 0;
  const apply = (): void => {
    const s = state437(tm);
    theta = s.theta;
    wheelGroup.rotation.z = -theta;
    shaft.rotation.z = -theta;
    for (let i = 0; i < NDOT; i++) {
      const p = s.dots[i]!;
      dots.setMatrixAt(i, mat4.makeTranslation(p[0], p[1], p[2]));
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: ((((theta / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '도는 방향', value: '시계 방향(물길과 같은 쪽)' },
      { label: '메모', value: '물은 왼쪽 위 관으로 들어와 소용돌이 덮개 b 를 따라 시계 방향으로 돌며 바퀴 둘레 모든 날개 a 를 민다' },
      { label: '메모', value: '날개를 민 물은 안쪽으로 흘러 바퀴 판 구멍의 기운 버킷 c 로 들어가고, 버킷 끝 구멍에서 반시계로 뿜어지며 그 반작용으로 바퀴를 더 민다' },
      { label: '메모', value: '판화는 위에서 본 그림이라 버킷이 바닥에 있다. 모델은 축을 앞뒤로 눕혀 버킷이 바퀴 뒤쪽에 있고, 빠져나간 물은 뒤 방에서 관을 지나 아랫물 통으로 간다. 앞 덮개는 속을 보이려고 뺐다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.15, 1.75, 6.7], target: [0.15, 1.7, 0.05] }
  };
}
