// 481 습식 가스 계량기 — 물 찬 통 속에서 네 칸 드럼이 가스를 받아 반시계로 돈다.
// 칸에 모인 가스가 칸막이를 밀어 올려 돌리고, 칸이 맨 위로 가면 입구가 물에 잠겨 닫힌 뒤 바깥 틈이 열려 가스가 나간다.
// 드럼 각 θ(t) 하나만 시간표, 점의 보임·색·길은 모두 드럼 모양과 물 면의 기하에서 나온다(state481).
// 설계표 docs/mm507-sheets/481.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import { PART481, SEED481, along481, alongSeg481, flowArrow481, ribbon481, state481 } from '../kit/k481';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const OX = -0.15;
const OY = 1.76;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** lathe(Y 축)를 z 축으로 눕혀 (cx, cy) 에 */
function latheZ(profile: V2[], cx: number, cy: number): THREE.BufferGeometry {
  const g = lathe(profile, 48);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, 0);
  return g;
}

function discShape(r: number, hole?: [number, number, number]): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, TAU, false);
  if (hole) s.holes.push(circlePath(hole[0], hole[1], hole[2]));
  return s;
}

/** 고리 조각(a0 → a1 반시계) */
function annularShape(r0: number, r1: number, a0: number, a1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a0, a1, false);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  return s;
}

/** 빛을 받지 않는 맑은 파란 물 — 뒤의 부품이 뿌옇게 보이지 않게 */
function clearWater(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

/** 물속 부품을 물보다 나중에 한 번 더 그려 색이 묻히지 않게 — 본 메시는 불투명으로 두고 같은 모양만 겹친다 */
function crispOver(m: THREE.Mesh): void {
  const over = (m.material as THREE.Material).clone();
  over.transparent = true;
  const twin = new THREE.Mesh(m.geometry, over);
  twin.name = `${m.name}Over`;
  twin.receiveShadow = true;
  twin.renderOrder = 3;
  setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
  m.add(twin);
}

/** 물 몸체보다 나중에 그려 물빛에 묻히지 않게(깊이 비교는 그대로) */
function crisp(o: THREE.Mesh): void {
  (o.material as THREE.Material).transparent = true;
  o.renderOrder = 3;
}

const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

export default function buildM481(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st = state481(0);
  g.add(displayStand());

  // ── 통(고정, 통 좌표 → 세계는 O 만큼 옮김) ──
  const caseG = new THREE.Group();
  caseG.name = 'caseG';
  caseG.position.set(OX, OY, 0);
  g.add(caseG);

  const caseRing = mesh(zExt(annularShape(1.2, 1.26, 43.1 * DEG, 392.6 * DEG), -0.2, 0.45, 96), paint(0x4b5d6b));
  caseRing.name = 'caseRing';
  const caseBack = mesh(zExt(discShape(1.26, [0, -0.06, 0.087]), -0.23, -0.2, 96), paint(0x93a3ad));
  caseBack.name = 'caseBack';

  const footL: V2[] = [
    [-1.24, -1.58],
    [-0.9, -1.58],
    [-0.7, -1.3],
    [-0.61, -1.08],
    [-0.79, -0.956],
    [-0.95, -1.16],
    [-1.16, -1.4]
  ];
  const footR: V2[] = footL.map(([x, y]) => [-x, y] as V2).reverse();
  const feet = mesh(merge([zExt(shapeFrom(footL), -0.198, 0.447), zExt(shapeFrom(footR), -0.198, 0.447)]), paint(0x4b5d6b));
  feet.name = 'feet';

  const bearing = mesh(latheZ(tubeProfile(0.153, 0.2, -0.202, -0.168), 0, 0), castIron());
  bearing.name = 'bearing';
  caseG.add(caseRing, caseBack, feet, bearing);

  // ── 물(표시용): 몸 + 물 면 줄 ──
  const wp: V2[] = [];
  for (let i = 0; i <= 64; i++) wp.push(pol(1.197, 169.41 + ((370.59 - 169.41) * i) / 64));
  const waterGeo = new THREE.ShapeGeometry(shapeFrom(wp), 1);
  waterGeo.translate(0, 0, 0.43);
  const waterBody = mesh(waterGeo, clearWater(0x2f8fe8, 0.5));
  waterBody.name = 'waterBody';
  waterBody.castShadow = false;
  waterBody.receiveShadow = false;
  flow(waterBody);
  const waterLevel = mesh(boxGeo(-1.176, 1.176, 0.214, 0.226, 0.4505, 0.4535), paint(0xeaf6ff));
  waterLevel.name = 'waterLevel';
  caseG.add(waterBody, waterLevel);

  // ── 가스관 a(고정) ──
  const U: V2[] = [
    [-0.06, 0.25],
    [-0.06, -0.06]
  ];
  for (let i = 1; i <= 12; i++) {
    const a = (180 + (180 * i) / 12) * DEG;
    U.push([0.06 * Math.cos(a), -0.06 + 0.06 * Math.sin(a)]);
  }
  U.push([0.06, 0.25], [0.048, 0.25], [0.048, -0.06]);
  for (let i = 1; i <= 12; i++) {
    const a = (360 - (180 * i) / 12) * DEG;
    U.push([0.048 * Math.cos(a), -0.06 + 0.048 * Math.sin(a)]);
  }
  U.push([-0.048, 0.25]);
  const tubeGeo = latheZ(tubeProfile(0.036, 0.05, -0.25, 0.07), 0, -0.06);
  const pipeA = mesh(merge([zExt(shapeFrom(U), 0.08, 0.45), boxGeo(-0.055, 0.055, -0.06, 0.249, 0.06, 0.082), tubeGeo]), brass());
  pipeA.name = 'pipeA';
  const pipeFlange = mesh(latheZ(tubeProfile(0.045, 0.09, -0.205, -0.197), 0, -0.06), brass());
  pipeFlange.name = 'pipeFlange';
  caseG.add(pipeA, pipeFlange);

  // ── 드럼(회전 그룹) ──
  const drum = new THREE.Group();
  drum.name = 'drum';
  drum.position.set(OX, OY, 0);
  g.add(drum);

  const drumBack = mesh(zExt(discShape(1.111, [0, 0, 0.13]), -0.16, -0.14, 96), paint(0xece4cf));
  drumBack.name = 'drumBack';
  const journal = mesh(latheZ(tubeProfile(0.115, 0.15, -0.195, -0.1), 0, 0), steel());
  journal.name = 'journal';
  const ribGeo = zExt(ribbon481(PART481, 0.036), -0.145, 0.445);
  const partGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const c = ribGeo.clone();
    c.rotateZ(k * 90 * DEG);
    partGeos.push(c);
  }
  ribGeo.dispose();
  const partitions = mesh(merge(partGeos), paint(0x8a1f3d));
  partitions.name = 'partitions';
  const markGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.012, 32);
  markGeo.rotateX(Math.PI / 2);
  markGeo.translate(0.72, -0.1, -0.136);
  const cellMark = mesh(markGeo, paint(0xe0412f));
  cellMark.name = 'cellMark';
  crisp(cellMark);
  drum.add(drumBack, journal, partitions, cellMark);

  for (const m of [partitions, journal, pipeA]) crispOver(m);

  // ── 나가는 관(보충, 세계 좌표) · 관 기둥 ──
  const outletDuct = mesh(merge([boxGeo(0.74, 1.7, 2.58, 2.625, -0.196, 0.447), boxGeo(0.85, 1.7, 2.405, 2.44, -0.196, 0.447)]), paint(0x4b5d6b));
  outletDuct.name = 'outletDuct';
  const outletBack = mesh(boxGeo(0.8, 1.695, 2.41, 2.62, -0.194, -0.17), paint(0x93a3ad));
  outletBack.name = 'outletBack';
  const ductPost = mesh(boxGeo(1.52, 1.62, 0.18, 2.407, -0.05, 0.25), wood(0x7a5a3a));
  ductPost.name = 'ductPost';
  g.add(outletDuct, outletBack, ductPost);

  // ── 가스 점(표시용, kind 'flow') ──
  const gasG = new THREE.Group();
  gasG.name = 'gasG';
  gasG.position.set(OX, OY, 0);
  g.add(gasG);
  const orange = glow(0xff9a1f, 0.8);
  const purple = glow(0x9b4fd0, 0.8);
  const mkDots = (n: number, r: number, mat: THREE.Material, name: string, parent: THREE.Object3D): THREE.Mesh[] => {
    const geo = new THREE.SphereGeometry(r, 10, 8);
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(geo, mat);
      m.name = name;
      m.castShadow = false;
      m.receiveShadow = false;
      flow(m);
      crisp(m);
      parent.add(m);
      out.push(m);
    }
    return out;
  };
  const dotsIn = mkDots(16, 0.013, orange, 'dotsIn', gasG);
  const dotsCell: THREE.Mesh[][] = [];
  const dotsCellOut: THREE.Mesh[][] = [];
  const dotsOut: THREE.Mesh[][] = [];
  for (let k = 0; k < 4; k++) {
    dotsCell.push(mkDots(54, 0.017, orange, 'dotsCell', gasG));
    dotsCellOut.push(mkDots(54, 0.017, purple, 'dotsCellOut', gasG));
    dotsOut.push(mkDots(14, 0.016, purple, 'dotsOut', gasG));
  }
  const dotsDuct = mkDots(9, 0.018, purple, 'dotsDuct', gasG);
  const DUCT: V2[] = [
    [0.755 - OX, 2.479 - OY],
    [0.82 - OX, 2.51 - OY],
    [1.69 - OX, 2.51 - OY]
  ];

  // ── 회전 화살표(통 바깥, 앞) ──
  const arrowPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (-40 + (32 * i) / 8) * DEG;
    arrowPts.push(v3(OX + 1.36 * Math.cos(a), OY + 1.36 * Math.sin(a), 0.47));
  }
  const turnArrow = flowArrow481(arrowPts, 0xd8362f);
  turnArrow.name = 'turnArrow';
  g.add(turnArrow);

  // ── 이름표 일곱 ──
  g.add(
    leaderTo(tag('A 통', v3(-1.6, 2.85, 0.5)), 'caseRing'),
    leaderTo(tag('B 칸(넷)', v3(1.75, 1.5, 0.5)), 'cellMark'),
    leaderTo(tag('a 가스관', v3(-1.92, 2.32, 0.5)), 'pipeA'),
    leaderTo(tag('칸막이', v3(-1.92, 1.5, 0.5)), 'partitions'),
    leaderTo(tag('물 면', v3(1.68, 2.02, 0.5)), 'waterLevel'),
    leaderTo(tag('나가는 관', v3(1.5, 2.9, 0.5)), 'outletDuct'),
    leaderTo(tag('속 빈 축', v3(-1.92, 0.75, 0.5)), 'journal')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const rot = (p: V2, deg: number): V2 => {
    const c = Math.cos(deg * DEG);
    const s = Math.sin(deg * DEG);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  };
  const apply = (): void => {
    st = state481(t);
    drum.rotation.z = st.theta * DEG;

    // 칸 속 점: 드럼과 함께 돌고 물 위로 올라온 만큼만 보임. 나가는 칸(93.5° ~ 250.5°)은 보라
    for (let k = 0; k < 4; k++) {
      const A = st.A[k]!;
      const out = A >= 93.5 && A <= 250.5;
      for (let i = 0; i < 54; i++) {
        const p = rot([SEED481[2 * i]!, SEED481[2 * i + 1]!], A);
        const vis = p[1] > 0.24;
        const mo = dotsCell[k]![i]!;
        const mp = dotsCellOut[k]![i]!;
        mo.position.set(p[0], p[1], 0.4);
        mp.position.set(p[0], p[1], 0.4);
        mo.visible = vis && !out;
        mp.visible = vis && out;
      }
    }

    // 들어오는 점: 관 a → 입구 틈
    const fs = 66 + st.Ahat;
    const inPath: V2[] = [[0, -0.06], [0, 0.285], pol(0.305, Math.max(fs + 5, 60)), pol(0.36, fs + 6), pol(0.378, fs), pol(0.395, fs - 2)];
    dotsIn.forEach((m, j) => {
      const r = alongSeg481(inPath, frac(j / 16 + t / 1.2));
      m.position.set(r.p[0], r.p[1], r.seg === 0 ? 0.3 : 0.4);
    });

    // 나가는 점: 열린 끝 → 드럼 둘레 틈 → 나가는 관 입구
    for (let k = 0; k < 4; k++) {
      const A = st.A[k]!;
      const on = A >= 102 && A < 240;
      const E = -82 + A;
      const S = E - 6;
      const path: V2[] = [pol(1.05, E + 10), pol(1.05, S), pol(1.15, S)];
      for (let i = 1; i <= 12; i++) path.push(pol(1.15, S + ((38.7 - S) * i) / 12));
      dotsOut[k]!.forEach((m, j) => {
        if (!on) {
          m.visible = false;
          return;
        }
        const p = along481(path, frac(j / 14 + t / 1.8));
        m.position.set(p[0], p[1], 0.4);
        m.visible = true;
      });
    }

    // 나가는 관 속 점(늘 흐름)
    dotsDuct.forEach((m, j) => {
      const p = along481(DUCT, frac(j / 9 + t / 1.6));
      m.position.set(p[0], p[1], 0.4);
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.95, 6.1], target: [0.05, 1.66, 0.1] },
    notes: () => [
      { label: '드럼 각', value: ((((30 * t) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '칸이 채워진 횟수', value: String(st.N) },
      { label: '다이얼(가스의 양)', value: 5 * st.N + ' 리터' },
      {
        label: '메모',
        value: '주황 점은 들어온 가스, 보라 점은 나가는 가스이다. 한 칸의 부피를 5 리터로 정했고, 다이얼은 판화에 없어 글로 보인다'
      },
      {
        label: '메모',
        value: '칸이 가득 차면 가운데 입구가 먼저 물에 잠기고, 12° 더 돈 뒤에야 바깥 틈이 물 위로 나온다. 그래서 재지 않고 그냥 지나가는 가스가 없다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
